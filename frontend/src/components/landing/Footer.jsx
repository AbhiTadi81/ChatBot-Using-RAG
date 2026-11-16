import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Github, Twitter, Linkedin } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-[#0b0c14] border-t border-white/10 pt-16 pb-12 text-slate-400 text-sm">
      <div className="max-w-7xl mx-auto px-6 md:px-12 grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
        {/* Col 1: Brand */}
        <div className="md:col-span-1 space-y-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#5656E8] to-[#704BEB] p-[1.5px]">
              <div className="w-full h-full bg-[#10111B] rounded-[7px] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-indigo-400" />
              </div>
            </div>
            <span className="font-extrabold text-base text-white tracking-tight">
              Knowora
            </span>
          </Link>
          <p className="text-xs text-slate-400 leading-relaxed">
            Beyond Answers, Into Intelligence.
            Smart Retrieval. Smarter Conversations.
          </p>
          <div className="flex items-center gap-3 text-slate-400 pt-2">
            <a href="#" className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center hover:text-white transition-colors">
              <Github className="w-4 h-4" />
            </a>
            <a href="#" className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center hover:text-white transition-colors">
              <Twitter className="w-4 h-4" />
            </a>
            <a href="#" className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center hover:text-white transition-colors">
              <Linkedin className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Col 2: Navigation */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-white uppercase tracking-wider">Navigation</h4>
          <ul className="space-y-2 text-xs">
            <li><a href="#hero" className="hover:text-white transition-colors">Home</a></li>
            <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
            <li><a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a></li>
            <li><a href="#technology" className="hover:text-white transition-colors">Technology Stack</a></li>
          </ul>
        </div>

        {/* Col 3: SaaS Platform */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-white uppercase tracking-wider">Platform</h4>
          <ul className="space-y-2 text-xs">
            <li><Link to="/login" className="hover:text-white transition-colors">User Login</Link></li>
            <li><Link to="/register" className="hover:text-white transition-colors">Create Account</Link></li>
            <li><Link to="/chat" className="hover:text-white transition-colors">AI Chatbot Workspace</Link></li>
            <li><span className="text-indigo-400">FastAPI & Pinecone</span></li>
          </ul>
        </div>

        {/* Col 4: Legal & Security */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-white uppercase tracking-wider">Security & Privacy</h4>
          <ul className="space-y-2 text-xs">
            <li><span className="text-slate-400">Mailjet 4-Digit OTP Verified</span></li>
            <li><span className="text-slate-400">Bcrypt Password Encryption</span></li>
            <li><span className="text-slate-400">JWT Token Security</span></li>
            <li><span className="text-slate-400">&copy; {new Date().getFullYear()} Beyond Intelligence</span></li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 md:px-12 pt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
        <p>&copy; {new Date().getFullYear()} Beyond Intelligence Inc. All rights reserved.</p>
        <div className="flex items-center gap-6">
          <a href="#" className="hover:text-slate-400">Privacy Policy</a>
          <a href="#" className="hover:text-slate-400">Terms of Service</a>
          <a href="#" className="hover:text-slate-400">Security Architecture</a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
