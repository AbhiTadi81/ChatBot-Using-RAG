import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import Button from '../components/common/Button';
import { useAuth } from '../hooks/useAuth';
import { validateEmail } from '../utils/validation';
import { Eye, EyeOff, Lock, Mail, User, ArrowRight, AlertCircle } from 'lucide-react';

const RegisterPage = () => {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim()) {
      setError('Please provide your full name.');
      return;
    }
    if (!validateEmail(formData.email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await register(formData);
      if (res.success) {
        navigate('/verify-otp', {
          state: {
            email: formData.email.trim(),
            name: formData.name.trim(),
            feedbackMessage: res.message || 'Verification code sent. Please check your inbox.'
          }
        });
      } else {
        setError(res.message || 'Unable to send verification email. Please try again later.');
      }
    } catch (err) {
      if (err.response?.status === 409 || err.response?.data?.message?.toLowerCase().includes('already exists')) {
        setError('An account with this email already exists. Please log in.');
      } else if (err.response?.status === 503) {
        setError('Unable to send verification email. Please try again later.');
      } else {
        setError(err.response?.data?.message || err.message || 'Unable to send verification email. Please try again later.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create Account"
      subtitle="Start exploring your documents with verified intelligence"
    >
      {error && (
        <div className="mb-5 kw-alert-error" role="alert">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="register-name" className="kw-label">
            Full Name
          </label>
          <div className="relative">
            <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              id="register-name"
              type="text"
              name="name"
              autoComplete="name"
              placeholder="Alex Morgan"
              value={formData.name}
              onChange={handleChange}
              required
              className="kw-input pl-10 pr-4"
            />
          </div>
        </div>

        <div>
          <label htmlFor="register-email" className="kw-label">
            Work Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              id="register-email"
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
          <label htmlFor="register-password" className="kw-label">
            Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="new-password"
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

        <div>
          <label htmlFor="register-confirm" className="kw-label">
            Confirm Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              id="register-confirm"
              type={showPassword ? 'text' : 'password'}
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="••••••••••••"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              className="kw-input pl-10 pr-4"
            />
          </div>
        </div>

        <div className="pt-2">
          <Button type="submit" size="lg" fullWidth loading={loading}>
            {loading ? (
              <span>Sending Verification Code...</span>
            ) : (
              <>
                <span>Create Account &amp; Verify</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>
      </form>

      <div className="mt-6 pt-5 border-t border-surface-divider text-center text-xs text-slate-600 font-medium">
        Already have an account?{' '}
        <Link to="/login" className="text-brand-blue hover:underline font-bold">
          Log In
        </Link>
      </div>
    </AuthLayout>
  );
};

export default RegisterPage;
