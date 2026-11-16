import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import { useChat } from '../hooks/useChat';
import { groupConversationsByDate, formatTimeAgo } from '../utils/formatters';
import {
  MessageSquare,
  Search,
  Trash2,
  Edit2,
  Check,
  X,
  ArrowRight,
  Clock,
  Plus
} from 'lucide-react';

const ChatHistoryPage = () => {
  const {
    conversations,
    selectConversation,
    startNewChat,
    renameConversation,
    deleteConversation
  } = useChat();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  const filtered = conversations.filter((c) =>
    (c.title || 'New Conversation').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const groups = groupConversationsByDate(filtered);

  const handleStartRename = (conv) => {
    setEditingId(conv._id);
    setEditTitle(conv.title);
  };

  const handleSaveRename = (id) => {
    if (editTitle.trim()) {
      renameConversation(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleDelete = (id) => {
    if (window.confirm('Delete this conversation permanently?')) {
      deleteConversation(id);
    }
  };

  const handleOpenConversation = (id) => {
    selectConversation(id);
    navigate('/chat');
  };

  const renderGroup = (title, list) => {
    if (!list || list.length === 0) return null;

    return (
      <div className="mb-8">
        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4 pl-1">
          {title}
        </h4>
        <div className="space-y-3">
          {list.map((conv) => {
            const isEditing = editingId === conv._id;

            return (
              <div
                key={conv._id}
                className="bg-white rounded-2xl p-5 border border-brand-iceBorder shadow-soft-card flex items-center justify-between hover:border-brand-blue/40 transition-all group"
              >
                <div className="flex items-center gap-4 overflow-hidden flex-1 mr-4">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-brand-blue flex items-center justify-center shrink-0 border border-brand-iceBorder">
                    <MessageSquare className="w-5 h-5" />
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(conv._id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="bg-brand-ice border border-brand-blue rounded-xl px-3 py-1.5 text-xs sm:text-sm text-slate-900 font-bold outline-none flex-1"
                      />
                      <button
                        onClick={() => handleSaveRename(conv._id)}
                        className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-hidden">
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {conv.title || 'New Conversation'}
                      </h4>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>Last updated {formatTimeAgo(conv.updatedAt || conv.createdAt)}</span>
                      </p>
                    </div>
                  )}
                </div>

                {!isEditing && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleStartRename(conv)}
                      className="p-2 rounded-xl text-slate-400 hover:text-brand-blue hover:bg-brand-ice transition-colors"
                      title="Rename thread"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(conv._id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete thread"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleOpenConversation(conv._id)}
                      className="px-4 py-2 rounded-full bg-brand-blue text-white text-xs font-bold shadow-pill hover:bg-brand-blueDark flex items-center gap-1.5 transition-colors"
                    >
                      <span>Continue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <AppLayout
      title="Conversation History"
      subtitle="Revisit past document inquiries and AI synthesis sessions"
      actions={
        <button
          onClick={() => {
            startNewChat();
            navigate('/chat');
          }}
          className="px-5 py-2.5 rounded-full bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold shadow-pill flex items-center gap-2"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>New Chat</span>
        </button>
      }
    >
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search conversations across all topics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-brand-iceBorder rounded-2xl pl-11 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-blue shadow-soft-card"
          />
        </div>

        {conversations.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-[32px] border border-brand-iceBorder p-8 shadow-soft-card">
            <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-slate-800">No chat history recorded</h4>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              All queries and assistant responses will be automatically logged and synced here.
            </p>
            <button
              onClick={() => {
                startNewChat();
                navigate('/chat');
              }}
              className="px-6 py-2.5 rounded-full bg-brand-blue text-white text-xs font-bold shadow-pill hover:bg-brand-blueDark"
            >
              Start First Conversation
            </button>
          </div>
        ) : (
          <div>
            {renderGroup('Today', groups.today)}
            {renderGroup('Yesterday', groups.yesterday)}
            {renderGroup('Previous 7 Days', groups.previous7Days)}
            {renderGroup('Older Sessions', groups.older)}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default ChatHistoryPage;
