'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Icons from '@/components/Icons';
import { useTranslations, useLocale } from 'next-intl';

export default function RestoreConfirmationModal({ onConfirm, onCancel, isOlder, isMismatch }) {
  const t = useTranslations('RestoreModal');
  const locale = useLocale();
  const [mounted, setMounted] = useState(false);
  const [acceptMismatch, setAcceptMismatch] = useState(false);
  const [acceptOlder, setAcceptOlder] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!mounted) return null;

  const canConfirm = (!isMismatch || acceptMismatch) && (!isOlder || acceptOlder);

  return createPortal(
    <div className="fixed inset-0 z-9999 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm animate-fade-in"
        onClick={onCancel}
      ></div>

      {/* Modal Content */}
      <div className="relative glass-panel w-full max-w-xl bg-zinc-900 border border-red-500/30 rounded-4xl p-8 shadow-2xl shadow-red-500/20 animate-scale-in" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center justify-center gap-4 mb-6">
            <div className="w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center animate-pulse">
              <Icons.AlertTriangle className="text-red-500 w-6 h-6" />
            </div>
            <h3 className="text-2xl font-black text-white tracking-tight">{t('title')}</h3>
          </div>

          
          <p className="text-gray-400 mb-8 leading-relaxed">
            {t('description')}
          </p>

          {isMismatch && (
            <div className="mb-4 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex flex-col gap-3 text-red-500 shadow-lg shadow-red-500/10 text-right">
              <div className="flex items-start gap-4">
                <Icons.ShieldAlert className="w-8 h-8 shrink-0 mt-1" />
                <p className="text-sm font-bold leading-relaxed">
                  {t('warning_mismatch')}
                </p>
              </div>
              <label className="flex items-center gap-3 cursor-pointer mt-2 p-3 bg-red-500/20 rounded-xl hover:bg-red-500/30 transition-colors border border-red-500/30">
                <input 
                  type="checkbox" 
                  className="w-5 h-5 accent-red-600 rounded text-red-600 shrink-0" 
                  checked={acceptMismatch} 
                  onChange={(e) => setAcceptMismatch(e.target.checked)} 
                />
                <span className="text-xs font-bold text-white select-none">{t('accept_mismatch')}</span>
              </label>
            </div>
          )}

          {isOlder && (
            <div className="mb-8 p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex flex-col gap-3 text-amber-500 text-right">
              <div className="flex items-start gap-4">
                <Icons.AlertTriangle className="w-8 h-8 shrink-0 mt-1" />
                <p className="text-sm font-bold leading-relaxed">
                  {t('warning_older')}
                </p>
              </div>
              <label className="flex items-center gap-3 cursor-pointer mt-2 p-3 bg-amber-500/20 rounded-xl hover:bg-amber-500/30 transition-colors border border-amber-500/30">
                <input 
                  type="checkbox" 
                  className="w-5 h-5 accent-amber-500 rounded text-amber-500 shrink-0" 
                  checked={acceptOlder} 
                  onChange={(e) => setAcceptOlder(e.target.checked)} 
                />
                <span className="text-xs font-bold text-white select-none">{t('accept_older')}</span>
              </label>
            </div>
          )}

          <div className="flex flex-col gap-3 w-full">
            <button
              onClick={onConfirm}
              disabled={!canConfirm}
              className={`w-full text-white font-black py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95 ${canConfirm ? 'bg-red-600 hover:bg-red-500 shadow-red-600/30' : 'bg-red-600/50 cursor-not-allowed opacity-50'}`}
            >
              <Icons.Check className="w-6 h-6" />
              {t('confirm')}
            </button>
            <button
              onClick={onCancel}
              className="w-full bg-white/5 hover:bg-white/10 text-gray-300 font-bold py-4 rounded-2xl transition-all border border-white/5 active:scale-95"
            >
              {t('cancel')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
