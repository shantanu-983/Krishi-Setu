import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { getStoredToken, setStoredToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(getStoredToken());
  const [loading, setLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');

  useEffect(() => {
    let active = true;
    async function initAuth() {
      const existingToken = getStoredToken();
      if (existingToken) {
        const res = await api.getMe();
        if (!active) return;
        if (res.ok && res.data) {
          setUser(res.data);
          setSessionNotice('');
        } else if (res.status === 401 || res.status === 403 || res.status === 404) {
          // Token expired, invalid, or account deactivated/removed
          setStoredToken(null);
          setToken(null);
          setUser(null);
          setSessionNotice('expired');
        } else {
          // Preserve token on transient network/5xx outage so page refresh doesn't silently log out
          setSessionNotice('network');
        }
      }
      if (active) setLoading(false);
    }
    initAuth();
    return () => {
      active = false;
    };
  }, []);

  // Automatically clear expired/invalid session on any 401 API response
  useEffect(() => {
    function handleAuthExpired() {
      setStoredToken(null);
      setToken(null);
      setUser(null);
      setSessionNotice('expired');
    }
    window.addEventListener('krishi:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('krishi:auth-expired', handleAuthExpired);
  }, []);

  async function login(phone, password) {
    setSessionNotice('');
    const res = await api.login({ phone, password });
    if (res.ok && res.data?.token && res.data?.user) {
      setStoredToken(res.data.token);
      setToken(res.data.token);
      setUser(res.data.user);
      return { success: true, user: res.data.user };
    }
    return {
      success: false,
      status: res.status,
      error: res.error || 'Login failed. Please verify your credentials.',
    };
  }

  /**
   * Creates a farmer account via backend /auth/register.
   * Note: By default autoLogin=false so users receive DB confirmation and sign in explicitly.
   */
  async function register(userData, options = { autoLogin: false }) {
    setSessionNotice('');
    const safePayload = { ...userData };
    delete safePayload.role; // Never send privilege role from client

    const res = await api.register(safePayload);
    if (res.ok && res.data?.user) {
      if (options.autoLogin && res.data.token) {
        setStoredToken(res.data.token);
        setToken(res.data.token);
        setUser(res.data.user);
      }
      return { success: true, user: res.data.user };
    }
    return {
      success: false,
      status: res.status,
      error: res.error || 'Registration failed.',
    };
  }

  const logout = useCallback(() => {
    api.logout();
    try {
      localStorage.removeItem('krishi_confirmed_decision');
    } catch {
      // Ignore storage failures
    }
    setToken(null);
    setUser(null);
    setSessionNotice('');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('krishi:logout'));
    }
  }, []);

  async function updateProfile(updates) {
    const res = await api.updateProfile(updates);
    if (res.ok && res.data) {
      setUser(res.data);
      return { success: true, user: res.data };
    }
    return { success: false, error: res.error || 'Profile update failed' };
  }

  const value = {
    user,
    token,
    isAuthenticated: Boolean(user),
    loading,
    sessionNotice,
    clearSessionNotice: () => setSessionNotice(''),
    login,
    register,
    logout,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
