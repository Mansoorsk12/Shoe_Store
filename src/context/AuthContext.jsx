import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, setAuthToken } from '../services/api';

const AuthContext = createContext(null);

/**
 * AuthProvider manages user session state, Google OAuth popup login,
 * preview credential authentication, and role checks ('customer' | 'admin').
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authToken, setTokenState] = useState('');
  const [loading, setLoading] = useState(true);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [oauthError, setOauthError] = useState('');

  const applyToken = useCallback((token) => {
    const clean = token || '';
    setTokenState(clean);
    setAuthToken(clean);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await authApi.getMe();
      setUser(data.user || null);
      setGoogleConfigured(Boolean(data.googleConfigured));
      setCallbackUrl(data.callbackUrl || '');
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Listen for postMessage from Google OAuth popup window
  useEffect(() => {
    const handleMessage = (event) => {
      const origin = event.origin || '';
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        if (event.data.token) {
          applyToken(event.data.token);
        }
        setOauthError('');
        refreshUser();
        setAuthModalOpen(false);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        setOauthError(event.data.error || 'Google Sign-In failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [applyToken, refreshUser]);

  const startGooglePopup = useCallback(async () => {
    setOauthError('');
    const data = await authApi.getGoogleUrl();
    setGoogleConfigured(Boolean(data.configured));
    if (data.callbackUrl) setCallbackUrl(data.callbackUrl);

    if (!data.configured || !data.url) {
      return { configured: false, callbackUrl: data.callbackUrl };
    }
    const popup = window.open(data.url, 'snks_google_oauth', 'width=520,height=640');
    if (!popup) {
      throw new Error('Popup was blocked by your browser. Please allow popups and try again.');
    }
    return { configured: true };
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await authApi.login(credentials);
      if (data.token) applyToken(data.token);
      setUser(data.user);
      setAuthModalOpen(false);
      return data.user;
    },
    [applyToken]
  );

  const register = useCallback(
    async (payload) => {
      const data = await authApi.register(payload);
      if (data.token) applyToken(data.token);
      setUser(data.user);
      setAuthModalOpen(false);
      return data.user;
    },
    [applyToken]
  );

  const claimAdmin = useCallback(
    async (payload) => {
      const data = await authApi.claimOrLoginAdmin(payload);
      if (data.token) applyToken(data.token);
      setUser(data.user);
      setAuthModalOpen(false);
      return data.user;
    },
    [applyToken]
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    applyToken('');
    setUser(null);
  }, [applyToken]);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        authToken,
        loading,
        googleConfigured,
        callbackUrl,
        authModalOpen,
        setAuthModalOpen,
        oauthError,
        setOauthError,
        refreshUser,
        startGooglePopup,
        login,
        register,
        claimAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
