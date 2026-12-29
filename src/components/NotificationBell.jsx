import { useState } from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { useSocket } from '../context/SocketContext';

/**
 * Functional NotificationBell displaying live Socket.IO + DB notifications
 * for the authenticated user (order updates for customers, stock alerts for admins).
 */
export default function NotificationBell() {
  const { notifications, unreadCount, markRead, markAllRead, liveToasts, dismissToast } =
    useSocket();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Notifications"
          className="relative inline-flex h-10 w-10 items-center justify-center border border-zinc-200 text-zinc-900 hover:border-zinc-950"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center bg-red-600 px-1 text-[10px] font-bold text-white tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-80 border border-zinc-200 bg-white shadow-xl z-50">
            <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
              <span className="text-xs font-semibold text-zinc-950">Notifications</span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600 hover:text-zinc-950"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100">
              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-zinc-500">
                  No notifications yet.
                </p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n._id}
                    type="button"
                    onClick={() => !n.isRead && markRead(n._id)}
                    className={`w-full px-4 py-3 text-left transition-colors hover:bg-zinc-50 ${
                      n.isRead ? 'opacity-65' : 'bg-zinc-50/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-zinc-950">{n.title}</p>
                      {!n.isRead && (
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 bg-red-600" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-zinc-600 leading-relaxed">{n.message}</p>
                    <p className="mt-1 font-mono text-[10px] text-zinc-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Real-time incoming toast stack */}
      {liveToasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
          {liveToasts.map((toast) => (
            <div
              key={toast.id}
              className="border border-zinc-800 bg-zinc-950 p-3.5 text-white shadow-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold">{toast.title}</p>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-xs text-zinc-300">{toast.message}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
