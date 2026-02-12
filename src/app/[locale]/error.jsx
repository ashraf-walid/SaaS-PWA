'use client';

import { useEffect, useState } from 'react';
import Icons from '@/components/Icons';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';

export default function Error({ error, reset }) {
    // Use translations safely - if context fails (rare in error boundaries inside layout), we might need fallback
    // ignoring fallback for now as layout wraps this.
    const t = useTranslations('Common');
    const router = useRouter();
    const [isOffline, setIsOffline] = useState(false);

    useEffect(() => {
        // Check if it's a network/chunk error or if the browser is offline
        if (
            !navigator.onLine ||
            error.message.includes('Loading chunk') ||
            error.name === 'ChunkLoadError' ||
            error.message.includes('Failed to fetch')
        ) {
            setIsOffline(true);
        }
    }, [error]);

    const handleReload = () => {
        window.location.reload();
    };

    if (isOffline) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[80vh] px-4 text-center animate-fade-in">
                <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mb-6 animate-pulse">
                    <Icons.WifiOff className="w-10 h-10 text-red-500" />
                </div>

                <h2 className="text-3xl font-black text-foreground mb-3">
                    {t('errors.offline_title') || 'No Internet Connection'}
                </h2>

                <p className="text-muted-foreground max-w-md mb-8 leading-relaxed font-medium">
                    {t('errors.offline_desc') || 'It seems you are offline. Check your connection and try again.'}
                </p>

                <div className="flex gap-4">
                    <button
                        onClick={() => router.back()}
                        className="flex items-center gap-2 px-8 py-4 bg-secondary/80 hover:bg-secondary text-foreground rounded-2xl font-black transition-all border border-border/50"
                    >
                        {t('back') || 'Back'}
                    </button>
                    <button
                        onClick={handleReload}
                        className="flex items-center gap-3 px-8 py-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black transition-all shadow-lg shadow-primary/25 active:scale-95"
                    >
                        <Icons.RefreshCw className="w-5 h-5" />
                        {t('retry') || 'Retry'}
                    </button>
                </div>
            </div>
        );
    }

    // Generic Error Fallback
    return (
        <div className="flex flex-col items-center justify-center min-h-[80vh] px-4 text-center animate-fade-in">
            <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mb-6">
                <Icons.AlertTriangle className="w-10 h-10 text-red-500" />
            </div>

            <h2 className="text-3xl font-black text-foreground mb-3">
                {t('errors.general_title') || 'Something went wrong!'}
            </h2>

            <p className="text-muted-foreground max-w-md mb-8 leading-relaxed font-medium">
                {error.message || t('errors.general_desc') || 'An unexpected error occurred.'}
            </p>

            <div className="flex gap-4">
                <button
                    onClick={() => router.back()}
                    className="flex items-center gap-2 px-6 py-3 bg-secondary/80 hover:bg-secondary text-foreground rounded-xl font-bold transition-all border border-border/50"
                >
                    {t('back') || 'Back'}
                </button>
                <button
                    onClick={() => reset()}
                    className="flex items-center gap-2 px-6 py-3 bg-secondary/80 hover:bg-secondary text-foreground rounded-xl font-bold transition-all border border-border/50"
                >
                    {t('try_again') || 'Try Again'}
                </button>
                <button
                    onClick={handleReload}
                    className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/20"
                >
                    <Icons.RefreshCw className="w-5 h-5" />
                    {t('reload') || 'Reload'}
                </button>
            </div>
        </div>
    );
}

