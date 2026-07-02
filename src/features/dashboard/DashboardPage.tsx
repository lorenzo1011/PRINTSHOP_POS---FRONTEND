import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, BadgeDollarSign, Boxes, Percent, ReceiptText, RotateCcw, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { ChartCard } from "../../components/shared/ChartCard";
import { EmptyState } from "../../components/shared/EmptyState";
import { PageHeader } from "../../components/shared/PageHeader";
import { SkeletonCard } from "../../components/shared/SkeletonCard";
import { StatCard } from "../../components/shared/StatCard";
import { Input } from "../../components/ui/form";
import { analyticsApi } from "../../lib/resources";
import { money } from "../../lib/utils";

const chartColors = ["#0891b2", "#10b981", "#f59e0b", "#e11d48", "#7c3aed", "#334155"];

export function DashboardPage() {
  const [range, setRange] = useState({ start_date: "", end_date: "" });
  const summary = useQuery({ queryKey: ["analytics", "summary", range], queryFn: () => analyticsApi.summary(range) });
  const salesTrend = useQuery({ queryKey: ["analytics", "sales-trend", range], queryFn: () => analyticsApi.chart("sales-trend", { ...range, range: "daily" }) });
  const topServices = useQuery({ queryKey: ["analytics", "top-services", range], queryFn: () => analyticsApi.chart("top-services", range) });
  const paymentMethods = useQuery({ queryKey: ["analytics", "payment-methods", range], queryFn: () => analyticsApi.chart("payment-methods", range) });
  const peakHours = useQuery({ queryKey: ["analytics", "peak-hours", range], queryFn: () => analyticsApi.chart("peak-hours", range) });
  const cashierPerformance = useQuery({ queryKey: ["analytics", "cashier-performance", range], queryFn: () => analyticsApi.chart("cashier-performance", range) });
  const discountSummary = useQuery({ queryKey: ["analytics", "discount-summary", range], queryFn: () => analyticsApi.chart("discount-summary", range) });
  const voidRefundSummary = useQuery({ queryKey: ["analytics", "void-refund-summary", range], queryFn: () => analyticsApi.voidRefundSummary(range) });
  const inventoryUsage = useQuery({ queryKey: ["analytics", "inventory-usage", range], queryFn: () => analyticsApi.chart("inventory-usage", range) });

  const summaryData = summary.data ?? {};
  const trendRows = salesTrend.data?.labels.map((label, index) => ({ label, value: salesTrend.data?.datasets[0]?.data[index] ?? 0 })) ?? [];
  const topRows = topServices.data?.labels.map((label, index) => ({ label, value: topServices.data?.datasets[0]?.data[index] ?? 0 })) ?? [];
  const paymentRows = paymentMethods.data?.labels.map((label, index) => ({ label, value: paymentMethods.data?.datasets[0]?.data[index] ?? 0 })) ?? [];
  const hourRows = peakHours.data?.labels.map((label, index) => ({ label, value: peakHours.data?.datasets[0]?.data[index] ?? 0 })) ?? [];
  const cashierRows = cashierPerformance.data?.labels.map((label, index) => ({ label, value: cashierPerformance.data?.datasets[0]?.data[index] ?? 0 })) ?? [];
  const discountRows = discountSummary.data?.labels.map((label, index) => ({ label, value: discountSummary.data?.datasets[0]?.data[index] ?? 0 })) ?? [];
  const inventoryRows = inventoryUsage.data?.labels.map((label, index) => ({ label, value: inventoryUsage.data?.datasets[0]?.data[index] ?? 0 })) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Revenue, demand, payment mix, and operational warnings."
        actions={
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold uppercase text-slate-500">
              <span>Start date</span>
              <Input type="date" value={range.start_date} onChange={(event) => setRange((current) => ({ ...current, start_date: event.target.value }))} />
            </label>
            <label className="space-y-1 text-xs font-semibold uppercase text-slate-500">
              <span>End date</span>
              <Input type="date" value={range.end_date} onChange={(event) => setRange((current) => ({ ...current, end_date: event.target.value }))} />
            </label>
          </div>
        }
      />
      {summary.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SkeletonCard rows={2} />
          <SkeletonCard rows={2} />
          <SkeletonCard rows={2} />
          <SkeletonCard rows={2} />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Today revenue" value={money(String(summaryData.today_revenue ?? 0))} icon={BadgeDollarSign} />
          <StatCard label="Transactions" value={summaryData.today_transactions ?? 0} icon={ReceiptText} accent="green" />
          <StatCard label="Pending orders" value={summaryData.pending_orders ?? 0} icon={ShoppingBag} accent="amber" />
          <StatCard label="Low stock" value={summaryData.low_stock_count ?? 0} icon={Boxes} accent="rose" />
          <StatCard label="Month revenue" value={money(String(summaryData.monthly_revenue ?? 0))} icon={BadgeDollarSign} accent="green" />
          <StatCard label="Avg. order" value={money(String(summaryData.average_order_value ?? 0))} icon={ReceiptText} />
          <StatCard label="Discounts today" value={money(String(summaryData.total_discounts_today ?? 0))} icon={Percent} accent="amber" />
          <StatCard label="Voids / refunds" value={`${voidRefundSummary.data?.voids ?? 0} / ${voidRefundSummary.data?.refunds ?? 0}`} icon={RotateCcw} accent="rose" />
        </div>
      )}
      {Number(summaryData.low_stock_count ?? 0) > 0 ? (
        <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle className="h-5 w-5" />
          <span>{summaryData.low_stock_count} materials are at or below reorder level.</span>
        </div>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Revenue trend">
          {trendRows.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={trendRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => money(Number(value))} />
                <Line type="monotone" dataKey="value" stroke="#0891b2" strokeWidth={3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No revenue yet" />
          )}
        </ChartCard>
        <ChartCard title="Top services">
          {topRows.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={topRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => money(Number(value))} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No service sales yet" />
          )}
        </ChartCard>
        <ChartCard title="Payment methods">
          {paymentRows.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={paymentRows} dataKey="value" nameKey="label" outerRadius={100} label>
                  {paymentRows.map((_, index) => (
                    <Cell key={index} fill={chartColors[index % chartColors.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => money(Number(value))} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No payments yet" />
          )}
        </ChartCard>
        <ChartCard title="Peak hours">
          {hourRows.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={hourRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No transaction hours yet" />
          )}
        </ChartCard>
        <ChartCard title="Cashier performance">
          {cashierRows.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={cashierRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => money(Number(value))} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} fill="#334155" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No cashier sales yet" />
          )}
        </ChartCard>
        <ChartCard title="Discounts by cashier">
          {discountRows.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={discountRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => money(Number(value))} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} fill="#e11d48" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No discounts yet" />
          )}
        </ChartCard>
        <ChartCard title="Inventory usage">
          {inventoryRows.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={inventoryRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No inventory usage yet" />
          )}
        </ChartCard>
        <ChartCard title="Void and refund controls">
          <div className="grid h-[280px] content-center gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-center">
              <p className="text-sm font-semibold uppercase text-slate-500">Voided sales</p>
              <p className="mt-3 text-4xl font-bold text-slate-950">{voidRefundSummary.data?.voids ?? 0}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-center">
              <p className="text-sm font-semibold uppercase text-slate-500">Refund requests</p>
              <p className="mt-3 text-4xl font-bold text-slate-950">{voidRefundSummary.data?.refunds ?? 0}</p>
            </div>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
