import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('beyond_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      localStorage.removeItem('beyond_user');
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('beyond_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const savedToken = localStorage.getItem('beyond_token');
      if (savedToken) {
        try {
          const res = await authService.getMe();
          if (res.success && res.data) {
            setUser(res.data);
            localStorage.setItem('beyond_user', JSON.stringify(res.data));
          }
        } catch (e) {
          logout();
        }
      }
      setLoading(false);
    };

    checkAuth();
  }, []);

  const login = async (email, password) => {
    const res = await authService.login({ email, password });
    if (res.success && res.data) {
      setToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem('beyond_token', res.data.token);
      localStorage.setItem('beyond_user', JSON.stringify(res.data.user));
    }
    return res;
  };

  const register = async (data) => {
    return await authService.register(data);
  };

  const verifyOTP = async (email, otp) => {
    const res = await authService.verifyOTP({ email, otp });
    if (res.success && res.data) {
      setToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem('beyond_token', res.data.token);
      localStorage.setItem('beyond_user', JSON.stringify(res.data.user));
    }
    return res;
  };

  const logout = () => {
    authService.logout();
    setToken(null);
    setUser(null);
  };

  const updateUser = (updatedData) => {
    const updated = { ...user, ...updatedData };
    setUser(updated);
    localStorage.setItem('beyond_user', JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user?.isVerified,
        loading,
        login,
        register,
        verifyOTP,
        logout,
        updateUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
