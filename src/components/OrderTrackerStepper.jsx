import { Check, Package, Truck, XCircle } from 'lucide-react';

const STEPS = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

/**
 * Real-time 6-step visual order tracking progress indicator.
 * Automatically updates when an administrator changes order status via Socket.IO.
 */
export default function OrderTrackerStepper({ order }) {
  const isCancelled = order.orderStatus === 'Cancelled';
  const activeIdx = STEPS.indexOf(order.orderStatus);

  if (isCancelled) {
    return (
      <div className="border border-red-200 bg-red-50 p-4 text-sm text-red-900">
        <div className="flex items-center gap-2 font-semibold">
          <XCircle className="h-4 w-4 text-red-600" />
          <span>Order Cancelled</span>
        </div>
        <p className="mt-1 text-xs text-red-700">
          This order was cancelled and any reserved stock was returned to inventory.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-zinc-900" />
          <span className="font-semibold text-zinc-950">Current Stage: {order.orderStatus}</span>
        </div>
        {order.trackingNumber && (
          <div className="flex items-center gap-1.5 font-mono text-zinc-800">
            <Truck className="h-3.5 w-3.5" />
            <span>Tracking #{order.trackingNumber}</span>
          </div>
        )}
      </div>

      {/* 6-Stage Progress Grid */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
        {STEPS.map((step, idx) => {
          const completed = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <div
              key={step}
              className={`border p-2.5 transition-colors ${
                isCurrent
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : completed
                  ? 'border-zinc-900 bg-zinc-100 text-zinc-950'
                  : 'border-zinc-200 bg-white text-zinc-400'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                <span>0{idx + 1}</span>
                {completed && <Check className="h-3.5 w-3.5" />}
              </div>
              <p className="mt-1.5 text-xs font-medium leading-tight">{step}</p>
            </div>
          );
        })}
      </div>

      {order.statusHistory?.length > 0 && (
        <div className="border-t border-zinc-200 pt-3">
          <p className="text-xs font-semibold text-zinc-700">Timeline Log</p>
          <ul className="mt-2 space-y-1.5 text-xs text-zinc-600">
            {order.statusHistory
              .slice()
              .reverse()
              .map((entry, idx) => (
                <li key={idx} className="flex flex-wrap items-baseline justify-between gap-2">
                  <span>
                    <strong className="text-zinc-900">{entry.status}</strong> — {entry.note}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                    {new Date(entry.updatedAt).toLocaleString()}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
