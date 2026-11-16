import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useChat } from '../hooks/useChat';
import {
  MessageSquare,
  LayoutDashboard,
  FileText,
  Layers,
  History,
  BarChart3,
  Settings,
  LogOut,
  Plus,
  UploadCloud,
  Menu,
  X,
  ChevronRight,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';

const navItems = [
  { name: 'AI Chat', path: '/chat', icon: MessageSquare },
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Knowledge Base', path: '/knowledge', icon: Layers },
  { name: 'Documents', path: '/documents', icon: FileText },
  { name: 'Chat History', path: '/history', icon: History },
  { name: 'Analytics', path: '/analytics', icon: BarChart3 },
  { name: 'Settings', path: '/settings', icon: Settings },
];

const AppLayout = ({ children, title, subtitle, actions }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { documents, startNewChat } = useChat();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleNewChat = () => {
    startNewChat();
    navigate('/chat');
  };

  return (
    <div className="min-h-screen bg-brand-ice flex text-slate-800 font-sans antialiased selection:bg-brand-lime selection:text-brand-blue">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-brand-iceBorder flex-col justify-between h-screen sticky top-0 z-30">
        <div>
          {/* Brand Header */}
          <div className="h-20 px-6 border-b border-brand-iceBorder flex items-center justify-between">
            <Link to="/dashboard" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-2xl bg-brand-blue flex items-center justify-center text-white shadow-md shadow-brand-blue/30 group-hover:scale-105 transition-transform duration-300">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 14a4 4 0 1 1 4-4 4 4 0 0 1-4 4z"></path>
                  <path d="M12 6v2m0 8v2M6 12H4m16 0h-2"></path>
                </svg>
              </div>
              <span className="text-xl font-extrabold tracking-tight text-brand-blue flex items-center gap-1">
                BEYOND <span className="text-slate-900 font-bold">AI</span>
              </span>
            </Link>
          </div>

          {/* Quick New Chat Button */}
          <div className="p-4">
            <button
              onClick={handleNewChat}
              className="w-full py-3 px-4 rounded-full bg-brand-blue hover:bg-brand-blueDark text-white text-sm font-bold shadow-pill hover:shadow-lg flex items-center justify-center gap-2 transition-all duration-200"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>New Chat Session</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-blue-50 text-brand-blue border border-brand-blue/20 shadow-2xs'
                      : 'text-slate-600 hover:text-brand-blue hover:bg-brand-ice/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-brand-blue' : 'text-slate-400'}`} />
                    <span>{item.name}</span>
                  </div>
                  {item.path === '/documents' && documents.length > 0 && (
                    <span className="bg-brand-lime text-slate-900 font-bold text-[10px] px-2 py-0.5 rounded-full">
                      {documents.length}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Profile & Status */}
        <div className="p-4 border-t border-brand-iceBorder bg-brand-ice/30">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-9 h-9 rounded-full bg-brand-blue/10 border border-brand-blue/20 text-brand-blue font-bold text-sm flex items-center justify-center flex-shrink-0">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="overflow-hidden">
                <div className="text-xs font-bold text-slate-900 truncate">{user?.name || 'User'}</div>
                <div className="text-[10px] text-slate-500 truncate">{user?.email}</div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium pt-2 border-t border-brand-iceBorder/60">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 status-pulse"></span>
              Pinecone RAG Active
            </span>
            <span className="font-bold text-slate-700">v2.0</span>
          </div>
        </div>
      </aside>

      {/* Main View Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="h-20 bg-white border-b border-brand-iceBorder px-6 lg:px-10 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-brand-blue hover:bg-brand-ice"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                {title || 'Knowora Workspace'}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-500 font-medium hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Right Header Quick Controls */}
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-3 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
              Grounded Model Online
            </span>

            <button
              onClick={() => setUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-brand-iceBorder bg-brand-ice/60 hover:bg-brand-ice text-slate-700 hover:text-brand-blue text-xs font-bold transition-colors shadow-2xs"
            >
              <UploadCloud className="w-3.5 h-3.5 text-brand-blue" />
              <span>Upload PDF</span>
            </button>

            {actions}
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 p-6 lg:p-10 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 bg-white flex flex-col justify-between h-full shadow-2xl">
            <div>
              <div className="h-20 px-6 border-b border-brand-iceBorder flex items-center justify-between">
                <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-brand-blue flex items-center justify-center text-white font-bold">
                    B
                  </div>
                  <span className="text-lg font-extrabold text-brand-blue">
                    BEYOND <span className="text-slate-900 font-bold">AI</span>
                  </span>
                </Link>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4">
                <button
                  onClick={() => {
                    handleNewChat();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-3 rounded-full bg-brand-blue text-white text-xs font-bold shadow-pill"
                >
                  New Chat Session
                </button>
              </div>

              <nav className="px-3 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold ${
                        isActive
                          ? 'bg-blue-50 text-brand-blue border border-brand-blue/20'
                          : 'text-slate-600 hover:bg-brand-ice'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="p-4 border-t border-brand-iceBorder">
              <button
                onClick={handleLogout}
                className="w-full py-2.5 rounded-xl border border-rose-200 text-rose-600 font-bold text-xs flex items-center justify-center gap-2 hover:bg-rose-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Document Modal */}
      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
      />
    </div>
  );
};

export default AppLayout;
