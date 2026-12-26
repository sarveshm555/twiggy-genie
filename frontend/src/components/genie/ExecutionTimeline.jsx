import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Clock,
  XCircle,
  ChevronDown,
  ChevronUp,
  Terminal,
} from 'lucide-react';
import { useState } from 'react';
import { formatDurationMs } from '../../lib/format';

const STATUS_STYLES = {
  COMPLETED: {
    label: 'COMPLETED',
    badge: 'bg-leaf-50 text-leaf-700 border-leaf-100',
    dot: 'bg-leaf-600',
    icon: CheckCircle2,
    iconColor: 'text-leaf-600',
  },
  RUNNING: {
    label: 'RUNNING',
    badge: 'bg-spice-50 text-spice-700 border-spice-200',
    dot: 'bg-spice-500 animate-pulse',
    icon: Loader2,
    iconColor: 'text-spice-600 animate-spin',
  },
  WAITING: {
    label: 'WAITING',
    badge: 'bg-saffron-50 text-saffron-700 border-saffron-100',
    dot: 'bg-saffron-600',
    icon: Clock,
    iconColor: 'text-saffron-600',
  },
  BLOCKED: {
    label: 'BLOCKED',
    badge: 'bg-crimson-50 text-crimson-700 border-crimson-100',
    dot: 'bg-crimson-600',
    icon: ShieldAlert,
    iconColor: 'text-crimson-600',
  },
  FAILED: {
    label: 'FAILED',
    badge: 'bg-crimson-50 text-crimson-700 border-crimson-100',
    dot: 'bg-crimson-600',
    icon: XCircle,
    iconColor: 'text-crimson-600',
  },
};

export function ExecutionTimeline({ traces = [], compact = false }) {
  const [expandedId, setExpandedId] = useState(null);

  if (!traces.length) {
    return (
      <div className="rounded-2xl border border-dashed border-parchment bg-cream/40 px-4 py-8 text-center">
        <Terminal className="mx-auto h-6 w-6 text-muted" />
        <p className="mt-2 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-walnut">
          Genie Execution
        </p>
        <p className="mt-1 text-xs text-muted">
          Send a request to watch every MCP tool call, dietary guardrail check, and duration live.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-parchment bg-card p-4 shadow-soft">
      <div className="mb-3 flex items-center justify-between border-b border-parchment pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-spice-500" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-espresso">
            Genie Execution
          </span>
        </div>
        <span className="font-mono text-[11px] text-muted">
          {traces.length} step{traces.length === 1 ? '' : 's'}
        </span>
      </div>

      <ol className="space-y-2">
        <AnimatePresence initial={false}>
          {traces.map((trace, idx) => {
            const style = STATUS_STYLES[trace.status] || STATUS_STYLES.COMPLETED;
            const Icon = style.icon;
            const isOpen = expandedId === trace.id;
            const stepNum = String(trace.step ?? idx + 1).padStart(2, '0');

            return (
              <motion.li
                key={trace.id || `${trace.toolName}-${idx}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="rounded-xl border border-parchment/80 bg-ivory/70 transition hover:border-walnut/20"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : trace.id)}
                  className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left"
                >
                  <span className="mt-0.5 font-mono text-[11px] font-semibold text-muted">
                    {stepNum}.
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-semibold text-espresso">
                        {trace.label || trace.toolName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${style.badge}`}
                      >
                        <Icon className={`h-3 w-3 ${style.iconColor}`} />
                        {style.label}
                      </span>
                    </div>

                    {!compact && (
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] text-muted">
                        <span>{trace.toolName}</span>
                        {trace.durationMs > 0 && (
                          <span>{formatDurationMs(trace.durationMs)}</span>
                        )}
                      </div>
                    )}

                    {trace.resultSummary && (
                      <p
                        className={`mt-1 text-xs leading-snug ${
                          trace.status === 'BLOCKED' || trace.status === 'FAILED'
                            ? 'text-crimson-700'
                            : 'text-walnut'
                        }`}
                      >
                        {trace.resultSummary}
                      </p>
                    )}
                  </div>

                  {!compact && (
                    <span className="mt-0.5 text-muted">
                      {isOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </span>
                  )}
                </button>

                {!compact && isOpen && (
                  <div className="border-t border-parchment/70 bg-cream/50 px-3 py-2.5">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Arguments (Redacted)
                    </div>
                    <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-espresso px-2.5 py-2 font-mono text-[11px] leading-relaxed text-ivory">
                      {JSON.stringify(trace.args ?? {}, null, 2)}
                    </pre>
                    {trace.errorCode && (
                      <p className="mt-1.5 font-mono text-[10px] font-semibold text-crimson-700">
                        Policy / Error Code: {trace.errorCode}
                      </p>
                    )}
                  </div>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </div>
  );
}
