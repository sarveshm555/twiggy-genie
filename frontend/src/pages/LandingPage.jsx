import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Cpu,
  Clock,
  CheckCircle2,
  Lock,
  Terminal,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { ExecutionTimeline } from '../components/genie/ExecutionTimeline';
import { Badge } from '../components/ui/Badge';

const DEMO_TRACES = [
  {
    id: 'demo-1',
    step: 1,
    toolName: 'search_restaurants',
    label: 'Search restaurants',
    status: 'COMPLETED',
    durationMs: 42,
    args: { city: 'Coimbatore', dietaryFilter: 'veg', maxEtaMinutes: 30, openOnly: true },
    resultSummary: 'Filtered open restaurants matching veg & ≤30 min ETA.',
  },
  {
    id: 'demo-2',
    step: 2,
    toolName: 'get_menu',
    label: 'Retrieve menu & check safety',
    status: 'COMPLETED',
    durationMs: 38,
    args: { restaurantId: 'R014', spiceLevelMin: 2, maxPrice: 300, safeOnly: true },
    resultSummary: 'Validated peanut allergy rules; flagged unverified dishes unsafe.',
  },
  {
    id: 'demo-3',
    step: 3,
    toolName: 'add_to_cart',
    label: 'Add item to cart',
    status: 'COMPLETED',
    durationMs: 29,
    args: { dishId: 'D0218', quantity: 1 },
    resultSummary: 'Safety passed (Veg · Peanut-free verified). Added to cart.',
  },
  {
    id: 'demo-4',
    step: 4,
    toolName: 'preview_order',
    label: 'Preview order & generate confirmation',
    status: 'WAITING',
    durationMs: 21,
    args: {},
    resultSummary: 'Issued single-use confirmation ID. Waiting for explicit user approval.',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Tell Genie what you crave',
    desc: 'Speak naturally with budgets, spice preferences, ETA limits, and multi-turn edits like "make it two" or "swap the paneer".',
    icon: Sparkles,
  },
  {
    num: '02',
    title: 'Deterministic safety checks',
    desc: 'Every candidate dish is checked in backend code against Veg, Jain, Eggetarian, and allergen profiles — failing closed on missing metadata.',
    icon: ShieldCheck,
  },
  {
    num: '03',
    title: 'Preview before committing',
    desc: 'Genie computes exact server-side totals, GST, delivery fee, and ETA, issuing a time-limited confirmation ID bound to your cart hash.',
    icon: Lock,
  },
  {
    num: '04',
    title: 'Track every stage live',
    desc: 'Follow your order through Placed → Accepted → Preparing → Out for Delivery → Delivered, with cancellation allowed before prep begins.',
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
  const [selectedPrompt, setSelectedPrompt] = useState(
    'Find something spicy under ₹300, arriving within 30 minutes. I am vegetarian and allergic to peanuts.'
  );

  return (
    <div className="overflow-x-hidden">
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pb-24 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6"
          >
            <Badge tone="spice" className="mb-5 px-3 py-1">
              <Cpu className="h-3.5 w-3.5" />
              India AI Open 2026 · Remote MCP Commerce
            </Badge>

            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-espresso sm:text-5xl lg:text-[54px]">
              Order food in plain English.{' '}
              <span className="italic text-spice-600">Trust every step.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-walnut sm:text-lg">
              Twiggy Genie pairs a conversational AI ordering agent with a backend-enforced
              dietary safety engine and a Streamable HTTP MCP server—ready for the web app,
              Claude Desktop, Cursor, and MCP Inspector.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/genie" className="btn-primary px-6 py-3 text-base">
                <Sparkles className="h-4 w-4" />
                Launch Genie Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/restaurants" className="btn-secondary px-5 py-3 text-base">
                <UtensilsCrossed className="h-4 w-4" />
                Browse Restaurants
              </Link>
            </div>

            <div className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-parchment pt-6">
              <div>
                <p className="font-mono text-xl font-bold text-espresso">8 Tools</p>
                <p className="mt-0.5 text-xs text-muted">Typed MCP contract</p>
              </div>
              <div>
                <p className="font-mono text-xl font-bold text-espresso">Fail-Closed</p>
                <p className="mt-0.5 text-xs text-muted">Allergen verification</p>
              </div>
              <div>
                <p className="font-mono text-xl font-bold text-espresso">2-Step</p>
                <p className="mt-0.5 text-xs text-muted">Cart-hash confirmation</p>
              </div>
            </div>
          </motion.div>

          {/* Interactive Hero Preview */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="rounded-3xl border border-parchment bg-cream/70 p-4 shadow-elevated sm:p-6">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-walnut">
                  Interactive Preview · Illustrative Trace
                </span>
                <span className="rounded-full bg-leaf-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-leaf-700">
                  /mcp Streamable HTTP
                </span>
              </div>

              <div className="mb-3 rounded-2xl border border-parchment bg-card p-3.5 shadow-soft">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  User Request
                </p>
                <p className="mt-1 text-sm font-medium text-espresso">“{selectedPrompt}”</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    'Find something spicy under ₹300, arriving within 30 minutes. I am vegetarian and allergic to peanuts.',
                    'Show Jain-friendly dinners under ₹400.',
                    'Place the order after checking my cart total.',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setSelectedPrompt(prompt)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                        selectedPrompt === prompt
                          ? 'border-spice-300 bg-spice-50 text-spice-700'
                          : 'border-parchment bg-ivory text-walnut hover:bg-cream'
                      }`}
                    >
                      {prompt.slice(0, 28)}…
                    </button>
                  ))}
                </div>
              </div>

              <ExecutionTimeline traces={DEMO_TRACES} compact />
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-parchment bg-cream/40 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-spice-700">
              How It Works
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-espresso sm:text-4xl">
              Built for correctness, not guesswork.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              LLMs parse natural language and choose tools. Deterministic backend code enforces
              safety rules, pricing math, cart integrity, and order state transitions.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map(({ num, title, desc, icon: Icon }) => (
              <div key={num} className="surface-card flex flex-col p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-spice-50 text-spice-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted">{num}</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-espresso">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MCP Compatibility */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-spice-700">
              Open Protocol
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-espresso sm:text-4xl">
              One MCP server. Every AI client.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-walnut sm:text-base">
              Connect Claude Desktop, Cursor, MCP Inspector, or automated evaluators directly to{' '}
              <code className="rounded bg-cream px-1.5 py-0.5 font-mono text-xs text-spice-700">
                /mcp
              </code>{' '}
              using a Bearer JWT issued by{' '}
              <code className="rounded bg-cream px-1.5 py-0.5 font-mono text-xs text-spice-700">
                POST /api/eval/token
              </code>
              . Zero duplicated logic between web chat and remote MCP tools.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {MCP_TOOLS.map((tool) => (
                <div
                  key={tool}
                  className="flex items-center gap-2 rounded-xl border border-parchment bg-card px-3 py-2 font-mono text-xs text-espresso"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-leaf-600" />
                  <span className="truncate">{tool}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-espresso/15 bg-espresso p-5 text-ivory shadow-elevated">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                <Terminal className="h-4 w-4 text-spice-300" />
                <span className="font-mono text-xs text-ivory/80">
                  mcp-client-config.json
                </span>
              </div>
              <pre className="mt-4 overflow-x-auto font-mono text-xs leading-relaxed text-ivory/90">{`{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://<your-backend>/mcp",
      "transport": "streamable-http",
      "headers": {
        "Authorization": "Bearer <token-from-eval-endpoint>"
      }
    }
  }
}`}</pre>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                {['Claude Desktop', 'Cursor', 'MCP Inspector'].map((client) => (
                  <span
                    key={client}
                    className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-ivory/90"
                  >
                    {client}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Strip & CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-spice-200 bg-spice-600 px-6 py-12 text-white shadow-elevated sm:px-12">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
                <Zap className="h-3.5 w-3.5" />
                Safe by architecture, transparent by default
              </div>
              <h2 className="mt-4 font-display text-3xl font-bold sm:text-4xl">
                Ready to experience Genie ordering?
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-white/85 sm:text-base">
                Create your dietary profile, explore verified menus, inspect live MCP tool traces,
                and place confirmed orders with zero silent surprises.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-bold text-spice-700 shadow-soft transition hover:bg-ivory"
              >
                Create Profile
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/genie"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Open Genie
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
