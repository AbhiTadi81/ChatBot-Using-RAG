import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import Button from '../components/common/Button';
import { useAuth } from '../hooks/useAuth';
import { validateEmail } from '../utils/validation';
import { Eye, EyeOff, Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';

const LoginPage = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateEmail(formData.email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!formData.password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await login(formData.email.trim(), formData.password);
      if (res.success) {
        navigate('/dashboard');
      } else {
        setError(res.message || 'Login failed. Please check your credentials.');
      }
    } catch (err) {
      if (err.response?.status === 403 && err.response?.data?.isVerified === false) {
        navigate('/verify-otp', {
          state: { email: formData.email.trim() }
        });
        return;
      }
      if (err.response?.status === 401) {
        setError('Invalid email or password.');
        return;
      }
      setError(err.response?.data?.message || err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to your verified knowledge workspace"
    >
      {error && (
        <div className="mb-5 kw-alert-error" role="alert">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="kw-label">
            Work Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              id="login-email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="alex@enterprise.com"
              value={formData.email}
              onChange={handleChange}
              required
              className="kw-input pl-10 pr-4"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="login-password" className="kw-label mb-0">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs text-brand-blue hover:underline font-semibold"
            >
              Forgot Password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              placeholder="••••••••••••"
              value={formData.password}
              onChange={handleChange}
              required
              className="kw-input pl-10 pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="w-9 h-9 rounded-lg flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-brand-blue transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center pt-0.5">
          <input
            id="remember-me"
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="w-4 h-4 rounded border-brand-iceBorder text-brand-blue focus:ring-brand-blue cursor-pointer"
          />
          <label htmlFor="remember-me" className="ml-2 text-xs text-slate-600 font-medium cursor-pointer">
            Remember this session
          </label>
        </div>

        <div className="pt-2">
          <Button type="submit" size="lg" fullWidth loading={loading}>
            {loading ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span>Log In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>
      </form>

      <div className="mt-6 pt-5 border-t border-surface-divider text-center text-xs text-slate-600 font-medium">
        Don&apos;t have an account yet?{' '}
        <Link to="/register" className="text-brand-blue hover:underline font-bold">
          Create Account
        </Link>
      </div>
    </AuthLayout>
  );
};

export default LoginPage;
