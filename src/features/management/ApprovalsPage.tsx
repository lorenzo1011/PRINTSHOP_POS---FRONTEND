import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "../../components/shared/DataTable";
import { PageHeader } from "../../components/shared/PageHeader";
import { StatusBadge } from "../../components/shared/StatusBadge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Field, Textarea } from "../../components/ui/form";
import { apiMessage } from "../../lib/api";
import { approvalsApi, pageItems } from "../../lib/resources";

export function ApprovalsPage() {
  const [note, setNote] = useState("");
  const queryClient = useQueryClient();
  const voids = useQuery({ queryKey: ["void-requests"], queryFn: () => approvalsApi.voids({ status: "pending", page_size: 100 }) });
  const refunds = useQuery({ queryKey: ["refunds"], queryFn: () => approvalsApi.refunds({ status: "pending", page_size: 100 }) });
  const approveVoid = useMutation({
    mutationFn: (id: number) => approvalsApi.approveVoid(id, note),
    onSuccess: () => done("Void approved"),
    onError: (error) => toast.error(apiMessage(error, "Could not approve void")),
  });
  const denyVoid = useMutation({
    mutationFn: (id: number) => approvalsApi.denyVoid(id, note),
    onSuccess: () => done("Void denied"),
    onError: (error) => toast.error(apiMessage(error, "Could not deny void")),
  });
  const approveRefund = useMutation({
    mutationFn: approvalsApi.approveRefund,
    onSuccess: () => done("Refund approved"),
    onError: (error) => toast.error(apiMessage(error, "Could not approve refund")),
  });
  const denyRefund = useMutation({
    mutationFn: approvalsApi.denyRefund,
    onSuccess: () => done("Refund denied"),
    onError: (error) => toast.error(apiMessage(error, "Could not deny refund")),
  });
  function done(message: string) {
    toast.success(message);
    setNote("");
    queryClient.invalidateQueries({ queryKey: ["void-requests"] });
    queryClient.invalidateQueries({ queryKey: ["refunds"] });
  }
  return (
    <div className="space-y-5">
      <PageHeader title="Void and Refund Approvals" description="Review pending exception requests and leave manager/admin notes." />
      <Card>
        <CardHeader><CardTitle>Review note</CardTitle></CardHeader>
        <CardContent><Field label="Admin note"><Textarea value={note} onChange={(event) => setNote(event.target.value)} /></Field></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Pending voids</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            rows={pageItems(voids.data)}
            empty="No pending void requests"
            columns={[
              { key: "sale", header: "Sale", cell: (row) => `#${row.sale}` },
              { key: "type", header: "Type", cell: (row) => row.void_type.replaceAll("_", " ") },
              { key: "reason", header: "Reason", cell: (row) => row.reason },
              { key: "status", header: "Status", cell: (row) => <StatusBadge value={row.status} /> },
              { key: "actions", header: "", cell: (row) => <div className="flex gap-1"><Button size="sm" onClick={() => approveVoid.mutate(row.id)}><Check className="h-4 w-4" />Approve</Button><Button variant="danger" size="sm" onClick={() => denyVoid.mutate(row.id)}><X className="h-4 w-4" />Deny</Button></div> },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Pending refunds</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            rows={pageItems(refunds.data)}
            empty="No pending refund requests"
            columns={[
              { key: "sale", header: "Sale", cell: (row) => `#${row.sale}` },
              { key: "amount", header: "Amount", cell: (row) => row.amount },
              { key: "reason", header: "Reason", cell: (row) => row.reason },
              { key: "status", header: "Status", cell: (row) => <StatusBadge value={row.status} /> },
              { key: "actions", header: "", cell: (row) => <div className="flex gap-1"><Button size="sm" onClick={() => approveRefund.mutate(row.id)}><Check className="h-4 w-4" />Approve</Button><Button variant="danger" size="sm" onClick={() => denyRefund.mutate(row.id)}><X className="h-4 w-4" />Deny</Button></div> },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
