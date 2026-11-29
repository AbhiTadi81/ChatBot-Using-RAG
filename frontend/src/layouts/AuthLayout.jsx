import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

const AuthLayout = ({ children, title, subtitle }) => {
  return (
    <div className="min-h-[100dvh] bg-brand-ice flex flex-col justify-center items-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Decorative background glow */}
      <div
        aria-hidden="true"
        className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] max-w-[95vw] h-[360px] bg-blue-200/40 rounded-full blur-3xl pointer-events-none"
      />

      <div className="w-full max-w-md relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-6 sm:mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 group"
            aria-label="Knowora Home"
          >
            <span className="w-8 h-8 rounded-xl bg-brand-blue text-white flex items-center justify-center shadow-button-blue">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="text-2xl sm:text-3xl font-black tracking-tight text-brand-blue group-hover:opacity-90 transition-opacity">
              Knowora
            </span>
          </Link>

          {title && (
            <h1 className="mt-4 sm:mt-5 font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {title}
            </h1>
          )}
          {subtitle && (
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed break-words">
              {subtitle}
            </p>
          )}
        </div>

        {/* Card Container */}
        <div className="rounded-[24px] sm:rounded-modal bg-white border border-brand-iceBorder p-5 sm:p-8 shadow-soft-card">
          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
