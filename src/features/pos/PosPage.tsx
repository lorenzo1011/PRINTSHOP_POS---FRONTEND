import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Minus, Percent, PhilippinePeso, Plus, Printer, Search, Trash2, X } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";
import { PaymentModal } from "../../components/shared/PaymentModal";
import { PinVerificationModal } from "../../components/shared/PinVerificationModal";
import { ReceiptPreview } from "../../components/shared/ReceiptPreview";
import { openReceiptPrint } from "../../components/shared/receipt-utils";
import { StatusBadge } from "../../components/shared/StatusBadge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Field, Input, NumberInput, Select } from "../../components/ui/form";
import { apiMessage } from "../../lib/api";
import { customersApi, pageItems, salesApi, servicesApi, settingsApi } from "../../lib/resources";
import { money, numberValue } from "../../lib/utils";
import { usePosStore } from "../../store/pos-store";
import type { Id, Payment, Sale, Service, ServiceOption, StockRequirements } from "../../types/domain";
import { normalizedDiscountValue } from "./discount";

type CatalogItem = {
  key: string;
  service: Service;
  title: string;
  description: string;
  price: string;
};

export function PosPage() {
  const queryClient = useQueryClient();
  const activeSale = usePosStore((state) => state.activeSale);
  const setActiveSale = usePosStore((state) => state.setActiveSale);
  const successSale = usePosStore((state) => state.successSale);
  const setSuccessSale = usePosStore((state) => state.setSuccessSale);
  const selectedCategory = usePosStore((state) => state.selectedCategory);
  const setSelectedCategory = usePosStore((state) => state.setSelectedCategory);
  const serviceSearch = usePosStore((state) => state.serviceSearch);
  const setServiceSearch = usePosStore((state) => state.setServiceSearch);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [customerId, setCustomerId] = useState<string>("");
  const [quantity, setQuantity] = useState("1");
  const [discountType, setDiscountType] = useState("none");
  const [discountValue, setDiscountValue] = useState(0);
  const [options, setOptions] = useState<Record<string, string | number | boolean>>({});
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [stockWarning, setStockWarning] = useState<StockRequirements | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<Id | null>(null);

  const categories = useQuery({ queryKey: ["service-categories", "pos"], queryFn: () => servicesApi.categories({ is_active: "true", page_size: 200 }) });
  const services = useQuery({ queryKey: ["services", "pos"], queryFn: () => servicesApi.list({ is_active: "true", page_size: 200 }) });
  const customers = useQuery({ queryKey: ["customers", "pos"], queryFn: () => customersApi.list({ page_size: 200 }) });
  const settings = useQuery({ queryKey: ["store-settings"], queryFn: settingsApi.get, staleTime: 5 * 60 * 1000 });
  const receipt = useQuery({
    queryKey: ["receipt", successSale?.id],
    queryFn: () => salesApi.receipt(successSale!.id),
    enabled: Boolean(successSale?.id),
  });

  const createSale = useMutation({
    mutationFn: () => ensureDraftSale(),
    onSuccess: (sale) => setActiveSale(sale),
    onError: (error) => toast.error(apiMessage(error, "Could not start sale")),
  });
  const addItem = useMutation({
    mutationFn: async () => {
      if (!selectedService) throw new Error("Select a service");
      const serviceForPricing = resolveServiceForOptions(selectedService, options, serviceRows);
      const sale = await ensureDraftSale();
      if (!sale?.id) throw new Error("Could not prepare draft sale");
      await salesApi.addItem(sale.id, {
        service_id: serviceForPricing.id,
        quantity: String(positiveQuantity(quantity)),
        selected_options: cleanServiceOptions(serviceForPricing, options),
      });
      return salesApi.recalculate(sale.id);
    },
    onSuccess: (sale) => {
      setActiveSale(sale);
      setSelectedService(null);
      setOptions({});
      setQuantity("1");
      toast.success("Item added to cart");
    },
    onError: (error) => toast.error(apiMessage(error, "Could not add item")),
  });
  const removeItem = useMutation({
    mutationFn: async (itemId: Id) => {
      if (!activeSale) throw new Error("No active sale");
      await salesApi.removeItem(activeSale.id, itemId, "Removed by cashier");
      return salesApi.recalculate(activeSale.id);
    },
    onSuccess: (sale) => {
      setActiveSale(sale);
      toast.success("Item removed");
    },
    onError: (error) => toast.error(apiMessage(error, "Could not remove item")),
  });
  const completeSale = useMutation({
    mutationFn: async (payments: Array<Partial<Payment>>) => {
      if (!activeSale) throw new Error("No active sale");
      return salesApi.checkout(activeSale.id, payments);
    },
    onSuccess: (sale) => {
      setPaymentOpen(false);
      setActiveSale(null);
      setSuccessSale(sale);
      queryClient.invalidateQueries({ queryKey: ["sales"] });
      queryClient.invalidateQueries({ queryKey: ["materials"] });
      queryClient.invalidateQueries({ queryKey: ["stock-movements"] });
      queryClient.invalidateQueries({ queryKey: ["low-stock"] });
      queryClient.invalidateQueries({ queryKey: ["out-of-stock"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      queryClient.invalidateQueries({ queryKey: ["report"] });
      queryClient.invalidateQueries({ queryKey: ["activity-logs"] });
      toast.success("Sale completed");
    },
    onError: (error) => toast.error(apiMessage(error, "Could not complete sale")),
  });
  const applyCartDiscount = useMutation({
    mutationFn: async () => {
      if (!activeSale) throw new Error("Start a sale or add an item first");
      const safeDiscountValue = normalizedDiscountValue(discountType, discountValue);
      await salesApi.update(activeSale.id, {
        discount_type: discountType as "none" | "fixed" | "percent",
        discount_value: String(safeDiscountValue),
      });
      return salesApi.recalculate(activeSale.id);
    },
    onSuccess: (sale) => {
      setActiveSale(sale);
      toast.success("Cart discount updated");
    },
    onError: (error) => toast.error(apiMessage(error, "Could not update discount")),
  });
  const checkStock = useMutation({
    mutationFn: async (sale: Sale) => salesApi.stockRequirements(sale.id),
    onSuccess: (requirements) => {
      if (!requirements.can_complete) {
        setStockWarning(requirements);
        return;
      }
      setPaymentOpen(true);
    },
    onError: (error) => toast.error(apiMessage(error, "Could not check inventory stock")),
  });

  const serviceRows = pageItems(services.data);
  const safeDiscountValue = normalizedDiscountValue(discountType, discountValue);
  const isCartDiscountDirty =
    Boolean(activeSale) &&
    (activeSale?.discount_type !== discountType || Number(activeSale?.discount_value ?? 0) !== safeDiscountValue);
  const filteredServices = serviceRows.filter((service) => {
    const matchesCategory = selectedCategory === "all" || service.category === selectedCategory;
    const matchesSearch = `${service.name} ${service.description}`.toLowerCase().includes(serviceSearch.toLowerCase());
    return matchesCategory && matchesSearch;
  });
  const catalogItems = buildCatalogItems(filteredServices);
  const selectedDisplayOptions = displayOptionsForService(selectedService, serviceRows);
  const deferredQuantity = useDeferredValue(quantity);
  const deferredOptions = useDeferredValue(options);
  const serviceForAutoPricing = selectedService ? resolveServiceForOptions(selectedService, deferredOptions, serviceRows) : null;
  const autoPricingOptions = serviceForAutoPricing ? cleanServiceOptions(serviceForAutoPricing, deferredOptions) : {};
  const currentOptionKey = stableOptionsKey(options);
  const deferredOptionKey = stableOptionsKey(deferredOptions);
  const hasMissingRequiredOptions = hasIncompleteRequiredOptions(selectedDisplayOptions, deferredOptions);
  const canAutoCalculate = Boolean(
    selectedService &&
      serviceForAutoPricing &&
      deferredQuantity.trim() &&
      !hasMissingRequiredOptions,
  );
  const priceQuery = useQuery({
    queryKey: ["pos-price", serviceForAutoPricing?.id, deferredQuantity, stableOptionsKey(autoPricingOptions)],
    queryFn: () =>
      servicesApi.calculatePrice({
        service_id: serviceForAutoPricing!.id,
        quantity: positiveQuantity(deferredQuantity),
        options: autoPricingOptions,
        discount_type: "none",
        discount_value: 0,
        rush_fee: 0,
      }),
    enabled: canAutoCalculate,
    staleTime: 15_000,
    retry: false,
  });
  const isAutoCalculating = canAutoCalculate && (priceQuery.isFetching || deferredQuantity !== quantity || deferredOptionKey !== currentOptionKey);
  const price = priceQuery.data ?? null;

  function setDefaultOptions(service: Service) {
    const defaults: Record<string, string | number | boolean> = {};
    const variant = serviceVariant(service);
    displayOptionsForService(service, serviceRows).forEach((option) => {
      const defaultChoice = option.choices?.find((choice) => choice.is_default) ?? option.choices?.[0];
      if (option.option_type === "boolean") defaults[option.key] = false;
      else if (option.option_type === "number") defaults[option.key] = 1;
      else if (variant?.values[option.key]) defaults[option.key] = variant.values[option.key];
      else if (defaultChoice) defaults[option.key] = defaultChoice.value;
      else defaults[option.key] = "";
    });
    setOptions(defaults);
    setSelectedService(service);
  }

  function changeDiscountType(nextType: string) {
    setDiscountType(nextType);
    if (nextType === "none") setDiscountValue(0);
    if (nextType === "percent") setDiscountValue((value) => Math.min(Math.max(value, 0), 100));
  }

  function changeDiscountValue(value: number) {
    setDiscountValue(normalizedDiscountValue(discountType, value));
  }

  async function ensureDraftSale() {
    if (activeSale?.id && activeSale.status === "draft") {
      try {
        return await syncDraftSale(activeSale);
      } catch {
        setActiveSale(null);
      }
    }

    const existingDraft = await salesApi.draft();
    if (existingDraft?.id) {
      try {
        return await syncDraftSale(existingDraft);
      } catch {
        setActiveSale(null);
      }
    }

    try {
      const created = await salesApi.create({
        customer: customerId ? Number(customerId) : null,
        discount_type: discountType as "none" | "fixed" | "percent",
        discount_value: String(safeDiscountValue),
      });
      return syncDraftSale(created);
    } catch (error) {
      const fallbackDraft = await salesApi.draft();
      if (fallbackDraft?.id) {
        toast.message("Recovered existing draft sale");
        return syncDraftSale(fallbackDraft);
      }
      throw error;
    }
  }

  async function syncDraftSale(sale: Sale) {
    const updated = await salesApi.update(sale.id, {
      customer: customerId ? Number(customerId) : null,
      discount_type: discountType as "none" | "fixed" | "percent",
      discount_value: String(safeDiscountValue),
    });
    setActiveSale(updated);
    return updated;
  }

  function startSale() {
    createSale.mutate();
  }

  function openPayment() {
    if (!activeSale?.items?.length) return;
    if (isCartDiscountDirty) {
      applyCartDiscount.mutate(undefined, { onSuccess: (sale) => checkStock.mutate(sale) });
      return;
    }
    checkStock.mutate(activeSale);
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
      <section className="space-y-5">
        <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search services" value={serviceSearch} onChange={(event) => setServiceSearch(event.target.value)} />
          </div>
          <Select className="sm:w-56" value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value === "all" ? "all" : Number(event.target.value))}>
            <option value="all">All categories</option>
            {pageItems(categories.data).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <Select className="sm:w-64" value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
            <option value="">Walk-in customer</option>
            {pageItems(customers.data).map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {catalogItems.map((item) => (
            <button key={item.key} className="rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-md" onClick={() => setDefaultOptions(item.service)}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-950">{item.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{item.description}</p>
                </div>
                <StatusBadge value={item.service.pricing_type} />
              </div>
              <p className="mt-4 text-xl font-bold text-slate-950">{item.price}</p>
            </button>
          ))}
        </div>
      </section>

      <aside className="space-y-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{selectedService ? displayServiceName(selectedService) : "Configure item"}</CardTitle>
            {activeSale ? <StatusBadge value={activeSale.status} /> : null}
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedService ? (
              <>
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                  <Button
                    variant="secondary"
                    size="icon"
                    onClick={() => {
                      setQuantity(String(Math.max(1, positiveQuantity(quantity) - 1)));
                    }}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <NumberInput
                    min="1"
                    step="0.001"
                    value={quantity}
                    placeholder="1"
                    onValueChange={(raw) => {
                      setQuantity(raw);
                    }}
                  />
                  <Button
                    variant="secondary"
                    size="icon"
                    onClick={() => {
                      setQuantity(String(positiveQuantity(quantity) + 1));
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <ServiceOptions
                  options={selectedDisplayOptions}
                  value={options}
                  onChange={(nextOptions) => {
                    setOptions(nextOptions);
                  }}
                />
                <div className="rounded-lg border border-cyan-100 bg-cyan-50 p-3 text-sm text-cyan-800">
                  Item price uses quantity and service options only. Cart discount is applied below so the amount saved matches the backend receipt.
                </div>
                <Button className="w-full" onClick={() => addItem.mutate()} disabled={addItem.isPending || isAutoCalculating || hasIncompleteRequiredOptions(selectedDisplayOptions, options)}>
                  <Plus className="h-4 w-4" />
                  Add item
                </Button>
                {hasIncompleteRequiredOptions(selectedDisplayOptions, options) ? (
                  <p className="text-sm text-amber-700">Complete the required options before adding this item.</p>
                ) : null}
                {isAutoCalculating ? (
                  <div className="rounded-lg bg-cyan-50 p-4">
                    <p className="text-sm font-medium text-cyan-700">Calculating total</p>
                    <p className="mt-1 text-2xl font-bold text-cyan-950">Please wait...</p>
                  </div>
                ) : price ? (
                  <div className="rounded-lg bg-cyan-50 p-4">
                    <p className="text-sm font-medium text-cyan-700">Calculated total</p>
                    <p className="mt-1 text-3xl font-bold text-cyan-950">{money(price.total)}</p>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">Choose a service to configure pricing and options.</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Cart</CardTitle>
            <Button variant="secondary" size="sm" onClick={startSale} disabled={Boolean(activeSale) || createSale.isPending}>
              Start sale
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeSale?.items?.length ? (
              <div className="space-y-3">
                {activeSale.items.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3">
                    <div>
                      <p className="font-semibold text-slate-950">{item.service_name_snapshot}</p>
                      <p className="text-sm text-slate-500">Qty {numberValue(item.quantity)}</p>
                      <CartItemDetails item={item} />
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{money(item.total_amount)}</p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-1 text-rose-600"
                        onClick={() => {
                          setPendingRemove(item.id);
                          setPinOpen(true);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">Cart is empty.</div>
            )}
            <div className="space-y-2 rounded-lg bg-slate-950 p-4 text-white">
              <Line label="Subtotal" value={money(activeSale?.subtotal)} />
              <Line label="Discount" value={money(activeSale?.discount_amount)} />
              <Line label="VAT" value={money(activeSale?.vat_amount)} />
              <div className="flex justify-between border-t border-white/10 pt-2 text-xl font-bold">
                <span>Total</span>
                <span>{money(activeSale?.total_amount)}</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-950">Cart discount</p>
                  <p className="text-xs text-slate-500">Applies to the whole receipt.</p>
                </div>
                <StatusBadge value={discountType} />
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <Field label="Type">
                  <Select value={discountType} onChange={(event) => changeDiscountType(event.target.value)}>
                    <option value="none">None</option>
                    <option value="fixed">Fixed amount</option>
                    <option value="percent">Percent</option>
                  </Select>
                </Field>
                <Field label={discountType === "percent" ? "Percent value" : discountType === "fixed" ? "Amount value" : "Value"}>
                  <div className="relative">
                    {discountType === "fixed" ? <PhilippinePeso className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /> : null}
                    {discountType === "percent" ? <Percent className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /> : null}
                    <NumberInput
                      className={discountType === "fixed" ? "pl-9" : discountType === "percent" ? "pr-9" : ""}
                      min="0"
                      max={discountType === "percent" ? 100 : undefined}
                      step="0.01"
                      disabled={discountType === "none"}
                      value={safeDiscountValue}
                      placeholder={discountType === "percent" ? "Percent" : discountType === "fixed" ? "Amount" : "0"}
                      onValueChange={(_, numeric) => changeDiscountValue(numeric)}
                    />
                  </div>
                </Field>
                <Button className="self-end" variant="secondary" disabled={!activeSale || !isCartDiscountDirty || applyCartDiscount.isPending} onClick={() => applyCartDiscount.mutate()}>
                  Apply
                </Button>
              </div>
              {isCartDiscountDirty ? <p className="mt-2 text-xs font-medium text-amber-700">Discount has changes. It will be applied before payment.</p> : null}
              {discountType === "none" ? <p className="mt-2 text-xs text-slate-500">Value is locked at 0 when there is no discount.</p> : null}
              {discountType === "fixed" ? <p className="mt-2 text-xs text-slate-500">Fixed discount is peso amount, for example 20 means ₱20 off.</p> : null}
              {discountType === "percent" ? <p className="mt-2 text-xs text-slate-500">Percent discount accepts 0 to 100 only.</p> : null}
            </div>
            <Button className="w-full" size="lg" disabled={!activeSale?.items?.length || applyCartDiscount.isPending || checkStock.isPending} onClick={openPayment}>
              {checkStock.isPending ? "Checking stock..." : isCartDiscountDirty ? "Apply discount & pay" : "Complete payment"}
            </Button>
          </CardContent>
        </Card>
      </aside>

      <PaymentModal open={paymentOpen} onOpenChange={setPaymentOpen} sale={activeSale} loading={completeSale.isPending} onSubmit={(payments) => completeSale.mutate(payments)} />
      <StockWarningModal requirements={stockWarning} onClose={() => setStockWarning(null)} />
      <PinVerificationModal
        open={pinOpen}
        onOpenChange={setPinOpen}
        onVerified={() => {
          if (pendingRemove) removeItem.mutate(pendingRemove);
          setPendingRemove(null);
        }}
        title="Verify item removal"
      />
      <AnimatePresence>
        {successSale ? (
          <motion.div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="w-full max-w-xl rounded-lg bg-white p-6 shadow-2xl" initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }}>
              <div className="mb-5 text-center">
                <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
                <h2 className="text-2xl font-bold">Sale completed</h2>
                <p className="text-sm text-slate-500">{successSale.receipt_number}</p>
              </div>
              <ReceiptPreview receipt={receipt.data} sale={successSale} />
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => openReceiptPrint(receipt.data, successSale, settings.data)}>
                  <Printer className="h-4 w-4" />
                  Print / PDF
                </Button>
                <Button onClick={() => setSuccessSale(null)}>New sale</Button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ServiceOptions({
  options,
  value,
  onChange,
}: {
  options: ServiceOption[];
  value: Record<string, string | number | boolean>;
  onChange: (value: Record<string, string | number | boolean>) => void;
}) {
  if (!options.length) return null;
  return (
    <div className="space-y-3">
      {options.map((option) => (
        <Field key={option.id} label={option.name}>
          {option.option_type === "select" && isMaterialOption(option) ? (
            <div className="space-y-2">
              {option.choices.map((choice) => {
                const selected = String(value[option.key] ?? "") === String(choice.value);
                return (
                  <button
                    key={choice.id}
                    type="button"
                    className={`flex w-full items-center justify-between gap-3 rounded-md border p-3 text-left transition ${
                      selected ? "border-cyan-500 bg-cyan-50 ring-2 ring-cyan-100" : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                    onClick={() => onChange({ ...value, [option.key]: choice.value })}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-950">{choice.material_name ?? choice.label}</span>
                      {choice.material_stock !== undefined ? (
                        <span className="mt-1 block text-xs text-slate-500">
                          Stock {choice.material_stock} {choice.material_unit ?? ""}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-sm font-bold text-slate-950">{money(choice.price_modifier)}</span>
                  </button>
                );
              })}
            </div>
          ) : option.option_type === "select" ? (
            <Select value={String(value[option.key] ?? "")} onChange={(event) => onChange({ ...value, [option.key]: event.target.value })}>
              {option.choices.map((choice) => (
                <option key={choice.id} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </Select>
          ) : option.option_type === "boolean" ? (
            <label className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm">
              <input type="checkbox" checked={Boolean(value[option.key])} onChange={(event) => onChange({ ...value, [option.key]: event.target.checked })} />
              Enabled
            </label>
          ) : (
            option.option_type === "number" ? (
              <NumberInput value={String(value[option.key] ?? "")} placeholder="1" min="1" onValueChange={(raw) => onChange({ ...value, [option.key]: raw })} />
            ) : (
              <Input type="text" value={String(value[option.key] ?? "")} onChange={(event) => onChange({ ...value, [option.key]: event.target.value })} />
            )
          )}
        </Field>
      ))}
    </div>
  );
}

function isMaterialOption(option: ServiceOption) {
  return option.choices?.some((choice) => choice.material) ?? false;
}

function StockWarningModal({ requirements, onClose }: { requirements: StockRequirements | null; onClose: () => void }) {
  if (!requirements) return null;
  const shortages = requirements.materials.filter((row) => !row.can_fulfill);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-lg bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
          <div className="flex gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-md bg-amber-50 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Not enough inventory stock</h2>
              <p className="mt-1 text-sm text-slate-500">Add stock or adjust the cart before checkout.</p>
            </div>
          </div>
          <button className="rounded-md p-2 text-slate-400 hover:bg-slate-100" onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-2 p-5">
          {shortages.map((row) => (
            <div key={row.material} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-amber-950">{row.material_name}</p>
                <StatusBadge value={`Short ${row.shortage_quantity} ${row.unit}`} />
              </div>
              <p className="mt-1 text-sm text-amber-800">
                Required {row.required_quantity} {row.unit}, available {row.available_stock} {row.unit}
              </p>
            </div>
          ))}
        </div>
        <div className="flex justify-end border-t border-slate-100 p-5">
          <Button onClick={onClose}>Review cart</Button>
        </div>
      </div>
    </div>
  );
}

function CartItemDetails({ item }: { item: Sale["items"][number] }) {
  const details = cartItemDetails(item);
  if (!details.length) return null;
  return <p className="mt-1 text-xs text-slate-500">{details.join(" • ")}</p>;
}

function cartItemDetails(item: Sale["items"][number]) {
  const details: string[] = [];
  const variant = serviceNameVariant(item.service_name_snapshot);
  if (variant) {
    Object.entries(variant.values).forEach(([key, value]) => {
      details.push(`${fieldLabel(key)}: ${value}`);
    });
  }
  Object.entries(item.selected_options ?? {}).forEach(([key, value]) => {
    if (value === "" || value === null || value === undefined) return;
    if (variant?.values[key] === value) return;
    const label = item.selected_option_labels?.[key];
    details.push(`${label?.name ?? fieldLabel(key)}: ${label?.label ?? String(value)}`);
  });
  return details;
}

function buildCatalogItems(services: Service[]): CatalogItem[] {
  const grouped = new Map<string, Service[]>();
  const normalItems: CatalogItem[] = [];

  services.forEach((service) => {
    const profile = profileForService(service);
    if (!profile) {
      normalItems.push(serviceCatalogItem(service));
      return;
    }
    const key = `${service.category}:${profile.key}`;
    grouped.set(key, [...(grouped.get(key) ?? []), service]);
  });

  const groupedItems = Array.from(grouped.values()).map((groupServices) => {
    const profile = profileForService(groupServices[0])!;
    const representative = preferredService(groupServices, profile);
    const minimumPrice = Math.min(...groupServices.map(serviceStartingPriceValue));
    return {
      key: `${profile.key}:${representative.category}`,
      service: representative,
      title: profile.title,
      description: profile.description,
      price: `Starts from ${money(minimumPrice)}`,
    };
  });

  return [...groupedItems, ...normalItems];
}

function displayServiceName(service: Service) {
  return profileForService(service)?.title ?? service.name;
}

function displayOptionsForService(service: Service | null, allServices: Service[]) {
  if (!service) return [];
  const profile = profileForService(service);
  if (!profile) return service.options ?? [];
  const options = (service.options ?? [])
    .filter((option) => !profile.hiddenOptionKeys.includes(option.key))
    .map((option) => limitProfileChoices(option, profile, allServices));
  const existingKeys = new Set(options.map((option) => option.key));
  const syntheticOptions = profile.optionKeys
    .filter((key) => !existingKeys.has(key))
    .map((key, index) => syntheticOption(service, profile, key, allServices, index));
  return [...syntheticOptions, ...options];
}

function resolveServiceForOptions(selectedService: Service, values: Record<string, string | number | boolean>, services: Service[]) {
  const profile = profileForService(selectedService);
  if (!profile) return selectedService;
  const selectedValues = profile.optionKeys.reduce<Record<string, string>>((nextValues, key) => {
    const fallback = serviceVariant(selectedService)?.values[key] ?? profile.defaultValues[key] ?? "";
    nextValues[key] = String(values[key] ?? fallback);
    return nextValues;
  }, {});
  return (
    services.find((service) => {
      if (service.category !== selectedService.category) return false;
      if (profileForService(service)?.key !== profile.key) return false;
      const variant = serviceVariant(service);
      if (!variant) return false;
      return Object.entries(variant.values).every(([key, value]) => selectedValues[key] === value);
    }) ?? selectedService
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm text-slate-200">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function positiveQuantity(value: string | number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function cleanServiceOptions(service: Service, values: Record<string, string | number | boolean>) {
  const profile = profileForService(service);
  const variant = serviceVariant(service);
  return service.options?.reduce<Record<string, string | number | boolean>>((nextValues, option) => {
    const currentValue = values[option.key];
    if (profile?.hiddenOptionKeys.includes(option.key)) {
      return nextValues;
    }
    if (profile?.stripMatchedOptionKeys?.includes(option.key) && variant?.values[option.key] === String(currentValue ?? "")) {
      return nextValues;
    }
    if (option.option_type === "number") {
      nextValues[option.key] = positiveQuantity(typeof currentValue === "boolean" ? 1 : currentValue ?? 1);
      return nextValues;
    }
    nextValues[option.key] = currentValue ?? "";
    return nextValues;
  }, {}) ?? values;
}

type ServiceProfile = {
  key: string;
  title: string;
  description: string;
  optionKeys: string[];
  optionLabels: Record<string, string>;
  defaultValues: Record<string, string>;
  hiddenOptionKeys: string[];
  stripMatchedOptionKeys?: string[];
  choiceWhitelist?: Record<string, string[]>;
  match: (name: string) => boolean;
  variant: (name: string) => Record<string, string> | null;
};

const photoSizeChoices = ["Wallet", "2R", "3R", "4R", "5R", "A4"];
const photoSizePattern = photoSizeChoices.map((choice) => choice.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");

const serviceProfiles: ServiceProfile[] = [
  {
    key: "document-print",
    title: "Document Print",
    description: "Choose paper size, black or colored, pages, and copies.",
    optionKeys: ["paper_size", "print_type"],
    optionLabels: { paper_size: "Paper Size", print_type: "Print Type" },
    defaultValues: { paper_size: "A4", print_type: "Black" },
    hiddenOptionKeys: [],
    stripMatchedOptionKeys: ["paper_size", "print_type"],
    choiceWhitelist: { paper_size: ["A4", "Legal"], print_type: ["Black", "Colored"] },
    match: (name) => /^(A4|Legal)\s+(Black|Colored)\s+Print$/i.test(name),
    variant: (name) => {
      const match = name.match(/^(A4|Legal)\s+(Black|Colored)\s+Print$/i);
      return match ? { paper_size: titleCase(match[1]), print_type: titleCase(match[2]) } : null;
    },
  },
  {
    key: "xerox",
    title: "Xerox",
    description: "Choose paper size, black or colored, pages, and copies.",
    optionKeys: ["paper_size", "print_type"],
    optionLabels: { paper_size: "Paper Size", print_type: "Print Type" },
    defaultValues: { paper_size: "A4", print_type: "Black" },
    hiddenOptionKeys: [],
    stripMatchedOptionKeys: ["paper_size"],
    match: (name) => /^Xerox\b/i.test(name),
    variant: (name) => {
      const match = name.match(/^Xerox\s+(.+)$/i);
      return match ? { paper_size: titleCase(match[1].trim()) } : null;
    },
  },
  {
    key: "photo-print",
    title: "Photo Print",
    description: "Choose photo size and finish.",
    optionKeys: ["size"],
    optionLabels: { size: "Size" },
    defaultValues: { size: "4R" },
    hiddenOptionKeys: ["paper_size", "print_type", "pages", "copies"],
    choiceWhitelist: { size: photoSizeChoices },
    match: (name) => new RegExp(`^Photo\\s+Print(?:\\s+(${photoSizePattern}))?$`, "i").test(name),
    variant: (name) => {
      const match = name.match(new RegExp(`^Photo\\s+Print\\s+(${photoSizePattern})$`, "i"));
      return match ? { size: normalizePhotoSize(match[1]) } : null;
    },
  },
  {
    key: "sticker-print",
    title: "Sticker Print",
    description: "Choose sticker material and cutting.",
    optionKeys: ["cutting"],
    optionLabels: { cutting: "Cutting" },
    defaultValues: { cutting: "Without Cutting" },
    hiddenOptionKeys: ["paper_size", "print_type", "pages", "copies"],
    stripMatchedOptionKeys: ["cutting"],
    match: (name) => /^Sticker\s+Print\b/i.test(name),
    variant: (name) => ({ cutting: /cut/i.test(name) ? "With Cutting" : "Without Cutting" }),
  },
  {
    key: "id-picture",
    title: "ID Picture",
    description: "Choose ID photo size.",
    optionKeys: ["id_size"],
    optionLabels: { id_size: "Size" },
    defaultValues: { id_size: "1x1" },
    hiddenOptionKeys: [],
    match: (name) => /(^\d+x\d+\s+ID\s+Picture$)|(^Passport\s+ID$)|(^Passport\s+ID\s+Picture$)/i.test(name),
    variant: (name) => {
      if (/passport/i.test(name)) return { id_size: "Passport" };
      const match = name.match(/^(\d+x\d+)/i);
      return match ? { id_size: match[1].toLowerCase() } : null;
    },
  },
  {
    key: "lamination",
    title: "Lamination",
    description: "Choose lamination size.",
    optionKeys: ["size"],
    optionLabels: { size: "Size" },
    defaultValues: { size: "A4" },
    hiddenOptionKeys: [],
    match: (name) => /^Lamination\b/i.test(name),
    variant: (name) => {
      const match = name.match(/^Lamination\s+(.+)$/i);
      return match ? { size: titleCase(match[1].trim()) } : null;
    },
  },
  {
    key: "binding",
    title: "Binding",
    description: "Choose binding size.",
    optionKeys: ["size"],
    optionLabels: { size: "Size" },
    defaultValues: { size: "Short" },
    hiddenOptionKeys: [],
    match: (name) => /^Binding\b/i.test(name),
    variant: (name) => {
      const match = name.match(/^Binding\s+(.+)$/i);
      return match ? { size: titleCase(match[1].trim()) } : null;
    },
  },
  {
    key: "laser-engraving",
    title: "Laser Engraving",
    description: "Choose item and design complexity.",
    optionKeys: ["item"],
    optionLabels: { item: "Item" },
    defaultValues: { item: "Keychain" },
    hiddenOptionKeys: [],
    match: (name) => /^Laser\s+Engrave\b/i.test(name),
    variant: (name) => {
      const match = name.match(/^Laser\s+Engrave\s+(.+)$/i);
      return match ? { item: titleCase(match[1].trim()) } : null;
    },
  },
];

function serviceCatalogItem(service: Service): CatalogItem {
  return {
    key: String(service.id),
    service,
    title: service.name,
    description: service.description || service.pricing_type.replace("_", " "),
    price: catalogPriceForService(service),
  };
}

function catalogPriceForService(service: Service) {
  const optionPrices = serviceOptionPrices(service);
  if (optionPrices.length) return `Starts from ${money(serviceStartingPriceValue(service))}`;
  return money(service.base_price);
}

function serviceStartingPriceValue(service: Service) {
  const optionPrices = serviceOptionPrices(service);
  if (optionPrices.length) return Math.min(...optionPrices);
  return numberValue(service.base_price);
}

function serviceOptionPrices(service: Service) {
  const variantPrices = (service.pricing_variants ?? [])
    .map((variant) => numberValue(variant.unit_price))
    .filter((price) => Number.isFinite(price) && price > 0);
  if (variantPrices.length) return variantPrices;
  const basePrice = numberValue(service.base_price);
  return (service.options ?? [])
    .filter((option) => option.option_type === "select")
    .flatMap((option) => option.choices ?? [])
    .map((choice) => {
      const modifier = numberValue(choice.price_modifier);
      if (choice.modifier_type === "override_price") return modifier;
      if (["add_fixed", "add_per_page", "add_per_copy"].includes(choice.modifier_type)) return basePrice + modifier;
      return null;
    })
    .filter((price): price is number => typeof price === "number" && Number.isFinite(price) && price > 0);
}

function normalizePhotoSize(value: string) {
  const normalized = value.trim().toUpperCase();
  return normalized === "WALLET" ? "Wallet" : normalized;
}

function profileForService(service: Service | null) {
  if (!service) return null;
  return serviceProfiles.find((profile) => profile.match(service.name)) ?? null;
}

function serviceVariant(service: Service | null) {
  if (!service) return null;
  const profile = profileForService(service);
  const values = profile?.variant(service.name) ?? null;
  return profile && values ? { profile, values } : null;
}

function serviceNameVariant(name: string) {
  const profile = serviceProfiles.find((candidate) => candidate.match(name));
  const values = profile?.variant(name) ?? null;
  return profile && values ? { profile, values } : null;
}

function preferredService(services: Service[], profile: ServiceProfile) {
  return (
    services.find((service) => {
      const variant = serviceVariant(service);
      if (!variant) return false;
      return Object.entries(profile.defaultValues).every(([key, value]) => variant.values[key] === value);
    }) ?? services[0]
  );
}

function limitProfileChoices(option: ServiceOption, profile: ServiceProfile, services: ServiceOptionSource[]) {
  const whitelist = profile.choiceWhitelist?.[option.key];
  if (!whitelist) return option;
  const serviceValues = new Set(profileValues(profile, services, option.key));
  const choices = option.choices.filter((choice) => whitelist.includes(String(choice.value)) || serviceValues.has(String(choice.value)));
  return { ...option, choices: choices.length ? choices : option.choices };
}

type ServiceOptionSource = Pick<Service, "name" | "category" | "options">;

function syntheticOption(service: Service, profile: ServiceProfile, key: string, services: Service[], index: number): ServiceOption {
  const values = profileValues(profile, services.filter((candidate) => candidate.category === service.category), key);
  return {
    id: -Math.abs(service.id * 100 + index + 1),
    service: service.id,
    name: profile.optionLabels[key] ?? fieldLabel(key),
    key,
    option_type: "select",
    is_required: true,
    sort_order: -10 + index,
    choices: values.map((value, choiceIndex) => ({
      id: -Math.abs(service.id * 1000 + index * 100 + choiceIndex + 1),
      option: -Math.abs(service.id * 100 + index + 1),
      label: value,
      value,
      price_modifier: "0",
      modifier_type: "none",
      is_default: profile.defaultValues[key] === value,
      sort_order: choiceIndex,
    })),
  };
}

function profileValues(profile: ServiceProfile, services: ServiceOptionSource[], key: string) {
  const values = new Set<string>();
  profile.choiceWhitelist?.[key]?.forEach((value) => values.add(value));
  services.forEach((service) => {
    const variant = profile.variant(service.name);
    if (variant?.[key]) values.add(variant[key]);
    service.options
      ?.find((option) => option.key === key)
      ?.choices.forEach((choice) => {
        if (!profile.choiceWhitelist?.[key] || profile.choiceWhitelist[key].includes(String(choice.value))) {
          values.add(String(choice.value));
        }
      });
  });
  if (!values.size && profile.defaultValues[key]) values.add(profile.defaultValues[key]);
  return Array.from(values);
}

function fieldLabel(key: string) {
  return key
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function hasIncompleteRequiredOptions(options: ServiceOption[], values: Record<string, string | number | boolean>) {
  return options.some((option) => {
    const rawValue = values[option.key];
    const textValue = String(rawValue ?? "").trim();
    if (option.option_type === "number") return textValue === "";
    if (!option.is_required) return false;
    if (rawValue === null || rawValue === undefined || textValue === "") return true;
    if (option.option_type === "select" && option.choices?.length) {
      return !option.choices.some((choice) => String(choice.value) === textValue || String(choice.label) === textValue);
    }
    return false;
  });
}

function stableOptionsKey(values: Record<string, string | number | boolean>) {
  return JSON.stringify(
    Object.keys(values)
      .sort()
      .reduce<Record<string, string | number | boolean>>((sortedValues, key) => {
        sortedValues[key] = values[key];
        return sortedValues;
      }, {}),
  );
}

function titleCase(value: string) {
  return value.slice(0, 1).toUpperCase() + value.slice(1).toLowerCase();
}
