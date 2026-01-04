'use client';

export default function SystemFooter({ isOnline }) {
    return (
        <footer className="bg-black/40 backdrop-blur-xl border-t border-white/10 px-6 py-3 mt-auto">
            <div className="flex items-center justify-between text-xs text-gray-500">
                <div className="flex items-center gap-6">
                    <span>آخر مزامنة: لم يتم بعد</span>
                    <span className={isOnline ? 'text-green-500' : 'text-gray-500'}>
                        {isOnline ? '● متصل' : '● غير متصل'}
                    </span>
                </div>
                <span>إصدار 1.0.0</span>
            </div>
        </footer>
    );
}
