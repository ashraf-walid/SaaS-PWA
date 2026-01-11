'use client';

import { Link } from '@/i18n/navigation';
import { useLocale } from 'next-intl';

export default function QuickActionCard({ icon, title, disabled, href = '#', variant = 'primary' }) {
    const locale = useLocale();
    const isRTL = locale === 'ar';

    if (disabled) {
        return (
            <div
                className={`p-6 rounded-xl border transition-all ${isRTL ? 'text-right' : 'text-left'} bg-secondary/50 dark:bg-white/5 border-border/50 dark:border-white/10 text-muted-foreground/40 cursor-not-allowed opacity-50`}
            >
                <div className="text-4xl mb-3 grayscale opacity-50">{icon}</div>
                <h3 className="font-bold text-lg">{title}</h3>
            </div>
        );
    }

    const styles = {
        primary: "bg-linear-to-br from-primary/15 to-primary/5 dark:from-primary/20 dark:to-primary/5 border-primary/20 dark:border-primary/30 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/20",
        red: "bg-linear-to-br from-red-500/15 to-red-500/5 dark:from-red-500/20 dark:to-red-500/5 border-red-500/20 dark:border-red-500/30 hover:border-red-500/50 hover:shadow-lg hover:shadow-red-500/20",
        amber: "bg-linear-to-br from-amber-500/15 to-amber-500/5 dark:from-amber-500/20 dark:to-amber-500/5 border-amber-500/20 dark:border-amber-500/30 hover:border-amber-500/50 hover:shadow-lg hover:shadow-amber-500/20",
        green: "bg-linear-to-br from-green-500/15 to-green-500/5 dark:from-green-500/20 dark:to-green-500/5 border-green-500/20 dark:border-green-500/30 hover:border-green-500/50 hover:shadow-lg hover:shadow-green-500/20"
    };

    return (
        <Link href={href} className="block">
            <div className={`p-6 rounded-xl border transition-all ${isRTL ? 'text-right' : 'text-left'} text-foreground cursor-pointer ${styles[variant] || styles.primary}`}>
                <div className="text-4xl mb-3 transition-transform duration-300 group-hover:scale-110">{icon}</div>
                <h3 className="font-bold text-lg">{title}</h3>
            </div>
        </Link>
    );
}
