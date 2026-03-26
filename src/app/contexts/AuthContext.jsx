'use client';

import { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';

const AuthContext = createContext(null);

// Module-level variables to track sync/update timestamps
let lastSyncTime = 0;
let lastLocalUpdateTime = 0;
const SYNC_THRESHOLD = 50 * 60 * 1000; // 50 minutes
const LOCAL_UPDATE_THRESHOLD = 15 * 60 * 1000; // 15 minutes

/**
 * AuthProvider - Provides authentication state to all children
 * This ensures verification happens ONCE per session, not per component
 */
export function AuthProvider({ children }) {
  const router = useRouter();
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const verify = async (isBackground = false) => {
      try {
        if (isBackground) setIsSyncing(true);

        // 1. Quick session check from localStorage
        const sessionCheck = localStorage.getItem('app_session');
        if (!sessionCheck) {
          if (!isBackground) router.replace('/');
          return;
        }

        // 2. Load primary data from IndexedDB
        const { getConfig, saveConfig } = await import('../utils/db');
        const dbData = await getConfig();

        if (!dbData || !dbData.deviceId) {
          console.error('No valid data in IndexedDB');
          localStorage.removeItem('app_session');
          router.replace('/');
          return;
        }

        // 3. Perform security verification (ONCE per session)
        console.log('🔐 Performing security verification...');
        const { verifySystemIntegrity, createSecureConfig, syncLicenseWithServer } = await import('../utils/security');
        const integrity = await verifySystemIntegrity(dbData);

        if (!integrity.isValid) {
          if (integrity.reason === 'EXPIRED') {
            console.warn('License expired. User remains in dashboard with limited status.');
            setConfig({ ...dbData, status: 'EXPIRED' });
            setVerified(true);
            return;
          }

          if (integrity.reason === 'REPAIRABLE') {
            console.info('Auto-repairing config checksum...');
          } else {
            console.error(`Security violation (${integrity.reason})! Redirecting...`);
            localStorage.removeItem('app_session');
            router.replace('/');
            return;
          }
        }

        // 4. Online Sync: Double-check with server if online
        let finalConfig = dbData;
        let didSync = false;

        if (navigator.onLine) {
          const now = Date.now();
          const shouldSync = (now - lastSyncTime) > SYNC_THRESHOLD;

          if (shouldSync) {
            const syncResult = await syncLicenseWithServer(dbData);
            if (syncResult.status === 'SYNCED') {
              finalConfig = syncResult.config;
              lastSyncTime = now;
              didSync = true;
            } else if (syncResult.status === 'INVALID') {
              console.error('License revoked by server. Clearing session.');
              localStorage.removeItem('app_session');
              router.replace('/');
              return;
            }
          }
        }

        // 5. Update local security state ONLY if synced or every 15 mins
        const now = Date.now();
        const shouldLocalUpdate = (now - lastLocalUpdateTime) > LOCAL_UPDATE_THRESHOLD;

        if (didSync || shouldLocalUpdate || integrity.reason === 'REPAIRABLE') {
          const updatedConfig = await createSecureConfig({
            ...finalConfig,
            lastVerifiedTime: now
          });

          await saveConfig(updatedConfig, true);
          setConfig(updatedConfig);
          lastLocalUpdateTime = now;
        } else {
          setConfig(finalConfig);
        }

        setVerified(true);
      } catch (error) {
        console.error('Auth verification error:', error);
        if (!isBackground) router.replace('/');
      } finally {
        if (!isBackground) setLoading(false);
        if (isBackground) {
          // Keep the sync icon visible briefly for UX
          setTimeout(() => setIsSyncing(false), 2000);
        }
      }
    };

    // Initial Verification
    verify(false);

    // Periodic Background Verification (Every 60 minutes)
    const interval = setInterval(() => {
      verify(true);
    }, 60 * 60 * 1000);

    // Monitor online/offline status
    const handleOnline = () => {
      setIsOnline(true);
      verify(true); // Immediate sync when back online
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearInterval(interval);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [router]);

  const refreshConfig = async () => {
    const { getConfig } = await import('../utils/db');
    const dbData = await getConfig();
    if (dbData) setConfig(dbData);
  };

  return (
    <AuthContext.Provider value={{ verified, loading, config, isOnline, isSyncing, refreshConfig }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * useAuth hook - Access authentication state
 * This replaces the old useAuth hook
 */
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}
