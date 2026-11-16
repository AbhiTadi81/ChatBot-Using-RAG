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
        <div className="flex items-center gap-2 mb-2 overflow-x-auto pb-1 text-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Active Context:
          </span>
          {activeDocs.map((doc) => (
            <div
              key={doc._id}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-brand-iceBorder text-slate-700 text-xs shadow-2xs font-medium flex-shrink-0"
            >
              <FileText className="w-3.5 h-3.5 text-brand-blue" />
              <span className="truncate max-w-[150px]">{doc.originalName || doc.filename}</span>
              <button
                onClick={() =>
                  setSelectedDocumentIds((prev) => prev.filter((id) => id !== doc._id))
                }
                className="hover:text-rose-500 transition-colors"
                title="Remove from query context"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          <button
            onClick={onOpenUpload}
            className="text-[11px] text-brand-blue hover:underline font-bold"
          >
            Manage Docs
          </button>
        </div>
      )}

      {/* Input Box matching Stitch prompt container */}
      <div className="relative flex items-center bg-brand-ice/70 hover:bg-brand-ice transition-colors rounded-full border border-brand-iceBorder px-4 py-2 shadow-inner focus-within:ring-2 focus-within:ring-brand-blue focus-within:border-brand-blue focus-within:bg-white transition-all group">
        {/* Leading Attachment Button */}
        <button
          type="button"
          onClick={onOpenUpload}
          className="w-8 h-8 rounded-full bg-brand-blue/10 text-brand-blue hover:bg-brand-blue/20 flex items-center justify-center shrink-0 mr-2.5 transition-colors"
          title="Attach PDF Documents"
        >
          <Paperclip className="w-4 h-4 text-brand-blue" />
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
            className="w-full bg-transparent border-0 p-0 text-xs sm:text-sm font-semibold text-slate-800 focus:ring-0 focus:outline-none placeholder-slate-400 resize-none max-h-36 pt-1 leading-normal"
          />
        </div>

        {/* Action / Submit Button */}
        {isStreaming ? (
          <button
            type="button"
            onClick={stopGeneration}
            className="w-8 h-8 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-md shrink-0 transition-transform active:scale-90"
            title="Stop Response Generation"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSend}
            disabled={!input.trim()}
            className={`w-8 h-8 rounded-full flex items-center justify-center shadow-md shrink-0 transition-all duration-200 ${
              input.trim()
                ? 'bg-brand-blue hover:bg-brand-blueDark text-white hover:scale-105 active:scale-90 shadow-pill'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
            title="Send Query"
          >
            <ArrowUp className="w-4 h-4 stroke-[2.5]" />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between px-3 mt-2 text-[10px] text-slate-400 font-medium">
        <span>Deterministic RAG • Zero hallucination</span>
        <span>Press ↵ to send</span>
      </div>
    </div>
  );
};

export default ChatComposer;
