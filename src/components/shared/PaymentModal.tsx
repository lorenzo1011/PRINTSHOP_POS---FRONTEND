import * as Dialog from "@radix-ui/react-dialog";
import { Plus, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "../ui/button";
import { Field, Input, NumberInput, Select } from "../ui/form";
import type { PaymentMethod, Sale } from "../../types/domain";
import { money, numberValue } from "../../lib/utils";

const methods: PaymentMethod[] = ["cash", "gcash", "maya", "bank_transfer", "card", "other"];

interface TenderLine {
  payment_method: PaymentMethod;
  amount: number;
  reference_number: string;
}

export function PaymentModal({
  sale,
  open,
  onOpenChange,
  onSubmit,
  loading,
}: {
  sale: Sale | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payments: TenderLine[]) => void;
  loading?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {open ? (
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white shadow-xl">
            <PaymentForm key={`${sale?.id ?? "none"}-${sale?.total_amount ?? "0"}`} sale={sale} loading={loading} onSubmit={onSubmit} />
          </Dialog.Content>
        </Dialog.Portal>
      ) : null}
    </Dialog.Root>
  );
}

function PaymentForm({ sale, loading, onSubmit }: { sale: Sale | null; loading?: boolean; onSubmit: (payments: TenderLine[]) => void }) {
  const total = numberValue(sale?.total_amount);
  const [payments, setPayments] = useState<TenderLine[]>([{ payment_method: "cash", amount: 0, reference_number: "" }]);
  const tendered = useMemo(() => payments.reduce((sum, line) => sum + numberValue(line.amount), 0), [payments]);
  const balance = Math.max(total - tendered, 0);
  const change = Math.max(tendered - total, 0);

  function update(index: number, line: Partial<TenderLine>) {
    setPayments((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...line } : item)));
  }

  function updateMethod(index: number, paymentMethod: PaymentMethod) {
    update(index, {
      payment_method: paymentMethod,
      reference_number: paymentMethod === "cash" ? "" : payments[index]?.reference_number ?? "",
    });
  }

  function submitPayments() {
    onSubmit(
      payments
        .filter((line) => numberValue(line.amount) > 0)
        .map((line) => ({
          ...line,
          amount: numberValue(line.amount),
          reference_number: line.payment_method === "cash" ? "" : line.reference_number.trim(),
        })),
    );
  }

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-100 p-5">
        <Dialog.Title className="text-lg font-semibold">Payment</Dialog.Title>
        <Dialog.Close className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
          <X className="h-5 w-5" />
        </Dialog.Close>
      </div>
      <div className="space-y-5 p-5">
        <div className="grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-4">
          <Summary label="Total" value={money(total)} />
          <Summary label="Tendered" value={money(tendered)} />
          <Summary label="Balance" value={money(balance)} />
          <Summary label="Change" value={money(change)} />
        </div>
        <div className="space-y-3">
          {payments.map((line, index) => (
            <div key={index} className="grid gap-2 rounded-lg border border-slate-200 p-3 md:grid-cols-[1fr_1fr_1fr_auto]">
              <Field label="Method">
                <Select value={line.payment_method} onChange={(event) => updateMethod(index, event.target.value as PaymentMethod)}>
                  {methods.map((method) => (
                    <option key={method} value={method}>
                      {method.replace("_", " ")}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Amount">
                <NumberInput min="0" step="0.01" value={line.amount} placeholder="Amount" onValueChange={(_, numeric) => update(index, { amount: numeric })} />
              </Field>
              {line.payment_method === "cash" ? (
                <div className="self-end rounded-md bg-slate-50 px-3 py-2 text-sm font-medium text-slate-500">No reference needed</div>
              ) : (
                <Field label="Reference">
                  <Input placeholder="Transaction/reference no." value={line.reference_number} onChange={(event) => update(index, { reference_number: event.target.value })} />
                </Field>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="self-end text-rose-600"
                disabled={payments.length === 1}
                onClick={() => setPayments((current) => current.filter((_, itemIndex) => itemIndex !== index))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="secondary" onClick={() => setPayments((current) => [...current, { payment_method: "cash", amount: 0, reference_number: "" }])}>
            <Plus className="h-4 w-4" />
            Split payment
          </Button>
          <Button disabled={!sale || tendered < total || loading} onClick={submitPayments}>
            {loading ? "Completing..." : "Complete sale"}
          </Button>
        </div>
      </div>
    </>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-950">{value}</p>
    </div>
  );
}
