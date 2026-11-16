import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Menu, X, ArrowRight } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-[#10111B]/80 backdrop-blur-xl border-b border-white/10 py-3 shadow-2xl shadow-indigo-950/30'
          : 'bg-transparent py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 md:px-12 flex items-center justify-between">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#5656E8] via-[#704BEB] to-[#4263FF] p-[1.5px] shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition-transform duration-300">
            <div className="w-full h-full bg-[#10111B] rounded-[10px] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-indigo-400 group-hover:rotate-12 transition-transform" />
            </div>
          </div>
          <div>
            <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-indigo-100 to-indigo-300 bg-clip-text text-transparent">
              Knowora
            </span>
            <span className="hidden sm:inline-block text-[10px] tracking-widest uppercase ml-2 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-medium">
              SaaS RAG
            </span>
          </div>
        </Link>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
          <a href="#hero" className="hover:text-white hover:text-indigo-300 transition-colors">
            Home
          </a>
          <a href="#features" className="hover:text-white hover:text-indigo-300 transition-colors">
            Features
          </a>
          <a href="#how-it-works" className="hover:text-white hover:text-indigo-300 transition-colors">
            How It Works
          </a>
          <a href="#technology" className="hover:text-white hover:text-indigo-300 transition-colors">
            Technology
          </a>
          <a href="#about" className="hover:text-white hover:text-indigo-300 transition-colors">
            About
          </a>
        </nav>

        {/* Right CTA / Auth */}
        <div className="hidden md:flex items-center gap-4">
          {isAuthenticated ? (
            <Link
              to="/chat"
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#5656E8] to-[#704BEB] hover:from-[#6565f0] hover:to-[#7f5cf5] text-white text-sm font-semibold shadow-lg shadow-indigo-500/30 flex items-center gap-2 group transition-all"
            >
              <span>Workspace</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="px-5 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
              >
                Log In
              </Link>
              <Link
                to="/register"
                className="glass-pill-btn px-6 py-2.5 rounded-full text-white text-sm font-semibold tracking-wide flex items-center gap-2 group"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-indigo-300" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Hamburger */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden text-slate-300 hover:text-white p-2 rounded-lg bg-white/5"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#10111B]/95 backdrop-blur-2xl border-b border-white/10 px-6 py-6 space-y-4">
          <nav className="flex flex-col space-y-3 text-base font-medium text-slate-300">
            <a
              href="#hero"
              onClick={() => setMobileMenuOpen(false)}
              className="hover:text-white"
            >
              Home
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="hover:text-white"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="hover:text-white"
            >
              How It Works
            </a>
            <a
              href="#technology"
              onClick={() => setMobileMenuOpen(false)}
              className="hover:text-white"
            >
              Technology
            </a>
          </nav>
          <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
            {isAuthenticated ? (
              <Link
                to="/chat"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#5656E8] to-[#704BEB] text-center font-semibold text-white"
              >
                Launch Workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="w-full py-2.5 text-center text-sm font-medium text-slate-300 border border-white/10 rounded-xl"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="w-full py-2.5 text-center text-sm font-semibold text-white bg-gradient-to-r from-[#5656E8] to-[#704BEB] rounded-xl shadow-lg shadow-indigo-500/25"
                >
                  Get Started Free
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
