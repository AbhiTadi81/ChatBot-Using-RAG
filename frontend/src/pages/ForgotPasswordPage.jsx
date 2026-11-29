import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import Button from '../components/common/Button';
import { authService } from '../services/authService';
import { validateEmail } from '../utils/validation';
import { Mail, ArrowRight, ArrowLeft, AlertCircle } from 'lucide-react';

const ForgotPasswordPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.forgotPassword({ email: email.trim() });
      if (res.success) {
        navigate('/reset-password', {
          state: {
            email: email.trim(),
            feedbackMessage: res.message || 'Verification code sent. Please check your inbox.'
          }
        });
      } else {
        setError(res.message || 'Unable to send verification email. Please try again later.');
      }
    } catch (err) {
      if (err.response?.status === 404 || err.response?.data?.message?.toLowerCase().includes('user not found')) {
        setError('User not found. Please check your email address.');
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
      title="Recover Password"
      subtitle="Enter your work email to receive a secure 4-digit code"
    >
      {error && (
        <div className="mb-5 kw-alert-error" role="alert">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="forgot-email" className="kw-label">
            Registered Work Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder="alex@enterprise.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              required
              className="kw-input pl-10 pr-4"
            />
          </div>
        </div>

        <div className="pt-2">
          <Button type="submit" size="lg" fullWidth loading={loading}>
            {loading ? (
              <span>Sending Reset Code...</span>
            ) : (
              <>
                <span>Send 4-Digit Reset Code</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>
      </form>

      <div className="mt-6 pt-5 border-t border-surface-divider text-center text-xs font-medium">
        <Link to="/login" className="text-slate-600 hover:text-brand-blue inline-flex items-center gap-1.5 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Login</span>
        </Link>
      </div>
    </AuthLayout>
  );
};

export default ForgotPasswordPage;
