import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Star, Clock, MapPin, Store, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { Badge } from '../components/ui/Badge';
import { EmptyState, Skeleton } from '../components/ui/States';
import { formatEta, formatINR } from '../lib/format';

export function RestaurantsPage() {
  const [restaurants, setRestaurants] = useState([]);
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    q: '',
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
        if (filters.city) params.city = filters.city;
        if (filters.cuisine.trim()) params.cuisine = filters.cuisine.trim();
        if (filters.veg) params.veg = 'true';
        if (filters.jain) params.jain = 'true';
        if (filters.openOnly) params.openOnly = 'true';
        if (filters.maxPrice) params.maxPrice = filters.maxPrice;

        const { data } = await api.get('/restaurants', { params });
        setRestaurants(data.restaurants || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [filters]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-spice-700">
            Discovery
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-espresso sm:text-4xl">
            Explore Restaurants
          </h1>
          <p className="mt-1 text-sm text-muted">
            Every restaurant ETA and safety badge reflects live backend data.
          </p>
        </div>
        <Link to="/genie" className="btn-secondary">
          <Sparkles className="h-4 w-4 text-spice-600" />
          Ask Genie instead
        </Link>
      </div>

      {/* Filters */}
      <div className="surface-card mt-6 p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Search dishes, restaurants, areas…"
              className="input-field pl-10"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={filters.city}
              onChange={(e) => setFilters({ ...filters, city: e.target.value })}
              className="input-field"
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
              className="input-field"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="number"
              min={50}
              value={filters.maxPrice}
              onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
              placeholder="Max dish ₹"
              className="input-field"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={filters.sort}
              onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
              className="input-field"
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
                    ? 'border-spice-500 bg-spice-50 text-spice-700'
                    : 'border-parchment bg-ivory text-walnut hover:bg-cream'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-crimson-100 bg-crimson-50 px-4 py-3 text-sm text-crimson-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Skeleton key={n} className="h-64" />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={Store}
          title="No restaurants found"
          description="No matching records were returned from MongoDB. Once the official dataset is imported into backend/data/, restaurants will appear here automatically."
        />
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => (
            <Link
              key={r.externalId}
              to={`/restaurants/${encodeURIComponent(r.externalId)}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-parchment bg-card shadow-soft transition hover:-translate-y-0.5 hover:border-spice-300 hover:shadow-card"
            >
              <div className="relative h-40 w-full overflow-hidden bg-cream">
                {r.imageUrl ? (
                  <img
                    src={r.imageUrl}
                    alt={r.name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted">
                    <Store className="h-8 w-8" />
                  </div>
                )}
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
                  <h2 className="font-display text-lg font-semibold text-espresso">
                    {r.name}
                  </h2>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-leaf-50 px-2 py-0.5 text-xs font-bold text-leaf-700">
                    <Star className="h-3 w-3 fill-leaf-600 text-leaf-600" />
                    {r.rating.toFixed(1)}
                  </span>
                </div>

                <p className="mt-1 line-clamp-1 text-xs text-muted">
                  {r.cuisines?.join(' · ') || 'Multi-cuisine'}
                </p>

                <div className="mt-auto flex items-center justify-between border-t border-parchment/70 pt-3 text-xs text-walnut mt-4">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-muted" />
                    {r.area || r.city}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Clock className="h-3.5 w-3.5 text-spice-600" />
                    {formatEta(r.etaMinutes)}
                  </span>
                  <span className="font-mono font-semibold text-espresso">
                    {formatINR(r.priceForTwo)} for 2
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
