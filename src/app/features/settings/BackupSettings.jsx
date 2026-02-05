'use client';

import { useState, useEffect } from 'react';
import Icons from '@/components/Icons';
import { exportBackup, isValidBackup, restoreBackup, getLastBackupDate, setCheckBackupDate } from '@/app/core/services/backup.service';
import { googleDriveService } from '@/app/core/services/googleDrive.service';
import RestoreConfirmationModal from '@/app/components/RestoreConfirmationModal';
import { useTranslations, useLocale } from 'next-intl';

export default function BackupSettings() {
  const t = useTranslations('Settings');
  const locale = useLocale();
  const [lastBackup, setLastBackup] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isUploadingDrive, setIsUploadingDrive] = useState(false);
  const [isListingDrive, setIsListingDrive] = useState(false);
  const [driveBackups, setDriveBackups] = useState([]);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pendingBackupData, setPendingBackupData] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const date = getLastBackupDate();
    if (date) {
      setLastBackup(new Date(parseInt(date)).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US'));
    }

    // Initialize Google Drive service
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (clientId) {
      googleDriveService.init(clientId).catch(console.error);
    }
  }, [locale]);

  const handleExport = async () => {
    setIsExporting(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await exportBackup();
      if (result.success) {
        const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const date = new Date().toISOString().split('T')[0];
        a.href = url;
        a.download = `saas-pwa-backup-${date}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        setCheckBackupDate();
        const now = new Date();
        setLastBackup(now.toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US'));
        setSuccess(t('export_success'));
      } else {
        setError(result.errors.join(', '));
      }
    } catch (err) {
      setError(t('export_error'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleGoogleDriveUpload = async () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      setError("Google Client ID is not configured. Please add NEXT_PUBLIC_GOOGLE_CLIENT_ID to your environment variables.");
      return;
    }

    setIsUploadingDrive(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await exportBackup();
      if (result.success) {
        const date = new Date().toISOString().split('T')[0];
        const fileName = `saas-pwa-backup-${date}.json`;

        await googleDriveService.uploadFile(result.data, fileName);

        setCheckBackupDate();
        const now = new Date();
        setLastBackup(now.toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US'));
        setSuccess(t('google_drive_success'));

        // Refresh list if it's already shown
        if (driveBackups.length > 0) {
          handleListGoogleDrive();
        }
      } else {
        setError(result.errors.join(', '));
      }
    } catch (err) {
      console.error(err);
      if (err.error === 'popup_closed_by_user') {
        setError(t('google_auth_error'));
      } else {
        setError(t('google_drive_error'));
      }
    } finally {
      setIsUploadingDrive(false);
    }
  };

  const handleListGoogleDrive = async () => {
    setIsListingDrive(true);
    setError(null);
    try {
      const files = await googleDriveService.listFiles();
      setDriveBackups(files);
    } catch (err) {
      console.error(err);
      setError(t('google_auth_error'));
    } finally {
      setIsListingDrive(false);
    }
  };

  const handleRestoreFromDrive = async (file) => {
    setIsRestoring(true);
    setError(null);
    setSuccess(null);

    try {
      const content = await googleDriveService.getFileContent(file.id);
      const validation = isValidBackup(content);

      if (validation.valid) {
        setPendingBackupData(content);
        setShowConfirm(true);
      } else {
        setError(validation.error);
      }
    } catch (err) {
      console.error(err);
      setError(t('restore_error'));
    } finally {
      setIsRestoring(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setError(null);
    setSuccess(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = JSON.parse(event.target.result);
        const validation = isValidBackup(content);

        if (validation.valid) {
          setPendingBackupData(content);
          setShowConfirm(true);
        } else {
          setError(validation.error);
        }
      } catch (err) {
        setError(t('invalid_file'));
      }
      // Clear input
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const confirmRestore = async () => {
    setShowConfirm(false);
    setIsRestoring(true);
    setError(null);

    try {
      const result = await restoreBackup(pendingBackupData);
      if (result.success) {
        setSuccess(t('restore_success'));
        setTimeout(() => {
          window.location.reload();
        }, 2000);
      } else {
        setError(result.errors.join(', '));
        setIsRestoring(false);
      }
    } catch (err) {
      setError(t('restore_error'));
      setIsRestoring(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <div className="w-12 h-12 bg-amber-500/20 rounded-xl flex items-center justify-center">
          <Icons.Database className="text-amber-500 w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-foreground">{t('backup_restore')}</h2>
          <p className="text-sm text-muted-foreground">{t('backup_desc')}</p>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-3 text-red-400">
          <Icons.AlertCircle className="w-5 h-5 shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}
      {success && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4 flex items-center gap-3 text-green-400">
          <Icons.CheckCircle className="w-5 h-5 shrink-0" />
          <p className="text-sm">{success}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Export Card */}
        <div className="bg-secondary/30 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <Icons.Download className="text-blue-400 w-8 h-8" />
            {lastBackup && (
              <span className="text-[10px] bg-blue-500/10 text-blue-400 px-2 py-1 rounded-full font-bold">
                {t('last_backup')}: {lastBackup}
              </span>
            )}
          </div>
          <div>
            <h3 className="text-xl font-bold text-foreground mb-1">{t('export_title')}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('export_desc')}
            </p>
          </div>
          <button
            onClick={handleExport}
            disabled={isExporting || isRestoring}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2"
          >
            {isExporting ? <Icons.RefreshCw className="w-5 h-5 animate-spin" /> : <Icons.Save className="w-5 h-5" />}
            {t('export_btn')}
          </button>
        </div>

        {/* Import Card */}
        <div className="bg-secondary/30 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 space-y-4">
          <Icons.Upload className="text-amber-500 w-8 h-8" />
          <div>
            <h3 className="text-xl font-bold text-foreground mb-1">{t('import_title')}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed italic">
              {t('import_desc')}
            </p>
          </div>
          <div className="relative">
            <input
              type="file"
              accept=".json"
              onChange={handleFileChange}
              className="hidden"
              id="backup-upload"
              disabled={isRestoring || isExporting}
            />
            <label
              htmlFor="backup-upload"
              className={`w-full bg-amber-600 hover:bg-amber-500 whitespace-nowrap overflow-hidden text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2 cursor-pointer ${isRestoring || isExporting ? 'opacity-50 pointer-events-none' : ''}`}
            >
              {isRestoring ? <Icons.RefreshCw className="w-5 h-5 animate-spin" /> : <Icons.Upload className="w-5 h-5" />}
              {t('import_btn')}
            </label>
          </div>
        </div>

        {/* Google Drive Upload Card */}
        <div className="bg-secondary/30 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <Icons.Google className="text-green-500 w-8 h-8" />
            <span className="text-[10px] bg-green-500/10 text-green-400 px-2 py-1 rounded-full font-bold">
              Google Drive
            </span>
          </div>
          <div>
            <h3 className="text-xl font-bold text-foreground mb-1">{t('google_drive_title')}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('google_drive_desc')}
            </p>
          </div>
          <button
            onClick={handleGoogleDriveUpload}
            disabled={isExporting || isRestoring || isUploadingDrive}
            className="w-full bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-green-600/20 flex items-center justify-center gap-2"
          >
            {isUploadingDrive ? <Icons.RefreshCw className="w-5 h-5 animate-spin" /> : <Icons.CloudUpload className="w-5 h-5" />}
            {t('google_drive_btn')}
          </button>
        </div>

        {/* Google Drive Restore Card */}
        <div className="bg-secondary/30 dark:bg-white/5 p-6 rounded-2xl border border-border/50 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <Icons.Google className="text-green-500 w-8 h-8" />
            <span className="text-[10px] bg-amber-500/10 text-amber-500 px-2 py-1 rounded-full font-bold">
              Google Drive Restore
            </span>
          </div>
          <div>
            <h3 className="text-xl font-bold text-foreground mb-1">{t('google_drive_restore_title')}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('google_drive_no_backups')}
            </p>
          </div>

          <div className="space-y-4">
            {!driveBackups.length ? (
              <button
                onClick={handleListGoogleDrive}
                disabled={isListingDrive || isRestoring}
                className="w-full bg-secondary hover:bg-secondary/80 text-foreground font-bold py-3 rounded-xl transition-all border border-border flex items-center justify-center gap-2"
              >
                {isListingDrive ? <Icons.RefreshCw className="w-5 h-5 animate-spin" /> : <Icons.Search className="w-5 h-5" />}
                {t('google_drive_restore_btn')}
              </button>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                {driveBackups.map((file) => (
                  <div key={file.id} className="flex items-center justify-between bg-black/20 p-3 rounded-lg border border-white/5">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold truncate max-w-[150px]">{file.name}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(file.createdTime).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US')}
                      </span>
                    </div>
                    <button
                      onClick={() => handleRestoreFromDrive(file)}
                      disabled={isRestoring}
                      className="text-[10px] bg-amber-500 hover:bg-amber-400 text-black font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                    >
                      <Icons.RefreshCw className={`w-3 h-3 ${isRestoring ? 'animate-spin' : ''}`} />
                      {t('google_drive_restore_confirm')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirm && (
        <RestoreConfirmationModal
          onConfirm={confirmRestore}
          onCancel={() => {
            setShowConfirm(false);
            setPendingBackupData(null);
          }}
        />
      )}
    </div>
  );
}
