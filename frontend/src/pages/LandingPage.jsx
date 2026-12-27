import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Cpu,
  Clock,
  CheckCircle2,
  Lock,
  Terminal,
  Search,
  Star,
  MapPin,
  LayoutDashboard,
  Play,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getRestaurantImage } from '../lib/foodMedia';
import { formatEta, formatINR } from '../lib/format';
import { ExecutionTimeline } from '../components/genie/ExecutionTimeline';
import { GenieOrb } from '../components/genie/GenieOrb';
import { TiltCard } from '../components/ui/TiltCard';
import { Badge } from '../components/ui/Badge';

const HeroScene3D = lazy(() => import('../components/three/HeroScene3D'));

const DEMO_TRACES = [
  {
    id: 'demo-1',
    step: 1,
    toolName: 'search_restaurants',
    label: 'Search restaurants',
    status: 'COMPLETED',
    durationMs: 42,
    args: { city: 'Bengaluru', maxEtaMinutes: 30, openOnly: true },
    resultSummary: 'Filtered live open kitchens with ≤30 min ETA.',
  },
  {
    id: 'demo-2',
    step: 2,
    toolName: 'get_menu',
    label: 'Retrieve menu & check safety',
    status: 'COMPLETED',
    durationMs: 38,
    args: { restaurantId: 'R001', spiceLevelMin: 3, maxPrice: 300, safeOnly: true },
    resultSummary: 'Verified veg profile & blocked peanut allergens fail-closed.',
  },
  {
    id: 'demo-3',
    step: 3,
    toolName: 'add_to_cart',
    label: 'Add item to cart',
    status: 'COMPLETED',
    durationMs: 29,
    args: { dishId: 'D0001', quantity: 1 },
    resultSummary: 'Safety passed. Added to user-isolated cart.',
  },
  {
    id: 'demo-4',
    step: 4,
    toolName: 'preview_order',
    label: 'Preview order & generate confirmation',
    status: 'WAITING',
    durationMs: 21,
    args: {},
    resultSummary: 'Issued single-use confirmation ID. Awaiting explicit user approval.',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Converse naturally',
    desc: 'Ask with budgets, spice heat, city, or multi-turn edits like "make it two" or "swap paneer for something milder".',
    icon: Sparkles,
  },
  {
    num: '02',
    title: 'Backend safety guardrails',
    desc: 'Every dish is deterministically validated against Veg, Jain, Eggetarian, and allergen rules—failing closed if unverified.',
    icon: ShieldCheck,
  },
  {
    num: '03',
    title: 'Cart-hash confirmation',
    desc: 'Server-computed subtotal, GST, delivery fee, and ETA lock behind a single-use confirmation ID and ₹2,000 high-value gate.',
    icon: Lock,
  },
  {
    num: '04',
    title: 'Live stage tracking',
    desc: 'Watch orders advance from Placed → Accepted → Preparing → Out for Delivery → Delivered with cancellation before prep.',
    icon: Clock,
  },
];

const MCP_TOOLS = [
  'search_restaurants',
  'get_menu',
  'add_to_cart',
  'view_cart',
  'preview_order',
  'place_order',
  'track_order',
  'cancel_order',
];

export function LandingPage() {
  const navigate = useNavigate();
  const { startDemo } = useAuth();
  const { pushToast } = useToast();
  const [startingDemo, setStartingDemo] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [featured, setFeatured] = useState([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [selectedPrompt, setSelectedPrompt] = useState(
    'Find something spicy under ₹300, arriving within 30 minutes. I am vegetarian and allergic to peanuts.'
  );

  const { scrollY } = useScroll();
  const heroFloatY = useTransform(scrollY, [0, 500], [0, 40]);

  useEffect(() => {
    api
      .get('/restaurants', { params: { openOnly: 'true', sort: 'rating', limit: 6 } })
      .then(({ data }) => setFeatured(data.restaurants || []))
      .catch(() => {})
      .finally(() => setLoadingFeatured(false));
  }, []);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/restaurants?q=${encodeURIComponent(q)}` : '/restaurants');
  };

  const handleTryDemo = async () => {
    if (startingDemo) return;
    setStartingDemo(true);
    try {
      const res = await startDemo();
      if (res.blockedByRegularUser) {
        pushToast({
          title: `Already signed in as ${res.user.name}`,
          description: 'Sign out first if you want to launch an isolated Demo Mode session.',
          tone: 'info',
        });
        return;
      }
      pushToast({
        title: 'DEMO MODE active',
        description:
          'Welcome to Twiggy Genie Demo! Explore AI-powered food ordering without creating an account.',
        tone: 'success',
      });
      navigate('/dashboard');
    } catch (err) {
      pushToast({
        title: 'Could not launch live demo',
        description: err.message,
        tone: 'error',
      });
    } finally {
      setStartingDemo(false);
    }
  };

  return (
    <div className="ambient-mesh overflow-x-hidden">
      {/* 3D Hero Section */}
      <section className="relative mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-8 lg:pb-24 lg:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="relative z-10 lg:col-span-6"
          >
            <div className="mb-6 inline-flex items-center gap-3 rounded-full border border-flame-500/30 bg-flame-500/10 px-3.5 py-1.5 backdrop-blur-md">
              <GenieOrb size="sm" active />
              <span className="font-mono text-xs font-semibold tracking-wider text-flame-400">
                TWIGGY GENIE · 3D MCP COMMERCE
              </span>
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-[60px]">
              Your cravings. Your AI.{' '}
              <span className="bg-gradient-to-r from-flame-400 via-flame-500 to-amber-400 bg-clip-text text-transparent">
                One conversation.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Discover 120 kitchens and 3,000 curated dishes through conversational AI backed by
              deterministic dietary safety, real-time MCP tool traces, and two-step order security.
            </p>

            {/* Interactive Hero Search */}
            <form onSubmit={handleHeroSearch} className="mt-7 max-w-xl">
              <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-surface/90 p-1.5 shadow-elevated backdrop-blur-xl focus-within:border-flame-500/60 focus-within:shadow-glow">
                <Search className="ml-3 h-4 w-4 shrink-0 text-flame-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search biryani, dosa, chaat, or city…"
                  className="w-full bg-transparent px-2 py-2 text-sm text-white placeholder:text-subtle focus:outline-none"
                />
                <button
                  type="submit"
                  className="btn-primary shrink-0 rounded-xl px-4 py-2 text-xs sm:text-sm"
                >
                  Search
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-muted">
                <span>Quick jump:</span>
                {['Biryani', 'Masala Dosa', 'Paneer', 'Jain'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => navigate(`/restaurants?q=${encodeURIComponent(tag)}`)}
                    className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-white/80 transition hover:border-flame-500/40 hover:text-flame-400"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </form>

            <div className="mt-8 space-y-2.5">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleTryDemo}
                  disabled={startingDemo}
                  className="btn-primary px-6 py-3 text-sm sm:text-base"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {startingDemo ? 'Starting Demo…' : 'Try Live Demo'}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <Link to="/genie" className="btn-secondary px-5 py-3 text-sm sm:text-base">
                  <Sparkles className="h-4 w-4 text-flame-400" />
                  Launch Genie AI
                </Link>
                <Link to="/dashboard" className="btn-secondary px-5 py-3 text-sm sm:text-base">
                  <LayoutDashboard className="h-4 w-4 text-amber-400" />
                  Food Dashboard
                </Link>
              </div>
              <p className="text-xs text-muted">
                Explore Twiggy Genie instantly. No registration required.
              </p>
            </div>

            <div className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6">
              <div>
                <p className="font-mono text-xl font-bold text-white">8 Tools</p>
                <p className="mt-0.5 text-xs text-muted">Remote Streamable MCP</p>
              </div>
              <div>
                <p className="font-mono text-xl font-bold text-mint-400">Fail-Closed</p>
                <p className="mt-0.5 text-xs text-muted">Allergen & diet shield</p>
              </div>
              <div>
                <p className="font-mono text-xl font-bold text-amber-400">2-Step Lock</p>
                <p className="mt-0.5 text-xs text-muted">Cart-hash confirmation</p>
              </div>
            </div>
          </motion.div>

          {/* Animated 3D Food Showcase + Three.js Rings */}
          <motion.div
            style={{ y: heroFloatY }}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="relative lg:col-span-6"
          >
            <div className="relative mx-auto aspect-square max-w-[540px]">
              {/* Soft Ambient Radial Glow */}
              <div className="pointer-events-none absolute inset-6 rounded-full bg-gradient-to-tr from-flame-500/30 via-amber-500/20 to-transparent blur-3xl" />

              {/* Three.js Rotating Rings & Particles */}
              <div className="pointer-events-none absolute inset-0 z-10">
                <Suspense fallback={null}>
                  <HeroScene3D />
                </Suspense>
              </div>

              {/* Hero Dish Centerpiece */}
              <TiltCard maxTilt={8} className="relative z-0 flex h-full w-full items-center justify-center p-8 sm:p-12">
                <div className="relative overflow-hidden rounded-full border border-white/15 bg-surface p-2 shadow-elevated ring-1 ring-flame-500/30">
                  <img
                    src="/images/hero-feast.jpg"
                    alt="Twiggy Genie 3D culinary centerpiece"
                    className="h-full w-full rounded-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/20" />
                </div>
              </TiltCard>

              {/* Floating Parallax Dish Medallion 1 */}
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                className="glass-elevated absolute left-1 top-8 z-20 flex items-center gap-2.5 p-2.5 pr-3.5 sm:left-2"
              >
                <img
                  src="/images/cuisine-south-indian.jpg"
                  alt="Masala Dosa"
                  className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/15"
                />
                <div>
                  <p className="text-xs font-semibold text-white">Mysore Dosa</p>
                  <p className="font-mono text-[10px] text-mint-400">Veg · Allergens Verified</p>
                </div>
              </motion.div>

              {/* Floating Parallax Medallion 2 */}
              <motion.div
                animate={{ y: [0, 8, 0] }}
                transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
                className="glass-elevated absolute bottom-10 right-1 z-20 flex items-center gap-2.5 p-2.5 pr-3.5 sm:right-2"
              >
                <img
                  src="/images/cuisine-north-indian.jpg"
                  alt="Paneer Curry"
                  className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/15"
                />
                <div>
                  <p className="text-xs font-semibold text-white">MCP Trace Active</p>
                  <p className="font-mono text-[10px] text-amber-400">preview_order · 21ms</p>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Real Featured Restaurants from Backend */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-flame-400">
              Live MongoDB Atlas Catalog
            </span>
            <h2 className="mt-1 font-display text-3xl font-bold text-white">
              Featured Open Kitchens
            </h2>
          </div>
          <Link
            to="/restaurants"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-400 transition hover:text-flame-400"
          >
            View all 120 restaurants
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loadingFeatured ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-64 animate-pulse rounded-2xl bg-surface" />
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.slice(0, 6).map((r) => (
              <TiltCard key={r.externalId} maxTilt={5}>
                <Link
                  to={`/restaurants/${encodeURIComponent(r.externalId)}`}
                  className="glass-panel group flex h-full flex-col overflow-hidden transition hover:border-flame-500/40"
                >
                  <div className="relative h-40 w-full overflow-hidden bg-elevated">
                    <img
                      src={getRestaurantImage(r)}
                      alt={r.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent" />
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      <Badge tone={r.isOpen ? 'safe' : 'danger'}>
                        {r.isOpen ? 'Open' : 'Closed'}
                      </Badge>
                      {r.hasJainOptions && <Badge tone="warning">Jain</Badge>}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-white">
                        {r.name}
                      </h3>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-mint-500/15 px-2 py-0.5 font-mono text-xs font-bold text-mint-400">
                        <Star className="h-3 w-3 fill-mint-400 text-mint-400" />
                        {Number(r.rating).toFixed(1)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {r.cuisines?.join(' · ') || 'Multi-cuisine'}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-flame-400" />
                        {r.city}
                      </span>
                      <span className="inline-flex items-center gap-1 text-white">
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
      </section>

      {/* Interactive Genie Execution Preview + How It Works */}
      <section className="border-y border-white/[0.08] bg-surface/40 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-flame-400">
                Transparency Engine
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
                Every MCP tool call, visible live.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                LLMs translate natural language into tool calls. Deterministic backend code enforces
                dietary policies, allergen fail-closed checks, pricing math, and confirmation locks.
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {WORKFLOW_STEPS.map(({ num, title, desc, icon: Icon }) => (
                  <div key={num} className="glass-panel p-4">
                    <div className="flex items-center justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-flame-500/15 text-flame-400">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="font-mono text-[11px] text-subtle">{num}</span>
                    </div>
                    <h3 className="mt-3 font-display text-base font-semibold text-white">
                      {title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="glass-elevated p-5 sm:p-6">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                    Interactive Trace Preview · Illustrative
                  </span>
                  <Badge tone="safe">/mcp Streamable HTTP</Badge>
                </div>

                <div className="mb-4 rounded-2xl border border-white/10 bg-canvas/80 p-4">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Sample User Request
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">“{selectedPrompt}”</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {[
                      'Find something spicy under ₹300, arriving within 30 minutes. I am vegetarian and allergic to peanuts.',
                      'Show Jain-friendly dinners under ₹400.',
                      'Preview and place my order safely.',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setSelectedPrompt(prompt)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                          selectedPrompt === prompt
                            ? 'border-flame-500/50 bg-flame-500/15 text-flame-400'
                            : 'border-white/10 bg-white/[0.04] text-muted hover:text-white'
                        }`}
                      >
                        {prompt.slice(0, 30)}…
                      </button>
                    ))}
                  </div>
                </div>

                <ExecutionTimeline traces={DEMO_TRACES} compact />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MCP Compatibility */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
              Open Protocol
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
              One MCP server. Every AI client.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Connect Claude Desktop, Cursor, or MCP Inspector directly to{' '}
              <code className="rounded bg-elevated px-1.5 py-0.5 font-mono text-xs text-flame-400">
                /mcp
              </code>{' '}
              using a Bearer JWT from{' '}
              <code className="rounded bg-elevated px-1.5 py-0.5 font-mono text-xs text-flame-400">
                POST /api/eval/token
              </code>
              . Zero duplicated business logic.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {MCP_TOOLS.map((tool) => (
                <div
                  key={tool}
                  className="glass-panel flex items-center gap-2 px-3 py-2 font-mono text-xs text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-mint-400" />
                  <span className="truncate">{tool}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="glass-elevated p-5">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                <Terminal className="h-4 w-4 text-flame-400" />
                <span className="font-mono text-xs text-muted">
                  mcp-client-config.json
                </span>
              </div>
              <pre className="mt-4 overflow-x-auto font-mono text-xs leading-relaxed text-amber-400/95">{`{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://twiggy-genie-backend-bhbn.onrender.com/mcp",
      "transport": "streamable-http",
      "headers": {
        "Authorization": "Bearer <YOUR_EVAL_TOKEN>"
      }
    }
  }
}`}</pre>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                {['Claude Desktop', 'Cursor', 'MCP Inspector'].map((client) => (
                  <span
                    key={client}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-canvas px-2.5 py-1 text-[11px] font-medium text-white"
                  >
                    <Cpu className="h-3 w-3 text-flame-400" />
                    {client}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
