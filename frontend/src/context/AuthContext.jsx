import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = async () => {
    try {
      console.log(`[Auth] Checking session...`);
      const data = await api.get('/api/auth/me');
      
      if (data.success) {
        console.log(`[Auth] Logged in as: ${data.user.phone} (${data.user.role})`);
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch (err) {
      console.warn('[Auth] Session check failed:', err.error || err.message);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMe();

    // Listen for global unauthorized events emitted by apiClient
    const handleUnauthorized = () => {
      console.warn('[Auth] Global unauthorized event captured. Logging out.');
      setUser(null);
    };

    window.addEventListener('api:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('api:unauthorized', handleUnauthorized);
  }, []);

  const login = (userData) => {
    setUser(userData);
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (err) {
      console.error('Logout failed', err);
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, fetchMe }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
