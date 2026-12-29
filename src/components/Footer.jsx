import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-zinc-900 bg-zinc-950 text-zinc-400">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <p className="font-display text-2xl font-bold tracking-tight text-white">SNKS</p>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-zinc-400">
              Curated sneakers, verified drops, live stock updates, and real-time order tracking.
            </p>
          </div>

          <div className="text-sm">
            <p className="font-semibold text-white">Storefront</p>
            <ul className="mt-3 space-y-2">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  All Sneakers
                </Link>
              </li>
              <li>
                <a href="/#trending" className="hover:text-white transition-colors">
                  Trending Drops
                </a>
              </li>
              <li>
                <Link to="/checkout" className="hover:text-white transition-colors">
                  Checkout
                </Link>
              </li>
            </ul>
          </div>

          <div className="text-sm">
            <p className="font-semibold text-white">Customer Service</p>
            <ul className="mt-3 space-y-2">
              <li>
                <Link to="/account" className="hover:text-white transition-colors">
                  Order Tracking & History
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-white transition-colors">
                  Profile & Delivery Address
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-white transition-colors">
                  Push Alert Preferences
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-zinc-800 pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} SNKS Footwear. All rights reserved.</p>
          <p>Free express shipping on orders over €120.</p>
        </div>
      </div>
    </footer>
  );
}
