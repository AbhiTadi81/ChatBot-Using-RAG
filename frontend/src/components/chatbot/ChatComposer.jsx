import React, { useState, useRef, useEffect } from 'react';
import { Paperclip, ArrowUp, Square, FileText, X, Sparkles } from 'lucide-react';
import { useChat } from '../../hooks/useChat';

const ChatComposer = ({ onOpenUpload }) => {
  const {
    sendMessage,
    isStreaming,
    stopGeneration,
    documents,
    selectedDocumentIds,
    setSelectedDocumentIds
  } = useChat();

  const [input, setInput] = useState('');
  const textareaRef = useRef(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
    }
  }, [input]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    if (!input.trim() || isStreaming) return;
    sendMessage(input);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const activeDocs = documents.filter((d) => selectedDocumentIds.includes(d._id));

  return (
    <div className="w-full max-w-4xl mx-auto px-4 pb-2">
      {/* Active Knowledge Context Chips */}
      {activeDocs.length > 0 && (
        <div className="flex items-center gap-2 mb-2.5 overflow-x-auto pb-1 text-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-brand-blue" />
            Context:
          </span>
          {activeDocs.map((doc) => (
            <div
              key={doc._id}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-brand-iceBorder text-slate-700 text-xs shadow-subtle font-medium flex-shrink-0 hover:border-brand-blue/30 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-rose-500" />
              <span className="truncate max-w-[160px] font-semibold">{doc.originalName || doc.filename}</span>
              <button
                onClick={() =>
                  setSelectedDocumentIds((prev) => prev.filter((id) => id !== doc._id))
                }
                className="hover:text-rose-500 p-0.5 rounded transition-colors"
                title="Remove from query context"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          <button
            onClick={onOpenUpload}
            className="text-[11px] text-brand-blue hover:text-brand-blueDark hover:underline font-bold transition-colors"
          >
            Manage Docs
          </button>
        </div>
      )}

      {/* Input Box matching Stitch prompt container */}
      <div className="relative flex items-center bg-slate-50/70 hover:bg-slate-50/90 rounded-2xl border border-brand-iceBorder px-3.5 py-2.5 shadow-subtle focus-within:ring-2 focus-within:ring-brand-blue/25 focus-within:border-brand-blue/80 focus-within:bg-white transition-all duration-200 group">
        {/* Leading Attachment Button */}
        <button
          type="button"
          onClick={onOpenUpload}
          className="w-8 h-8 rounded-xl bg-blue-50/80 text-brand-blue hover:bg-blue-100 flex items-center justify-center shrink-0 mr-3 transition-colors border border-brand-blue/15"
          title="Attach PDF Documents"
        >
          <Paperclip className="w-4 h-4 text-brand-blue stroke-[2.2]" />
        </button>

        {/* Text Input / Expanding Textarea */}
        <div className="flex-grow min-w-0 pr-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything across enterprise docs..."
            className="w-full bg-transparent border-0 p-0 text-xs sm:text-sm font-medium text-slate-900 focus:ring-0 focus:outline-none placeholder-slate-400 resize-none max-h-36 pt-1 leading-relaxed"
          />
        </div>

        {/* Action / Submit Button */}
        {isStreaming ? (
          <button
            type="button"
            onClick={stopGeneration}
            className="w-8 h-8 rounded-xl bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-xs shrink-0 transition-transform active:scale-90"
            title="Stop Response Generation"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSend}
            disabled={!input.trim()}
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-180 ${
              input.trim()
                ? 'bg-brand-blue hover:bg-brand-blueDark text-white shadow-button-blue hover:shadow-button-blue-hover active:scale-95'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200/60'
            }`}
            title="Send Query"
          >
            <ArrowUp className="w-4 h-4 stroke-[2.5]" />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between px-3 mt-2 text-[10px] text-slate-400 font-medium">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Deterministic RAG • Zero hallucination
        </span>
        <span>Press <kbd className="font-mono bg-white border border-brand-iceBorder px-1 py-0.5 rounded text-[9px] shadow-2xs">Enter</kbd> to send</span>
      </div>
    </div>
  );
};

export default ChatComposer;
