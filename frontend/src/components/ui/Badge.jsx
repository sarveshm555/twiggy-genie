export function Badge({ children, tone = 'neutral', className = '' }) {
  const tones = {
    neutral: 'bg-cream text-walnut border-parchment',
    spice: 'bg-spice-50 text-spice-700 border-spice-200',
    safe: 'bg-leaf-50 text-leaf-700 border-leaf-100',
    warning: 'bg-saffron-50 text-saffron-700 border-saffron-100',
    danger: 'bg-crimson-50 text-crimson-700 border-crimson-100',
    dark: 'bg-espresso text-ivory border-espresso',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
