'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Icons from '@/components/Icons';
import { getLogs, clearOldestLogs, getLogCount } from '@/app/core/services/log.service';
import { LOG_SEVERITY } from '@/app/core/constants/logSeverity';
import { useTranslations } from 'next-intl';
import { format } from 'date-fns';

export default function LoggingSettings() {
  const t = useTranslations('Settings');
  /* State */
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [selectedLog, setSelectedLog] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  /* Actions */
  const fetchLogs = async () => {
    setLoading(true);
    try {
      const data = await getLogs({ limit: 200, severity: filterSeverity === 'ALL' ? null : filterSeverity });
      setLogs(data);
      const count = await getLogCount();
      setTotalCount(count);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [filterSeverity]);

  const handleExportCSV = () => {
    if (!logs.length) return;

    const headers = ['Timestamp', 'Source', 'Type', 'Severity', 'Details', 'User Agent'];
    const csvContent = [
      headers.join(','),
      ...logs.map(log => {
        const date = new Date(log.timestamp).toISOString();
        const safeDetails = JSON.stringify(log.details).replace(/"/g, '""'); // Escape quotes
        return `"${date}","${log.source || 'system'}","${log.type}","${log.severity}","${safeDetails}","${log.userAgent || ''}"`;
      })
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `system_logs_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearOld = async () => {
    if (confirm('هل أنت متأكد من حذف أقدم 10 سجلات؟')) {
      await clearOldestLogs(10);
      fetchLogs();
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case LOG_SEVERITY.CRITICAL: return 'text-red-600 bg-red-100 dark:bg-red-900/30';
      case LOG_SEVERITY.ERROR: return 'text-orange-500 bg-orange-100 dark:bg-orange-900/30';
      case LOG_SEVERITY.WARNING: return 'text-amber-500 bg-amber-100 dark:bg-amber-900/30';
      default: return 'text-blue-500 bg-blue-100 dark:bg-blue-900/30';
    }
  };

  const getSeverityLabel = (s) => {
    try { return t(`log_severities.${s}`); }
    catch { return s; }
  };

  const getTypeLabel = (type) => {
    try {
      const key = `log_types.${type}`;
      const translated = t(key);
      return translated === `Settings.${key}` ? type : translated;
    } catch {
      return type;
    }
  };

  const getSourceLabel = (src) => {
    if (!src) return 'SYSTEM';
    try {
      const s = src.toLowerCase();
      const key = `log_sources.${s}`;
      const translated = t(key);
      return translated === `Settings.${key}` ? src.toUpperCase() : translated;
    } catch {
      return src.toUpperCase();
    }
  };

  return (
    <div className="space-y-6 animate-fade-in mt-10">
      {/* ... Header and Controls ... */}
      <div className="flex items-center gap-4 mb-6">
        <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center">
          <Icons.Activity className="text-purple-500 w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-foreground">{t('logs_title')}</h2>
            <span className="bg-secondary px-2 py-0.5 rounded text-[10px] font-bold text-muted-foreground border border-border/50">
              {totalCount.toLocaleString()} سجل
            </span>
          </div>
          <p className="text-sm text-muted-foreground">{t('logs_desc')}</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-secondary/30 p-4 rounded-xl border border-border/50">
        <div className="flex items-center gap-2">
          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className="bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="ALL">{t('all_severities')}</option>
            {Object.values(LOG_SEVERITY).map(s => (
              <option key={s} value={s}>{getSeverityLabel(s)}</option>
            ))}
          </select>
          <button
            onClick={fetchLogs}
            className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors"
            title={t('refresh')}
          >
            <Icons.RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleClearOld}
            className="px-4 py-2 text-xs font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
          >
            حذف أقدم 10 سجلات
          </button>
          <button
            onClick={handleExportCSV}
            disabled={!logs.length}
            className="px-4 py-2 bg-primary text-primary-foreground text-sm font-bold rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Icons.Download className="w-4 h-4" />
            {t('export_csv')}
          </button>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-secondary/20 rounded-xl overflow-hidden border border-border/50">
        <div className="overflow-x-auto max-h-[500px]">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 sticky top-0 backdrop-blur-sm z-10">
              <tr>
                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">{t('time')}</th>
                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">{t('source')}</th>
                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">{t('severity')}</th>
                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">{t('type')}</th>
                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">{t('details')}</th>
                <th className="px-4 py-3 text-start font-semibold text-muted-foreground"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {logs.length > 0 ? (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors group">
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground text-xs">
                      {format(log.timestamp, 'yyyy-MM-dd HH:mm:ss')}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs font-semibold uppercase text-muted-foreground">
                      {getSourceLabel(log.source)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getSeverityColor(log.severity)}`}>
                        {getSeverityLabel(log.severity)}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-xs">
                      {getTypeLabel(log.type)}
                    </td>
                    <td
                      className="px-4 py-3 text-xs text-muted-foreground font-mono max-w-xs truncate cursor-pointer hover:text-primary transition-colors"
                      onClick={() => setSelectedLog(log)}
                      title="Click to view details"
                    >
                      {JSON.stringify(log.details)}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="p-1 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Icons.Maximize2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-4 py-8 text-center text-muted-foreground">
                    {t('no_logs')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Details Modal */}
      {selectedLog && mounted && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-background w-full max-w-2xl rounded-2xl shadow-2xl border border-border overflow-hidden animate-scale-in">
            <div className="flex items-center justify-between p-4 border-b border-border bg-secondary/30">
              <div>
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Icons.FileText className="w-5 h-5 text-primary" />
                  {t('log_details')}
                </h3>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                  <span>{format(selectedLog.timestamp, 'yyyy-MM-dd HH:mm:ss')}</span>
                  <span>•</span>
                  <span className={getSeverityColor(selectedLog.severity)}>{getSeverityLabel(selectedLog.severity)}</span>
                  <span>•</span>
                  <span className="uppercase text-[10px]">{getSourceLabel(selectedLog.source)}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="p-2 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 rounded-xl transition-colors"
              >
                <Icons.X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[60vh] space-y-4">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">{t('type')}</label>
                <div className="bg-secondary/30 p-3 rounded-lg border border-border/50 font-bold text-sm text-primary">
                  {getTypeLabel(selectedLog.type)}
                  <span className="text-[10px] text-muted-foreground font-mono ml-2 opacity-50">({selectedLog.type})</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('details')}</label>
                  <button
                    onClick={() => navigator.clipboard.writeText(JSON.stringify(selectedLog.details, null, 2))}
                    className="text-xs text-primary hover:underline flex items-center gap-1"
                  >
                    <Icons.Copy className="w-3 h-3" />
                    {t('copy_json')}
                  </button>
                </div>
                <div className="bg-secondary/30 p-4 rounded-xl border border-border/50 overflow-x-auto">
                  <pre className="text-xs font-mono text-foreground/90 leading-relaxed">
                    {JSON.stringify(selectedLog.details, null, 2)}
                  </pre>
                </div>
              </div>

              {selectedLog.userAgent && (
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">User Agent</label>
                  <div className="text-xs text-muted-foreground bg-secondary/10 p-2 rounded-lg break-words">
                    {selectedLog.userAgent}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 bg-secondary/30 border-t border-border flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-6 py-2 bg-background border border-border hover:bg-secondary/50 rounded-xl text-sm font-medium transition-colors shadow-sm"
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
