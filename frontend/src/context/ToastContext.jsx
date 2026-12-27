import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, description = '', tone = 'success', duration = 3800 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss]
  );

  const toneConfig = {
    success: {
      border: 'border-mint-500/35',
      icon: CheckCircle2,
      iconColor: 'text-mint-500',
    },
    error: {
      border: 'border-danger-500/40',
      icon: AlertCircle,
      iconColor: 'text-danger-400',
    },
    info: {
      border: 'border-amber-500/35',
      icon: Info,
      iconColor: 'text-amber-500',
    },
  };

  return (
    <ToastContext.Provider value={{ pushToast, dismiss }}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0">
        <AnimatePresence>
          {toasts.map((t) => {
            const cfg = toneConfig[t.tone] || toneConfig.info;
            const Icon = cfg.icon;
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-2xl border ${cfg.border} bg-elevated/95 p-3.5 text-white shadow-elevated backdrop-blur-xl`}
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white">{t.title}</p>
                  {t.description && (
                    <p className="mt-0.5 text-[11px] leading-snug text-muted">
                      {t.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="rounded-lg p-1 text-subtle transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
