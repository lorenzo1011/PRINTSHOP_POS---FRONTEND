import { useQuery } from "@tanstack/react-query";
import { DataTable } from "../../components/shared/DataTable";
import { PageHeader } from "../../components/shared/PageHeader";
import { StatusBadge } from "../../components/shared/StatusBadge";
import { Input } from "../../components/ui/form";
import { activityApi, pageItems } from "../../lib/resources";
import { useState } from "react";

export function ActivityLogsPage() {
  const [search, setSearch] = useState("");
  const logs = useQuery({ queryKey: ["activity-logs", search], queryFn: () => activityApi.logs({ search, page_size: 100 }) });
  return (
    <div className="space-y-5">
      <PageHeader title="Activity Logs" description="Audit trail for cashier, management, inventory, receipt, and backup actions." />
      <Input className="max-w-md" placeholder="Search logs" value={search} onChange={(event) => setSearch(event.target.value)} />
      <DataTable
        rows={pageItems(logs.data)}
        columns={[
          { key: "user", header: "User", cell: (row) => row.username || (row.user ? `User #${row.user}` : "System") },
          { key: "action", header: "Action", cell: (row) => <StatusBadge value={row.action} /> },
          { key: "entity", header: "Entity", cell: (row) => `${row.entity_type || "system"} ${row.entity_id}` },
          { key: "description", header: "Description", cell: (row) => row.description || "N/A" },
          { key: "ip", header: "IP", cell: (row) => row.ip_address ?? "N/A" },
          { key: "date", header: "Date", cell: (row) => new Date(row.created_at ?? "").toLocaleString() },
        ]}
      />
    </div>
  );
}
