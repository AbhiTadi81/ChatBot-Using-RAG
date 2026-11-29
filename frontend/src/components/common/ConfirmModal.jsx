import React, { useEffect } from 'react';
import { X, Trash2, AlertTriangle } from 'lucide-react';
import Button from './Button';

/**
 * Reusable in-app confirmation modal with a close cross button, Keep button, and destructive confirm button.
 */
const ConfirmModal = ({
  isOpen,
  title = 'Are you sure?',
  message = '',
  keepLabel = 'Keep',
  confirmLabel = 'Delete',
  confirmingLabel = 'Processing...',
  variant = 'danger',
  loading = false,
  error = '',
  onConfirm,
  onCancel
}) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading && onCancel) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';
  const Icon = isDanger ? Trash2 : AlertTriangle;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-xs animate-fadeInUp"
      onClick={() => {
        if (!loading && onCancel) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className="w-full max-w-md bg-white border border-brand-iceBorder rounded-modal shadow-floating overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 pt-5 pb-4 flex items-center justify-between gap-3 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-control flex items-center justify-center flex-shrink-0 ${
                isDanger
                  ? 'bg-rose-50 text-rose-600 border border-rose-200/80'
                  : 'bg-amber-50 text-amber-600 border border-amber-200/80'
              }`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <h3 id="confirm-modal-title" className="text-base font-bold text-slate-900 truncate">
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Close popup"
            title="Close"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40 flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-4 space-y-3">
          {message && (
            <p className="text-sm text-slate-600 leading-relaxed break-words">
              {message}
            </p>
          )}
          {error && (
            <p className="kw-alert-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="px-5 sm:px-6 py-4 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
          <Button
            variant="outline"
            size="md"
            disabled={loading}
            onClick={onCancel}
          >
            {keepLabel}
          </Button>
          <Button
            variant={isDanger ? 'danger' : 'warning'}
            size="md"
            loading={loading}
            onClick={onConfirm}
          >
            <span>{loading ? confirmingLabel : confirmLabel}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
