import React, { useEffect } from 'react';
import AppLayout from '../layouts/AppLayout';
import { useChat } from '../hooks/useChat';
import {
  Cpu,
  MessageSquare,
  ShieldCheck,
  FileText,
  Zap
} from 'lucide-react';

const AnalyticsPage = () => {
  const { documents, conversations, loadDocuments } = useChat();

  useEffect(() => {
    loadDocuments();
  }, []);

  const activeDocuments = documents.filter((d) => d.ingestionStatus !== 'DEINDEXED');
  const totalChunks = activeDocuments.reduce((sum, d) => sum + (d.totalChunks ?? d.chunksCount ?? 0), 0);
  const completedDocs = activeDocuments.filter((d) => d.ingestionStatus === 'COMPLETED').length;
  const activeConversationsCount = conversations.filter((c) => !c.status || c.status === 'ACTIVE').length;

  return (
    <AppLayout
      title="RAG Intelligence Analytics"
      subtitle="Workspace corpus counts, hybrid pipeline stages, and grounding safeguards"
    >
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="kw-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Retrieval Pipeline</span>
              <div className="w-10 h-10 rounded-control bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <p className="font-display text-3xl font-bold text-slate-900">Hybrid RRF</p>
            <p className="text-xs text-emerald-700 font-semibold mt-1">BGE-M3 + SPLADE++ + Reranker</p>
          </div>

          <div className="kw-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Conversations</span>
              <div className="w-10 h-10 rounded-control bg-brand-blueTint text-brand-blue flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </div>
            </div>
            <p className="font-display text-3xl font-bold text-brand-blue">{activeConversationsCount}</p>
            <p className="text-xs text-slate-500 font-medium mt-1">Isolated Pinecone namespaces</p>
          </div>

          <div className="kw-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Workspace PDFs</span>
              <div className="w-10 h-10 rounded-control bg-purple-50 text-purple-600 flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
            </div>
            <p className="font-display text-3xl font-bold text-slate-900">{activeDocuments.length}</p>
            <p className="text-xs text-slate-500 font-medium mt-1">{completedDocs} indexed &amp; ready</p>
          </div>

          <div className="kw-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Indexed Vectors</span>
              <div className="w-10 h-10 rounded-control bg-brand-lime text-slate-900 flex items-center justify-center">
                <Cpu className="w-5 h-5" />
              </div>
            </div>
            <p className="font-display text-3xl font-bold text-slate-900">{totalChunks}</p>
            <p className="text-xs text-slate-500 font-medium mt-1">1024-dim dense + SPLADE sparse</p>
          </div>
        </div>

        {/* Detailed Breakdown Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
          {/* Pipeline Architecture Stages */}
          <div className="kw-card p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6 pb-4 border-b border-surface-divider">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                  Hybrid Retrieval Stages
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Multi-stage candidate retrieval and cross-encoder fusion workflow
                </p>
              </div>
              <span className="text-[11px] font-bold text-brand-blue bg-brand-blueTint px-3 py-1 rounded-full border border-brand-blue/15">
                4-Stage Pipeline
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-800 mb-1.5">
                  <span>1. Dense Retrieval (BAAI/bge-m3, 1024-dim)</span>
                  <span className="text-brand-blue">Stage 1</span>
                </div>
                <div className="w-full h-2.5 bg-brand-ice rounded-full overflow-hidden">
                  <div className="h-full bg-brand-blue rounded-full" style={{ width: '35%' }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-800 mb-1.5">
                  <span>2. Sparse Retrieval (SPLADE++ Lexical Expansion)</span>
                  <span className="text-brand-blue">Stage 2</span>
                </div>
                <div className="w-full h-2.5 bg-brand-ice rounded-full overflow-hidden">
                  <div className="h-full bg-brand-blueLight rounded-full" style={{ width: '60%' }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-800 mb-1.5">
                  <span>3. Reciprocal Rank Fusion &amp; Pinecone Reranking</span>
                  <span className="text-emerald-700">Stage 3</span>
                </div>
                <div className="w-full h-2.5 bg-brand-ice rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: '82%' }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-800 mb-1.5">
                  <span>4. Grounded Gemini SSE Streaming</span>
                  <span className="text-amber-700">Stage 4</span>
                </div>
                <div className="w-full h-2.5 bg-brand-ice rounded-full overflow-hidden">
                  <div className="h-full bg-amber-500 rounded-full" style={{ width: '100%' }} />
                </div>
              </div>
            </div>
          </div>

          {/* Provenance & Trust */}
          <div className="kw-card p-5 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-6 pb-4 border-b border-surface-divider">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                    Provenance &amp; Isolation Engine
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Per-conversation vector isolation and citation enforcement
                  </p>
                </div>
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full uppercase">
                  Active
                </span>
              </div>

              <div className="space-y-3.5 text-xs text-slate-600 leading-relaxed">
                <div className="p-4 rounded-card bg-surface-subtle border border-brand-iceBorder">
                  <div className="font-bold text-slate-900 text-sm mb-1 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Conversation-Scoped Namespaces</span>
                  </div>
                  <p>
                    Each conversation indexes chunks into its own isolated Pinecone namespace and removes vectors automatically when the chat is closed.
                  </p>
                </div>

                <div className="p-4 rounded-card bg-surface-subtle border border-brand-iceBorder">
                  <div className="font-bold text-slate-900 text-sm mb-1 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-brand-blue flex-shrink-0" />
                    <span>Server-Sent Events Streaming</span>
                  </div>
                  <p>
                    Express relays live token frames and normalized page citations directly from the FastAPI microservice to the browser without buffering.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-surface-divider flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>MongoDB queue &amp; GridFS storage</span>
              <span className="text-brand-blue font-bold">Page-Level Citations</span>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default AnalyticsPage;
