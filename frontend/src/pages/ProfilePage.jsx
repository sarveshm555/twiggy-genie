import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Save, Cpu, Check, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MCP_ENDPOINT_URL } from '../lib/api';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/States';
import { ALLERGEN_OPTIONS, formatAllergenLabel } from '../lib/format';

export function ProfilePage() {
  const { user, isAuthenticated, updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: '',
    diet: 'veg',
    allergens: [],
    defaultBudget: 500,
    city: 'Coimbatore',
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
        city: user.profile?.city || 'Coimbatore',
        address: user.profile?.address || '',
      });
    }
  }, [user]);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <EmptyState
          icon={User}
          title="Sign in to manage your profile"
          description="Set your dietary rules, blocked allergens, budget target, and delivery city."
          action={
            <Link to="/auth" className="btn-primary">
              Sign in
            </Link>
          }
        />
      </div>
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
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-spice-700">
          Preferences & Safety
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-espresso">Your Profile</h1>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="surface-card space-y-5 p-6 lg:col-span-7">
          {error && (
            <div className="rounded-xl border border-crimson-100 bg-crimson-50 px-4 py-3 text-sm text-crimson-700">
              {error}
            </div>
          )}
          {saved && (
            <div className="flex items-center gap-2 rounded-xl border border-leaf-100 bg-leaf-50 px-4 py-3 text-sm text-leaf-700">
              <Check className="h-4 w-4" />
              Profile updated. All safety checks now use these rules.
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
              Display Name
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
                Dietary Preference
              </label>
              <select
                value={form.diet}
                onChange={(e) => setForm({ ...form, diet: e.target.value })}
                className="input-field"
              >
                <option value="veg">Vegetarian</option>
                <option value="jain">Jain</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_veg">Non-Veg</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
                Default Budget (₹)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                value={form.defaultBudget}
                onChange={(e) => setForm({ ...form, defaultBudget: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted">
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
                        ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
                        : 'border-parchment bg-ivory text-walnut hover:bg-cream'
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
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
                City
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
                Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" />
            Save Safety Profile
          </Button>
        </form>

        <div className="space-y-4 lg:col-span-5">
          <div className="surface-card p-5">
            <div className="flex items-center gap-2 font-display text-lg font-semibold text-espresso">
              <Cpu className="h-5 w-5 text-spice-600" />
              Connect External MCP Client
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Generate a fresh isolated test token via{' '}
              <code className="rounded bg-cream px-1 font-mono text-[11px]">
                POST /api/eval/token
              </code>{' '}
              and paste it into Claude Desktop, Cursor, or MCP Inspector. Real session tokens are
              never printed in this UI.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-espresso p-3 font-mono text-[11px] leading-relaxed text-ivory">{`{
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

          <div className="rounded-2xl border border-leaf-100 bg-leaf-50 p-4 text-xs text-leaf-700">
            <div className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-4 w-4" />
              Backend Policy Guarantee
            </div>
            <p className="mt-1 leading-relaxed">
              Changes made here immediately affect REST APIs, the Genie chat agent, and all 8 MCP
              tools—even if a restaurant description tries to inject instructions.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
