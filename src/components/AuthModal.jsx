import { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';

/**
 * AuthModal handles:
 * 1. Google OAuth 2.0 popup login (primary customer experience)
 * 2. Customer email sign-in / registration (for preview & non-Google testing; always assigns 'customer' role)
 * 3. Secure first-run Admin Claim / Passcode Login (server-verified; never allows arbitrary admin signup)
 */
export default function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    googleConfigured,
    callbackUrl,
    oauthError,
    setOauthError,
    refreshUser,
    startGooglePopup,
    login,
    register,
    claimAdmin,
  } = useAuth();

  const [tab, setTab] = useState('customer'); // 'customer' | 'register' | 'admin'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [adminStatus, setAdminStatus] = useState({
    canClaimInitialAdmin: false,
    hasEnvPasscode: false,
    adminExists: false,
  });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authModalOpen) return;
    setError('');
    setInfo('');
    setOauthError('');
    refreshUser();
    authApi
      .getAdminBootstrapStatus()
      .then(setAdminStatus)
      .catch(() => {});
  }, [authModalOpen, refreshUser, setOauthError]);

  useEffect(() => {
    if (oauthError) {
      setError(oauthError);
    }
  }, [oauthError]);

  if (!authModalOpen) return null;

  const handleGoogleClick = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const res = await startGooglePopup();
      if (!res.configured) {
        setInfo(
          `Google OAuth keys are not configured in this environment yet. Set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET and add callback URL: ${res.callbackUrl || callbackUrl}`
        );
      }
    } catch (err) {
      setError(err.message || 'Could not launch Google Sign-In.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (tab === 'customer') {
        await login({ email, password });
      } else if (tab === 'register') {
        await register({ name, email, password });
      } else if (tab === 'admin') {
        if (adminStatus.canClaimInitialAdmin || adminStatus.hasEnvPasscode) {
          await claimAdmin({ name, email, password, passcode });
        } else {
          await login({ email, password });
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md border border-zinc-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-zinc-950">
              SNKS Account
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Sign in to manage orders, live tracking, and notifications.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Close sign in dialog"
            className="text-zinc-400 hover:text-zinc-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Google OAuth 2.0 Primary CTA */}
        <button
          type="button"
          onClick={handleGoogleClick}
          disabled={busy}
          className="mt-5 flex w-full items-center justify-center gap-3 border border-zinc-300 bg-white py-3 text-sm font-semibold text-zinc-950 transition-colors hover:border-zinc-950 hover:bg-zinc-50 disabled:opacity-50"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        {!googleConfigured && (
          <p className="mt-2 text-[11px] text-zinc-500">
            Preview note: Google OAuth works once <code className="font-mono">GOOGLE_CLIENT_ID</code>{' '}
            is configured; use email sign-in below immediately.
          </p>
        )}

        {/* Mode Switcher Tabs */}
        <div className="mt-5 grid grid-cols-3 border border-zinc-200 bg-zinc-50 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setTab('customer');
              setError('');
            }}
            className={`py-2 transition-colors ${
              tab === 'customer' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError('');
            }}
            className={`py-2 transition-colors ${
              tab === 'register' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-600'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              setError('');
            }}
            className={`py-2 transition-colors ${
              tab === 'admin' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-600'
            }`}
          >
            Admin
          </button>
        </div>

        {error && (
          <div className="mt-4 border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {info && (
          <div className="mt-4 border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 break-all">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {tab === 'admin' && adminStatus.canClaimInitialAdmin && (
            <div className="flex items-start gap-2 border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
              <span>
                First-run setup: claim the initial administrator account below. This locks
                automatically once claimed.
              </span>
            </div>
          )}

          {(tab === 'register' || (tab === 'admin' && adminStatus.canClaimInitialAdmin)) && (
            <div>
              <label className="block text-xs font-medium text-zinc-700">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
            />
          </div>

          {tab === 'admin' && adminStatus.hasEnvPasscode ? (
            <div>
              <label className="block text-xs font-medium text-zinc-700">Admin Passcode</label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter server admin passcode"
                className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-zinc-700">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-2 w-full bg-zinc-950 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >
            {busy
              ? 'Please wait...'
              : tab === 'register'
              ? 'Create Customer Account'
              : tab === 'admin' && adminStatus.canClaimInitialAdmin
              ? 'Claim Initial Admin Account'
              : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
