import React from 'react';
import { BookOpen, FileText, X } from 'lucide-react';

const CitationDrawer = ({ isOpen, onClose, citations = [] }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-96 bg-white border-l border-brand-iceBorder shadow-floating flex flex-col">
      {/* Header */}
      <div className="p-5 border-b border-brand-iceBorder flex items-center justify-between bg-brand-ice/30">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-brand-blue" />
          <h3 className="font-bold text-sm text-slate-900">Verified Citations</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body List */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {citations.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">
            No source citations available for this response.
          </div>
        ) : (
          citations.map((cite, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-brand-ice/30 border border-brand-iceBorder space-y-2 hover:border-brand-blue transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-rose-500" />
                  <span className="truncate max-w-[170px]">{cite.source}</span>
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-brand-blue border border-brand-iceBorder">
                  Page {cite.page}
                </span>
              </div>

              {cite.score !== undefined && (
                <div className="text-[11px] text-slate-500 flex items-center gap-1 font-medium">
                  <span>Relevance:</span>
                  <strong className="text-emerald-600">{(cite.score * 100).toFixed(1)}% match</strong>
                </div>
              )}

              <p className="text-xs text-slate-700 leading-relaxed font-mono bg-white p-3 rounded-xl border border-brand-iceBorder">
                "{cite.snippet}"
              </p>
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t border-brand-iceBorder text-center text-[11px] text-slate-400 font-medium bg-brand-ice/20">
        Deterministic RAG &bull; Verified Pinecone Provenance
      </div>
    </div>
  );
};

export default CitationDrawer;
