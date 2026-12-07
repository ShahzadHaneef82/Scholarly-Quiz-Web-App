export function PageSkeleton({
  cards = 0,
  rows = 6,
}: {
  cards?: number;
  rows?: number;
}) {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="mb-6 space-y-3">
        <div className="h-3 w-24 rounded bg-slate-200" />
        <div className="h-8 w-64 max-w-full rounded bg-slate-200" />
        <div className="h-4 w-full max-w-xl rounded bg-slate-100" />
      </div>

      {cards > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: cards }).map((_, index) => (
            <div key={index} className="card card-pad">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-3">
                  <div className="h-3 w-20 rounded bg-slate-100" />
                  <div className="h-8 w-14 rounded bg-slate-200" />
                  <div className="h-3 w-28 rounded bg-slate-100" />
                </div>
                <div className="h-10 w-10 rounded-xl bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div className="card mt-5 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <div className="h-4 w-40 rounded bg-slate-200" />
        </div>
        <div className="divide-y divide-slate-100">
          {Array.from({ length: rows }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-5 py-4">
              <div className="h-9 w-9 shrink-0 rounded-full bg-slate-100" />
              <div className="h-4 flex-1 rounded bg-slate-100" />
              <div className="hidden h-4 w-24 rounded bg-slate-100 sm:block" />
              <div className="h-6 w-16 rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
