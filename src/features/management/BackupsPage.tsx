import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Download, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "../../components/shared/ConfirmDialog";
import { DataTable } from "../../components/shared/DataTable";
import { PageHeader } from "../../components/shared/PageHeader";
import { StatusBadge } from "../../components/shared/StatusBadge";
import { Button } from "../../components/ui/button";
import { Field, Input } from "../../components/ui/form";
import { apiMessage } from "../../lib/api";
import { backupsApi, pageItems } from "../../lib/resources";
import type { BackupRecord } from "../../types/domain";

export function BackupsPage() {
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const [token, setToken] = useState("");
  const queryClient = useQueryClient();
  const backups = useQuery({ queryKey: ["backups"], queryFn: backupsApi.list });
  const create = useMutation({
    mutationFn: backupsApi.create,
    onSuccess: () => {
      toast.success("Backup created");
      queryClient.invalidateQueries({ queryKey: ["backups"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not create backup")),
  });
  const restore = useMutation({
    mutationFn: () => backupsApi.restore(restoreTarget!.id, token),
    onSuccess: () => {
      toast.success("Restore request validated");
      setRestoreTarget(null);
      setToken("");
      queryClient.invalidateQueries({ queryKey: ["backups"] });
    },
    onError: (error) => toast.error(apiMessage(error, "Could not restore backup")),
  });
  return (
    <div className="space-y-5">
      <PageHeader title="Backup and Restore" description="Create, download, and restore database backups." actions={<Button className="whitespace-nowrap" onClick={() => create.mutate()}><Archive className="h-4 w-4" />Create backup</Button>} />
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Restoring a backup can overwrite operational data. Confirm with the exact backup filename before continuing.</div>
      <DataTable
        rows={pageItems(backups.data)}
        columns={[
          { key: "file", header: "File", cell: (row) => <span className="font-semibold">{row.file_name}</span> },
          { key: "engine", header: "Engine", cell: (row) => row.database_engine },
          { key: "size", header: "Size", cell: (row) => `${Math.round(row.file_size / 1024)} KB` },
          { key: "status", header: "Status", cell: (row) => <StatusBadge value={row.status} /> },
          { key: "date", header: "Date", cell: (row) => new Date(row.created_at ?? "").toLocaleString() },
          { key: "actions", header: "", cell: (row) => <div className="flex gap-1"><Button variant="secondary" size="sm" asChild><a href={backupsApi.downloadUrl(row.id)}><Download className="h-4 w-4" />Download</a></Button><Button variant="danger" size="sm" onClick={() => setRestoreTarget(row)}><RotateCcw className="h-4 w-4" />Restore</Button></div> },
        ]}
      />
      {restoreTarget ? (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <Field label={`Type ${restoreTarget.file_name} to confirm restore`}><Input value={token} onChange={(event) => setToken(event.target.value)} /></Field>
        </div>
      ) : null}
      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onOpenChange={(open) => !open && setRestoreTarget(null)}
        title="Restore backup"
        description="This validates a restore request with the backend. Confirm only when the selected backup is correct."
        confirmLabel="Restore"
        danger
        onConfirm={() => restore.mutate()}
      />
    </div>
  );
}
