'use client';

import Link from 'next/link';

export default function QuickActionCard({ icon, title, disabled, href = '#', variant = 'primary' }) {
    if (disabled) {
        return (
            <div
                className="p-6 rounded-xl border transition-all text-right bg-white/5 border-white/10 text-gray-600 cursor-not-allowed opacity-50"
            >
                <div className="text-4xl mb-3">{icon}</div>
                <h3 className="font-bold text-lg">{title}</h3>
            </div>
        );
    }

    const styles = {
        primary: "bg-gradient-to-br from-primary/20 to-primary/5 border-primary/30 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/20",
        red: "bg-gradient-to-br from-red-500/20 to-red-500/5 border-red-500/30 hover:border-red-500/50 hover:shadow-lg hover:shadow-red-500/20",
        amber: "bg-gradient-to-br from-amber-500/20 to-amber-500/5 border-amber-500/30 hover:border-amber-500/50 hover:shadow-lg hover:shadow-amber-500/20",
        green: "bg-gradient-to-br from-green-500/20 to-green-500/5 border-green-500/30 hover:border-green-500/50 hover:shadow-lg hover:shadow-green-500/20"
    };

    return (
        <Link href={href} className="block">
            <div className={`p-6 rounded-xl border transition-all text-right text-white cursor-pointer ${styles[variant] || styles.primary}`}>
                <div className="text-4xl mb-3">{icon}</div>
                <h3 className="font-bold text-lg">{title}</h3>
            </div>
        </Link>
    );
}
