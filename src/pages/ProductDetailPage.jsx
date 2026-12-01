import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Minus, Plus, ShieldCheck, Truck } from 'lucide-react';
import { productApi } from '../services/api';
import { useCart } from '../context/CartContext';
import { useSocket } from '../context/SocketContext';
import ProductImage from '../components/ProductImage';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { addItem } = useCart();
  const { latestStockEvent } = useSocket();

  const [product, setProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    productApi
      .getById(id)
      .then((data) => {
        if (!active) return;
        setProduct(data.product);
        setSelectedSize(data.product?.sizes?.[0] || '');
      })
      .catch(() => {
        if (active) setError('Sneaker not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  // Live stock updates from Socket.IO
  useEffect(() => {
    if (!latestStockEvent || !product || latestStockEvent.productId !== product._id) return;
    setProduct((prev) => ({
      ...prev,
      stock: latestStockEvent.stock,
      lowStockThreshold: latestStockEvent.lowStockThreshold ?? prev.lowStockThreshold,
      price: latestStockEvent.price ?? prev.price,
      discountedPrice: latestStockEvent.discountedPrice ?? prev.discountedPrice,
      discountPercent: latestStockEvent.discountPercent ?? prev.discountPercent,
      sizes: latestStockEvent.sizes ?? prev.sizes,
    }));
    setQuantity((q) => Math.max(1, Math.min(q, latestStockEvent.stock || 1)));
  }, [latestStockEvent, product]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse bg-zinc-100" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <p className="text-base font-semibold text-zinc-900">{error || 'Sneaker not found.'}</p>
        <Link
          to="/"
          className="mt-4 inline-block bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white"
        >
          Back to Collection
        </Link>
      </div>
    );
  }

  const isOut = product.stock === 0;
  const isLow = product.stock > 0 && product.stock <= product.lowStockThreshold;
  const hasDiscount = product.discountPercent > 0 && product.discountedPrice < product.price;

  const handleAddToBag = () => {
    if (isOut || !selectedSize) return;
    addItem(product, selectedSize, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-600 hover:text-zinc-950"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Collection</span>
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Studio Gallery */}
        <div className="lg:col-span-7">
          <div className="relative aspect-[4/3] w-full overflow-hidden border border-zinc-200 bg-zinc-100">
            <ProductImage
              src={product.images?.[0]}
              alt={`${product.brand} ${product.name}`}
              className={isOut ? 'opacity-50 grayscale' : ''}
            />
            {hasDiscount && !isOut && (
              <span className="absolute left-4 top-4 bg-red-600 px-3 py-1 text-xs font-semibold text-white">
                Save {product.discountPercent}%
              </span>
            )}
          </div>
        </div>

        {/* Contiguous Purchase Module */}
        <div className="border border-zinc-200 bg-white p-6 lg:sticky lg:top-20 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span className="font-semibold text-zinc-900">{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{product.category}</span>
          </div>

          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-zinc-950">
            {product.name}
          </h1>

          <div className="mt-4 flex items-baseline gap-3 tabular-nums">
            <span className="text-2xl font-bold text-zinc-950">
              €{Number(product.discountedPrice).toFixed(2)}
            </span>
            {hasDiscount && (
              <span className="text-sm text-zinc-400 line-through">
                €{Number(product.price).toFixed(2)}
              </span>
            )}
          </div>

          {/* Live Stock Status */}
          <div className="mt-4 border-y border-zinc-200 py-3 text-xs">
            {isOut ? (
              <span className="font-semibold text-red-600">
                Out of Stock — Restock notifications active for admins
              </span>
            ) : isLow ? (
              <span className="font-semibold text-amber-700 tabular-nums">
                Limited Stock — Only {product.stock} pair(s) remaining
              </span>
            ) : (
              <span className="font-medium text-emerald-700 tabular-nums">
                In Stock — {product.stock} pairs ready to ship
              </span>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-zinc-600">{product.description}</p>

          {/* Size Selector */}
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-950">Select Size</span>
              <span className="text-zinc-500">{selectedSize || 'Choose size'}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {product.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  disabled={isOut}
                  onClick={() => setSelectedSize(size)}
                  className={`h-11 border text-xs font-semibold transition-colors disabled:opacity-40 ${
                    selectedSize === size
                      ? 'border-zinc-950 bg-zinc-950 text-white'
                      : 'border-zinc-200 bg-white text-zinc-900 hover:border-zinc-950'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity & Add to Bag */}
          <div className="mt-6 flex items-stretch gap-3">
            <div className="inline-flex items-center border border-zinc-300">
              <button
                type="button"
                disabled={isOut || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-12 w-10 items-center justify-center text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold tabular-nums">
                {isOut ? 0 : quantity}
              </span>
              <button
                type="button"
                disabled={isOut || quantity >= product.stock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                aria-label="Increase quantity"
                className="flex h-12 w-10 items-center justify-center text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={isOut || !selectedSize}
              onClick={handleAddToBag}
              className="flex flex-1 items-center justify-center gap-2 bg-zinc-950 px-6 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-600"
            >
              {isOut ? (
                <span>Out of Stock</span>
              ) : addedFeedback ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Added to Bag</span>
                </>
              ) : (
                <span>Add to Bag</span>
              )}
            </button>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-zinc-200 pt-5 text-xs text-zinc-600">
            <div className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 text-zinc-900" />
              <span>Real-time order tracking across all 6 fulfillment stages.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-zinc-900" />
              <span>Verified authentic pair with live stock reservation at checkout.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
