import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "../../components/shared/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Field, Input, NumberInput, Select, Textarea } from "../../components/ui/form";
import { apiMessage } from "../../lib/api";
import { settingsApi } from "../../lib/resources";
import type { StoreSettings } from "../../types/domain";

function zeroIfBlank(value: unknown) {
  return value === "" || value === null || value === undefined ? "0" : value;
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: ["store-settings"], queryFn: settingsApi.get });
  const [draft, setDraft] = useState<Partial<StoreSettings> | null>(null);
  const form = draft ?? settings.data ?? {};
  const setForm = (value: Partial<StoreSettings>) => setDraft(value);
  const save = useMutation({
    mutationFn: () => settingsApi.update({ ...form, vat_rate: zeroIfBlank(form.vat_rate) as StoreSettings["vat_rate"] }),
    onSuccess: () => {
      toast.success("Settings saved");
      setDraft(null);
      queryClient.invalidateQueries({ queryKey: ["store-settings"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not save settings")),
  });
  return (
    <div className="space-y-5">
      <PageHeader title="Store Settings" description="Admin-only store, receipt, VAT, printer, and business hour configuration." actions={<Button onClick={() => save.mutate()}><Save className="h-4 w-4" />Save</Button>} />
      <Card>
        <CardHeader><CardTitle>Store profile</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Field label="Store name"><Input value={form.store_name ?? ""} onChange={(event) => setForm({ ...form, store_name: event.target.value })} /></Field>
          <Field label="Business name"><Input value={form.business_name ?? ""} onChange={(event) => setForm({ ...form, business_name: event.target.value })} /></Field>
          <Field label="Contact"><Input value={form.contact_number ?? ""} onChange={(event) => setForm({ ...form, contact_number: event.target.value })} /></Field>
          <Field label="Email"><Input value={form.email ?? ""} onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
          <Field label="TIN"><Input value={form.tin_number ?? ""} onChange={(event) => setForm({ ...form, tin_number: event.target.value })} /></Field>
          <Field label="Currency"><Input value={form.currency ?? "PHP"} onChange={(event) => setForm({ ...form, currency: event.target.value })} /></Field>
          <div className="md:col-span-2"><Field label="Address"><Textarea value={form.address ?? ""} onChange={(event) => setForm({ ...form, address: event.target.value })} /></Field></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Receipt and printer</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <Field label="Receipt prefix"><Input value={form.receipt_prefix ?? ""} onChange={(event) => setForm({ ...form, receipt_prefix: event.target.value })} /></Field>
          <Field label="Receipt size"><Select value={form.receipt_size ?? "80mm"} onChange={(event) => setForm({ ...form, receipt_size: event.target.value as StoreSettings["receipt_size"] })}><option value="58mm">58mm</option><option value="80mm">80mm</option><option value="A4">A4</option></Select></Field>
          <Field label="Printer type"><Select value={form.printer_type ?? "pdf_only"} onChange={(event) => setForm({ ...form, printer_type: event.target.value as StoreSettings["printer_type"] })}><option value="thermal_usb">Thermal USB</option><option value="thermal_network">Thermal network</option><option value="normal_printer">Normal printer</option><option value="pdf_only">PDF only</option></Select></Field>
          <Field label="Printer name"><Input value={form.printer_name ?? ""} onChange={(event) => setForm({ ...form, printer_name: event.target.value })} /></Field>
          <Field label="VAT enabled"><Select value={String(form.vat_enabled ?? false)} onChange={(event) => setForm({ ...form, vat_enabled: event.target.value === "true" })}><option value="false">Disabled</option><option value="true">Enabled</option></Select></Field>
          <Field label="VAT rate"><NumberInput value={form.vat_rate ?? "0"} placeholder="VAT rate" min="0" max="100" step="0.01" onValueChange={(raw) => setForm({ ...form, vat_rate: raw })} /></Field>
          <div className="md:col-span-3"><Field label="Receipt footer"><Textarea value={form.receipt_footer_message ?? ""} onChange={(event) => setForm({ ...form, receipt_footer_message: event.target.value })} /></Field></div>
        </CardContent>
      </Card>
    </div>
  );
}
