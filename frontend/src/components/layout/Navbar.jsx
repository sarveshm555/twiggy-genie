import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Store,
  ShoppingBag,
  ReceiptText,
  LayoutDashboard,
  User,
  LogOut,
  Menu,
  X,
  Play,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { GenieOrb } from '../genie/GenieOrb';

export function Navbar() {
  const { user, isAuthenticated, isDemoMode, startDemo, exitDemo, logout } = useAuth();
  const { cart } = useCart();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [startingDemo, setStartingDemo] = useState(false);

  const handleTryDemo = async () => {
    setStartingDemo(true);
    try {
      const res = await startDemo();
      setMobileOpen(false);
      if (res.blockedByRegularUser) return;
      pushToast({
        title: 'DEMO MODE active',
        description:
          'Welcome to Twiggy Genie Demo! Explore AI-powered food ordering without creating an account.',
        tone: 'success',
      });
      navigate('/dashboard');
    } catch (err) {
      pushToast({ title: 'Could not launch demo', description: err.message, tone: 'error' });
    } finally {
      setStartingDemo(false);
    }
  };

  const handleExitDemo = async () => {
    await exitDemo();
    setMobileOpen(false);
    pushToast({ title: 'Exited Demo Mode', tone: 'info' });
    navigate('/');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/genie', label: 'Genie AI', icon: Sparkles },
    { to: '/restaurants', label: 'Restaurants', icon: Store },
    { to: '/orders', label: 'Orders', icon: ReceiptText },
  ];

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <GenieOrb size="sm" />
          <div className="leading-tight">
            <span className="block font-display text-base font-bold tracking-tight text-white lg:text-lg">
              Twiggy Genie
            </span>
            <span className="hidden font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-flame-400 xl:block">
              AI Food Commerce
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-0.5 md:flex lg:gap-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition lg:gap-2 lg:px-3.5 lg:text-sm ${
                  isActive
                    ? 'bg-flame-500/15 text-flame-400 ring-1 ring-flame-500/30'
                    : 'text-muted hover:bg-white/[0.06] hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 md:flex lg:gap-2.5">
          <Link
            to="/cart"
            className="relative inline-flex items-center gap-2 rounded-xl border border-white/10 bg-surface px-3.5 py-2 text-sm font-semibold text-white transition hover:border-flame-500/40 hover:bg-elevated"
          >
            <ShoppingBag className="h-4 w-4 text-flame-400" />
            <span>Cart</span>
            {cart.itemCount > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-flame-500 px-1.5 font-mono text-[11px] font-bold text-white">
                {cart.itemCount}
              </span>
            )}
          </Link>

          {isAuthenticated ? (
            <div className="flex items-center gap-1.5">
              {isDemoMode && (
                <span className="hidden items-center gap-1.5 rounded-full border border-flame-500/40 bg-flame-500/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-flame-400 lg:inline-flex">
                  DEMO MODE
                </span>
              )}
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-muted transition hover:bg-white/[0.06] hover:text-white"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-flame-500/20 text-xs font-bold text-flame-400 ring-1 ring-flame-500/40">
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </span>
                <span className="max-w-[110px] truncate text-white">{user?.name?.split(' ')[0]}</span>
              </Link>
              <button
                onClick={isDemoMode ? handleExitDemo : handleLogout}
                className="rounded-xl px-2.5 py-2 text-xs font-medium text-muted transition hover:bg-danger-500/15 hover:text-danger-400"
                title={isDemoMode ? 'Exit Demo' : 'Sign out'}
              >
                {isDemoMode ? (
                  <span>Exit Demo</span>
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTryDemo}
                disabled={startingDemo}
                className="btn-primary px-3.5 py-2 text-xs lg:text-sm"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {startingDemo ? 'Starting…' : 'Try Live Demo'}
              </button>
              <Link
                to="/auth"
                className="rounded-xl border border-white/15 bg-surface px-3.5 py-2 text-xs font-semibold text-white transition hover:border-white/30 hover:bg-elevated lg:text-sm"
              >
                Sign in
              </Link>
            </div>
          )}
        </div>

        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-xl p-2 text-white md:hidden"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-surface px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-white/[0.06]"
              >
                <Icon className="h-4 w-4 text-flame-400" />
                {label}
              </Link>
            ))}
            <Link
              to="/cart"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-white/[0.06]"
            >
              <span className="flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 text-flame-400" />
                Cart
              </span>
              {cart.itemCount > 0 && (
                <span className="rounded-full bg-flame-500 px-2 py-0.5 text-xs font-bold text-white">
                  {cart.itemCount}
                </span>
              )}
            </Link>
            {isAuthenticated ? (
              <>
                <Link
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-white/[0.06]"
                >
                  <User className="h-4 w-4 text-flame-400" />
                  Profile
                </Link>
                <button
                  onClick={isDemoMode ? handleExitDemo : handleLogout}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-danger-400 hover:bg-danger-500/15"
                >
                  <LogOut className="h-4 w-4" />
                  {isDemoMode ? 'Exit Demo Mode' : 'Sign out'}
                </button>
              </>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleTryDemo}
                  disabled={startingDemo}
                  className="btn-primary w-full"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {startingDemo ? 'Starting Demo…' : 'Try Live Demo'}
                </button>
                <Link
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary w-full"
                >
                  Sign in / Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
