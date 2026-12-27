import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  const loadMe = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      setStoredToken(null);
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const updateProfile = useCallback(async (patch) => {
    const { data } = await api.put('/auth/profile', patch);
    setUser(data.user);
    return data.user;
  }, []);

  const startDemo = useCallback(async () => {
    if (user && !user.isDemoUser) {
      return { blockedByRegularUser: true, user };
    }
    const { data } = await api.post('/auth/demo');
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return { blockedByRegularUser: false, user: data.user };
  }, [user]);

  const exitDemo = useCallback(async () => {
    if (!user?.isDemoUser) {
      return false;
    }
    await api.delete('/auth/demo').catch(() => {});
    setStoredToken(null);
    setToken(null);
    setUser(null);
    return true;
  }, [user]);

  const logout = useCallback(() => {
    if (user?.isDemoUser) {
      void api.delete('/auth/demo').catch(() => {});
    }
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user),
        isDemoMode: Boolean(user?.isDemoUser),
        login,
        register,
        startDemo,
        exitDemo,
        updateProfile,
        logout,
        refreshUser: loadMe,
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
