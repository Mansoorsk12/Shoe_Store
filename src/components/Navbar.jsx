import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import NotificationBell from './NotificationBell';

/**
 * Responsive 3-zone Top Bar following SNKS editorial aesthetics:
 * [Brand Wordmark] — [Concise Navigation Links] — [Bag & Account Action]
 */
export default function Navbar() {
  const { user, setAuthModalOpen } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="font-display text-2xl font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0"
        >
          SNKS
        </Link>

        {/* Zone 2: Single-line Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
          <Link
            to="/"
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 ${
              isActive('/') ? 'text-zinc-950 underline underline-offset-4' : ''
            }`}
          >
            Collection
          </Link>
          <a
            href="/#trending"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950"
          >
            Trending
          </a>
          <Link
            to="/account"
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 ${
              isActive('/account') ? 'text-zinc-950 underline underline-offset-4' : ''
            }`}
          >
            Orders
          </Link>
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 ${
                isActive('/admin') ? 'text-zinc-950 underline underline-offset-4' : ''
              }`}
            >
              Admin
            </Link>
          )}
        </nav>

        {/* Zone 3: Primary Actions (Notifications when signed in, Bag, Account/Sign In) */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {user && <NotificationBell />}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open shopping bag"
            className="inline-flex h-10 items-center gap-2 border border-zinc-200 px-3 text-xs font-semibold text-zinc-950 transition-colors hover:border-zinc-950 whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="tabular-nums">Bag ({totalCount})</span>
          </button>

          {user ? (
            <Link
              to={user.role === 'admin' ? '/admin' : '/account'}
              className="hidden sm:inline-flex h-10 items-center gap-2 bg-zinc-950 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <User className="h-3.5 w-3.5" />
              <span className="max-w-[110px] truncate">{user.name}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="hidden sm:inline-flex h-10 items-center bg-zinc-950 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center border border-zinc-200 text-zinc-950 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Mobile Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-zinc-800">
            <Link to="/" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
              Collection
            </Link>
            <a href="/#trending" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
              Trending
            </a>
            <Link to="/account" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
              My Orders & Profile
            </Link>
            {user?.role === 'admin' && (
              <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="py-1.5 font-semibold">
                Admin Dashboard
              </Link>
            )}
            <div className="pt-2 border-t border-zinc-100">
              {user ? (
                <Link
                  to="/account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex w-full items-center justify-center bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white"
                >
                  Account ({user.name})
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="w-full bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white"
                >
                  Sign In with Google or Email
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
