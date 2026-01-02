'use client';

import Icons from '@/components/Icons';

export default function RestoreConfirmationModal({ onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-fade-in"
        onClick={onCancel}
      ></div>

      {/* Modal Content */}
      <div className="relative glass-panel w-full max-w-md bg-zinc-900 border border-red-500/30 rounded-[2rem] p-8 shadow-2xl shadow-red-500/20 animate-scale-in" dir="rtl">
        <div className="flex flex-col items-center text-center">
          <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mb-6 animate-pulse">
            <Icons.AlertTriangle className="text-red-500 w-10 h-10" />
          </div>

          <h3 className="text-2xl font-black text-white mb-2 tracking-tight">تحذير: استعادة البيانات</h3>
          <p className="text-gray-400 mb-8 leading-relaxed">
            أنت على وشك استعادة بيانات من ملف خارجي.
            هذا الإجراء <span className="text-red-500 font-bold underline">سيحذف جميع البيانات الحالية</span> بشكل نهائي ويستبدلها بالبيانات الموجودة في الملف.
            <br />
            <span className="text-xs mt-2 block opacity-70">لا يمكن التراجع عن هذا الإجراء بعد البدء.</span>
          </p>

          <div className="flex flex-col gap-3 w-full">
            <button
              onClick={onConfirm}
              className="w-full bg-red-600 hover:bg-red-500 text-white font-black py-4 rounded-2xl transition-all shadow-lg shadow-red-600/30 flex items-center justify-center gap-2 active:scale-95"
            >
              <Icons.Check className="w-6 h-6" />
              نعم، قم بالاستبدال الآن
            </button>
            <button
              onClick={onCancel}
              className="w-full bg-white/5 hover:bg-white/10 text-gray-300 font-bold py-4 rounded-2xl transition-all border border-white/5 active:scale-95"
            >
              إلغاء العملية
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
