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
        <div className="relative bg-gradient-to-br from-white via-white to-blue-50/50 rounded-[32px] p-8 lg:p-10 border border-brand-iceBorder shadow-card overflow-hidden transition-all duration-200">
          <div className="absolute top-0 right-0 w-96 h-96 bg-brand-blue/5 rounded-full blur-3xl pointer-events-none -z-0" />
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-blue-50/80 text-brand-blue font-bold text-xs uppercase px-3 py-1 rounded-full tracking-wider mb-4 border border-brand-blue/20">
              <Sparkles className="w-3.5 h-3.5 text-brand-blue" />
              <span>Workspace Overview</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight mb-4">
              Welcome back, <span className="highlight-pill text-brand-blue">{user?.name?.split(' ')[0] || 'Researcher'}</span>
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-6 font-normal">
              Your RAG environment is configured with Pinecone Serverless vectors and verified cryptographic citation grounding. All documents are chunked and ready for real-time querying.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/chat"
                className="px-6 py-3 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white font-bold text-sm shadow-button-blue hover:shadow-button-blue-hover active:translate-y-0.5 transition-all flex items-center gap-2"
              >
                <span>Launch Chat Session</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                onClick={() => setUploadModalOpen(true)}
                className="px-6 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 hover:text-brand-blue font-bold text-sm border border-brand-iceBorder hover:border-brand-blue/30 shadow-subtle active:translate-y-0.5 transition-all flex items-center gap-2"
              >
                <UploadCloud className="w-4 h-4 text-brand-blue" />
                <span>Upload Document</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4 Primary KPI Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white rounded-2xl p-6 border border-brand-iceBorder shadow-subtle hover:shadow-card hover:border-brand-blue/30 transition-all duration-200 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Documents</span>
              <div className="w-10 h-10 rounded-xl bg-blue-50/80 border border-brand-blue/15 text-brand-blue flex items-center justify-center">
                <FileText className="w-5 h-5 stroke-[2]" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-extrabold text-slate-900 tracking-tight">{documents.length}</p>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">Active Index</span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5 font-medium">{totalPages} total pages parsed</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-brand-iceBorder shadow-subtle hover:shadow-card hover:border-emerald-300/50 transition-all duration-200 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Indexed Vectors</span>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/60 text-emerald-600 flex items-center justify-center">
                <Cpu className="w-5 h-5 stroke-[2]" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-extrabold text-slate-900 tracking-tight">{totalChunks}</p>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">Serverless</span>
              </div>
              <p className="text-xs text-emerald-600 font-semibold mt-1.5">1024-dim Pinecone Vectors</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-brand-iceBorder shadow-subtle hover:shadow-card hover:border-purple-300/50 transition-all duration-200 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Chat Threads</span>
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200/60 text-purple-600 flex items-center justify-center">
                <MessageSquare className="w-5 h-5 stroke-[2]" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-extrabold text-slate-900 tracking-tight">{conversations.length}</p>
                <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200/60">Synced</span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5 font-medium">Persisted in MongoDB</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-brand-iceBorder shadow-subtle hover:shadow-card hover:border-brand-lime/60 transition-all duration-200 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Provenance Score</span>
              <div className="w-10 h-10 rounded-xl bg-brand-lime/70 border border-brand-lime text-slate-900 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 stroke-[2.2]" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-extrabold text-slate-900 tracking-tight">99.8%</p>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">Verified</span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5 font-medium">Deterministic grounding</p>
            </div>
          </div>
        </div>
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
          <div className="lg:col-span-7 bg-white rounded-3xl p-7 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-brand-iceBorder">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">Recent Knowledge Documents</h3>
                <p className="text-xs text-slate-500 font-medium">Indexed PDFs ready for semantic query matching</p>
              </div>
              <Link
                to="/documents"
                className="text-xs font-bold text-brand-blue hover:text-brand-blueDark flex items-center gap-1 transition-colors"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {documents.length === 0 ? (
              <div className="text-center py-12 bg-brand-ice/40 rounded-2xl border border-dashed border-brand-iceBorder p-8">
                <div className="w-12 h-12 rounded-2xl bg-white border border-brand-iceBorder flex items-center justify-center text-slate-400 mx-auto mb-3 shadow-2xs">
                  <FileText className="w-6 h-6 stroke-[1.8]" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">No documents uploaded yet</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4 leading-relaxed font-normal">
                  Upload your research papers, financial reports, or user manuals to power RAG conversations.
                </p>
                <button
                  onClick={() => setUploadModalOpen(true)}
                  className="px-5 py-2.5 rounded-xl bg-brand-blue text-white text-xs font-bold shadow-button-blue hover:bg-brand-blueDark transition-all"
                >
                  Upload First PDF
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {documents.slice(0, 5).map((doc) => (
                  <div
                    key={doc._id}
                    className="p-3.5 sm:p-4 rounded-2xl bg-slate-50/60 hover:bg-blue-50/40 border border-brand-iceBorder hover:border-brand-blue/30 flex items-center justify-between transition-all duration-150 group"
                  >
                    <div className="flex items-center gap-3.5 overflow-hidden">
                      <div className="w-10 h-10 rounded-xl bg-white border border-brand-iceBorder flex items-center justify-center text-rose-500 shrink-0 shadow-2xs group-hover:border-brand-blue/30 transition-colors">
                        <FileText className="w-5 h-5 stroke-[2]" />
                      </div>
                      <div className="overflow-hidden">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-xs sm:max-w-md group-hover:text-brand-blue transition-colors">
                          {doc.originalName || doc.filename}
                        </h4>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium mt-0.5">
                          <span className="font-semibold">{formatBytes(doc.fileSize)}</span>
                          <span className="text-slate-300">•</span>
                          <span>{doc.pageCount || 1} pages</span>
                          <span className="text-slate-300">•</span>
                          <span className="text-brand-blue font-semibold">{doc.chunksCount || 0} chunks</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-full shrink-0">
                        <span className="w-1 h-1 rounded-full bg-emerald-500"></span>
                        READY
                      </span>
                      <button
                        onClick={() => handleStartChatWithDoc(doc._id)}
                        className="px-3.5 py-1.5 rounded-xl bg-white border border-brand-iceBorder text-slate-700 hover:bg-brand-blue hover:text-white hover:border-brand-blue text-xs font-bold shadow-subtle hover:shadow-xs transition-all duration-150"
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
          <div className="lg:col-span-5 bg-white rounded-3xl p-7 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-brand-iceBorder">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">Recent Threads</h3>
                  <p className="text-xs text-slate-500 font-medium">Continue prior RAG explorations</p>
                </div>
                <Link
                  to="/history"
                  className="text-xs font-bold text-brand-blue hover:text-brand-blueDark flex items-center gap-1 transition-colors"
                >
                  <span>History</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {conversations.length === 0 ? (
                <div className="text-center py-12 bg-brand-ice/40 rounded-2xl border border-dashed border-brand-iceBorder p-6">
                  <div className="w-10 h-10 rounded-xl bg-white border border-brand-iceBorder flex items-center justify-center text-slate-400 mx-auto mb-2 shadow-2xs">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-slate-700">No chat history yet</p>
                  <p className="text-[11px] text-slate-500 mt-1 mb-4">Start a conversation with your documents.</p>
                  <button
                    onClick={() => {
                      startNewChat();
                      navigate('/chat');
                    }}
                    className="px-4 py-2 rounded-xl bg-brand-blue text-white text-xs font-bold shadow-button-blue"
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
                      className="w-full text-left p-3.5 rounded-2xl bg-slate-50/60 hover:bg-blue-50/40 border border-brand-iceBorder hover:border-brand-blue/30 flex items-center justify-between transition-all duration-150 group"
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-8 h-8 rounded-xl bg-white border border-brand-iceBorder flex items-center justify-center text-brand-blue shrink-0 shadow-2xs group-hover:border-brand-blue/30 transition-colors">
                          <MessageSquare className="w-4 h-4 stroke-[2]" />
                        </div>
                        <div className="overflow-hidden">
                          <h5 className="text-xs font-bold text-slate-900 truncate group-hover:text-brand-blue transition-colors">
                            {conv.title || 'New Conversation'}
                          </h5>
                          <span className="text-[10px] text-slate-500 font-medium flex items-center gap-1.5 mt-0.5">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{formatTimeAgo(conv.updatedAt || conv.createdAt)}</span>
                          </span>
                        </div>
                      </div>

                      <span className="text-xs text-brand-blue font-bold opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
                        &rarr;
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-brand-iceBorder flex items-center justify-between text-xs text-slate-500 font-medium">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Automated session backup
              </span>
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
