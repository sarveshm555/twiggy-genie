import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowRight, Check, Play, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { GenieOrb } from '../components/genie/GenieOrb';
import { ALLERGEN_OPTIONS, formatAllergenLabel } from '../lib/format';

const DIET_CHOICES = [
  { id: 'veg', label: 'Vegetarian', desc: 'Blocks meat, fish, and egg dishes' },
  { id: 'jain', label: 'Jain', desc: 'Strict veg + verified Jain only' },
  { id: 'eggetarian', label: 'Eggetarian', desc: 'Veg & egg allowed; blocks meat/fish' },
  { id: 'non_veg', label: 'Non-Veg', desc: 'All dishes subject to allergen checks' },
];

export function AuthPage() {
  const { login, register, startDemo } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('register');
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [startingDemo, setStartingDemo] = useState(false);
  const [error, setError] = useState('');

  const handleTryDemo = async () => {
    setError('');
    setStartingDemo(true);
    try {
      const res = await startDemo();
      if (res.blockedByRegularUser) {
        pushToast({
          title: `Signed in as ${res.user.name}`,
          description: 'Sign out first if you want to start an isolated Demo Mode session.',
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
      setError(err.message || 'Unable to start live demo session.');
    } finally {
      setStartingDemo(false);
    }
  };

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    diet: 'veg',
    allergens: [],
    defaultBudget: 500,
    city: 'Bengaluru',
    address: '',
  });

  const toggleAllergen = (a) => {
    setForm((prev) => ({
      ...prev,
      allergens: prev.allergens.includes(a)
        ? prev.allergens.filter((x) => x !== a)
        : [...prev.allergens, a],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
        pushToast({ title: 'Welcome back to Twiggy Genie', tone: 'success' });
      } else {
        await register({
          ...form,
          defaultBudget: Number(form.defaultBudget) || 500,
        });
        pushToast({ title: 'Profile & guardrails initialized', tone: 'success' });
      }
      navigate('/genie');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ambient-mesh mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-5">
          <div className="inline-flex w-fit items-center gap-2.5 rounded-full border border-flame-500/30 bg-flame-500/10 px-3 py-1.5 text-xs font-semibold text-flame-400">
            <GenieOrb size="sm" active />
            Personalized Guardrails
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold text-white sm:text-4xl">
            Your dietary rules live in backend code, not memory.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Every recommendation, cart addition, order preview, and MCP tool call automatically
            enforces your selected diet, allergen list, budget target, and city.
          </p>

          <div className="mt-6 space-y-2.5 text-sm text-white/85">
            {[
              'Per-user isolated cart & order confirmation tokens',
              'Fail-closed allergen checks for unverified dishes',
              'Extra explicit confirmation required above ₹2,000',
            ].map((point) => (
              <div key={point} className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mint-400" />
                <span>{point}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="glass-elevated mb-5 border-flame-500/35 p-5 shadow-glow">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-flame-500/40 bg-flame-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-flame-400">
                  <Sparkles className="h-3 w-3" />
                  Instant Evaluator Access
                </div>
                <p className="mt-1.5 text-sm font-semibold text-white">
                  Explore Twiggy Genie instantly. No registration required.
                </p>
                <p className="text-xs text-muted">
                  Isolated session · Bengaluru · Vegetarian · Peanut-free · ₹500 budget
                </p>
              </div>
              <Button
                type="button"
                onClick={handleTryDemo}
                loading={startingDemo}
                className="shrink-0"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Try Live Demo
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="glass-elevated p-6 sm:p-8">
            <div className="mb-6 flex rounded-xl border border-white/10 bg-canvas p-1">
              {[
                { id: 'register', label: 'Create account' },
                { id: 'login', label: 'Sign in' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                    setStep(1);
                    setError('');
                  }}
                  className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                    mode === tab.id
                      ? 'bg-gradient-to-r from-flame-500 to-amber-500 text-white shadow-glow'
                      : 'text-muted hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-danger-500/35 bg-danger-500/15 px-4 py-3 text-sm text-danger-400">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'login' ? (
                <>
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="input-dark"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="input-dark"
                      placeholder="••••••••"
                    />
                  </div>
                  <Button type="submit" className="w-full" loading={submitting}>
                    Sign in to Genie
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </>
              ) : step === 1 ? (
                <>
                  <div className="mb-2 flex items-center justify-between text-xs text-muted">
                    <span className="font-semibold text-flame-400">Step 1 of 2 · Account</span>
                    <span>Next: Food safety profile</span>
                  </div>
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="input-dark"
                      placeholder="Aarav Nair"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="input-dark"
                      placeholder="aarav@example.com"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="input-dark"
                      placeholder="At least 6 characters"
                    />
                  </div>
                  <Button
                    type="button"
                    className="w-full"
                    disabled={!form.name.trim() || !form.email.trim() || form.password.length < 6}
                    onClick={() => setStep(2)}
                  >
                    Continue to Dietary Profile
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <>
                  <div className="mb-2 flex items-center justify-between text-xs text-muted">
                    <span className="font-semibold text-flame-400">
                      Step 2 of 2 · Dietary & Safety Profile
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="font-medium text-white hover:underline"
                    >
                      Back
                    </button>
                  </div>

                  <div>
                    <label className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Dietary Preference
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {DIET_CHOICES.map((d) => {
                        const active = form.diet === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setForm({ ...form, diet: d.id })}
                            className={`rounded-xl border p-3 text-left transition ${
                              active
                                ? 'border-flame-500/60 bg-flame-500/15 shadow-glow'
                                : 'border-white/10 bg-canvas/70 hover:border-white/25'
                            }`}
                          >
                            <span className="flex items-center justify-between text-sm font-semibold text-white">
                              {d.label}
                              {active && <Check className="h-4 w-4 text-flame-400" />}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-muted">
                              {d.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Allergens to Block (Fail-Closed)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ALLERGEN_OPTIONS.map((a) => {
                        const active = form.allergens.includes(a);
                        return (
                          <button
                            key={a}
                            type="button"
                            onClick={() => toggleAllergen(a)}
                            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                              active
                                ? 'border-danger-500/60 bg-danger-500/15 text-danger-400'
                                : 'border-white/10 bg-elevated text-muted hover:text-white'
                            }`}
                          >
                            {formatAllergenLabel(a)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                        City
                      </label>
                      <input
                        type="text"
                        required
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        className="input-dark"
                        placeholder="Bengaluru"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Default Budget (₹)
                      </label>
                      <input
                        type="number"
                        min={50}
                        max={20000}
                        value={form.defaultBudget}
                        onChange={(e) => setForm({ ...form, defaultBudget: e.target.value })}
                        className="input-dark"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Delivery Address
                    </label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      className="input-dark"
                      placeholder="Flat / Street / Landmark"
                    />
                  </div>

                  <Button type="submit" className="w-full" loading={submitting}>
                    Complete Setup & Launch Genie
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
