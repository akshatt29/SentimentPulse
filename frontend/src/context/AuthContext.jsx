import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('sp_token') || '');
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('sp_token')));

  const loadUser = useCallback(async () => {
    const activeToken = localStorage.getItem('sp_token');
    if (!activeToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await authApi.getMe();
      setUser(res.data.data.user);
    } catch {
      localStorage.removeItem('sp_token');
      setToken('');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    const { user: u, token: jwt } = res.data.data;
    localStorage.setItem('sp_token', jwt);
    setToken(jwt);
    setUser(u);
    return u;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    const { user: u, token: jwt } = res.data.data;
    localStorage.setItem('sp_token', jwt);
    setToken(jwt);
    setUser(u);
    return u;
  };

  const logout = async () => {
    try {
      if (localStorage.getItem('sp_token')) {
        await authApi.logout();
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      localStorage.removeItem('sp_token');
      setToken('');
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
        refreshUser: loadUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
