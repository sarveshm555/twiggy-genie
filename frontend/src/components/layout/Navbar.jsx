import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Store,
  ShoppingBag,
  ReceiptText,
  User,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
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
    <header className="sticky top-0 z-40 border-b border-parchment/80 bg-ivory/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-spice-600 text-white shadow-soft">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block font-display text-lg font-bold tracking-tight text-espresso">
              Twiggy Genie
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
              AI Food Commerce
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-spice-50 text-spice-700'
                    : 'text-walnut hover:bg-cream hover:text-espresso'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link
            to="/cart"
            className="relative inline-flex items-center gap-2 rounded-xl border border-parchment bg-card px-3.5 py-2 text-sm font-semibold text-espresso transition hover:border-spice-300 hover:bg-spice-50/60"
          >
            <ShoppingBag className="h-4 w-4 text-spice-600" />
            <span>Cart</span>
            {cart.itemCount > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-spice-600 px-1.5 text-[11px] font-bold text-white">
                {cart.itemCount}
              </span>
            )}
          </Link>

          {isAuthenticated ? (
            <div className="flex items-center gap-1.5">
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-walnut transition hover:bg-cream hover:text-espresso"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-spice-100 text-xs font-bold text-spice-700">
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </span>
                <span className="max-w-[110px] truncate">{user?.name?.split(' ')[0]}</span>
              </Link>
              <button
                onClick={handleLogout}
                className="rounded-xl p-2 text-muted transition hover:bg-cream hover:text-crimson-600"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link to="/auth" className="btn-primary px-4 py-2 text-sm">
              Sign in
            </Link>
          )}
        </div>

        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-xl p-2 text-espresso md:hidden"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-parchment bg-card px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-espresso hover:bg-cream"
              >
                <Icon className="h-4 w-4 text-spice-600" />
                {label}
              </Link>
            ))}
            <Link
              to="/cart"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-espresso hover:bg-cream"
            >
              <span className="flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 text-spice-600" />
                Cart
              </span>
              {cart.itemCount > 0 && (
                <span className="rounded-full bg-spice-600 px-2 py-0.5 text-xs font-bold text-white">
                  {cart.itemCount}
                </span>
              )}
            </Link>
            {isAuthenticated ? (
              <>
                <Link
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-espresso hover:bg-cream"
                >
                  <User className="h-4 w-4 text-spice-600" />
                  Profile
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-crimson-600 hover:bg-crimson-50"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="btn-primary mt-2 w-full"
              >
                Sign in / Create account
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
