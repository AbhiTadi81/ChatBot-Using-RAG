import React, { useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import { useChat } from '../hooks/useChat';
import { formatBytes, formatTimeAgo } from '../utils/formatters';
import {
  FileText,
  UploadCloud,
  Trash2,
  CheckCircle2,
  Search,
  Layers,
  ArrowRight
} from 'lucide-react';
import DocumentUploadModal from '../components/upload/DocumentUploadModal';

const DocumentsPage = () => {
  const { documents, removeDocument } = useChat();
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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
          className="px-5 py-2.5 rounded-full bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold shadow-pill flex items-center gap-2"
        >
          <UploadCloud className="w-4 h-4" />
          <span>Upload New PDF</span>
        </button>
      }
    >
      <div className="max-w-7xl mx-auto space-y-8">
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white rounded-3xl p-6 border border-brand-iceBorder shadow-soft-card">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Documents</span>
            <p className="text-3xl font-extrabold text-slate-900 mt-2">{documents.length}</p>
          </div>
          <div className="bg-white rounded-3xl p-6 border border-brand-iceBorder shadow-soft-card">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Indexed Chunks</span>
            <p className="text-3xl font-extrabold text-brand-blue mt-2">{totalChunks}</p>
          </div>
          <div className="bg-white rounded-3xl p-6 border border-brand-iceBorder shadow-soft-card">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Storage Used</span>
            <p className="text-3xl font-extrabold text-slate-900 mt-2">{formatBytes(totalSize)}</p>
          </div>
        </div>

        {/* Document Table Card */}
        <div className="bg-white rounded-[32px] p-7 border border-brand-iceBorder shadow-soft-card">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-6 border-b border-brand-iceBorder gap-4">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900">Repository Files</h3>
              <p className="text-xs text-slate-500">All PDF assets processed by PyPDF and embedded into Pinecone</p>
            </div>

            {/* Search */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search documents..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-brand-ice/60 border border-brand-iceBorder rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand-blue"
              />
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="text-center py-16 bg-brand-ice/30 rounded-2xl border border-dashed border-brand-iceBorder">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-bold text-slate-700">No documents found</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">Upload PDFs to get started with RAG intelligence.</p>
              <button
                onClick={() => setUploadModalOpen(true)}
                className="px-5 py-2.5 rounded-full bg-brand-blue text-white text-xs font-bold shadow-pill hover:bg-brand-blueDark"
              >
                Upload Document
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-iceBorder text-slate-400 uppercase tracking-wider font-bold">
                    <th className="pb-3.5 pl-2">Document Name</th>
                    <th className="pb-3.5">Size</th>
                    <th className="pb-3.5">Pages</th>
                    <th className="pb-3.5">Chunks</th>
                    <th className="pb-3.5">Indexing Status</th>
                    <th className="pb-3.5">Date Added</th>
                    <th className="pb-3.5 text-right pr-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-iceBorder">
                  {filteredDocs.map((doc) => (
                    <tr key={doc._id} className="hover:bg-brand-ice/30 transition-colors">
                      <td className="py-4 pl-2 font-bold text-slate-900 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0 border border-brand-iceBorder">
                          <FileText className="w-4 h-4" />
                        </div>
                        <span className="truncate max-w-xs">{doc.originalName || doc.filename}</span>
                      </td>
                      <td className="py-4 text-slate-600 font-medium">{formatBytes(doc.fileSize)}</td>
                      <td className="py-4 text-slate-600 font-medium">{doc.pageCount || 1}</td>
                      <td className="py-4 text-brand-blue font-bold">{doc.chunksCount || 0}</td>
                      <td className="py-4">
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>READY</span>
                        </span>
                      </td>
                      <td className="py-4 text-slate-500 font-medium">{formatTimeAgo(doc.createdAt)}</td>
                      <td className="py-4 text-right pr-2">
                        <button
                          onClick={() => {
                            if (window.confirm(`Delete ${doc.originalName || doc.filename}?`)) {
                              removeDocument(doc._id);
                            }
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
    </AppLayout>
  );
};

export default DocumentsPage;
