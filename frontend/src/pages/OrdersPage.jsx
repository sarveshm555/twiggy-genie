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
import { useToast } from '../context/ToastContext';
import { AppShell } from '../components/layout/AppShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, Skeleton } from '../components/ui/States';
import { ORDER_STAGES, formatINR, formatRelativeTime } from '../lib/format';

export function OrdersPage() {
  const { isAuthenticated } = useAuth();
  const { pushToast } = useToast();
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
      pushToast({
        title: `Order ${orderNumber} cancelled`,
        tone: 'info',
      });
      await loadOrders();
    } catch (err) {
      setError(err.message);
      pushToast({ title: 'Cancellation blocked', description: err.message, tone: 'error' });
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
      <AppShell>
        <div className="mx-auto max-w-2xl py-16">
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
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-flame-400">
              Lifecycle Tracking
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold text-white">Your Orders</h1>
          </div>
          <Button variant="secondary" size="sm" onClick={loadOrders}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh status
          </Button>
        </div>

        {error && (
          <div className="rounded-xl border border-danger-500/35 bg-danger-500/15 px-4 py-3 text-sm text-danger-400">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="No orders yet"
            description="Once you preview and confirm an order, it will appear here with live 5-stage tracking."
            action={
              <Link to="/genie" className="btn-primary">
                Start an order with Genie
              </Link>
            }
          />
        ) : (
          <div className="space-y-5">
            {spendChartData.length > 0 && (
              <div className="glass-panel p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white">
                      Recent Order Spend
                    </h2>
                    <p className="text-xs text-muted">
                      Calculated from your real non-cancelled order history
                    </p>
                  </div>
                  <span className="font-mono text-base font-bold text-amber-400">
                    {formatINR(totalSpend)}
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={spendChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#A5A5A5' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#A5A5A5' }} width={50} />
                      <Tooltip
                        formatter={(val) => [formatINR(val), 'Total']}
                        contentStyle={{
                          backgroundColor: '#1B1B1B',
                          borderColor: 'rgba(255,255,255,0.12)',
                          borderRadius: '12px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="total"
                        fill="#FF6845"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={48}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {orders.map((order) => {
              const currentStageIdx = ORDER_STAGES.findIndex((s) => s.key === order.status);
              const isCancelled = order.status === 'CANCELLED';

              return (
                <div key={order.orderNumber} className="glass-panel p-5 transition hover:border-white/20">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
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
                              : 'flame'
                          }
                        >
                          {order.status.replace(/_/g, ' ')}
                        </Badge>
                        <span className="text-xs text-subtle">
                          {formatRelativeTime(order.createdAt)}
                        </span>
                      </div>
                      <h2 className="mt-1.5 font-display text-xl font-semibold text-white">
                        {order.restaurant?.name}
                      </h2>
                    </div>

                    <div className="text-right">
                      <p className="font-mono text-lg font-bold text-amber-400">
                        {formatINR(order.pricing?.total)}
                      </p>
                      <p className="inline-flex items-center gap-1 text-xs text-muted">
                        <Clock className="h-3 w-3 text-flame-400" />
                        ETA {order.etaMinutes} min
                      </p>
                    </div>
                  </div>

                  {!isCancelled && (
                    <div className="my-5 grid grid-cols-5 gap-2">
                      {ORDER_STAGES.map((stage, idx) => {
                        const done = idx <= currentStageIdx;
                        const active = idx === currentStageIdx;
                        return (
                          <div key={stage.key} className="text-center">
                            <div
                              className={`mx-auto mb-1.5 flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold transition ${
                                done
                                  ? 'border-flame-400 bg-gradient-to-br from-flame-500 to-amber-500 text-white shadow-glow'
                                  : 'border-white/15 bg-elevated text-subtle'
                              } ${active ? 'ring-2 ring-flame-500/40' : ''}`}
                            >
                              {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                            </div>
                            <span
                              className={`block text-[11px] font-medium ${
                                done ? 'text-white' : 'text-subtle'
                              }`}
                            >
                              {stage.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <ul className="space-y-1.5 text-sm text-muted">
                    {order.items.map((item) => (
                      <li key={item.dishId} className="flex justify-between">
                        <span>
                          <strong className="font-mono text-amber-400">{item.quantity}×</strong>{' '}
                          <span className="text-white">{item.name}</span>
                        </span>
                        <span className="font-mono text-xs text-white">
                          {formatINR(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.canCancel && (
                    <div className="mt-4 flex justify-end border-t border-white/10 pt-3">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={cancellingId === order.orderNumber}
                        onClick={() => handleCancel(order.orderNumber)}
                      >
                        <XCircle className="h-4 w-4 text-danger-400" />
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
    </AppShell>
  );
}
