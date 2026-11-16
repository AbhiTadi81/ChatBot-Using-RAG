import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useChat } from '../../hooks/useChat';
import { groupConversationsByDate } from '../../utils/formatters';
import {
  Sparkles,
  Plus,
  Search,
  MessageSquare,
  FileText,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Trash2,
  Edit2,
  Check,
  X
} from 'lucide-react';

const Sidebar = ({ isCollapsed, onToggle, onOpenUpload, onOpenSettings }) => {
  const { user, logout } = useAuth();
  const {
    conversations,
    currentConversation,
    selectConversation,
    startNewChat,
    renameConversation,
    deleteConversation,
    documents
  } = useChat();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [activeMenuId, setActiveMenuId] = useState(null);

  // Filter conversations
  const filtered = conversations.filter((c) =>
    (c.title || 'New Conversation').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const groups = groupConversationsByDate(filtered);

  const handleStartRename = (conv) => {
    setEditingId(conv._id);
    setEditTitle(conv.title);
    setActiveMenuId(null);
  };

  const handleSaveRename = (id) => {
    if (editTitle.trim()) {
      renameConversation(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleDelete = (id) => {
    if (window.confirm('Delete this conversation?')) {
      deleteConversation(id);
    }
    setActiveMenuId(null);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderConversationGroup = (title, list) => {
    if (!list || list.length === 0) return null;

    return (
      <div className="mb-4">
        <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          {title}
        </div>
        <div className="space-y-1 mt-1">
          {list.map((conv) => {
            const isActive = currentConversation?._id === conv._id;
            const isEditing = editingId === conv._id;

            return (
              <div
                key={conv._id}
                className={`group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium cursor-pointer transition-all ${
                  isActive
                    ? 'bg-[#191B2A] text-white border border-white/10 shadow-sm'
                    : 'text-slate-300 hover:bg-[#191B2A]/60 hover:text-white'
                }`}
                onClick={() => !isEditing && selectConversation(conv._id)}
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
                      className="w-full bg-[#10111B] border border-indigo-500 rounded px-2 py-1 text-xs text-white outline-none"
                    />
                    <button
                      onClick={() => handleSaveRename(conv._id)}
                      className="p-1 hover:text-emerald-400"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="p-1 hover:text-red-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5 overflow-hidden pr-2">
                      <MessageSquare className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                      <span className="truncate">{conv.title || 'New Conversation'}</span>
                    </div>

                    {/* Action Menu button */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(activeMenuId === conv._id ? null : conv._id);
                        }}
                        className={`p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity ${
                          activeMenuId === conv._id ? 'opacity-100' : ''
                        }`}
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>

                      {/* Dropdown */}
                      {activeMenuId === conv._id && (
                        <div
                          className="absolute right-0 top-6 z-30 w-32 rounded-xl bg-[#1c1e30] border border-white/15 p-1.5 shadow-xl space-y-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => handleStartRename(conv)}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-white/5 rounded-lg"
                          >
                            <Edit2 className="w-3 h-3 text-indigo-400" />
                            <span>Rename</span>
                          </button>
                          <button
                            onClick={() => handleDelete(conv._id)}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-500/10 rounded-lg"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <aside
      className={`h-screen bg-[#151624] border-r border-white/10 flex flex-col justify-between transition-all duration-300 relative z-20 ${
        isCollapsed ? 'w-20' : 'w-72 lg:w-80'
      }`}
    >
      {/* Top Header & Actions */}
      <div className="p-4 border-b border-white/10">
        <div className="flex items-center justify-between mb-4">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#5656E8] to-[#704BEB] p-[1.5px] flex-shrink-0">
              <div className="w-full h-full bg-[#151624] rounded-[6.5px] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-indigo-400" />
              </div>
            </div>
            {!isCollapsed && (
              <span className="font-extrabold text-base tracking-tight text-white whitespace-nowrap">
                Knowora
              </span>
            )}
          </Link>

          {/* Collapse Toggle */}
          <button
            onClick={onToggle}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* New Chat Button */}
        <button
          onClick={startNewChat}
          className={`w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#5656E8] to-[#704BEB] hover:from-[#6262f0] hover:to-[#7c59f7] text-white text-xs font-semibold shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 transition-all ${
            isCollapsed ? 'px-0' : ''
          }`}
          title="New Chat"
        >
          <Plus className="w-4 h-4" />
          {!isCollapsed && <span>New Chat</span>}
        </button>

        {/* Manage Documents Button */}
        {!isCollapsed && (
          <button
            onClick={onOpenUpload}
            className="w-full mt-2 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-medium border border-white/10 flex items-center justify-between transition-colors"
          >
            <div className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-indigo-400" />
              <span>Knowledge Base</span>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-bold">
              {documents.length}
            </span>
          </button>
        )}

        {/* Search Input */}
        {!isCollapsed && (
          <div className="mt-3 relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#10111B] border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        )}
      </div>

      {/* Middle: Conversation History grouped by date */}
      <div className="flex-1 overflow-y-auto px-3 py-4 custom-scrollbar">
        {!isCollapsed ? (
          conversations.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No conversations yet.
            </div>
          ) : (
            <>
              {renderConversationGroup('Today', groups.today)}
              {renderConversationGroup('Yesterday', groups.yesterday)}
              {renderConversationGroup('Previous 7 Days', groups.previous7Days)}
              {renderConversationGroup('Older', groups.older)}
            </>
          )
        ) : (
          <div className="space-y-2 text-center">
            {conversations.slice(0, 8).map((c) => (
              <button
                key={c._id}
                onClick={() => selectConversation(c._id)}
                className={`w-10 h-10 rounded-xl mx-auto flex items-center justify-center transition-all ${
                  currentConversation?._id === c._id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
                title={c.title}
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Profile & Settings */}
      <div className="p-3 border-t border-white/10 bg-[#121320]">
        {!isCollapsed ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#5656E8] to-[#704BEB] flex items-center justify-center font-bold text-xs text-white flex-shrink-0">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="overflow-hidden">
                <div className="text-xs font-semibold text-white truncate">
                  {user?.name || 'User'}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {user?.email || ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={onOpenSettings}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white"
                title="Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                onClick={handleLogout}
                className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400"
                title="Log Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#5656E8] to-[#704BEB] flex items-center justify-center font-bold text-xs text-white">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-red-400"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
