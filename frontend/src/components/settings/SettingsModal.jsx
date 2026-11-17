import React, { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fadeInUp">
      <div className="w-full max-w-lg bg-white border border-[#D9EAF7] rounded-[28px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-[#E5E7EB] flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#3730FF] flex items-center justify-center text-white shadow-xs">
              <Sparkles className="w-4 h-4 fill-white/10" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Account & Profile Settings</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          {/* User Profile Card */}
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-[#D9EAF7] flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#3730FF] text-white font-bold text-xl flex items-center justify-center uppercase shadow-xs flex-shrink-0">
              {user?.name ? user.name.charAt(0) : 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-slate-900 truncate mb-0.5">
                {user?.name || 'User'}
              </h4>
              <p className="text-xs text-slate-500 truncate">{user?.email || 'No email provided'}</p>
            </div>
          </div>

          {/* Editable Details Form */}
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full bg-white border border-[#D9EAF7] focus:border-[#3730FF] focus:ring-1 focus:ring-[#3730FF] rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="w-full bg-slate-100/70 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-500 cursor-not-allowed select-none"
                />
              </div>
            </div>

            {/* Quick Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl border border-[#D9EAF7] bg-white flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 flex-shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">User ID</p>
                  <p className="text-xs font-mono font-medium text-slate-700 truncate">
                    {user?._id || user?.id || 'Active Account'}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[#D9EAF7] bg-white flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 flex-shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Member Since</p>
                  <p className="text-xs font-medium text-slate-700">
                    {memberSinceFormatted}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#3730FF] hover:bg-[#2D28E0] active:scale-95 disabled:opacity-50 text-white text-xs font-bold shadow-xs flex items-center gap-2 transition-all cursor-pointer"
              >
                {saved ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300 stroke-[3]" />
                    <span>Saved Successfully</span>
                  </>
                ) : saving ? (
                  <span>Saving...</span>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Name</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-[#E5E7EB] bg-slate-50/60 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-slate-600 hover:text-slate-900 text-xs font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
