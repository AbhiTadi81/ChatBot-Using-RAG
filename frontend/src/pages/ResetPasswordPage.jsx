import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import OTPInput from '../components/auth/OTPInput';
import Button from '../components/common/Button';
import { authService } from '../services/authService';
import confetti from 'canvas-confetti';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, RotateCcw, ArrowRight } from 'lucide-react';

const ResetPasswordPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const email = location.state?.email || '';

  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState(['', '', '', '']);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState(location.state?.feedbackMessage || 'Verification code sent. Please check your inbox.');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!email) {
      navigate('/forgot-password');
    }
  }, [email, navigate]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const fullOtp = otp.join('');

  const handleVerifyOTP = async (e) => {
    if (e) e.preventDefault();
    if (fullOtp.length !== 4) {
      setError('Please enter the complete 4-digit code.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await authService.verifyResetOTP({ email, otp: fullOtp });
      if (res.success && res.data?.resetToken) {
        setResetToken(res.data.resetToken);
        setStep(2);
      } else {
        setError(res.message || 'Verification failed.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || '';
      if (msg.toLowerCase().includes('expired')) {
        setError('OTP expired. Request a new OTP.');
      } else if (msg.toLowerCase().includes('invalid')) {
        setError('Invalid OTP. Please try again.');
      } else {
        setError(msg || 'Invalid OTP. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.resetPassword({
        email,
        resetToken,
        newPassword,
        confirmPassword
      });

      if (res.success) {
        setSuccess(true);
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 }
        });
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      } else {
        setError(res.message || 'Could not reset password.');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Reset session expired. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    setError('');
    try {
      const res = await authService.resendOTP({ email, purpose: 'password_reset' });
      if (res.success) {
        setCountdown(60);
        setOtp(['', '', '', '']);
        setInfoMessage('Verification code sent. Please check your inbox.');
      } else {
        setError(res.message || 'Unable to send verification email. Please try again later.');
      }
    } catch (err) {
      if (err.response?.status === 404 || err.response?.data?.message?.toLowerCase().includes('user not found')) {
        setError('User not found. Please check your email address.');
      } else {
        setError(err.response?.data?.message || err.message || 'Unable to send verification email. Please try again later.');
      }
    }
  };

  return (
    <AuthLayout
      title={step === 1 ? 'Verify Reset Code' : 'Set New Password'}
      subtitle={
        step === 1
          ? `Enter the 4-digit code sent to ${email}`
          : 'Choose a strong new password for your account'
      }
    >
      {error && (
        <div className="mb-4 kw-alert-error" role="alert">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {infoMessage && !error && step === 1 && (
        <div className="mb-4 kw-alert-info" role="status">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-blue-600" />
          <span>{infoMessage}</span>
        </div>
      )}

      {success ? (
        <div className="text-center py-6 space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Password Updated!</h2>
          <p className="text-xs sm:text-sm text-slate-600 font-medium">
            Your password has been successfully reset. Redirecting to login...
          </p>
        </div>
      ) : step === 1 ? (
        <form onSubmit={handleVerifyOTP}>
          <OTPInput
            value={otp}
            onChange={(val) => {
              setOtp(val);
              if (error) setError('');
            }}
            disabled={loading}
            error={!!error}
          />

          <Button type="submit" size="lg" fullWidth loading={loading} disabled={fullOtp.length !== 4}>
            {loading ? (
              <span>Verifying...</span>
            ) : (
              <>
                <span>Authorize Reset</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>

          <div className="mt-6 pt-4 border-t border-surface-divider flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600 font-medium">
            <span>Didn&apos;t receive it?</span>
            <button
              type="button"
              onClick={handleResend}
              disabled={countdown > 0}
              className={`font-bold flex items-center gap-1.5 py-1 ${
                countdown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-brand-blue hover:underline cursor-pointer'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{countdown > 0 ? `Resend in ${countdown}s` : 'Resend Code'}</span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label htmlFor="reset-new-password" className="kw-label">
              New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                id="reset-new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="••••••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
            <label htmlFor="reset-confirm-password" className="kw-label">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="••••••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="kw-input pl-10 pr-4"
              />
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" size="lg" fullWidth loading={loading}>
              {loading ? (
                <span>Updating Password...</span>
              ) : (
                <>
                  <span>Save New Password</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      <div className="mt-6 pt-5 border-t border-surface-divider text-center text-xs font-medium">
        <Link to="/login" className="text-slate-600 hover:text-brand-blue transition-colors">
          Cancel and return to Login
        </Link>
      </div>
    </AuthLayout>
  );
};

export default ResetPasswordPage;
