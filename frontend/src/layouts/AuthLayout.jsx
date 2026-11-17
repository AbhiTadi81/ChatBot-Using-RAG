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
          <Link to="/" className="inline-flex items-center group">
            <span className="text-3xl font-black tracking-tight text-brand-blue hover:opacity-90 transition-opacity">
              Knowora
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
      </div>
    </div>
  );
};

export default AuthLayout;
