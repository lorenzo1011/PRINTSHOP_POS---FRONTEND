import { Badge } from "../ui/badge";

export function StatusBadge({ value }: { value?: string | null }) {
  const normalized = value ?? "unknown";
  const tone =
    normalized.includes("paid") || normalized.includes("completed") || normalized.includes("approved") || normalized === "active"
      ? "green"
      : normalized.includes("pending") || normalized.includes("draft") || normalized.includes("partial")
        ? "amber"
        : normalized.includes("void") || normalized.includes("denied") || normalized.includes("cancel") || normalized.includes("out")
          ? "red"
          : "slate";
  return <Badge tone={tone}>{normalized.replaceAll("_", " ")}</Badge>;
}
