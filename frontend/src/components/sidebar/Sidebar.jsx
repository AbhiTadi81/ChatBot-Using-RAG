import React, { useState } from 'react';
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
  X
} from 'lucide-react';
import SettingsModal from '../settings/SettingsModal';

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

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Group conversations into RECENT CHATS (last 48 hours) and PREVIOUS 7 DAYS (older within 7 days), plus OLDER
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
    if (onCloseMobile) onCloseMobile();
  };

  const handleNewChat = () => {
    startNewChat(true);
    if (onCloseMobile) onCloseMobile();
  };

  const renderConversationItem = (conv) => {
    const isActive = currentConversation?._id === conv._id;
    const isEditing = editingId === conv._id;
    const isMenuOpen = activeMenuId === conv._id;

    return (
      <div
        key={conv._id}
        className={`group relative flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition-all duration-150 cursor-pointer ${
          isActive
            ? 'bg-[#EEF4FF] text-[#3730FF]'
            : 'text-slate-700 hover:bg-slate-50'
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
              autoFocus
              className="w-full bg-white border border-[#3730FF]/40 rounded-lg px-2 py-1 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-[#3730FF]"
            />
            <button
              onClick={(e) => handleSaveRename(conv._id, e)}
              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
              title="Save"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setEditingId(null)}
              className="p-1 text-slate-400 hover:bg-slate-100 rounded"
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
                  isActive ? 'text-[#3730FF]' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate leading-snug ${
                    isActive ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'
                  }`}
                >
                  {conv.title || 'New Conversation'}
                </p>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                  {formatTimeAgo(conv.updatedAt || conv.createdAt)} &bull; {conv.documentIds?.length || 0} docs &bull; {conv.messageCount || 0} msgs
                </p>
                {conv.status && conv.status !== 'ACTIVE' && (
                  <span
                    className={`inline-block mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${
                      conv.status === 'CLOSED'
                        ? 'bg-slate-100 text-slate-600 border-slate-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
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

            {/* Three dot actions dropdown */}
            <div className="relative flex-shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveMenuId(isMenuOpen ? null : conv._id);
                }}
                className={`p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-opacity ${
                  isMenuOpen ? 'opacity-100 bg-slate-200/60 text-slate-700' : 'opacity-0 group-hover:opacity-100'
                }`}
                title="Options"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {isMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-1 w-28 bg-white border border-[#E5E7EB] rounded-xl shadow-lg z-50 py-1 text-xs"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={(e) => handleStartRename(conv, e)}
                    className="w-full px-3 py-1.5 flex items-center gap-2 text-slate-700 hover:bg-slate-50 transition-colors text-left"
                  >
                    <Edit2 className="w-3 h-3 text-slate-400" />
                    <span>Rename</span>
                  </button>
                  <button
                    onClick={(e) => handleDelete(conv._id, e)}
                    className="w-full px-3 py-1.5 flex items-center gap-2 text-rose-600 hover:bg-rose-50 transition-colors text-left"
                  >
                    <Trash2 className="w-3 h-3 text-rose-500" />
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
          className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-[260px] bg-white border-r border-[#E5E7EB] flex flex-col justify-between transition-transform duration-200 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top Header & New Chat Button */}
        <div className="p-4 pb-2 flex-shrink-0">
          {/* Logo & Close button on mobile */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#3730FF] flex items-center justify-center text-white shadow-xs">
                <Sparkles className="w-4 h-4 fill-white/10" />
              </div>
              <span className="text-base font-bold text-slate-900 tracking-tight">Knowora</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md hidden lg:inline-flex cursor-pointer"
                title="Workspace settings & profile"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onCloseMobile}
                className="lg:hidden text-slate-400 hover:text-slate-600 p-1"
                title="Close sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* New Chat Button */}
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full py-2.5 px-3.5 rounded-xl bg-[#3730FF] hover:bg-[#2D28E0] active:scale-[0.98] text-white text-xs font-semibold shadow-xs flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>New Chat Session</span>
          </button>
        </div>

        {/* Conversation History List */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
          {conversations.length === 0 ? (
            <div className="py-12 px-3 text-center text-slate-400 text-xs font-normal">
              No previous chats yet. Start a new session.
            </div>
          ) : (
            <>
              {/* Recent Chats Section */}
              {recentChats.length > 0 && (
                <div>
                  <div className="px-2.5 mb-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      RECENT CHATS
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {recentChats.map((conv) => renderConversationItem(conv))}
                  </div>
                </div>
              )}

              {/* Previous 7 Days Section */}
              {previous7Days.length > 0 && (
                <div>
                  <div className="px-2.5 mb-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      PREVIOUS 7 DAYS
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {previous7Days.map((conv) => renderConversationItem(conv))}
                  </div>
                </div>
              )}

              {/* Older Section */}
              {olderChats.length > 0 && (
                <div>
                  <div className="px-2.5 mb-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      OLDER
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {olderChats.map((conv) => renderConversationItem(conv))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Profile Section */}
        <div className="border-t border-[#E5E7EB] p-3.5 bg-white flex items-center justify-between flex-shrink-0">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex items-center gap-2.5 min-w-0 pr-2 p-1.5 -m-1.5 rounded-xl hover:bg-slate-50 active:bg-slate-100 transition-colors text-left flex-1 cursor-pointer group"
            title="Open Profile & Settings"
          >
            <div className="w-8 h-8 rounded-full bg-[#3730FF] text-white font-bold text-xs flex items-center justify-center uppercase shadow-2xs flex-shrink-0 group-hover:ring-2 group-hover:ring-[#3730FF]/30 transition-all">
              {user?.name ? user.name.charAt(0) : 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate leading-tight group-hover:text-[#3730FF] transition-colors">
                {user?.name || 'User'}
              </p>
              <p className="text-[10px] text-slate-400 truncate leading-tight mt-0.5">
                {user?.email || ''}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={logout}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors flex-shrink-0 ml-1"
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
