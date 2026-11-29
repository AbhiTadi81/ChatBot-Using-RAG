import React, { useState, useEffect } from 'react';
import AppLayout from '../layouts/AppLayout';
import Button from '../components/common/Button';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';
import {
  User,
  Mail,
  Cpu,
  Database,
  Check,
  Save,
  Server
} from 'lucide-react';

const SettingsPage = () => {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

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
        setTimeout(() => setSaved(false), 2000);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title="Platform Settings"
      subtitle="Manage your profile identity and inspect connected RAG infrastructure"
    >
      <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
        {/* Profile Card */}
        <div className="kw-card p-5 sm:p-8">
          <div className="pb-5 mb-6 border-b border-surface-divider flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                Personal Information
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Update your workspace display name and account identity
              </p>
            </div>
            <div className="w-10 h-10 rounded-control bg-brand-blueTint text-brand-blue flex items-center justify-center flex-shrink-0">
              <User className="w-5 h-5" />
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4 sm:space-y-5 max-w-lg">
            {error && (
              <div className="kw-alert-error" role="alert">
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="settings-name" className="kw-label">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="settings-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="kw-input pl-10 pr-4"
                />
              </div>
            </div>

            <div>
              <label htmlFor="settings-email" className="kw-label">
                Verified Work Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="settings-email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="kw-input pl-10 pr-4"
                />
              </div>
              <p className="text-xs text-emerald-700 font-semibold mt-1.5 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                <span>Verified with 4-Digit Security Code</span>
              </p>
            </div>

            <div className="pt-1" aria-live="polite">
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={saving}
                disabled={!name.trim()}
                className="rounded-full px-6"
              >
                {saved ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-200 stroke-[3]" />
                    <span>Changes Saved!</span>
                  </>
                ) : saving ? (
                  <span>Saving...</span>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Changes</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>

        {/* Connected Infrastructure */}
        <div className="kw-card p-5 sm:p-8">
          <div className="pb-5 mb-6 border-b border-surface-divider">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              Connected RAG Infrastructure
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Core services powering hybrid vector retrieval, document ingestion, and persistence
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 sm:p-5 rounded-card bg-surface-subtle border border-brand-iceBorder flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="w-11 h-11 rounded-control bg-white border border-brand-iceBorder flex items-center justify-center text-brand-blue shadow-2xs flex-shrink-0">
                <Cpu className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">Pinecone Vector DB</h3>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    CONNECTED
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  BGE-M3 1024-dim &bull; SPLADE++ Sparse
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-card bg-surface-subtle border border-brand-iceBorder flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="w-11 h-11 rounded-control bg-white border border-brand-iceBorder flex items-center justify-center text-amber-600 shadow-2xs flex-shrink-0">
                <Server className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">FastAPI AI Service</h3>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    ACTIVE
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  RRF &bull; Cross-Encoder Rerank &bull; SSE
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-card bg-surface-subtle border border-brand-iceBorder flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="w-11 h-11 rounded-control bg-white border border-brand-iceBorder flex items-center justify-center text-emerald-600 shadow-2xs flex-shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">MongoDB &amp; GridFS</h3>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    ONLINE
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  Users &bull; Chats &bull; PDF Vault &bull; Job Queue
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-card bg-surface-subtle border border-brand-iceBorder flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="w-11 h-11 rounded-control bg-white border border-brand-iceBorder flex items-center justify-center text-rose-500 shadow-2xs flex-shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">Email OTP Service</h3>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    CONFIGURED
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  4-Digit Verification &bull; Password Recovery
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default SettingsPage;
