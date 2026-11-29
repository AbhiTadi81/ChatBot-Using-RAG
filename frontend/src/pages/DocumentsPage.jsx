import React, { useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import { useChat } from '../hooks/useChat';
import { formatBytes, formatTimeAgo } from '../utils/formatters';
import {
  FileText,
  UploadCloud,
  Trash2,
  Search,
  RefreshCw
} from 'lucide-react';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';
import ConfirmModal from '../components/common/ConfirmModal';

const DocumentsPage = () => {
  const { documents, removeDocument, reprocessDocument } = useChat();
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionError, setActionError] = useState('');
  const [docToDelete, setDocToDelete] = useState(null);
  const [deletingDoc, setDeletingDoc] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const filteredDocs = documents.filter((d) =>
    (d.originalName || d.filename).toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalSize = documents.reduce((sum, d) => sum + (d.fileSize || 0), 0);
  const totalChunks = documents.reduce((sum, d) => sum + (d.chunksCount || 0), 0);

  return (
    <AppLayout
      title="Document Management"
      subtitle="Manage PDFs, inspect chunk counts, and track vector indexing status"
      actions={
        <button
          onClick={() => setUploadModalOpen(true)}
          className="px-5 py-2.5 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold shadow-button-blue hover:shadow-button-blue-hover active:translate-y-0.5 flex items-center gap-2 transition-all"
        >
          <UploadCloud className="w-4 h-4 stroke-[2.2]" />
          <span>Upload New PDF</span>
        </button>
      }
    >
      <div className="max-w-7xl mx-auto space-y-8">
        {actionError && (
          <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium" role="alert">
            {actionError}
          </div>
        )}
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Documents</span>
            <div className="flex items-baseline gap-2 mt-2">
              <p className="text-3xl font-extrabold text-slate-900 tracking-tight">{documents.length}</p>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">Ready</span>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Indexed Chunks</span>
            <div className="flex items-baseline gap-2 mt-2">
              <p className="text-3xl font-extrabold text-brand-blue tracking-tight">{totalChunks}</p>
              <span className="text-[11px] font-semibold text-brand-blue bg-blue-50 px-2 py-0.5 rounded-full border border-brand-blue/20">1024-dim</span>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Storage Used</span>
            <div className="flex items-baseline gap-2 mt-2">
              <p className="text-3xl font-extrabold text-slate-900 tracking-tight">{formatBytes(totalSize)}</p>
              <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">PDF Encrypted</span>
            </div>
          </div>
        </div>

        {/* Document Table Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-6 border-b border-brand-iceBorder gap-4">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900">Repository Files</h3>
              <p className="text-xs text-slate-500 font-medium">All PDF assets processed by PyPDF and embedded into Pinecone</p>
            </div>

            {/* Search */}
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search documents by name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50/70 border border-brand-iceBorder rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-all font-medium"
              />
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="text-center py-16 bg-brand-ice/30 rounded-2xl border border-dashed border-brand-iceBorder">
              <div className="w-12 h-12 rounded-2xl bg-white border border-brand-iceBorder flex items-center justify-center text-slate-400 mx-auto mb-3 shadow-2xs">
                <FileText className="w-6 h-6 stroke-[1.8]" />
              </div>
              <p className="text-sm font-bold text-slate-800">No documents found</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">Upload PDFs to get started with RAG intelligence.</p>
              <button
                onClick={() => setUploadModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-brand-blue text-white text-xs font-bold shadow-button-blue hover:bg-brand-blueDark transition-all"
              >
                Upload Document
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-iceBorder text-slate-400 uppercase tracking-wider font-bold text-[10px]">
                    <th className="pb-3.5 pl-3">Document Name</th>
                    <th className="pb-3.5">Size</th>
                    <th className="pb-3.5">Pages</th>
                    <th className="pb-3.5">Chunks</th>
                    <th className="pb-3.5">Indexing Status</th>
                    <th className="pb-3.5">Date Added</th>
                    <th className="pb-3.5 text-right pr-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-iceBorder">
                  {filteredDocs.map((doc) => (
                    <tr key={doc._id} className="hover:bg-blue-50/30 transition-colors group">
                      <td className="py-4 pl-3 font-bold text-slate-900 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0 border border-brand-iceBorder shadow-2xs group-hover:border-rose-200 transition-colors">
                          <FileText className="w-4 h-4 stroke-[2]" />
                        </div>
                        <span className="truncate max-w-xs font-semibold group-hover:text-brand-blue transition-colors">
                          {doc.originalName || doc.filename}
                        </span>
                      </td>
                      <td className="py-4 text-slate-600 font-semibold">{formatBytes(doc.fileSize)}</td>
                      <td className="py-4 text-slate-600 font-medium">{doc.pageCount || 1}</td>
                      <td className="py-4 text-brand-blue font-bold">{doc.chunksCount || 0}</td>
                      <td className="py-4">
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 ${
                          doc.ingestionStatus === 'COMPLETED'
                            ? 'text-emerald-800 bg-emerald-50 border border-emerald-200/80'
                            : doc.ingestionStatus === 'FAILED'
                              ? 'text-rose-800 bg-rose-50 border border-rose-200/80'
                              : 'text-amber-800 bg-amber-50 border border-amber-200/80'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            doc.ingestionStatus === 'COMPLETED'
                              ? 'bg-emerald-500'
                              : doc.ingestionStatus === 'FAILED'
                                ? 'bg-rose-500'
                                : 'bg-amber-500'
                          }`}></span>
                          <span>{doc.ingestionStatus || 'UPLOADED'}</span>
                        </span>
                      </td>
                      <td className="py-4 text-slate-500 font-medium">{formatTimeAgo(doc.createdAt)}</td>
                      <td className="py-4 text-right pr-3">
                        {['FAILED', 'PROCESSING'].includes(doc.ingestionStatus) && (
                          <button
                            onClick={async () => {
                              setActionError('');
                              try {
                                await reprocessDocument(doc._id);
                              } catch (error) {
                                setActionError(error.response?.data?.message || 'Could not retry document processing.');
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-brand-blue hover:bg-blue-50 transition-colors"
                            title="Retry document processing"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setDeleteError('');
                            setDocToDelete(doc);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
