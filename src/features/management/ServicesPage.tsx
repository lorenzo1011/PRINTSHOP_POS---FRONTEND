import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, FolderPlus, List, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "../../components/shared/DataTable";
import { FormDrawer } from "../../components/shared/FormDrawer";
import { PageHeader } from "../../components/shared/PageHeader";
import { StatusBadge } from "../../components/shared/StatusBadge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Field, Input, NumberInput, Select, Textarea } from "../../components/ui/form";
import { apiMessage } from "../../lib/api";
import { inventoryApi, pageItems, servicesApi } from "../../lib/resources";
import { money } from "../../lib/utils";
import type { Material, MaterialCategory, ModifierType, OptionType, Service, ServiceCategory, ServiceMaterialUsage, ServiceOption, UsageBasis } from "../../types/domain";

function zeroIfBlank(value: unknown) {
  return value === "" || value === null || value === undefined ? "0" : value;
}

function cleanServicePayload(service: Partial<Service>): Partial<Service> {
  return {
    ...service,
    base_price: zeroIfBlank(service.base_price) as Service["base_price"],
    cost_estimate: zeroIfBlank(service.cost_estimate) as Service["cost_estimate"],
    sort_order: Number(zeroIfBlank(service.sort_order)),
  };
}

function optionKeyFromName(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function optionValueFromLabel(label: string) {
  return optionKeyFromName(label.replace(/&/g, " and ")) || "option";
}

function parsePricingModes(value: string) {
  return value
    .split(",")
    .map((label) => label.trim())
    .filter(Boolean)
    .map((label) => ({ label, value: optionValueFromLabel(label) }));
}

function materialBackedOptions(service: Service) {
  return (service.options ?? []).filter((option) => option.choices?.some((choice) => choice.material));
}

function serviceStartingPrice(service: Service) {
  const variantPrices = (service.pricing_variants ?? [])
    .map((variant) => Number(variant.unit_price))
    .filter((price) => Number.isFinite(price) && price > 0);
  if (variantPrices.length) return `Starts from ${money(Math.min(...variantPrices))}`;
  const materialPrices = materialBackedOptions(service)
    .flatMap((option) => option.choices ?? [])
    .map((choice) => Number(choice.price_modifier))
    .filter((price) => Number.isFinite(price) && price > 0);
  return materialPrices.length ? `Starts from ${money(Math.min(...materialPrices))}` : money(service.base_price);
}

function materialPriceSummary(service: Service, materialId: unknown, fallback: string | number) {
  const variantPrices = (service.pricing_variants ?? [])
    .filter((variant) => String(variant.material ?? "") === String(materialId ?? ""))
    .map((variant) => Number(variant.unit_price))
    .filter((price) => Number.isFinite(price) && price > 0);
  return variantPrices.length ? `Starts from ${money(Math.min(...variantPrices))}` : money(fallback);
}

export function ServicesPage() {
  const [editingService, setEditingService] = useState<Partial<Service> | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: ["service-categories"], queryFn: () => servicesApi.categories({ is_active: "true", page_size: 100 }) });
  const services = useQuery({ queryKey: ["services-management"], queryFn: () => servicesApi.list({ page_size: 100 }) });
  const materials = useQuery({ queryKey: ["materials", "service-usage"], queryFn: () => inventoryApi.materials({ is_active: "true", page_size: 300 }) });
  const materialCategories = useQuery({ queryKey: ["material-categories", "service-usage"], queryFn: () => inventoryApi.categories({ page_size: 500 }) });
  const saveService = useMutation({
    mutationFn: (service: Partial<Service>) => {
      const payload = cleanServicePayload(service);
      return service.id ? servicesApi.update(service.id, payload) : servicesApi.create(payload);
    },
    onSuccess: (service) => {
      toast.success("Service saved");
      setEditingService(service);
      queryClient.invalidateQueries({ queryKey: ["services-management"] });
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not save service")),
  });
  const createCategory = useMutation({
    mutationFn: () => servicesApi.createCategory({ name: categoryName }),
    onSuccess: () => {
      toast.success("Category created");
      setCategoryName("");
      queryClient.invalidateQueries({ queryKey: ["service-categories"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not create category")),
  });
  const deleteCategory = useMutation({
    mutationFn: (category: ServiceCategory) => servicesApi.deleteCategory(category.id),
    onSuccess: () => {
      toast.success("Category removed");
      queryClient.invalidateQueries({ queryKey: ["service-categories"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not remove category")),
  });
  const categoryRows = pageItems(categories.data);
  const previewCategories = categoryRows.slice(0, 8);
  const hiddenCategoryCount = Math.max(0, categoryRows.length - previewCategories.length);
  const categoryMap = new Map(categoryRows.map((category) => [category.id, category.name]));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Services Management"
        description="Manage service catalog, pricing, categories, and dynamic options."
        actions={
          <Button
            onClick={() =>
              setEditingService({
                name: "",
                base_price: "0",
                cost_estimate: "0",
                pricing_type: "fixed",
                category: pageItems(categories.data)[0]?.id,
                is_active: true,
                is_taxable: true,
                sort_order: 0,
              })
            }
          >
            <Plus className="h-4 w-4" />
            New service
          </Button>
        }
      />
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Categories</CardTitle>
          <Button variant="secondary" size="sm" onClick={() => setCategoriesOpen(true)} disabled={!categoryRows.length}>
            <List className="h-4 w-4" />
            View all
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input placeholder="New category name" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} />
            <Button className="min-w-36 whitespace-nowrap" disabled={!categoryName || createCategory.isPending} onClick={() => createCategory.mutate()}>
              <FolderPlus className="h-4 w-4" />
              Add category
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {previewCategories.map((category) => (
              <span key={category.id} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">
                {category.name}
              </span>
            ))}
            {hiddenCategoryCount ? (
              <button className="rounded-full bg-slate-950 px-3 py-1 text-sm font-semibold text-white" onClick={() => setCategoriesOpen(true)}>
                +{hiddenCategoryCount} more
              </button>
            ) : null}
            {!categories.isLoading && !categoryRows.length ? (
              <span className="text-sm text-slate-500">No categories yet. Create one before saving a service.</span>
            ) : null}
          </div>
        </CardContent>
      </Card>
      <DataTable
        rows={pageItems(services.data)}
        columns={[
          { key: "name", header: "Service", cell: (row) => <span className="font-semibold">{row.name}</span> },
          { key: "category", header: "Category", cell: (row) => row.material_category_name ?? categoryMap.get(row.category) ?? row.category },
          {
            key: "materials",
            header: "Options / Materials",
            cell: (row) => {
              const materialOptions = materialBackedOptions(row);
              if (!materialOptions.length) return <span className="text-sm text-slate-500">{serviceStartingPrice(row)}</span>;
              return (
                <div className="space-y-1">
                  {materialOptions.flatMap((option) => option.choices ?? []).map((choice) => (
                    <div key={choice.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="max-w-72 truncate text-slate-700">{choice.material_name ?? choice.label}</span>
                      <span className="font-semibold text-slate-950">{materialPriceSummary(row, choice.material, choice.price_modifier)}</span>
                    </div>
                  ))}
                </div>
              );
            },
          },
          { key: "price", header: "Price", cell: (row) => serviceStartingPrice(row) },
          { key: "active", header: "Status", cell: (row) => <StatusBadge value={row.is_active ? "active" : "inactive"} /> },
          { key: "actions", header: "", cell: (row) => <Button variant="secondary" size="sm" onClick={() => setEditingService(row)}>Edit</Button> },
        ]}
      />
      <FormDrawer open={Boolean(editingService)} onOpenChange={(open) => !open && setEditingService(null)} title={editingService?.id ? "Edit service" : "New service"}>
        {editingService ? (
          <ServiceForm
            key={editingService.id ?? "new-service"}
            value={editingService}
            categories={pageItems(categories.data)}
            materialCategories={pageItems(materialCategories.data)}
            materials={pageItems(materials.data)}
            categoryLoading={categories.isLoading}
            onChange={setEditingService}
            onCreateCategory={async (name) => {
              const category = await servicesApi.createCategory({ name });
              await queryClient.invalidateQueries({ queryKey: ["service-categories"] });
              setEditingService({ ...editingService, category: category.id });
              return category;
            }}
            onSubmit={() => saveService.mutate(editingService)}
            onRefreshService={async (id) => {
              const service = await servicesApi.get(id);
              setEditingService(service);
              await queryClient.invalidateQueries({ queryKey: ["services-management"] });
              await queryClient.invalidateQueries({ queryKey: ["services"] });
              await queryClient.invalidateQueries({ queryKey: ["materials"] });
            }}
            loading={saveService.isPending}
          />
        ) : null}
      </FormDrawer>
      <ServiceCategoryListDialog
        open={categoriesOpen}
        onOpenChange={setCategoriesOpen}
        categories={categoryRows}
        deletingId={deleteCategory.variables?.id}
        onDelete={(category) => deleteCategory.mutate(category)}
      />
    </div>
  );
}

function ServiceCategoryListDialog({
  open,
  onOpenChange,
  categories,
  deletingId,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: ServiceCategory[];
  deletingId?: number;
  onDelete: (category: ServiceCategory) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[82vh] w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-lg bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-950">Service categories</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-slate-500">View and remove unused service categories.</Dialog.Description>
            </div>
            <Dialog.Close className="rounded-md p-2 text-slate-400 hover:bg-slate-100">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>
          <div className="max-h-[62vh] overflow-y-auto p-5">
            <div className="space-y-2">
              {categories.map((category) => (
                <div key={category.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                  <div>
                    <p className="font-semibold text-slate-950">{category.name}</p>
                    <p className="text-xs text-slate-500">Sort order {category.sort_order ?? 0}</p>
                  </div>
                  <Button variant="danger" size="sm" disabled={deletingId === category.id} onClick={() => onDelete(category)}>
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function formatConditions(conditions: Record<string, string | number | boolean>) {
  return Object.entries(conditions)
    .map(([key, value]) => `${key.replaceAll("_", " ")} = ${String(value)}`)
    .join(", ");
}

function ServiceForm({
  value,
  categories,
  materialCategories,
  materials,
  categoryLoading,
  onChange,
  onCreateCategory,
  onSubmit,
  onRefreshService,
  loading,
}: {
  value: Partial<Service>;
  categories: ServiceCategory[];
  materialCategories: MaterialCategory[];
  materials: Material[];
  categoryLoading: boolean;
  onChange: (value: Partial<Service>) => void;
  onCreateCategory: (name: string) => Promise<ServiceCategory>;
  onSubmit: () => void;
  onRefreshService: (id: number) => Promise<void>;
  loading: boolean;
}) {
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [optionDraft, setOptionDraft] = useState({
    name: "",
    option_type: "number" as OptionType,
    is_required: false,
    choicesText: "",
  });
  const [creatingOption, setCreatingOption] = useState(false);
  const [usageDraft, setUsageDraft] = useState<Partial<ServiceMaterialUsage> & { condition_key?: string; condition_value?: string }>({
    material: materials[0]?.id,
    quantity_used_per_unit: "1",
    usage_basis: "item_quantity",
    option_conditions: {},
    is_active: true,
    condition_key: "",
    condition_value: "",
  });
  const [savingUsage, setSavingUsage] = useState(false);
  const materialBackedOption = value.options?.find((option) => option.choices?.some((choice) => choice.material));
  const printModeOption = value.options?.find((option) => option.key === "print_mode")
    ?? value.options?.find((option) =>
      !option.choices?.some((choice) => choice.material)
      && (value.pricing_variants ?? []).some((variant) => Object.prototype.hasOwnProperty.call(variant.option_conditions ?? {}, option.key)),
    );
  const materialBackedUsage = (value.material_usages ?? []).find((usage) =>
    materialBackedOption ? Object.prototype.hasOwnProperty.call(usage.option_conditions ?? {}, materialBackedOption.key) : false,
  );
  const [materialOptionName, setMaterialOptionName] = useState(materialBackedOption?.name ?? "Material / Size");
  const [pricingModesText, setPricingModesText] = useState((printModeOption?.choices ?? []).map((choice) => choice.label).join(", "));
  const [materialUsageBasis, setMaterialUsageBasis] = useState<UsageBasis>(materialBackedUsage?.usage_basis ?? "item_quantity");
  const [materialQuantityUsed, setMaterialQuantityUsed] = useState(String(materialBackedUsage?.quantity_used_per_unit ?? "1"));
  const [materialChoiceEnabled, setMaterialChoiceEnabled] = useState<Record<number, boolean>>({});
  const [materialChoicePrices, setMaterialChoicePrices] = useState<Record<number, string>>({});
  const [materialModePrices, setMaterialModePrices] = useState<Record<string, string>>({});
  const [savingMaterialChoices, setSavingMaterialChoices] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const selectedMaterialCategoryId = value.material_category ? Number(value.material_category) : null;
  const categoryMaterialsQuery = useQuery({
    queryKey: ["materials", "service-usage", selectedMaterialCategoryId],
    queryFn: () => inventoryApi.materials({ category: selectedMaterialCategoryId!, is_active: "true", page_size: 500 }),
    enabled: Boolean(selectedMaterialCategoryId),
  });
  const fetchedCategoryMaterials = pageItems(categoryMaterialsQuery.data);
  const categoryMaterials = selectedMaterialCategoryId
    ? fetchedCategoryMaterials.length || categoryMaterialsQuery.isSuccess
      ? fetchedCategoryMaterials
      : materials.filter((material) => Number(material.category) === selectedMaterialCategoryId)
    : [];
  const materialChoiceByMaterial = new Map(
    (materialBackedOption?.choices ?? [])
      .filter((choice) => choice.material)
      .map((choice) => [Number(choice.material), choice]),
  );
  const pricingModes = parsePricingModes(pricingModesText);
  const printModeKey = printModeOption?.key ?? "print_mode";

  function materialRowEnabled(material: Material) {
    return materialChoiceEnabled[material.id] ?? materialChoiceByMaterial.has(material.id);
  }

  function materialRowPrice(material: Material) {
    const variantPrices = (value.pricing_variants ?? [])
      .filter((variant) => Number(variant.material) === material.id)
      .map((variant) => Number(variant.unit_price))
      .filter((price) => Number.isFinite(price) && price > 0);
    const fallback = variantPrices.length ? Math.min(...variantPrices) : materialChoiceByMaterial.get(material.id)?.price_modifier;
    return materialChoicePrices[material.id] ?? String(fallback ?? "");
  }

  function materialModePrice(material: Material, modeValue: string) {
    const stateKey = `${material.id}:${modeValue}`;
    const variant = (value.pricing_variants ?? []).find(
      (candidate) =>
        Number(candidate.material) === material.id
        && String(candidate.option_conditions?.[materialBackedOption?.key ?? "material"] ?? "") === String(material.id)
        && String(candidate.option_conditions?.[printModeKey] ?? "") === modeValue,
    );
    return materialModePrices[stateKey] ?? String(variant?.unit_price ?? "");
  }

  function resetUsageDraft() {
    setUsageDraft({
      material: materials[0]?.id,
      quantity_used_per_unit: "1",
      usage_basis: "item_quantity",
      option_conditions: {},
      is_active: true,
      condition_key: "",
      condition_value: "",
    });
  }

  async function createInlineCategory() {
    if (!newCategoryName.trim()) return;
    setCreatingCategory(true);
    try {
      const category = await onCreateCategory(newCategoryName.trim());
      toast.success(`Category "${category.name}" created`);
      setNewCategoryName("");
    } catch (error) {
      toast.error(apiMessage(error, "Could not create category"));
    } finally {
      setCreatingCategory(false);
    }
  }

  async function createOption() {
    if (!value.id || !optionDraft.name.trim()) return;
    setCreatingOption(true);
    try {
      const choices = optionDraft.choicesText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, index) => {
          const [label, rawValue, rawPrice, rawModifier] = line.split("|").map((part) => part?.trim());
          return {
            label,
            value: rawValue || label,
            price_modifier: rawPrice || "0",
            modifier_type: (rawModifier || "none") as ModifierType,
            sort_order: index,
            is_default: index === 0,
          };
        });
      await servicesApi.createOption(value.id, {
        name: optionDraft.name,
        option_type: optionDraft.option_type,
        is_required: optionDraft.is_required,
        sort_order: value.options?.length ?? 0,
        choices,
      } as Partial<ServiceOption>);
      toast.success("Service option added");
      setOptionDraft({ name: "", option_type: "number", is_required: false, choicesText: "" });
      await onRefreshService(value.id);
    } catch (error) {
      toast.error(apiMessage(error, "Could not create service option"));
    } finally {
      setCreatingOption(false);
    }
  }

  async function saveMaterialUsage() {
    if (!value.id || !usageDraft.material || !usageDraft.quantity_used_per_unit) return;
    const optionConditions =
      usageDraft.condition_key && usageDraft.condition_value
        ? { [usageDraft.condition_key]: usageDraft.condition_value }
        : {};
    setSavingUsage(true);
    try {
      const payload = {
        material: Number(usageDraft.material),
        quantity_used_per_unit: String(usageDraft.quantity_used_per_unit),
        usage_basis: usageDraft.usage_basis ?? "item_quantity",
        option_conditions: optionConditions,
        is_active: usageDraft.is_active ?? true,
      };
      if (usageDraft.id) await servicesApi.updateMaterialUsage(usageDraft.id, payload);
      else await servicesApi.createMaterialUsage(value.id, payload);
      toast.success("Material usage saved");
      resetUsageDraft();
      await onRefreshService(value.id);
    } catch (error) {
      toast.error(apiMessage(error, "Could not save material usage"));
    } finally {
      setSavingUsage(false);
    }
  }

  async function removeMaterialUsage(usage: ServiceMaterialUsage) {
    if (!value.id) return;
    try {
      await servicesApi.deleteMaterialUsage(usage.id);
      toast.success("Material usage removed");
      await onRefreshService(value.id);
    } catch (error) {
      toast.error(apiMessage(error, "Could not remove material usage"));
    }
  }

  async function saveMaterialChoices() {
    if (!value.id || !selectedMaterialCategoryId || !categoryMaterials.length) return;
    const selectedMaterials = categoryMaterials.filter(materialRowEnabled);
    if (!selectedMaterials.length) {
      toast.error("Select at least one material for this service");
      return;
    }
    if (pricingModes.length) {
      const missingPrice = selectedMaterials.some((material) => pricingModes.some((mode) => !materialModePrice(material, mode.value)));
      if (missingPrice) {
        toast.error("Enter every print mode price for selected materials");
        return;
      }
    }
    const optionKey = materialBackedOption?.key || optionKeyFromName(materialOptionName || "material") || "material";
    setSavingMaterialChoices(true);
    try {
      const service = await servicesApi.configureMaterialOptions(value.id, {
        material_category: selectedMaterialCategoryId,
        option_name: materialOptionName || "Material / Size",
        option_key: optionKey,
        print_mode_option_name: "Print Mode",
        print_mode_option_key: printModeKey,
        print_modes: pricingModes.length ? pricingModes : undefined,
        quantity_used_per_unit: materialQuantityUsed || "1",
        usage_basis: materialUsageBasis,
        choices: selectedMaterials.map((material) => ({
          material: material.id,
          price: materialRowPrice(material) || "0",
          mode_prices: pricingModes.length
            ? pricingModes.map((mode) => ({
              mode: mode.value,
              price: materialModePrice(material, mode.value) || "0",
            }))
            : undefined,
        })),
      });
      toast.success("Material choices connected");
      onChange(service);
      await onRefreshService(value.id);
    } catch (error) {
      toast.error(apiMessage(error, "Could not connect material choices"));
    } finally {
      setSavingMaterialChoices(false);
    }
  }

  function editMaterialUsage(usage: ServiceMaterialUsage) {
    const [conditionKey, conditionValue] = Object.entries(usage.option_conditions ?? {})[0] ?? ["", ""];
    setUsageDraft({
      ...usage,
      condition_key: conditionKey,
      condition_value: String(conditionValue ?? ""),
    });
  }

  const selectedConditionOption = value.options?.find((option) => option.key === usageDraft.condition_key);
  const selectedInventoryCategoryName = materialCategories.find((category) => Number(category.id) === selectedMaterialCategoryId)?.name;
  const configuredMaterialsCount = materialBackedOption?.choices?.filter((choice) => choice.material).length ?? 0;

  return (
    <div className="space-y-5">
      <section className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Service details</h3>
          <p className="mt-1 text-sm text-slate-500">This is what the cashier sees in POS.</p>
        </div>
        <Field label="Service name">
          <Input placeholder="Example: Photo Print Satin" value={value.name ?? ""} onChange={(event) => onChange({ ...value, name: event.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Service category">
            <Select value={value.category ?? ""} disabled={categoryLoading || !categories.length} onChange={(event) => onChange({ ...value, category: Number(event.target.value) })}>
              <option value="">{categoryLoading ? "Loading..." : categories.length ? "Select category" : "No category yet"}</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </Select>
          </Field>
          <Field label="Price type">
            <Select value={value.pricing_type ?? "fixed"} onChange={(event) => onChange({ ...value, pricing_type: event.target.value as Service["pricing_type"] })}>
              <option value="fixed">Fixed</option>
              <option value="per_piece">Per piece</option>
              <option value="per_page">Per page</option>
              <option value="per_copy">Per copy</option>
              <option value="per_size">Per size</option>
              <option value="dynamic">Dynamic</option>
              <option value="custom">Custom</option>
            </Select>
          </Field>
        </div>
        <Field label="Description">
          <Textarea
            className="min-h-20"
            placeholder="Short note shown in service cards"
            value={value.description ?? ""}
            onChange={(event) => onChange({ ...value, description: event.target.value })}
          />
        </Field>
        <Field label="Status">
          <Select value={String(value.is_active ?? true)} onChange={(event) => onChange({ ...value, is_active: event.target.value === "true" })}>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </Field>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button disabled={!value.name || !value.category || loading} onClick={onSubmit}>
            {value.id ? "Save changes" : "Create service"}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowNewCategory((open) => !open)}>
            <FolderPlus className="h-4 w-4" />
            New category
            <ChevronDown className={`h-4 w-4 transition ${showNewCategory ? "rotate-180" : ""}`} />
          </Button>
        </div>
        {showNewCategory ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input placeholder="Example: Tarpaulin Printing" value={newCategoryName} onChange={(event) => setNewCategoryName(event.target.value)} />
            <Button type="button" variant="secondary" disabled={!newCategoryName.trim() || creatingCategory} onClick={createInlineCategory}>
                <FolderPlus className="h-4 w-4" />
                Create
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="border-t border-slate-200 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-950">Inventory material prices</h3>
            <p className="mt-1 text-sm text-slate-500">Choose one inventory category, then set the selling price beside each material.</p>
          </div>
          {configuredMaterialsCount ? (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{configuredMaterialsCount} connected</span>
          ) : null}
        </div>
        <div className="mt-4 space-y-4">
          <Field label="Inventory category">
            <Select
              value={value.material_category ?? ""}
              disabled={!materialCategories.length || !value.id}
              onChange={(event) =>
                onChange({
                  ...value,
                  material_category: event.target.value ? Number(event.target.value) : null,
                })
              }
            >
              <option value="">{value.id ? materialCategories.length ? "Select material category" : "Create inventory categories first" : "Create service first"}</option>
              {materialCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
            {!value.id ? <p className="text-xs text-slate-500">Create the service first, then its materials will appear here.</p> : null}
          </Field>
          <Field label="Pricing modes" hint="Optional. Separate modes with commas, for example: Black & White, Colored. Leave blank for one price per material.">
            <Input
              value={pricingModesText}
              placeholder="Black & White, Colored"
              disabled={!value.id}
              onChange={(event) => setPricingModesText(event.target.value)}
            />
          </Field>
          {value.id ? (
            selectedMaterialCategoryId ? (
              categoryMaterialsQuery.isFetching && !categoryMaterials.length ? (
                <p className="rounded-lg border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">Loading materials...</p>
              ) : categoryMaterials.length ? (
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                  <div className="min-w-[720px]">
                    <div
                      className="grid gap-3 border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase text-slate-500"
                      style={{ gridTemplateColumns: pricingModes.length ? `44px minmax(220px,1fr) 130px repeat(${pricingModes.length}, 140px)` : "44px minmax(220px,1fr) 130px 140px" }}
                    >
                      <span />
                      <span>Material</span>
                      <span>Stock</span>
                      {pricingModes.length ? pricingModes.map((mode) => <span key={mode.value}>{mode.label} price</span>) : <span>Sell price</span>}
                    </div>
                    {categoryMaterials.map((material) => (
                      <div
                        key={material.id}
                        className="grid items-center gap-3 border-b border-slate-100 px-3 py-2 last:border-b-0"
                        style={{ gridTemplateColumns: pricingModes.length ? `44px minmax(220px,1fr) 130px repeat(${pricingModes.length}, 140px)` : "44px minmax(220px,1fr) 130px 140px" }}
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4"
                          checked={materialRowEnabled(material)}
                          onChange={(event) => setMaterialChoiceEnabled({ ...materialChoiceEnabled, [material.id]: event.target.checked })}
                        />
                        <div>
                          <p className="font-medium text-slate-950">{material.name}</p>
                          <p className="text-xs text-slate-500">{material.sku || "No SKU"} · {material.unit}</p>
                        </div>
                        <span className="text-sm text-slate-600">{material.current_stock} {material.unit}</span>
                        {pricingModes.length ? (
                          pricingModes.map((mode) => (
                            <NumberInput
                              key={mode.value}
                              step="0.01"
                              value={materialModePrice(material, mode.value)}
                              placeholder="0.00"
                              disabled={!materialRowEnabled(material)}
                              onValueChange={(raw) => setMaterialModePrices({ ...materialModePrices, [`${material.id}:${mode.value}`]: raw })}
                            />
                          ))
                        ) : (
                          <NumberInput
                            step="0.01"
                            value={materialRowPrice(material)}
                            placeholder="0.00"
                            disabled={!materialRowEnabled(material)}
                            onValueChange={(raw) => setMaterialChoicePrices({ ...materialChoicePrices, [material.id]: raw })}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">No active materials in {selectedInventoryCategoryName ?? "this category"} yet.</p>
              )
            ) : (
              <p className="rounded-lg border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">Select an inventory category to show its materials.</p>
            )
          ) : (
            <p className="rounded-lg border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">Create the service first, then connect material prices.</p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant={showAdvanced ? "secondary" : "ghost"}
              size="sm"
              aria-expanded={showAdvanced}
              onClick={() => setShowAdvanced((open) => !open)}
            >
              <SlidersHorizontal className="h-4 w-4" />
              {showAdvanced ? "Hide advanced settings" : "Show advanced settings"}
              <ChevronDown className={`h-4 w-4 transition ${showAdvanced ? "rotate-180" : ""}`} />
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!value.id || !selectedMaterialCategoryId || !categoryMaterials.some(materialRowEnabled) || savingMaterialChoices}
              onClick={saveMaterialChoices}
            >
              {materialBackedOption ? "Save material prices" : "Connect materials"}
            </Button>
          </div>
          {showAdvanced ? (
            <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-950">
                <SlidersHorizontal className="h-4 w-4" />
                Advanced material settings
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
              <Field label="POS option label">
                <Input value={materialOptionName} placeholder="Material / Size" onChange={(event) => setMaterialOptionName(event.target.value)} />
              </Field>
              <Field label="Quantity deducted">
                <NumberInput min="0.001" step="0.001" value={materialQuantityUsed} placeholder="1" onValueChange={(raw) => setMaterialQuantityUsed(raw)} />
              </Field>
              <Field label="Deduction basis">
                <Select value={materialUsageBasis} onChange={(event) => setMaterialUsageBasis(event.target.value as UsageBasis)}>
                  <option value="item_quantity">Item quantity</option>
                  <option value="pages">Pages</option>
                  <option value="copies">Copies</option>
                  <option value="pages_x_copies">Pages x copies</option>
                </Select>
              </Field>
              <Field label="Cost estimate">
                <NumberInput step="0.01" value={value.cost_estimate ?? "0"} placeholder="0.00" onValueChange={(raw) => onChange({ ...value, cost_estimate: raw })} />
              </Field>
              <Field label="Sort order">
                <NumberInput value={value.sort_order ?? 0} placeholder="Sort order" onValueChange={(_, numeric) => onChange({ ...value, sort_order: numeric })} />
              </Field>
              </div>
            </div>
          ) : null}
        </div>
      </section>
      {showAdvanced ? (
        <>
      <div className="border-t border-slate-200 pt-5">
        <h3 className="text-base font-semibold text-slate-950">Materials used</h3>
        <p className="mt-1 text-sm text-slate-500">Define inventory materials deducted when this service is completed.</p>
        {value.id ? (
          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              {(value.material_usages ?? []).map((usage) => (
                <div key={usage.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-950">{usage.material_name ?? `Material #${usage.material}`}</p>
                      <p className="text-xs text-slate-500">
                        {usage.quantity_used_per_unit} per {usage.usage_basis.replaceAll("_", " ")}
                        {Object.keys(usage.option_conditions ?? {}).length ? ` · when ${formatConditions(usage.option_conditions)}` : ""}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" onClick={() => editMaterialUsage(usage)}>Edit</Button>
                      <Button variant="danger" size="sm" onClick={() => removeMaterialUsage(usage)}>Remove</Button>
                    </div>
                  </div>
                </div>
              ))}
              {!value.material_usages?.length ? <p className="rounded-lg border border-dashed border-slate-200 p-4 text-sm text-slate-500">No material usage rules yet.</p> : null}
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="mb-3 text-sm font-semibold text-slate-800">{usageDraft.id ? "Edit usage rule" : "Add usage rule"}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Material">
                  <Select value={usageDraft.material ?? ""} disabled={!materials.length} onChange={(event) => setUsageDraft({ ...usageDraft, material: Number(event.target.value) })}>
                    <option value="">{materials.length ? "Select material" : "Create inventory material first"}</option>
                    {materials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name} ({material.current_stock} {material.unit})
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Quantity used">
                  <NumberInput min="0.001" step="0.001" value={usageDraft.quantity_used_per_unit ?? "1"} placeholder="Quantity" onValueChange={(raw) => setUsageDraft({ ...usageDraft, quantity_used_per_unit: raw })} />
                </Field>
                <Field label="Usage basis">
                  <Select value={usageDraft.usage_basis ?? "item_quantity"} onChange={(event) => setUsageDraft({ ...usageDraft, usage_basis: event.target.value as UsageBasis })}>
                    <option value="item_quantity">Item quantity</option>
                    <option value="pages">Pages</option>
                    <option value="copies">Copies</option>
                    <option value="pages_x_copies">Pages x copies</option>
                  </Select>
                </Field>
                <Field label="Active">
                  <Select value={String(usageDraft.is_active ?? true)} onChange={(event) => setUsageDraft({ ...usageDraft, is_active: event.target.value === "true" })}>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </Select>
                </Field>
                <Field label="Condition option">
                  <Select value={usageDraft.condition_key ?? ""} onChange={(event) => setUsageDraft({ ...usageDraft, condition_key: event.target.value, condition_value: "" })}>
                    <option value="">Always use</option>
                    {(value.options ?? []).map((option) => (
                      <option key={option.id} value={option.key}>{option.name}</option>
                    ))}
                  </Select>
                </Field>
                {usageDraft.condition_key ? (
                  <Field label="Condition value">
                    {selectedConditionOption?.option_type === "select" ? (
                      <Select value={usageDraft.condition_value ?? ""} onChange={(event) => setUsageDraft({ ...usageDraft, condition_value: event.target.value })}>
                        <option value="">Select value</option>
                        {selectedConditionOption.choices.map((choice) => (
                          <option key={choice.id} value={choice.value}>{choice.label}</option>
                        ))}
                      </Select>
                    ) : (
                      <Input value={usageDraft.condition_value ?? ""} onChange={(event) => setUsageDraft({ ...usageDraft, condition_value: event.target.value })} />
                    )}
                  </Field>
                ) : null}
              </div>
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" disabled={!usageDraft.material || !usageDraft.quantity_used_per_unit || savingUsage} onClick={saveMaterialUsage}>
                  {usageDraft.id ? "Save usage" : "Add usage"}
                </Button>
                {usageDraft.id ? <Button variant="ghost" onClick={resetUsageDraft}>Cancel edit</Button> : null}
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Save the service first, then connect inventory materials.</p>
        )}
      </div>
      <div className="border-t border-slate-200 pt-5">
        <h3 className="text-base font-semibold text-slate-950">Dynamic options</h3>
        <p className="mt-1 text-sm text-slate-500">Use these for pages, copies, paper size, finish, material, or any option needed by pricing.</p>
        {value.id ? (
          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              {(value.options ?? []).map((option) => (
                <div key={option.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{option.name}</p>
                      <p className="text-xs text-slate-500">{option.key} · {option.option_type} · {option.is_required ? "required" : "optional"}</p>
                    </div>
                    <StatusBadge value={`${option.choices?.length ?? 0} choices`} />
                  </div>
                  {option.choices?.length ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {option.choices.map((choice) => (
                        <span key={choice.id} className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700">
                          {choice.label}
                          {choice.material ? ` · ${money(choice.price_modifier)}` : ""}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
              {!value.options?.length ? <p className="rounded-lg border border-dashed border-slate-200 p-4 text-sm text-slate-500">No dynamic options yet.</p> : null}
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="mb-3 text-sm font-semibold text-slate-800">Add option</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Option name"><Input placeholder="Pages, Copies, Paper Size" value={optionDraft.name} onChange={(event) => setOptionDraft({ ...optionDraft, name: event.target.value })} /></Field>
                <Field label="Type">
                  <Select value={optionDraft.option_type} onChange={(event) => setOptionDraft({ ...optionDraft, option_type: event.target.value as OptionType })}>
                    <option value="number">Number</option>
                    <option value="select">Select</option>
                    <option value="text">Text</option>
                    <option value="boolean">Boolean</option>
                  </Select>
                </Field>
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={optionDraft.is_required} onChange={(event) => setOptionDraft({ ...optionDraft, is_required: event.target.checked })} />
                Required
              </label>
              {optionDraft.option_type === "select" ? (
                <Field label="Choices">
                  <Textarea
                    placeholder={"One per line: Label | value | price_modifier | modifier_type\nExample: Legal | Legal | 1 | add_per_page"}
                    value={optionDraft.choicesText}
                    onChange={(event) => setOptionDraft({ ...optionDraft, choicesText: event.target.value })}
                  />
                  <p className="text-xs text-slate-500">Modifier types: none, add_fixed, add_per_page, add_per_copy, multiply, override_price.</p>
                </Field>
              ) : null}
              <Button className="mt-3" variant="secondary" disabled={!optionDraft.name.trim() || creatingOption} onClick={createOption}>
                <Plus className="h-4 w-4" />
                Add option
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Save the service first, then add pages/copies/select options.</p>
        )}
      </div>
        </>
      ) : null}
    </div>
  );
}
