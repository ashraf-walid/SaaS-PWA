'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { addItem } from '@/app/core/services/item.service';
import { getLocations } from '@/app/core/services/location.service';
import { useRouter } from '@/i18n/navigation';
import { useTranslations, useLocale } from 'next-intl';

export default function ImportItemsPage() {
  const t = useTranslations('ImportItems');
  const locale = useLocale();
  const isRTL = locale === 'ar';

  const router = useRouter();
  const [file, setFile] = useState(null);
  const [previewData, setPreviewData] = useState([]);
  const [importing, setImporting] = useState(false);
  const [results, setResults] = useState(null);

  // Location Selection
  const [locations, setLocations] = useState([]);
  const [targetLocationId, setTargetLocationId] = useState('default');

  useEffect(() => {
    getLocations().then(locs => {
      setLocations(locs);
      if (locs.length > 0) setTargetLocationId(locs[0].id);
    });
  }, []);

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
      const sanitizedData = jsonData.map(row => {
        const newRow = {};
        Object.keys(row).forEach(key => {
          let cleanKey = key.trim();
          // Remove BOM character if present at start
          if (cleanKey.charCodeAt(0) === 0xFEFF) {
            cleanKey = cleanKey.slice(1);
          }
          newRow[cleanKey] = row[key];
        });
        return newRow;
      });

      setPreviewData(sanitizedData);
    };
    reader.readAsBinaryString(file);
  };

  const handleImport = async () => {
    if (!previewData.length) return;

    setImporting(true);
    let successCount = 0;
    let failedCount = 0;
    const errors = [];

    // Process sequentially to avoid DB locking issues if any, 
    // though IDB can handle parallel, sequential is safer for logic heavy ops
    for (const row of previewData) {
      // Map Excel columns to Service Schema
      // Expected columns: name, sku, unit, description, categoryId, quantity, minQuantity, costPrice, sellPrice, locationId
      const rawItem = {
        name: row.name,
        sku: row.sku ? String(row.sku) : '',
        unit: row.unit || 'pcs',
        description: row.description || '',
        categoryId: row.categoryId || '',
        quantity: row.quantity || 0,
        minQuantity: row.minQuantity || 0,
        costPrice: row.costPrice || 0,
        sellPrice: row.sellPrice || 0,
        locationId: targetLocationId // Use selected target location
      };

      const result = await addItem(rawItem);
      if (result.success) {
        successCount++;
      } else {
        failedCount++;
        errors.push({ name: rawItem.name || 'Unknown', error: result.errors ? result.errors.join(', ') : 'Unknown Error' });
      }
    }

    setResults({ success: successCount, failed: failedCount, errors });
    setImporting(false);
    setFile(null);
    setPreviewData([]);

    // Optional: clear file input
    const fileInput = document.getElementById('file-upload');
    if (fileInput) fileInput.value = '';
  };

  return (
    <DashboardLayout>
      <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/items" className="p-2 hover:bg-white/5 rounded-lg transition-colors">
              {isRTL ? <Icons.ArrowRight className="w-6 h-6 text-gray-400" /> : <Icons.ArrowLeft className="w-6 h-6 text-gray-400" />}
            </Link>
            <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
              <Icons.Upload className="text-primary w-6 h-6" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">{t('title')}</h1>
              <p className="text-sm text-gray-400">{t('subtitle')}</p>
            </div>
          </div>
        </div>

        {/* Upload Section */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-8">
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-white/20 rounded-xl p-10 hover:border-primary/50 transition-colors bg-black/20">
            <Icons.FileText className="w-16 h-16 text-gray-500 mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">{t('upload.choose_file')}</h3>
            <p className="text-gray-400 text-sm mb-6 text-center max-w-md">
              {t('upload.description')} <br />
              <span className="font-mono text-primary/80">{t('upload.columns')}</span>
            </p>

            <input
              type="file"
              id="file-upload"
              accept=".xlsx, .xls, .csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <label
              htmlFor="file-upload"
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
          <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden animate-fade-in">
            {/* Location Selector Bar */}
            <div className="p-4 bg-primary/5 border-b border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Icons.MapPin className="text-primary w-5 h-5" />
                <div>
                  <label className="block text-xs text-gray-400 mb-1">{t('location.label')}</label>
                  <select
                    value={targetLocationId}
                    onChange={(e) => setTargetLocationId(e.target.value)}
                    className="bg-black/30 text-white border border-white/10 rounded-lg px-4 py-2 min-w-[200px] outline-none focus:border-primary"
                  >
                    {locations.map(loc => (
                      <option key={loc.id} value={loc.id}>{loc.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="text-sm text-gray-400">
                {t('location.description')}
              </div>
            </div>

            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-black/40">
              <h3 className="font-bold text-white">{t('preview.title')} ({previewData.length} {t('preview.items_count')})</h3>
              <button
                onClick={handleImport}
                disabled={importing}
                className="px-6 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {importing ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    {t('preview.importing')}
                  </>
                ) : (
                  <>
                    <Icons.Check className="w-5 h-5" />
                    {t('preview.confirm_import')}
                  </>
                )}
              </button>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className={`w-full ${isRTL ? 'text-right' : 'text-left'}`}>
                <thead className="bg-white/5 text-gray-300 sticky top-0">
                  <tr>
                    <th className="px-4 py-3 text-sm">{t('preview.table.name')}</th>
                    <th className="px-4 py-3 text-sm">{t('preview.table.sku')}</th>
                    <th className="px-4 py-3 text-sm">{t('preview.table.unit')}</th>
                    <th className="px-4 py-3 text-sm">{t('preview.table.quantity')}</th>
                    <th className="px-4 py-3 text-sm">{t('preview.table.cost_price')}</th>
                    <th className="px-4 py-3 text-sm">{t('preview.table.sell_price')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {previewData.slice(0, 50).map((row, idx) => (
                    <tr key={idx} className="hover:bg-white/5">
                      <td className="px-4 py-2 text-white">{row.name}</td>
                      <td className="px-4 py-2 text-gray-400 font-mono text-sm">{row.sku}</td>
                      <td className="px-4 py-2 text-gray-400">{row.unit}</td>
                      <td className="px-4 py-2 text-primary font-bold">{row.quantity}</td>
                      <td className="px-4 py-2 text-gray-300">{row.costPrice}</td>
                      <td className="px-4 py-2 text-green-400 font-bold">{row.sellPrice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {previewData.length > 50 && (
                <div className="p-4 text-center text-gray-400 text-sm bg-black/20">
                  {t('preview.showing_first')} {previewData.length} ...
                </div>
              )}
            </div>
          </div>
        )}

        {/* Results Section */}
        {results && (
          <div className="space-y-6 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-5">
                <p className="text-gray-400 text-sm mb-1">{t('results.success_label')}</p>
                <p className="text-3xl font-bold text-green-400">{results.success} {t('results.success_items')}</p>
              </div>
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-5">
                <p className="text-gray-400 text-sm mb-1">{t('results.failed_label')}</p>
                <p className="text-3xl font-bold text-red-400">{results.failed} {t('results.failed_items')}</p>
              </div>
            </div>

            {results.errors.length > 0 && (
              <div className="bg-red-900/10 border border-red-500/20 rounded-xl overflow-hidden">
                <div className="p-4 bg-red-500/10 border-b border-red-500/20">
                  <h3 className="font-bold text-red-400">{t('results.errors_title')}</h3>
                </div>
                <div className="p-4 space-y-2 max-h-60 overflow-y-auto">
                  {results.errors.map((err, idx) => (
                    <div key={idx} className="flex gap-2 text-sm text-red-300 border-b border-red-500/10 pb-2 last:border-0 last:pb-0">
                      <span className="font-bold text-white">{err.name}:</span>
                      <span>{err.error}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={() => window.location.reload()}
                className="px-6 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors"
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
