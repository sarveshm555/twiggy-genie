export function DietaryTag({ dietType, isJain = false, compact = false }) {
  const isVeg = dietType === 'veg' || dietType === 'jain';
  const isEgg = dietType === 'egg' || dietType === 'eggetarian';

  const colorClass = isVeg
    ? 'border-leaf-600 text-leaf-700'
    : isEgg
    ? 'border-saffron-600 text-saffron-700'
    : 'border-crimson-600 text-crimson-700';

  const dotClass = isVeg
    ? 'bg-leaf-600'
    : isEgg
    ? 'bg-saffron-600'
    : 'bg-crimson-600';

  const label = isJain ? 'Jain' : isVeg ? 'Veg' : isEgg ? 'Egg' : 'Non-Veg';

  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <span
        className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-[1.5px] bg-white ${colorClass}`}
      >
        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
      </span>
      {!compact && (
        <span className="text-xs font-medium text-walnut">{label}</span>
      )}
    </span>
  );
}
