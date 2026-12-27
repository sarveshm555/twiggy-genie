import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Star, Clock, MapPin, AlertTriangle, ShoppingBag } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { getRestaurantImage } from '../lib/foodMedia';
import { AppShell } from '../components/layout/AppShell';
import { DishCard } from '../components/genie/DishCard';
import { Badge } from '../components/ui/Badge';
import { Skeleton, EmptyState } from '../components/ui/States';
import { formatEta, formatINR } from '../lib/format';

export function RestaurantDetailPage() {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();
  const { cart, addItem } = useCart();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [addingDishId, setAddingDishId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    setLoading(true);
    api
      .get(`/restaurants/${encodeURIComponent(id)}/menu`)
      .then((res) => setData(res.data))
      .catch((err) => setFeedback({ type: 'error', message: err.message }))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAdd = async (dish) => {
    if (!isAuthenticated) {
      navigate('/auth');
      return;
    }
    setAddingDishId(dish.externalId);
    setFeedback({ type: '', message: '' });
    try {
      await addItem({ dishId: dish.externalId, quantity: 1 });
      setFeedback({ type: 'success', message: `Added ${dish.name} to cart.` });
      pushToast({
        title: `Added ${dish.name}`,
        description: `${formatINR(dish.price)} · Cart updated`,
        tone: 'success',
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
      pushToast({ title: 'Cannot add dish', description: err.message, tone: 'error' });
    } finally {
      setAddingDishId(null);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-56" />
            <Skeleton className="h-56" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (!data?.restaurant) {
    return (
      <AppShell>
        <EmptyState
          title="Restaurant not found"
          description={feedback.message || 'This restaurant ID does not exist.'}
          action={
            <Link to="/restaurants" className="btn-primary">
              Back to Restaurants
            </Link>
          }
        />
      </AppShell>
    );
  }

  const { restaurant, categories, dishes } = data;
  const visibleDishes =
    selectedCategory === 'All'
      ? dishes
      : dishes.filter((d) => d.category === selectedCategory);

  return (
    <AppShell>
      <div className="space-y-5">
        <Link
          to="/restaurants"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-flame-400"
        >
          <ArrowLeft className="h-4 w-4" />
          All restaurants
        </Link>

        <div className="glass-elevated overflow-hidden">
          <div className="grid gap-6 p-6 md:grid-cols-12">
            <div className="md:col-span-8">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={restaurant.isOpen ? 'safe' : 'danger'}>
                  {restaurant.isOpen ? 'Open Now' : 'Currently Closed'}
                </Badge>
                {restaurant.isPureVeg && <Badge tone="safe">Pure Veg</Badge>}
                {restaurant.hasJainOptions && <Badge tone="warning">Jain Friendly</Badge>}
                <span className="font-mono text-xs text-subtle">ID: {restaurant.externalId}</span>
              </div>

              <h1 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">
                {restaurant.name}
              </h1>
              <p className="mt-1 text-sm text-amber-400">
                {restaurant.cuisines?.join(' · ')}
              </p>
              {restaurant.description && (
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {restaurant.description}
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-4 text-xs font-medium text-white">
                <span className="inline-flex items-center gap-1">
                  <Star className="h-4 w-4 fill-mint-400 text-mint-400" />
                  {Number(restaurant.rating).toFixed(1)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-4 w-4 text-flame-400" />
                  {formatEta(restaurant.etaMinutes)} · {restaurant.distanceKm} km
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-amber-400" />
                  {restaurant.area ? `${restaurant.area}, ` : ''}
                  {restaurant.city}
                </span>
                <span className="font-mono text-amber-400">
                  {formatINR(restaurant.priceForTwo)} for two
                </span>
              </div>
            </div>

            <div className="md:col-span-4">
              <img
                src={getRestaurantImage(restaurant)}
                alt={restaurant.name}
                className="h-44 w-full rounded-2xl object-cover ring-1 ring-white/15 md:h-full"
              />
            </div>
          </div>

          {!restaurant.isOpen && (
            <div className="flex items-center gap-2 border-t border-danger-500/30 bg-danger-500/15 px-6 py-3 text-sm text-danger-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              This restaurant is closed and cannot accept orders right now.
            </div>
          )}
        </div>

        {feedback.message && (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-danger-500/35 bg-danger-500/15 text-danger-400'
                : 'border-mint-500/35 bg-mint-500/15 text-mint-400'
            }`}
          >
            <span>{feedback.message}</span>
            {feedback.type === 'success' && cart.itemCount > 0 && (
              <Link to="/cart" className="inline-flex items-center gap-1 font-semibold underline">
                <ShoppingBag className="h-4 w-4" />
                View Cart ({cart.itemCount})
              </Link>
            )}
          </div>
        )}

        {/* Category tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {['All', ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat
                  ? 'border-flame-500/60 bg-gradient-to-r from-flame-500 to-amber-500 text-white shadow-glow'
                  : 'border-white/10 bg-surface text-muted hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {visibleDishes.map((dish) => (
            <DishCard
              key={dish.externalId}
              dish={dish}
              onAdd={handleAdd}
              adding={addingDishId === dish.externalId}
            />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
