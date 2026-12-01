import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { productApi } from '../services/api';
import { useSocket } from '../context/SocketContext';
import ProductCard from '../components/ProductCard';

const BRANDS = ['All', 'Nike', 'Adidas', 'Jordan', 'New Balance', 'ASICS', 'Salomon', 'Puma'];
const CATEGORIES = ['All', 'Lifestyle', 'Running', 'Court', 'Trail', 'Limited Drop'];
const SIZES = ['All', 'EU 39', 'EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44', 'EU 45'];

export default function HomePage() {
  const { latestStockEvent, latestProductEvent } = useSocket();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bannerVisible, setBannerVisible] = useState(true);

  // Filter & sort state
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSize, setSelectedSize] = useState('All');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('featured');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      setError('');
      const params = { sort };
      if (search.trim()) params.search = search.trim();
      if (selectedBrand !== 'All') params.brand = selectedBrand;
      if (selectedCategory !== 'All') params.category = selectedCategory;
      if (selectedSize !== 'All') params.size = selectedSize;
      if (maxPrice) params.maxPrice = maxPrice;

      const data = await productApi.list(params);
      setProducts(data.products || []);
    } catch {
      setError('Unable to load sneaker catalog.');
    } finally {
      setLoading(false);
    }
  }, [search, selectedBrand, selectedCategory, selectedSize, maxPrice, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  // Apply real-time Socket.IO stock updates directly to visible product cards
  useEffect(() => {
    if (!latestStockEvent) return;
    setProducts((prev) =>
      prev.map((p) =>
        p._id === latestStockEvent.productId
          ? {
              ...p,
              stock: latestStockEvent.stock,
              lowStockThreshold: latestStockEvent.lowStockThreshold ?? p.lowStockThreshold,
              price: latestStockEvent.price ?? p.price,
              discountedPrice: latestStockEvent.discountedPrice ?? p.discountedPrice,
              discountPercent: latestStockEvent.discountPercent ?? p.discountPercent,
              sizes: latestStockEvent.sizes ?? p.sizes,
            }
          : p
      )
    );
  }, [latestStockEvent]);

  // Re-fetch when admin creates or deletes a product
  useEffect(() => {
    if (!latestProductEvent) return;
    loadProducts();
  }, [latestProductEvent, loadProducts]);

  const trendingProducts = useMemo(
    () => products.filter((p) => p.isTrending).slice(0, 3),
    [products]
  );

  const resetFilters = () => {
    setSearch('');
    setSelectedBrand('All');
    setSelectedCategory('All');
    setSelectedSize('All');
    setMaxPrice('');
    setSort('featured');
  };

  return (
    <div>
      {/* Slim Dismissible Editorial Banner (<= 36px) */}
      {bannerVisible && (
        <div className="flex h-9 items-center justify-between bg-zinc-900 px-4 text-xs text-zinc-200 sm:px-6">
          <span className="mx-auto truncate">
            Archive Drop Event — Up to 60% off verified pairs · Free express shipping over €120
          </span>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            aria-label="Dismiss announcement"
            className="text-zinc-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Dark Editorial Hero Showcase */}
      <section className="bg-zinc-950 text-white">
        <div className="mx-auto grid max-w-7xl items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center px-4 py-14 sm:px-6 lg:col-span-6 lg:px-8 lg:py-20">
            <p className="text-xs font-semibold tracking-widest text-red-500">
              SEASONAL ARCHIVE DROP
            </p>
            <h1 className="mt-3 font-display text-5xl font-bold leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl [text-wrap:balance]">
              Curated Sneakers. Up to 60% Off.
            </h1>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-zinc-300 sm:text-base">
              Verified silhouettes from Nike, Jordan, Adidas, New Balance, ASICS, and Salomon with
              live inventory counts and instant order tracking.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#catalog"
                className="inline-flex items-center gap-2 bg-white px-6 py-3.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
              >
                <span>Shop the Collection</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#trending"
                className="inline-flex items-center border border-zinc-700 px-6 py-3.5 text-sm font-medium text-white transition-colors hover:border-white"
              >
                Trending Drops
              </a>
            </div>
          </div>

          <div className="relative min-h-[280px] overflow-hidden bg-zinc-900 lg:col-span-6 lg:min-h-[500px]">
            <img
              src="/src/assets/images/hero_snks_editorial_1796094870861.jpg"
              alt="SNKS Featured Monochrome Leather Sneaker"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-zinc-950/50" />
          </div>
        </div>
      </section>

      {/* Trending Sneakers Highlight */}
      {trendingProducts.length > 0 && (
        <section id="trending" className="border-b border-zinc-200 bg-zinc-50">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-zinc-500">Most Wanted</p>
                <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                  Trending Drops
                </h2>
              </div>
              <a
                href="#catalog"
                className="text-xs font-semibold text-zinc-950 underline underline-offset-4 hover:text-zinc-600"
              >
                View all pairs
              </a>
            </div>

            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {trendingProducts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Main Catalog with Brand Tabs, Search, Filters & Sorting */}
      <section id="catalog" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border-b border-zinc-200 pb-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium text-zinc-500">Live Inventory</p>
              <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                All Sneakers
              </h2>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-64 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search model or brand..."
                  aria-label="Search sneakers"
                  className="h-10 w-full border border-zinc-300 bg-white pl-9 pr-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                />
              </div>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort sneakers"
                className="h-10 border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-950 focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="newest">Latest Arrivals</option>
                <option value="discount">Biggest Discount</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>

              <button
                type="button"
                onClick={() => setFiltersOpen((prev) => !prev)}
                className="inline-flex h-10 items-center gap-2 border border-zinc-300 px-3 text-xs font-semibold text-zinc-900 hover:border-zinc-950"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filters</span>
              </button>
            </div>
          </div>

          {/* Brand Filter Bar */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {BRANDS.map((brand) => (
              <button
                key={brand}
                type="button"
                onClick={() => setSelectedBrand(brand)}
                className={`whitespace-nowrap shrink-0 border px-4 py-2 text-xs font-semibold transition-colors ${
                  selectedBrand === brand
                    ? 'border-zinc-950 bg-zinc-950 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-950'
                }`}
              >
                {brand}
              </button>
            ))}
          </div>

          {/* Expandable Size / Category / Price Filter Drawer */}
          {filtersOpen && (
            <div className="grid gap-4 border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700">Category</label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="mt-1 h-10 w-full border border-zinc-300 bg-white px-3 text-sm"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700">EU Size</label>
                <select
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="mt-1 h-10 w-full border border-zinc-300 bg-white px-3 text-sm"
                >
                  {SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700">Max Price (€)</label>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="e.g. 100"
                  className="mt-1 h-10 w-full border border-zinc-300 bg-white px-3 text-sm"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-10 w-full border border-zinc-300 bg-white text-xs font-semibold text-zinc-900 hover:border-zinc-950"
                >
                  Reset All Filters
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 animate-pulse border border-zinc-200 bg-zinc-100" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-8 border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
            {error}
          </div>
        ) : products.length === 0 ? (
          <div className="mt-10 border border-zinc-200 bg-zinc-50 p-12 text-center">
            <p className="text-base font-semibold text-zinc-900">No sneakers match your filters.</p>
            <p className="mt-1 text-sm text-zinc-500">
              Try clearing your search or selecting a different brand.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white"
            >
              Show All Sneakers
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
