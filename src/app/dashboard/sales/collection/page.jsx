'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getCustomers } from '@/app/core/services/customer.service';
import { validateCustomerPayment } from '@/app/core/validators/customerPayment.validator';
import { addCustomerPayment } from '@/app/core/services/customerPayment.service';

export default function GeneralCollectionPage() {
    const router = useRouter();
    const [customers, setCustomers] = useState([]);
    const [selectedCustomerId, setSelectedCustomerId] = useState('');
    const [customer, setCustomer] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState([]);
    const [success, setSuccess] = useState(false);

    const [form, setForm] = useState({
        amount: '',
        paymentMethod: 'CASH', // CASH, BANK_TRANSFER, CHECK
        paymentDate: new Date().toISOString().split('T')[0],
        bankName: '',
        transferReference: '',
        checkNumber: '',
        checkDate: '',
        notes: ''
    });

    useEffect(() => {
        const loadCustomers = async () => {
            try {
                const data = await getCustomers();
                setCustomers(data.filter(c => c.isActive)); // Just active customers
            } catch (err) {
                console.error(err);
                setErrors(["حدث خطأ أثناء تحميل بيانات العملاء"]);
            } finally {
                setLoading(false);
            }
        };
        loadCustomers();
    }, []);

    useEffect(() => {
        if (selectedCustomerId) {
            const found = customers.find(c => c.id === selectedCustomerId);
            setCustomer(found || null);
        } else {
            setCustomer(null);
        }
    }, [selectedCustomerId, customers]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors([]);
        setSuccess(false);

        if (!customer) {
            setErrors(["يرجى اختيار العميل أولاً"]);
            return;
        }

        // Validation
        const validation = validateCustomerPayment({ ...form, customerId: customer.id });
        if (!validation.isValid) {
            setErrors(validation.errors);
            return;
        }

        setSubmitting(true);

        try {
            const paymentData = {
                customerId: customer.id,
                customerName: customer.name,
                ...form
            };

            const result = await addCustomerPayment(paymentData);

            if (result.success) {
                setSuccess(true);
                // Redirect after short delay
                setTimeout(() => {
                    router.push(`/customers/${customer.id}`);
                }, 1500);
            } else {
                setErrors([result.error || "فشلت العملية"]);
            }
        } catch (err) {
            console.error(err);
            setErrors(["حدث خطأ غير متوقع"]);
        } finally {
            setSubmitting(false);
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

    const balanceDisplay = customer
        ? (customer.currentBalance === 0
            ? { text: '0.00', color: 'text-gray-400', label: 'خالص' }
            : { text: customer.currentBalance?.toLocaleString(), color: 'text-red-400', label: 'مديونية (عليه)' })
        : null;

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
                        <h1 className="text-3xl font-bold text-white">تسجيل تحصيل جديد</h1>
                        <p className="text-sm text-gray-400">تسجيل دفعة واردة من أحد العملاء</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Selection & Customer Info Card */}
                    <div className="md:col-span-1 space-y-4">
                        {/* 1. Select Customer */}
                        <div className="glass-panel p-6 rounded-2xl border border-white/10">
                            <label className="block text-sm font-bold text-gray-400 mb-2">اختر العميل</label>
                            <div className="relative">
                                <select
                                    className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-green-500/50 appearance-none"
                                    value={selectedCustomerId}
                                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                                >
                                    <option value="">-- اختر عميل --</option>
                                    {customers.map(c => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                                <Icons.ChevronLeft className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4 -rotate-90" />
                            </div>
                        </div>

                        {/* 2. Info Display (Only if selected) */}
                        {customer && balanceDisplay && (
                            <div className="glass-panel p-6 rounded-2xl border border-white/10 bg-linear-to-b from-white/5 to-transparent animate-fade-in">
                                <div className="w-16 h-16 bg-blue-500/20 text-blue-400 rounded-2xl flex items-center justify-center mb-4 mx-auto">
                                    <Icons.Users className="w-8 h-8" />
                                </div>
                                <h2 className="text-xl font-bold text-white text-center mb-1">{customer.name}</h2>
                                <p className="text-sm text-gray-400 text-center mb-6">{customer.phone}</p>

                                <div className="space-y-3 pt-4 border-t border-white/5">
                                    <div className="text-center">
                                        <span className="text-xs font-bold text-gray-500 uppercase block mb-1">الرصيد الحالي</span>
                                        <span className={`text-2xl font-black font-mono ${balanceDisplay.color}`}>
                                            {balanceDisplay.text}
                                        </span>
                                        <div className="text-[10px] text-gray-500 font-bold mt-1">{balanceDisplay.label}</div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Payment Form */}
                    <div className="md:col-span-2">
                        {customer ? (
                            <div className="glass-panel p-8 rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden animate-fade-in">
                                {/* Success Overlay */}
                                {success && (
                                    <div className="absolute inset-0 bg-green-500/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center animate-fade-in">
                                        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mb-4 shadow-xl animate-bounce">
                                            <Icons.Check className="w-10 h-10 text-green-600" />
                                        </div>
                                        <h3 className="text-2xl font-black text-white">تم التحصيل بنجاح!</h3>
                                        <p className="text-white/80 mt-2">جارِ إعادة التوجيه...</p>
                                    </div>
                                )}

                                <form onSubmit={handleSubmit} className="space-y-6">
                                    {/* Amount Input */}
                                    <div>
                                        <label className="block text-sm font-bold text-gray-400 mb-2">مبلغ التحصيل (EGP)</label>
                                        <div className="relative group">
                                            <input
                                                type="number"
                                                step="0.01"
                                                className="w-full bg-black/20 border-2 border-white/10 focus:border-green-500 rounded-2xl py-4 px-6 text-3xl font-black text-green-400 font-mono outline-none transition-all group-hover:bg-black/30 placeholder-gray-600"
                                                placeholder="0.00"
                                                value={form.amount}
                                                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                                disabled={submitting}
                                            />
                                            <div className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-500 font-bold">EGP</div>
                                        </div>
                                    </div>

                                    {/* Payment Method */}
                                    <div>
                                        <label className="block text-sm font-bold text-gray-400 mb-2">طريقة الدفع</label>
                                        <div className="grid grid-cols-3 gap-4">
                                            {[
                                                { id: 'CASH', label: 'نقدي', icon: Icons.Banknote },
                                                { id: 'BANK_TRANSFER', label: 'تحويل بنكي', icon: Icons.Building },
                                                { id: 'CHECK', label: 'شيك', icon: Icons.Receipt }
                                            ].map((method) => (
                                                <button
                                                    key={method.id}
                                                    type="button"
                                                    onClick={() => setForm({ ...form, paymentMethod: method.id })}
                                                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${form.paymentMethod === method.id
                                                        ? 'border-green-500 bg-green-500/20 text-white shadow-lg shadow-green-500/20'
                                                        : 'border-white/5 bg-white/5 text-gray-400 hover:bg-white/10'
                                                        }`}
                                                >
                                                    <method.icon className={`w-6 h-6 ${form.paymentMethod === method.id ? 'text-green-400' : ''}`} />
                                                    <span className="text-xs font-bold">{method.label}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Dynamic Fields based on Method */}
                                    <div className="bg-white/5 rounded-2xl p-4 space-y-4 animate-fade-in">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-bold text-gray-500 mb-1">تاريخ التحصيل</label>
                                                <input
                                                    type="date"
                                                    className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-green-500/50"
                                                    value={form.paymentDate}
                                                    onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                                                />
                                            </div>

                                            {/* Bank Fields */}
                                            {form.paymentMethod === 'BANK_TRANSFER' && (
                                                <>
                                                    <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                                                        <div>
                                                            <label className="block text-xs font-bold text-gray-500 mb-1">اسم البنك</label>
                                                            <input
                                                                type="text"
                                                                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-green-500/50"
                                                                placeholder="مثال: البنك الأهلي"
                                                                value={form.bankName}
                                                                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-xs font-bold text-gray-500 mb-1">رقم التحويل / العملية</label>
                                                            <input
                                                                type="text"
                                                                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-green-500/50"
                                                                value={form.transferReference}
                                                                onChange={(e) => setForm({ ...form, transferReference: e.target.value })}
                                                            />
                                                        </div>
                                                    </div>
                                                </>
                                            )}

                                            {/* Check Fields */}
                                            {form.paymentMethod === 'CHECK' && (
                                                <>
                                                    <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                                                        <div>
                                                            <label className="block text-xs font-bold text-gray-500 mb-1">رقم الشيك</label>
                                                            <input
                                                                type="text"
                                                                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-green-500/50"
                                                                value={form.checkNumber}
                                                                onChange={(e) => setForm({ ...form, checkNumber: e.target.value })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-xs font-bold text-gray-500 mb-1">تاريخ الاستحقاق</label>
                                                            <input
                                                                type="date"
                                                                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-green-500/50"
                                                                value={form.checkDate}
                                                                onChange={(e) => setForm({ ...form, checkDate: e.target.value })}
                                                            />
                                                        </div>
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 mb-1">ملاحظات</label>
                                            <textarea
                                                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-green-500/50 min-h-[80px]"
                                                placeholder="أي ملاحظات إضافية..."
                                                value={form.notes}
                                                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                                            ></textarea>
                                        </div>
                                    </div>

                                    {errors.length > 0 && (
                                        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
                                            {errors.map((err, i) => (
                                                <div key={i} className="flex items-center gap-2 text-red-400 text-sm font-bold">
                                                    <Icons.AlertCircle className="w-4 h-4" />
                                                    {err}
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="w-full bg-green-600 hover:bg-green-500 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-green-600/20 flex items-center justify-center gap-3 transition-all hover:scale-[1.02] active:scale-95 disabled:grayscale disabled:opacity-50"
                                    >
                                        {submitting ? <Icons.RefreshCw className="w-6 h-6 animate-spin" /> : <Icons.Banknote className="w-6 h-6" />}
                                        تأكيد عملية التحصيل
                                    </button>
                                </form>
                            </div>
                        ) : (
                            <div className="glass-panel p-20 rounded-[2.5rem] text-center border-dashed border-2 border-white/5 flex flex-col items-center justify-center h-full">
                                <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
                                    <Icons.Banknote className="w-10 h-10 text-gray-600" />
                                </div>
                                <h3 className="text-xl font-bold text-white mb-2">اختر العميل أولاً</h3>
                                <p className="text-gray-400">لعرض الرصيد وتسجيل دفعة جديدة</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
