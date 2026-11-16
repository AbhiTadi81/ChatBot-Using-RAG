import api from './api';

export const authService = {
  async register(data) {
    const res = await api.post('/auth/register', data);
    return res.data;
  },

  async verifyOTP({ email, otp }) {
    const res = await api.post('/auth/verify-otp', { email, otp });
    return res.data;
  },

  async resendOTP({ email, purpose = 'verification' }) {
    const res = await api.post('/auth/resend-otp', { email, purpose });
    return res.data;
  },

  async login({ email, password }) {
    const res = await api.post('/auth/login', { email, password });
    return res.data;
  },

  async forgotPassword({ email }) {
    const res = await api.post('/auth/forgot-password', { email });
    return res.data;
  },

  async verifyResetOTP({ email, otp }) {
    const res = await api.post('/auth/verify-reset-otp', { email, otp });
    return res.data;
  },

  async resetPassword({ email, resetToken, newPassword, confirmPassword }) {
    const res = await api.post('/auth/reset-password', {
      email,
      resetToken,
      newPassword,
      confirmPassword
    });
    return res.data;
  },

  async getMe() {
    const res = await api.get('/auth/me');
    return res.data;
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // ignore
    } finally {
      localStorage.removeItem('beyond_token');
      localStorage.removeItem('beyond_user');
    }
  }
};
