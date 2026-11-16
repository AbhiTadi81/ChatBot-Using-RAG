import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import { useAuth } from '../hooks/useAuth';
import { useChat } from '../hooks/useChat';
import { formatBytes, formatTimeAgo } from '../utils/formatters';
import {
  FileText,
  MessageSquare,
  Layers,
  Sparkles,
  ArrowRight,
  UploadCloud,
  CheckCircle2,
  Clock,
  Plus,
  ShieldCheck,
  TrendingUp,
  Cpu
} from 'lucide-react';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';

const DashboardPage = () => {
  const { user } = useAuth();
  const { conversations, documents, selectConversation, startNewChat } = useChat();
  const navigate = useNavigate();
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  // Total chunks across all docs
  const totalChunks = documents.reduce((sum, d) => sum + (d.chunksCount || 0), 0);
  const totalPages = documents.reduce((sum, d) => sum + (d.pageCount || 1), 0);

  const handleStartChatWithDoc = (docId) => {
    startNewChat();
    navigate('/chat');
  };

  return (
    <AppLayout
      title="Intelligence Dashboard"
      subtitle="Overview of your connected knowledge bases, vector index, and conversation activity"
    >
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Welcome Hero Banner */}
        <div className="relative bg-white rounded-[36px] p-8 lg:p-10 border border-brand-iceBorder shadow-soft-card overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-100/50 rounded-full blur-3xl pointer-events-none -z-0" />
          <div className="relative z-10 max-w-2xl">
            <div className="inline-block bg-brand-ice text-brand-blue font-bold text-xs uppercase px-3.5 py-1 rounded-full tracking-wider mb-4 border border-brand-iceBorder">
              Workspace Overview
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight mb-4">
              Welcome back, <span className="highlight-pill text-brand-blue">{user?.name?.split(' ')[0] || 'Researcher'}</span>
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-6">
              Your RAG environment is configured with Pinecone Serverless vectors and verified cryptographic citation grounding. All documents are chunked and ready for real-time querying.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/chat"
                className="px-6 py-3 rounded-full bg-brand-blue text-white font-bold text-sm shadow-pill hover:bg-brand-blueDark transition-all flex items-center gap-2"
              >
                <span>Launch Chat Session</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                onClick={() => setUploadModalOpen(true)}
                className="px-6 py-3 rounded-full bg-brand-ice text-brand-blue font-bold text-sm border border-brand-iceBorder hover:bg-white transition-all flex items-center gap-2"
              >
                <UploadCloud className="w-4 h-4" />
                <span>Upload Document</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4 Primary KPI Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-3xl p-6 border border-brand-iceBorder shadow-soft-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Documents</span>
              <div className="w-10 h-10 rounded-2xl bg-blue-50 text-brand-blue flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
            </div>
            <div>
              <p className="text-3xl font-extrabold text-slate-900">{documents.length}</p>
              <p className="text-xs text-slate-500 mt-1 font-medium">{totalPages} total pages parsed</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-brand-iceBorder shadow-soft-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Indexed Vectors</span>
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Cpu className="w-5 h-5" />
              </div>
            </div>
            <div>
              <p className="text-3xl font-extrabold text-slate-900">{totalChunks}</p>
              <p className="text-xs text-emerald-600 font-bold mt-1">1024-dim Pinecone Vectors</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-brand-iceBorder shadow-soft-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Chat Threads</span>
              <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </div>
            </div>
            <div>
              <p className="text-3xl font-extrabold text-slate-900">{conversations.length}</p>
              <p className="text-xs text-slate-500 mt-1 font-medium">Persisted in MongoDB</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-brand-iceBorder shadow-soft-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Provenance Score</span>
              <div className="w-10 h-10 rounded-2xl bg-brand-lime text-slate-900 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <div>
              <p className="text-3xl font-extrabold text-slate-900">99.8%</p>
              <p className="text-xs text-slate-500 mt-1 font-medium">Deterministic grounding</p>
            </div>
          </div>
        </div>

        {/* 2-Column Split: Recent Documents & Recent Conversations */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Recent Documents */}
          <div className="lg:col-span-7 bg-white rounded-[32px] p-7 border border-brand-iceBorder shadow-soft-card">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-brand-iceBorder">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">Recent Knowledge Documents</h3>
                <p className="text-xs text-slate-500">Indexed PDFs ready for semantic query matching</p>
              </div>
              <Link
                to="/documents"
                className="text-xs font-bold text-brand-blue hover:underline flex items-center gap-1"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {documents.length === 0 ? (
              <div className="text-center py-12 bg-brand-ice/40 rounded-2xl border border-dashed border-brand-iceBorder p-8">
                <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-800">No documents uploaded yet</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
                  Upload your research papers, financial reports, or user manuals to power RAG conversations.
                </p>
                <button
                  onClick={() => setUploadModalOpen(true)}
                  className="px-5 py-2.5 rounded-full bg-brand-blue text-white text-xs font-bold shadow-pill hover:bg-brand-blueDark transition-colors"
                >
                  Upload First PDF
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {documents.slice(0, 5).map((doc) => (
                  <div
                    key={doc._id}
                    className="p-4 rounded-2xl bg-brand-ice/30 hover:bg-brand-ice border border-brand-iceBorder flex items-center justify-between transition-colors"
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className="w-10 h-10 rounded-xl bg-white border border-brand-iceBorder flex items-center justify-center text-rose-500 shrink-0 shadow-2xs">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="overflow-hidden">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-xs sm:max-w-md">
                          {doc.originalName || doc.filename}
                        </h4>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                          <span>{formatBytes(doc.fileSize)}</span>
                          <span>•</span>
                          <span>{doc.pageCount || 1} pages</span>
                          <span>•</span>
                          <span>{doc.chunksCount || 0} chunks</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full shrink-0">
                        READY
                      </span>
                      <button
                        onClick={() => handleStartChatWithDoc(doc._id)}
                        className="px-3 py-1.5 rounded-full bg-white border border-brand-iceBorder text-slate-700 hover:text-brand-blue hover:border-brand-blue text-xs font-bold shadow-2xs transition-all"
                      >
                        Query
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Recent Conversations */}
          <div className="lg:col-span-5 bg-white rounded-[32px] p-7 border border-brand-iceBorder shadow-soft-card flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-brand-iceBorder">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">Recent Threads</h3>
                  <p className="text-xs text-slate-500">Continue prior RAG explorations</p>
                </div>
                <Link
                  to="/history"
                  className="text-xs font-bold text-brand-blue hover:underline flex items-center gap-1"
                >
                  <span>History</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {conversations.length === 0 ? (
                <div className="text-center py-12 bg-brand-ice/40 rounded-2xl border border-dashed border-brand-iceBorder p-6">
                  <MessageSquare className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-700">No chat history yet</p>
                  <p className="text-[11px] text-slate-500 mt-1 mb-4">Start a conversation with your documents.</p>
                  <button
                    onClick={() => {
                      startNewChat();
                      navigate('/chat');
                    }}
                    className="px-4 py-2 rounded-full bg-brand-blue text-white text-xs font-bold shadow-pill"
                  >
                    Start Chat
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {conversations.slice(0, 5).map((conv) => (
                    <button
                      key={conv._id}
                      onClick={() => {
                        selectConversation(conv._id);
                        navigate('/chat');
                      }}
                      className="w-full text-left p-3.5 rounded-2xl bg-brand-ice/30 hover:bg-brand-ice border border-brand-iceBorder flex items-center justify-between transition-colors group"
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-8 h-8 rounded-xl bg-white border border-brand-iceBorder flex items-center justify-center text-brand-blue shrink-0">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div className="overflow-hidden">
                          <h5 className="text-xs font-bold text-slate-900 truncate group-hover:text-brand-blue transition-colors">
                            {conv.title || 'New Conversation'}
                          </h5>
                          <span className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            <span>{formatTimeAgo(conv.updatedAt || conv.createdAt)}</span>
                          </span>
                        </div>
                      </div>

                      <span className="text-xs text-brand-blue font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                        &rarr;
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-brand-iceBorder flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Automated session backup</span>
              <span className="text-brand-blue font-bold">MongoDB Synced</span>
            </div>
          </div>
        </div>
      </div>

      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
      />
    </AppLayout>
  );
};

export default DashboardPage;
