import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import OTPInput from '../components/auth/OTPInput';
import { authService } from '../services/authService';
import confetti from 'canvas-confetti';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, RotateCcw, ArrowRight } from 'lucide-react';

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
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5 font-medium">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {infoMessage && !error && step === 1 && (
        <div className="mb-4 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs flex items-center gap-2.5 font-medium">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-blue-600" />
          <span>{infoMessage}</span>
        </div>
      )}

      {success ? (
        <div className="text-center py-8 space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-8 h-8 animate-pulse" />
          </div>
          <h3 className="font-display text-2xl font-bold text-slate-900">Password Updated!</h3>
          <p className="text-xs text-slate-600 font-medium">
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

          <button
            type="submit"
            disabled={loading || fullOtp.length !== 4}
            className="w-full py-4 rounded-full bg-brand-blue hover:bg-brand-blueDark text-white font-bold text-sm shadow-pill hover:shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying...</span>
              </>
            ) : (
              <>
                <span>Authorize Reset</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="mt-6 pt-4 border-t border-brand-iceBorder flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Didn't receive it?</span>
            <button
              type="button"
              onClick={handleResend}
              disabled={countdown > 0}
              className={`font-bold flex items-center gap-1.5 ${
                countdown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-brand-blue hover:underline'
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
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              New Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="w-full bg-brand-ice/60 border border-brand-iceBorder rounded-xl pl-11 pr-11 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-all font-medium"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-brand-blue"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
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
                <span>Updating Password...</span>
              </>
            ) : (
              <>
                <span>Save New Password</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}

      <div className="mt-6 text-center text-xs font-medium">
        <Link to="/login" className="text-slate-500 hover:text-brand-blue">
          Cancel and return to Login
        </Link>
      </div>
    </AuthLayout>
  );
};

export default ResetPasswordPage;
