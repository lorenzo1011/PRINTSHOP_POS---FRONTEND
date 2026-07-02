import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderPlus, List, Plus, Trash2, X } from "lucide-react";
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
import { inventoryApi, pageItems } from "../../lib/resources";
import { money } from "../../lib/utils";
import type { Material, MaterialCategory } from "../../types/domain";

function zeroIfBlank(value: unknown) {
  return value === "" || value === null || value === undefined ? "0" : value;
}

function cleanMaterialPayload(material: Partial<Material>): Partial<Material> {
  const payload: Partial<Material> = {
    ...material,
    current_stock: zeroIfBlank(material.current_stock) as Material["current_stock"],
    reorder_level: zeroIfBlank(material.reorder_level) as Material["reorder_level"],
    cost_per_unit: zeroIfBlank(material.cost_per_unit) as Material["cost_per_unit"],
  };
  if (typeof payload.sku === "string") {
    payload.sku = payload.sku.trim();
  }
  if (!payload.sku) {
    delete payload.sku;
  }
  return payload;
}

export function InventoryPage() {
  const [editing, setEditing] = useState<Partial<Material> | null>(null);
  const [stockAction, setStockAction] = useState<{ material: Material; action: "add-stock" | "remove-stock" | "adjust-stock" } | null>(null);
  const [stockForm, setStockForm] = useState({ quantity: 0, reason: "", reference: "" });
  const [categoryName, setCategoryName] = useState("");
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: ["material-categories"], queryFn: inventoryApi.categories });
  const materials = useQuery({ queryKey: ["materials"], queryFn: () => inventoryApi.materials({ page_size: 100 }) });
  const movements = useQuery({ queryKey: ["stock-movements"], queryFn: () => inventoryApi.movements({ page_size: 20 }) });
  const lowStock = useQuery({ queryKey: ["low-stock"], queryFn: inventoryApi.lowStock });
  const outOfStock = useQuery({ queryKey: ["out-of-stock"], queryFn: inventoryApi.outOfStock });
  const save = useMutation({
    mutationFn: (material: Partial<Material>) => {
      const payload = cleanMaterialPayload(material);
      return material.id ? inventoryApi.updateMaterial(material.id, payload) : inventoryApi.createMaterial(payload);
    },
    onSuccess: () => {
      toast.success("Material saved");
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["materials"] });
      queryClient.invalidateQueries({ queryKey: ["low-stock"] });
      queryClient.invalidateQueries({ queryKey: ["out-of-stock"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not save material")),
  });
  const createCategory = useMutation({
    mutationFn: () => inventoryApi.createCategory({ name: categoryName, sort_order: pageItems(categories.data).length }),
    onSuccess: () => {
      toast.success("Material category created");
      setCategoryName("");
      queryClient.invalidateQueries({ queryKey: ["material-categories"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not create category")),
  });
  const deleteCategory = useMutation({
    mutationFn: (category: MaterialCategory) => inventoryApi.deleteCategory(category.id),
    onSuccess: () => {
      toast.success("Material category removed");
      queryClient.invalidateQueries({ queryKey: ["material-categories"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not remove category")),
  });
  const moveStock = useMutation({
    mutationFn: () => inventoryApi.stockAction(stockAction!.material.id, stockAction!.action, stockForm),
    onSuccess: () => {
      toast.success("Stock updated");
      setStockAction(null);
      setStockForm({ quantity: 0, reason: "", reference: "" });
      queryClient.invalidateQueries({ queryKey: ["materials"] });
      queryClient.invalidateQueries({ queryKey: ["stock-movements"] });
      queryClient.invalidateQueries({ queryKey: ["low-stock"] });
      queryClient.invalidateQueries({ queryKey: ["out-of-stock"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not update stock")),
  });
  const categoryRows = pageItems(categories.data);
  const previewCategories = categoryRows.slice(0, 8);
  const hiddenCategoryCount = Math.max(0, categoryRows.length - previewCategories.length);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory"
        description="Materials, stock levels, movement history, and reorder warnings."
        actions={<Button onClick={() => setEditing({ name: "", category: pageItems(categories.data)[0]?.id, unit: "pcs", current_stock: "0", reorder_level: "0", cost_per_unit: "0", is_active: true })}><Plus className="h-4 w-4" />New material</Button>}
      />
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Material categories</CardTitle>
          <Button variant="secondary" size="sm" onClick={() => setCategoriesOpen(true)} disabled={!categoryRows.length}>
            <List className="h-4 w-4" />
            View all
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input placeholder="New material category" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} />
            <Button className="min-w-36 whitespace-nowrap" disabled={!categoryName.trim() || createCategory.isPending} onClick={() => createCategory.mutate()}>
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
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardContent><p className="text-sm text-slate-500">Materials</p><p className="mt-1 text-3xl font-bold">{materials.data?.count ?? 0}</p></CardContent></Card>
        <Card><CardContent><p className="text-sm text-slate-500">Low stock</p><p className="mt-1 text-3xl font-bold text-amber-600">{lowStock.data?.count ?? 0}</p></CardContent></Card>
        <Card><CardContent><p className="text-sm text-slate-500">Out of stock</p><p className="mt-1 text-3xl font-bold text-rose-600">{outOfStock.data?.count ?? 0}</p></CardContent></Card>
        <Card><CardContent><p className="text-sm text-slate-500">Categories</p><p className="mt-1 text-3xl font-bold">{categories.data?.count ?? 0}</p></CardContent></Card>
      </div>
      <DataTable
        rows={pageItems(materials.data)}
        columns={[
          { key: "name", header: "Material", cell: (row) => <span className="font-semibold">{row.name}</span> },
          { key: "sku", header: "SKU", cell: (row) => row.sku || <span className="text-slate-400">Not generated</span> },
          { key: "stock", header: "Stock", cell: (row) => `${row.current_stock} ${row.unit}` },
          { key: "reorder", header: "Reorder", cell: (row) => row.reorder_level },
          { key: "cost", header: "Cost", cell: (row) => money(row.cost_per_unit) },
          { key: "status", header: "Status", cell: (row) => <StatusBadge value={row.is_low_stock ? "low stock" : row.is_active ? "active" : "inactive"} /> },
          {
            key: "actions",
            header: "",
            cell: (row) => (
              <div className="flex flex-wrap gap-1">
                <Button variant="secondary" size="sm" onClick={() => setEditing(row)}>Edit</Button>
                <Button variant="soft" size="sm" onClick={() => setStockAction({ material: row, action: "add-stock" })}>Add</Button>
                <Button variant="secondary" size="sm" onClick={() => setStockAction({ material: row, action: "remove-stock" })}>Remove</Button>
              </div>
            ),
          },
        ]}
      />
      <Card>
        <CardHeader><CardTitle>Recent movements</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            rows={pageItems(movements.data)}
            empty="No stock movements"
            columns={[
              { key: "material", header: "Material", cell: (row) => row.material_name },
              { key: "type", header: "Type", cell: (row) => <StatusBadge value={row.movement_type} /> },
              { key: "qty", header: "Quantity", cell: (row) => row.quantity },
              { key: "reason", header: "Reason", cell: (row) => row.reason },
              { key: "date", header: "Date", cell: (row) => new Date(row.created_at ?? "").toLocaleString() },
            ]}
          />
        </CardContent>
      </Card>
      <FormDrawer open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)} title={editing?.id ? "Edit material" : "New material"}>
        {editing ? (
          <MaterialForm value={editing} onChange={setEditing} categories={pageItems(categories.data)} onSubmit={() => save.mutate(editing)} loading={save.isPending} />
        ) : null}
      </FormDrawer>
      <FormDrawer open={Boolean(stockAction)} onOpenChange={(open) => !open && setStockAction(null)} title={stockAction ? `${stockAction.action.replace("-", " ")}: ${stockAction.material.name}` : "Stock action"}>
        <div className="space-y-4">
          <Field label="Quantity"><NumberInput value={stockForm.quantity} placeholder="Quantity" min="0" onValueChange={(_, numeric) => setStockForm({ ...stockForm, quantity: numeric })} /></Field>
          <Field label="Reason"><Textarea value={stockForm.reason} onChange={(event) => setStockForm({ ...stockForm, reason: event.target.value })} /></Field>
          <Field label="Reference"><Input value={stockForm.reference} onChange={(event) => setStockForm({ ...stockForm, reference: event.target.value })} /></Field>
          <Button disabled={!stockForm.quantity || !stockForm.reason || moveStock.isPending} onClick={() => moveStock.mutate()}>Save stock movement</Button>
        </div>
      </FormDrawer>
      <CategoryListDialog
        open={categoriesOpen}
        onOpenChange={setCategoriesOpen}
        categories={categoryRows}
        deletingId={deleteCategory.variables?.id}
        onDelete={(category) => deleteCategory.mutate(category)}
      />
    </div>
  );
}

function CategoryListDialog({
  open,
  onOpenChange,
  categories,
  deletingId,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: MaterialCategory[];
  deletingId?: number;
  onDelete: (category: MaterialCategory) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[82vh] w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-lg bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-950">Material categories</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-slate-500">View and remove unused inventory categories.</Dialog.Description>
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

function MaterialForm({
  value,
  onChange,
  categories,
  onSubmit,
  loading,
}: {
  value: Partial<Material>;
  onChange: (value: Partial<Material>) => void;
  categories: Array<{ id: number; name: string }>;
  onSubmit: () => void;
  loading: boolean;
}) {
  return (
    <div className="space-y-4">
      <Field label="Name"><Input value={value.name ?? ""} onChange={(event) => onChange({ ...value, name: event.target.value })} /></Field>
      <Field label="Category">
        <Select value={value.category ?? ""} disabled={!categories.length} onChange={(event) => onChange({ ...value, category: Number(event.target.value) })}>
          <option value="">{categories.length ? "Select category" : "Create a category first"}</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="SKU" hint="Leave blank to let the backend generate it.">
          <Input placeholder="Auto-generated" value={value.sku ?? ""} onChange={(event) => onChange({ ...value, sku: event.target.value })} />
        </Field>
        <Field label="Unit"><Input value={value.unit ?? "pcs"} onChange={(event) => onChange({ ...value, unit: event.target.value })} /></Field>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Current"><NumberInput value={value.current_stock ?? "0"} placeholder="Current stock" onValueChange={(raw) => onChange({ ...value, current_stock: raw })} /></Field>
        <Field label="Reorder"><NumberInput value={value.reorder_level ?? "0"} placeholder="Reorder level" onValueChange={(raw) => onChange({ ...value, reorder_level: raw })} /></Field>
        <Field label="Cost"><NumberInput value={value.cost_per_unit ?? "0"} placeholder="Cost" step="0.01" onValueChange={(raw) => onChange({ ...value, cost_per_unit: raw })} /></Field>
      </div>
      <Field label="Supplier"><Input value={value.supplier ?? ""} onChange={(event) => onChange({ ...value, supplier: event.target.value })} /></Field>
      <Button disabled={!value.name || !value.category || loading} onClick={onSubmit}>Save material</Button>
    </div>
  );
}
