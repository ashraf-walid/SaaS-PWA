'use client';

import { useState } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { Link } from '@/i18n/navigation';
import * as XLSX from 'xlsx';
import { importCustomer } from '@/app/core/services/customer.service';
import { useTranslations, useLocale } from 'next-intl';

export default function ImportCustomersPage() {
    const t = useTranslations('ImportCustomers');
    const locale = useLocale();
    const isRTL = locale === 'ar';

    const [file, setFile] = useState(null);
    const [previewData, setPreviewData] = useState([]);
    const [importing, setImporting] = useState(false);
    const [results, setResults] = useState(null);

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            setFile(selectedFile);
            setResults(null);
            parseFile(selectedFile);
        }
    };

    const parseFile = (file) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const data = e.target.result;
            const workbook = XLSX.read(data, { type: 'binary' });
            const sheetName = workbook.SheetNames[0];
            const sheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(sheet);

            // Sanitize keys (remove BOM and extra spaces)
            const sanitized = jsonData.map(row => {
                const newRow = {};
                Object.keys(row).forEach(key => {
                    let cleanKey = key.trim();
                    if (cleanKey.charCodeAt(0) === 0xFEFF) cleanKey = cleanKey.slice(1);
                    newRow[cleanKey] = row[key];
                });
                return newRow;
            });

            setPreviewData(sanitized);
        };
        reader.readAsBinaryString(file);
    };

    const handleImport = async () => {
        if (!previewData.length) return;

        setImporting(true);
        let successCount = 0;
        let updatedCount = 0;
        let failedCount = 0;
        const errors = [];

        const processedPhones = new Set();
        const processedNames = new Set();

        for (const row of previewData) {
            const rawName = row.name ? String(row.name).trim() : '';
            const rawPhone = row.phone ? String(row.phone).trim() : '';

            // Check for duplicates within the file
            const phoneKey = rawPhone.toLowerCase();
            const nameKey = rawName.toLowerCase();

            if (rawPhone && processedPhones.has(phoneKey)) {
                failedCount++;
                errors.push({ name: rawName || rawPhone, error: isRTL ? 'رقم هاتف مكرر داخل الملف' : 'Duplicate phone in file' });
                continue;
            }
            if (!rawPhone && rawName && processedNames.has(nameKey)) {
                failedCount++;
                errors.push({ name: rawName, error: isRTL ? 'اسم مكرر داخل الملف' : 'Duplicate name in file' });
                continue;
            }

            if (rawPhone) processedPhones.add(phoneKey);
            if (rawName) processedNames.add(nameKey);

            const result = await importCustomer({
                name: rawName,
                phone: rawPhone,
                email: row.email ? String(row.email).trim() : '',
                address: row.address ? String(row.address).trim() : '',
                openingBalance: parseFloat(row.openingBalance) || 0,
                balanceType: row.balanceType === 'CREDIT' ? 'CREDIT' : 'DEBIT'
            });

            if (result.success) {
                result.isUpdate ? updatedCount++ : successCount++;
            } else {
                failedCount++;
                errors.push({ name: rawName || '—', error: result.errors ? result.errors.join(', ') : 'Unknown Error' });
            }
        }

        setResults({ success: successCount, updated: updatedCount, failed: failedCount, errors });
        setImporting(false);
        setFile(null);
        setPreviewData([]);

        const fileInput = document.getElementById('customer-file-upload');
        if (fileInput) fileInput.value = '';
    };

    return (
        <DashboardLayout>
            <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Link href="/customers" className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors">
                        {isRTL ? <Icons.ArrowRight className="w-6 h-6 text-muted-foreground" /> : <Icons.ArrowLeft className="w-6 h-6 text-muted-foreground" />}
                    </Link>
                    <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                        <Icons.Upload className="text-primary w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
                        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
                    </div>
                </div>

                {/* Columns Guide */}
                <div className="bg-blue-500/5 border border-blue-500/20 rounded-2xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                        <Icons.Info className="w-5 h-5 text-blue-500" />
                        <h3 className="font-bold text-foreground">{t('guide.title')}</h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="text-sm w-full">
                            <thead>
                                <tr className="text-muted-foreground text-xs uppercase">
                                    <th className={`pb-2 ${isRTL ? 'text-right' : 'text-left'} font-bold`}>{t('guide.column')}</th>
                                    <th className={`pb-2 ${isRTL ? 'text-right' : 'text-left'} font-bold`}>{t('guide.required')}</th>
                                    <th className={`pb-2 ${isRTL ? 'text-right' : 'text-left'} font-bold`}>{t('guide.notes')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/30">
                                {[
                                    { col: 'name', req: true, note: t('guide.note_name') },
                                    { col: 'phone', req: false, note: t('guide.note_phone') },
                                    { col: 'email', req: false, note: t('guide.note_email') },
                                    { col: 'address', req: false, note: t('guide.note_address') },
                                    { col: 'openingBalance', req: false, note: t('guide.note_opening_balance') },
                                    { col: 'balanceType', req: false, note: t('guide.note_balance_type') },
                                ].map(({ col, req, note }) => (
                                    <tr key={col}>
                                        <td className="py-2 font-mono text-primary font-bold">{col}</td>
                                        <td className="py-2">
                                            {req
                                                ? <span className="px-2 py-0.5 bg-red-500/10 text-red-500 rounded text-xs font-bold">{t('guide.yes')}</span>
                                                : <span className="px-2 py-0.5 bg-muted/30 text-muted-foreground rounded text-xs">{t('guide.no')}</span>
                                            }
                                        </td>
                                        <td className="py-2 text-muted-foreground">{note}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Upload Section */}
                <div className="bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl p-8">
                    <div className="flex flex-col items-center justify-center border-2 border-dashed border-border/50 dark:border-white/20 rounded-2xl p-10 hover:border-primary/50 transition-colors bg-secondary/50 dark:bg-black/20">
                        <Icons.Users className="w-16 h-16 text-muted-foreground/30 mb-4" />
                        <h3 className="text-xl font-bold text-foreground mb-2">{t('upload.choose_file')}</h3>
                        <p className="text-muted-foreground text-sm mb-6 text-center max-w-md">
                            {t('upload.description')}
                        </p>
                        <input
                            type="file"
                            id="customer-file-upload"
                            accept=".xlsx, .xls, .csv"
                            onChange={handleFileChange}
                            className="hidden"
                        />
                        <label
                            htmlFor="customer-file-upload"
                            className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold cursor-pointer transition-all shadow-lg shadow-primary/25 flex items-center gap-2"
                        >
                            <Icons.Upload className="w-5 h-5" />
                            {t('upload.button')}
                        </label>
                        {file && <p className="mt-4 text-green-400 font-medium">{file.name}</p>}
                    </div>
                </div>

                {/* Preview Section */}
                {previewData.length > 0 && !results && (
                    <div className="bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl overflow-hidden animate-fade-in">
                        <div className="p-6 border-b border-border dark:border-white/10 flex items-center justify-between bg-secondary/50 dark:bg-black/40">
                            <h3 className="font-bold text-foreground text-lg">
                                {t('preview.title')} ({previewData.length} {t('preview.items_count')})
                            </h3>
                            <button
                                onClick={handleImport}
                                disabled={importing}
                                className="px-8 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-black transition-all active:scale-95 shadow-lg shadow-green-500/20 disabled:opacity-50 flex items-center gap-2"
                            >
                                {importing ? (
                                    <><Icons.RefreshCw className="w-5 h-5 animate-spin" />{t('preview.importing')}</>
                                ) : (
                                    <><Icons.CheckCircle className="w-5 h-5" />{t('preview.confirm_import')}</>
                                )}
                            </button>
                        </div>
                        <div className="overflow-x-auto max-h-96">
                            <table className={`w-full ${isRTL ? 'text-right' : 'text-left'}`}>
                                <thead className="bg-secondary/70 dark:bg-white/5 text-muted-foreground sticky top-0 border-b border-border dark:border-white/10">
                                    <tr>
                                        <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.name')}</th>
                                        <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.phone')}</th>
                                        <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.email')}</th>
                                        <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.address')}</th>
                                        <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.opening_balance')}</th>
                                        <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.balance_type')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                                    {previewData.slice(0, 50).map((row, idx) => (
                                        <tr key={idx} className="hover:bg-primary/5 dark:hover:bg-white/5 transition-colors">
                                            <td className="px-6 py-4 font-bold text-foreground">{row.name || '—'}</td>
                                            <td className="px-6 py-4 text-muted-foreground font-mono text-sm">{row.phone || '—'}</td>
                                            <td className="px-6 py-4 text-muted-foreground text-sm">{row.email || '—'}</td>
                                            <td className="px-6 py-4 text-muted-foreground text-sm">{row.address || '—'}</td>
                                            <td className="px-6 py-4 font-mono font-bold text-foreground">{parseFloat(row.openingBalance || 0).toLocaleString()}</td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded text-xs font-bold ${row.balanceType === 'CREDIT' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                                                    {row.balanceType === 'CREDIT' ? t('preview.credit') : t('preview.debit')}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {previewData.length > 50 && (
                                <div className="p-6 text-center text-muted-foreground text-sm bg-secondary/30 dark:bg-black/20 italic">
                                    {t('preview.showing_first')} {previewData.length} ...
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Results Section */}
                {results && (
                    <div className="space-y-6 animate-fade-in">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-green-500/10 border border-green-500/20 rounded-2xl p-6">
                                <p className="text-muted-foreground text-sm mb-1 font-bold uppercase tracking-wider">{t('results.new_label')}</p>
                                <p className="text-4xl font-black text-green-600 dark:text-green-400">{results.success}</p>
                            </div>
                            <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-6">
                                <p className="text-muted-foreground text-sm mb-1 font-bold uppercase tracking-wider">{t('results.updated_label')}</p>
                                <p className="text-4xl font-black text-blue-500">{results.updated}</p>
                            </div>
                            <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6">
                                <p className="text-muted-foreground text-sm mb-1 font-bold uppercase tracking-wider">{t('results.failed_label')}</p>
                                <p className="text-4xl font-black text-red-600 dark:text-red-400">{results.failed}</p>
                            </div>
                        </div>

                        {results.errors.length > 0 && (
                            <div className="bg-red-500/5 border border-red-500/20 rounded-2xl overflow-hidden">
                                <div className="p-4 bg-red-500/10 border-b border-red-500/20 flex items-center gap-2">
                                    <Icons.AlertTriangle className="text-red-500 w-5 h-5" />
                                    <h3 className="font-black text-red-600 dark:text-red-400 uppercase tracking-wider text-sm">{t('results.errors_title')}</h3>
                                </div>
                                <div className="p-4 space-y-2 max-h-60 overflow-y-auto">
                                    {results.errors.map((err, idx) => (
                                        <div key={idx} className="flex gap-4 text-sm text-red-600 dark:text-red-300 border-b border-red-500/10 pb-3 last:border-0 items-start">
                                            <span className="font-black text-foreground shrink-0 bg-red-500/10 px-2 py-0.5 rounded text-[10px]">{err.name}:</span>
                                            <span className="font-medium">{err.error}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex gap-4 justify-end">
                            <Link href="/customers">
                                <button className="px-8 py-3 bg-primary hover:bg-primary/90 text-white font-black rounded-xl transition-all active:scale-95 shadow-md flex items-center gap-2">
                                    <Icons.Users className="w-5 h-5" />
                                    {t('results.go_to_customers')}
                                </button>
                            </Link>
                            <button
                                onClick={() => { setResults(null); setFile(null); setPreviewData([]); }}
                                className="px-8 py-3 bg-secondary hover:bg-secondary/80 text-foreground font-black rounded-xl transition-all active:scale-95 shadow-md border border-border"
                            >
                                {t('results.import_another')}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}
