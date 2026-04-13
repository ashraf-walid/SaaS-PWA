'use client';

/**
 * AuditLogSettings.jsx
 * =====================
 * Shows the administrative audit trail stored in the `audit_log` IDB store.
 * This is separate from LoggingSettings (which shows technical event_logs).
 *
 * Only visible to admin users (enforced via ProtectedAction in settings/page.jsx).
 *
 * Features:
 *  - Timeline-style display of audit events (newest first)
 *  - Filter by user, resource, action
 *  - Export as CSV
 *  - Clear entries older than 90 days
 */

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Icons from '@/components/Icons';
import { getAuditLogs, clearOldAuditLogs, AUDIT_ACTION } from '@/app/core/services/auditLog.service';
import { getAllUsers } from '@/app/utils/users';
import { ROLE_LABELS } from '@/app/utils/permissions';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { useLocale } from 'next-intl';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ACTION_AR = {
    login:          'دخول',
    logout:         'خروج',
    create:         'إنشاء',
    edit:           'تعديل',
    delete:         'حذف',
    print:          'طباعة',
    return:         'مرتجع',
    import:         'استيراد',
    reset_password: 'تغيير كلمة مرور',
    activate:       'تفعيل',
    deactivate:     'تعطيل',
};

const RESOURCE_AR = {
    auth:      'تسجيل الدخول',
    sales:     'المبيعات',
    purchases: 'المشتريات',
    items:     'الأصناف',
    customers: 'العملاء',
    suppliers: 'الموردين',
    locations: 'المواقع',
    treasury:  'الخزينة',
    expenses:  'المصروفات',
    reports:   'التقارير',
    users:     'المستخدمون',
    settings:  'الإعدادات',
};

const ACTION_COLOR = {
    login:          'bg-green-500/15 text-green-600 dark:text-green-400',
    logout:         'bg-gray-500/15  text-gray-500',
    create:         'bg-blue-500/15  text-blue-600  dark:text-blue-400',
    edit:           'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    delete:         'bg-red-500/15   text-red-600   dark:text-red-500',
    print:          'bg-purple-500/15 text-purple-600 dark:text-purple-400',
    return:         'bg-orange-500/15 text-orange-600 dark:text-orange-400',
    import:         'bg-cyan-500/15  text-cyan-600  dark:text-cyan-400',
    reset_password: 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400',
    activate:       'bg-green-500/15 text-green-600 dark:text-green-400',
    deactivate:     'bg-red-500/15   text-red-600   dark:text-red-500',
};

const ACTION_ICON_PATH = {
    login:          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15M12 9l-3 3m0 0 3 3m-3-3h12.75" />,
    logout:         <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m-3-3 3-3m0 0 3 3m-3-3H3.75" />,
    create:         <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />,
    edit:           <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125" />,
    delete:         <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />,
    print:          <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0 1 10.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0 .229 2.523a1.125 1.125 0 0 1-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0 0 21 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 0 0-1.913-.247M6.34 18H5.25A2.25 2.25 0 0 1 3 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 0 1 1.913-.247m10.5 0a48.536 48.536 0 0 0-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5Zm-3 0h.008v.008H15V10.5Z" />,
};

const getActionIcon = (action) => {
    const path = ACTION_ICON_PATH[action] || <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18Z" />;
    return (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
            strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
            {path}
        </svg>
    );
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function AuditLogSettings() {
    const locale = useLocale();
    const dateFnsLocale = locale === 'ar' ? ar : enUS;

    const [logs,    setLogs]    = useState([]);
    const [users,   setUsers]   = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [filterUser,     setFilterUser]     = useState('');
    const [filterResource, setFilterResource] = useState('');
    const [filterAction,   setFilterAction]   = useState('');

    // Detail modal
    const [selected, setSelected] = useState(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const fetchLogs = useCallback(async () => {
        setLoading(true);
        try {
            const data = await getAuditLogs({
                limit:    300,
                userId:   filterUser     || null,
                resource: filterResource || null,
                action:   filterAction   || null,
            });
            setLogs(data);
        } catch (e) {
            console.error('[AuditLog] fetch error:', e);
        } finally {
            setLoading(false);
        }
    }, [filterUser, filterResource, filterAction]);

    useEffect(() => { fetchLogs(); }, [fetchLogs]);

    useEffect(() => {
        getAllUsers().then(setUsers).catch(() => {});
    }, []);

    const handleExportCSV = () => {
        if (!logs.length) return;
        const headers = ['الوقت', 'المستخدم', 'الدور', 'الإجراء', 'المورد', 'تفاصيل'];
        const rows = logs.map(l => {
            const date = format(l.timestamp, 'yyyy-MM-dd HH:mm:ss');
            const details = JSON.stringify(l.meta || {}).replace(/"/g, '""');
            return `"${date}","${l.userName}","${ROLE_LABELS[l.userRole]?.ar || l.userRole || ''}","${ACTION_AR[l.action] || l.action}","${RESOURCE_AR[l.resource] || l.resource}","${details}"`;
        });
        const csv = [headers.join(','), ...rows].join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = `audit_log_${format(Date.now(), 'yyyy-MM-dd')}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleClearOld = async () => {
        if (!confirm('حذف سجلات أقدم من 90 يوماً؟')) return;
        await clearOldAuditLogs(90);
        fetchLogs();
    };

    // ─── Render ──────────────────────────────────────────────────

    return (
        <div className="space-y-6 animate-fade-in mt-10">

            {/* Header */}
            <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-indigo-500/15 rounded-xl flex items-center justify-center">
                    <Icons.History className="text-indigo-500 w-6 h-6" />
                </div>
                <div>
                    <h2 className="text-2xl font-bold text-foreground">سجل الأحداث الإداري</h2>
                    <p className="text-sm text-muted-foreground">تاريخ كل عملية — من قام بها ومتى</p>
                </div>
            </div>

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-secondary/30 p-4 rounded-xl border border-border/50">

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2">
                    {/* User filter */}
                    <select
                        value={filterUser}
                        onChange={e => setFilterUser(e.target.value)}
                        className="bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-foreground"
                    >
                        <option value="">كل المستخدمين</option>
                        {users.map(u => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                    </select>

                    {/* Resource filter */}
                    <select
                        value={filterResource}
                        onChange={e => setFilterResource(e.target.value)}
                        className="bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-foreground"
                    >
                        <option value="">كل الموارد</option>
                        {Object.entries(RESOURCE_AR).map(([k, v]) => (
                            <option key={k} value={k}>{v}</option>
                        ))}
                    </select>

                    {/* Action filter */}
                    <select
                        value={filterAction}
                        onChange={e => setFilterAction(e.target.value)}
                        className="bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-foreground"
                    >
                        <option value="">كل الإجراءات</option>
                        {Object.entries(ACTION_AR).map(([k, v]) => (
                            <option key={k} value={k}>{v}</option>
                        ))}
                    </select>

                    {/* Refresh */}
                    <button
                        onClick={fetchLogs}
                        className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors text-muted-foreground hover:text-foreground"
                        title="تحديث"
                    >
                        <Icons.RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleClearOld}
                        className="px-4 py-2 text-xs font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                    >
                        حذف القديم
                    </button>
                    <button
                        onClick={handleExportCSV}
                        disabled={!logs.length}
                        className="px-4 py-2 bg-primary text-primary-foreground text-sm font-bold rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                        <Icons.Download className="w-4 h-4" />
                        تصدير CSV
                    </button>
                </div>
            </div>

            {/* Count badge */}
            {!loading && (
                <p className="text-xs text-muted-foreground">
                    يُعرض <span className="font-bold text-foreground">{logs.length}</span> حدث
                </p>
            )}

            {/* Timeline Table */}
            <div className="bg-secondary/20 rounded-xl overflow-hidden border border-border/50">
                <div className="overflow-x-auto max-h-130">
                    <table className="w-full text-sm">
                        <thead className="bg-secondary/50 sticky top-0 backdrop-blur-sm z-10">
                            <tr>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground whitespace-nowrap">الوقت</th>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">المستخدم</th>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">الإجراء</th>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">المورد</th>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">تفاصيل</th>
                                <th className="px-4 py-3"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="py-12 text-center">
                                        <div className="flex justify-center">
                                            <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                                        </div>
                                    </td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="py-10 text-center text-muted-foreground text-sm">
                                        لا توجد أحداث مطابقة
                                    </td>
                                </tr>
                            ) : (
                                logs.map(log => (
                                    <tr
                                        key={log.id}
                                        className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors group cursor-pointer"
                                        onClick={() => setSelected(log)}
                                    >
                                        {/* Time */}
                                        <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground font-mono">
                                            {format(log.timestamp, 'dd/MM/yyyy HH:mm', { locale: dateFnsLocale })}
                                        </td>

                                        {/* User */}
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-medium text-foreground">{log.userName}</span>
                                                {log.userRole && (
                                                    <span className="text-[10px] text-muted-foreground bg-secondary/50 px-1.5 py-0.5 rounded-full">
                                                        {ROLE_LABELS[log.userRole]?.ar || log.userRole}
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        {/* Action badge */}
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${ACTION_COLOR[log.action] || 'bg-secondary/50 text-muted-foreground'}`}>
                                                {getActionIcon(log.action)}
                                                {ACTION_AR[log.action] || log.action}
                                            </span>
                                        </td>

                                        {/* Resource */}
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-muted-foreground">
                                            {RESOURCE_AR[log.resource] || log.resource}
                                        </td>

                                        {/* Meta summary */}
                                        <td className="px-4 py-3 text-xs text-muted-foreground font-mono max-w-xs truncate">
                                            {log.meta?.label || log.meta?.targetUsername || log.meta?.resourceId || '—'}
                                        </td>

                                        {/* Expand */}
                                        <td className="px-4 py-3 text-end">
                                            <Icons.Maximize2 className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Detail Modal ─────────────────────────────────────────── */}
            {selected && mounted && createPortal(
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
                    onClick={() => setSelected(null)}
                >
                    <div
                        className="bg-background w-full max-w-lg rounded-2xl shadow-2xl border border-border overflow-hidden animate-scale-in"
                        onClick={e => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-5 border-b border-border bg-secondary/20">
                            <div>
                                <h3 className="font-bold text-lg flex items-center gap-2">
                                    <Icons.History className="w-5 h-5 text-primary" />
                                    تفاصيل الحدث
                                </h3>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    {format(selected.timestamp, 'dd MMMM yyyy — HH:mm:ss', { locale: dateFnsLocale })}
                                </p>
                            </div>
                            <button
                                onClick={() => setSelected(null)}
                                className="p-1.5 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 rounded-xl transition-colors text-muted-foreground"
                            >
                                <Icons.X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-5 space-y-4">
                            {/* Badges row */}
                            <div className="flex flex-wrap gap-2">
                                <span className={`text-xs font-bold px-3 py-1 rounded-full ${ACTION_COLOR[selected.action] || 'bg-secondary/50 text-muted-foreground'}`}>
                                    {ACTION_AR[selected.action] || selected.action}
                                </span>
                                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-secondary/50 text-muted-foreground">
                                    {RESOURCE_AR[selected.resource] || selected.resource}
                                </span>
                            </div>

                            {/* User info */}
                            <div className="bg-secondary/30 p-4 rounded-xl border border-border/50 space-y-2">
                                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">المستخدم</p>
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-muted-foreground">الاسم</span>
                                    <span className="font-semibold text-foreground">{selected.userName}</span>
                                </div>
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-muted-foreground">الدور</span>
                                    <span className="font-semibold text-foreground">{ROLE_LABELS[selected.userRole]?.ar || selected.userRole || '—'}</span>
                                </div>
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-muted-foreground">ID</span>
                                    <span className="font-mono text-xs text-muted-foreground" dir="ltr">{selected.userId}</span>
                                </div>
                            </div>

                            {/* Meta JSON */}
                            {selected.meta && Object.keys(selected.meta).length > 0 && (
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">بيانات إضافية</p>
                                        <button
                                            onClick={() => navigator.clipboard.writeText(JSON.stringify(selected.meta, null, 2))}
                                            className="text-xs text-primary hover:underline flex items-center gap-1"
                                        >
                                            <Icons.Copy className="w-3 h-3" />
                                            نسخ
                                        </button>
                                    </div>
                                    <div className="bg-secondary/30 p-4 rounded-xl border border-border/50 overflow-x-auto">
                                        <pre className="text-xs font-mono text-foreground/80 leading-relaxed whitespace-pre-wrap">
                                            {JSON.stringify(selected.meta, null, 2)}
                                        </pre>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="p-4 bg-secondary/20 border-t border-border flex justify-end">
                            <button
                                onClick={() => setSelected(null)}
                                className="px-6 py-2 bg-background border border-border hover:bg-secondary/50 rounded-xl text-sm font-medium transition-colors"
                            >
                                إغلاق
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
