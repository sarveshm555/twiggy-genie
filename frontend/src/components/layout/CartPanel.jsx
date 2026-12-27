import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { getDishImage } from '../../lib/foodMedia';
import { formatEta, formatINR } from '../../lib/format';
import { Button } from '../ui/Button';
import { OrderPreviewCard } from '../genie/OrderPreviewCard';

export function CartPanel({ compact = false, onOrderSuccess }) {
  const { user, isAuthenticated } = useAuth();
  const { cart, updateQuantity, removeItem, clearCart, fetchCart } = useCart();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  const handlePreview = async () => {
    setError('');
    setLoadingPreview(true);
    try {
      const { data } = await api.post('/orders/preview');
      setPreview(data);
      pushToast({
        title: 'Order preview verified',
        description: `Confirmation ID ${data.confirmationId.slice(0, 12)}… ready.`,
        tone: 'info',
      });
    } catch (err) {
      setError(err.message);
      pushToast({ title: 'Preview blocked', description: err.message, tone: 'error' });
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirm = async (confirmationId, highValueConfirmed) => {
    setError('');
    setConfirming(true);
    try {
      const { data } = await api.post('/orders', { confirmationId, highValueConfirmed });
      setPreview(null);
      await fetchCart();
      pushToast({
        title: `Order ${data.order.orderNumber} placed!`,
        description: `${formatINR(data.order.pricing.total)} · Status: ${data.order.status}`,
        tone: 'success',
      });
      if (onOrderSuccess) {
        onOrderSuccess(data.order);
      } else {
        navigate('/orders');
      }
    } catch (err) {
      setError(err.message);
      pushToast({ title: 'Order rejected', description: err.message, tone: 'error' });
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Delivery Address Card */}
      <div className="glass-panel p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-flame-500/15 text-flame-400">
              <MapPin className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                Delivery Address
              </p>
              <p className="mt-0.5 truncate text-xs font-semibold text-white">
                {user?.profile?.address || `${user?.profile?.city || 'Bengaluru'} Delivery`}
              </p>
              <p className="text-[11px] text-muted">{user?.profile?.city || 'Sign in to set address'}</p>
            </div>
          </div>
          {isAuthenticated && (
            <Link
              to="/profile"
              className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-muted transition hover:border-white/25 hover:text-white"
            >
              Edit
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger-500/35 bg-danger-500/15 px-3.5 py-2.5 text-xs text-danger-400">
          {error}
        </div>
      )}

      {/* Preview Confirmation Card */}
      {preview && (
        <OrderPreviewCard
          preview={preview}
          onConfirm={handleConfirm}
          confirming={confirming}
          onCancel={() => setPreview(null)}
        />
      )}

      {/* Live Cart */}
      <div className="glass-panel p-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-flame-400" />
            <h3 className="font-display text-base font-semibold text-white">
              Live Cart
            </h3>
            {cart.itemCount > 0 && (
              <span className="rounded-full bg-flame-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-flame-400">
                {cart.itemCount}
              </span>
            )}
          </div>
          {cart.itemCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                clearCart();
              }}
              className="inline-flex items-center gap-1 text-[11px] text-muted transition hover:text-danger-400"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>

        {!isAuthenticated ? (
          <div className="py-8 text-center">
            <p className="text-xs text-muted">
              Sign in to keep an isolated cart protected by dietary & allergen rules.
            </p>
            <Link to="/auth" className="btn-primary mt-4 w-full text-xs">
              Sign in / Create profile
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : cart.itemCount === 0 ? (
          <div className="py-8 text-center">
            <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.05] text-subtle">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <p className="text-xs font-medium text-white">Your cart is empty</p>
            <p className="mt-1 text-[11px] text-muted">
              Ask Genie AI or add safe dishes from any restaurant menu.
            </p>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="truncate font-semibold text-amber-400">
                {cart.restaurant?.name}
              </span>
              {cart.etaMinutes && (
                <span className="inline-flex shrink-0 items-center gap-1 text-muted">
                  <Clock className="h-3 w-3 text-flame-400" />
                  {formatEta(cart.etaMinutes)}
                </span>
              )}
            </div>

            {!cart.allItemsSafe && cart.safetyWarnings?.length > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-danger-500/35 bg-danger-500/15 p-2.5 text-[11px] text-danger-400">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{cart.safetyWarnings[0].message}</span>
              </div>
            )}

            <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
              <AnimatePresence initial={false}>
                {cart.items.map((item) => (
                  <motion.li
                    key={item.dishId}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-elevated/70 p-2"
                  >
                    {!compact && (
                      <img
                        src={getDishImage(item)}
                        alt={item.name}
                        loading="lazy"
                        className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/10"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{item.name}</p>
                      <p className="font-mono text-[11px] text-muted">
                        {formatINR(item.unitPrice)} × {item.quantity}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-canvas/70 px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPreview(null);
                          updateQuantity(item.dishId, item.quantity - 1);
                        }}
                        className="rounded p-1 text-muted hover:bg-white/10 hover:text-white"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center font-mono text-xs font-semibold text-white">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPreview(null);
                          updateQuantity(item.dishId, item.quantity + 1);
                        }}
                        className="rounded p-1 text-muted hover:bg-white/10 hover:text-white"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setPreview(null);
                        removeItem(item.dishId);
                      }}
                      className="rounded-lg p-1 text-subtle hover:bg-danger-500/15 hover:text-danger-400"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            <div className="space-y-1.5 border-t border-white/10 pt-3 text-xs text-muted">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono text-white">{formatINR(cart.pricing?.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery fee</span>
                <span className="font-mono text-white">
                  {cart.pricing?.deliveryFee === 0 ? 'FREE' : formatINR(cart.pricing?.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>GST (5%)</span>
                <span className="font-mono text-white">{formatINR(cart.pricing?.taxes)}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-white">
                <span>Total</span>
                <span className="font-mono text-amber-400">{formatINR(cart.pricing?.total)}</span>
              </div>
            </div>

            {cart.allItemsSafe && (
              <div className="flex items-center gap-1.5 text-[11px] text-mint-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                Safety & allergen rules verified
              </div>
            )}

            {!preview && (
              <Button
                className="w-full"
                size="sm"
                loading={loadingPreview}
                disabled={!cart.allItemsSafe}
                onClick={handlePreview}
              >
                Preview Order & Get Confirmation
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
