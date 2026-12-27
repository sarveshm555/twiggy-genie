export function Badge({ children, tone = 'neutral', className = '' }) {
  const tones = {
    neutral: 'bg-white/[0.06] text-muted border-white/10',
    flame: 'bg-flame-500/15 text-flame-400 border-flame-500/30',
    spice: 'bg-flame-500/15 text-flame-400 border-flame-500/30',
    safe: 'bg-mint-500/15 text-mint-400 border-mint-500/30',
    warning: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    danger: 'bg-danger-500/15 text-danger-400 border-danger-500/30',
    dark: 'bg-canvas text-white border-white/15',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${tones[tone] || tones.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
