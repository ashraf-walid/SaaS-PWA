'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { useTranslations, useLocale } from 'next-intl';

export default function WaitingApprovalPage() {
  const t = useTranslations('WaitingApproval');
  const locale = useLocale();
  const router = useRouter();

  const [status, setStatus] = useState('pending');
  const [showContact, setShowContact] = useState(false);
  const [restorePassword, setRestorePassword] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!restorePassword) return;
    navigator.clipboard.writeText(restorePassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    const checkStatus = async () => {
      try {
        // Check session flag first
        const sessionFlag = localStorage.getItem('app_session');
        if (!sessionFlag) {
          router.replace('/');
          return;
        }

        // Load data from IndexedDB (source of truth)
        const { getConfig } = await import('@/app/utils/db');
        const config = await getConfig();

        if (!config || !config.deviceId) {
          console.error('No valid config in IndexedDB');
          localStorage.removeItem('app_session');
          router.replace('/');
          return;
        }

        const { deviceId } = config;

        const res = await fetch('/api/check-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId })
        });

        const data = await res.json();

        if (data.status === 'approved') {
          // 1. Prepare Base Data
          const baseConfig = {
            ...config,
            licenseToken: data.licenseToken,
            status: 'ACTIVE',
            restorePassword: data.restorePassword // Save locally for reference/display
          };

          // 2. Add Security Layer (Checksum)
          const { createSecureConfig } = await import('@/app/utils/security');
          const secureConfig = await createSecureConfig(baseConfig);

          // 3. Save to IndexedDB (source of truth)
          const { saveConfig } = await import('@/app/utils/db');
          await saveConfig(secureConfig);

          // 4. Set lightweight session flag
          localStorage.setItem('app_session', 'active');

          setRestorePassword(data.restorePassword); // Set state to show UI
          setStatus('approved');

          // 4. Redirect to App (Manual or long timeout)
          // We don't auto-redirect immediately so they can see the password
        } else if (data.status === 'rejected') {
          setStatus('rejected');
        }

      } catch (e) {
        console.error("Status check failed", e);
      }
    };

    // Poll every 20 seconds
    const interval = setInterval(checkStatus, 20000);

    // Initial check
    checkStatus();

    return () => clearInterval(interval);
  }, [router]);

  return (
    <div className="min-h-screen w-full bg-background dark:bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] dark:from-gray-900 dark:via-[#0a0a0a] dark:to-black text-foreground flex items-center justify-center p-4 sm:p-8" dir={locale === 'ar' ? 'rtl' : 'ltr'}>

      {/* Background Ambience */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[20%] w-125 h-125 bg-primary/10 dark:bg-yellow-500/10 rounded-full blur-[120px] mix-blend-multiply dark:mix-blend-screen" />
      </div>

      <div className="glass-panel p-8 sm:p-12 rounded-2xl max-w-lg w-full text-center space-y-8 animate-fade-in border border-border/50 dark:border-white/10">

        <div className="flex justify-center">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center border shadow-[0_0_30px_rgba(234,179,8,0.1)] transition-all duration-500
            ${status === 'approved' ? 'bg-green-500/10 border-green-500/20 shadow-green-500/20' :
              status === 'rejected' ? 'bg-red-500/10 border-red-500/20 shadow-red-500/20' :
                'bg-yellow-500/10 border-yellow-500/20'
            }`}>
            {status === 'approved' ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-10 h-10 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            ) : status === 'rejected' ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-10 h-10 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></svg>
            ) : (
              <Icons.Clock className="w-10 h-10 text-yellow-500" />
            )}
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl font-bold bg-linear-to-b from-foreground to-foreground/60 dark:from-white dark:to-gray-400 bg-clip-text text-transparent">
            {status === 'approved' ? t('title_approved') : status === 'rejected' ? t('title_rejected') : t('title_pending')}
          </h1>
          <p className="text-muted-foreground text-lg leading-relaxed">
            {status === 'approved'
              ? t('desc_approved')
              : status === 'rejected'
                ? t('desc_rejected')
                : t('desc_pending')}
          </p>
        </div>

        {/* RESTORE PASSWORD DISPLAY */}
        {status === 'approved' && restorePassword && (
          <div className="bg-yellow-500/10 dark:bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-5 animate-fade-in text-center space-y-3">
            <p className="text-yellow-600 dark:text-yellow-400 font-bold text-sm">{t('important_password')}</p>
            <div className="bg-secondary/50 dark:bg-black/40 p-3 rounded-lg border border-border/50 dark:border-white/10 flex items-center justify-center relative min-h-16 group">
              <code className="text-2xl font-mono text-foreground dark:text-white tracking-widest leading-none">
                {restorePassword}
              </code>
              <div className="absolute right-2 top-1/2 -translate-y-1/2">
                <button
                  onClick={handleCopy}
                  className={`p-2 rounded-lg transition-all duration-300 flex items-center gap-2 ${copied
                    ? 'bg-green-500/20 text-green-500 shadow-[0_0_15px_rgba(34,197,94,0.1)]'
                    : 'bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-foreground border border-transparent hover:border-border/50'
                    }`}
                  title={t('copy_button')}
                >
                  {copied ? (
                    <>
                      <Icons.Check className="w-5 h-5 animate-scale-in" />
                      <span className="text-xs font-bold animate-fade-in">{t('copied')}</span>
                    </>
                  ) : (
                    <Icons.Copy className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>
            <button
              onClick={() => router.replace('/dashboard')}
              className="mt-2 w-full bg-primary text-primary-foreground font-bold py-2 rounded-lg hover:opacity-90 transition-colors shadow-lg shadow-primary/20"
            >
              {t('continue_btn')}
            </button>
          </div>
        )}

        {/* Status Badge (Only show if not approved/password shown) */}
        {!restorePassword && (
          <div className="bg-secondary/50 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-lg p-4 text-sm text-muted-foreground">
            <p className="mb-2">{t('status_label')}</p>
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full font-medium text-xs
             ${status === 'approved' ? 'bg-green-500/20 text-green-600 dark:text-green-400' :
                status === 'rejected' ? 'bg-red-500/20 text-red-600 dark:text-red-400' :
                  'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${status === 'approved' ? 'bg-green-500 dark:bg-green-400' : status === 'rejected' ? 'bg-red-500 dark:bg-red-400' : 'bg-yellow-500 dark:bg-yellow-400 animate-pulse'}`} />
              {status === 'approved' ? t('status_active') : status === 'rejected' ? t('status_rejected') : t('status_pending')}
            </span>
          </div>
        )}

        {/* Contact Support Section */}
        {status === 'pending' && (
          <div className="pt-2">
            <button
              onClick={() => setShowContact(!showContact)}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors underline decoration-dotted underline-offset-4"
            >
              {t('need_help')}
            </button>

            {showContact && (
              <div className="mt-4 animate-fade-in bg-secondary/50 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-4 text-right space-y-3 text-sm">
                <div className="flex justify-between items-center border-b border-border/20 dark:border-white/5 pb-2">
                  <span className="text-muted-foreground">{t('contact_name')}</span>
                  <span className="font-medium text-foreground">Ashraf Elgezery</span>
                </div>
                <div className="flex justify-between items-center border-b border-border/20 dark:border-white/5 pb-2">
                  <span className="text-muted-foreground">{t('contact_phone')}</span>
                  <a href="tel:01000980788" className="font-medium text-blue-600 dark:text-blue-400 hover:text-blue-500 dir-ltr">01000980788</a>
                </div>
                <div className="flex justify-between items-center border-b border-border/20 dark:border-white/5 pb-2">
                  <span className="text-muted-foreground">{t('contact_email')}</span>
                  <a href="mailto:ashrafelgezey2014@gmail.com" className="font-medium text-blue-600 dark:text-blue-400 hover:text-blue-500">ashrafelgezey2014@gmail.com</a>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{t('contact_location')}</span>
                  <span className="font-medium text-foreground">Damietta</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
