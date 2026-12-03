import { useState, useEffect } from 'react';
import { usePageTitle } from '../hooks/usePageTitle';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell, Save, Zap, CheckCircle, XCircle, Loader,
  AlertCircle, ExternalLink, Copy, ChevronDown, ChevronUp, Info,
} from 'lucide-react';
import { tenantsAPI } from '../services/api';
import useUserSession from '../hooks/useUserSession';

const EXAMPLE_PAYLOAD = JSON.stringify({
  event:     'message.received',
  tenantId:  'votre-tenant-id',
  from:      '22990000000',
  message:   'Bonjour !',
  timestamp: new Date().toISOString(),
}, null, 2);

export default function Webhook() {
  usePageTitle('pageTitles.webhook');
  const { session, refresh } = useUserSession();

  const [url,         setUrl]         = useState('');
  const [saving,      setSaving]      = useState(false);
  const [testing,     setTesting]     = useState(false);
  const [saveMsg,     setSaveMsg]     = useState(null);  // { type: 'success'|'error', text }
  const [testResult,  setTestResult]  = useState(null);  // { ok, message, statusCode }
  const [showPayload, setShowPayload] = useState(false);
  const [copied,      setCopied]      = useState(false);

  useEffect(() => {
    if (session?.webhookUrl) setUrl(session.webhookUrl);
  }, [session?.webhookUrl]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    try {
      await tenantsAPI.updateWebhook(url.trim() || null);
      await refresh();
      setSaveMsg({ type: 'success', text: url.trim() ? 'URL de webhook enregistrée !' : 'Webhook désactivé.' });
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
    } catch (err) {
      setTestResult({ ok: false, message: err.message || 'Erreur lors du test' });
    } finally {
      setTesting(false);
    }
  };

  const copyPayload = () => {
    navigator.clipboard.writeText(EXAMPLE_PAYLOAD);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isValidUrl = (s) => {
    if (!s) return true;
    try { const u = new URL(s); return ['http:', 'https:'].includes(u.protocol); }
    catch { return false; }
  };

  const urlError = url && !isValidUrl(url);

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Bell size={24} className="text-whatsapp-dark" />
          Configurer le Webhook
        </h1>
        <p className="text-gray-500 mt-1 text-sm">
          Convessa envoie une requête POST à votre URL à chaque événement (message reçu, statut, etc.)
        </p>
      </div>

      {/* Formulaire */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
        <h2 className="font-semibold text-gray-900 mb-5 flex items-center gap-2">
          <Zap size={18} className="text-whatsapp-dark" />
          URL du Webhook
        </h2>

        <div className="mb-5">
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
              urlError
                ? 'border-red-400 focus:border-red-500'
                : 'border-gray-200 focus:border-green-600'
            }`}
          />
          {urlError && (
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
              <AlertCircle size={12} /> URL invalide — doit commencer par http:// ou https://
            </p>
          )}
          <p className="text-xs text-gray-500 mt-2">
            Laissez vide pour désactiver le webhook.
          </p>
        </div>

        {/* Statut actuel */}
        {session?.webhookUrl && (
          <div className="mb-5 flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <CheckCircle size={15} className="shrink-0" />
            <span>Webhook actif : <code className="font-mono text-xs">{session.webhookUrl}</code></span>
          </div>
        )}

        {/* Message de retour */}
        <AnimatePresence>
          {saveMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${
                saveMsg.type === 'success'
                  ? 'bg-green-50 border-green-200 text-green-700'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {saveMsg.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
              {saveMsg.text}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="submit"
            disabled={saving || !!urlError}
            className="flex-1 flex items-center justify-center gap-2 bg-whatsapp-dark text-white px-5 py-3 rounded-xl font-medium hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <><Loader size={16} className="animate-spin" /> Enregistrement…</> : <><Save size={16} /> Enregistrer</>}
          </button>

          {session?.webhookUrl && (
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="flex-1 flex items-center justify-center gap-2 border-2 border-whatsapp-dark text-whatsapp-dark px-5 py-3 rounded-xl font-medium hover:bg-green-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {testing ? <><Loader size={16} className="animate-spin" /> Test en cours…</> : <><Zap size={16} /> Tester le webhook</>}
            </button>
          )}
        </div>

        {/* Résultat du test */}
        <AnimatePresence>
          {testResult && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`mt-4 flex items-start gap-3 px-4 py-3 rounded-xl text-sm border ${
                testResult.ok
                  ? 'bg-green-50 border-green-200 text-green-700'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {testResult.ok
                ? <CheckCircle size={16} className="shrink-0 mt-0.5" />
                : <XCircle size={16} className="shrink-0 mt-0.5" />}
              <div>
                <p className="font-medium">{testResult.ok ? '✅ Webhook fonctionnel' : '❌ Webhook inaccessible'}</p>
                <p className="text-xs mt-0.5 opacity-80">{testResult.message}</p>
                {testResult.statusCode && (
                  <p className="text-xs mt-0.5 opacity-70">Code HTTP : {testResult.statusCode}</p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      {/* Exemple de payload */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-6">
        <button
          onClick={() => setShowPayload(!showPayload)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
        >
          <span className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
            <Info size={16} className="text-whatsapp-dark" />
            Exemple de payload reçu
          </span>
          {showPayload ? <ChevronUp size={18} className="text-gray-400" /> : <ChevronDown size={18} className="text-gray-400" />}
        </button>
        <AnimatePresence>
          {showPayload && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="border-t border-gray-100 px-6 py-4">
                <div className="relative">
                  <pre className="bg-gray-900 text-green-400 rounded-xl p-4 text-xs overflow-x-auto font-mono leading-relaxed">
                    {EXAMPLE_PAYLOAD}
                  </pre>
                  <button
                    onClick={copyPayload}
                    className="absolute top-3 right-3 p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
                    title="Copier"
                  >
                    {copied ? <CheckCircle size={14} className="text-green-400" /> : <Copy size={14} />}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-3">
                  Votre serveur doit répondre avec un statut HTTP <code className="bg-gray-100 px-1 rounded">200</code> dans les 8 secondes.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Info sécurité */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
        <h3 className="font-semibold text-blue-900 mb-2 flex items-center gap-2 text-sm">
          <Info size={16} />
          Sécurité
        </h3>
        <ul className="text-sm text-blue-800 space-y-1.5 list-disc list-inside">
          <li>Convessa envoie l'en-tête <code className="bg-blue-100 px-1 rounded text-xs">X-Convessa-Event</code> avec le type d'événement.</li>
          <li>Utilisez HTTPS pour protéger les données en transit.</li>
          <li>Vérifiez que les requêtes viennent bien de Convessa en validant l'en-tête.</li>
          <li>
            <a
              href="/docs"
              className="underline underline-offset-2 hover:text-blue-900 inline-flex items-center gap-1"
              target="_blank"
            >
              Voir la documentation complète
              <ExternalLink size={11} />
            </a>
          </li>
        </ul>
      </div>
    </div>
  );
}
