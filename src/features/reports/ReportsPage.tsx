import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { DataTable } from "../../components/shared/DataTable";
import { PageHeader } from "../../components/shared/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input, Select } from "../../components/ui/form";
import { reports, reportsApi } from "../../lib/resources";

export function ReportsPage() {
  const [report, setReport] = useState<(typeof reports)[number]>("daily-sales");
  const [params, setParams] = useState({ start_date: "", end_date: "" });
  const data = useQuery({ queryKey: ["report", report, params], queryFn: () => reportsApi.get(report, params) });
  const rows = data.data?.rows ?? [];
  const headers = rows[0] ?? [];
  const body = rows.slice(1).map((row, index) => ({ index, row }));
  return (
    <div className="space-y-5">
      <PageHeader title="Reports" description="Preview report data and export PDF, Excel, or CSV." />
      <Card>
        <CardHeader><CardTitle>Report filters</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-[1fr_180px_180px_auto_auto_auto]">
          <Select value={report} onChange={(event) => setReport(event.target.value as (typeof reports)[number])}>
            {reports.map((item) => <option key={item} value={item}>{item.replaceAll("-", " ")}</option>)}
          </Select>
          <label className="space-y-1 text-xs font-semibold uppercase text-slate-500">
            <span>Start</span>
            <Input type="date" value={params.start_date} onChange={(event) => setParams({ ...params, start_date: event.target.value })} />
          </label>
          <label className="space-y-1 text-xs font-semibold uppercase text-slate-500">
            <span>End</span>
            <Input type="date" value={params.end_date} onChange={(event) => setParams({ ...params, end_date: event.target.value })} />
          </label>
          <Button className="self-end whitespace-nowrap" variant="secondary" asChild><a href={reportsApi.exportUrl(report, "csv", params)}><Download className="h-4 w-4" />CSV</a></Button>
          <Button className="self-end whitespace-nowrap" variant="secondary" asChild><a href={reportsApi.exportUrl(report, "xlsx", params)}><FileSpreadsheet className="h-4 w-4" />Excel</a></Button>
          <Button className="self-end whitespace-nowrap" asChild><a href={reportsApi.exportUrl(report, "pdf", params)}><Download className="h-4 w-4" />PDF</a></Button>
        </CardContent>
      </Card>
      <DataTable
        rows={body}
        empty="No report rows"
        columns={headers.map((header, index) => ({
          key: String(index),
          header: String(header),
          cell: (item) => String(item.row[index] ?? ""),
        }))}
      />
    </div>
  );
}
