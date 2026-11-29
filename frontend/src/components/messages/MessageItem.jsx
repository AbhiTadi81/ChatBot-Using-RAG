import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Copy,
  Check,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  FileText
} from 'lucide-react';

const getCitationPercent = (cite) => {
  const raw = Number(
    cite?.rerankScore ??
      cite?.rerank_score ??
      cite?.score ??
      cite?.denseScore ??
      cite?.dense_score ??
      0
  );
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.max(0, Math.min(100, raw <= 1 ? raw * 100 : raw));
};

const MessageItem = ({
  message,
  isStreaming = false,
  onRegenerate,
  onOpenCitations
}) => {
  const isUser = message.role === 'user';
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sources = Array.isArray(message.sources) ? message.sources : [];
  const hasSources = sources.length > 0;
  const topMatchPercent = hasSources
    ? Math.max(...sources.map((cite) => getCitationPercent(cite)))
    : 0;

  if (isUser) {
    return (
      <div className="flex justify-end my-3.5">
        <div className="bg-[#3730FF] text-white rounded-2xl rounded-tr-xs px-4 sm:px-5 py-3 max-w-[85%] text-xs sm:text-sm font-medium shadow-xs leading-relaxed">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3.5 my-4.5">
      {/* Assistant Avatar */}
      <div className="w-8 h-8 rounded-xl bg-[#3730FF] text-white flex items-center justify-center shrink-0 shadow-xs font-bold text-xs mt-0.5">
        AI
      </div>

      {/* Grounded Response Card */}
      <div className="flex-grow space-y-3 bg-white rounded-2xl rounded-tl-xs p-4 sm:p-5 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200">
        {/* Answer Content */}
        <div className="text-xs sm:text-sm text-slate-800 leading-relaxed font-normal prose prose-slate max-w-none prose-p:my-1.5 prose-pre:my-2 prose-pre:bg-slate-900 prose-pre:text-white prose-pre:rounded-xl">
          {isStreaming && !message.content ? (
            <div className="flex items-center gap-1.5 py-1 px-0.5">
              <span className="w-2 h-2 rounded-full bg-[#3730FF] animate-pulse"></span>
              <span className="w-2 h-2 rounded-full bg-[#3730FF] animate-pulse [animation-delay:150ms]"></span>
              <span className="w-2 h-2 rounded-full bg-[#3730FF] animate-pulse [animation-delay:300ms]"></span>
            </div>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ node, inline, className, children, ...props }) {
                  return inline ? (
                    <code className="bg-blue-50/80 border border-brand-blue/20 text-brand-blue px-1.5 py-0.5 rounded font-mono text-xs font-semibold" {...props}>
                      {children}
                    </code>
                  ) : (
                    <pre className="p-3.5 bg-slate-900 rounded-xl overflow-x-auto text-xs font-mono text-slate-100 shadow-inner">
                      <code {...props}>{children}</code>
                    </pre>
                  );
                }
              }}
            >
              {message.content}
            </ReactMarkdown>
          )}

          {isStreaming && message.content && (
            <span className="typewriter-cursor"></span>
          )}
        </div>

        {/* Verified Provenance Citations Footer matching Stitch preview */}
        {hasSources && (
          <div className="pt-3 border-t border-brand-iceBorder/80 transition-opacity duration-300">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
                </svg>
                Verified Provenance
              </span>
              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                {topMatchPercent > 0 ? `${topMatchPercent.toFixed(1)}% Match` : `${sources.length} Sources`}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px]">
              {sources.map((cite, idx) => {
                const citePct = getCitationPercent(cite);
                return (
                  <button
                    key={idx}
                    onClick={() => onOpenCitations && onOpenCitations(sources)}
                    className="inline-flex items-center gap-1.5 bg-slate-50/70 hover:bg-white px-3 py-1.5 rounded-xl border border-brand-iceBorder text-slate-700 font-medium shadow-2xs hover:border-brand-blue/40 cursor-pointer transition-all duration-150"
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-500" />
                    <span className="truncate max-w-[170px] font-semibold">{cite.source || cite.filename}</span>
                    <span className="bg-white border border-brand-iceBorder text-slate-500 font-mono text-[10px] px-1.5 py-0.2 rounded-md">
                      p.{cite.page || cite.pageNumber || cite.page_number || 1}
                    </span>
                    {citePct > 0 && (
                      <span className="text-[10px] font-semibold text-emerald-700">
                        {citePct.toFixed(0)}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Controls Toolbar */}
        {!isStreaming && (
          <div className="flex items-center gap-2 pt-2 text-slate-400">
            <button
              onClick={handleCopy}
              className="p-1 rounded-lg hover:bg-white hover:text-brand-blue transition-colors"
              title="Copy answer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            {onRegenerate && (
              <button
                onClick={onRegenerate}
                className="p-1 rounded-lg hover:bg-white hover:text-brand-blue transition-colors"
                title="Regenerate answer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              onClick={() => setFeedback(feedback === 'like' ? null : 'like')}
              className={`p-1 rounded-lg hover:bg-white transition-colors ${
                feedback === 'like' ? 'text-brand-blue bg-white shadow-2xs' : 'hover:text-slate-700'
              }`}
              title="Accurate"
            >
              <ThumbsUp className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setFeedback(feedback === 'dislike' ? null : 'dislike')}
              className={`p-1 rounded-lg hover:bg-white transition-colors ${
                feedback === 'dislike' ? 'text-rose-500 bg-white shadow-2xs' : 'hover:text-slate-700'
              }`}
              title="Not accurate"
            >
              <ThumbsDown className="w-3.5 h-3.5" />
            </button>

            {hasSources && (
              <button
                onClick={() => onOpenCitations && onOpenCitations(message.sources)}
                className="ml-auto text-[11px] text-brand-blue hover:underline font-bold"
              >
                Inspect Citations &rarr;
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageItem;
