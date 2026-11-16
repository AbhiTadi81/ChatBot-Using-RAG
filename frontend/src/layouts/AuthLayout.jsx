import React from 'react';
import { Link } from 'react-router-dom';

const AuthLayout = ({ children, title, subtitle }) => {
  return (
    <div className="min-h-screen bg-brand-ice flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Decorative background blur elements */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-blue-200/40 rounded-full blur-3xl pointer-events-none -z-10"></div>

      <div className="w-full max-w-md relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-2xl bg-brand-blue flex items-center justify-center text-white shadow-md shadow-brand-blue/30 group-hover:scale-105 transition-transform duration-300">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 24 24">
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 14a4 4 0 1 1 4-4 4 4 0 0 1-4 4z"></path>
                <path d="M12 6v2m0 8v2M6 12H4m16 0h-2"></path>
              </svg>
            </div>
            <span className="text-2xl font-extrabold tracking-tight text-brand-blue flex items-center gap-1">
              BEYOND <span className="text-slate-900 font-bold">AI</span>
            </span>
          </Link>

          {title && (
            <h2 className="mt-5 font-display text-3xl font-bold text-slate-900 tracking-tight">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="mt-2 text-sm text-slate-600 font-medium">
              {subtitle}
            </p>
          )}
        </div>

        {/* Card Container */}
        <div className="rounded-[32px] bg-white border border-brand-iceBorder p-8 shadow-soft-card">
          {children}
        </div>

        {/* Bottom Tagline */}
        <div className="mt-8 text-center text-xs text-slate-500 font-medium">
          <p>Beyond Answers, Into Verified Intelligence.</p>
          <p className="mt-1">Protected with Mailjet 4-Digit OTP & Bcrypt Encryption.</p>
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
