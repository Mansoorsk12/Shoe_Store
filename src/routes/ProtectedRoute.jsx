import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * ProtectedRoute enforces frontend route access for authenticated users and admins.
 * Note: Backend endpoints also strictly verify JWT & roles on every request.
 */
export default function ProtectedRoute({ children, requiredRole = null }) {
  const { user, loading, setAuthModalOpen } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-24 text-center">
        <p className="text-sm text-zinc-500">Verifying session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <div className="border border-zinc-200 bg-zinc-50 p-8">
          <h2 className="font-display text-3xl font-bold tracking-tight text-zinc-950">
            Sign In Required
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            Please sign in with your SNKS account to access this section.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="mt-6 bg-zinc-950 px-6 py-3 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <div className="border border-zinc-200 bg-zinc-50 p-8">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-600" />
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-zinc-950">
            Administrator Access Only
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            Customer accounts cannot access inventory management or admin reporting.
          </p>
          <div className="mt-6 flex justify-center gap-4">
            <Link
              to="/"
              className="border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
            >
              Return to Store
            </Link>
            <Link
              to="/account"
              className="bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
            >
              My Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
