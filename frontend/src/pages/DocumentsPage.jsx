import React, { useState, useEffect } from 'react';
import AppLayout from '../layouts/AppLayout';
import Button from '../components/common/Button';
import ConfirmModal from '../components/common/ConfirmModal';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';
import { useChat } from '../hooks/useChat';
import { documentService } from '../services/documentService';
import { formatBytes, formatTimeAgo } from '../utils/formatters';
import {
  FileText,
  UploadCloud,
  Trash2,
  Search,
  RefreshCw,
  Download
} from 'lucide-react';

const STATUS_BADGE_MAP = {
  COMPLETED: {
    label: 'Indexed',
    pill: 'text-emerald-800 bg-emerald-50 border border-emerald-200/80',
    dot: 'bg-emerald-500'
  },
  FAILED: {
    label: 'Failed',
    pill: 'text-rose-800 bg-rose-50 border border-rose-200/80',
    dot: 'bg-rose-500'
  },
  DEINDEXED: {
    label: 'Deindexed',
    pill: 'text-slate-600 bg-slate-100 border border-slate-200',
    dot: 'bg-slate-400'
  }
};

const DocumentsPage = () => {
  const { documents, removeDocument, reprocessDocument, loadDocuments } = useChat();
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionError, setActionError] = useState('');
  const [docToDelete, setDocToDelete] = useState(null);
  const [deletingDoc, setDeletingDoc] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    loadDocuments();
  }, []);

  const activeDocuments = documents.filter((d) => d.ingestionStatus !== 'DEINDEXED');
  const filteredDocs = activeDocuments.filter((d) =>
    (d.originalName || d.filename || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalSize = activeDocuments.reduce((sum, d) => sum + (d.fileSize || 0), 0);
  const totalChunks = activeDocuments.reduce((sum, d) => sum + (d.totalChunks ?? d.chunksCount ?? 0), 0);
  const completedCount = activeDocuments.filter((d) => d.ingestionStatus === 'COMPLETED').length;

  return (
    <AppLayout
      title="Document Management"
      subtitle="Manage PDFs, inspect chunk counts, and track hybrid vector indexing status"
      actions={
        <Button variant="primary" size="md" onClick={() => setUploadModalOpen(true)}>
          <UploadCloud className="w-4 h-4 stroke-[2.2]" />
          <span>Upload PDF</span>
        </Button>
      }
    >
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {actionError && (
          <div className="kw-alert-error" role="alert">
            <span>{actionError}</span>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          <div className="kw-card p-5 sm:p-6">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Documents
            </span>
            <div className="flex items-baseline gap-2.5 mt-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {activeDocuments.length}
              </p>
              <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/70">
                {completedCount} Indexed
              </span>
            </div>
          </div>
          <div className="kw-card p-5 sm:p-6">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Indexed Chunks
            </span>
            <div className="flex items-baseline gap-2.5 mt-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-brand-blue tracking-tight">
                {totalChunks}
              </p>
              <span className="text-[11px] font-semibold text-brand-blue bg-brand-blueTint px-2.5 py-0.5 rounded-full border border-brand-blue/15">
                BGE-M3 + SPLADE++
              </span>
            </div>
          </div>
          <div className="kw-card p-5 sm:p-6">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Storage Used
            </span>
            <div className="flex items-baseline gap-2.5 mt-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {formatBytes(totalSize)}
              </p>
              <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                GridFS Vault
              </span>
            </div>
          </div>
        </div>

        {/* Repository List / Table */}
        <div className="kw-card p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 sm:pb-5 mb-4 sm:mb-5 border-b border-surface-divider gap-3.5">
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                Repository Files
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                PDF assets stored in GridFS and indexed into Pinecone dense &amp; sparse namespaces
              </p>
            </div>

            <div className="relative w-full sm:w-72 flex-shrink-0">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                aria-label="Search documents by filename"
                placeholder="Search documents by name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="kw-input h-10 pl-10 pr-4 text-xs"
              />
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="text-center py-12 sm:py-16 px-4 bg-brand-iceLight rounded-card border border-dashed border-brand-iceBorder">
              <div className="w-12 h-12 rounded-2xl bg-white border border-brand-iceBorder flex items-center justify-center text-slate-400 mx-auto mb-3 shadow-2xs">
                <FileText className="w-6 h-6 stroke-[1.8]" />
              </div>
              <p className="text-sm font-bold text-slate-800">No documents found</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                {searchQuery ? 'Try adjusting your search query.' : 'Upload PDFs inside a chat to get started.'}
              </p>
              <Button variant="primary" size="md" onClick={() => setUploadModalOpen(true)}>
                <UploadCloud className="w-4 h-4" />
                <span>Upload Document</span>
              </Button>
            </div>
          ) : (
            <>
              {/* Mobile stacked cards (< md) */}
              <div className="space-y-3 md:hidden">
                {filteredDocs.map((doc) => {
                  const badge = STATUS_BADGE_MAP[doc.ingestionStatus] || {
                    label: doc.ingestionStatus || 'UPLOADED',
                    pill: 'text-amber-800 bg-amber-50 border border-amber-200/80',
                    dot: 'bg-amber-500'
                  };
                  return (
                    <div
                      key={doc._id}
                      className="p-3.5 rounded-card border border-brand-iceBorder bg-surface-subtle space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-control bg-rose-50 text-rose-500 flex items-center justify-center shrink-0 border border-rose-100">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {doc.originalName || doc.filename}
                            </p>
                            <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                              <span className="whitespace-nowrap">{formatBytes(doc.fileSize)}</span>
                              <span className="whitespace-nowrap">&bull; {doc.totalPages ?? doc.pageCount ?? 0} pages</span>
                              <span className="text-brand-blue font-semibold whitespace-nowrap">
                                &bull;{' '}
                                {doc.ingestionStatus === 'DEINDEXED' ? (
                                  <span className="text-slate-400">0 chunks</span>
                                ) : (
                                  `${doc.totalChunks ?? doc.chunksCount ?? 0} chunks`
                                )}
                              </span>
                            </p>
                          </div>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5 flex-shrink-0 ${badge.pill}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`}></span>
                          <span>{badge.label}</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-surface-divider">
                        <span className="text-[11px] text-slate-500 font-medium">
                          Added {formatTimeAgo(doc.createdAt)}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => documentService.openDocument(doc._id, doc.originalName || doc.filename, true)}
                            aria-label="Download PDF"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-brand-blue hover:bg-brand-blueTint transition-colors"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {doc.ingestionStatus === 'FAILED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                setActionError('');
                                try {
                                  await reprocessDocument(doc._id);
                                } catch (error) {
                                  setActionError(error.response?.data?.message || 'Could not retry document processing.');
                                }
                              }}
                              aria-label="Retry document processing"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-600 hover:bg-amber-50 transition-colors"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError('');
                              setDocToDelete(doc);
                            }}
                            aria-label="Delete document"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Tablet Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[680px]">
                  <thead>
                    <tr className="border-b border-surface-divider text-slate-500 uppercase tracking-wider font-bold text-[11px]">
                      <th className="pb-3.5 pl-2">Document Name</th>
                      <th className="pb-3.5">Size</th>
                      <th className="pb-3.5">Pages</th>
                      <th className="pb-3.5">Chunks</th>
                      <th className="pb-3.5">Status</th>
                      <th className="pb-3.5">Added</th>
                      <th className="pb-3.5 text-right pr-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-divider">
                    {filteredDocs.map((doc) => {
                      const badge = STATUS_BADGE_MAP[doc.ingestionStatus] || {
                        label: doc.ingestionStatus || 'UPLOADED',
                        pill: 'text-amber-800 bg-amber-50 border border-amber-200/80',
                        dot: 'bg-amber-500'
                      };
                      return (
                        <tr key={doc._id} className="hover:bg-brand-iceLight transition-colors group">
                          <td className="py-3.5 pl-2 font-bold text-slate-900">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-control bg-rose-50 text-rose-500 flex items-center justify-center shrink-0 border border-rose-100">
                                <FileText className="w-4 h-4 stroke-[2]" />
                              </div>
                              <span className="truncate max-w-xs font-semibold group-hover:text-brand-blue transition-colors">
                                {doc.originalName || doc.filename}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 text-slate-600 font-semibold whitespace-nowrap">
                            {formatBytes(doc.fileSize)}
                          </td>
                          <td className="py-3.5 text-slate-600 font-medium whitespace-nowrap">
                            {doc.totalPages ?? doc.pageCount ?? 0}
                          </td>
                          <td className="py-3.5 text-brand-blue font-bold whitespace-nowrap">
                            {doc.ingestionStatus === 'DEINDEXED' ? (
                              <span className="text-slate-400">0</span>
                            ) : (
                              doc.totalChunks ?? doc.chunksCount ?? 0
                            )}
                          </td>
                          <td className="py-3.5 whitespace-nowrap">
                            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 ${badge.pill}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`}></span>
                              <span>{badge.label}</span>
                            </span>
                          </td>
                          <td className="py-3.5 text-slate-500 font-medium whitespace-nowrap">
                            {formatTimeAgo(doc.createdAt)}
                          </td>
                          <td className="py-3.5 text-right pr-2 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => documentService.openDocument(doc._id, doc.originalName || doc.filename, true)}
                                aria-label="Download PDF"
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-brand-blue hover:bg-brand-blueTint transition-colors cursor-pointer"
                                title="Download PDF"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              {doc.ingestionStatus === 'FAILED' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setActionError('');
                                    try {
                                      await reprocessDocument(doc._id);
                                    } catch (error) {
                                      setActionError(error.response?.data?.message || 'Could not retry document processing.');
                                    }
                                  }}
                                  aria-label="Retry document processing"
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                                  title="Retry document processing"
                                >
                                  <RefreshCw className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError('');
                                  setDocToDelete(doc);
                                }}
                                aria-label="Delete document"
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Delete document"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(docToDelete)}
        title="Delete PDF?"
        message={`Remove "${docToDelete?.originalName || docToDelete?.filename}" and delete its indexed vectors?`}
        keepLabel="Keep"
        confirmLabel="Delete"
        confirmingLabel="Deleting..."
        loading={deletingDoc}
        error={deleteError}
        onCancel={() => {
          if (!deletingDoc) {
            setDocToDelete(null);
            setDeleteError('');
          }
        }}
        onConfirm={async () => {
          if (!docToDelete) return;
          setDeletingDoc(true);
          setDeleteError('');
          try {
            await removeDocument(docToDelete._id);
            setDocToDelete(null);
          } catch (err) {
            setDeleteError(err.response?.data?.message || err.message || 'Could not delete document.');
          } finally {
            setDeletingDoc(false);
          }
        }}
      />
    </AppLayout>
  );
};

export default DocumentsPage;
