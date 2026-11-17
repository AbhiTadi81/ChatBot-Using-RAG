import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import { useChat } from '../hooks/useChat';
import { formatBytes } from '../utils/formatters';
import {
  Layers,
  FileText,
  Plus,
  ArrowRight,
  Database,
  CheckCircle2,
  Cpu,
  Trash2,
  Sparkles
} from 'lucide-react';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';

const KnowledgeBasePage = () => {
  const { documents, startNewChat } = useChat();
  const navigate = useNavigate();
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  // Grouped knowledge collections (e.g. Primary Corpus, Medical, Research)
  const collections = [
    {
      id: 'default',
      name: 'Default Enterprise Corpus',
      description: 'Primary vector index powered by Pinecone Serverless in us-east-1',
      dimension: 1024,
      metric: 'Cosine',
      status: 'Active',
      docCount: documents.length,
      chunks: documents.reduce((sum, d) => sum + (d.chunksCount || 0), 0)
    }
  ];

  const handleQueryKnowledgeBase = (kbId) => {
    startNewChat();
    navigate('/chat');
  };

  return (
    <AppLayout
      title="Knowledge Bases"
      subtitle="Organize multi-document corpora and vector namespaces for RAG synthesis"
      actions={
        <button
          onClick={() => setUploadModalOpen(true)}
          className="px-5 py-2.5 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold shadow-button-blue hover:shadow-button-blue-hover active:translate-y-0.5 flex items-center gap-2 transition-all"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Upload Corpus PDF</span>
        </button>
      }
    >
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Knowledge Collections Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {collections.map((kb) => (
            <div
              key={kb.id}
              className="bg-white rounded-3xl p-8 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50/80 border border-brand-blue/20 text-brand-blue flex items-center justify-center shadow-2xs">
                    <Database className="w-6 h-6 stroke-[2]" />
                  </div>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1.5 shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>{kb.status}</span>
                  </span>
                </div>

                <h3 className="font-display text-2xl font-bold text-slate-900 mb-2">
                  {kb.name}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-6 font-normal">
                  {kb.description}
                </p>

                <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50/70 border border-brand-iceBorder text-center mb-6">
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Documents</span>
                    <p className="text-xl font-extrabold text-slate-900 mt-0.5">{kb.docCount}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Chunks</span>
                    <p className="text-xl font-extrabold text-brand-blue mt-0.5">{kb.chunks}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Dimension</span>
                    <p className="text-xl font-extrabold text-slate-900 mt-0.5">{kb.dimension}</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-brand-iceBorder flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">Metric: <strong className="text-slate-800 font-semibold">{kb.metric}</strong></span>
                <button
                  onClick={() => handleQueryKnowledgeBase(kb.id)}
                  className="px-6 py-2.5 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold shadow-button-blue hover:shadow-button-blue-hover active:translate-y-0.5 flex items-center gap-2 transition-all"
                >
                  <span>Query Knowledge</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Associated Documents in Knowledge Base */}
        <div className="bg-white rounded-3xl p-8 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200">
          <div className="flex items-center justify-between pb-6 mb-6 border-b border-brand-iceBorder">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900">Associated Corpus Documents</h3>
              <p className="text-xs text-slate-500 font-medium">Live indexed PDF files supplying contextual grounding</p>
            </div>
            <button
              onClick={() => setUploadModalOpen(true)}
              className="text-xs font-bold text-brand-blue hover:text-brand-blueDark transition-colors"
            >
              Add Document +
            </button>
          </div>

          {documents.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              No documents associated with this corpus. Upload a PDF to begin.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {documents.map((doc) => (
                <div
                  key={doc._id}
                  className="p-4 rounded-2xl bg-slate-50/70 border border-brand-iceBorder hover:border-brand-blue/30 hover:bg-blue-50/30 transition-all duration-150 flex items-center gap-3.5 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-white border border-brand-iceBorder flex items-center justify-center text-rose-500 shrink-0 shadow-2xs group-hover:border-rose-200 transition-colors">
                    <FileText className="w-5 h-5 stroke-[2]" />
                  </div>
                  <div className="overflow-hidden">
                    <h5 className="text-xs font-bold text-slate-900 truncate group-hover:text-brand-blue transition-colors">
                      {doc.originalName || doc.filename}
                    </h5>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      {doc.pageCount || 1} pages &bull; <span className="text-brand-blue font-semibold">{doc.chunksCount || 0} vectors</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
      />
    </AppLayout>
  );
};

export default KnowledgeBasePage;
