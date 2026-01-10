'use client';

export default function SystemFooter({ isOnline }) {
    return (
        <footer className="bg-background/60 dark:bg-black/40 backdrop-blur-xl border-t border-border/50 dark:border-white/10 px-6 py-3 mt-auto transition-colors duration-300">
            <div className="flex items-center justify-between text-xs text-muted-foreground/80">
                <div className="flex items-center gap-6">
                    <span>آخر مزامنة: لم يتم بعد</span>
                    <span className={isOnline ? 'text-green-600 dark:text-green-500 font-medium' : 'text-muted-foreground'}>
                        {isOnline ? '● متصل' : '● غير متصل'}
                    </span>
                </div>
                <span>إصدار 1.0.0</span>
            </div>
        </footer>
    );
}
