import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Save, Cpu, Check, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MCP_ENDPOINT_URL } from '../lib/api';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/States';
import { ALLERGEN_OPTIONS, formatAllergenLabel } from '../lib/format';

export function ProfilePage() {
  const { user, isAuthenticated, updateProfile } = useAuth();
  const { pushToast } = useToast();
  const [form, setForm] = useState({
    name: '',
    diet: 'veg',
    allergens: [],
    defaultBudget: 500,
    city: 'Bengaluru',
    address: '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        diet: user.profile?.diet || 'veg',
        allergens: user.profile?.allergens || [],
        defaultBudget: user.profile?.defaultBudget ?? 500,
        city: user.profile?.city || 'Bengaluru',
        address: user.profile?.address || '',
      });
    }
  }, [user]);

  if (!isAuthenticated) {
    return (
      <AppShell>
        <div className="mx-auto max-w-2xl py-16">
          <EmptyState
            icon={User}
            title="Sign in to manage your profile"
            description="Configure your dietary rules, blocked allergens, budget target, and delivery city."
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

  const toggleAllergen = (a) => {
    setForm((prev) => ({
      ...prev,
      allergens: prev.allergens.includes(a)
        ? prev.allergens.filter((x) => x !== a)
        : [...prev.allergens, a],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      await updateProfile({
        ...form,
        defaultBudget: Number(form.defaultBudget) || 500,
      });
      setSaved(true);
      pushToast({ title: 'Safety profile saved', tone: 'success' });
    } catch (err) {
      setError(err.message);
      pushToast({ title: 'Update failed', description: err.message, tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-flame-400">
            Preferences & Guardrails
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">
            Profile & Safety Settings
          </h1>
        </div>

        <div id="settings" className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSave} className="glass-panel space-y-5 p-6 lg:col-span-7">
            {error && (
              <div className="rounded-xl border border-danger-500/35 bg-danger-500/15 px-4 py-3 text-sm text-danger-400">
                {error}
              </div>
            )}
            {saved && (
              <div className="flex items-center gap-2 rounded-xl border border-mint-500/35 bg-mint-500/15 px-4 py-3 text-sm text-mint-400">
                <Check className="h-4 w-4" />
                Profile updated. All Genie & MCP safety checks now enforce these rules.
              </div>
            )}

            <div>
              <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                Display Name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-dark"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Dietary Preference
                </label>
                <select
                  value={form.diet}
                  onChange={(e) => setForm({ ...form, diet: e.target.value })}
                  className="input-dark"
                >
                  <option value="veg">Vegetarian</option>
                  <option value="jain">Jain</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="non_veg">Non-Veg</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Default Budget (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  value={form.defaultBudget}
                  onChange={(e) => setForm({ ...form, defaultBudget: e.target.value })}
                  className="input-dark"
                />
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                  City
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="input-dark"
                />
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
                />
              </div>
            </div>

            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              Save Safety Profile
            </Button>
          </form>

          <div className="space-y-4 lg:col-span-5">
            <div className="glass-elevated p-5">
              <div className="flex items-center gap-2 font-display text-lg font-semibold text-white">
                <Cpu className="h-5 w-5 text-flame-400" />
                Connect External MCP Client
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Issue a fresh isolated test token via{' '}
                <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-amber-400">
                  POST /api/eval/token
                </code>{' '}
                for Claude Desktop, Cursor, or MCP Inspector. Real session tokens are never leaked here.
              </p>
              <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-canvas p-3 font-mono text-[11px] leading-relaxed text-amber-400">{`{
  "mcpServers": {
    "twiggy-genie": {
      "url": "${MCP_ENDPOINT_URL}",
      "transport": "streamable-http",
      "headers": {
        "Authorization": "Bearer <YOUR_EVAL_TOKEN>"
      }
    }
  }
}`}</pre>
            </div>

            <div className="rounded-2xl border border-mint-500/25 bg-mint-500/[0.08] p-4 text-xs text-mint-400">
              <div className="flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="h-4 w-4" />
                Backend Policy Guarantee
              </div>
              <p className="mt-1 leading-relaxed text-white/80">
                Changes saved here apply immediately across REST endpoints, the Genie chat agent, and all 8 remote MCP tools.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
