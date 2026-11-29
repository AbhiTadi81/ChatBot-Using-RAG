import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import Button from '../components/common/Button';
import { useChat } from '../hooks/useChat';
import {
  FileText,
  ArrowRight,
  Database
} from 'lucide-react';

const KnowledgeBasePage = () => {
  const { documents, startNewChat, loadDocuments } = useChat();
  const navigate = useNavigate();

  useEffect(() => {
    loadDocuments();
  }, []);

  const activeDocuments = documents.filter((d) => d.ingestionStatus !== 'DEINDEXED');

  const collections = [
    {
      id: 'default',
      name: 'Hybrid Vector Corpus',
      description: 'Dual-index Pinecone retrieval combining BGE-M3 dense vectors and SPLADE++ sparse vectors.',
      dimension: '1024 + Sparse',
      metric: 'Cosine & Dotproduct',
      status: 'Active',
      docCount: activeDocuments.filter((d) => d.ingestionStatus === 'COMPLETED').length,
      chunks: activeDocuments.reduce((sum, d) => sum + (d.totalChunks ?? d.chunksCount ?? 0), 0)
    }
  ];

  const handleQueryKnowledgeBase = () => {
    startNewChat(true);
    navigate('/chat');
  };

  return (
    <AppLayout
      title="Knowledge Bases"
      subtitle="Inspect multi-document corpora and hybrid vector namespaces"
    >
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {collections.map((kb) => (
            <div
              key={kb.id}
              className="kw-card-interactive p-5 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-control bg-brand-blueTint border border-brand-blue/15 text-brand-blue flex items-center justify-center shadow-2xs">
                    <Database className="w-5 h-5 stroke-[2]" />
                  </div>
                  <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>{kb.status}</span>
                  </span>
                </div>

                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mb-1.5">
                  {kb.name}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
                  {kb.description}
                </p>

                <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2.5 sm:gap-3 p-3.5 sm:p-4 rounded-card bg-surface-subtle border border-brand-iceBorder text-center mb-5">
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Documents</span>
                    <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">{kb.docCount}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Chunks</span>
                    <p className="text-lg sm:text-xl font-extrabold text-brand-blue mt-0.5">{kb.chunks}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Index Dim</span>
                    <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-1">{kb.dimension}</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-surface-divider flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500 font-medium">
                  Metric: <strong className="text-slate-800 font-semibold">{kb.metric}</strong>
                </span>
                <Button variant="primary" size="md" onClick={handleQueryKnowledgeBase}>
                  <span>Query Knowledge</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}

          <div className="kw-card p-5 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  Retrieval Engine Profile
                </h2>
                <span className="text-[11px] font-bold text-brand-blue bg-brand-blueTint border border-brand-blue/15 px-3 py-1 rounded-full">
                  Hybrid RRF
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
                Every query executes dual-index dense and sparse retrieval, fuses ranked candidates via Reciprocal Rank Fusion, and applies cross-encoder reranking.
              </p>
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-control bg-surface-subtle border border-brand-iceBorder flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">Dense Encoder</span>
                  <span className="font-mono font-bold text-slate-900">BAAI/bge-m3 (1024-d)</span>
                </div>
                <div className="p-3 rounded-control bg-surface-subtle border border-brand-iceBorder flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">Sparse Encoder</span>
                  <span className="font-mono font-bold text-slate-900">Splade_PP_en_v1</span>
                </div>
                <div className="p-3 rounded-control bg-surface-subtle border border-brand-iceBorder flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">Reranker</span>
                  <span className="font-mono font-bold text-brand-blue">bge-reranker-v2-m3</span>
                </div>
              </div>
            </div>
            <div className="pt-4 mt-5 border-t border-surface-divider flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Isolation Scope</span>
              <span className="text-slate-800 font-semibold">Per-Conversation Namespace</span>
            </div>
          </div>
        </div>

        {/* Associated Documents in Knowledge Base */}
        <div className="kw-card p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-5 border-b border-surface-divider">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                Associated Corpus Documents
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Indexed PDF files isolated per conversation namespace
              </p>
            </div>
          </div>

          {activeDocuments.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs font-medium">
              No documents associated with this corpus yet. Upload a PDF to begin.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {activeDocuments.map((doc) => (
                <div
                  key={doc._id}
                  className="p-3.5 sm:p-4 rounded-card border border-brand-iceBorder bg-surface-subtle hover:border-brand-blue/35 hover:bg-white flex items-center gap-3.5 group transition-all duration-150"
                >
                  <div className="w-10 h-10 rounded-control bg-white border border-brand-iceBorder flex items-center justify-center text-rose-500 shrink-0 shadow-2xs">
                    <FileText className="w-5 h-5 stroke-[2]" />
                  </div>
                  <div className="overflow-hidden min-w-0 flex-1">
                    <h3 className="text-xs font-bold truncate text-slate-900 group-hover:text-brand-blue transition-colors">
                      {doc.originalName || doc.filename}
                    </h3>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      {doc.totalPages ?? doc.pageCount ?? 0} pages &bull;{' '}
                      <span className="text-brand-blue font-semibold">
                        {doc.totalChunks ?? doc.chunksCount ?? 0} vectors
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

    </AppLayout>
  );
};

export default KnowledgeBasePage;
