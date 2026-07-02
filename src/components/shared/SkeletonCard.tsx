export function SkeletonCard({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse rounded-lg border border-slate-200 bg-white p-5">
      <div className="mb-5 h-5 w-1/3 rounded bg-slate-100" />
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="h-4 rounded bg-slate-100" />
        ))}
      </div>
    </div>
  );
}
