import * as Dialog from "@radix-ui/react-dialog";
import { useMutation } from "@tanstack/react-query";
import { KeyRound, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { apiMessage } from "../../lib/api";
import { authApi } from "../../lib/resources";
import { Button } from "../ui/button";
import { Input } from "../ui/form";

export function PinVerificationModal({
  open,
  onOpenChange,
  onVerified,
  title = "PIN verification",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified: () => void;
  title?: string;
}) {
  const [pin, setPin] = useState("");
  const verify = useMutation({
    mutationFn: authApi.verifyPin,
    onSuccess: () => {
      setPin("");
      onOpenChange(false);
      onVerified();
    },
    onError: (error) => toast.error(apiMessage(error, "Invalid PIN")),
  });
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-6 shadow-xl">
          <div className="mb-5 flex items-center justify-between">
            <Dialog.Title className="font-semibold text-slate-950">{title}</Dialog.Title>
            <Dialog.Close className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>
          <div className="space-y-4">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9 tracking-[0.35em]" value={pin} onChange={(event) => setPin(event.target.value)} type="password" inputMode="numeric" autoFocus />
            </div>
            <Button className="w-full" disabled={!pin || verify.isPending} onClick={() => verify.mutate(pin)}>
              Verify
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
