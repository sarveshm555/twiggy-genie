import { Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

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
      'bg-gradient-to-r from-flame-500 to-amber-500 text-white shadow-glow hover:brightness-110 border border-white/15',
    secondary:
      'bg-elevated text-white border border-white/10 hover:border-white/25 hover:bg-white/10',
    ghost:
      'bg-transparent text-muted border border-transparent hover:bg-white/[0.06] hover:text-white',
    danger:
      'bg-danger-600 text-white border border-danger-400/30 hover:bg-danger-500 shadow-card',
    outlineFlame:
      'bg-flame-500/15 text-flame-400 border border-flame-500/35 hover:bg-flame-500/25',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
    lg: 'px-6 py-3 text-base rounded-2xl gap-2.5',
  };

  return (
    <motion.button
      whileHover={disabled || loading ? undefined : { y: -1 }}
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none ${variants[variant] || variants.primary} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </motion.button>
  );
}
