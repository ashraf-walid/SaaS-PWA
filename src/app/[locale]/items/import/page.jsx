'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { Link, useRouter } from '@/i18n/navigation';
import * as XLSX from 'xlsx';
import { addItem, importItem } from '@/app/core/services/item.service';
import { getLocations } from '@/app/core/services/location.service';
import { getOrCreateCategoryByName } from '@/app/core/services/category.service';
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
    const processedNames = new Set();

    for (const row of previewData) {
      const rawName = row.name ? String(row.name).trim() : '';

      // Check for duplicates within the file immediately
      if (rawName && processedNames.has(rawName.toLowerCase())) {
        failedCount++;
        errors.push({ name: rawName, error: isRTL ? 'اسم مكرر داخل الملف' : 'Duplicate name in file' });
        continue;
      }
      if (rawName) processedNames.add(rawName.toLowerCase());

      // Resolve Category ID from Name if provided
      const categoryName = row.category || row.categoryId; // Support 'category' column or 'categoryId' column as name
      let finalCategoryId = '';

      if (categoryName) {
        try {
          const category = await getOrCreateCategoryByName(String(categoryName));
          if (category) {
            finalCategoryId = category.id;
          }
        } catch (e) {
          console.error("Failed to resolve category:", categoryName, e);
        }
      }

      // Map Excel columns to Service Schema
      // Expected columns: name, sku, unit, description, categoryId, quantity, minQuantity, costPrice, sellPrice, locationId
      const rawItem = {
        name: row.name,
        sku: row.sku ? String(row.sku) : '',
        unit: row.unit || 'pcs',
        description: row.description || '',
        categoryId: finalCategoryId,
        quantity: row.quantity || 0,
        minQuantity: row.minQuantity || 0,
        costPrice: row.costPrice || 0,
        sellPrice: row.sellPrice || 0,
        locationId: targetLocationId // Use selected target location
      };

      // Use specialized importItem function which handles:
      // 1. Finding existing item by SKU/Name
      // 2. Creating New Item if not found
      // 3. Updating Stock for the specific Location if item exists
      const result = await importItem(rawItem);

      if (result.success) {
        successCount++;
        // If it was an update to an existing item, we can log it differently if needed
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
            <Link href="/items" className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors">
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
        </div>

        {/* Upload Section */}
        <div className="bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl p-8">
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-border/50 dark:border-white/20 rounded-2xl p-10 hover:border-primary/50 transition-colors bg-secondary/50 dark:bg-black/20">
            <Icons.FileText className="w-16 h-16 text-muted-foreground/30 mb-4" />
            <h3 className="text-xl font-bold text-foreground mb-2">{t('upload.choose_file')}</h3>
            <p className="text-muted-foreground text-sm mb-6 text-center max-w-md leading-relaxed">
              {t('upload.description')} <br />
              <span className="font-mono text-primary font-bold">{t('upload.columns')}</span>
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
          <div className="bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl overflow-hidden animate-fade-in">
            {/* Location Selector Bar */}
            <div className="p-4 bg-primary/5 border-b border-border dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Icons.MapPin className="text-primary w-5 h-5" />
                <div>
                  <label className="block text-xs text-muted-foreground mb-1 font-bold uppercase tracking-wider">{t('location.label')}</label>
                  <select
                    value={targetLocationId}
                    onChange={(e) => setTargetLocationId(e.target.value)}
                    className="bg-background dark:bg-black/30 text-foreground border border-border dark:border-white/10 rounded-xl px-4 py-2 min-w-[200px] outline-none focus:border-primary font-bold shadow-sm"
                  >
                    {locations.map(loc => (
                      <option key={loc.id} value={loc.id} className="bg-background text-foreground">{loc.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="text-sm text-muted-foreground italic">
                {t('location.description')}
              </div>
            </div>

            <div className="p-6 border-b border-border dark:border-white/10 flex items-center justify-between bg-secondary/50 dark:bg-black/40">
              <h3 className="font-bold text-foreground text-lg">{t('preview.title')} ({previewData.length} {t('preview.items_count')})</h3>
              <button
                onClick={handleImport}
                disabled={importing}
                className="px-8 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-black transition-all active:scale-95 shadow-lg shadow-green-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {importing ? (
                  <>
                    <Icons.RefreshCw className="w-5 h-5 animate-spin" />
                    {t('preview.importing')}
                  </>
                ) : (
                  <>
                    <Icons.CheckCircle className="w-5 h-5" />
                    {t('preview.confirm_import')}
                  </>
                )}
              </button>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className={`w-full ${isRTL ? 'text-right' : 'text-left'}`}>
                <thead className="bg-secondary/70 dark:bg-white/5 text-muted-foreground sticky top-0 border-b border-border dark:border-white/10">
                  <tr>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.name')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.sku')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.unit')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.quantity')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.cost_price')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest">{t('preview.table.sell_price')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                  {previewData.slice(0, 50).map((row, idx) => (
                    <tr key={idx} className="hover:bg-primary/5 dark:hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4 text-foreground font-bold">{row.name}</td>
                      <td className="px-6 py-4 text-muted-foreground font-mono text-sm">{row.sku}</td>
                      <td className="px-6 py-4 text-muted-foreground text-sm font-medium">{row.unit}</td>
                      <td className="px-6 py-4 text-primary font-black text-lg">{row.quantity}</td>
                      <td className="px-6 py-4 text-foreground font-mono">{parseFloat(row.costPrice).toLocaleString()}</td>
                      <td className="px-6 py-4 text-green-600 dark:text-green-400 font-black font-mono text-lg">{parseFloat(row.sellPrice).toLocaleString()}</td>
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-green-500/10 border border-green-500/20 rounded-2xl p-6 shadow-sm">
                <p className="text-muted-foreground text-sm mb-1 font-bold uppercase tracking-wider">{t('results.success_label')}</p>
                <div className="flex items-end gap-2">
                  <p className="text-4xl font-black text-green-600 dark:text-green-400">{results.success}</p>
                  <p className="text-sm text-green-600 dark:text-green-400/70 mb-1 font-bold">{t('results.success_items')}</p>
                </div>
              </div>
              <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6 shadow-sm">
                <p className="text-muted-foreground text-sm mb-1 font-bold uppercase tracking-wider">{t('results.failed_label')}</p>
                <div className="flex items-end gap-2">
                  <p className="text-4xl font-black text-red-600 dark:text-red-400">{results.failed}</p>
                  <p className="text-sm text-red-600 dark:text-red-400/70 mb-1 font-bold">{t('results.failed_items')}</p>
                </div>
              </div>
            </div>

            {results.errors.length > 0 && (
              <div className="bg-red-500/5 border border-red-500/20 rounded-2xl overflow-hidden shadow-sm">
                <div className="p-4 bg-red-500/10 border-b border-red-500/20 flex items-center gap-2">
                  <Icons.AlertTriangle className="text-red-500 w-5 h-5" />
                  <h3 className="font-black text-red-600 dark:text-red-400 uppercase tracking-wider text-sm">{t('results.errors_title')}</h3>
                </div>
                <div className="p-4 space-y-2 max-h-60 overflow-y-auto bg-white/40 dark:bg-black/20">
                  {results.errors.map((err, idx) => (
                    <div key={idx} className="flex gap-4 text-sm text-red-600 dark:text-red-300 border-b border-red-500/10 pb-3 last:border-0 last:pb-0 items-start">
                      <span className="font-black text-foreground shrink-0 bg-red-500/10 px-2 py-0.5 rounded text-[10px]">{err.name}:</span>
                      <span className="font-medium">{err.error}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={() => window.location.reload()}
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
