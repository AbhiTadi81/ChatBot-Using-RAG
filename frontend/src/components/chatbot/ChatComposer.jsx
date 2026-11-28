import React, { useState, useRef, useEffect } from 'react';
import { Paperclip, ArrowUp, Square, FileText, X, Sparkles } from 'lucide-react';
import { useChat } from '../../hooks/useChat';

const ChatComposer = ({ onOpenUpload, value: externalValue, onChange: externalOnChange, disabled = false }) => {
  const {
    sendMessage,
    isStreaming,
    stopGeneration,
    documents,
    selectedDocumentIds,
    setSelectedDocumentIds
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
    if (!input.trim() || isStreaming || disabled) return;
    sendMessage(input.trim());
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const activeDocs = documents.filter((d) => selectedDocumentIds.includes(d._id));

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 pb-2 pt-1">
      {/* Active Knowledge Context Chips (if any documents selected) */}
      {activeDocs.length > 0 && (
        <div className="flex items-center gap-2 mb-2 overflow-x-auto pb-1 text-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#3730FF]" />
            Context:
          </span>
          {activeDocs.map((doc) => (
            <div
              key={doc._id}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#D9EAF7] text-slate-700 text-[11px] shadow-2xs font-medium flex-shrink-0"
            >
              <FileText className="w-3 h-3 text-rose-500" />
              <span className="truncate max-w-[140px]">{doc.originalName || doc.filename}</span>
              <button
                type="button"
                onClick={() =>
                  setSelectedDocumentIds((prev) => prev.filter((id) => id !== doc._id))
                }
                className="hover:text-rose-500 p-0.5 rounded transition-colors"
                title="Remove from query context"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={onOpenUpload}
            className="text-[10px] text-[#3730FF] hover:underline font-bold transition-colors ml-1"
          >
            Manage Docs
          </button>
        </div>
      )}

      {/* Main Input Capsule matching Reference Image 1 */}
      <div className="relative flex items-center bg-white border border-[#D9EAF7] rounded-full sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 shadow-xs hover:border-[#3730FF]/35 focus-within:border-[#3730FF] focus-within:ring-2 focus-within:ring-[#3730FF]/15 transition-all duration-150">
        {/* Paperclip attachment icon on left */}
        <button
          type="button"
          onClick={onOpenUpload}
          disabled={disabled}
          className="w-8 h-8 rounded-full bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#3730FF] flex items-center justify-center shrink-0 mr-2.5 transition-colors border border-[#3730FF]/15 disabled:opacity-50 disabled:cursor-not-allowed"
          title="Upload / Connect Documents"
        >
          <Paperclip className="w-4 h-4 stroke-[2.2]" />
        </button>

        {/* Input Textarea */}
        <div className="flex-grow min-w-0 pr-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            disabled={disabled}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={disabled ? 'This conversation is read-only. Start a new chat to continue.' : 'Ask anything across enterprise docs...'}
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
            disabled={disabled || !input.trim()}
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-150 ${
              input.trim()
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
