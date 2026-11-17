import React, { useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';
import {
  User,
  Mail,
  ShieldCheck,
  Cpu,
  Database,
  Check,
  Save,
  Server,
  Key,
  LogOut
} from 'lucide-react';

const SettingsPage = () => {
  const { user, updateUser, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      const res = await api.patch('/users/profile', { name });
      if (res.data?.success) {
        updateUser({ name });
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
      subtitle="Manage your profile credentials, authentication policies, and connected services"
    >
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Profile Card */}
        <div className="bg-white rounded-[32px] p-8 border border-brand-iceBorder shadow-soft-card">
          <div className="pb-6 mb-6 border-b border-brand-iceBorder flex items-center justify-between">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900">Personal Information</h3>
              <p className="text-xs text-slate-500">Update your workspace identity and profile details</p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-brand-blue flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-5 max-w-lg">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-brand-ice/60 border border-brand-iceBorder rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-brand-blue font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Verified Work Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="w-full bg-slate-100 border border-brand-iceBorder rounded-xl pl-10 pr-4 py-3 text-sm text-slate-500 cursor-not-allowed font-medium"
                />
              </div>
              <p className="text-[11px] text-emerald-600 font-bold mt-1.5 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>Verified with 4-Digit Security Code</span>
              </p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-full bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold shadow-pill hover:shadow-lg flex items-center gap-2 transition-all disabled:opacity-50"
            >
              {saved ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Changes Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Infrastructure & Vector Services */}
        <div className="bg-white rounded-[32px] p-8 border border-brand-iceBorder shadow-soft-card">
          <div className="pb-6 mb-6 border-b border-brand-iceBorder">
            <h3 className="font-display text-xl font-bold text-slate-900">Connected RAG Infrastructure</h3>
            <p className="text-xs text-slate-500">Live service nodes powering vector retrieval, embeddings, and persistence</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-brand-ice/40 border border-brand-iceBorder flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white border border-brand-iceBorder flex items-center justify-center text-brand-blue shadow-2xs">
                <Cpu className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900">Pinecone Vector DB</h4>
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">CONNECTED</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">rag-project &bull; 1024-dim Cosine &bull; us-east-1</p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-brand-ice/40 border border-brand-iceBorder flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white border border-brand-iceBorder flex items-center justify-center text-amber-500 shadow-2xs">
                <Server className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900">FastAPI AI Service</h4>
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">ACTIVE</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">Port 8000 &bull; PyPDF Chunking &bull; Token SSE</p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-brand-ice/40 border border-brand-iceBorder flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white border border-brand-iceBorder flex items-center justify-center text-emerald-600 shadow-2xs">
                <Database className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900">MongoDB Database</h4>
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">ONLINE</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">Port 27017 &bull; Users &bull; Chats &bull; Document Meta</p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-brand-ice/40 border border-brand-iceBorder flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white border border-brand-iceBorder flex items-center justify-center text-rose-500 shadow-2xs">
                <Mail className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900">Mailjet Email Service</h4>
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">CONFIGURED</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">4-Digit Verification OTP &bull; Password Recovery</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default SettingsPage;
