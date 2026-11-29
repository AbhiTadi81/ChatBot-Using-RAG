import React from 'react';
import { BookOpen, FileText, Download, X } from 'lucide-react';
import { documentService } from '../../services/documentService';

const CitationDrawer = ({ isOpen, onClose, citations = [] }) => {
  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 bg-slate-900/25 backdrop-blur-xs z-40 transition-opacity"
        onClick={onClose}
      />
      <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-96 bg-white border-l border-brand-iceBorder shadow-dropdown flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="p-5 border-b border-brand-iceBorder flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-brand-blue/20 flex items-center justify-center text-brand-blue">
              <BookOpen className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Verified Citations</h3>
              <p className="text-[11px] text-slate-400 font-medium">Grounding provenance sources</p>
            </div>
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
                className="p-4 rounded-2xl bg-slate-50/70 border border-brand-iceBorder space-y-2.5 hover:border-brand-blue/40 hover:bg-white transition-all shadow-subtle"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 min-w-0">
                    <FileText className="w-4 h-4 text-rose-500 flex-shrink-0" />
                    <span className="truncate max-w-[165px]">{cite.source || cite.filename}</span>
                  </span>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-brand-blue border border-brand-blue/20 font-mono">
                      Page {cite.page || cite.pageNumber || 1}
                    </span>
                    {cite.documentId && (
                      <button
                        type="button"
                        onClick={() =>
                          documentService.openDocument(
                            cite.documentId,
                            cite.filename || cite.source || 'document.pdf',
                            false
                          )
                        }
                        className="p-1 rounded-md text-slate-400 hover:text-brand-blue hover:bg-blue-50 transition-colors"
                        title="Open original PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {cite.sectionHeading && (
                  <div className="text-[10px] font-semibold text-indigo-700 bg-indigo-50/70 border border-indigo-100 px-2 py-0.5 rounded-md truncate">
                    Section: {cite.sectionHeading}
                  </div>
                )}

                {cite.score !== undefined && (
                  <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-1.5 font-medium">
                    <span>Relevance:</span>
                    <div className="flex items-center gap-1.5">
                      {Array.isArray(cite.retrievalSources) && cite.retrievalSources.length > 0 && (
                        <span className="text-[9px] uppercase font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                          {cite.retrievalSources.join(' + ')}
                        </span>
                      )}
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                        {cite.rerankScore !== undefined && cite.rerankScore !== null
                          ? `Rerank ${(Number(cite.rerankScore) * 100).toFixed(1)}%`
                          : `${(Number(cite.score) * 100).toFixed(1)}% match`}
                      </span>
                    </div>
                  </div>
                )}

                <p className="text-xs text-slate-700 leading-relaxed font-mono bg-white p-3 rounded-xl border border-brand-iceBorder shadow-2xs">
                  "{cite.snippet}"
                </p>
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t border-brand-iceBorder text-center text-[11px] text-slate-400 font-medium bg-slate-50/50">
          Deterministic RAG &bull; Verified Pinecone Provenance
        </div>
      </div>
    </>
  );
};

export default CitationDrawer;
