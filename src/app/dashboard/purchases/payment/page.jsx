'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getSuppliers } from '@/app/core/services/supplier.service';
import { addSupplierPayment } from '@/app/core/services/supplierPayment.service';

export default function GeneralSupplierPaymentPage() {
    const router = useRouter();
    const [suppliers, setSuppliers] = useState([]);
    const [selectedSupplierId, setSelectedSupplierId] = useState('');
    const [supplier, setSupplier] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState([]);
    const [successMessage, setSuccessMessage] = useState('');

    const [formData, setFormData] = useState({
        amount: '',
        paymentMethod: 'CASH', // CASH, BANK_TRANSFER, CHECK
        paymentDate: new Date().toISOString().split('T')[0],
        notes: '',
        // Bank specific
        bankName: '',
        transferReference: '',
        // Check specific
        checkNumber: '',
        checkDate: ''
    });

    useEffect(() => {
        const loadSuppliers = async () => {
            try {
                const data = await getSuppliers();
                setSuppliers(data.filter(s => s.status === 'ACTIVE'));
            } catch (error) {
                console.error("Error loading suppliers:", error);
                setErrors(["حدث خطأ أثناء تحميل بيانات الموردين"]);
            } finally {
                setLoading(false);
            }
        };
        loadSuppliers();
    }, []);

    useEffect(() => {
        if (selectedSupplierId) {
            const found = suppliers.find(s => s.id === selectedSupplierId);
            setSupplier(found || null);
            if (found && found.balanceType === 'DEBIT' && found.currentBalance > 0) {
                // Suggest amount only if we owe them
                setFormData(prev => ({ ...prev, amount: found.currentBalance }));
            } else {
                setFormData(prev => ({ ...prev, amount: '' }));
            }
        } else {
            setSupplier(null);
        }
    }, [selectedSupplierId, suppliers]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors([]);
        setSuccessMessage('');

        if (!supplier) {
            setErrors(["يرجى اختيار المورد أولاً"]);
            return;
        }

        setIsSubmitting(true);

        try {
            const paymentData = {
                supplierId: supplier.id,
                supplierName: supplier.name,
                amount: parseFloat(formData.amount),
                paymentMethod: formData.paymentMethod,
                paymentDate: new Date(formData.paymentDate).getTime(),
                notes: formData.notes
            };

            // Add method specific fields
            if (formData.paymentMethod === 'BANK_TRANSFER') {
                paymentData.bankName = formData.bankName;
                paymentData.transferReference = formData.transferReference;
            } else if (formData.paymentMethod === 'CHECK') {
                paymentData.checkNumber = formData.checkNumber;
                paymentData.checkDate = new Date(formData.checkDate).getTime();
            }

            const result = await addSupplierPayment(paymentData);

            if (result.success) {
                setSuccessMessage('تم تسجيل الدفعة بنجاح');
                setTimeout(() => {
                    router.push(`/suppliers/${supplier.id}`);
                }, 1500);
            } else {
                setErrors(result.errors || ['حدث خطأ أثناء تسجيل الدفعة']);
                setIsSubmitting(false);
            }
        } catch (error) {
            console.error("Submit Error:", error);
            setErrors(['حدث خطأ غير متوقع']);
            setIsSubmitting(false);
        }
    };

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px]">
                    <Icons.RefreshCw className="w-10 h-10 animate-spin text-primary/50" />
                </div>
            </DashboardLayout>
        );
    }

    return (
        <DashboardLayout>
            <div className="max-w-4xl mx-auto space-y-6" dir="rtl">
                {/* Header */}
                <div className="flex items-center gap-4 mb-8">
                    <button
                        onClick={() => router.back()}
                        className="w-10 h-10 bg-white/5 hover:bg-white/10 rounded-xl flex items-center justify-center text-gray-400 transition-colors"
                    >
                        <Icons.ArrowRight className="w-6 h-6" />
                    </button>
                    <div>
                        <h1 className="text-3xl font-bold text-white">تسجيل سداد لمورد</h1>
                        <p className="text-sm text-gray-400">سداد مستحقات لمورد وتسجيل عملية دفع خارجة</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Selection & Info Column */}
                    <div className="md:col-span-1 space-y-4">
                        {/* 1. Select Supplier */}
                        <div className="glass-panel p-6 rounded-2xl border border-white/10">
                            <label className="block text-sm font-bold text-gray-400 mb-2">اختر المورد</label>
                            <div className="relative">
                                <select
                                    className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-amber-500/50 appearance-none"
                                    value={selectedSupplierId}
                                    onChange={(e) => setSelectedSupplierId(e.target.value)}
                                >
                                    <option value="">-- اختر مورد --</option>
                                    {suppliers.map(s => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </select>
                                <Icons.ChevronLeft className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4 -rotate-90" />
                            </div>
                        </div>

                        {/* 2. Info Display */}
                        {supplier && (
                            <div className="glass-panel p-6 rounded-2xl border border-white/10 bg-linear-to-b from-white/5 to-transparent animate-fade-in">
                                <div className="w-16 h-16 bg-amber-500/20 text-amber-400 rounded-2xl flex items-center justify-center mb-4 mx-auto">
                                    <Icons.Factory className="w-8 h-8" />
                                </div>
                                <h2 className="text-xl font-bold text-white text-center mb-1">{supplier.name}</h2>
                                <p className="text-sm text-gray-400 text-center mb-6">{supplier.phone}</p>

                                <div className="space-y-3 pt-4 border-t border-white/5">
                                    <div className="text-center">
                                        <span className="text-xs font-bold text-gray-500 uppercase block mb-1">الرصيد الحالي</span>
                                        <div className="flex flex-col items-center">
                                            <span className={`text-2xl font-black font-mono ${supplier.balanceType === 'DEBIT' ? 'text-red-400' : 'text-green-400'}`}>
                                                {supplier.currentBalance.toLocaleString()}
                                            </span>
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 ${supplier.balanceType === 'DEBIT' ? 'bg-red-500/10 text-red-400' : 'bg-green-500/10 text-green-400'}`}>
                                                {supplier.balanceType === 'DEBIT' ? 'له عندنا (دائن)' : 'لنا عنده (مدين)'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Payment Form */}
                    <div className="md:col-span-2">
                        {supplier ? (
                            <div className="glass-panel p-8 rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden animate-fade-in">
                                <form onSubmit={handleSubmit} className="space-y-8">
                                    {/* Amount & Date */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-gray-400 block">مبلغ الدفعة</label>
                                            <div className="relative group">
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    required
                                                    className="w-full bg-black/20 border-2 border-white/5 focus:border-amber-500 rounded-2xl px-4 py-3 text-2xl font-mono font-bold text-white transition-all outline-none pl-12"
                                                    value={formData.amount}
                                                    onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                                                    placeholder="0.00"
                                                />
                                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">EGP</span>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-gray-400 block">تاريخ الدفع</label>
                                            <input
                                                type="date"
                                                required
                                                className="w-full bg-black/20 border-2 border-white/5 focus:border-amber-500/50 rounded-2xl px-4 py-3 text-white font-mono hover:bg-white/5 transition-all outline-none"
                                                value={formData.paymentDate}
                                                onChange={(e) => setFormData(prev => ({ ...prev, paymentDate: e.target.value }))}
                                            />
                                        </div>
                                    </div>

                                    {/* Payment Method */}
                                    <div className="space-y-3">
                                        <label className="text-sm font-bold text-gray-400 block">طريقة الدفع</label>
                                        <div className="grid grid-cols-3 gap-4">
                                            {[
                                                { id: 'CASH', label: 'نقدي', icon: Icons.Banknote },
                                                { id: 'BANK_TRANSFER', label: 'تحويل بنكي', icon: Icons.Building },
                                                { id: 'CHECK', label: 'شيك', icon: Icons.Receipt }
                                            ].map((method) => (
                                                <button
                                                    key={method.id}
                                                    type="button"
                                                    onClick={() => setFormData(prev => ({ ...prev, paymentMethod: method.id }))}
                                                    className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all ${formData.paymentMethod === method.id
                                                        ? 'bg-amber-500/20 border-amber-500 text-amber-500 shadow-lg shadow-amber-500/20'
                                                        : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'
                                                        }`}
                                                >
                                                    <method.icon className="w-6 h-6" />
                                                    <span className="font-bold text-sm">{method.label}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Method Specific Fields */}
                                    {formData.paymentMethod === 'BANK_TRANSFER' && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in bg-white/5 p-6 rounded-2xl border border-dashed border-white/10">
                                            <div className="space-y-2">
                                                <label className="text-sm font-bold text-gray-400 block">اسم البنك</label>
                                                <input
                                                    type="text"
                                                    required
                                                    className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-amber-500/50"
                                                    value={formData.bankName}
                                                    onChange={(e) => setFormData(prev => ({ ...prev, bankName: e.target.value }))}
                                                    placeholder="مثال: البنك الأهلي"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-sm font-bold text-gray-400 block">رقم الحوالة / المرجع</label>
                                                <input
                                                    type="text"
                                                    required
                                                    className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-amber-500/50 font-mono"
                                                    value={formData.transferReference}
                                                    onChange={(e) => setFormData(prev => ({ ...prev, transferReference: e.target.value }))}
                                                    placeholder="REF-123456"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {formData.paymentMethod === 'CHECK' && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in bg-white/5 p-6 rounded-2xl border border-dashed border-white/10">
                                            <div className="space-y-2">
                                                <label className="text-sm font-bold text-gray-400 block">رقم الشيك</label>
                                                <input
                                                    type="text"
                                                    required
                                                    className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-amber-500/50 font-mono"
                                                    value={formData.checkNumber}
                                                    onChange={(e) => setFormData(prev => ({ ...prev, checkNumber: e.target.value }))}
                                                    placeholder="CHK-0000"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-sm font-bold text-gray-400 block">تاريخ استحقاق الشيك</label>
                                                <input
                                                    type="date"
                                                    required
                                                    className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-amber-500/50"
                                                    value={formData.checkDate}
                                                    onChange={(e) => setFormData(prev => ({ ...prev, checkDate: e.target.value }))}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* Notes */}
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400 block">ملاحظات (اختياري)</label>
                                        <textarea
                                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-amber-500/50 min-h-[100px] resize-none"
                                            value={formData.notes}
                                            onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                                            placeholder="أي تفاصيل إضافية حول الدفعة..."
                                        ></textarea>
                                    </div>

                                    {/* Error & Success Messages */}
                                    {errors.length > 0 && (
                                        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                                            {errors.map((err, i) => (
                                                <div key={i} className="flex items-center gap-2">
                                                    <Icons.AlertTriangle className="w-4 h-4" /> {err}
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {successMessage && (
                                        <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-sm flex items-center gap-2 font-bold animate-fade-in">
                                            <Icons.Check className="w-5 h-5" /> {successMessage}
                                        </div>
                                    )}

                                    {/* Submit Button */}
                                    <button
                                        type="submit"
                                        disabled={isSubmitting || successMessage}
                                        className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-4 rounded-xl shadow-lg shadow-primary/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:grayscale"
                                    >
                                        {isSubmitting ? (
                                            <Icons.RefreshCw className="w-6 h-6 animate-spin" />
                                        ) : (
                                            <>
                                                <Icons.Check className="w-5 h-5" />
                                                تأكيد تسجيل الدفعة
                                            </>
                                        )}
                                    </button>
                                </form>
                            </div>
                        ) : (
                            <div className="glass-panel p-20 rounded-[2.5rem] text-center border-dashed border-2 border-white/5 flex flex-col items-center justify-center h-full">
                                <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
                                    <Icons.Factory className="w-10 h-10 text-gray-600" />
                                </div>
                                <h3 className="text-xl font-bold text-white mb-2">اختر المورد أولاً</h3>
                                <p className="text-gray-400">لعرض الرصيد وتسجيل سداد جديد</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
