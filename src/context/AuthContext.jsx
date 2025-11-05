import React, { createContext, useContext, useEffect, useState } from 'react';
import { useCart } from './CartContext.jsx';

const KEY = 'app.user';
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (user) localStorage.setItem(KEY, JSON.stringify(user));
      else localStorage.removeItem(KEY);
    } catch (e) {
      // ignore
    }
  }, [user]);

  const login = (u, { remember = true } = {}) => {
    setUser(u);
    if (!remember) {
      try { localStorage.removeItem(KEY); } catch (e) {}
    }
  };

  const { clearCart } = useCart();

  const logout = async ({ server = true } = {}) => {
    // Call server to clear cookies / server-side session when requested
    if (server) {
      try {
        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        await fetch(`${base}/api/user/logout`, { method: 'GET', credentials: 'include' });
      } catch (e) {
        // ignore network errors; continue clearing local state
        // console.error('Logout request failed', e);
      }
    }

    try {
      clearCart();
    } catch (e) {
      // ignore
    }

    setUser(null);

    // Clear common app-local storage keys on logout
    try {
      const keysToClear = [
        'app.cart',
        'app.myList',
        'app.saved',
        'wishlist_items',
        'app.pendingVerifyEmail',
        'app.rememberedEmail',
        'app.groceryList',
        KEY,
      ];
      keysToClear.forEach((k) => localStorage.removeItem(k));
    } catch (e) {
      // ignore
    }

    // Emit cross-tab/in-app events to notify other components
    try {
      window.dispatchEvent(new CustomEvent('mylist-updated', { detail: { list: [] } }));
      window.dispatchEvent(new CustomEvent('wishlist-update'));
      window.dispatchEvent(new CustomEvent('grocery-updated', { detail: { groceryList: [] } }));
    } catch (e) {
      // ignore
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export default AuthContext;
