export function DietaryTag({ dietType, isJain = false, compact = false }) {
  const isVeg = dietType === 'veg' || dietType === 'jain';
  const isEgg = dietType === 'egg' || dietType === 'eggetarian';

  const colorClass = isVeg
    ? 'border-mint-500 text-mint-400'
    : isEgg
    ? 'border-amber-500 text-amber-400'
    : 'border-danger-500 text-danger-400';

  const dotClass = isVeg
    ? 'bg-mint-500'
    : isEgg
    ? 'bg-amber-500'
    : 'bg-danger-500';

  const label = isJain ? 'Jain' : isVeg ? 'Veg' : isEgg ? 'Egg' : 'Non-Veg';

  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <span
        className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-[1.5px] bg-canvas ${colorClass}`}
      >
        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
      </span>
      {!compact && (
        <span className="text-xs font-medium text-ink/90">{label}</span>
      )}
    </span>
  );
}
