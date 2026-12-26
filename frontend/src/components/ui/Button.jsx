import { Loader2 } from 'lucide-react';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-spice-600 text-white shadow-soft hover:bg-spice-700 border border-transparent',
    secondary:
      'bg-card text-espresso border border-parchment hover:border-walnut/30 hover:bg-cream/60',
    ghost:
      'bg-transparent text-walnut border border-transparent hover:bg-cream hover:text-espresso',
    danger:
      'bg-crimson-600 text-white border border-transparent hover:bg-crimson-700 shadow-soft',
    outlineSpice:
      'bg-spice-50 text-spice-700 border border-spice-200 hover:bg-spice-100',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
    lg: 'px-6 py-3 text-base rounded-2xl gap-2.5',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}
