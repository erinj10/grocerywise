import React, { createContext, useContext, useEffect, useState } from 'react';
import * as api from '../utils/api';

const KEY = 'admin.user';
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
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem('admin.token') || null;
    } catch (e) { return null; }
  });

  useEffect(() => {
    try {
      if (user) localStorage.setItem(KEY, JSON.stringify(user));
      else localStorage.removeItem(KEY);
    } catch (e) {
      // ignore
    }
  }, [user]);

  // keep token in sync with localStorage
  useEffect(() => {
    try {
      if (token) localStorage.setItem('admin.token', token);
      else localStorage.removeItem('admin.token');
    } catch (e) {}
  }, [token]);

  // respond to storage events so multiple tabs stay in sync
  useEffect(() => {
    const onStorage = (e) => {
      if (!e.key) return;
      if (e.key === KEY) {
        try { setUser(e.newValue ? JSON.parse(e.newValue) : null); } catch { setUser(null); }
      }
      if (e.key === 'admin.token') {
        setToken(e.newValue || null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Verify user authentication on mount if user exists
  useEffect(() => {
    if (user) {
      (async () => {
        try {
          await api.getUserDetails();
        } catch (e) {
          // Token invalid, logout
          setUser(null);
        }
      })();
    }
  }, []);

  const login = (u, { remember = true, token: bearerToken = null } = {}) => {
    setUser(u);
    if (bearerToken) setToken(bearerToken);
    // if remember=false, don't persist token or user in localStorage
    if (!remember) {
      try { localStorage.removeItem(KEY); localStorage.removeItem('admin.token'); } catch (e) {}
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    try { localStorage.removeItem('admin.token'); localStorage.removeItem(KEY); } catch (e) {}
  };

  const isLogin = !!user;

  return (
    <AuthContext.Provider value={{ user, token, setToken, login, logout, isLogin }}>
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
