import { Link } from 'react-router-dom';
import ProductImage from './ProductImage';

/**
 * ProductCard displays a sneaker with studio imagery, clean unboxed metadata,
 * tabular original/discounted pricing, and real-time stock status.
 */
export default function ProductCard({ product }) {
  const isOut = product.stock === 0;
  const isLow = product.stock > 0 && product.stock <= product.lowStockThreshold;
  const hasDiscount = product.discountPercent > 0 && product.discountedPrice < product.price;

  let statusLabel = '';
  if (isOut) {
    statusLabel = 'Out of Stock';
  } else if (hasDiscount) {
    statusLabel = `-${product.discountPercent}%`;
  } else if (isLow) {
    statusLabel = `${product.stock} left`;
  }

  return (
    <Link
      to={`/products/${product._id}`}
      className="group block border border-zinc-200 bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:border-zinc-950 focus-visible:outline-2 focus-visible:outline-zinc-950"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100">
        <ProductImage
          src={product.images?.[0]}
          alt={`${product.brand} ${product.name}`}
          className={`transition-transform duration-300 group-hover:scale-[1.03] ${
            isOut ? 'opacity-50 grayscale' : ''
          }`}
        />
        {statusLabel && (
          <span
            className={`absolute left-3 top-3 px-2 py-1 text-[11px] font-semibold tracking-wide ${
              isOut
                ? 'bg-zinc-950 text-white'
                : 'bg-red-600 text-white'
            }`}
          >
            {statusLabel}
          </span>
        )}
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
          <span className="font-medium text-zinc-700">{product.brand}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.category}</span>
          <span className="ml-auto tabular-nums text-zinc-500">
            {isOut ? 'Sold out' : isLow ? `${product.stock} left` : `${product.stock} in stock`}
          </span>
        </div>

        <h3 className="mt-1.5 truncate text-base font-semibold text-zinc-950">
          {product.name}
        </h3>

        <div className="mt-2 flex items-baseline justify-between gap-3">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-base font-bold text-zinc-950">
              €{Number(product.discountedPrice).toFixed(0)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-zinc-400 line-through">
                €{Number(product.price).toFixed(0)}
              </span>
            )}
          </div>
          <span className="text-xs text-zinc-500 tabular-nums">
            {product.sizes?.length || 0} sizes
          </span>
        </div>
      </div>
    </Link>
  );
}
