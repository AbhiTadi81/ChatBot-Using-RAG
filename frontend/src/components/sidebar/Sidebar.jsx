import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useChat } from '../../hooks/useChat';
import { formatTimeAgo } from '../../utils/formatters';
import {
  Sparkles,
  Plus,
  MessageSquare,
  LogOut,
  MoreVertical,
  Trash2,
  Edit2,
  Check,
  X,
  FileText,
  History,
  Database,
  BarChart3,
  Settings
} from 'lucide-react';
import SettingsModal from '../settings/SettingsModal';

const WORKSPACE_NAV_ITEMS = [
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/documents', label: 'Docs', icon: FileText },
  { to: '/history', label: 'History', icon: History },
  { to: '/knowledge', label: 'Corpus', icon: Database },
  { to: '/analytics', label: 'Metrics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings }
];

const Sidebar = ({ mobileOpen, onCloseMobile }) => {
  const { user, logout } = useAuth();
  const {
    conversations,
    currentConversation,
    selectConversation,
    startNewChat,
    renameConversation,
    deleteConversation
  } = useChat();
  const navigate = useNavigate();
  const location = useLocation();

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const menuContainerRef = useRef(null);

  useEffect(() => {
    if (!activeMenuId) return undefined;
    const handleOutsideClick = (e) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target)) {
        setActiveMenuId(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveMenuId(null);
        setEditingId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeMenuId]);

  // Group conversations into RECENT CHATS (last 48 hours), PREVIOUS 7 DAYS, and OLDER
  const now = Date.now();
  const fortyEightHoursAgo = now - 48 * 60 * 60 * 1000;
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

  const recentChats = [];
  const previous7Days = [];
  const olderChats = [];

  conversations.forEach((conv) => {
    const time = new Date(conv.updatedAt || conv.createdAt).getTime();
    if (time >= fortyEightHoursAgo) {
      recentChats.push(conv);
    } else if (time >= sevenDaysAgo) {
      previous7Days.push(conv);
    } else {
      olderChats.push(conv);
    }
  });

  const handleStartRename = (conv, e) => {
    e.stopPropagation();
    setEditingId(conv._id);
    setEditTitle(conv.title || 'New Conversation');
    setActiveMenuId(null);
  };

  const handleSaveRename = (id, e) => {
    if (e) e.stopPropagation();
    if (editTitle.trim()) {
      renameConversation(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleDelete = (id, e) => {
    e.stopPropagation();
    deleteConversation(id);
    setActiveMenuId(null);
  };

  const handleSelect = (id) => {
    selectConversation(id);
    if (!['/chat', '/dashboard'].includes(location.pathname)) {
      navigate('/chat');
    }
    if (onCloseMobile) onCloseMobile();
  };

  const handleNewChat = () => {
    startNewChat(true);
    if (!['/chat', '/dashboard'].includes(location.pathname)) {
      navigate('/chat');
    }
    if (onCloseMobile) onCloseMobile();
  };

  const renderConversationItem = (conv) => {
    const isActive = currentConversation?._id === conv._id && ['/chat', '/dashboard'].includes(location.pathname);
    const isEditing = editingId === conv._id;
    const isMenuOpen = activeMenuId === conv._id;

    return (
      <div
        key={conv._id}
        ref={isMenuOpen ? menuContainerRef : null}
        className={`group relative flex items-center justify-between rounded-control px-2.5 py-2 text-xs transition-all duration-150 cursor-pointer ${
          isActive
            ? 'bg-brand-blueTint text-brand-blue border border-brand-blue/15'
            : 'text-slate-700 hover:bg-slate-50 border border-transparent'
        }`}
        onClick={() => !isEditing && handleSelect(conv._id)}
      >
        {isEditing ? (
          <div className="flex items-center gap-1.5 w-full" onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveRename(conv._id);
                if (e.key === 'Escape') setEditingId(null);
              }}
              aria-label="Rename conversation"
              autoFocus
              className="w-full h-7 bg-white border border-brand-blue/40 rounded-lg px-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-brand-blue/20"
            />
            <button
              type="button"
              onClick={(e) => handleSaveRename(conv._id, e)}
              className="w-7 h-7 flex items-center justify-center text-emerald-600 hover:bg-emerald-50 rounded-md flex-shrink-0"
              aria-label="Save conversation name"
              title="Save"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="w-7 h-7 flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-md flex-shrink-0"
              aria-label="Cancel rename"
              title="Cancel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-2.5 min-w-0 flex-1 pr-1">
              <MessageSquare
                className={`w-3.5 h-3.5 flex-shrink-0 mt-0.5 ${
                  isActive ? 'text-brand-blue' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate leading-snug ${
                    isActive ? 'font-bold text-slate-900' : 'font-medium text-slate-700'
                  }`}
                >
                  {conv.title || 'New Conversation'}
                </p>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {formatTimeAgo(conv.updatedAt || conv.createdAt)} &bull; {conv.status === 'CLOSED' ? 0 : (conv.documentIds?.length || 0)} docs &bull; {conv.messageCount || 0} msgs
                </p>
                {conv.status && conv.status !== 'ACTIVE' && (
                  <span
                    className={`inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${
                      conv.status === 'CLOSED'
                        ? 'bg-slate-100 text-slate-600 border-slate-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {conv.status === 'CLOSED'
                      ? 'Closed'
                      : conv.status === 'CLEANUP_PENDING'
                        ? 'Cleanup Pending'
                        : 'Closing'}
                  </span>
                )}
              </div>
            </div>

            {/* Three-dot actions menu */}
            <div className="relative flex-shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveMenuId(isMenuOpen ? null : conv._id);
                }}
                className={`w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-opacity ${
                  isMenuOpen ? 'opacity-100 bg-slate-200/70 text-slate-800' : 'opacity-80 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100'
                }`}
                aria-label="Conversation options"
                aria-expanded={isMenuOpen}
                title="Options"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {isMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-1 w-32 bg-white border border-brand-iceBorder rounded-control shadow-dropdown z-50 py-1 text-xs"
                  onClick={(e) => e.stopPropagation()}
                  role="menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={(e) => handleStartRename(conv, e)}
                    className="w-full px-3 py-2 flex items-center gap-2 text-slate-700 hover:bg-slate-50 transition-colors text-left font-medium"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>Rename</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={(e) => handleDelete(conv._id, e)}
                    className="w-full px-3 py-2 flex items-center gap-2 text-rose-600 hover:bg-rose-50 transition-colors text-left font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs z-40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-[272px] max-w-[85vw] lg:w-[268px] shrink-0 bg-white border-r border-brand-iceBorder flex flex-col justify-between transition-all duration-200 ease-snappy ${
          mobileOpen ? 'translate-x-0 visible' : '-translate-x-full invisible lg:visible lg:translate-x-0'
        }`}
        aria-label="Workspace navigation and chat history"
      >
        {/* Top Header, New Chat CTA & Workspace Views */}
        <div className="p-3.5 pb-2.5 flex-shrink-0 border-b border-surface-divider">
          <div className="flex items-center justify-between mb-3.5">
            <button
              type="button"
              onClick={() => {
                navigate('/chat');
                if (onCloseMobile) onCloseMobile();
              }}
              className="flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-control bg-brand-blue flex items-center justify-center text-white shadow-button-blue">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="text-base font-black text-slate-900 tracking-tight group-hover:text-brand-blue transition-colors">
                Knowora
              </span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="text-slate-500 hover:text-slate-800 hover:bg-slate-100 w-8 h-8 rounded-lg hidden lg:inline-flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Account profile and settings modal"
                title="Account Settings"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onCloseMobile}
                className="lg:hidden text-slate-500 hover:text-slate-800 hover:bg-slate-100 w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors"
                aria-label="Close sidebar"
                title="Close sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            className="w-full h-10 px-3.5 rounded-control bg-brand-blue hover:bg-brand-blueDark active:scale-[0.98] text-white text-xs font-bold shadow-button-blue flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Chat Session</span>
          </button>

          {/* Workspace Route Navigation */}
          <nav aria-label="Workspace sections" className="grid grid-cols-2 gap-1.5 mt-3">
            {WORKSPACE_NAV_ITEMS.map(({ to, label, icon: Icon }) => {
              const isChatActive =
                to === '/chat' && ['/chat', '/dashboard'].includes(location.pathname);
              return (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => {
                    if (onCloseMobile) onCloseMobile();
                  }}
                  className={({ isActive }) => {
                    const active = isActive || isChatActive;
                    return `h-8 px-2.5 rounded-lg flex items-center gap-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-brand-blueTint text-brand-blue border border-brand-blue/20'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                    }`;
                  }}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Conversation History List */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {conversations.length === 0 ? (
            <div className="py-10 px-3 text-center text-slate-500 text-xs font-medium">
              No previous chats yet. Start a new session.
            </div>
          ) : (
            <>
              {recentChats.length > 0 && (
                <div>
                  <div className="px-2.5 mb-1.5">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Recent Chats
                    </span>
                  </div>
                  <div className="space-y-1">
                    {recentChats.map((conv) => renderConversationItem(conv))}
                  </div>
                </div>
              )}

              {previous7Days.length > 0 && (
                <div>
                  <div className="px-2.5 mb-1.5">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Previous 7 Days
                    </span>
                  </div>
                  <div className="space-y-1">
                    {previous7Days.map((conv) => renderConversationItem(conv))}
                  </div>
                </div>
              )}

              {olderChats.length > 0 && (
                <div>
                  <div className="px-2.5 mb-1.5">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Older
                    </span>
                  </div>
                  <div className="space-y-1">
                    {olderChats.map((conv) => renderConversationItem(conv))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Profile Section */}
        <div className="border-t border-surface-divider p-3 bg-white flex items-center justify-between gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex items-center gap-2.5 min-w-0 p-1.5 rounded-control hover:bg-slate-50 active:bg-slate-100 transition-colors text-left flex-1 cursor-pointer group"
            title="Open Profile & Settings"
          >
            <div className="w-8 h-8 rounded-full bg-brand-blue text-white font-bold text-xs flex items-center justify-center uppercase shadow-2xs flex-shrink-0 group-hover:ring-2 group-hover:ring-brand-blue/25 transition-all">
              {user?.name ? user.name.charAt(0) : 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 truncate leading-tight group-hover:text-brand-blue transition-colors">
                {user?.name || 'User'}
              </p>
              <p className="text-[11px] text-slate-500 truncate leading-tight mt-0.5">
                {user?.email || ''}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={logout}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors flex-shrink-0"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Settings Modal */}
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
};

export default Sidebar;
