import React, { useState, useRef } from 'react';
import { useChat } from '../../hooks/useChat';
import { documentService } from '../../services/documentService';
import { formatBytes } from '../../utils/formatters';
import ConfirmModal from '../common/ConfirmModal';
import {
  UploadCloud,
  FileText,
  X,
  Trash2,
  Loader2,
  AlertCircle,
  Layers,
  Check,
  Download,
  RefreshCw
} from 'lucide-react';

const INGESTION_STAGES = {
  UPLOADED: { label: 'Document uploaded', pct: 25, badge: 'bg-blue-50 text-brand-blue border-brand-blue/20' },
  PROCESSING: { label: 'Queued for processing', pct: 35, badge: 'bg-blue-50 text-brand-blue border-brand-blue/20' },
  EXTRACTING: { label: 'Extracting PDF text', pct: 50, badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  CHUNKING: { label: 'Splitting into chunks', pct: 65, badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  EMBEDDING: { label: 'Generating embeddings', pct: 80, badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  INDEXING: { label: 'Indexing in Pinecone', pct: 92, badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  COMPLETED: { label: 'Completed', pct: 100, badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  FAILED: { label: 'Failed', pct: 0, badge: 'bg-rose-50 text-rose-700 border-rose-200' }
};

const NON_TERMINAL_STATUSES = ['UPLOADED', 'PROCESSING', 'EXTRACTING', 'CHUNKING', 'EMBEDDING', 'INDEXING'];

const hasPdfMagicHeader = async (file) => {
  try {
    const buffer = await file.slice(0, 5).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    return (
      bytes.length >= 5 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    );
  } catch {
    return false;
  }
};

const DocumentUploadModal = ({ isOpen, onClose }) => {
  const {
    documents,
    currentConversation,
    uploadDocument,
    removeDocument,
    reprocessDocument,
    selectedDocumentIds,
    setSelectedDocumentIds
  } = useChat();

  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState('');
  const [uploadNotice, setUploadNotice] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [docToDelete, setDocToDelete] = useState(null);
  const [deletingDoc, setDeletingDoc] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const fileInputRef = useRef(null);
  const uploadLockRef = useRef(false);

  const conversationDocuments = currentConversation
    ? documents.filter((document) => document.conversationId === currentConversation._id)
    : [];

  if (!isOpen) return null;

  const handleFileDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (uploadLockRef.current) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      processSelectedFiles(files);
    }
  };

  const handleFileInput = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (uploadLockRef.current) return;
    if (files.length > 0) {
      processSelectedFiles(files);
    }
  };

  const processSelectedFiles = async (files) => {
    if (uploadLockRef.current) return;
    setError('');
    setUploadNotice('');

    if (currentConversation?.status && currentConversation.status !== 'ACTIVE') {
      setError('Cannot upload files to an ended conversation. Start a new chat to continue.');
      return;
    }

    const allowedMimes = new Set(['application/pdf', 'application/x-pdf', 'application/octet-stream', '']);
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith('.pdf') || !allowedMimes.has(file.mimetype || file.type || '')) {
        setError(`'${file.name}' rejected: only PDF documents are supported.`);
        return;
      }
      if (file.size === 0) {
        setError(`'${file.name}' is empty (0 bytes) and cannot be uploaded.`);
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        setError(`'${file.name}' exceeds the 25 MB size limit.`);
        return;
      }
      const validHeader = await hasPdfMagicHeader(file);
      if (!validHeader) {
        setError(`'${file.name}' is corrupted or not a genuine PDF (missing %PDF- signature).`);
        return;
      }
    }

    uploadLockRef.current = true;
    setUploading(true);

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const prefix = files.length > 1 ? `(${i + 1}/${files.length}) ` : '';
        setUploadProgress(5);
        setUploadStage(`${prefix}Uploading ${file.name} (${formatBytes(file.size)})...`);

        const progressTracker = (pct) => {
          setUploadProgress(Math.max(5, Math.min(95, pct)));
          if (pct >= 100) {
            setUploadStage(`${prefix}Saving PDF to GridFS and queuing background indexing...`);
          }
        };

        const res = await uploadDocument(file, progressTracker);
        if (!res.success) {
          throw new Error(res.message || `Upload failed for ${file.name}`);
        }
        setUploadProgress(100);
        setUploadStage(`${prefix}${file.name} uploaded successfully.`);
      }

      setUploadNotice(
        'PDF uploaded successfully. Document ingestion in progress — you can close this modal and track progress live in chat.'
      );
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Upload failed. Please try again.');
    } finally {
      uploadLockRef.current = false;
      setUploading(false);
      setUploadProgress(0);
      setUploadStage('');
    }
  };

  const toggleSelectDoc = (id) => {
    if (selectedDocumentIds.includes(id)) {
      setSelectedDocumentIds(selectedDocumentIds.filter((docId) => docId !== id));
    } else {
      setSelectedDocumentIds([...selectedDocumentIds, id]);
    }
  };

  const selectAll = () => {
    setSelectedDocumentIds(conversationDocuments.map((d) => d._id));
  };

  const deselectAll = () => {
    setSelectedDocumentIds([]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fadeInUp">
      <div className="w-full max-w-2xl bg-white border border-brand-iceBorder rounded-[32px] shadow-floating flex flex-col max-h-[90vh] overflow-hidden">
        {/* Modal Header */}
        <div className="p-6 border-b border-brand-iceBorder flex items-center justify-between bg-brand-ice/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-blue flex items-center justify-center text-white shadow-md shadow-brand-blue/20">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Knowledge Base & Ingestion</h3>
              <p className="text-xs text-slate-500">
                Upload PDFs to chunk, embed, and index into Pinecone for RAG queries
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5 font-medium">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {uploadNotice && !error && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5 font-medium">
              <Check className="w-4 h-4 flex-shrink-0 text-emerald-600" />
              <span>{uploadNotice}</span>
            </div>
          )}

          {/* Drag & Drop Upload Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleFileDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all ${
              dragOver
                ? 'border-brand-blue bg-blue-50 scale-[1.01]'
                : 'border-brand-iceBorder bg-brand-ice/40 hover:border-brand-blue hover:bg-white'
            } ${uploading ? 'pointer-events-none opacity-80' : ''}`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={handleFileInput}
              className="hidden"
            />

            <div className="w-14 h-14 rounded-2xl bg-brand-blue/10 border border-brand-blue/20 flex items-center justify-center mx-auto mb-4 text-brand-blue">
              {uploading ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : (
                <UploadCloud className="w-7 h-7" />
              )}
            </div>

            {uploading ? (
              <div className="space-y-3 max-w-sm mx-auto">
                <div className="text-sm font-bold text-slate-800">{uploadStage}</div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-blue transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <div className="text-xs font-semibold text-brand-blue">{uploadProgress}% complete</div>
              </div>
            ) : (
              <div>
                <p className="text-sm font-bold text-slate-900 mb-1">
                  Click to select or drag and drop a PDF file
                </p>
                <p className="text-xs text-slate-500">
                  Maximum file size 25 MB &bull; High accuracy semantic parsing
                </p>
              </div>
            )}
          </div>

          {/* Uploaded Documents List */}
          {conversationDocuments.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Conversation Documents ({conversationDocuments.length})
                </span>
                <div className="flex items-center gap-3 text-xs">
                  <button onClick={selectAll} className="text-[#3730FF] hover:underline font-bold cursor-pointer">
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button onClick={deselectAll} className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer">
                    Deselect All
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {conversationDocuments.map((doc) => {
                  const isSelected = selectedDocumentIds.includes(doc._id);
                  const stageInfo = INGESTION_STAGES[doc.ingestionStatus] || INGESTION_STAGES.PROCESSING;
                  const isInFlight = NON_TERMINAL_STATUSES.includes(doc.ingestionStatus);
                  return (
                    <div
                      key={doc._id}
                      onClick={() => toggleSelectDoc(doc._id)}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-blue-50/60 border-[#3730FF]/50 shadow-2xs'
                          : 'bg-white border-[#D9EAF7] hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 overflow-hidden min-w-0">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border flex-shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[#3730FF] border-[#3730FF] text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <FileText className="w-5 h-5 text-rose-500 flex-shrink-0" />
                        <div className="overflow-hidden min-w-0">
                          <div className="flex items-center gap-2">
                            <h5 className="text-xs font-bold text-slate-900 truncate max-w-[220px]">
                              {doc.originalName || doc.filename}
                            </h5>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex-shrink-0 ${stageInfo.badge}`}
                            >
                              {stageInfo.label}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span>{formatBytes(doc.fileSize)}</span>
                            <span>&bull;</span>
                            <span>{doc.pageCount || 0} pages</span>
                            <span>&bull;</span>
                            <span>{doc.chunksCount || 0} chunks</span>
                          </div>
                          {doc.ingestionStatus === 'FAILED' && doc.ingestionError && (
                            <p className="text-[10px] text-rose-600 truncate mt-0.5">{doc.ingestionError}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            documentService.openDocument(doc._id, doc.originalName || doc.filename, true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand-blue hover:bg-blue-50 transition-colors"
                          title="Download original PDF"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        {doc.ingestionStatus === 'FAILED' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              reprocessDocument(doc._id);
                            }}
                            className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-50 transition-colors"
                            title="Retry indexing"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isInFlight}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteError('');
                            setDocToDelete(doc);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          title={isInFlight ? 'Wait for indexing to finish' : 'Delete document'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-[#D9EAF7] bg-slate-50/60 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-slate-600 hover:text-slate-900 text-xs font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              if (uploading) return;
              fileInputRef.current?.click();
            }}
            disabled={uploading || (currentConversation?.status && currentConversation.status !== 'ACTIVE')}
            className="px-6 py-2.5 rounded-xl bg-[#3730FF] hover:bg-[#2D28E0] text-white text-xs font-bold shadow-xs transition-all active:scale-95 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <span>{conversationDocuments.length > 0 ? 'Upload Another PDF' : 'Upload PDF'}</span>
            )}
          </button>
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(docToDelete)}
        title="Delete PDF?"
        message={`Remove "${docToDelete?.originalName || docToDelete?.filename}" from this conversation and delete its indexed data?`}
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
    </div>
  );
};

export default DocumentUploadModal;
