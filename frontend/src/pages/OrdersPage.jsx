import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ReceiptText, RefreshCw, XCircle, CheckCircle2, Clock } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, Skeleton } from '../components/ui/States';
import { ORDER_STAGES, formatINR, formatRelativeTime } from '../lib/format';

export function OrdersPage() {
  const { isAuthenticated } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [error, setError] = useState('');

  const loadOrders = async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get('/orders');
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [isAuthenticated]);

  const handleCancel = async (orderNumber) => {
    setCancellingId(orderNumber);
    setError('');
    try {
      await api.post(`/orders/${encodeURIComponent(orderNumber)}/cancel`, {
        reason: 'Cancelled by user from Orders page',
      });
      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  const spendChartData = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'CANCELLED').slice(0, 7).reverse();
    return active.map((o) => ({
      name: o.orderNumber.slice(-6),
      total: Number(o.pricing?.total ?? 0),
    }));
  }, [orders]);

  const totalSpend = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'CANCELLED')
        .reduce((acc, o) => acc + Number(o.pricing?.total ?? 0), 0),
    [orders]
  );

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <EmptyState
          icon={ReceiptText}
          title="Sign in to track orders"
          description="Order history and live lifecycle tracking are private to your account."
          action={
            <Link to="/auth" className="btn-primary">
              Sign in
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-spice-700">
            Lifecycle Tracking
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-espresso">Your Orders</h1>
        </div>
        <Button variant="secondary" size="sm" onClick={loadOrders}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh status
        </Button>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-crimson-100 bg-crimson-50 px-4 py-3 text-sm text-crimson-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={ReceiptText}
          title="No orders yet"
          description="Once you preview and confirm an order, it will appear here with live stage tracking."
          action={
            <Link to="/genie" className="btn-primary">
              Start an order with Genie
            </Link>
          }
        />
      ) : (
        <div className="mt-6 space-y-5">
          {spendChartData.length > 0 && (
            <div className="surface-card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-espresso">
                    Recent Order Spend
                  </h2>
                  <p className="text-xs text-muted">
                    Computed from your real non-cancelled order history
                  </p>
                </div>
                <span className="font-mono text-base font-bold text-spice-700">
                  {formatINR(totalSpend)}
                </span>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={spendChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAE0D1" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#786B61' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#786B61' }} width={50} />
                    <Tooltip
                      formatter={(val) => [formatINR(val), 'Total']}
                      contentStyle={{
                        backgroundColor: '#FFFDF9',
                        borderColor: '#EAE0D1',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="total" fill="#B8410C" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {orders.map((order) => {
            const currentStageIdx = ORDER_STAGES.findIndex((s) => s.key === order.status);
            const isCancelled = order.status === 'CANCELLED';

            return (
              <div key={order.orderNumber} className="surface-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-parchment pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-muted">
                        {order.orderNumber}
                      </span>
                      <Badge
                        tone={
                          isCancelled
                            ? 'danger'
                            : order.status === 'DELIVERED'
                            ? 'safe'
                            : 'spice'
                        }
                      >
                        {order.status.replace(/_/g, ' ')}
                      </Badge>
                      <span className="text-xs text-muted">
                        {formatRelativeTime(order.createdAt)}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-semibold text-espresso">
                      {order.restaurant?.name}
                    </h2>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-lg font-bold text-espresso">
                      {formatINR(order.pricing?.total)}
                    </p>
                    <p className="inline-flex items-center gap-1 text-xs text-muted">
                      <Clock className="h-3 w-3" />
                      ETA {order.etaMinutes} min
                    </p>
                  </div>
                </div>

                {/* Lifecycle stepper */}
                {!isCancelled && (
                  <div className="my-5 grid grid-cols-5 gap-2">
                    {ORDER_STAGES.map((stage, idx) => {
                      const done = idx <= currentStageIdx;
                      return (
                        <div key={stage.key} className="text-center">
                          <div
                            className={`mx-auto mb-1.5 flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold ${
                              done
                                ? 'border-spice-600 bg-spice-600 text-white'
                                : 'border-parchment bg-cream text-muted'
                            }`}
                          >
                            {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                          </div>
                          <span
                            className={`block text-[11px] font-medium ${
                              done ? 'text-espresso' : 'text-muted'
                            }`}
                          >
                            {stage.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <ul className="space-y-1.5 text-sm text-walnut">
                  {order.items.map((item) => (
                    <li key={item.dishId} className="flex justify-between">
                      <span>
                        <strong className="text-espresso">{item.quantity}×</strong> {item.name}
                      </span>
                      <span className="font-mono text-xs">{formatINR(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>

                {order.canCancel && (
                  <div className="mt-4 flex justify-end border-t border-parchment pt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={cancellingId === order.orderNumber}
                      onClick={() => handleCancel(order.orderNumber)}
                    >
                      <XCircle className="h-4 w-4 text-crimson-600" />
                      Cancel Order
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
