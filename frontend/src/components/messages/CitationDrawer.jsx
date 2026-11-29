import React, { useEffect } from 'react';
import { BookOpen, FileText, Download, X } from 'lucide-react';
import { documentService } from '../../services/documentService';

const CitationDrawer = ({ isOpen, onClose, citations = [] }) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs z-40 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="citation-drawer-title"
        className="fixed inset-y-0 right-0 z-50 w-full max-w-full sm:w-[400px] bg-white border-l border-brand-iceBorder shadow-dropdown flex flex-col animate-slideInRight"
      >
        <div className="px-4 py-4 sm:px-5 border-b border-surface-divider flex items-center justify-between gap-3 bg-white flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-control bg-brand-blueTint border border-brand-blue/15 flex items-center justify-center text-brand-blue flex-shrink-0">
              <BookOpen className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <h3 id="citation-drawer-title" className="font-bold text-sm text-slate-900 truncate">
                Verified Citations
              </h3>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                Grounding provenance sources
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close citations drawer"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {citations.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-500 font-medium">
              No source citations available for this response.
            </div>
          ) : (
            citations.map((cite, idx) => (
              <div
                key={idx}
                className="p-4 rounded-card bg-surface-subtle border border-brand-iceBorder space-y-2.5 hover:border-brand-blue/35 hover:bg-white transition-all shadow-subtle"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 min-w-0">
                    <FileText className="w-4 h-4 text-rose-500 flex-shrink-0" />
                    <span className="truncate">{cite.source || cite.filename}</span>
                  </span>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-blueTint text-brand-blue border border-brand-blue/15 font-mono">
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
                        aria-label="Open original PDF"
                        className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-brand-blue hover:bg-brand-blueTint transition-colors cursor-pointer"
                        title="Open original PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {cite.sectionHeading && (
                  <div className="text-[11px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg truncate">
                    Section: {cite.sectionHeading}
                  </div>
                )}

                {cite.score !== undefined && (
                  <div className="text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-1.5 font-medium">
                    <span>Relevance:</span>
                    <div className="flex items-center gap-1.5">
                      {Array.isArray(cite.retrievalSources) && cite.retrievalSources.length > 0 && (
                        <span className="text-[10px] uppercase font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                          {cite.retrievalSources.join(' + ')}
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                        {cite.rerankScore !== undefined && cite.rerankScore !== null
                          ? `Rerank ${(Number(cite.rerankScore) * 100).toFixed(1)}%`
                          : `${(Number(cite.score) * 100).toFixed(1)}% match`}
                      </span>
                    </div>
                  </div>
                )}

                <p className="text-xs text-slate-700 leading-relaxed font-mono bg-white p-3 rounded-control border border-brand-iceBorder shadow-2xs break-words">
                  &ldquo;{cite.snippet}&rdquo;
                </p>
              </div>
            ))
          )}
        </div>

        <div className="p-3.5 border-t border-surface-divider text-center text-[11px] text-slate-500 font-medium bg-surface-subtle flex-shrink-0">
          Hybrid RAG &bull; Verified Pinecone Provenance
        </div>
      </div>
    </>
  );
};

export default CitationDrawer;
