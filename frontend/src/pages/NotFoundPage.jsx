import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ArrowLeft, Compass, Sparkles } from 'lucide-react';

const NotFoundPage = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-brand-ice flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white border border-brand-iceBorder rounded-modal p-6 sm:p-8 text-center shadow-soft-card space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-brand-blueTint border border-brand-blue/15 text-brand-blue flex items-center justify-center mx-auto">
          <Compass className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-blue bg-brand-blueTint px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            Error 404
          </span>
          <h1 className="font-display text-3xl font-bold text-slate-900">Page not found</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            The route you requested does not exist or may have moved.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            to={isAuthenticated ? '/chat' : '/'}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold shadow-pill transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAuthenticated ? 'Return to Workspace' : 'Back to Home'}</span>
          </Link>
          {!isAuthenticated && (
            <Link
              to="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center h-11 px-6 rounded-full bg-white hover:bg-slate-50 border border-brand-iceBorder text-slate-700 text-xs font-bold transition-all"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
