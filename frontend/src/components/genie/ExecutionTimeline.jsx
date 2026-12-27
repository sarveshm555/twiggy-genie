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
    badge: 'bg-mint-500/15 text-mint-400 border-mint-500/30',
    icon: CheckCircle2,
    iconColor: 'text-mint-400',
  },
  RUNNING: {
    label: 'RUNNING',
    badge: 'bg-flame-500/20 text-flame-400 border-flame-500/35',
    icon: Loader2,
    iconColor: 'text-flame-400 animate-spin',
  },
  WAITING: {
    label: 'WAITING',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/35',
    icon: Clock,
    iconColor: 'text-amber-400',
  },
  BLOCKED: {
    label: 'BLOCKED',
    badge: 'bg-danger-500/15 text-danger-400 border-danger-500/35',
    icon: ShieldAlert,
    iconColor: 'text-danger-400',
  },
  FAILED: {
    label: 'FAILED',
    badge: 'bg-danger-500/15 text-danger-400 border-danger-500/35',
    icon: XCircle,
    iconColor: 'text-danger-400',
  },
};

export function ExecutionTimeline({ traces = [], compact = false }) {
  const [expandedId, setExpandedId] = useState(null);

  if (!traces.length) {
    return (
      <div className="glass-panel border-dashed border-white/15 px-4 py-8 text-center">
        <Terminal className="mx-auto h-6 w-6 text-flame-400" />
        <p className="mt-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-white">
          Genie Execution
        </p>
        <p className="mt-1 text-xs text-muted">
          Every MCP tool call, dietary policy check, and execution latency appears live here.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-panel p-4">
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-flame-500 shadow-glow" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
            Genie Execution
          </span>
        </div>
        <span className="font-mono text-[11px] text-muted">
          {traces.length} MCP step{traces.length === 1 ? '' : 's'}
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
                className="rounded-xl border border-white/[0.08] bg-elevated/75 transition hover:border-white/20"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : trace.id)}
                  className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left"
                >
                  <span className="mt-0.5 font-mono text-[11px] font-semibold text-amber-400">
                    {stepNum}.
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-semibold text-white">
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
                        <span className="text-flame-400/90">{trace.toolName}</span>
                        {trace.durationMs > 0 && (
                          <span>{formatDurationMs(trace.durationMs)}</span>
                        )}
                      </div>
                    )}

                    {trace.resultSummary && (
                      <p
                        className={`mt-1 text-xs leading-snug ${
                          trace.status === 'BLOCKED' || trace.status === 'FAILED'
                            ? 'text-danger-400'
                            : 'text-muted'
                        }`}
                      >
                        {trace.resultSummary}
                      </p>
                    )}
                  </div>

                  {!compact && (
                    <span className="mt-0.5 text-subtle">
                      {isOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </span>
                  )}
                </button>

                {!compact && isOpen && (
                  <div className="border-t border-white/10 bg-canvas/70 px-3 py-2.5">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Arguments (Redacted)
                    </div>
                    <pre className="mt-1 max-h-40 overflow-auto rounded-lg border border-white/10 bg-canvas px-2.5 py-2 font-mono text-[11px] leading-relaxed text-amber-400/90">
                      {JSON.stringify(trace.args ?? {}, null, 2)}
                    </pre>
                    {trace.errorCode && (
                      <p className="mt-1.5 font-mono text-[10px] font-semibold text-danger-400">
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
