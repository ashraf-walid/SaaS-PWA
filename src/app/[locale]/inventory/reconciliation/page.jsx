'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getItemsWithMovements, applyReconciliation, getReconciliationHistory } from '@/app/core/services/reconciliation.service';
import { getLocations } from '@/app/core/services/location.service';
import { RECONCILIATION_REASONS } from '@/app/core/constants/reconciliationReasons';
import { useTranslations, useLocale } from 'next-intl';

export default function ReconciliationPage() {
  const t = useTranslations('Reconciliation');
  const ct = useTranslations('Common');
  const locale = useLocale();
  const isRTL = locale === 'ar';

  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [reconciliationHistory, setReconciliationHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('items'); // 'items' or 'history'

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('all');

  // Reconciliation Modal
  const [showModal, setShowModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedStock, setSelectedStock] = useState(null);
  const [modalData, setModalData] = useState({
    physicalQuantity: 0,
    reason: '',
    notes: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [itemsData, locationsData, historyData] = await Promise.all([
        getItemsWithMovements(),
        getLocations(),
        getReconciliationHistory()
      ]);
      setItems(itemsData);
      setLocations(locationsData);
      setReconciliationHistory(historyData);
    } catch (error) {
      console.error("Load Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const openReconciliationModal = (item, stock) => {
    setSelectedItem(item);
    setSelectedStock(stock);
    setModalData({
      physicalQuantity: stock.quantity || 0,
      reason: '',
      notes: ''
    });
    setErrors([]);
    setShowModal(true);
  };

  const handleSubmitReconciliation = async () => {
    setErrors([]);

    if (!modalData.reason) {
      setErrors(['يرجى اختيار سبب التسوية']);
      return;
    }

    const difference = modalData.physicalQuantity - selectedStock.quantity;
    if (difference === 0) {
      setErrors(['لا يوجد فرق في الكمية']);
      return;
    }

    setSubmitting(true);
    try {
      const result = await applyReconciliation({
        itemId: selectedItem.id,
        locationId: selectedStock.locationId,
        systemQuantity: selectedStock.quantity,
        physicalQuantity: parseFloat(modalData.physicalQuantity),
        reason: modalData.reason,
        notes: modalData.notes
      });

      if (result.success) {
        setShowModal(false);
        await loadData();
      } else {
        setErrors(result.errors || ['حدث خطأ']);
      }
    } catch (error) {
      setErrors(['حدث خطأ غير متوقع']);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.sku && item.sku.toLowerCase().includes(searchQuery.toLowerCase()));

    if (selectedLocation === 'all') return matchesSearch;

    return matchesSearch && item.stocks.some(s => s.locationId === selectedLocation);
  });

  const filteredHistory = reconciliationHistory.filter(rec => {
    const matchesSearch = rec.itemName.toLowerCase().includes(searchQuery.toLowerCase());
    if (selectedLocation === 'all') return matchesSearch;
    return matchesSearch && rec.locationId === selectedLocation;
  });

  const getLocationName = (locationId) => {
    const loc = locations.find(l => l.id === locationId);
    return loc ? loc.name : locationId;
  };

  const getReasonLabel = (reasonValue) => {
    const reason = RECONCILIATION_REASONS.find(r => r.value === reasonValue);
    return reason ? (locale === 'ar' ? reason.labelAr : reason.labelEn) : reasonValue;
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px] flex-col gap-4">
          <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
          <p className="text-muted-foreground">{ct('loading')}</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 bg-primary/20 rounded-2xl flex items-center justify-center">
                <Icons.ClipboardList className="text-primary w-7 h-7" />
              </div>
              <h1 className="text-4xl font-black text-foreground tracking-tight">
                {t('title')}
              </h1>
            </div>
            <p className="text-muted-foreground">{t('subtitle')}</p>
          </div>

          <button
            onClick={loadData}
            className="p-3 bg-secondary/80 dark:bg-white/5 hover:bg-secondary dark:hover:bg-white/10 text-muted-foreground hover:text-foreground rounded-xl transition-all border border-border/60 dark:border-transparent"
          >
            <Icons.RefreshCw className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 bg-secondary/30 dark:bg-white/5 p-2 rounded-2xl border border-border/50 dark:border-white/10">
          <button
            onClick={() => setActiveTab('items')}
            className={`flex-1 px-6 py-3 rounded-xl font-bold transition-all ${activeTab === 'items'
              ? 'bg-primary text-white shadow-lg'
              : 'text-muted-foreground hover:bg-secondary/50 dark:hover:bg-white/5'
              }`}
          >
            <Icons.Package className="w-5 h-5 inline-block mr-2" />
            {t('tabs.items')} ({items.length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 px-6 py-3 rounded-xl font-bold transition-all ${activeTab === 'history'
              ? 'bg-primary text-white shadow-lg'
              : 'text-muted-foreground hover:bg-secondary/50 dark:hover:bg-white/5'
              }`}
          >
            <Icons.Clock className="w-5 h-5 inline-block mr-2" />
            {t('tabs.history')} ({reconciliationHistory.length})
          </button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 p-4 rounded-2xl">
          <div className="relative">
            <Icons.Search className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5`} />
            <input
              type="text"
              placeholder={t('search_placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all ${isRTL ? 'pr-10' : 'pl-10'}`}
            />
          </div>
          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all"
          >
            <option value="all">{t('all_locations')}</option>
            {locations.map(loc => (
              <option key={loc.id} value={loc.id}>{loc.name}</option>
            ))}
          </select>
        </div>

        {/* Content */}
        {activeTab === 'items' ? (
          <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className={`w-full ${isRTL ? 'text-right' : 'text-left'}`}>
                <thead className="bg-secondary/50 dark:bg-white/5 border-b border-border/50 dark:border-white/10">
                  <tr>
                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table.item')}</th>
                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table.location')}</th>
                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table.quantity')}</th>
                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table.movements')}</th>
                    <th className="px-6 py-4 text-muted-foreground font-bold">{t('table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 dark:divide-white/5">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-muted-foreground">
                        {t('no_items')}
                      </td>
                    </tr>
                  ) : (
                    filteredItems.flatMap(item =>
                      item.stocks
                        .filter(stock => selectedLocation === 'all' || stock.locationId === selectedLocation)
                        .map(stock => (
                          <tr key={`${item.id}-${stock.locationId}`} className="hover:bg-secondary/40 dark:hover:bg-white/5 transition-colors">
                            <td className="px-6 py-4">
                              <div>
                                <div className="font-bold text-foreground">{item.name}</div>
                                <div className="text-xs text-muted-foreground font-mono">{item.sku || '---'}</div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-muted-foreground">
                              {getLocationName(stock.locationId)}
                            </td>
                            <td className="px-6 py-4">
                              <span className="text-lg font-bold text-foreground font-mono">
                                {stock.quantity || 0}
                              </span>
                              <span className="text-xs text-muted-foreground ml-1">{item.unit}</span>
                            </td>
                            <td className="px-6 py-4">
                              <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-bold">
                                {item.movementsCount} {t('table.movement')}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <button
                                onClick={() => openReconciliationModal(item, stock)}
                                className="px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold text-sm transition-all active:scale-95 flex items-center gap-2"
                              >
                                <Icons.Edit className="w-4 h-4" />
                                {t('actions.reconcile')}
                              </button>
                            </td>
                          </tr>
                        ))
                    )
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredHistory.length === 0 ? (
              <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl p-12 text-center">
                <Icons.Clock className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground">{t('no_history')}</p>
              </div>
            ) : (
              filteredHistory.map(rec => (
                <div
                  key={rec.id}
                  className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl p-6"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-foreground mb-1">{rec.itemName}</h3>
                      <p className="text-sm text-muted-foreground">
                        {getLocationName(rec.locationId)} • {new Date(rec.createdAt).toLocaleString(locale)}
                      </p>
                    </div>
                    <span className={`px-4 py-2 rounded-xl font-bold text-sm ${rec.difference < 0
                      ? 'bg-red-500/10 text-red-500'
                      : 'bg-green-500/10 text-green-500'
                      }`}>
                      {rec.difference > 0 ? '+' : ''}{rec.difference}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{t('history.system_qty')}</p>
                      <p className="text-lg font-bold font-mono">{rec.systemQuantity}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{t('history.physical_qty')}</p>
                      <p className="text-lg font-bold font-mono">{rec.physicalQuantity}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{t('history.reason')}</p>
                      <p className="text-sm font-bold">{getReasonLabel(rec.reason)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{t('history.value')}</p>
                      <p className="text-lg font-bold font-mono">{rec.totalValue.toLocaleString()} EGP</p>
                    </div>
                  </div>

                  {rec.notes && (
                    <div className="bg-background/50 dark:bg-black/20 rounded-xl p-3 border border-border/30 dark:border-white/5">
                      <p className="text-xs text-muted-foreground mb-1">{t('history.notes')}</p>
                      <p className="text-sm text-foreground">{rec.notes}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Reconciliation Modal */}
        {showModal && (
          <div className="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="bg-background dark:bg-gray-900 w-full max-w-2xl rounded-3xl shadow-2xl border border-border/50 dark:border-white/10 overflow-hidden animate-slide-up">
              {/* Header */}
              <div className="p-6 border-b border-border/50 dark:border-white/5 flex items-center justify-between bg-secondary/30 dark:bg-white/2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center text-primary">
                    <Icons.Edit className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-foreground">{t('modal.title')}</h3>
                    <p className="text-xs text-muted-foreground">{selectedItem?.name}</p>
                  </div>
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 hover:bg-muted dark:hover:bg-white/10 rounded-full transition-colors">
                  <Icons.X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-8 space-y-6">
                {errors.length > 0 && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                    <ul className="list-disc list-inside space-y-1">
                      {errors.map((error, idx) => (
                        <li key={idx} className="text-sm text-red-500 font-bold">{error}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-secondary/20 dark:bg-white/5 rounded-xl p-4 border border-border/30 dark:border-white/5">
                    <p className="text-xs text-muted-foreground mb-1">{t('modal.system_quantity')}</p>
                    <p className="text-2xl font-black font-mono text-foreground">{selectedStock?.quantity || 0}</p>
                  </div>
                  <div className="bg-primary/5 rounded-xl p-4 border border-primary/20">
                    <p className="text-xs text-primary mb-2 font-bold">{t('modal.physical_quantity')}</p>
                    <input
                      type="number"
                      step="any"
                      value={modalData.physicalQuantity}
                      onChange={(e) => setModalData(prev => ({ ...prev, physicalQuantity: e.target.value }))}
                      className="w-full bg-transparent text-2xl font-black font-mono text-foreground outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-black uppercase text-muted-foreground mb-2 block">{t('modal.reason')}</label>
                  <select
                    value={modalData.reason}
                    onChange={(e) => setModalData(prev => ({ ...prev, reason: e.target.value }))}
                    className="w-full bg-secondary/20 dark:bg-black/40 border border-border/50 dark:border-white/5 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all"
                    required
                  >
                    <option value="">{t('modal.select_reason')}</option>
                    {RECONCILIATION_REASONS.map(reason => (
                      <option key={reason.value} value={reason.value}>
                        {locale === 'ar' ? reason.labelAr : reason.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-black uppercase text-muted-foreground mb-2 block">{t('modal.notes')}</label>
                  <textarea
                    value={modalData.notes}
                    onChange={(e) => setModalData(prev => ({ ...prev, notes: e.target.value }))}
                    className="w-full bg-secondary/20 dark:bg-black/40 border border-border/50 dark:border-white/5 rounded-xl px-4 py-3 text-foreground outline-none focus:border-primary transition-all min-h-24 resize-none"
                    placeholder={t('modal.notes_placeholder')}
                  />
                </div>

                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
                  <p className="text-xs text-amber-600 dark:text-amber-500 font-bold mb-2">{t('modal.difference')}</p>
                  <p className="text-2xl font-black font-mono">
                    {(parseFloat(modalData.physicalQuantity) - (selectedStock?.quantity || 0)) > 0 ? '+' : ''}
                    {(parseFloat(modalData.physicalQuantity) - (selectedStock?.quantity || 0)).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="p-6 border-t border-border/50 dark:border-white/5 flex gap-4 bg-secondary/10">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-6 py-3 rounded-xl hover:bg-muted dark:hover:bg-white/5 text-muted-foreground font-bold transition-all"
                >
                  {ct('cancel')}
                </button>
                <button
                  onClick={handleSubmitReconciliation}
                  disabled={submitting}
                  className="flex-[2] bg-primary hover:bg-primary/90 text-white py-3 rounded-xl font-black shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:grayscale"
                >
                  {submitting ? <Icons.RefreshCw className="w-5 h-5 animate-spin" /> : <Icons.Check className="w-5 h-5" />}
                  {t('modal.apply')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
