import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';

export function GenieOrb({ size = 'md', active = false }) {
  const sizes = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-14 w-14',
  };

  return (
    <div className={`relative inline-flex items-center justify-center ${sizes[size]}`}>
      <motion.span
        animate={
          active
            ? { scale: [1, 1.24, 1], opacity: [0.45, 0.85, 0.45] }
            : { scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }
        }
        transition={{ duration: active ? 1.4 : 3.2, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute inset-0 rounded-full bg-gradient-to-tr from-flame-500 via-amber-500 to-flame-400 blur-md"
      />
      <motion.span
        animate={active ? { rotate: 360 } : { rotate: 0 }}
        transition={active ? { duration: 6, repeat: Infinity, ease: 'linear' } : { duration: 0.4 }}
        className={`relative flex ${sizes[size]} items-center justify-center rounded-2xl border border-white/25 bg-gradient-to-br from-flame-500 via-flame-600 to-amber-500 text-white shadow-glow`}
      >
        <Sparkles className={size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />
      </motion.span>
    </div>
  );
}
