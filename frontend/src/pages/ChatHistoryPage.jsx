import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import Button from '../components/common/Button';
import ConfirmModal from '../components/common/ConfirmModal';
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
  const [convToDelete, setConvToDelete] = useState(null);
  const [deletingConv, setDeletingConv] = useState(false);

  const filtered = conversations.filter((c) =>
    (c.title || 'New Conversation').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const groups = groupConversationsByDate(filtered);

  const handleStartRename = (conv) => {
    setEditingId(conv._id);
    setEditTitle(conv.title || 'New Conversation');
  };

  const handleSaveRename = (id) => {
    if (editTitle.trim()) {
      renameConversation(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleOpenConversation = (id) => {
    selectConversation(id);
    navigate('/chat');
  };

  const renderGroup = (title, list) => {
    if (!list || list.length === 0) return null;

    return (
      <div className="mb-7">
        <h2 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-3 pl-1 flex items-center gap-2">
          <span>{title}</span>
          <span className="w-1.5 h-1.5 rounded-full bg-slate-300" aria-hidden="true"></span>
          <span className="text-slate-500 font-medium lowercase">
            ({list.length} thread{list.length !== 1 ? 's' : ''})
          </span>
        </h2>
        <div className="space-y-3">
          {list.map((conv) => {
            const isEditing = editingId === conv._id;
            const isClosed = conv.status && conv.status !== 'ACTIVE';

            return (
              <div
                key={conv._id}
                className="kw-card-interactive p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3.5 overflow-hidden flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-control bg-brand-blueTint text-brand-blue flex items-center justify-center shrink-0 border border-brand-blue/15 shadow-2xs">
                    <MessageSquare className="w-4 h-4 stroke-[2.2]" />
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(conv._id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        aria-label="Edit conversation title"
                        autoFocus
                        className="kw-input h-9 text-xs sm:text-sm font-bold flex-1 min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveRename(conv._id)}
                        aria-label="Save title"
                        className="w-9 h-9 rounded-lg flex items-center justify-center bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors flex-shrink-0"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel rename"
                        className="w-9 h-9 rounded-lg flex items-center justify-center bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors flex-shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 truncate group-hover:text-brand-blue transition-colors">
                          {conv.title || 'New Conversation'}
                        </h3>
                        {isClosed && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 flex-shrink-0">
                            {conv.status === 'CLOSED' ? 'Closed' : conv.status}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-medium flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>Updated {formatTimeAgo(conv.updatedAt || conv.createdAt)}</span>
                        </span>
                        <span>&bull;</span>
                        <span>{conv.status === 'CLOSED' ? 0 : (conv.documentIds?.length || 0)} docs</span>
                        <span>&bull;</span>
                        <span>{conv.messageCount || 0} msgs</span>
                      </p>
                    </div>
                  )}
                </div>

                {!isEditing && (
                  <div className="flex items-center justify-end gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartRename(conv)}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-brand-blue hover:bg-brand-blueTint transition-colors cursor-pointer"
                      aria-label="Rename conversation"
                      title="Rename thread"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConvToDelete(conv)}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      aria-label="Delete conversation"
                      title="Delete thread"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenConversation(conv._id)}
                    >
                      <span>{isClosed ? 'View' : 'Resume'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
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
      title="Chat History"
      subtitle="Search, rename, and resume prior enterprise synthesis sessions"
      actions={
        <Button
          variant="primary"
          size="md"
          onClick={() => {
            startNewChat(true);
            navigate('/chat');
          }}
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New Chat</span>
        </Button>
      }
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            aria-label="Search conversations"
            placeholder="Search conversations across all topics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="kw-input pl-10 pr-4 bg-white"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-14 sm:py-20 bg-white rounded-modal border border-brand-iceBorder p-6 sm:p-8 shadow-soft-card">
            <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h2 className="text-sm font-bold text-slate-900">
              {searchQuery ? 'No matching conversations' : 'No chat history recorded'}
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              {searchQuery
                ? 'Try searching with a different keyword.'
                : 'Your conversations and verified answers will appear here.'}
            </p>
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                startNewChat(true);
                navigate('/chat');
              }}
            >
              <Plus className="w-4 h-4" />
              <span>Start New Conversation</span>
            </Button>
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

      <ConfirmModal
        isOpen={Boolean(convToDelete)}
        title="Delete conversation?"
        message={`Permanently delete "${convToDelete?.title || 'New Conversation'}" and its message history?`}
        keepLabel="Keep"
        confirmLabel="Delete"
        confirmingLabel="Deleting..."
        loading={deletingConv}
        onCancel={() => {
          if (!deletingConv) setConvToDelete(null);
        }}
        onConfirm={async () => {
          if (!convToDelete) return;
          setDeletingConv(true);
          try {
            await deleteConversation(convToDelete._id);
            setConvToDelete(null);
          } finally {
            setDeletingConv(false);
          }
        }}
      />
    </AppLayout>
  );
};

export default ChatHistoryPage;
