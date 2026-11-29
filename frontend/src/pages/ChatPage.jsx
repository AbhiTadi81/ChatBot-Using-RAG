import React, { useState, useRef, useEffect } from 'react';
import AppLayout from '../layouts/AppLayout';
import WelcomeScreen from '../components/chatbot/WelcomeScreen';
import ChatComposer from '../components/chatbot/ChatComposer';
import MessageItem from '../components/messages/MessageItem';
import CitationDrawer from '../components/messages/CitationDrawer';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';
import ConfirmModal from '../components/common/ConfirmModal';
import { useChat } from '../hooks/useChat';
import { Sparkles, Menu, XCircle, Plus } from 'lucide-react';

const IN_FLIGHT_INGESTION_STATUSES = ['UPLOADED', 'PROCESSING', 'EXTRACTING', 'CHUNKING', 'EMBEDDING', 'INDEXING'];

const ChatPageContent = ({ onToggleMobileSidebar }) => {
  const {
    messages,
    currentConversation,
    documents,
    selectedDocumentIds,
    isStreaming,
    streamingAnswer,
    streamingCitations,
    startNewChat,
    endConversation,
    regenerateMessage,
    loadingHistory
  } = useChat();

  const [activeCitations, setActiveCitations] = useState([]);
  const [citationDrawerOpen, setCitationDrawerOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState('');
  const [endError, setEndError] = useState('');
  const [readyNotice, setReadyNotice] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [endingChat, setEndingChat] = useState(false);

  const messagesEndRef = useRef(null);
  const wasPendingRef = useRef(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingAnswer]);

  const handleOpenCitations = (citations) => {
    setActiveCitations(citations);
    setCitationDrawerOpen(true);
  };

  const handleSelectPrompt = (prompt) => {
    if (isReadOnly) return;
    setSelectedPrompt(prompt);
  };

  const handleEndConversation = () => {
    if (!currentConversation) return;
    setEndError('');
    setConfirmEndOpen(true);
  };

  const handleConfirmEndConversation = async () => {
    if (!currentConversation) return;
    setEndError('');
    setEndingChat(true);
    try {
      await endConversation(currentConversation._id);
      setConfirmEndOpen(false);
    } catch (error) {
      setEndError(error.response?.data?.message || error.message || 'Could not end this chat.');
    } finally {
      setEndingChat(false);
    }
  };

  const isReadOnly = Boolean(currentConversation && currentConversation.status && currentConversation.status !== 'ACTIVE');
  const conversationDocs = (currentConversation && !isReadOnly)
    ? documents.filter((d) => d.conversationId === currentConversation._id)
    : [];
  const hasPendingDocs = conversationDocs.some((d) =>
    IN_FLIGHT_INGESTION_STATUSES.includes(d.ingestionStatus)
  );
  const hasMessages = messages.length > 0 || isStreaming;

  useEffect(() => {
    setReadyNotice(false);
    setSelectedPrompt('');
    wasPendingRef.current = false;
  }, [currentConversation?._id]);

  useEffect(() => {
    if (isReadOnly) {
      setSelectedPrompt('');
    }
  }, [isReadOnly]);

  useEffect(() => {
    if (hasPendingDocs) {
      wasPendingRef.current = true;
      setReadyNotice(false);
    } else if (wasPendingRef.current) {
      wasPendingRef.current = false;
      if (conversationDocs.some((d) => d.ingestionStatus === 'COMPLETED')) {
        setReadyNotice(true);
      }
    }
  }, [hasPendingDocs, conversationDocs]);

  return (
    <div className="bg-white rounded-[22px] sm:rounded-[26px] border border-brand-iceBorder shadow-soft-card flex flex-col flex-1 min-h-0 overflow-hidden relative h-full">
      {/* Workspace Header */}
      <div className="px-4 py-3 sm:px-6 sm:py-3.5 border-b border-surface-divider flex flex-wrap items-center justify-between gap-2.5 flex-shrink-0 bg-white">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 -ml-1 flex-shrink-0 transition-colors"
            aria-label="Open navigation sidebar"
            title="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* AI Sparkle Icon */}
          <div className="w-9 h-9 rounded-control bg-brand-blueTint border border-brand-blue/15 flex items-center justify-center text-brand-blue shadow-2xs flex-shrink-0">
            <Sparkles className="w-4 h-4 stroke-[2.2]" />
          </div>

          {/* Title & Active Conversation Subtitle */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight truncate">
                <span className="sm:hidden">Knowora</span>
                <span className="hidden sm:inline">Knowora Synthesis Engine</span>
              </span>
              <span
                className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0"
                title="Online"
              />
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate max-w-[210px] sm:max-w-md">
              {currentConversation?.title || 'Hybrid RAG active'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {currentConversation && currentConversation.status !== 'ACTIVE' && (
            <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
              {currentConversation.status === 'CLOSED'
                ? 'Read-only history'
                : currentConversation.status === 'CLEANUP_PENDING'
                  ? 'Cleanup pending'
                  : 'Closing chat...'}
            </span>
          )}
          {['ACTIVE', 'CLEANUP_PENDING'].includes(currentConversation?.status) && (
            <button
              type="button"
              onClick={handleEndConversation}
              className="h-8 sm:h-9 inline-flex items-center gap-1.5 rounded-control border border-slate-200 bg-white px-2.5 sm:px-3 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 transition-colors cursor-pointer"
              title={
                currentConversation.status === 'CLEANUP_PENDING'
                  ? 'Retry vector cleanup'
                  : 'End this chat'
              }
            >
              <XCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{currentConversation.status === 'CLEANUP_PENDING' ? 'Retry cleanup' : 'End chat'}</span>
            </button>
          )}
        </div>
        {endError && <p className="w-full text-xs text-rose-600 font-medium" role="alert">{endError}</p>}
      </div>

      {/* Middle Content Area (Welcome Screen or Active Chat Thread) */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col">
        {loadingHistory ? (
          <div className="flex-1 flex items-center justify-center text-slate-400 text-xs py-20 font-medium">
            Loading conversation...
          </div>
        ) : !hasMessages ? (
          isReadOnly ? null : (
            <WelcomeScreen
              onSelectPrompt={handleSelectPrompt}
              selectedPrompt={selectedPrompt}
            />
          )
        ) : (
          <div className="space-y-4 max-w-3xl mx-auto w-full my-auto pb-4">
            {messages.map((msg, idx) => (
              <MessageItem
                key={msg._id || idx}
                message={msg}
                onRegenerate={() => {
                  const lastUserMsg = [...messages]
                    .reverse()
                    .find((m) => m.role === 'user');
                  if (lastUserMsg) regenerateMessage(lastUserMsg.content);
                }}
                onOpenCitations={handleOpenCitations}
              />
            ))}

            {/* Live Streaming Assistant Message */}
            {isStreaming && (
              <MessageItem
                message={{
                  role: 'assistant',
                  content: streamingAnswer,
                  sources: streamingCitations
                }}
                isStreaming={true}
              />
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Fixed Bottom Read-Only Notice + Input aligned to the same container width */}
      <div className="border-t border-surface-divider bg-white flex-shrink-0">
        {isReadOnly && (
          <div className="w-full max-w-4xl mx-auto px-2.5 sm:px-4 pt-2.5">
            <div
              className="mb-1.5 px-3.5 py-2.5 rounded-card border border-amber-200 bg-amber-50/90 flex flex-wrap items-center justify-between gap-2.5 text-xs"
              role="status"
            >
              <p className="font-semibold text-amber-900 min-w-0 flex-1">
                This conversation has ended. Create a new chat to continue.
              </p>
              <button
                type="button"
                onClick={() => startNewChat(true)}
                className="h-9 inline-flex items-center gap-1.5 rounded-control bg-brand-blue hover:bg-brand-blueDark text-white px-3.5 text-xs font-bold shadow-button-blue flex-shrink-0 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Start New Chat</span>
              </button>
            </div>
          </div>
        )}
        <ChatComposer
          value={selectedPrompt}
          onChange={setSelectedPrompt}
          onOpenUpload={() => setUploadModalOpen(true)}
          disabled={isReadOnly}
          readOnly={isReadOnly}
          pendingProcessing={hasPendingDocs}
          conversationDocs={conversationDocs}
          readyNotice={readyNotice}
          onDismissReady={() => setReadyNotice(false)}
        />
      </div>

      {/* Document Upload Modal */}
      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
      />

      {/* Source Citation Drawer */}
      <CitationDrawer
        isOpen={citationDrawerOpen}
        onClose={() => setCitationDrawerOpen(false)}
        citations={activeCitations}
      />

      {/* End Chat Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmEndOpen}
        title="End this chat?"
        message="This conversation will become read-only and remain in your history, while its indexed vectors are cleaned up."
        keepLabel="Keep"
        confirmLabel="End Chat"
        confirmingLabel="Ending..."
        variant="warning"
        loading={endingChat}
        error={endError}
        onCancel={() => {
          if (!endingChat) {
            setConfirmEndOpen(false);
            setEndError('');
          }
        }}
        onConfirm={handleConfirmEndConversation}
      />
    </div>
  );
};

const ChatPage = () => {
  return (
    <AppLayout>
      <ChatPageContent />
    </AppLayout>
  );
};

export default ChatPage;
