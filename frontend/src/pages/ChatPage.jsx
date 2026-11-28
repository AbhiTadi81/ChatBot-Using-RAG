import React, { useState, useRef, useEffect } from 'react';
import AppLayout from '../layouts/AppLayout';
import WelcomeScreen from '../components/chatbot/WelcomeScreen';
import ChatComposer from '../components/chatbot/ChatComposer';
import MessageItem from '../components/messages/MessageItem';
import CitationDrawer from '../components/messages/CitationDrawer';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';
import { useChat } from '../hooks/useChat';
import { Sparkles, Menu, XCircle } from 'lucide-react';

const ChatPageContent = ({ onToggleMobileSidebar }) => {
  const {
    messages,
    currentConversation,
    isStreaming,
    streamingAnswer,
    streamingCitations,
    endConversation,
    regenerateMessage,
    loadingHistory
  } = useChat();

  const [activeCitations, setActiveCitations] = useState([]);
  const [citationDrawerOpen, setCitationDrawerOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState('');
  const [endError, setEndError] = useState('');

  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingAnswer]);

  const handleOpenCitations = (citations) => {
    setActiveCitations(citations);
    setCitationDrawerOpen(true);
  };

  const handleSelectPrompt = (prompt) => {
    setSelectedPrompt(prompt);
  };

  const handleEndConversation = async () => {
    if (!currentConversation || !window.confirm('End this chat? It will become read-only and remain in your history.')) {
      return;
    }
    setEndError('');
    try {
      await endConversation(currentConversation._id);
    } catch (error) {
      setEndError(error.response?.data?.message || error.message || 'Could not end this chat.');
    }
  };

  const isReadOnly = Boolean(currentConversation && currentConversation.status !== 'ACTIVE');
  const hasMessages = messages.length > 0 || isStreaming;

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
            <p className="text-[11px] text-slate-400 font-normal">
              Deterministic RAG active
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
                disabled={isStreaming}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] sm:text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
                title={isStreaming ? 'Wait for the current response to finish' : 'End this chat'}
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
          <WelcomeScreen
            onSelectPrompt={handleSelectPrompt}
            selectedPrompt={selectedPrompt}
          />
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

      {/* Fixed Bottom Input matching Reference Image 1 */}
      <div className="border-t border-[#EDF4FA] bg-white flex-shrink-0">
        <ChatComposer
          value={selectedPrompt}
          onChange={setSelectedPrompt}
          onOpenUpload={() => setUploadModalOpen(true)}
          disabled={isReadOnly}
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
