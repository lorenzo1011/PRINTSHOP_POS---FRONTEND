import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FileText, RefreshCw, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "../../components/shared/DataTable";
import { FormDrawer } from "../../components/shared/FormDrawer";
import { PageHeader } from "../../components/shared/PageHeader";
import { ReceiptPreview } from "../../components/shared/ReceiptPreview";
import { openReceiptPrint } from "../../components/shared/receipt-utils";
import { StatusBadge } from "../../components/shared/StatusBadge";
import { Button } from "../../components/ui/button";
import { Field, Input, Select, Textarea } from "../../components/ui/form";
import { apiMessage } from "../../lib/api";
import { pageItems, salesApi, settingsApi } from "../../lib/resources";
import { money } from "../../lib/utils";
import type { Sale, SaleItem } from "../../types/domain";

export function SalesHistoryPage() {
  const [filters, setFilters] = useState({ search: "", status: "", payment_method: "", start_date: "", end_date: "" });
  const [selected, setSelected] = useState<Sale | null>(null);
  const [reason, setReason] = useState("");
  const queryClient = useQueryClient();
  const sales = useQuery({ queryKey: ["sales", filters], queryFn: () => salesApi.list({ ...filters, page_size: 50 }) });
  const receipt = useQuery({ queryKey: ["receipt", selected?.id], queryFn: () => salesApi.receipt(selected!.id), enabled: Boolean(selected?.id && selected.status === "completed") });
  const settings = useQuery({ queryKey: ["store-settings"], queryFn: settingsApi.get, staleTime: 5 * 60 * 1000 });
  const voidRequest = useMutation({
    mutationFn: (sale: Sale) => salesApi.voidRequest(sale.id, { reason, void_type: "full_sale_void" }),
    onSuccess: () => {
      toast.success("Void request submitted");
      setReason("");
      queryClient.invalidateQueries({ queryKey: ["sales"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not request void")),
  });
  const refundRequest = useMutation({
    mutationFn: (sale: Sale) => salesApi.refundRequest(sale.id, { amount: sale.total_amount, reason }),
    onSuccess: () => {
      toast.success("Refund request submitted");
      setReason("");
    },
    onError: (error) => toast.error(apiMessage(error, "Could not request refund")),
  });
  const itemVoidRequest = useMutation({
    mutationFn: (item: SaleItem) => {
      if (!selected) throw new Error("No sale selected");
      return salesApi.itemVoidRequest(selected.id, item.id, { reason });
    },
    onSuccess: () => {
      toast.success("Item void request submitted");
      setReason("");
      queryClient.invalidateQueries({ queryKey: ["sales"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not request item void")),
  });
  const reprint = useMutation({
    mutationFn: (sale: Sale) => salesApi.reprint(sale.id),
    onSuccess: () => toast.success("Reprint logged"),
    onError: (error) => toast.error(apiMessage(error, "Could not log reprint")),
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Sales History" description="Search receipts, inspect sale details, and request voids or refunds." />
      <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-5">
        <Input placeholder="Receipt, customer, cashier" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
        <Select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
          <option value="">Any status</option>
          <option value="draft">Draft</option>
          <option value="completed">Completed</option>
          <option value="voided">Voided</option>
          <option value="refunded">Refunded</option>
        </Select>
        <Select value={filters.payment_method} onChange={(event) => setFilters({ ...filters, payment_method: event.target.value })}>
          <option value="">Any payment</option>
          <option value="cash">Cash</option>
          <option value="gcash">GCash</option>
          <option value="maya">Maya</option>
          <option value="bank_transfer">Bank transfer</option>
          <option value="card">Card</option>
        </Select>
        <label className="space-y-1 text-xs font-semibold uppercase text-slate-500">
          <span>Start</span>
          <Input type="date" value={filters.start_date} onChange={(event) => setFilters({ ...filters, start_date: event.target.value })} />
        </label>
        <label className="space-y-1 text-xs font-semibold uppercase text-slate-500">
          <span>End</span>
          <Input type="date" value={filters.end_date} onChange={(event) => setFilters({ ...filters, end_date: event.target.value })} />
        </label>
      </div>
      <DataTable
        rows={pageItems(sales.data)}
        columns={[
          { key: "receipt", header: "Receipt", cell: (row) => <span className="font-semibold">{row.receipt_number || `Sale #${row.id}`}</span> },
          { key: "status", header: "Status", cell: (row) => <StatusBadge value={row.status} /> },
          { key: "payment", header: "Payment", cell: (row) => <StatusBadge value={row.payment_status} /> },
          { key: "total", header: "Total", cell: (row) => money(row.total_amount) },
          { key: "date", header: "Date", cell: (row) => new Date(row.created_at ?? "").toLocaleString() },
          {
            key: "actions",
            header: "",
            cell: (row) => (
              <Button variant="secondary" size="sm" onClick={() => setSelected(row)}>
                <Eye className="h-4 w-4" />
                View
              </Button>
            ),
          },
        ]}
      />
      <FormDrawer open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)} title={selected?.receipt_number || "Sale detail"}>
        {selected ? (
          <div className="space-y-5">
            <ReceiptPreview receipt={receipt.data} sale={selected} />
            <Field label="Reason for void/refund">
              <Textarea value={reason} onChange={(event) => setReason(event.target.value)} />
            </Field>
            <div className="space-y-2">
              {selected.items?.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-950">{item.service_name_snapshot}</p>
                      <p className="text-xs text-slate-500">
                        Qty {Number(item.quantity)} · {item.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{money(item.total_amount)}</span>
                      {selected.status === "completed" && item.status === "active" ? (
                        <Button variant="danger" size="sm" disabled={!reason || itemVoidRequest.isPending} onClick={() => itemVoidRequest.mutate(item)}>
                          Void item
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => openReceiptPrint(receipt.data, selected, settings.data)}>
                <FileText className="h-4 w-4" />
                Print / PDF
              </Button>
              <Button variant="secondary" onClick={() => reprint.mutate(selected)}>
                <RefreshCw className="h-4 w-4" />
                Reprint
              </Button>
              <Button variant="danger" disabled={!reason} onClick={() => voidRequest.mutate(selected)}>
                <RotateCcw className="h-4 w-4" />
                Void request
              </Button>
              <Button variant="secondary" disabled={!reason} onClick={() => refundRequest.mutate(selected)}>
                Refund request
              </Button>
            </div>
          </div>
        ) : null}
      </FormDrawer>
    </div>
  );
}
