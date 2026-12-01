import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

/**
 * AuthProvider manages user session state, Google OAuth popup login,
 * preview credential authentication, and role checks ('customer' | 'admin').
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);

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
        refreshUser();
        setAuthModalOpen(false);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [refreshUser]);

  const startGooglePopup = useCallback(async () => {
    const data = await authApi.getGoogleUrl();
    if (!data.configured || !data.url) {
      return { configured: false, callbackUrl: data.callbackUrl };
    }
    const popup = window.open(data.url, 'snks_google_oauth', 'width=520,height=640');
    if (!popup) {
      throw new Error('Popup was blocked by your browser. Please allow popups and try again.');
    }
    return { configured: true };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    setUser(data.user);
    setAuthModalOpen(false);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    setUser(data.user);
    setAuthModalOpen(false);
    return data.user;
  }, []);

  const claimAdmin = useCallback(async (payload) => {
    const data = await authApi.claimOrLoginAdmin(payload);
    setUser(data.user);
    setAuthModalOpen(false);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        googleConfigured,
        callbackUrl,
        authModalOpen,
        setAuthModalOpen,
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
