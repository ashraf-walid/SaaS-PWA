'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Icons from '@/components/Icons';

export default function WaitingApprovalPage() {
  const router = useRouter();
  const [status, setStatus] = useState('pending');
  const [showContact, setShowContact] = useState(false);
  const [restorePassword, setRestorePassword] = useState('');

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
        const { getConfig } = await import('../utils/db');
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
          const { createSecureConfig } = await import('../utils/security');
          const secureConfig = await createSecureConfig(baseConfig);

          // 3. Save to IndexedDB (source of truth)
          const { saveConfig } = await import('../utils/db');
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
    <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-900 via-[#0a0a0a] to-black text-white flex items-center justify-center p-4 sm:p-8" dir="rtl">

      {/* Background Ambience */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[20%] w-[500px] h-[500px] bg-yellow-500/10 rounded-full blur-[120px] mix-blend-screen" />
      </div>

      <div className="glass-panel p-8 sm:p-12 rounded-2xl max-w-lg w-full text-center space-y-8 animate-fade-in">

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
          <h1 className="text-3xl font-bold bg-gradient-to-b from-white to-gray-400 bg-clip-text text-transparent">
            {status === 'approved' ? 'تمت الموافقة بنجاح!' : status === 'rejected' ? 'تم رفض الطلب' : 'جاري مراجعة الطلب'}
          </h1>
          <p className="text-gray-400 text-lg leading-relaxed">
            {status === 'approved'
              ? 'جاري إعداد نسختك وتشغيل النظام...'
              : status === 'rejected'
                ? 'نأسف، تم رفض طلب الاشتراك الخاص بك. يرجى التواصل مع الدعم.'
                : 'تم تسجل طلب الاشتراك بنجاح. يرجى الانتظار حتى يقوم مسؤول النظام بتفعيل الحساب.'}
          </p>
        </div>

        {/* RESTORE PASSWORD DISPLAY */}
        {status === 'approved' && restorePassword && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-5 animate-fade-in text-center space-y-3">
            <p className="text-yellow-400 font-bold text-sm">⚠️ هام جداً: احفظ كلمة المرور هذه لاستعادة حسابك</p>
            <div className="bg-black/40 p-3 rounded-lg border border-white/10 flex items-center justify-center gap-3">
              <code className="text-2xl font-mono text-white tracking-widest">{restorePassword}</code>
            </div>
            <button
              onClick={() => router.replace('/dashboard')}
              className="mt-2 w-full bg-white text-black font-bold py-2 rounded-lg hover:bg-gray-200 transition-colors"
            >
              تم الحفظ، متابعة للوحة التحكم
            </button>
          </div>
        )}

        {/* Status Badge (Only show if not approved/password shown) */}
        {!restorePassword && (
          <div className="bg-white/5 border border-white/10 rounded-lg p-4 text-sm text-gray-500">
            <p className="mb-2">حالة الطلب:</p>
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full font-medium text-xs
             ${status === 'approved' ? 'bg-green-500/20 text-green-400' :
                status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                  'bg-yellow-500/20 text-yellow-400'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${status === 'approved' ? 'bg-green-400' : status === 'rejected' ? 'bg-red-400' : 'bg-yellow-400 animate-pulse'}`} />
              {status === 'approved' ? 'نشط (ACTIVE)' : status === 'rejected' ? 'مرفوض (REJECTED)' : 'قيد الانتظار (PENDING)'}
            </span>
          </div>
        )}

        {/* Contact Support Section */}
        {status === 'pending' && (
          <div className="pt-2">
            <button
              onClick={() => setShowContact(!showContact)}
              className="text-sm text-gray-400 hover:text-white transition-colors underline decoration-dotted underline-offset-4"
            >
              هل تحتاج مساعدة؟ تواصل مع الدعم
            </button>

            {showContact && (
              <div className="mt-4 animate-fade-in bg-white/5 border border-white/10 rounded-xl p-4 text-right space-y-3 text-sm">
                <div className="flex justify-between items-center border-b border-white/5 pb-2">
                  <span className="text-gray-400">الاسم:</span>
                  <span className="font-medium text-white">Ashraf Elgezery</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-2">
                  <span className="text-gray-400">الهاتف:</span>
                  <a href="tel:01000980788" className="font-medium text-blue-400 hover:text-blue-300 dir-ltr">01000980788</a>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-2">
                  <span className="text-gray-400">البريد:</span>
                  <a href="mailto:ashrafelgezey2014@gmail.com" className="font-medium text-blue-400 hover:text-blue-300">ashrafelgezey2014@gmail.com</a>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">الموقع:</span>
                  <span className="font-medium text-white">Damietta</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
