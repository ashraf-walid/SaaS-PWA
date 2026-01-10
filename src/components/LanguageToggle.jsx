'use client';

import { useLocale } from 'next-intl';
import { useRouter, usePathname } from '@/i18n/navigation';
import Icons from '@/components/Icons';

export default function LanguageToggle() {
    const locale = useLocale();
    const router = useRouter();
    const pathname = usePathname();

    const toggleLanguage = () => {
        const nextLocale = locale === 'ar' ? 'en' : 'ar';
        router.replace(pathname, { locale: nextLocale });
    };

    return (
        <button
            onClick={toggleLanguage}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 hover:bg-secondary/50 dark:hover:bg-white/10 transition-all text-foreground"
            title={locale === 'ar' ? 'Switch to English' : 'التغيير للعربية'}
        >
            <Icons.Languages size={18} className="text-primary" />
            <span className="text-xs font-bold uppercase tracking-wider">
                {locale === 'ar' ? 'EN' : 'AR'}
            </span>
        </button>
    );
}
