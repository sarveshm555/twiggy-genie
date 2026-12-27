import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  Sparkles,
  Star,
  Clock,
  MapPin,
  ArrowRight,
  ReceiptText,
  Flame,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { CUISINE_CATEGORIES, getRestaurantImage } from '../lib/foodMedia';
import { formatEta, formatINR, formatRelativeTime } from '../lib/format';
import { AppShell } from '../components/layout/AppShell';
import { DishCard } from '../components/genie/DishCard';
import { TiltCard } from '../components/ui/TiltCard';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/States';

export function DashboardPage() {
  const { user, isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('');
  const [restaurants, setRestaurants] = useState([]);
  const [popularDishes, setPopularDishes] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addingDishId, setAddingDishId] = useState(null);
  const [cityFallbackNotice, setCityFallbackNotice] = useState('');

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setCityFallbackNotice('');
      try {
        const params = { openOnly: 'true', sort: 'rating', limit: 6 };
        if (user?.profile?.city) params.city = user.profile.city;
        if (selectedCuisine) params.cuisine = selectedCuisine;
        if (query.trim()) params.q = query.trim();

        const { data } = await api.get('/restaurants', { params });
        let list = data.restaurants || [];

        if (list.length === 0 && user?.profile?.city && !selectedCuisine && !query.trim()) {
          const { data: citiesData } = await api.get('/restaurants/cities').catch(() => ({ data: { cities: [] } }));
          const catalogCities = citiesData?.cities?.length ? citiesData.cities : ['Bengaluru'];
          const fallbackCity = catalogCities[0];
          const fallbackRes = await api.get('/restaurants', {
            params: { city: fallbackCity, openOnly: 'true', sort: 'rating', limit: 6 },
          });
          const fallbackList = fallbackRes.data?.restaurants || [];
          if (fallbackList.length > 0) {
            list = fallbackList;
            setCityFallbackNotice(
              `No catalog kitchens in ${user.profile.city} — showing ${fallbackCity} kitchens`
            );
          }
        }

        setRestaurants(list);

        if (list.length > 0) {
          const menuRes = await api.get(`/restaurants/${encodeURIComponent(list[0].externalId)}/menu`, {
            params: { safeOnly: isAuthenticated ? 'true' : 'false' },
          });
          const dishes = (menuRes.data?.dishes || []).slice(0, 6);
          setPopularDishes(dishes);
        } else {
          setPopularDishes([]);
        }
      } catch {
        setRestaurants([]);
        setPopularDishes([]);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [user?.profile?.city, selectedCuisine, query, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setRecentOrders([]);
      return;
    }
    api
      .get('/orders')
      .then(({ data }) => setRecentOrders((data.orders || []).slice(0, 2)))
      .catch(() => {});
  }, [isAuthenticated]);

  const handleAddDish = async (dish) => {
    if (!isAuthenticated) {
      navigate('/auth');
      return;
    }
    setAddingDishId(dish.externalId);
    try {
      await addItem({ dishId: dish.externalId, quantity: 1 });
      pushToast({
        title: `Added ${dish.name}`,
        description: `${formatINR(dish.price)} · Cart updated`,
        tone: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Blocked by safety rules', description: err.message, tone: 'error' });
    } finally {
      setAddingDishId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-7">
        {/* Top Greeting & Search Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-flame-400">
              {user?.profile?.city || 'Bengaluru'} · Live Kitchens
            </span>
            <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              {isAuthenticated
                ? `Welcome back, ${user.name.split(' ')[0]}`
                : 'Discover AI-Verified Food'}
            </h1>
            {cityFallbackNotice && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-400">
                <MapPin className="h-3 w-3" />
                {cityFallbackNotice}
              </p>
            )}
          </div>

          <Link to="/genie" className="btn-primary w-fit text-xs sm:text-sm">
            <Sparkles className="h-4 w-4" />
            Ask Genie AI
          </Link>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-flame-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search biryani, spicy dosa, chaat, or restaurant…"
              className="input-dark py-3 pl-11"
            />
          </div>
          {query.trim() && (
            <button
              type="button"
              onClick={() => navigate(`/genie?prompt=${encodeURIComponent(query.trim())}`)}
              className="btn-secondary shrink-0"
            >
              <Sparkles className="h-4 w-4 text-amber-400" />
              Ask Genie this
            </button>
          )}
        </div>

        {/* Animated Cuisine Category Ribbon */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Categories</h2>
            {selectedCuisine && (
              <button
                type="button"
                onClick={() => setSelectedCuisine('')}
                className="text-xs font-medium text-flame-400 hover:underline"
              >
                Reset
              </button>
            )}
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {CUISINE_CATEGORIES.map((cat) => {
              const active = selectedCuisine === cat.id;
              return (
                <motion.button
                  key={cat.label}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => setSelectedCuisine(cat.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-2xl border p-2 pr-4 transition ${
                    active
                      ? 'border-flame-500/60 bg-flame-500/15 shadow-glow'
                      : 'border-white/[0.08] bg-surface/80 hover:border-white/20'
                  }`}
                >
                  <img
                    src={cat.image}
                    alt={cat.label}
                    loading="lazy"
                    className="h-9 w-9 rounded-xl object-cover ring-1 ring-white/15"
                  />
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-white' : 'text-muted'
                    }`}
                  >
                    {cat.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Personalized / Safe Dishes Shelf */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-flame-400" />
              <h2 className="font-display text-lg font-semibold text-white">
                {isAuthenticated ? 'Safe Picks For Your Profile' : 'Popular Dishes'}
              </h2>
            </div>
            {restaurants[0] && (
              <Link
                to={`/restaurants/${encodeURIComponent(restaurants[0].externalId)}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:underline"
              >
                Full menu at {restaurants[0].name}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-64" />
              ))}
            </div>
          ) : popularDishes.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {popularDishes.map((dish) => (
                <DishCard
                  key={dish.externalId}
                  dish={dish}
                  onAdd={handleAddDish}
                  adding={addingDishId === dish.externalId}
                />
              ))}
            </div>
          ) : (
            <div className="glass-panel p-6 text-center text-sm text-muted">
              No dishes matched this filter. Try another cuisine or ask Genie AI.
            </div>
          )}
        </section>

        {/* Restaurant Discovery Grid */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Open Restaurants
            </h2>
            <Link
              to="/restaurants"
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:underline"
            >
              Browse all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2].map((n) => (
                <Skeleton key={n} className="h-44" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {restaurants.slice(0, 4).map((r) => (
                <TiltCard key={r.externalId} maxTilt={4}>
                  <Link
                    to={`/restaurants/${encodeURIComponent(r.externalId)}`}
                    className="glass-panel group flex overflow-hidden p-3 transition hover:border-flame-500/40"
                  >
                    <img
                      src={getRestaurantImage(r)}
                      alt={r.name}
                      loading="lazy"
                      className="h-24 w-24 shrink-0 rounded-xl object-cover ring-1 ring-white/10 transition group-hover:scale-105"
                    />
                    <div className="ml-3.5 flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate font-display text-base font-semibold text-white">
                            {r.name}
                          </h3>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-mint-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-mint-400">
                            <Star className="h-3 w-3 fill-mint-400" />
                            {Number(r.rating).toFixed(1)}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {r.cuisines?.join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-flame-400" />
                          {r.city}
                        </span>
                        <span className="inline-flex items-center gap-1 text-white">
                          <Clock className="h-3 w-3 text-amber-400" />
                          {formatEta(r.etaMinutes)}
                        </span>
                        <Badge tone={r.isOpen ? 'safe' : 'danger'}>
                          {r.isOpen ? 'Open' : 'Closed'}
                        </Badge>
                      </div>
                    </div>
                  </Link>
                </TiltCard>
              ))}
            </div>
          )}
        </section>

        {/* Recent Real Orders */}
        {recentOrders.length > 0 && (
          <section>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-amber-400" />
                <h2 className="font-display text-lg font-semibold text-white">
                  Recent Orders
                </h2>
              </div>
              <Link to="/orders" className="text-xs font-semibold text-amber-400 hover:underline">
                Track all
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {recentOrders.map((o) => (
                <Link
                  key={o.orderNumber}
                  to="/orders"
                  className="glass-panel flex items-center justify-between p-4 transition hover:border-white/25"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted">{o.orderNumber}</span>
                      <Badge tone={o.status === 'CANCELLED' ? 'danger' : 'flame'}>
                        {o.status}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate font-display text-sm font-semibold text-white">
                      {o.restaurant?.name}
                    </p>
                    <p className="text-[11px] text-muted">{formatRelativeTime(o.createdAt)}</p>
                  </div>
                  <span className="font-mono text-sm font-bold text-amber-400">
                    {formatINR(o.pricing?.total)}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
