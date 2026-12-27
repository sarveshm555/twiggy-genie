import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  Store,
  ReceiptText,
  User,
  Settings,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  Menu,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatDietLabel, formatINR } from '../../lib/format';
import { GenieOrb } from '../genie/GenieOrb';
import { CartPanel } from './CartPanel';

const SIDEBAR_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/genie', label: 'Genie AI', icon: Sparkles },
  { to: '/restaurants', label: 'Restaurants', icon: Store },
  { to: '/orders', label: 'Orders', icon: ReceiptText },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/profile#settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children, showRightCart = true, rightOverride = null }) {
  const { user, isAuthenticated, isDemoMode, exitDemo, logout } = useAuth();
  const { cart } = useCart();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileNavOpen(false);
    navigate('/');
  };

  const handleExitDemo = async () => {
    await exitDemo();
    setMobileNavOpen(false);
    pushToast({ title: 'Exited Demo Mode', description: 'Demo session cleared cleanly.', tone: 'info' });
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link to="/" className="flex items-center gap-3 px-2 py-1.5">
          <GenieOrb size="sm" />
          <div className="leading-tight">
            <span className="block font-display text-base font-bold text-white">
              Twiggy Genie
            </span>
            <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-flame-400">
              AI Commerce
            </span>
          </div>
        </Link>

        <nav className="mt-6 space-y-1">
          {SIDEBAR_LINKS.map(({ to, label, icon: Icon }) => {
            const cleanPath = to.split('#')[0];
            return (
              <NavLink
                key={to}
                to={to}
                end={cleanPath === '/profile' && !to.includes('#')}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) => {
                  const active = to.includes('#')
                    ? false
                    : isActive;
                  return `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-gradient-to-r from-flame-500/20 to-amber-500/10 text-white ring-1 ring-flame-500/35'
                      : 'text-muted hover:bg-white/[0.05] hover:text-white'
                  }`;
                }}
              >
                <Icon className="h-4 w-4 shrink-0 text-flame-400 transition group-hover:scale-110" />
                <span>{label}</span>
              </NavLink>
            );
          })}
          <Link
            to="/cart"
            onClick={() => setMobileNavOpen(false)}
            className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-muted transition hover:bg-white/[0.05] hover:text-white"
          >
            <span className="flex items-center gap-3">
              <ShoppingBag className="h-4 w-4 text-amber-400" />
              Cart
            </span>
            {cart.itemCount > 0 && (
              <span className="rounded-full bg-flame-500 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                {cart.itemCount}
              </span>
            )}
          </Link>
        </nav>
      </div>

      <div className="space-y-3">
        {isAuthenticated ? (
          <>
            {isDemoMode && (
              <div className="rounded-xl border border-flame-500/40 bg-flame-500/15 px-3 py-2 text-center font-mono text-[10px] font-bold uppercase tracking-wider text-flame-400">
                DEMO MODE
              </div>
            )}
            <div className="rounded-2xl border border-mint-500/20 bg-mint-500/[0.07] p-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-mint-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                Safety Active
              </div>
              <p className="mt-1 text-white/90">
                {formatDietLabel(user?.profile?.diet)} · {user?.profile?.city}
              </p>
              {user?.profile?.allergens?.length > 0 && (
                <p className="mt-0.5 text-[11px] text-danger-400">
                  Blocks: {user.profile.allergens.join(', ')}
                </p>
              )}
            </div>

            {isDemoMode ? (
              <button
                type="button"
                onClick={handleExitDemo}
                className="flex w-full items-center gap-2.5 rounded-xl border border-danger-500/25 bg-danger-500/10 px-3 py-2 text-xs font-semibold text-danger-400 transition hover:bg-danger-500/20"
              >
                <LogOut className="h-4 w-4" />
                Exit Demo
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-muted transition hover:bg-danger-500/15 hover:text-danger-400"
              >
                <LogOut className="h-4 w-4" />
                Sign out ({user?.name?.split(' ')[0]})
              </button>
            )}
          </>
        ) : (
          <Link to="/auth" className="btn-primary w-full text-xs">
            Sign in / Create Profile
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="ambient-mesh min-h-screen bg-canvas text-white">
      {/* Mobile / Tablet Top Bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-white/10 bg-canvas/85 px-4 backdrop-blur-xl lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="rounded-xl p-2 text-white hover:bg-white/10"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/" className="flex items-center gap-2 font-display text-base font-bold text-white">
            <GenieOrb size="sm" />
            <span>Twiggy Genie</span>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-surface px-3 py-1.5 text-xs font-semibold text-white"
        >
          <ShoppingBag className="h-4 w-4 text-flame-400" />
          <span>Cart</span>
          {cart.itemCount > 0 && (
            <span className="rounded-full bg-flame-500 px-1.5 py-0.5 font-mono text-[10px] font-bold">
              {cart.itemCount}
            </span>
          )}
        </button>
      </header>

      <div className="mx-auto flex max-w-[1600px]">
        {/* Left Sidebar (Desktop) */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-white/[0.08] bg-surface/65 backdrop-blur-xl lg:block">
          {sidebarContent}
        </aside>

        {/* Center Main Stage */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {isDemoMode && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-flame-500/35 bg-gradient-to-r from-flame-500/15 via-amber-500/10 to-surface px-4 py-2.5 text-xs backdrop-blur-md">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-flame-500 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                  DEMO MODE
                </span>
                <span className="font-mono font-semibold tracking-wide text-amber-400">
                  LIVE DEMO · NO SIGN-IN REQUIRED
                </span>
                <span className="hidden text-muted sm:inline">
                  · {user?.profile?.city || 'Bengaluru'} · {formatDietLabel(user?.profile?.diet)} ·{' '}
                  {formatINR(user?.profile?.defaultBudget || 500)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleExitDemo}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-canvas/70 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:border-danger-500/40 hover:bg-danger-500/15 hover:text-danger-400"
              >
                <LogOut className="h-3 w-3" />
                Exit Demo
              </button>
            </div>
          )}
          {children}
        </main>

        {/* Right Panel (Desktop) */}
        {(showRightCart || rightOverride) && (
          <aside className="sticky top-0 hidden h-screen w-[348px] shrink-0 overflow-y-auto border-l border-white/[0.08] bg-surface/45 p-4 backdrop-blur-xl xl:block">
            {rightOverride || <CartPanel />}
          </aside>
        )}
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative h-full w-64 border-r border-white/10 bg-surface"
            >
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="absolute right-3 top-3 rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Cart Drawer */}
      <AnimatePresence>
        {mobileCartOpen && (
          <div className="fixed inset-0 z-50 xl:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileCartOpen(false)}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: 360 }}
              animate={{ x: 0 }}
              exit={{ x: 360 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="absolute right-0 top-0 h-full w-full max-w-sm overflow-y-auto border-l border-white/10 bg-canvas p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="font-display text-lg font-bold text-white">Your Cart</span>
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(false)}
                  className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <CartPanel onOrderSuccess={() => setMobileCartOpen(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
