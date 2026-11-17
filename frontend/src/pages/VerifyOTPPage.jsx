import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import OTPInput from '../components/auth/OTPInput';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import confetti from 'canvas-confetti';
import { CheckCircle2, AlertCircle, Loader2, RotateCcw, ArrowRight } from 'lucide-react';

const VerifyOTPPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { verifyOTP } = useAuth();

  const email = location.state?.email || '';
  const name = location.state?.name || 'there';

  const [otp, setOtp] = useState(['', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState(location.state?.feedbackMessage || 'Verification code sent. Please check your inbox.');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!email) {
      navigate('/login');
    }
  }, [email, navigate]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const fullOtp = otp.join('');

  const handleVerify = async (e) => {
    if (e) e.preventDefault();
    if (fullOtp.length !== 4) {
      setError('Please enter the complete 4-digit verification code.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await verifyOTP(email, fullOtp);
      if (res.success) {
        setSuccess(true);
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 }
        });
        setTimeout(() => {
          navigate('/dashboard');
        }, 1500);
      } else {
        setError(res.message || 'Verification failed. Please check your code.');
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

  const handleResend = async () => {
    if (countdown > 0 || resending) return;
    setResending(true);
    setError('');

    try {
      const res = await authService.resendOTP({ email, purpose: 'verification' });
      if (res.success) {
        setInfoMessage('Verification code sent. Please check your inbox.');
        setCountdown(60);
        setOtp(['', '', '', '']);
      } else {
        setError(res.message || 'Unable to send verification email. Please try again later.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to send verification email. Please try again later.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Verify Your Email"
      subtitle={`Enter the 4-digit code sent to ${email}`}
    >
      {success ? (
        <div className="text-center py-8 space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-8 h-8 animate-pulse" />
          </div>
          <h3 className="font-display text-2xl font-bold text-slate-900">Email Verified!</h3>
          <p className="text-xs text-slate-600 font-medium">
            Welcome to Knowora. Preparing your AI workspace...
          </p>
          <div className="flex justify-center pt-2">
            <Loader2 className="w-5 h-5 text-brand-blue animate-spin" />
          </div>
        </div>
      ) : (
        <form onSubmit={handleVerify}>
          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5 font-medium">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && !error && (
            <div className="mb-4 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs flex items-center gap-2.5 font-medium">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-blue-600" />
              <span>{infoMessage}</span>
            </div>
          )}

          <div className="text-center mb-2">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              Enter 4-Digit Code
            </span>
          </div>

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
                <span>Verifying Code...</span>
              </>
            ) : (
              <>
                <span>Confirm & Enter Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="mt-6 pt-4 border-t border-brand-iceBorder flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2 font-medium">
            <span>Didn't receive the email?</span>
            <button
              type="button"
              onClick={handleResend}
              disabled={countdown > 0 || resending}
              className={`font-bold flex items-center gap-1.5 ${
                countdown > 0
                  ? 'text-slate-400 cursor-not-allowed'
                  : 'text-brand-blue hover:underline'
              }`}
            >
              <RotateCcw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
              <span>
                {countdown > 0 ? `Resend code in ${countdown}s` : 'Resend Code'}
              </span>
            </button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
};

export default VerifyOTPPage;
