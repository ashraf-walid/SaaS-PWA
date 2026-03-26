'use client';

import { useState, useEffect } from 'react';
import { getSetting, saveSetting } from '@/app/core/services/settings.service';
import Icons from '@/components/Icons';
import { useTranslations } from 'next-intl';

export default function PricingSettings() {
  const t = useTranslations('Settings.pricing');
  
  const [margin, setMargin] = useState(15);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      const val = await getSetting('defaultProfitMargin', 15);
      setMargin(val);
      setLoading(false);
    };
    loadSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSuccess(false);
    
    try {
      await saveSetting('defaultProfitMargin', parseFloat(margin) || 0);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (error) {
      console.error("Save failed:", error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 bg-muted rounded-lg w-1/3" />
      <div className="h-20 bg-muted rounded-xl w-full" />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 mb-2">
        <div className="w-12 h-12 bg-green-500/10 rounded-2xl flex items-center justify-center text-green-500">
          <Icons.CreditCard className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-foreground">{t('title')}</h2>
          <p className="text-muted-foreground">{t('description')}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
        <div className="space-y-3">
          <label className="text-sm font-bold text-muted-foreground uppercase tracking-wider px-1">
            {t('default_margin_label')}
          </label>
          <div className="relative group">
            <input
              type="number"
              value={margin}
              onChange={(e) => setMargin(e.target.value)}
              className="w-full bg-background/50 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl px-6 py-4 text-xl font-mono text-foreground focus:ring-4 focus:ring-primary/20 outline-none transition-all"
              placeholder="15"
              step="0.5"
            />
            <span className="absolute right-6 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted-foreground/30">%</span>
          </div>
          <p className="text-xs text-muted-foreground/70 italic px-2">
            {t('default_margin_hint')}
          </p>
        </div>

        <div className="flex items-end pb-10">
          <button
            onClick={handleSave}
            disabled={saving}
            className={`
              w-full md:w-auto px-8 py-4 rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3 transition-all active:scale-95 shadow-2xl
              ${success 
                ? 'bg-green-500 text-white shadow-green-500/40' 
                : 'bg-primary hover:bg-primary/90 text-white shadow-primary/40 disabled:opacity-50'
              }
            `}
          >
            {saving ? (
              <Icons.RefreshCw className="w-5 h-5 animate-spin" />
            ) : success ? (
              <Icons.Check className="w-5 h-5" />
            ) : (
              <Icons.Save className="w-5 h-5" />
            )}
            {success ? t('save_success') : t('save_btn')}
          </button>
        </div>
      </div>
    </div>
  );
}
