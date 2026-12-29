import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { orderApi } from '../services/api';
import ProductImage from '../components/ProductImage';

export default function CheckoutPage() {
  const { user, setAuthModalOpen } = useAuth();
  const { items, subtotal, clearCart } = useCart();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Card');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setFullName((prev) => prev || user.name || '');
    setPhone((prev) => prev || user.phone || '');
    setStreet((prev) => prev || user.address?.street || '');
    setCity((prev) => prev || user.address?.city || '');
    setPostalCode((prev) => prev || user.address?.postalCode || '');
    setCountry((prev) => prev || user.address?.country || '');
  }, [user]);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const payload = {
        items: items.map((item) => ({
          productId: item.productId,
          size: item.size,
          quantity: item.quantity,
        })),
        shippingAddress: {
          fullName,
          phone,
          street,
          city,
          postalCode,
          country,
        },
        paymentMethod,
      };

      const { order } = await orderApi.placeOrder(payload);
      clearCart();
      navigate('/account', { state: { newOrderCode: order.orderCode } });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not place order. Please review your bag.');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-bold text-zinc-950">Your Bag is Empty</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Add sneakers to your bag before checking out.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block bg-zinc-950 px-6 py-3 text-sm font-semibold text-white"
        >
          Browse Collection
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-4xl font-bold tracking-tight text-zinc-950">Checkout</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Inventory is verified atomically when you submit your order.
      </p>

      {!user && (
        <div className="mt-6 flex flex-col items-start justify-between gap-4 border border-zinc-200 bg-zinc-50 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-zinc-950">Sign in to complete checkout</p>
            <p className="text-xs text-zinc-600">
              Your order will be linked to your customer account for live status tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Sign In / Create Account
          </button>
        </div>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Shipping & Payment Form */}
        <form onSubmit={handlePlaceOrder} className="space-y-6 lg:col-span-7">
          {error && (
            <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="border border-zinc-200 bg-white p-6">
            <h2 className="font-display text-2xl font-bold text-zinc-950">Delivery Details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+49 170 000000"
                  className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700">Street Address</label>
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">City</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">Postal Code</label>
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700">Country</label>
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="border border-zinc-200 bg-white p-6">
            <h2 className="font-display text-2xl font-bold text-zinc-950">Payment Method</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {['Card', 'Cash on Delivery'].map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`border p-4 text-left transition-colors ${
                    paymentMethod === method
                      ? 'border-zinc-950 bg-zinc-950 text-white'
                      : 'border-zinc-200 bg-white text-zinc-900 hover:border-zinc-950'
                  }`}
                >
                  <p className="text-sm font-semibold">{method}</p>
                  <p
                    className={`mt-1 text-xs ${
                      paymentMethod === method ? 'text-zinc-300' : 'text-zinc-500'
                    }`}
                  >
                    {method === 'Card'
                      ? 'Instant confirmation and receipt.'
                      : 'Pay upon courier arrival.'}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 bg-zinc-950 py-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            <span>
              {submitting
                ? 'Confirming Stock & Placing Order...'
                : `Place Order — €${subtotal.toFixed(2)}`}
            </span>
          </button>
        </form>

        {/* Order Summary */}
        <div className="lg:col-span-5">
          <div className="border border-zinc-200 bg-zinc-50 p-6">
            <h2 className="font-display text-2xl font-bold text-zinc-950">Order Summary</h2>
            <ul className="mt-4 divide-y divide-zinc-200">
              {items.map((item) => (
                <li key={`${item.productId}-${item.size}`} className="flex gap-4 py-3.5">
                  <div className="h-16 w-20 shrink-0 overflow-hidden bg-white border border-zinc-200">
                    <ProductImage src={item.image} alt={item.name} />
                  </div>
                  <div className="flex-1 text-sm">
                    <p className="font-semibold text-zinc-950">{item.name}</p>
                    <p className="text-xs text-zinc-500">
                      {item.size} · Qty {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-zinc-950 tabular-nums">
                    €{(item.unitPrice * item.quantity).toFixed(2)}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 border-t border-zinc-200 pt-4 text-sm">
              <div className="flex justify-between text-zinc-600">
                <span>Shipping</span>
                <span>{subtotal >= 120 ? 'Free' : 'Standard'}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-zinc-950 tabular-nums">
                <span>Total</span>
                <span>€{subtotal.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
