import React, { useState, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';
import Button from '../common/Button';
import {
  User,
  Mail,
  Save,
  Check,
  X,
  Sparkles,
  Calendar,
  KeyRound
} from 'lucide-react';

const SettingsModal = ({ isOpen, onClose }) => {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(user?.name || '');
      setError('');
      setSaved(false);
    }
  }, [isOpen, user?.name]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !saving && onClose) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.patch('/users/profile', { name: name.trim() });
      if (res.data?.success) {
        updateUser({ name: name.trim() });
        setSaved(true);
        setTimeout(() => setSaved(false), 2200);
      }
    } catch (err) {
      console.error('Failed to update name:', err);
      setError(err.response?.data?.message || 'Failed to update profile name');
    } finally {
      setSaving(false);
    }
  };

  const memberSinceFormatted = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    : 'Active Session';

  return (
    <div
      className="kw-modal-backdrop"
      onClick={() => {
        if (!saving && onClose) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="kw-modal-shell max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 sm:px-6 border-b border-surface-divider flex items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-control bg-brand-blue flex items-center justify-center text-white shadow-button-blue flex-shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 id="settings-modal-title" className="text-base font-bold text-slate-900 truncate">
              Account &amp; Profile Settings
            </h3>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close settings modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer flex-shrink-0"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="kw-alert-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          {/* User Profile Card */}
          <div className="p-4 rounded-card bg-surface-subtle border border-brand-iceBorder flex items-center gap-3.5 sm:gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-brand-blue text-white font-bold text-lg sm:text-xl flex items-center justify-center uppercase shadow-button-blue flex-shrink-0">
              {user?.name ? user.name.charAt(0) : 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-slate-900 truncate mb-0.5">
                {user?.name || 'User'}
              </h4>
              <p className="text-xs text-slate-600 truncate">{user?.email || 'No email provided'}</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label htmlFor="modal-settings-name" className="kw-label">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="modal-settings-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="kw-input pl-10 pr-4"
                />
              </div>
            </div>

            <div>
              <label htmlFor="modal-settings-email" className="kw-label">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="modal-settings-email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="kw-input pl-10 pr-4"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-control border border-brand-iceBorder bg-white flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 flex-shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-500 uppercase font-bold">User ID</p>
                  <p className="text-xs font-mono font-medium text-slate-800 truncate">
                    {user?._id || user?.id || 'Active Account'}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-control border border-brand-iceBorder bg-white flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 flex-shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-500 uppercase font-bold">Member Since</p>
                  <p className="text-xs font-medium text-slate-800">
                    {memberSinceFormatted}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end pt-1">
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={saving}
                disabled={!name.trim()}
              >
                {saved ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-200 stroke-[3]" />
                    <span>Saved Successfully</span>
                  </>
                ) : saving ? (
                  <span>Saving...</span>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Name</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>

        <div className="px-5 py-3.5 border-t border-surface-divider bg-surface-subtle flex items-center justify-end flex-shrink-0">
          <Button variant="outline" size="md" onClick={onClose} disabled={saving}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
