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
                const { verifySystemIntegrity, createSecureConfig } = await import('../utils/security');
                const integrity = await verifySystemIntegrity(dbData);

                if (!integrity.isValid) {
                    if (integrity.reason === 'EXPIRED') {
                        console.warn('License expired. User remains in dashboard with limited status.');
                        // Allow them to stay, but override status to EXPIRED for UI components
                        setConfig({ ...dbData, status: 'EXPIRED' });
                        setVerified(true);
                        return;
                    }

                    console.error(`Security violation (${integrity.reason})! Redirecting...`);
                    localStorage.removeItem('app_session');
                    router.replace('/');
                    return;
                }

                // 4. Set verified data and update Moving High-Water Mark for time
                // This prevents users from moving the clock back to bypass expiration in the future
                const updatedConfig = await createSecureConfig({
                    ...dbData,
                    lastVerifiedTime: Date.now()
                });

                await saveConfig(updatedConfig);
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
