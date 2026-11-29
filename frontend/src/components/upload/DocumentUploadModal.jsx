import React, { useState, useRef, useEffect } from 'react';
import { useChat } from '../../hooks/useChat';
import { documentService } from '../../services/documentService';
import { formatBytes } from '../../utils/formatters';
import ConfirmModal from '../common/ConfirmModal';
import Button from '../common/Button';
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

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !uploading && !docToDelete && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, uploading, docToDelete, onClose]);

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
    <div
      className="kw-modal-backdrop"
      onClick={() => {
        if (!uploading && onClose) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div
        className="kw-modal-shell max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-surface-divider flex items-center justify-between gap-3 bg-surface-subtle">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-control bg-brand-blue flex items-center justify-center text-white shadow-button-blue flex-shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 id="upload-modal-title" className="text-sm sm:text-lg font-bold text-slate-900 leading-snug">
                Knowledge Base &amp; Ingestion
              </h3>
              <p className="hidden sm:block text-xs text-slate-600 truncate">
                Upload PDFs to chunk, embed, and index into Pinecone for RAG queries
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer disabled:opacity-40 flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div className="kw-alert-error" role="alert">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {uploadNotice && !error && (
            <div className="kw-alert-success" role="status">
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
            role="button"
            tabIndex={0}
            aria-label="Select or drag and drop a PDF file"
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`border-2 border-dashed rounded-card p-5 sm:p-7 text-center cursor-pointer transition-all ${
              dragOver
                ? 'border-brand-blue bg-blue-50 scale-[1.01]'
                : 'border-brand-iceBorder bg-brand-iceLight hover:border-brand-blue hover:bg-white'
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

            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-brand-blueTint border border-brand-blue/15 flex items-center justify-center mx-auto mb-3.5 text-brand-blue">
              {uploading ? (
                <Loader2 className="w-6 h-6 sm:w-7 sm:h-7 animate-spin" />
              ) : (
                <UploadCloud className="w-6 h-6 sm:w-7 sm:h-7" />
              )}
            </div>

            {uploading ? (
              <div className="space-y-2.5 max-w-sm mx-auto">
                <div className="text-xs sm:text-sm font-bold text-slate-900">{uploadStage}</div>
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
                <p className="text-xs sm:text-sm font-bold text-slate-900 mb-1">
                  Click to select or drag and drop a PDF file
                </p>
                <p className="text-xs text-slate-500">
                  Maximum file size 25 MB &bull; High-accuracy hybrid parsing
                </p>
              </div>
            )}
          </div>

          {/* Uploaded Documents List */}
          {conversationDocuments.length > 0 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Conversation Documents ({conversationDocuments.length})
                </span>
                <div className="flex items-center gap-3 text-xs">
                  <button type="button" onClick={selectAll} className="text-brand-blue hover:underline font-bold cursor-pointer">
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button type="button" onClick={deselectAll} className="text-slate-600 hover:text-slate-900 font-bold cursor-pointer">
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
                      className={`p-3 sm:p-3.5 rounded-card border flex items-center justify-between gap-2.5 cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-blue-50/70 border-brand-blue/45 shadow-2xs'
                          : 'bg-white border-brand-iceBorder hover:bg-surface-subtle'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 overflow-hidden min-w-0 flex-1">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border flex-shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-brand-blue border-brand-blue text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <FileText className="w-5 h-5 text-rose-500 flex-shrink-0" />
                        <div className="overflow-hidden min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <h5 className="text-xs font-bold text-slate-900 truncate max-w-[150px] sm:max-w-[230px]">
                              {doc.originalName || doc.filename}
                            </h5>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex-shrink-0 ${stageInfo.badge}`}
                            >
                              {stageInfo.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                            <span className="whitespace-nowrap">{formatBytes(doc.fileSize)}</span>
                            <span className="whitespace-nowrap">&bull; {doc.pageCount || 0} pages</span>
                            <span className="whitespace-nowrap">&bull; {doc.chunksCount || 0} chunks</span>
                          </div>
                          {doc.ingestionStatus === 'FAILED' && doc.ingestionError && (
                            <p className="text-[11px] text-rose-600 truncate mt-0.5">{doc.ingestionError}</p>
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
                          aria-label="Download original PDF"
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-brand-blue hover:bg-brand-blueTint transition-colors"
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
                            aria-label="Retry indexing"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-600 hover:bg-amber-50 transition-colors"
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
                          aria-label="Delete document"
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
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
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-t border-surface-divider bg-surface-subtle flex items-center justify-end gap-2.5 flex-shrink-0">
          <Button variant="outline" size="md" disabled={uploading} onClick={onClose}>
            Close
          </Button>
          <Button
            variant="primary"
            size="md"
            loading={uploading}
            disabled={currentConversation?.status && currentConversation.status !== 'ACTIVE'}
            onClick={() => {
              if (!uploading) fileInputRef.current?.click();
            }}
          >
            <span>
              {uploading
                ? 'Uploading...'
                : conversationDocuments.length > 0
                  ? 'Upload Another PDF'
                  : 'Upload PDF'}
            </span>
          </Button>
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
