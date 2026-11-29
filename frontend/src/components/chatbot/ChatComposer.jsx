import React, { useState, useRef, useEffect } from 'react';
import {
  Paperclip,
  ArrowUp,
  Square,
  FileText,
  X,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { useChat } from '../../hooks/useChat';

const IN_FLIGHT_STATUSES = ['UPLOADED', 'PROCESSING', 'EXTRACTING', 'CHUNKING', 'EMBEDDING', 'INDEXING'];

const STAGE_LABELS = {
  UPLOADED: 'Document uploaded',
  PROCESSING: 'Queued for processing',
  EXTRACTING: 'Extracting PDF text',
  CHUNKING: 'Splitting into chunks',
  EMBEDDING: 'Generating embeddings',
  INDEXING: 'Indexing in Pinecone',
  COMPLETED: 'Completed',
  FAILED: 'Failed'
};

const ChatComposer = ({
  onOpenUpload,
  value: externalValue,
  onChange: externalOnChange,
  disabled = false,
  readOnly = false,
  pendingProcessing = false,
  conversationDocs = [],
  readyNotice = false,
  onDismissReady
}) => {
  const {
    sendMessage,
    isStreaming,
    stopGeneration,
    selectedDocumentIds,
    reprocessDocument
  } = useChat();

  const [internalInput, setInternalInput] = useState('');
  const isControlled = externalValue !== undefined;
  const input = isControlled ? externalValue : internalInput;
  const setInput = isControlled ? externalOnChange : setInternalInput;
  const textareaRef = useRef(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  useEffect(() => {
    if (externalValue && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [externalValue]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    if (!input.trim() || isStreaming || disabled || readOnly || pendingProcessing) return;
    if (onDismissReady) onDismissReady();
    sendMessage(input.trim());
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const docsInScope = conversationDocs;
  const pendingDocs = docsInScope.filter((d) => IN_FLIGHT_STATUSES.includes(d.ingestionStatus));
  const failedDocs = docsInScope.filter((d) => d.ingestionStatus === 'FAILED');
  const activeDocs = docsInScope.filter((d) => selectedDocumentIds.includes(d._id) || IN_FLIGHT_STATUSES.includes(d.ingestionStatus));
  const isBlocked = disabled || readOnly || pendingProcessing;

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 pb-2 pt-1">
      {pendingProcessing && !readOnly && (
        <div
          className="mb-2 px-3.5 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-1.5"
          role="status"
        >
          <div className="flex items-center gap-2 font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600 flex-shrink-0" />
            <span>Document ingestion in progress. Querying unlocks as soon as indexing completes.</span>
          </div>
          {pendingDocs.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pl-5">
              {pendingDocs.map((doc) => (
                <span
                  key={doc._id}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white border border-amber-200 text-[10px] font-medium text-slate-700"
                >
                  <FileText className="w-3 h-3 text-rose-500" />
                  <span className="truncate max-w-[140px]">{doc.originalName || doc.filename}</span>
                  <span className="text-amber-700 font-bold">
                    &bull; {STAGE_LABELS[doc.ingestionStatus] || doc.ingestionStatus}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {!pendingProcessing && readyNotice && !readOnly && (
        <div
          className="mb-2 px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold flex items-center justify-between"
          role="status"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
            <span>Document ready. You can start asking questions.</span>
          </span>
          {onDismissReady && (
            <button
              type="button"
              onClick={onDismissReady}
              className="p-0.5 text-emerald-700 hover:text-emerald-950"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {failedDocs.length > 0 && !readOnly && (
        <div
          className="mb-2 px-3.5 py-2 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] space-y-1"
          role="alert"
        >
          {failedDocs.map((doc) => (
            <div key={doc._id} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                <span className="font-semibold truncate max-w-[160px]">{doc.originalName || doc.filename}:</span>
                <span className="truncate">{doc.ingestionError || 'Ingestion failed.'}</span>
              </span>
              <button
                type="button"
                onClick={() => reprocessDocument(doc._id)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 font-bold flex-shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Active Knowledge Context Chips (if any documents selected/uploading) */}
      {!readOnly && activeDocs.length > 0 && (
        <div className="flex items-center gap-2 mb-2 overflow-x-auto pb-1 text-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#3730FF]" />
            Context:
          </span>
          {activeDocs.map((doc) => {
            const isDocPending = IN_FLIGHT_STATUSES.includes(doc.ingestionStatus);
            return (
              <div
                key={doc._id}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#D9EAF7] text-slate-700 text-[11px] shadow-2xs font-medium flex-shrink-0"
              >
                <FileText className="w-3 h-3 text-rose-500" />
                <span className="truncate max-w-[140px]">{doc.originalName || doc.filename}</span>
                {isDocPending && (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    {STAGE_LABELS[doc.ingestionStatus] || doc.ingestionStatus}
                  </span>
                )}
              </div>
            );
          })}
          {!readOnly && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="text-[10px] text-[#3730FF] hover:underline font-bold transition-colors ml-1"
            >
              Manage Docs
            </button>
          )}
        </div>
      )}

      {/* Main Input Capsule matching Reference Image 1 */}
      <div className="relative flex items-center bg-white border border-[#D9EAF7] rounded-full sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 shadow-xs hover:border-[#3730FF]/35 focus-within:border-[#3730FF] focus-within:ring-2 focus-within:ring-[#3730FF]/15 transition-all duration-150">
        {/* Paperclip attachment icon on left */}
        <button
          type="button"
          onClick={onOpenUpload}
          disabled={disabled || readOnly}
          className="w-8 h-8 rounded-full bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#3730FF] flex items-center justify-center shrink-0 mr-2.5 transition-colors border border-[#3730FF]/15 disabled:opacity-50 disabled:cursor-not-allowed"
          title={readOnly ? 'Conversation has ended' : 'Upload / Connect Documents'}
        >
          <Paperclip className="w-4 h-4 stroke-[2.2]" />
        </button>

        {/* Input Textarea */}
        <div className="flex-grow min-w-0 pr-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            disabled={isBlocked}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              readOnly
                ? 'This conversation has ended. Start a new chat to continue.'
                : pendingProcessing
                  ? 'Indexing PDF(s)... Please wait until processing completes.'
                  : 'Ask anything across enterprise docs...'
            }
            className="w-full bg-transparent border-0 p-0 text-xs sm:text-sm font-medium text-slate-900 focus:ring-0 focus:outline-none placeholder:text-slate-400 resize-none max-h-28 pt-1 leading-relaxed"
          />
        </div>

        {/* Send or Stop Button on right */}
        {isStreaming ? (
          <button
            type="button"
            onClick={stopGeneration}
            className="w-8 h-8 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shrink-0 transition-transform active:scale-95 shadow-xs"
            title="Stop generation"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSend}
            disabled={isBlocked || !input.trim()}
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-150 ${
              input.trim() && !isBlocked
                ? 'bg-[#3730FF] hover:bg-[#2D28E0] text-white shadow-xs active:scale-95 cursor-pointer'
                : 'bg-slate-100 text-slate-300 cursor-not-allowed'
            }`}
            title="Send query"
          >
            <ArrowUp className="w-4 h-4 stroke-[2.5]" />
          </button>
        )}
      </div>

      {/* Subtitle indicator below input */}
      <div className="flex items-center justify-end px-3 mt-2 text-[11px] text-slate-400 font-medium">
        <span className="hidden sm:inline-block">
          Press <kbd className="font-mono bg-white border border-[#D9EAF7] px-1 py-0.5 rounded text-[9px] shadow-2xs text-slate-500">Enter</kbd> to send
        </span>
      </div>
    </div>
  );
};

export default ChatComposer;
