import { useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle, Clock, MapPin, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { formatEta, formatINR } from '../../lib/format';

export function OrderPreviewCard({ preview, onConfirm, confirming = false, onCancel }) {
  const [highValueAck, setHighValueAck] = useState(false);
  const [remainingSec, setRemainingSec] = useState(null);

  useEffect(() => {
    setHighValueAck(false);
    if (!preview?.expiresAt) {
      setRemainingSec(preview?.expiresInSeconds ?? null);
      return undefined;
    }
    const updateRemaining = () => {
      const diff = Math.max(0, Math.floor((new Date(preview.expiresAt).getTime() - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    updateRemaining();
    const id = setInterval(updateRemaining, 1000);
    return () => clearInterval(id);
  }, [preview?.confirmationId, preview?.expiresAt, preview?.expiresInSeconds]);

  if (!preview) return null;

  const isExpired = remainingSec !== null && remainingSec <= 0;
  const needsExtra = Boolean(preview.requiresHighValueConfirmation);
  const canSubmit = !isExpired && (!needsExtra || highValueAck);
  const formattedCountdown =
    remainingSec !== null
      ? `${Math.floor(remainingSec / 60)}:${String(remainingSec % 60).padStart(2, '0')}`
      : null;

  return (
    <div className="glass-elevated border-flame-500/35 p-5 shadow-glow">
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="flame">Awaiting confirmation</Badge>
            {preview.dietaryCheck?.passed && (
              <Badge tone="safe">
                <ShieldCheck className="h-3 w-3" />
                Safety verified
              </Badge>
            )}
          </div>
          <h4 className="mt-2 font-display text-lg font-semibold text-white">
            {preview.restaurant?.name}
          </h4>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
            <span className="truncate">ID: {preview.confirmationId}</span>
            {formattedCountdown && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-semibold ${
                  isExpired
                    ? 'bg-danger-500/20 text-danger-400'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {isExpired ? 'Expired — re-preview' : `Expires in ${formattedCountdown}`}
              </span>
            )}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-canvas px-2.5 py-1 text-xs font-medium text-white">
            <Clock className="h-3.5 w-3.5 text-flame-400" />
            {formatEta(preview.etaMinutes)}
          </div>
        </div>
      </div>

      <ul className="my-3 space-y-2">
        {preview.items?.map((item) => (
          <li
            key={item.dishId}
            className="flex items-center justify-between text-sm text-white/90"
          >
            <span>
              <span className="font-mono font-semibold text-amber-400">{item.quantity}×</span>{' '}
              {item.name}
            </span>
            <span className="font-mono text-xs text-white">{formatINR(item.lineTotal)}</span>
          </li>
        ))}
      </ul>

      <div className="space-y-1.5 border-t border-white/10 pt-3 text-xs text-muted">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="font-mono text-white">{formatINR(preview.pricing?.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Delivery fee</span>
          <span className="font-mono text-white">
            {preview.pricing?.deliveryFee === 0
              ? 'FREE'
              : formatINR(preview.pricing?.deliveryFee)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>GST (5%)</span>
          <span className="font-mono text-white">{formatINR(preview.pricing?.taxes)}</span>
        </div>
        <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-white">
          <span>Total to pay</span>
          <span className="font-mono text-amber-400">{formatINR(preview.pricing?.total)}</span>
        </div>
      </div>

      {preview.deliveryAddress && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/10 bg-canvas/60 px-3 py-2 text-xs text-muted">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-flame-400" />
          <span>{preview.deliveryAddress}</span>
        </div>
      )}

      {preview.warnings?.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {preview.warnings.map((w, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-400"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {needsExtra && (
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl border border-danger-500/40 bg-danger-500/15 px-3 py-2.5 text-xs text-danger-400">
          <input
            type="checkbox"
            checked={highValueAck}
            onChange={(e) => setHighValueAck(e.target.checked)}
            className="mt-0.5 accent-flame-500"
          />
          <span>
            I explicitly confirm placing this high-value order exceeding ₹2,000 (
            <strong className="text-white">{formatINR(preview.pricing?.total)}</strong>).
          </span>
        </label>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          className="flex-1"
          disabled={!canSubmit}
          loading={confirming}
          onClick={() => onConfirm(preview.confirmationId, highValueAck)}
        >
          <CheckCircle2 className="h-4 w-4" />
          Confirm & Place Order
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={confirming}>
            Modify Cart
          </Button>
        )}
      </div>
    </div>
  );
}
