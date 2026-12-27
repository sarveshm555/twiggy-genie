import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, Trash2, ShoppingBag, ShieldAlert, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { getDishImage } from '../lib/foodMedia';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { DietaryTag } from '../components/ui/DietaryTag';
import { EmptyState } from '../components/ui/States';
import { OrderPreviewCard } from '../components/genie/OrderPreviewCard';
import { formatEta, formatINR } from '../lib/format';

export function CartPage() {
  const { isAuthenticated } = useAuth();
  const { cart, updateQuantity, removeItem, clearCart, fetchCart } = useCart();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  if (!isAuthenticated) {
    return (
      <AppShell showRightCart={false}>
        <div className="mx-auto max-w-2xl py-16">
          <EmptyState
            icon={ShoppingBag}
            title="Sign in to view your cart"
            description="Carts are strictly isolated per authenticated user."
            action={
              <Link to="/auth" className="btn-primary">
                Sign in
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const handlePreview = async () => {
    setError('');
    setLoadingPreview(true);
    try {
      const { data } = await api.post('/orders/preview');
      setPreview(data);
      pushToast({
        title: 'Preview & safety check complete',
        description: `Confirmation ID: ${data.confirmationId.slice(0, 12)}…`,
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
        description: `Total ${formatINR(data.order.pricing.total)}`,
        tone: 'success',
      });
      navigate('/orders');
    } catch (err) {
      setError(err.message);
      pushToast({ title: 'Order rejected', description: err.message, tone: 'error' });
    } finally {
      setConfirming(false);
    }
  };

  if (cart.itemCount === 0) {
    return (
      <AppShell showRightCart={false}>
        <div className="mx-auto max-w-3xl py-16">
          <EmptyState
            icon={ShoppingBag}
            title="Your cart is empty"
            description="Browse restaurants or ask Twiggy Genie to build a safe, budget-matched meal."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Link to="/genie" className="btn-primary">
                  Order with Genie
                </Link>
                <Link to="/restaurants" className="btn-secondary">
                  Browse Restaurants
                </Link>
              </div>
            }
          />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell showRightCart={false}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">Your Cart</h1>
            <p className="mt-1 text-sm text-muted">
              <span className="text-amber-400">{cart.restaurant?.name}</span> ·{' '}
              <span className="inline-flex items-center gap-1 text-white">
                <Clock className="h-3.5 w-3.5 text-flame-400" />
                {formatEta(cart.etaMinutes)}
              </span>
            </p>
          </div>
          <Button variant="ghost" onClick={clearCart}>
            <Trash2 className="h-4 w-4" />
            Clear cart
          </Button>
        </div>

        {error && (
          <div className="rounded-xl border border-danger-500/35 bg-danger-500/15 px-4 py-3 text-sm text-danger-400">
            {error}
          </div>
        )}

        {!cart.allItemsSafe && cart.safetyWarnings?.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-danger-500/35 bg-danger-500/15 px-4 py-3 text-sm text-danger-400">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Safety policy warning</p>
              <ul className="mt-1 list-disc pl-4 text-xs">
                {cart.safetyWarnings.map((w, i) => (
                  <li key={i}>{w.message}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <AnimatePresence initial={false}>
              {cart.items.map((item) => (
                <motion.div
                  key={item.dishId}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="glass-panel flex items-center justify-between gap-3 p-4"
                >
                  <img
                    src={getDishImage(item)}
                    alt={item.name}
                    loading="lazy"
                    className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-white/15"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <DietaryTag dietType={item.dietType} compact />
                      <h3 className="truncate font-display text-base font-semibold text-white">
                        {item.name}
                      </h3>
                    </div>
                    <p className="mt-1 font-mono text-xs text-muted">
                      {formatINR(item.unitPrice)} each
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-canvas p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPreview(null);
                        updateQuantity(item.dishId, item.quantity - 1);
                      }}
                      className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-white"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono text-sm font-semibold text-white">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPreview(null);
                        updateQuantity(item.dishId, item.quantity + 1);
                      }}
                      className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-white"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="w-20 text-right font-mono text-sm font-semibold text-amber-400">
                      {formatINR(item.lineTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPreview(null);
                        removeItem(item.dishId);
                      }}
                      className="rounded-lg p-1.5 text-subtle hover:bg-danger-500/15 hover:text-danger-400"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <div className="space-y-4 lg:col-span-5">
            {preview ? (
              <OrderPreviewCard
                preview={preview}
                onConfirm={handleConfirm}
                confirming={confirming}
                onCancel={() => setPreview(null)}
              />
            ) : (
              <div className="glass-elevated p-5">
                <h2 className="font-display text-lg font-semibold text-white">
                  Price Breakdown
                </h2>
                <div className="mt-4 space-y-2 text-sm text-muted">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-mono text-white">{formatINR(cart.pricing?.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery fee</span>
                    <span className="font-mono text-white">
                      {cart.pricing?.deliveryFee === 0
                        ? 'FREE'
                        : formatINR(cart.pricing?.deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>GST (5%)</span>
                    <span className="font-mono text-white">{formatINR(cart.pricing?.taxes)}</span>
                  </div>
                  <div className="flex justify-between border-t border-white/10 pt-3 text-base font-bold text-white">
                    <span>Total</span>
                    <span className="font-mono text-amber-400">{formatINR(cart.pricing?.total)}</span>
                  </div>
                </div>

                <Button
                  className="mt-5 w-full"
                  loading={loadingPreview}
                  disabled={!cart.allItemsSafe}
                  onClick={handlePreview}
                >
                  Preview Order & Generate Confirmation ID
                </Button>
                <p className="mt-2.5 text-center text-[11px] text-subtle">
                  Orders require a backend-issued single-use confirmation ID before placement.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
