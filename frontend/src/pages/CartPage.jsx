import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, ShieldAlert, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';
import { DietaryTag } from '../components/ui/DietaryTag';
import { EmptyState } from '../components/ui/States';
import { OrderPreviewCard } from '../components/genie/OrderPreviewCard';
import { formatEta, formatINR } from '../lib/format';

export function CartPage() {
  const { isAuthenticated } = useAuth();
  const { cart, updateQuantity, removeItem, clearCart, fetchCart } = useCart();
  const navigate = useNavigate();

  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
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
    );
  }

  const handlePreview = async () => {
    setError('');
    setLoadingPreview(true);
    try {
      const { data } = await api.post('/orders/preview');
      setPreview(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirm = async (confirmationId, highValueConfirmed) => {
    setError('');
    setConfirming(true);
    try {
      await api.post('/orders', { confirmationId, highValueConfirmed });
      setPreview(null);
      await fetchCart();
      navigate('/orders');
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirming(false);
    }
  };

  if (cart.itemCount === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Browse restaurants or ask Twiggy Genie to build a safe, budget-matched meal for you."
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
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-espresso">Your Cart</h1>
          <p className="mt-1 text-sm text-muted">
            {cart.restaurant?.name} ·{' '}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-spice-600" />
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
        <div className="mt-4 rounded-xl border border-crimson-100 bg-crimson-50 px-4 py-3 text-sm text-crimson-700">
          {error}
        </div>
      )}

      {!cart.allItemsSafe && cart.safetyWarnings?.length > 0 && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-crimson-100 bg-crimson-50 px-4 py-3 text-sm text-crimson-700">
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

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {cart.items.map((item) => (
            <div
              key={item.dishId}
              className="surface-card flex items-center justify-between gap-4 p-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <DietaryTag dietType={item.dietType} compact />
                  <h3 className="truncate font-display text-base font-semibold text-espresso">
                    {item.name}
                  </h3>
                </div>
                <p className="mt-1 font-mono text-xs text-muted">
                  {formatINR(item.unitPrice)} each
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-parchment bg-ivory p-1">
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    updateQuantity(item.dishId, item.quantity - 1);
                  }}
                  className="rounded-lg p-1.5 text-espresso hover:bg-cream"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center font-mono text-sm font-semibold">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    updateQuantity(item.dishId, item.quantity + 1);
                  }}
                  className="rounded-lg p-1.5 text-espresso hover:bg-cream"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="w-20 text-right font-mono text-sm font-semibold text-espresso">
                  {formatINR(item.lineTotal)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    removeItem(item.dishId);
                  }}
                  className="rounded-lg p-1.5 text-muted hover:bg-crimson-50 hover:text-crimson-600"
                  aria-label="Remove item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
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
            <div className="surface-card p-5">
              <h2 className="font-display text-lg font-semibold text-espresso">
                Price Breakdown
              </h2>
              <div className="mt-4 space-y-2 text-sm text-walnut">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatINR(cart.pricing?.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery fee</span>
                  <span className="font-mono">
                    {cart.pricing?.deliveryFee === 0
                      ? 'FREE'
                      : formatINR(cart.pricing?.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%)</span>
                  <span className="font-mono">{formatINR(cart.pricing?.taxes)}</span>
                </div>
                <div className="flex justify-between border-t border-parchment pt-3 text-base font-bold text-espresso">
                  <span>Total</span>
                  <span className="font-mono">{formatINR(cart.pricing?.total)}</span>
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
              <p className="mt-2.5 text-center text-[11px] text-muted">
                Orders cannot be placed directly without a backend-issued confirmation ID.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
