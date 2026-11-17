import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import { authService } from '../services/authService';
import { validateEmail } from '../utils/validation';
import { Mail, ArrowRight, ArrowLeft, Loader2, AlertCircle } from 'lucide-react';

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
        <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5 font-medium">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            Registered Work Email
          </label>
          <div className="relative">
            <Mail className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="email"
              placeholder="alex@enterprise.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              required
              className="w-full bg-brand-ice/60 border border-brand-iceBorder rounded-xl pl-11 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-all font-medium"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-4 py-4 rounded-full bg-brand-blue hover:bg-brand-blueDark text-white font-bold text-sm shadow-pill hover:shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Sending Reset Code...</span>
            </>
          ) : (
            <>
              <span>Send 4-Digit Reset Code</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 text-center text-xs font-medium">
        <Link to="/login" className="text-slate-500 hover:text-brand-blue inline-flex items-center gap-1.5">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Login</span>
        </Link>
      </div>
    </AuthLayout>
  );
};

export default ForgotPasswordPage;
