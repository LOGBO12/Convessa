import { useState, useEffect, useCallback } from 'react';
import { usePageTitle } from '../hooks/usePageTitle';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell, Plus, Trash2, Edit3, Check, X, Zap, Loader,
  CheckCircle, XCircle, AlertCircle, RefreshCw, Clock,
  Activity, Inbox, ChevronDown, ChevronUp, Info, Copy,
  ExternalLink, Eye, EyeOff, ToggleLeft, ToggleRight,
} from 'lucide-react';
import { webhooksAPI } from '../services/api';

// ── Constantes ──────────────────────────────────────────────────────────────
const ALL_EVENTS = [
  { value: 'message.sent',     label: 'Message envoyé',    desc: 'Après confirmation d\'envoi par WhatsApp' },
  { value: 'message.failed',   label: 'Message échoué',    desc: 'Après un échec d\'envoi' },
  { value: 'button.clicked',   label: 'Bouton cliqué',     desc: 'Quand un contact clique un bouton' },
  { value: 'tenant.connected', label: 'Session connectée', desc: 'Après scan QR et activation' },
];

const EXAMPLE_PAYLOAD = JSON.stringify({
  event: 'message.sent', tenantId: 'votre-id', messageId: 'abc-123',
  to: '22990000000', waMessageId: 'WAMID...', timestamp: new Date().toISOString(),
}, null, 2);

const STATUS_CFG = {
  success: { label: 'Succès',  color: 'text-green-700', bg: 'bg-green-50',  border: 'border-green-200',  Icon: CheckCircle },
  failed:  { label: 'Échoué', color: 'text-red-700',   bg: 'bg-red-50',    border: 'border-red-200',    Icon: XCircle     },
  timeout: { label: 'Timeout', color: 'text-yellow-700',bg: 'bg-yellow-50', border: 'border-yellow-200', Icon: Clock       },
};

function StatusBadge({ status }) {
  const c = STATUS_CFG[status] ?? STATUS_CFG.failed;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${c.color} ${c.bg} ${c.border}`}>
      <c.Icon size={11} />{c.label}
    </span>
  );
}

function fmt(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('fr', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}

// ── Formulaire d'ajout / édition ────────────────────────────────────────────
function WebhookForm({ initial, onSave, onCancel, saving }) {
  const [name,   setName]   = useState(initial?.name  ?? '');
  const [url,    setUrl]    = useState(initial?.url   ?? '');
  const [events, setEvents] = useState(initial?.events ?? []);
  const [active, setActive] = useState(initial?.active !== false);

  const allSelected = events.length === 0;
  const urlOk = !url || (() => { try { const u = new URL(url); return ['http:','https:'].includes(u.protocol); } catch { return false; }})();

  const toggleEvent = (v) =>
    setEvents(prev => prev.includes(v) ? prev.filter(e => e !== v) : [...prev, v]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !url.trim() || !urlOk) return;
    onSave({ name: name.trim(), url: url.trim(), events: events.length ? events : null, active });
  };

  return (
    <motion.form
      initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      onSubmit={handleSubmit}
      className="bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-4"
    >
      {/* Nom */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">Nom *</label>
        <input
          value={name} onChange={e => setName(e.target.value)} required
          placeholder="Mon app Zapier"
          className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg text-sm focus:border-green-600 focus:outline-none"
        />
      </div>

      {/* URL */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">URL de destination *</label>
        <input
          value={url} onChange={e => setUrl(e.target.value)} required type="url"
          placeholder="https://votre-serveur.com/webhook"
          className={`w-full px-3 py-2.5 border-2 rounded-lg text-sm focus:outline-none ${
            url && !urlOk ? 'border-red-400' : 'border-gray-200 focus:border-green-600'
          }`}
        />
        {url && !urlOk && <p className="text-xs text-red-600 mt-1">URL invalide</p>}
      </div>

      {/* Événements */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-2">
          Événements écoutés
          <span className="ml-2 font-normal text-gray-400">(aucune sélection = tous)</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ALL_EVENTS.map(ev => (
            <label key={ev.value} className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
              events.includes(ev.value) ? 'border-green-500 bg-green-50' : 'border-gray-200 hover:border-gray-300 bg-white'
            }`}>
              <input
                type="checkbox" checked={events.includes(ev.value)}
                onChange={() => toggleEvent(ev.value)}
                className="mt-0.5 accent-green-600"
              />
              <div>
                <p className="text-xs font-medium text-gray-800">{ev.label}</p>
                <p className="text-xs text-gray-500">{ev.desc}</p>
              </div>
            </label>
          ))}
        </div>
        {allSelected && (
          <p className="text-xs text-blue-600 mt-2 flex items-center gap-1">
            <Info size={11} /> Tous les événements seront envoyés à ce webhook
          </p>
        )}
      </div>

      {/* Actif */}
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setActive(!active)} className="focus:outline-none">
          {active
            ? <ToggleRight size={28} className="text-green-600" />
            : <ToggleLeft  size={28} className="text-gray-400" />}
        </button>
        <span className="text-sm text-gray-700">{active ? 'Actif' : 'Inactif'}</span>
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-1">
        <button
          type="submit" disabled={saving || !name.trim() || !url.trim() || !urlOk}
          className="flex-1 flex items-center justify-center gap-2 bg-whatsapp-dark text-white py-2.5 rounded-lg text-sm font-medium hover:bg-green-800 disabled:opacity-50 transition-colors"
        >
          {saving ? <><Loader size={14} className="animate-spin" />Enregistrement…</> : <><Check size={14} />{initial ? 'Mettre à jour' : 'Créer le webhook'}</>}
        </button>
        <button
          type="button" onClick={onCancel}
          className="flex items-center justify-center gap-1 px-4 py-2.5 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-100 transition-colors"
        >
          <X size={14} /> Annuler
        </button>
      </div>
    </motion.form>
  );
}

// ── Carte d'un webhook ───────────────────────────────────────────────────────
function WebhookCard({ wh, onEdit, onDelete, onToggle, onTest, testing }) {
  const [showUrl, setShowUrl] = useState(false);
  const [copied,  setCopied]  = useState(false);

  const copy = () => { navigator.clipboard.writeText(wh.url); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const eventLabels = wh.events?.map(e => ALL_EVENTS.find(a => a.value === e)?.label ?? e) ?? ['Tous les événements'];

  return (
    <motion.div
      layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
      className={`bg-white rounded-xl border-2 p-5 transition-colors ${wh.active ? 'border-gray-200' : 'border-dashed border-gray-200 opacity-70'}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${wh.active ? 'bg-green-500' : 'bg-gray-300'}`} />
          <h3 className="font-semibold text-gray-900 truncate">{wh.name}</h3>
          {!wh.active && <span className="text-xs text-gray-400 shrink-0">Inactif</span>}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => onTest(wh.id)} disabled={testing === wh.id}
            title="Tester" className="p-1.5 rounded-lg hover:bg-yellow-50 hover:text-yellow-700 text-gray-400 transition-colors">
            {testing === wh.id ? <Loader size={15} className="animate-spin" /> : <Zap size={15} />}
          </button>
          <button onClick={() => onToggle(wh)} title={wh.active ? 'Désactiver' : 'Activer'}
            className="p-1.5 rounded-lg hover:bg-blue-50 hover:text-blue-700 text-gray-400 transition-colors">
            {wh.active ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
          </button>
          <button onClick={() => onEdit(wh)} title="Modifier"
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
            <Edit3 size={15} />
          </button>
          <button onClick={() => onDelete(wh.id)} title="Supprimer"
            className="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-600 text-gray-400 transition-colors">
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* URL */}
      <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 mb-3">
        <code className={`text-xs font-mono text-gray-700 flex-1 truncate ${showUrl ? '' : 'blur-[3px] select-none'}`}>
          {wh.url}
        </code>
        <button onClick={() => setShowUrl(!showUrl)} className="p-1 text-gray-400 hover:text-gray-700 shrink-0">
          {showUrl ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
        <button onClick={copy} className="p-1 text-gray-400 hover:text-gray-700 shrink-0">
          {copied ? <Check size={13} className="text-green-600" /> : <Copy size={13} />}
        </button>
      </div>

      {/* Événements */}
      <div className="flex flex-wrap gap-1.5">
        {eventLabels.map(label => (
          <span key={label} className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs border border-blue-200">
            {label}
          </span>
        ))}
      </div>
    </motion.div>
  );
}

// ── Page principale ──────────────────────────────────────────────────────────
export default function Webhook() {
  usePageTitle('pageTitles.webhook');

  const [webhooks,    setWebhooks]    = useState([]);
  const [logs,        setLogs]        = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [logsLoading, setLogsLoading] = useState(false);
  const [error,       setError]       = useState('');
  const [showForm,    setShowForm]    = useState(false);
  const [editingWh,   setEditingWh]   = useState(null);  // webhook en cours d'édition
  const [saving,      setSaving]      = useState(false);
  const [testing,     setTesting]     = useState(null);  // webhookId en cours de test
  const [testResults, setTestResults] = useState({});    // { [webhookId]: result }
  const [logLimit,    setLogLimit]    = useState(20);
  const [filterStatus,setFilterStatus]= useState('all');
  const [showPayload, setShowPayload] = useState(false);
  const [copied,      setCopied]      = useState(false);
  const [deleting,    setDeleting]    = useState(null);

  const loadWebhooks = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await webhooksAPI.list();
      setWebhooks(res.webhooks ?? []);
    } catch (err) { setError(err.message || 'Erreur chargement'); }
    finally { setLoading(false); }
  }, []);

  const loadLogs = useCallback(async (lim = logLimit) => {
    setLogsLoading(true);
    try {
      const res = await webhooksAPI.getLogs(lim);
      setLogs(res.logs ?? []);
    } catch { /* silencieux */ }
    finally { setLogsLoading(false); }
  }, [logLimit]);

  useEffect(() => { loadWebhooks(); loadLogs(); }, [loadWebhooks, loadLogs]);

  const handleSave = async (data) => {
    setSaving(true);
    try {
      if (editingWh) {
        await webhooksAPI.update(editingWh.id, data);
      } else {
        await webhooksAPI.create(data);
      }
      setShowForm(false); setEditingWh(null);
      await loadWebhooks();
    } catch (err) { setError(err.message || 'Erreur sauvegarde'); }
    finally { setSaving(false); }
  };

  const handleEdit = (wh) => { setEditingWh(wh); setShowForm(true); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer ce webhook ?')) return;
    setDeleting(id);
    try { await webhooksAPI.remove(id); await loadWebhooks(); }
    catch (err) { setError(err.message || 'Erreur suppression'); }
    finally { setDeleting(null); }
  };

  const handleToggle = async (wh) => {
    try { await webhooksAPI.update(wh.id, { active: !wh.active }); await loadWebhooks(); }
    catch (err) { setError(err.message || 'Erreur'); }
  };

  const handleTest = async (id) => {
    setTesting(id);
    try {
      const res = await webhooksAPI.test(id);
      setTestResults(prev => ({ ...prev, [id]: res }));
      setTimeout(() => loadLogs(), 1500);
    } catch (err) {
      setTestResults(prev => ({ ...prev, [id]: { ok: false, message: err.message } }));
    } finally { setTesting(null); }
  };

  const filteredLogs = filterStatus === 'all' ? logs : logs.filter(l => l.status === filterStatus);
  const counts = logs.reduce((a, l) => { a[l.status] = (a[l.status] ?? 0) + 1; return a; }, {});

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Bell size={24} className="text-whatsapp-dark" />
            Webhooks
          </h1>
          <p className="text-gray-500 mt-1 text-sm">
            Convessa notifie vos URLs en temps réel à chaque événement.
          </p>
        </div>
        <button
          onClick={() => { setEditingWh(null); setShowForm(true); }}
          disabled={showForm}
          className="inline-flex items-center gap-2 bg-whatsapp-dark text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-green-800 disabled:opacity-50 transition-colors shrink-0"
        >
          <Plus size={16} /> Ajouter
        </button>
      </div>

      {/* Erreur globale */}
      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm"
          >
            <AlertCircle size={16} className="shrink-0" />
            <span className="flex-1">{error}</span>
            <button onClick={() => setError('')}><X size={16} /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Résultats de test */}
      <AnimatePresence>
        {Object.entries(testResults).map(([id, res]) => {
          const wh = webhooks.find(w => w.id === id);
          return (
            <motion.div key={id} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={`flex items-start gap-3 px-4 py-3 rounded-xl text-sm border ${
                res.ok ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {res.ok ? <CheckCircle size={15} className="mt-0.5 shrink-0" /> : <XCircle size={15} className="mt-0.5 shrink-0" />}
              <div className="flex-1">
                <p className="font-medium">{wh?.name} — {res.ok ? '✅ Webhook fonctionnel' : '❌ Échec'}</p>
                <p className="text-xs opacity-80">{res.message}</p>
              </div>
              <button onClick={() => setTestResults(prev => { const n = {...prev}; delete n[id]; return n; })}><X size={14} /></button>
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Formulaire */}
      <AnimatePresence>
        {showForm && (
          <WebhookForm
            initial={editingWh}
            saving={saving}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditingWh(null); }}
          />
        )}
      </AnimatePresence>

      {/* Liste des webhooks */}
      <div>
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-400">
            <Loader size={32} className="animate-spin" />
          </div>
        ) : webhooks.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-16 bg-white rounded-2xl border-2 border-dashed border-gray-200 text-gray-400"
          >
            <Bell size={48} className="mb-4 opacity-30" />
            <p className="font-medium text-gray-600 mb-1">Aucun webhook configuré</p>
            <p className="text-sm mb-5">Cliquez sur "Ajouter" pour créer votre premier webhook</p>
            <button onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 bg-whatsapp-dark text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-green-800 transition-colors">
              <Plus size={16} /> Ajouter un webhook
            </button>
          </motion.div>
        ) : (
          <div className="grid gap-4">
            <AnimatePresence>
              {webhooks.map(wh => (
                <WebhookCard
                  key={wh.id} wh={wh}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onToggle={handleToggle}
                  onTest={handleTest}
                  testing={testing}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Stats logs */}
      {logs.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total appels',  value: logs.length, color: 'text-gray-900' },
            { label: 'Succès',        value: counts.success ?? 0, color: 'text-green-700' },
            { label: 'Échoués',       value: (counts.failed ?? 0) + (counts.timeout ?? 0), color: 'text-red-700' },
            { label: 'Taux succès',   value: logs.length ? `${Math.round((counts.success ?? 0) / logs.length * 100)}%` : '—',
              color: ((counts.success ?? 0) / logs.length) >= 0.8 ? 'text-green-700' : 'text-red-700' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 p-4">
              <p className="text-xs text-gray-500 mb-1">{label}</p>
              <p className={`text-2xl font-bold ${color}`}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Historique des appels */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
            <Activity size={16} className="text-whatsapp-dark" /> Historique des appels
          </h2>
          <div className="flex items-center gap-2">
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
              className="text-xs px-2 py-1.5 border border-gray-200 rounded-lg bg-white text-gray-700 focus:outline-none focus:border-green-600">
              <option value="all">Tous</option>
              <option value="success">Succès</option>
              <option value="failed">Échoués</option>
              <option value="timeout">Timeout</option>
            </select>
            <select value={logLimit} onChange={e => { const v = parseInt(e.target.value); setLogLimit(v); loadLogs(v); }}
              className="text-xs px-2 py-1.5 border border-gray-200 rounded-lg bg-white text-gray-700 focus:outline-none focus:border-green-600">
              {[20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <button onClick={() => loadLogs()} disabled={logsLoading}
              className="p-1.5 rounded-lg border border-gray-200 hover:border-green-600 disabled:opacity-50">
              <RefreshCw size={14} className={`text-gray-500 ${logsLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {logsLoading ? (
          <div className="flex items-center justify-center py-12"><Loader size={28} className="animate-spin text-gray-300" /></div>
        ) : filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-gray-400">
            <Inbox size={36} className="mb-3 opacity-30" />
            <p className="text-sm text-gray-600">Aucun appel enregistré</p>
            <p className="text-xs mt-1">Les appels apparaîtront ici après le prochain envoi</p>
          </div>
        ) : (
          <>
            <div className="hidden sm:grid grid-cols-12 gap-3 px-6 py-2 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wide">
              <div className="col-span-3">Événement</div>
              <div className="col-span-3">URL</div>
              <div className="col-span-2">Statut</div>
              <div className="col-span-1">HTTP</div>
              <div className="col-span-1">Durée</div>
              <div className="col-span-2">Date</div>
            </div>
            <div className="divide-y divide-gray-100">
              {filteredLogs.map((log, i) => (
                <motion.div key={log.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.01 }}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 px-6 py-3 hover:bg-gray-50 transition-colors text-sm"
                >
                  <div className="sm:col-span-3">
                    <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-700 font-mono">{log.event}</code>
                  </div>
                  <div className="sm:col-span-3">
                    <p className="text-xs text-gray-500 truncate" title={log.url}>{new URL(log.url).hostname}</p>
                  </div>
                  <div className="sm:col-span-2"><StatusBadge status={log.status} /></div>
                  <div className="sm:col-span-1">
                    {log.statusCode
                      ? <span className={`text-xs font-mono font-semibold ${log.statusCode < 300 ? 'text-green-700' : 'text-red-700'}`}>{log.statusCode}</span>
                      : <span className="text-xs text-gray-400">—</span>}
                  </div>
                  <div className="sm:col-span-1">
                    {log.durationMs != null
                      ? <span className={`text-xs font-medium ${log.durationMs < 500 ? 'text-green-700' : log.durationMs < 2000 ? 'text-yellow-700' : 'text-red-700'}`}>
                          {log.durationMs < 1000 ? `${log.durationMs}ms` : `${(log.durationMs/1000).toFixed(1)}s`}
                        </span>
                      : <span className="text-xs text-gray-400">—</span>}
                  </div>
                  <div className="sm:col-span-2"><p className="text-xs text-gray-500">{fmt(log.createdAt)}</p></div>
                </motion.div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Exemple payload */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <button onClick={() => setShowPayload(!showPayload)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors">
          <span className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
            <Info size={15} className="text-whatsapp-dark" /> Exemple de payload
          </span>
          {showPayload ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
        </button>
        <AnimatePresence>
          {showPayload && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="border-t border-gray-100 px-6 py-4">
                <div className="relative">
                  <pre className="bg-gray-900 text-green-400 rounded-xl p-4 text-xs overflow-x-auto font-mono leading-relaxed">{EXAMPLE_PAYLOAD}</pre>
                  <button onClick={() => { navigator.clipboard.writeText(EXAMPLE_PAYLOAD); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                    className="absolute top-3 right-3 p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300">
                    {copied ? <CheckCircle size={13} className="text-green-400" /> : <Copy size={13} />}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-3">
                  Votre serveur doit répondre HTTP <code className="bg-gray-100 px-1 rounded">2xx</code> en moins de 10 secondes.
                  L'en-tête <code className="bg-gray-100 px-1 rounded">X-Convessa-Signature</code> permet de vérifier l'authenticité.
                </p>
                <a href="/docs" target="_blank" className="mt-2 inline-flex items-center gap-1 text-xs text-whatsapp-dark hover:underline">
                  Documentation complète <ExternalLink size={11} />
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
