import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Copy,
  Check,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  FileText,
  CheckCircle2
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
      <div className="flex justify-end my-3">
        <div className="bg-brand-blue text-white rounded-2xl rounded-tr-sm px-4 sm:px-5 py-3 max-w-[90%] sm:max-w-[82%] text-xs sm:text-sm font-medium shadow-xs leading-relaxed break-words">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 sm:gap-3.5 my-4 min-w-0">
      {/* Assistant Avatar */}
      <div
        className="w-7 h-7 sm:w-8 sm:h-8 rounded-control bg-brand-blue text-white flex items-center justify-center shrink-0 shadow-xs font-bold text-[11px] sm:text-xs mt-0.5"
        aria-hidden="true"
      >
        AI
      </div>

      {/* Grounded Response Card */}
      <div className="flex-1 min-w-0 space-y-3 bg-white rounded-card rounded-tl-sm p-3.5 sm:p-5 border border-brand-iceBorder shadow-subtle hover:shadow-card transition-all duration-200">
        {/* Answer Content */}
        <div className="text-xs sm:text-sm text-slate-800 leading-relaxed font-normal prose prose-slate max-w-none prose-p:my-1.5 prose-pre:my-2 prose-pre:bg-slate-900 prose-pre:text-white prose-pre:rounded-control break-words">
          {isStreaming && !message.content ? (
            <div className="flex items-center gap-1.5 py-1 px-0.5" aria-label="Generating answer">
              <span className="w-2 h-2 rounded-full bg-brand-blue animate-pulse"></span>
              <span className="w-2 h-2 rounded-full bg-brand-blue animate-pulse [animation-delay:150ms]"></span>
              <span className="w-2 h-2 rounded-full bg-brand-blue animate-pulse [animation-delay:300ms]"></span>
            </div>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                pre({ children }) {
                  return (
                    <pre className="my-2.5 p-3.5 bg-slate-900 rounded-control overflow-x-auto text-xs font-mono text-slate-100 shadow-inner max-w-full">
                      {children}
                    </pre>
                  );
                },
                code({ className, children, ...props }) {
                  const text = String(children || '');
                  const isBlock = Boolean(className?.includes('language-')) || text.includes('\n');
                  if (isBlock) {
                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  }
                  return (
                    <code
                      className="bg-blue-50/80 border border-brand-blue/20 text-brand-blue px-1.5 py-0.5 rounded font-mono text-[11px] sm:text-xs font-semibold break-words"
                      {...props}
                    >
                      {children}
                    </code>
                  );
                },
                table({ children }) {
                  return (
                    <div className="my-3 overflow-x-auto rounded-control border border-brand-iceBorder bg-white">
                      <table className="min-w-full text-left text-xs border-collapse">{children}</table>
                    </div>
                  );
                },
                th({ children }) {
                  return (
                    <th className="px-3 py-2 bg-surface-subtle font-bold text-slate-800 border-b border-brand-iceBorder whitespace-nowrap">
                      {children}
                    </th>
                  );
                },
                td({ children }) {
                  return (
                    <td className="px-3 py-2 text-slate-700 border-b border-surface-divider">
                      {children}
                    </td>
                  );
                }
              }}
            >
              {message.content}
            </ReactMarkdown>
          )}

          {isStreaming && message.content && (
            <span className="typewriter-cursor" aria-hidden="true"></span>
          )}
        </div>

        {/* Verified Provenance Citations Footer */}
        {hasSources && (
          <div className="pt-3 border-t border-surface-divider transition-opacity duration-300">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                <span>Verified Provenance</span>
              </span>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                {topMatchPercent > 0 ? `${topMatchPercent.toFixed(1)}% Match` : `${sources.length} Sources`}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px]">
              {sources.map((cite, idx) => {
                const citePct = getCitationPercent(cite);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onOpenCitations && onOpenCitations(sources)}
                    className="inline-flex items-center gap-1.5 bg-surface-subtle hover:bg-white px-2.5 sm:px-3 py-1.5 rounded-control border border-brand-iceBorder text-slate-700 font-medium shadow-2xs hover:border-brand-blue/40 cursor-pointer transition-all duration-150 max-w-full"
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                    <span className="truncate max-w-[140px] sm:max-w-[180px] font-semibold">
                      {cite.source || cite.filename}
                    </span>
                    <span className="bg-white border border-brand-iceBorder text-slate-600 font-mono text-[10px] px-1.5 py-0.5 rounded-md flex-shrink-0">
                      p.{cite.page || cite.pageNumber || cite.page_number || 1}
                    </span>
                    {citePct > 0 && (
                      <span className="text-[10px] font-bold text-emerald-700 flex-shrink-0">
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
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-surface-divider/60 text-slate-500">
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy answer"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-brand-iceLight hover:text-brand-blue transition-colors cursor-pointer"
              title="Copy answer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            {onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label="Regenerate answer"
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-brand-iceLight hover:text-brand-blue transition-colors cursor-pointer"
                title="Regenerate answer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setFeedback(feedback === 'like' ? null : 'like')}
              aria-label="Mark answer accurate"
              aria-pressed={feedback === 'like'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center hover:bg-brand-iceLight transition-colors cursor-pointer ${
                feedback === 'like' ? 'text-brand-blue bg-brand-blueTint' : 'hover:text-slate-800'
              }`}
              title="Accurate"
            >
              <ThumbsUp className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setFeedback(feedback === 'dislike' ? null : 'dislike')}
              aria-label="Mark answer inaccurate"
              aria-pressed={feedback === 'dislike'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center hover:bg-brand-iceLight transition-colors cursor-pointer ${
                feedback === 'dislike' ? 'text-rose-600 bg-rose-50' : 'hover:text-slate-800'
              }`}
              title="Not accurate"
            >
              <ThumbsDown className="w-3.5 h-3.5" />
            </button>

            {hasSources && (
              <button
                type="button"
                onClick={() => onOpenCitations && onOpenCitations(message.sources)}
                className="ml-auto h-8 px-2.5 rounded-lg text-xs text-brand-blue hover:bg-brand-blueTint font-bold transition-colors cursor-pointer"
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
