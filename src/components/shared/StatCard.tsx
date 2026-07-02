import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "../ui/card";

export function StatCard({ label, value, icon: Icon, accent = "cyan" }: { label: string; value: React.ReactNode; icon: LucideIcon; accent?: "cyan" | "green" | "amber" | "rose" }) {
  const accents = {
    cyan: "bg-cyan-50 text-cyan-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
  };
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <div className={`grid h-11 w-11 place-items-center rounded-md ${accents[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <div className="mt-1 text-2xl font-bold text-slate-950">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}
