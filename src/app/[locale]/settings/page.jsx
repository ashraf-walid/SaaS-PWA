'use client';

import { useState } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import BackupSettings from '@/app/features/settings/BackupSettings';
import PricingSettings from '@/app/features/settings/PricingSettings';
import LoggingSettings from '@/app/features/settings/LoggingSettings';
import UsersManagement from '@/app/features/settings/UsersManagement';
import AuditLogSettings from '@/app/features/settings/AuditLogSettings';
import PermissionsMatrix from '@/app/features/settings/PermissionsMatrix';
import SystemInfo from '@/app/features/settings/SystemInfo';
import ProtectedAction from '@/components/ProtectedAction';
import ProtectedRoute from '@/components/ProtectedRoute';
import Icons from '@/components/Icons';
import { useTranslations } from 'next-intl';

export default function SettingsPage() {
  const t = useTranslations('Settings');
  const [activeTab, setActiveTab] = useState('backup');

  const tabs = [
    { id: 'backup', label: t('tabs.backup'), icon: Icons.Database },
    { id: 'pricing', label: t('tabs.pricing'), icon: Icons.DollarSign },
    { id: 'logs', label: t('tabs.logs'), icon: Icons.FileText },
    { id: 'users', label: t('tabs.users'), icon: Icons.Users, protected: true },
    { id: 'permissions', label: t('tabs.permissions'), icon: Icons.ShieldAlert, protected: true },
    { id: 'audit', label: t('tabs.audit'), icon: Icons.Eye, protected: true },
    { id: 'system', label: t('tabs.system'), icon: Icons.Info },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'backup':
        return <BackupSettings />;
      case 'pricing':
        return <PricingSettings />;
      case 'logs':
        return <LoggingSettings />;
      case 'users':
        return <UsersManagement />;
      case 'permissions':
        return <PermissionsMatrix />;
      case 'audit':
        return <AuditLogSettings />;
      case 'system':
        return <SystemInfo />;
      default:
        return <BackupSettings />;
    }
  };

  return (
    <ProtectedRoute resource="settings" action="view">
      <DashboardLayout>
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Page Header */}
          <div className="animate-fade-in">
            <h1 className="text-4xl font-black text-foreground flex items-center gap-4">
              <Icons.Settings className="w-10 h-10 text-primary" />
              {t('title')}
            </h1>
            <p className="text-muted-foreground mt-2 text-lg">{t('description')}</p>
          </div>

          {/* Tabs Navigation */}
          <div className="flex gap-2 overflow-x-auto pb-2 border-b border-border/50">
            {tabs.map((tab) => {
              const TabIcon = tab.icon;
              const tabButton = (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`
                    flex items-center gap-2 px-4 py-3 rounded-lg font-medium transition-all whitespace-nowrap
                    ${activeTab === tab.id
                      ? 'bg-primary text-primary-foreground shadow-lg'
                      : 'bg-secondary/20 dark:bg-white/5 text-muted-foreground hover:bg-secondary/40 dark:hover:bg-white/10'
                    }
                  `}
                >
                  <TabIcon className="w-5 h-5" />
                  {tab.label}
                </button>
              );

              return tab.protected ? (
                <ProtectedAction key={tab.id} resource="users" action="view">
                  {tabButton}
                </ProtectedAction>
              ) : tabButton;
            })}
          </div>

          {/* Tab Content */}
          <div className="bg-secondary/20 dark:bg-white/5 p-8 rounded-4xl border border-border/50 dark:border-white/10 shadow-2xl animate-fade-in">
            {activeTab === 'users' || activeTab === 'permissions' || activeTab === 'audit' ? (
              <ProtectedAction resource="users" action="view">
                {renderTabContent()}
              </ProtectedAction>
            ) : (
              renderTabContent()
            )}
          </div>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
