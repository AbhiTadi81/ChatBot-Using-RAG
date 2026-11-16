import React, { useState, useRef, useEffect } from 'react';
import AppLayout from '../layouts/AppLayout';
import WelcomeScreen from '../components/chatbot/WelcomeScreen';
import ChatComposer from '../components/chatbot/ChatComposer';
import MessageItem from '../components/messages/MessageItem';
import CitationDrawer from '../components/messages/CitationDrawer';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';
import { useChat } from '../hooks/useChat';
import { Sparkles, FileText, ArrowRight, BookOpen, Layers } from 'lucide-react';

const ChatPage = () => {
  const {
    currentConversation,
    messages,
    isStreaming,
    streamingAnswer,
    streamingCitations,
    sendMessage,
    regenerateMessage,
    loadingHistory,
    documents,
    selectedDocumentIds
  } = useChat();

  const [activeCitations, setActiveCitations] = useState([]);
  const [citationDrawerOpen, setCitationDrawerOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingAnswer]);

  const handleOpenCitations = (citations) => {
    setActiveCitations(citations);
    setCitationDrawerOpen(true);
  };

  const handleSelectPrompt = (prompt) => {
    sendMessage(prompt);
  };

  const hasMessages = messages.length > 0 || isStreaming;

  return (
    <AppLayout
      title={currentConversation?.title || 'Synthesis Session'}
      subtitle="Grounded conversational retrieval with verified source provenance"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setUploadModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 text-brand-blue text-xs font-bold border border-brand-iceBorder hover:bg-blue-100 transition-colors"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{selectedDocumentIds.length} Selected</span>
          </button>
        </div>
      }
    >
      <div className="max-w-5xl mx-auto h-[calc(100vh-10.5rem)] flex flex-col">
        {/* Main Chat Card Frame - Matching Stitch Hero showcase */}
        <div className="relative bg-white rounded-[36px] p-6 lg:p-7 shadow-soft-card border border-brand-iceBorder/80 flex flex-col justify-between flex-1 overflow-hidden">
          
          {/* Header Status Bar inside Chat Card */}
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-brand-blue/10 flex items-center justify-center text-brand-blue">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">Beyond Synthesis Engine</span>
                  <span className={`w-2 h-2 rounded-full ${isStreaming ? 'bg-brand-blue status-pulse' : 'bg-emerald-500 status-pulse'}`}></span>
                </div>
                <p className="text-[11px] text-slate-400 font-medium">
                  {isStreaming ? 'Synthesizing verified grounded answer...' : 'Deterministic RAG active'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                READY
              </span>
            </div>
          </div>

          {/* Messages Surface */}
          <div className="flex-1 overflow-y-auto py-4 space-y-4">
            {loadingHistory ? (
              <div className="flex-1 flex items-center justify-center text-slate-400 text-xs py-20 font-medium">
                Loading conversation thread...
              </div>
            ) : !hasMessages ? (
              <WelcomeScreen onSelectPrompt={handleSelectPrompt} />
            ) : (
              <div className="space-y-4 max-w-3xl mx-auto w-full">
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

                {/* Live Streaming Message */}
                {isStreaming && (
                  <MessageItem
                    message={{
                      role: 'assistant',
                      content: streamingAnswer || 'Formulating grounded answer from retrieved chunks...',
                      sources: streamingCitations
                    }}
                    isStreaming={true}
                    onOpenCitations={handleOpenCitations}
                  />
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Bottom Composer */}
          <div className="pt-3 border-t border-slate-100 flex-shrink-0">
            <ChatComposer onOpenUpload={() => setUploadModalOpen(true)} />
          </div>
        </div>
      </div>

      {/* Citation Slide-over Drawer */}
      <CitationDrawer
        isOpen={citationDrawerOpen}
        onClose={() => setCitationDrawerOpen(false)}
        citations={activeCitations}
      />

      {/* Upload PDF Modal */}
      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
      />
    </AppLayout>
  );
};

export default ChatPage;
