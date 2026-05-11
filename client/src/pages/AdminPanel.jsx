import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import {
  Loader2, Check, RotateCcw, Shield, ShieldOff, Cpu, FileText, Users,
} from 'lucide-react';

const TABS = ['llm', 'prompt', 'users'];
const TAB_ICONS = { llm: Cpu, prompt: FileText, users: Users };

const PROVIDERS = ['deepseek', 'openrouter', 'kimi', 'gemini'];

export default function AdminPanel() {
  const { t } = useTranslation();
  const { api, user: currentUser } = useAuth();
  const [tab, setTab] = useState('llm');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-navy-700">{t('admin.title')}</h1>
        <p className="text-gray-500 mt-1">{t('admin.subtitle')}</p>
      </div>

      {/* Tab bar */}
      <div className="border-b border-gray-200 mb-8">
        <div className="flex gap-0 -mb-px">
          {TABS.map((key) => {
            const Icon = TAB_ICONS[key];
            const active = tab === key;
            return (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors duration-150 cursor-pointer
                  ${active
                    ? 'border-gold-500 text-gold-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
              >
                <Icon className="w-4 h-4" />
                {t(`admin.tabs.${key}`)}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'llm' && <LlmTab api={api} t={t} />}
      {tab === 'prompt' && <PromptTab api={api} t={t} />}
      {tab === 'users' && <UsersTab api={api} t={t} currentUser={currentUser} />}
    </div>
  );
}

function LlmTab({ api, t }) {
  const [provider, setProvider] = useState('openrouter');
  const [imageEnabled, setImageEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/config')
      .then((res) => {
        const cfg = res.data.config || res.data;
        if (cfg.llm_provider) setProvider(cfg.llm_provider);
        if (cfg.image_enabled !== undefined) setImageEnabled(cfg.image_enabled);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await api.put('/admin/config', { llm_provider: provider, image_enabled: imageEnabled });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch { /* ignore */ }
    finally { setSaving(false); }
  };

  if (loading) return <LoadingSkeleton />;

  return (
    <div className="card space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">{t('admin.llm.provider')}</label>
        <div className="space-y-2">
          {PROVIDERS.map((p) => (
            <label
              key={p}
              className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all duration-150
                ${provider === p ? 'border-gold-500 bg-gold-50' : 'border-gray-200 hover:border-gray-300'}`}
            >
              <input
                type="radio"
                name="provider"
                value={p}
                checked={provider === p}
                onChange={() => setProvider(p)}
                className="accent-gold-500 cursor-pointer"
              />
              <div>
                <div className="font-medium text-gray-900">{t(`admin.llm.providers.${p}`)}</div>
                <div className="text-sm text-gray-500">{t(`admin.llm.models.${p}`)}</div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">{t('admin.llm.imageGeneration')}</label>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setImageEnabled(!imageEnabled)}
            className={`relative w-12 h-6 rounded-full transition-colors duration-200 cursor-pointer
              ${imageEnabled ? 'bg-gold-500' : 'bg-gray-300'}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200
                ${imageEnabled ? 'translate-x-6' : 'translate-x-0'}`}
            />
          </button>
          <span className="text-sm text-gray-600">
            {imageEnabled ? t('admin.llm.imageEnabled') : t('admin.llm.imageDisabled')}
          </span>
        </div>
        <p className="mt-2 text-xs text-gray-400">{t('admin.llm.imageNote')}</p>
      </div>

      <div className="flex items-center gap-3 pt-4 border-t border-gray-100">
        <button onClick={save} disabled={saving} className="btn-primary flex items-center gap-2">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          {t('admin.save')}
        </button>
        {saved && <span className="text-sm text-green-600 font-medium">{t('admin.llm.saved')}</span>}
      </div>
    </div>
  );
}

function PromptTab({ api, t }) {
  const [promptZh, setPromptZh] = useState('');
  const [promptEn, setPromptEn] = useState('');
  const [lang, setLang] = useState('zh');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/prompt')
      .then((res) => {
        const data = res.data;
        setPromptZh(data.system_prompt || data.prompt || '');
        setPromptEn(data.system_prompt_en || '');
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const activePrompt = lang === 'zh' ? promptZh : promptEn;
  const setActivePrompt = lang === 'zh' ? setPromptZh : setPromptEn;

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await api.put('/admin/prompt', { system_prompt: promptZh, system_prompt_en: promptEn });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch { /* ignore */ }
    finally { setSaving(false); }
  };

  const reset = async () => {
    if (!window.confirm(t('admin.prompt.resetConfirm'))) return;
    try {
      const res = await api.post('/admin/prompt/reset');
      setPromptZh(res.data.system_prompt || res.data.prompt || '');
      setPromptEn(res.data.system_prompt_en || '');
    } catch { /* ignore */ }
  };

  if (loading) return <LoadingSkeleton />;

  return (
    <div className="card space-y-4">
      {/* Language sub-tabs */}
      <div className="flex gap-0 border-b border-gray-200">
        {[
          { key: 'zh', label: t('admin.prompt.langZh') },
          { key: 'en', label: t('admin.prompt.langEn') },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setLang(key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors duration-150 cursor-pointer
              ${lang === key
                ? 'border-gold-500 text-gold-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('admin.prompt.label')}</label>
        <p className="text-xs text-gray-400 mb-3">{t('admin.prompt.description')}</p>
        <textarea
          className="input-field min-h-[400px] font-mono text-sm leading-relaxed"
          value={activePrompt}
          onChange={(e) => setActivePrompt(e.target.value)}
          rows={20}
        />
      </div>
      <div className="flex items-center gap-3 pt-4 border-t border-gray-100">
        <button onClick={save} disabled={saving} className="btn-primary flex items-center gap-2">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          {t('admin.prompt.save')}
        </button>
        <button onClick={reset} className="btn-outline flex items-center gap-2">
          <RotateCcw className="w-4 h-4" /> {t('admin.prompt.reset')}
        </button>
        {saved && <span className="text-sm text-green-600 font-medium">{t('admin.prompt.saved')}</span>}
      </div>
    </div>
  );
}

function UsersTab({ api, t, currentUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/users')
      .then((res) => setUsers(res.data.users || res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleAdmin = async (userId, isAdmin) => {
    const uid = currentUser._id || currentUser.id;
    if (userId === uid && isAdmin) {
      alert(t('admin.users.cannotRemoveSelf'));
      return;
    }
    try {
      await api.put(`/admin/users/${userId}`, { is_admin: !isAdmin });
      setUsers((prev) =>
        prev.map((u) =>
          (u._id || u.id) === userId ? { ...u, is_admin: !isAdmin } : u
        )
      );
    } catch {
      alert(t('common.failed'));
    }
  };

  if (loading) return <LoadingSkeleton />;

  return (
    <div className="card overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-navy-50 text-left text-sm font-medium text-navy-700">
              <th className="px-6 py-3">{t('admin.users.name')}</th>
              <th className="px-6 py-3">{t('admin.users.email')}</th>
              <th className="px-6 py-3">{t('admin.users.role')}</th>
              <th className="px-6 py-3">{t('admin.users.createdAt')}</th>
              <th className="px-6 py-3 text-right">{t('admin.users.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {users.map((u) => {
              const uid = u._id || u.id;
              const isAdmin = u.is_admin;
              return (
                <tr key={uid} className="hover:bg-gray-50 transition-colors duration-150">
                  <td className="px-6 py-4 font-medium text-gray-900">{u.name}</td>
                  <td className="px-6 py-4 text-gray-600">{u.email}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${isAdmin ? 'bg-gold-50 text-gold-700' : 'bg-gray-100 text-gray-600'}`}>
                      {isAdmin ? t('admin.users.admin') : t('admin.users.user')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(u.created_at || u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => toggleAdmin(uid, isAdmin)}
                      className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors duration-150 cursor-pointer
                        ${isAdmin
                          ? 'text-red-600 hover:bg-red-50'
                          : 'text-gold-600 hover:bg-gold-50'
                        }`}
                    >
                      {isAdmin ? <ShieldOff className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                      {isAdmin ? t('admin.users.removeAdmin') : t('admin.users.setAdmin')}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="card animate-pulse space-y-4">
      <div className="h-4 bg-gray-200 rounded w-1/3" />
      <div className="h-32 bg-gray-200 rounded" />
      <div className="h-4 bg-gray-200 rounded w-1/4" />
    </div>
  );
}
