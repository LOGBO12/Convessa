import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { usePageTitle } from '../hooks/usePageTitle';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock, CheckCircle, XCircle, Loader, RefreshCw,
  MessageSquare, Image, FileText, Music, Video,
  Filter, ChevronDown, AlertCircle, Inbox,
} from 'lucide-react';
import { tenantsAPI } from '../services/api';

const STATUS_CONFIG = {
  sent:      { label: 'Envoyé',    color: 'text-green-700',  bg: 'bg-green-50',  border: 'border-green-200', icon: CheckCircle },
  delivered: { label: 'Livré',     color: 'text-blue-700',   bg: 'bg-blue-50',   border: 'border-blue-200',  icon: CheckCircle },
  queued:    { label: 'En attente',color: 'text-yellow-700', bg: 'bg-yellow-50', border: 'border-yellow-200',icon: Clock },
  failed:    { label: 'Échoué',    color: 'text-red-700',    bg: 'bg-red-50',    border: 'border-red-200',   icon: XCircle },
};

const MEDIA_ICONS = { image: Image, video: Video, audio: Music, document: FileText };

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.queued;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.color} ${cfg.bg} ${cfg.border}`}>
      <Icon size={11} />
      {cfg.label}
    </span>
  );
}

function formatDate(dateStr, lang) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString(lang, {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function Logs() {
  usePageTitle('pageTitles.logs');
  const { i18n } = useTranslation();

  const [logs,        setLogs]        = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');
  const [filter,      setFilter]      = useState('all');   // all | sent | delivered | failed | queued
  const [limit,       setLimit]       = useState(50);
  const [showFilter,  setShowFilter]  = useState(false);

  const load = useCallback(async (lim = limit) => {
    setLoading(true);
    setError('');
    try {
      const res = await tenantsAPI.getLogs(lim);
      setLogs(res.logs ?? []);
    } catch (err) {
      setError(err.message || 'Impossible de charger les logs');
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => { load(); }, [load]);

  const filtered = filter === 'all' ? logs : logs.filter(m => m.status === filter);

  const counts = logs.reduce((acc, m) => {
    acc[m.status] = (acc[m.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Clock size={24} className="text-whatsapp-dark" />
            Historique des messages
          </h1>
          <p className="text-gray-500 mt-1 text-sm">
            {logs.length} message{logs.length > 1 ? 's' : ''} chargé{logs.length > 1 ? 's' : ''}
          </p>
        </div>
        <button
          onClick={() => load()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 hover:border-green-600 hover:bg-green-50 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Actualiser
        </button>
      </div>

      {/* Stats rapides */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
          const Icon = cfg.icon;
          return (
            <button
              key={key}
              onClick={() => setFilter(filter === key ? 'all' : key)}
              className={`rounded-xl border p-3 text-left transition-all ${
                filter === key
                  ? `${cfg.bg} ${cfg.border} ring-2 ring-offset-1 ${cfg.color.replace('text-', 'ring-')}`
                  : 'bg-white border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className={`flex items-center gap-1.5 mb-1 ${cfg.color}`}>
                <Icon size={14} />
                <span className="text-xs font-medium">{cfg.label}</span>
              </div>
              <p className="text-xl font-bold text-gray-900">{counts[key] ?? 0}</p>
            </button>
          );
        })}
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative">
          <button
            onClick={() => setShowFilter(!showFilter)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 hover:border-gray-300 text-sm text-gray-700 transition-colors"
          >
            <Filter size={14} />
            {filter === 'all' ? 'Tous les statuts' : STATUS_CONFIG[filter]?.label}
            <ChevronDown size={14} className={`transition-transform ${showFilter ? 'rotate-180' : ''}`} />
          </button>
          <AnimatePresence>
            {showFilter && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="absolute z-10 top-full mt-1 left-0 bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[160px]"
              >
                {['all', 'sent', 'delivered', 'queued', 'failed'].map(s => (
                  <button
                    key={s}
                    onClick={() => { setFilter(s); setShowFilter(false); }}
                    className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 transition-colors ${filter === s ? 'font-semibold text-whatsapp-dark' : 'text-gray-700'}`}
                  >
                    {s === 'all' ? 'Tous' : STATUS_CONFIG[s]?.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Limite */}
        <select
          value={limit}
          onChange={e => { const v = parseInt(e.target.value); setLimit(v); load(v); }}
          className="px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 focus:outline-none focus:border-green-600 bg-white"
        >
          {[20, 50, 100, 200].map(n => (
            <option key={n} value={n}>{n} messages</option>
          ))}
        </select>
      </div>

      {/* Contenu */}
      {error && (
        <div className="mb-4 flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
          <AlertCircle size={18} className="shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <Loader size={36} className="animate-spin mb-3" />
          <p className="text-sm">Chargement des logs…</p>
        </div>
      ) : filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-20 text-gray-400"
        >
          <Inbox size={48} className="mb-4 opacity-40" />
          <p className="font-medium text-gray-600">
            {filter === 'all' ? 'Aucun message envoyé pour le moment' : `Aucun message avec le statut "${STATUS_CONFIG[filter]?.label}"`}
          </p>
          <p className="text-sm mt-1">Les messages apparaîtront ici après leur envoi via l'API</p>
        </motion.div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          {/* Table header */}
          <div className="hidden sm:grid grid-cols-12 gap-4 px-5 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wide">
            <div className="col-span-3">Destinataire</div>
            <div className="col-span-4">Message</div>
            <div className="col-span-2">Statut</div>
            <div className="col-span-3">Date</div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-gray-100">
            <AnimatePresence>
              {filtered.map((msg, i) => {
                const MediaIcon = msg.mediaType ? (MEDIA_ICONS[msg.mediaType] ?? FileText) : null;
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.02 }}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 px-5 py-4 hover:bg-gray-50 transition-colors"
                  >
                    {/* Destinataire */}
                    <div className="sm:col-span-3 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                        <MessageSquare size={13} className="text-whatsapp-dark" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{msg.to}</p>
                        <p className="text-xs text-gray-400 capitalize">{msg.toType}</p>
                      </div>
                    </div>

                    {/* Message */}
                    <div className="sm:col-span-4">
                      {msg.message ? (
                        <p className="text-sm text-gray-700 line-clamp-2">{msg.message}</p>
                      ) : msg.hasMedia && MediaIcon ? (
                        <span className="inline-flex items-center gap-1.5 text-sm text-gray-500">
                          <MediaIcon size={14} className="text-gray-400" />
                          <span className="capitalize">{msg.mediaType}</span>
                        </span>
                      ) : (
                        <span className="text-sm text-gray-400 italic">—</span>
                      )}
                    </div>

                    {/* Statut */}
                    <div className="sm:col-span-2">
                      <StatusBadge status={msg.status} />
                      {msg.errorMessage && (
                        <p className="text-xs text-red-600 mt-1 line-clamp-1" title={msg.errorMessage}>
                          {msg.errorMessage}
                        </p>
                      )}
                    </div>

                    {/* Date */}
                    <div className="sm:col-span-3">
                      <p className="text-xs text-gray-500">{formatDate(msg.sentAt ?? msg.createdAt, i18n.language)}</p>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 text-xs text-gray-500 flex items-center justify-between">
            <span>{filtered.length} message{filtered.length > 1 ? 's' : ''} affiché{filtered.length > 1 ? 's' : ''}</span>
            {filtered.length >= limit && (
              <button
                onClick={() => { const v = limit + 50; setLimit(v); load(v); }}
                className="text-whatsapp-dark font-medium hover:underline"
              >
                Charger plus
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
