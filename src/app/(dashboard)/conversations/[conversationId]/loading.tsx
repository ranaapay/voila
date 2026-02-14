import { Skeleton } from "@/components/ui/skeleton";

export default function ConversationDetailLoading() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Skeleton className="h-3 w-32" />
        <div className="mt-2">
          <Skeleton className="h-9 w-64" />
          <div className="mt-2 flex items-center gap-3">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        </div>
      </div>

      {/* Analysis placeholder */}
      <div className="glass-bezel">
        <Skeleton className="h-4 w-24 mb-4" />
        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      </div>

      {/* Transcript + Evaluation (50/50) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-bezel">
          <Skeleton className="h-4 w-20 mb-4" />
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={`flex ${i % 2 === 0 ? "justify-start" : "justify-end"}`}>
                <Skeleton className={`h-12 rounded-lg ${i % 2 === 0 ? "w-3/4" : "w-2/3"}`} />
              </div>
            ))}
          </div>
        </div>
        <div className="glass-bezel">
          <Skeleton className="h-4 w-24 mb-4" />
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-12" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
