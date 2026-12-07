import React, { createContext, useContext, useState } from 'react';
import { api, clearAuthStorage, getAuthStorage, getStoredItem } from '../lib/api';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  branchId?: string;
  branchName?: string;
}

interface AuthContextType {
  user: AdminUser | null;
  loading: boolean;
  login: (email: string, password: string, rememberDevice?: boolean) => Promise<AdminUser>;
  logout: () => Promise<void>;
  updateUser: (partial: Partial<AdminUser>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(() => {
    const saved = getStoredItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(false);

  const login = async (
    email: string,
    password: string,
    rememberDevice = true,
  ): Promise<AdminUser> => {
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password, rememberDevice });
      clearAuthStorage();
      const storage = rememberDevice ? localStorage : sessionStorage;
      storage.setItem('accessToken', res.data.accessToken);
      storage.setItem('refreshToken', res.data.refreshToken);
      storage.setItem('user', JSON.stringify(res.data.user));
      if (rememberDevice) {
        localStorage.setItem('rememberDevice', 'true');
      }
      setUser(res.data.user);
      return res.data.user;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    const refreshToken = getStoredItem('refreshToken');
    if (refreshToken) {
      try {
        await api.post('/auth/logout', { refreshToken });
      } catch {
        // ignore
      }
    }
    clearAuthStorage();
    setUser(null);
  };

  const updateUser = (partial: Partial<AdminUser>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      getAuthStorage().setItem('user', JSON.stringify(next));
      return next;
    });
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
