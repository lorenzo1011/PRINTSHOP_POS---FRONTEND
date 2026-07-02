import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "../../components/shared/DataTable";
import { FormDrawer } from "../../components/shared/FormDrawer";
import { PageHeader } from "../../components/shared/PageHeader";
import { StatusBadge } from "../../components/shared/StatusBadge";
import { Button } from "../../components/ui/button";
import { Field, Input, Textarea } from "../../components/ui/form";
import { apiMessage } from "../../lib/api";
import { customersApi, pageItems } from "../../lib/resources";
import { money } from "../../lib/utils";
import type { Customer } from "../../types/domain";

const blankCustomer: Partial<Customer> = { name: "", contact_number: "", email: "", address: "", notes: "" };

export function CustomersPage() {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Partial<Customer> | null>(null);
  const queryClient = useQueryClient();
  const customers = useQuery({ queryKey: ["customers", search], queryFn: () => customersApi.list({ search, page_size: 50 }) });
  const customerSales = useQuery({
    queryKey: ["customer-sales", editing?.id],
    queryFn: () => customersApi.sales(editing!.id!),
    enabled: Boolean(editing?.id),
  });
  const save = useMutation({
    mutationFn: (customer: Partial<Customer>) => (customer.id ? customersApi.update(customer.id, customer) : customersApi.create(customer)),
    onSuccess: () => {
      toast.success("Customer saved");
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not save customer")),
  });
  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="Customer profiles and sales summaries."
        actions={
          <Button onClick={() => setEditing(blankCustomer)}>
            <Plus className="h-4 w-4" />
            New customer
          </Button>
        }
      />
      <Input className="max-w-md" placeholder="Search name, contact, email" value={search} onChange={(event) => setSearch(event.target.value)} />
      <DataTable
        rows={pageItems(customers.data)}
        columns={[
          { key: "name", header: "Name", cell: (row) => <span className="font-semibold">{row.name}</span> },
          { key: "contact", header: "Contact", cell: (row) => row.contact_number || "N/A" },
          { key: "email", header: "Email", cell: (row) => row.email || "N/A" },
          { key: "orders", header: "Orders", cell: (row) => row.total_orders ?? 0 },
          { key: "spent", header: "Spent", cell: (row) => money(row.total_spent) },
          { key: "actions", header: "", cell: (row) => <Button variant="secondary" size="sm" onClick={() => setEditing(row)}>Edit</Button> },
        ]}
      />
      <FormDrawer open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)} title={editing?.id ? "Edit customer" : "New customer"}>
        {editing ? (
          <div className="space-y-6">
            <CustomerForm value={editing} onChange={setEditing} onSubmit={() => save.mutate(editing)} loading={save.isPending} />
            {editing.id ? (
              <div className="space-y-3 border-t border-slate-100 pt-5">
                <div>
                  <h3 className="text-sm font-semibold uppercase text-slate-500">Sales history</h3>
                  <p className="mt-1 text-sm text-slate-500">Recent completed and draft sales for this customer.</p>
                </div>
                <div className="space-y-2">
                  {(customerSales.data ?? []).slice(0, 8).map((sale) => (
                    <div key={sale.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                      <div>
                        <p className="font-semibold text-slate-950">{sale.receipt_number || `Sale #${sale.id}`}</p>
                        <p className="text-xs text-slate-500">{new Date(sale.created_at ?? "").toLocaleString()}</p>
                      </div>
                      <div className="text-right">
                        <StatusBadge value={sale.status} />
                        <p className="mt-1 font-semibold text-slate-950">{money(sale.total_amount)}</p>
                      </div>
                    </div>
                  ))}
                  {!customerSales.isLoading && !(customerSales.data ?? []).length ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">No sales for this customer yet.</p> : null}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </FormDrawer>
    </div>
  );
}

function CustomerForm({ value, onChange, onSubmit, loading }: { value: Partial<Customer>; onChange: (value: Partial<Customer>) => void; onSubmit: () => void; loading: boolean }) {
  return (
    <div className="space-y-4">
      <Field label="Name"><Input value={value.name ?? ""} onChange={(event) => onChange({ ...value, name: event.target.value })} /></Field>
      <Field label="Contact number"><Input value={value.contact_number ?? ""} onChange={(event) => onChange({ ...value, contact_number: event.target.value })} /></Field>
      <Field label="Email"><Input value={value.email ?? ""} onChange={(event) => onChange({ ...value, email: event.target.value })} /></Field>
      <Field label="Address"><Textarea value={value.address ?? ""} onChange={(event) => onChange({ ...value, address: event.target.value })} /></Field>
      <Field label="Notes"><Textarea value={value.notes ?? ""} onChange={(event) => onChange({ ...value, notes: event.target.value })} /></Field>
      <Button disabled={!value.name || loading} onClick={onSubmit}>Save customer</Button>
    </div>
  );
}
