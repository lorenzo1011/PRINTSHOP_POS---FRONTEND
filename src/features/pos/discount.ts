export function normalizedDiscountValue(discountType: string, value: number) {
  const numeric = Number.isFinite(value) ? value : 0;
  if (discountType === "none") return 0;
  if (discountType === "percent") return Math.min(Math.max(numeric, 0), 100);
  return Math.max(numeric, 0);
}
