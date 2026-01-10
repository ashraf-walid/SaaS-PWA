'use client';

export default function StatCard({ label, value, icon }) {
    return (
        <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-5 transition-colors duration-300 shadow-sm dark:shadow-none">
            <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">{label}</span>
                <span className="text-2xl">{icon}</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{value}</p>
        </div>
    );
}
