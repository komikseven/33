// ─────────────────────────────────────────────────────────────────────────────
// components/states.tsx — Skeleton & Error state components
// ─────────────────────────────────────────────────────────────────────────────

import { AlertCircle, RefreshCw } from "lucide-react"

// ─── Card Grid Skeleton ───────────────────────────────────────────────────────

export function CardGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <div className="animate-pulse aspect-[2/3] rounded-xl bg-muted" />
          <div className="animate-pulse h-3 w-3/4 rounded bg-muted" />
          <div className="animate-pulse h-3 w-1/2 rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}

// ─── List Skeleton ────────────────────────────────────────────────────────────

export function ListSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-lg border border-border bg-card p-2.5"
        >
          <div className="animate-pulse h-16 w-12 shrink-0 rounded-md bg-muted" />
          <div className="flex flex-1 flex-col gap-1.5">
            <div className="animate-pulse h-3.5 w-3/4 rounded bg-muted" />
            <div className="animate-pulse h-3 w-1/3 rounded bg-muted" />
            <div className="animate-pulse h-3 w-1/4 rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Error State ──────────────────────────────────────────────────────────────

export function ErrorState({
  message,
  onRetry,
}: {
  message?: string
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
        <AlertCircle className="h-7 w-7 text-destructive" />
      </div>
      <div className="space-y-1">
        <p className="font-semibold text-foreground">Terjadi kesalahan</p>
        {message && (
          <p className="max-w-xs text-sm text-muted-foreground">{message}</p>
        )}
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary/40 hover:text-primary"
        >
          <RefreshCw className="h-4 w-4" />
          Coba Lagi
        </button>
      )}
    </div>
  )
}
