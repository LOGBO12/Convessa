import { useState, useEffect, useCallback } from 'react';
import { usePageTitle } from '../hooks/usePageTitle';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell, Save, Zap, CheckCircle, XCircle, Loader,
  AlertCircle, ExternalLink, Copy, ChevronDown, ChevronUp, Info,
  RefreshCw, Clock, Activity, Inbox,
} from 'lucide-react';
import { tenantsAPI } from '../services/api';
import useUserSession from '../hooks/useUserSession';

const EXAMPLE_PAYLOAD = JSON.stringify({
  event:     'message.sent',
  tenantId:  'votre-tenant-id',
  messageId: 'abc-123',
  to:        '22990000000',
  timestamp: new Date().toISOString(),
}, null, 2);

const STATUS_CFG = {
  success: { label: 'Succès',  color: 'text-green-700', bg: 'bg-green-50',  border: 'border-green-200',  icon: CheckCircle },
  failed:  { label: 'Échoué', color: 'text-red-700',   bg: 'bg-red-50',    border: 'border-red-200',    icon: XCircle     },
  timeout: { label: 'Timeout', color: 'text-yellow-700',bg: 'bg-yellow-50', border: 'border-yellow-200', icon: Clock       },
};

function StatusBadge({ status }) {
  const c = STATUS_CFG[status] ?? STATUS_CFG.failed;
  const Icon = c.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${c.color} ${c.bg} ${c.border}`}>
      <Icon size={11} />{c.label}
    </span>
  );
}

function fmt(dateStr, lang) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString(lang, {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

export default function Webhook() {
  usePageTitle('pageTitles.webhook');
  const { session, refresh } = useUserSession();

  const [url,          setUrl]          = useState('');
  const [saving,       setSaving]       = useState(false);
  const [testing,      setTesting]      = useState(false);
  const [saveMsg,      setSaveMsg]      = useState(null);
  const [testResult,   setTestResult]   = useState(null);
  const [showPayload,  setShowPayload]  = useState(false);
  const [copied,       setCopied]       = useState(false);
  const [logs,         setLogs]         = useState([]);
  const [logsLoading,  setLogsLoading]  = useState(false);
  const [logsError,    setLogsError]    = useState('');
  const [logLimit,     setLogLimit]     = useState(20);
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    if (session?.webhookUrl) setUrl(session.webhookUrl);
  }, [session?.webhookUrl]);

  const loadLogs = useCallback(async (lim = logLimit) => {
    setLogsLoading(true);
    setLogsError('');
    try {
      const res = await tenantsAPI.getWebhookLogs(lim);
      setLogs(res.logs ?? []);
    } catch (err) {
      setLogsError(err.message || 'Impossible de charger les logs');
    } finally {
      setLogsLoading(false);
    }
  }, [logLimit]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    try {
      await tenantsAPI.updateWebhook(url.trim() || null);
      await refresh();
      setSaveMsg({ type: 'success', text: url.trim() ? 'URL enregistrée !' : 'Webhook désactivé.' });
      setTimeout(() => setSaveMsg(null), 4000);
    } catch (err) {
      setSaveMsg({ type: 'error', text: err.message || 'Erreur lors de la sauvegarde' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await tenantsAPI.testWebhook();
      setTestResult(res);
      // Recharger les logs après le test
      setTimeout(() => loadLogs(), 1500);
    } catch (err) {
      setTestResult({ ok: false, message: err.message || 'Erreur lors du test' });
    } finally {
      setTesting(false);
    }
  };

  const isValidUrl = (s) => {
    if (!s) return true;
    try { const u = new URL(s); return ['http:', 'https:'].includes(u.protocol); }
    catch { return false; }
  };

  const urlError = url && !isValidUrl(url);

  const filteredLogs = filterStatus === 'all' ? logs : logs.filter(l => l.status === filterStatus);

  const counts = logs.reduce((acc, l) => {
    acc[l.status] = (acc[l.status] ?? 0) + 1;
    return acc;
  }, {});

  const successRate = logs.length
    ? Math.round((counts.success ?? 0) / logs.length * 100)
    : null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Bell size={24} className="text-whatsapp-dark" />
          Webhook
        </h1>
        <p className="text-gray-500 mt-1 text-sm">
          Convessa envoie une requête POST à votre URL à chaque événement.
        </p>
      </div>

      {/* ── Configuration ── */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-200 p-6">
        <h2 className="font-semibold text-gray-900 mb-5 flex items-center gap-2 text-sm">
          <Zap size={16} className="text-whatsapp-dark" />
          Configuration
        </h2>

        <div className="mb-4">
          <label htmlFor="webhook-url" className="block text-sm font-medium text-gray-700 mb-1.5">
            URL de destination
          </label>
          <input
            id="webhook-url"
            type="url"
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://votre-serveur.com/webhook"
            className={`w-full px-4 py-3 border-2 rounded-xl text-sm focus:outline-none transition-colors ${
              urlError ? 'border-red-400 focus:border-red-500' : 'border-gray-200 focus:border-green-600'
            }`}
          />
          {urlError && (
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
              <AlertCircle size={12} /> URL invalide — doit commencer par http:// ou https://
            </p>
          )}
          {session?.webhookUrl && !urlError && (
            <p className="text-xs text-green-700 mt-1 flex items-center gap-1">
              <CheckCircle size={12} /> Webhook actif
            </p>
          )}
        </div>

        <AnimatePresence>
          {saveMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${
                saveMsg.type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {saveMsg.type === 'success' ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
              {saveMsg.text}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="submit" disabled={saving || !!urlError}
            className="flex-1 flex items-center justify-center gap-2 bg-whatsapp-dark text-white px-5 py-3 rounded-xl font-medium hover:bg-green-800 transition-colors disabled:opacity-50"
          >
            {saving ? <><Loader size={15} className="animate-spin" />Enregistrement…</> : <><Save size={15} />Enregistrer</>}
          </button>

          {session?.webhookUrl && (
            <button
              type="button" onClick={handleTest} disabled={testing}
              className="flex-1 flex items-center justify-center gap-2 border-2 border-whatsapp-dark text-whatsapp-dark px-5 py-3 rounded-xl font-medium hover:bg-green-50 transition-colors disabled:opacity-50"
            >
              {testing ? <><Loader size={15} className="animate-spin" />Test…</> : <><Zap size={15} />Tester</>}
            </button>
          )}
        </div>

        <AnimatePresence>
          {testResult && (
            <motion.div
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={`mt-4 flex items-start gap-3 px-4 py-3 rounded-xl text-sm border ${
                testResult.ok ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {testResult.ok ? <CheckCircle size={15} className="mt-0.5 shrink-0" /> : <XCircle size={15} className="mt-0.5 shrink-0" />}
              <div>
                <p className="font-medium">{testResult.ok ? '✅ Webhook fonctionnel' : '❌ Webhook inaccessible'}</p>
                <p className="text-xs mt-0.5 opacity-80">{testResult.message}</p>
                {testResult.statusCode && <p className="text-xs opacity-70">HTTP {testResult.statusCode}</p>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      {/* ── Statistiques rapides ── */}
      {logs.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total appels',  value: logs.length,              color: 'text-gray-900' },
            { label: 'Succès',        value: counts.success ?? 0,      color: 'text-green-700' },
            { label: 'Échoués',       value: (counts.failed ?? 0) + (counts.timeout ?? 0), color: 'text-red-700' },
            { label: 'Taux succès',   value: successRate !== null ? `${successRate}%` : '—', color: successRate >= 80 ? 'text-green-700' : 'text-red-700' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 p-4">
              <p className="text-xs text-gray-500 mb-1">{label}</p>
              <p className={`text-2xl font-bold ${color}`}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Historique des appels ── */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
            <Activity size={16} className="text-whatsapp-dark" />
            Historique des appels
          </h2>
          <div className="flex items-center gap-2">
            {/* Filtre */}
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="text-xs px-2 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:border-green-600 bg-white text-gray-700"
            >
              <option value="all">Tous</option>
              <option value="success">Succès</option>
              <option value="failed">Échoués</option>
              <option value="timeout">Timeout</option>
            </select>
            {/* Limite */}
            <select
              value={logLimit}
              onChange={e => { const v = parseInt(e.target.value); setLogLimit(v); loadLogs(v); }}
              className="text-xs px-2 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:border-green-600 bg-white text-gray-700"
            >
              {[20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <button
              onClick={() => loadLogs()}
              disabled={logsLoading}
              className="p-1.5 rounded-lg border border-gray-200 hover:border-green-600 hover:bg-green-50 transition-colors disabled:opacity-50"
            >
              <RefreshCw size={14} className={`text-gray-500 ${logsLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {logsError ? (
          <div className="flex items-center gap-2 px-6 py-4 text-red-700 text-sm">
            <AlertCircle size={16} />{logsError}
          </div>
        ) : logsLoading ? (
          <div className="flex items-center justify-center py-12 text-gray-400">
            <Loader size={28} className="animate-spin" />
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-gray-400">
            <Inbox size={40} className="mb-3 opacity-40" />
            <p className="text-sm font-medium text-gray-600">Aucun appel webhook enregistré</p>
            <p className="text-xs mt-1">Les appels apparaîtront ici après le prochain envoi de message</p>
          </div>
        ) : (
          <>
            {/* Header table */}
            <div className="hidden sm:grid grid-cols-12 gap-3 px-6 py-2 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wide">
              <div className="col-span-3">Événement</div>
              <div className="col-span-2">Statut</div>
              <div className="col-span-2">HTTP</div>
              <div className="col-span-2">Durée</div>
              <div className="col-span-3">Date</div>
            </div>

            <div className="divide-y divide-gray-100">
              <AnimatePresence>
                {filteredLogs.map((log, i) => (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.015 }}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 px-6 py-3 hover:bg-gray-50 transition-colors"
                  >
                    {/* Événement */}
                    <div className="sm:col-span-3">
                      <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-700 font-mono">
                        {log.event}
                      </code>
                    </div>

                    {/* Statut */}
                    <div className="sm:col-span-2">
                      <StatusBadge status={log.status} />
                      {log.errorMessage && (
                        <p className="text-xs text-red-500 mt-0.5 line-clamp-1" title={log.errorMessage}>
                          {log.errorMessage}
                        </p>
                      )}
                    </div>

                    {/* HTTP code */}
                    <div className="sm:col-span-2">
                      {log.statusCode ? (
                        <span className={`text-sm font-mono font-semibold ${
                          log.statusCode < 300 ? 'text-green-700' : 'text-red-700'
                        }`}>
                          {log.statusCode}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </div>

                    {/* Durée */}
                    <div className="sm:col-span-2">
                      {log.durationMs != null ? (
                        <span className={`text-xs font-medium ${
                          log.durationMs < 500 ? 'text-green-700' : log.durationMs < 2000 ? 'text-yellow-700' : 'text-red-700'
                        }`}>
                          {log.durationMs < 1000 ? `${log.durationMs}ms` : `${(log.durationMs / 1000).toFixed(1)}s`}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </div>

                    {/* Date */}
                    <div className="sm:col-span-3">
                      <p className="text-xs text-gray-500">{fmt(log.createdAt, 'fr')}</p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {filteredLogs.length >= logLimit && (
              <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 text-center">
                <button
                  onClick={() => { const v = logLimit + 20; setLogLimit(v); loadLogs(v); }}
                  className="text-sm text-whatsapp-dark font-medium hover:underline"
                >
                  Charger plus
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Exemple payload ── */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <button
          onClick={() => setShowPayload(!showPayload)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
        >
          <span className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
            <Info size={15} className="text-whatsapp-dark" />
            Exemple de payload
          </span>
          {showPayload ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
        </button>
        <AnimatePresence>
          {showPayload && (
            <motion.div
              initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }} className="overflow-hidden"
            >
              <div className="border-t border-gray-100 px-6 py-4">
                <div className="relative">
                  <pre className="bg-gray-900 text-green-400 rounded-xl p-4 text-xs overflow-x-auto font-mono leading-relaxed">
                    {EXAMPLE_PAYLOAD}
                  </pre>
                  <button
                    onClick={() => { navigator.clipboard.writeText(EXAMPLE_PAYLOAD); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                    className="absolute top-3 right-3 p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
                  >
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
