import { Flame } from 'lucide-react';

export function SpiceIndicator({ level = 0, showLabel = false }) {
  const clamped = Math.max(0, Math.min(5, Math.round(Number(level) || 0)));
  const labels = ['Mild', 'Gentle', 'Medium', 'Warm', 'Spicy', 'Fiery'];

  return (
    <span
      className="inline-flex items-center gap-1"
      title={`Spice level: ${clamped}/5 (${labels[clamped]})`}
    >
      <span className="inline-flex items-center">
        {[0, 1, 2, 3, 4].map((i) => (
          <Flame
            key={i}
            className={`h-3 w-3 ${
              i < clamped
                ? 'fill-flame-500 text-flame-500'
                : 'fill-transparent text-white/15'
            }`}
          />
        ))}
      </span>
      {showLabel && (
        <span className="text-xs text-muted">{labels[clamped]}</span>
      )}
    </span>
  );
}
