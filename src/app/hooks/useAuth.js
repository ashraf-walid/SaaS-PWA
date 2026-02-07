'use client';

import { useState, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';

export function useAuth() {
    const router = useRouter();
    const [verified, setVerified] = useState(false);
    const [loading, setLoading] = useState(true);
    const [config, setConfig] = useState(null);
    const [isOnline, setIsOnline] = useState(true);

    useEffect(() => {
        const verify = async () => {
            try {
                // 1. Quick session check from localStorage
                const sessionCheck = localStorage.getItem('app_session');
                if (!sessionCheck) {
                    console.warn('No session found');
                    router.replace('/');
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

                // 3. Perform security verification
                const { verifySystemIntegrity, createSecureConfig, syncLicenseWithServer } = await import('../utils/security');
                const integrity = await verifySystemIntegrity(dbData);

                if (!integrity.isValid) {
                    if (integrity.reason === 'EXPIRED') {
                        console.warn('License expired. User remains in dashboard with limited status.');
                        // Allow them to stay, but override status to EXPIRED for UI components
                        setConfig({ ...dbData, status: 'EXPIRED' });
                        setVerified(true);
                        return;
                    }

                    if (integrity.reason === 'REPAIRABLE') {
                        console.info('Auto-repairing config checksum...');
                        // Data is logically valid but checksum is mismatched. 
                        // Proceed to step 4 & 5 which will create a fresh secure config.
                    } else {
                        console.error(`Security violation (${integrity.reason})! Redirecting...`);
                        localStorage.removeItem('app_session');
                        router.replace('/');
                        return;
                    }
                }

                // 4. Online Sync: Double-check with server if online
                let finalConfig = dbData;
                if (navigator.onLine) {
                    const syncResult = await syncLicenseWithServer(dbData);
                    if (syncResult.status === 'SYNCED') {
                        finalConfig = syncResult.config;
                    } else if (syncResult.status === 'INVALID') {
                        console.error('License revoked by server. Clearing session.');
                        localStorage.removeItem('app_session');
                        // Optional: Clear IndexedDB as well if needed
                        router.replace('/');
                        return;
                    }
                }

                // 5. Update Moving High-Water Mark for time and save
                const updatedConfig = await createSecureConfig({
                    ...finalConfig,
                    lastVerifiedTime: Date.now()
                });

                await saveConfig(updatedConfig, true);
                setConfig(updatedConfig);
                setVerified(true);
            } catch (e) {
                console.error('Verification error', e);
                localStorage.removeItem('app_session');
                router.replace('/');
            } finally {
                setLoading(false);
            }
        };

        verify();

        // Monitor online status
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        setIsOnline(navigator.onLine);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, [router]);

    return { verified, loading, config, isOnline };
}
