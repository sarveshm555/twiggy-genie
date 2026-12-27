export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`glass-panel flex flex-col items-center justify-center border-dashed border-white/15 px-6 py-12 text-center ${className}`}
    >
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-flame-500/25 bg-flame-500/10 text-flame-400 shadow-glow">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return (
    <div className={`animate-pulse rounded-2xl bg-white/[0.06] ${className}`} />
  );
}
