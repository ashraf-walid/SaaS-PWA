'use client';

import DashboardLayout from '@/app/components/DashboardLayout';
import BackupSettings from '@/app/features/settings/BackupSettings';
import PricingSettings from '@/app/features/settings/PricingSettings';
import LoggingSettings from '@/app/features/settings/LoggingSettings';
import UsersManagement from '@/app/features/settings/UsersManagement';
import AuditLogSettings from '@/app/features/settings/AuditLogSettings';
import ProtectedAction from '@/components/ProtectedAction';
import ProtectedRoute from '@/components/ProtectedRoute';
import Icons from '@/components/Icons';
import { useTranslations } from 'next-intl';

export default function SettingsPage() {
  const t = useTranslations('Settings');

  return (
    <ProtectedRoute resource="settings" action="view">
      <DashboardLayout>
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Page Header */}
          <div className="animate-fade-in">
            <h1 className="text-4xl font-black text-foreground flex items-center gap-4">
              <Icons.Settings className="w-10 h-10 text-primary" />
              {t('title')}
            </h1>
            <p className="text-muted-foreground mt-2 text-lg">{t('description')}</p>
          </div>

          {/* Settings Sections */}
          <div className="space-y-6">

            {/* Users Management — Admin only */}
            <ProtectedAction resource="users" action="view">
              <section className="bg-secondary/20 dark:bg-white/5 p-8 rounded-4xl border border-border/50 dark:border-white/10 shadow-2xl">
                <UsersManagement />
              </section>
            </ProtectedAction>

            {/* Audit Log — Admin only */}
            <ProtectedAction resource="users" action="view">
              <section className="bg-secondary/20 dark:bg-white/5 p-8 rounded-4xl border border-border/50 dark:border-white/10 shadow-2xl">
                <AuditLogSettings />
              </section>
            </ProtectedAction>

            <section className="bg-secondary/20 dark:bg-white/5 p-8 rounded-4xl border border-border/50 dark:border-white/10 shadow-2xl">
              <BackupSettings />
            </section>

            <section className="bg-secondary/20 dark:bg-white/5 p-8 rounded-4xl border border-border/50 dark:border-white/10 shadow-2xl">
              <PricingSettings />
            </section>

            <section className="bg-secondary/20 dark:bg-white/5 p-8 rounded-4xl border border-border/50 dark:border-white/10 shadow-2xl">
              <LoggingSettings />
            </section>

            {/* Add more setting sections here in the future (e.g., Company Info, Taxes, etc.) */}
          </div>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
