import React, { useState, useRef, useEffect } from 'react';
import AppLayout from '../layouts/AppLayout';
import WelcomeScreen from '../components/chatbot/WelcomeScreen';
import ChatComposer from '../components/chatbot/ChatComposer';
import MessageItem from '../components/messages/MessageItem';
import CitationDrawer from '../components/messages/CitationDrawer';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';
import ConfirmModal from '../components/common/ConfirmModal';
import { useChat } from '../hooks/useChat';
import { documentService } from '../services/documentService';
import { Sparkles, Menu, XCircle, Plus, FileText, Download } from 'lucide-react';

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
  const conversationDocs = currentConversation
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
    <div className="bg-white rounded-[24px] sm:rounded-[28px] border border-[#D9EAF7] shadow-sm flex flex-col flex-1 overflow-hidden relative h-full">
      {/* Header matching Reference Image 1 */}
      <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-b border-[#EDF4FA] flex flex-wrap items-center justify-between gap-2 flex-shrink-0 bg-white">
        <div className="flex items-center gap-3">
          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="lg:hidden text-slate-500 hover:text-slate-800 p-1 -ml-1 rounded-lg"
            title="Open chats"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* AI Sparkle Icon in rounded square */}
          <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] border border-[#3730FF]/15 flex items-center justify-center text-[#3730FF] shadow-2xs">
            <Sparkles className="w-4 h-4 fill-[#3730FF]/10 stroke-[2.2]" />
          </div>

          {/* Title & Subtitle */}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight">
                Knowora Synthesis Engine
              </span>
              <span className="w-2 h-2 rounded-full bg-[#10B981]"></span>
            </div>
            <p className="text-[11px] text-slate-400 font-normal truncate max-w-[240px] sm:max-w-md">
              {currentConversation?.title || 'Deterministic RAG active'}
            </p>
          </div>
        </div>
          <div className="flex items-center gap-2">
            {currentConversation && currentConversation.status !== 'ACTIVE' && (
              <span className="text-[10px] sm:text-xs font-semibold text-slate-500">
                {currentConversation.status === 'CLOSED'
                  ? 'Read-only history'
                  : currentConversation.status === 'CLEANUP_PENDING'
                    ? 'Cleanup pending'
                    : 'Closing chat…'}
              </span>
            )}
            {['ACTIVE', 'CLEANUP_PENDING'].includes(currentConversation?.status) && (
              <button
                type="button"
                onClick={handleEndConversation}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] sm:text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-rose-600"
                title={
                  currentConversation.status === 'CLEANUP_PENDING'
                    ? 'Retry vector cleanup'
                    : 'End this chat'
                }
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{currentConversation.status === 'CLEANUP_PENDING' ? 'Retry cleanup' : 'End chat'}</span>
              </button>
            )}
          </div>
        {endError && <p className="w-full text-xs text-rose-600" role="alert">{endError}</p>}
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
      <div className="border-t border-[#EDF4FA] bg-white flex-shrink-0">
        {isReadOnly && (
          <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 pt-2.5">
            <div
              className="mb-1.5 px-3.5 py-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 flex flex-wrap items-center justify-between gap-2.5 text-xs"
              role="status"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <p className="font-semibold text-amber-900">
                  This conversation has ended. Create a new chat to continue.
                </p>
                {conversationDocs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {conversationDocs.map((doc) => (
                      <button
                        key={doc._id}
                        type="button"
                        onClick={() =>
                          documentService.openDocument(doc._id, doc.originalName || doc.filename, true)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-amber-200 text-slate-700 hover:text-brand-blue text-[11px] font-medium shadow-2xs"
                        title="Download archived PDF"
                      >
                        <FileText className="w-3 h-3 text-rose-500 flex-shrink-0" />
                        <span className="truncate max-w-[160px]">{doc.originalName || doc.filename}</span>
                        <Download className="w-3 h-3 flex-shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => startNewChat(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3730FF] hover:bg-[#2D28E0] text-white px-3.5 py-2 text-xs font-bold shadow-xs flex-shrink-0 cursor-pointer transition-colors"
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
