import { useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import ProductImage from './ProductImage';

/**
 * Slide-over shopping bag drawer showing itemized sneakers, quantity controls,
 * subtotal, and direct checkout navigation.
 */
export default function CartDrawer() {
  const { items, subtotal, drawerOpen, setDrawerOpen, updateQuantity, removeItem } = useCart();
  const navigate = useNavigate();

  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]">
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        role="dialog"
        aria-label="Shopping Bag"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-950">
            Your Bag
          </h2>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close shopping bag"
            className="inline-flex h-10 w-10 items-center justify-center text-zinc-500 hover:text-zinc-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-zinc-500">Your sneaker bag is empty.</p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="mt-4 bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                Browse Collection
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200">
              {items.map((item) => (
                <li key={`${item.productId}-${item.size}`} className="flex gap-4 py-4">
                  <div className="h-20 w-24 shrink-0 overflow-hidden bg-zinc-100">
                    <ProductImage src={item.image} alt={item.name} />
                  </div>
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-zinc-950">{item.name}</p>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId, item.size)}
                          aria-label={`Remove ${item.name}`}
                          className="text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {item.brand} · {item.size}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-zinc-200">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.size, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="flex h-8 w-8 items-center justify-center text-zinc-700 hover:bg-zinc-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.size, item.quantity + 1)
                          }
                          disabled={item.quantity >= item.maxStock}
                          aria-label="Increase quantity"
                          className="flex h-8 w-8 items-center justify-center text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-sm font-semibold text-zinc-950 tabular-nums">
                        €{(item.unitPrice * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-zinc-200 bg-zinc-50 px-6 py-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">Subtotal</span>
              <span className="text-base font-bold text-zinc-950 tabular-nums">
                €{subtotal.toFixed(2)}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {subtotal >= 120
                ? 'Qualifies for complimentary express delivery.'
                : `Add €${(120 - subtotal).toFixed(2)} more for free express shipping.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                navigate('/checkout');
              }}
              className="mt-4 w-full bg-zinc-950 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
