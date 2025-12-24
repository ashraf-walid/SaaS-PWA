'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Dashboard() {
    const router = useRouter();
    const [verified, setVerified] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const verify = async () => {
            try {
                // 1. Load Data
                const localData = JSON.parse(localStorage.getItem('app_config'));
                const { getConfig } = await import('../utils/db');
                const dbData = await getConfig();

                // 2. Perform Multi-layered Verification
                const { verifySystemIntegrity } = await import('../utils/security');
                const isValid = await verifySystemIntegrity(localData, dbData);

                if (!isValid) {
                    console.error('Security verification failed! Redirecting...');
                    localStorage.removeItem('app_config'); // Wipe potentially tampered data
                    router.replace('/');
                    return;
                }

                setVerified(true);
            } catch (e) {
                console.error('Dashboard verification error', e);
                router.replace('/');
            } finally {
                setLoading(false);
            }
        };

        verify();
    }, [router]);

    if (loading) return <div className="flex h-screen items-center justify-center bg-black text-white">Verifying Security...</div>;
    if (!verified) return null;

    return (
        <div>
            <h1>Dashboard</h1>
            <p className="text-green-500">System Verified & Secure ✅</p>
        </div>
    );
}