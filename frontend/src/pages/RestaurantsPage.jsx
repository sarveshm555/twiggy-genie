import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Star, Clock, MapPin, Store, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { CUISINE_CATEGORIES, getRestaurantImage } from '../lib/foodMedia';
import { formatEta, formatINR } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/layout/AppShell';
import { TiltCard } from '../components/ui/TiltCard';
import { Badge } from '../components/ui/Badge';
import { EmptyState, Skeleton } from '../components/ui/States';

export function RestaurantsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [restaurants, setRestaurants] = useState([]);
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    q: searchParams.get('q') || '',
    city: '',
    cuisine: '',
    veg: false,
    jain: false,
    openOnly: false,
    maxPrice: '',
    sort: 'rating',
  });

  useEffect(() => {
    api
      .get('/restaurants/cities')
      .then(({ data }) => setCities(data.cities || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = {
          sort: filters.sort,
          limit: 30,
        };
        if (filters.q.trim()) params.q = filters.q.trim();
        if (filters.cuisine.trim()) params.cuisine = filters.cuisine.trim();
        if (filters.veg) params.veg = 'true';
        if (filters.jain) params.jain = 'true';
        if (filters.openOnly) params.openOnly = 'true';
        if (filters.maxPrice) params.maxPrice = filters.maxPrice;

        if (filters.city) {
          params.city = filters.city;
          const { data } = await api.get('/restaurants', { params });
          setRestaurants(data.restaurants || []);
        } else {
          const userCity = user?.profile?.city?.trim().toLowerCase() || '';
          const userCityInCatalog = cities.some((c) => c.toLowerCase() === userCity);
          if (cities.length > 0 && (!userCity || !userCityInCatalog)) {
            const responses = await Promise.all(
              cities.map((c) =>
                api.get('/restaurants', { params: { ...params, city: c, limit: 6 } })
              )
            );
            const merged = responses.flatMap((r) => r.data?.restaurants || []);
            merged.sort((a, b) => {
              if (filters.sort === 'eta') return (a.etaMinutes ?? 99) - (b.etaMinutes ?? 99);
              if (filters.sort === 'price_asc') return (a.priceForTwo ?? 0) - (b.priceForTwo ?? 0);
              if (filters.sort === 'price_desc') return (b.priceForTwo ?? 0) - (a.priceForTwo ?? 0);
              return (b.rating ?? 0) - (a.rating ?? 0);
            });
            setRestaurants(merged.slice(0, 30));
          } else {
            const { data } = await api.get('/restaurants', { params });
            setRestaurants(data.restaurants || []);
          }
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [filters, cities, user?.profile?.city]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-flame-400">
              Discovery
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
              Explore Restaurants
            </h1>
            <p className="mt-1 text-sm text-muted">
              120 official kitchens across 6 Indian cities with live ETAs and safety flags.
            </p>
          </div>
          <Link to="/genie" className="btn-secondary">
            <Sparkles className="h-4 w-4 text-flame-400" />
            Ask Genie instead
          </Link>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {CUISINE_CATEGORIES.map((cat) => {
            const active = filters.cuisine === cat.id;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => setFilters({ ...filters, cuisine: cat.id })}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-flame-500/60 bg-flame-500/15 text-white shadow-glow'
                    : 'border-white/10 bg-surface text-muted hover:text-white'
                }`}
              >
                <img
                  src={cat.image}
                  alt={cat.label}
                  loading="lazy"
                  className="h-5 w-5 rounded-full object-cover"
                />
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Search & Filters */}
        <div className="glass-panel p-4">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-flame-400" />
              <input
                type="text"
                value={filters.q}
                onChange={(e) => setFilters({ ...filters, q: e.target.value })}
                placeholder="Search dishes, restaurants…"
                className="input-dark pl-10"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={filters.city}
                onChange={(e) => setFilters({ ...filters, city: e.target.value })}
                className="input-dark"
              >
                <option value="">All cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <input
                type="text"
                value={filters.cuisine}
                onChange={(e) => setFilters({ ...filters, cuisine: e.target.value })}
                placeholder="Cuisine…"
                className="input-dark"
              />
            </div>

            <div className="md:col-span-2">
              <input
                type="number"
                min={50}
                value={filters.maxPrice}
                onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
                placeholder="Max dish ₹"
                className="input-dark"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={filters.sort}
                onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                className="input-dark"
              >
                <option value="rating">Top rated</option>
                <option value="eta">Fastest ETA</option>
                <option value="price_asc">Price: Low–High</option>
                <option value="price_desc">Price: High–Low</option>
              </select>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { key: 'veg', label: 'Pure Veg' },
              { key: 'jain', label: 'Jain Options' },
              { key: 'openOnly', label: 'Open Now' },
            ].map(({ key, label }) => {
              const active = filters[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilters({ ...filters, [key]: !active })}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-flame-500/60 bg-flame-500/15 text-flame-400'
                      : 'border-white/10 bg-elevated/60 text-muted hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-danger-500/35 bg-danger-500/15 px-4 py-3 text-sm text-danger-400">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Skeleton key={n} className="h-64" />
            ))}
          </div>
        ) : restaurants.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No restaurants found"
            description="Official catalog covers Bengaluru, Chennai, Delhi, Hyderabad, Mumbai, and Pune. Try clearing a filter or switching city."
            action={
              <button
                type="button"
                onClick={() =>
                  setFilters({
                    q: '',
                    city: '',
                    cuisine: '',
                    veg: false,
                    jain: false,
                    openOnly: false,
                    maxPrice: '',
                    sort: 'rating',
                  })
                }
                className="btn-secondary"
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((r) => (
              <TiltCard key={r.externalId} maxTilt={5}>
                <Link
                  to={`/restaurants/${encodeURIComponent(r.externalId)}`}
                  className="glass-panel group flex h-full flex-col overflow-hidden transition hover:border-flame-500/45"
                >
                  <div className="relative h-40 w-full overflow-hidden bg-elevated">
                    <img
                      src={getRestaurantImage(r)}
                      alt={r.name}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent" />
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      <Badge tone={r.isOpen ? 'safe' : 'danger'}>
                        {r.isOpen ? 'Open' : 'Closed'}
                      </Badge>
                      {r.isPureVeg && <Badge tone="safe">Pure Veg</Badge>}
                      {r.hasJainOptions && <Badge tone="warning">Jain</Badge>}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display text-lg font-semibold text-white">
                        {r.name}
                      </h2>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-mint-500/15 px-2 py-0.5 font-mono text-xs font-bold text-mint-400">
                        <Star className="h-3 w-3 fill-mint-400 text-mint-400" />
                        {Number(r.rating).toFixed(1)}
                      </span>
                    </div>

                    <p className="mt-1 line-clamp-1 text-xs text-muted">
                      {r.cuisines?.join(' · ') || 'Multi-cuisine'}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-flame-400" />
                        {r.area || r.city}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-white">
                        <Clock className="h-3.5 w-3.5 text-amber-400" />
                        {formatEta(r.etaMinutes)}
                      </span>
                      <span className="font-mono font-semibold text-amber-400">
                        {formatINR(r.priceForTwo)} for 2
                      </span>
                    </div>
                  </div>
                </Link>
              </TiltCard>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
