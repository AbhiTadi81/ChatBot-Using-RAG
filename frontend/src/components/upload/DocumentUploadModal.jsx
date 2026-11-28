import React, { useState, useRef } from 'react';
import { useChat } from '../../hooks/useChat';
import { formatBytes } from '../../utils/formatters';
import {
  UploadCloud,
  FileText,
  X,
  Trash2,
  Loader2,
  AlertCircle,
  Layers,
  Check
} from 'lucide-react';

const DocumentUploadModal = ({ isOpen, onClose }) => {
  const {
    documents,
    currentConversation,
    uploadDocument,
    removeDocument,
    selectedDocumentIds,
    setSelectedDocumentIds,
    loadDocuments
  } = useChat();

  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const conversationDocuments = currentConversation
    ? documents.filter((document) => document.conversationId === currentConversation._id)
    : [];

  if (!isOpen) return null;

  const handleFileDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      processSelectedFile(files[0]);
    }
  };

  const handleFileInput = (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processSelectedFile(files[0]);
    }
  };

  const processSelectedFile = async (file) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF documents are supported at this time.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('File size exceeds the 25 MB limit.');
      return;
    }

    setError('');
    setUploading(true);
    setUploadProgress(5);
    setUploadStage('Uploading document to secure storage...');

    try {
      const progressTracker = (pct) => {
        if (pct >= 100) {
          setUploadStage('Saving the document and queuing background processing...');
          setUploadProgress(48);
        } else {
          setUploadProgress(Math.min(5 + Math.round(pct * 0.4), 45));
        }
      };

      const res = await uploadDocument(file, progressTracker);
      if (res.success) {
        setUploadProgress(50);
        setUploadStage('Document stored. Processing in the background...');
        let status = res.data?.ingestionStatus || 'PROCESSING';
        for (let attempt = 0; attempt < 30 && status === 'PROCESSING'; attempt += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 2000));
          const refreshed = await loadDocuments(res.data?.conversationId);
          const currentDocument = refreshed.find((item) => item._id === res.data?._id);
          status = currentDocument?.ingestionStatus || status;
          if (status === 'COMPLETED') {
            setUploadProgress(100);
            setUploadStage('Document indexed and ready.');
          } else if (status === 'FAILED') {
            throw new Error(currentDocument.ingestionError || 'Document processing failed.');
          }
        }
        if (status === 'PROCESSING') {
          setUploadStage('Still processing. You can continue chatting and check back shortly.');
        }
        setTimeout(() => {
          setUploading(false);
          setUploadProgress(0);
          setUploadStage('');
        }, 1200);
      } else {
        setError(res.message || 'Upload processing failed.');
        setUploading(false);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Error processing document.');
      setUploading(false);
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
                  return (
                    <div
                      key={doc._id}
                      onClick={() => toggleSelectDoc(doc._id)}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-blue-50/60 border-[#3730FF]/50 shadow-2xs'
                          : 'bg-white border-[#D9EAF7] hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                            isSelected
                              ? 'bg-[#3730FF] border-[#3730FF] text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <FileText className="w-5 h-5 text-rose-500 flex-shrink-0" />
                        <div className="overflow-hidden">
                          <h5 className="text-xs font-bold text-slate-900 truncate max-w-sm">
                            {doc.originalName || doc.filename}
                          </h5>
                          <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span>{formatBytes(doc.fileSize)}</span>
                            <span>&bull;</span>
                            <span>{doc.pageCount || 1} pages</span>
                            <span>&bull;</span>
                            <span>{doc.chunksCount || 0} chunks</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Delete ${doc.originalName || doc.filename}?`)) {
                            removeDocument(doc._id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Delete document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
              if (conversationDocuments.length === 0) {
                fileInputRef.current?.click();
              } else {
                onClose();
              }
            }}
            disabled={uploading}
            className="px-6 py-2.5 rounded-xl bg-[#3730FF] hover:bg-[#2D28E0] text-white text-xs font-bold shadow-xs transition-all active:scale-95 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <span>Upload</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocumentUploadModal;
