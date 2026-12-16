import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authRequest, clearToken, getToken, saveToken } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('subtrack:unauthorized', handleUnauthorized);
    const token = getToken();
    if (!token) {
      setLoading(false);
      return () => window.removeEventListener('subtrack:unauthorized', handleUnauthorized);
    }
    authRequest('/me', { token })
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => clearToken())
      .finally(() => setLoading(false));
    return () => window.removeEventListener('subtrack:unauthorized', handleUnauthorized);
  }, []);

  const authenticate = useCallback(async (mode, values) => {
    const { token, user: authenticatedUser } = await authRequest(`/${mode}`, {
      method: 'POST',
      body: JSON.stringify(values),
    });
    saveToken(token);
    setUser(authenticatedUser);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, authenticate, logout }), [user, loading, authenticate, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}