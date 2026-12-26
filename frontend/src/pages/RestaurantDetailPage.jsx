import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Star, Clock, MapPin, AlertTriangle, ShoppingBag } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { DishCard } from '../components/genie/DishCard';
import { Badge } from '../components/ui/Badge';
import { Skeleton, EmptyState } from '../components/ui/States';
import { formatEta, formatINR } from '../lib/format';

export function RestaurantDetailPage() {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();
  const { cart, addItem } = useCart();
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
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setAddingDishId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-10">
        <Skeleton className="h-48 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      </div>
    );
  }

  if (!data?.restaurant) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Restaurant not found"
          description={feedback.message || 'This restaurant ID does not exist.'}
          action={
            <Link to="/restaurants" className="btn-primary">
              Back to Restaurants
            </Link>
          }
        />
      </div>
    );
  }

  const { restaurant, categories, dishes } = data;
  const visibleDishes =
    selectedCategory === 'All'
      ? dishes
      : dishes.filter((d) => d.category === selectedCategory);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/restaurants"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-walnut hover:text-spice-700"
      >
        <ArrowLeft className="h-4 w-4" />
        All restaurants
      </Link>

      <div className="surface-card overflow-hidden">
        <div className="grid gap-6 p-6 md:grid-cols-12">
          <div className="md:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={restaurant.isOpen ? 'safe' : 'danger'}>
                {restaurant.isOpen ? 'Open Now' : 'Currently Closed'}
              </Badge>
              {restaurant.isPureVeg && <Badge tone="safe">Pure Veg</Badge>}
              {restaurant.hasJainOptions && <Badge tone="warning">Jain Friendly</Badge>}
              <span className="font-mono text-xs text-muted">ID: {restaurant.externalId}</span>
            </div>

            <h1 className="mt-3 font-display text-3xl font-bold text-espresso sm:text-4xl">
              {restaurant.name}
            </h1>
            <p className="mt-1 text-sm text-walnut">
              {restaurant.cuisines?.join(' · ')}
            </p>
            {restaurant.description && (
              <p className="mt-3 text-sm leading-relaxed text-muted">
                {restaurant.description}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-4 text-xs font-medium text-espresso">
              <span className="inline-flex items-center gap-1">
                <Star className="h-4 w-4 fill-leaf-600 text-leaf-600" />
                {restaurant.rating.toFixed(1)} ({restaurant.ratingCount} ratings)
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-4 w-4 text-spice-600" />
                {formatEta(restaurant.etaMinutes)} · {restaurant.distanceKm} km
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4 text-muted" />
                {restaurant.area ? `${restaurant.area}, ` : ''}
                {restaurant.city}
              </span>
              <span className="font-mono">{formatINR(restaurant.priceForTwo)} for two</span>
            </div>
          </div>

          {restaurant.imageUrl && (
            <div className="md:col-span-4">
              <img
                src={restaurant.imageUrl}
                alt={restaurant.name}
                className="h-44 w-full rounded-2xl object-cover ring-1 ring-parchment md:h-full"
              />
            </div>
          )}
        </div>

        {!restaurant.isOpen && (
          <div className="flex items-center gap-2 border-t border-crimson-100 bg-crimson-50 px-6 py-3 text-sm text-crimson-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            This restaurant is closed and cannot accept orders right now.
          </div>
        )}
      </div>

      {feedback.message && (
        <div
          className={`mt-4 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'error'
              ? 'border-crimson-100 bg-crimson-50 text-crimson-700'
              : 'border-leaf-100 bg-leaf-50 text-leaf-700'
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
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {['All', ...categories].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
              selectedCategory === cat
                ? 'border-spice-600 bg-spice-600 text-white'
                : 'border-parchment bg-card text-walnut hover:bg-cream'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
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
  );
}
