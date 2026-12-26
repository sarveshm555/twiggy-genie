import { useState } from 'react';
import { ShieldCheck, AlertTriangle, Clock, MapPin, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { formatEta, formatINR } from '../../lib/format';

export function OrderPreviewCard({ preview, onConfirm, confirming = false, onCancel }) {
  const [highValueAck, setHighValueAck] = useState(false);

  if (!preview) return null;

  const needsExtra = Boolean(preview.requiresHighValueConfirmation);
  const canSubmit = !needsExtra || highValueAck;

  return (
    <div className="rounded-2xl border border-spice-200 bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-2 border-b border-parchment pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="spice">Awaiting confirmation</Badge>
            {preview.dietaryCheck?.passed && (
              <Badge tone="safe">
                <ShieldCheck className="h-3 w-3" />
                Safety verified
              </Badge>
            )}
          </div>
          <h4 className="mt-2 font-display text-lg font-semibold text-espresso">
            {preview.restaurant?.name}
          </h4>
          <p className="mt-0.5 font-mono text-[11px] text-muted">
            Confirmation ID: {preview.confirmationId}
          </p>
        </div>
        <div className="text-right">
          <div className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-xs font-medium text-espresso">
            <Clock className="h-3.5 w-3.5 text-spice-600" />
            {formatEta(preview.etaMinutes)}
          </div>
        </div>
      </div>

      <ul className="my-3 space-y-2">
        {preview.items?.map((item) => (
          <li
            key={item.dishId}
            className="flex items-center justify-between text-sm text-espresso"
          >
            <span>
              <span className="font-semibold">{item.quantity}×</span> {item.name}
            </span>
            <span className="font-mono text-xs">{formatINR(item.lineTotal)}</span>
          </li>
        ))}
      </ul>

      <div className="space-y-1.5 border-t border-parchment pt-3 text-xs text-walnut">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="font-mono">{formatINR(preview.pricing?.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Delivery fee</span>
          <span className="font-mono">
            {preview.pricing?.deliveryFee === 0
              ? 'FREE'
              : formatINR(preview.pricing?.deliveryFee)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>GST (5%)</span>
          <span className="font-mono">{formatINR(preview.pricing?.taxes)}</span>
        </div>
        <div className="flex justify-between border-t border-parchment pt-2 text-sm font-bold text-espresso">
          <span>Total to pay</span>
          <span className="font-mono">{formatINR(preview.pricing?.total)}</span>
        </div>
      </div>

      {preview.deliveryAddress && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-cream/60 px-3 py-2 text-xs text-walnut">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-spice-600" />
          <span>{preview.deliveryAddress}</span>
        </div>
      )}

      {preview.warnings?.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {preview.warnings.map((w, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-xl border border-saffron-100 bg-saffron-50 px-3 py-2 text-xs text-saffron-700"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {needsExtra && (
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl border border-crimson-100 bg-crimson-50 px-3 py-2.5 text-xs text-crimson-700">
          <input
            type="checkbox"
            checked={highValueAck}
            onChange={(e) => setHighValueAck(e.target.checked)}
            className="mt-0.5 accent-crimson-600"
          />
          <span>
            I explicitly confirm placing this high-value order exceeding ₹2,000 (
            <strong>{formatINR(preview.pricing?.total)}</strong>).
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
