'use client';

import DashboardLayout from '@/app/components/DashboardLayout';
import BackupSettings from '@/app/features/settings/BackupSettings';
import Icons from '@/components/Icons';

export default function SettingsPage() {
  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-8" dir="rtl">
        {/* Page Header */}
        <div className="animate-fade-in">
          <h1 className="text-4xl font-black text-white flex items-center gap-4">
            <Icons.Settings className="w-10 h-10 text-primary" />
            الإعدادات
          </h1>
          <p className="text-gray-400 mt-2 text-lg">تحكم في خيارات النظام والنسخ الاحتياطي</p>
        </div>

        {/* Settings Sections */}
        <div className="space-y-6">
          <section className="glass-panel p-8 rounded-[2rem] border-white/10 shadow-2xl">
            <BackupSettings />
          </section>

          {/* Add more setting sections here in the future (e.g., Company Info, Taxes, etc.) */}
        </div>
      </div>
    </DashboardLayout>
  );
}
