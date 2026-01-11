'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import DashboardLayout from '@/app/components/DashboardLayout';
import { getSupplierById } from '@/app/core/services/supplier.service';
import { addSupplierPayment } from '@/app/core/services/supplierPayment.service';
import { useTranslations, useLocale } from 'next-intl';

export default function SupplierPaymentPage({ params }) {
    const t = useTranslations('SupplierPayment');
    const locale = useLocale();
    const isRTL = locale === 'ar';

    const { id: supplierId } = use(params);
    const router = useRouter();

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
        const loadSupplier = async () => {
            try {
                const data = await getSupplierById(supplierId);
                if (!data) {
                    router.push('/dashboard/suppliers');
                    return;
                }
                setSupplier(data);

                // Pre-fill amount with current balance if it's a debt (CREDIT/له عندنا)
                // Note: Based on previous logic swap:
                // DEBIT (Red) = "له عندنا" (Liability) -> We owe them
                // CREDIT (Green) = "لنا عنده" (Asset) -> They owe us
                if (data.balanceType === 'DEBIT' && data.currentBalance > 0) {
                    setFormData(prev => ({ ...prev, amount: data.currentBalance }));
                }
            } catch (error) {
                console.error("Error loading supplier:", error);
            } finally {
                setLoading(false);
            }
        };

        loadSupplier();
    }, [supplierId, router]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors([]);
        setSuccessMessage('');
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
                setSuccessMessage(t('messages.success'));
                setTimeout(() => {
                    router.push('/dashboard/suppliers');
                }, 1500);
            } else {
                setErrors(result.errors || [t('errors.submit_failed')]);
                setIsSubmitting(false);
            }
        } catch (error) {
            console.error("Submit Error:", error);
            setErrors([t('errors.unexpected')]);
            setIsSubmitting(false);
        }
    };

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px] flex-col gap-4">
                    <Icons.RefreshCw className="w-10 h-10 animate-spin text-primary/50" />
                    <p className="text-muted-foreground animate-pulse">{t('loading')}</p>
                </div>
            </DashboardLayout>
        );
    }

    if (!supplier) return null;

    return (
        <DashboardLayout>
            <div className="max-w-3xl mx-auto space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => router.back()}
                        className="w-10 h-10 bg-white/5 hover:bg-white/10 rounded-xl flex items-center justify-center text-gray-400 transition-colors"
                    >
                        {isRTL ? <Icons.ArrowRight className="w-6 h-6" /> : <Icons.ArrowLeft className="w-6 h-6" />}
                    </button>
                    <div>
                        <h1 className="text-3xl font-bold text-white">{t('title')}</h1>
                        <p className="text-gray-400">{t('subtitle')}: {supplier.name}</p>
                    </div>
                </div>

                {/* Current Balance Card */}
                <div className="glass-panel p-6 rounded-2xl border border-white/10 bg-gradient-to-br from-white/5 to-transparent">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-gray-400 text-sm font-bold mb-1">{t('select_supplier.current_balance')}</p>
                            <div className="flex items-baseline gap-2">
                                <h2 className={`text-4xl font-black font-mono ${supplier.balanceType === 'DEBIT' ? 'text-red-400' : 'text-green-400'
                                    }`}>
                                    {supplier.currentBalance.toLocaleString()}
                                </h2>
                                <span className="text-gray-500 font-bold">EGP</span>
                            </div>
                        </div>
                        <div className={`px-4 py-2 rounded-xl text-sm font-black ${supplier.balanceType === 'DEBIT'
                            ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                            : 'bg-green-500/10 text-green-400 border border-green-500/20'
                            }`}>
                            {supplier.balanceType === 'DEBIT' ? t('select_supplier.balance_credit') : t('select_supplier.balance_debit')}
                        </div>
                    </div>
                </div>

                {/* Payment Form */}
                <div className="glass-panel p-8 rounded-[2rem] border border-white/10">
                    <form onSubmit={handleSubmit} className="space-y-8">

                        {/* Amount & Date */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400 block">{t('form.amount_label')}</label>
                                <div className="relative group">
                                    <input
                                        type="number"
                                        step="0.01"
                                        required
                                        className="w-full bg-black/20 border-2 border-white/5 group-focus-within:border-primary/50 rounded-xl px-4 py-3 text-2xl font-mono font-bold text-white transition-all outline-none pl-12"
                                        value={formData.amount}
                                        onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                                        placeholder={t('form.amount_placeholder')}
                                    />
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">EGP</span>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400 block">{t('form.date_label')}</label>
                                <input
                                    type="date"
                                    required
                                    className="w-full bg-black/20 border-2 border-white/5 focus:border-primary/50 rounded-xl px-4 py-3 text-white font-mono hover:bg-white/5 transition-all outline-none"
                                    value={formData.paymentDate}
                                    onChange={(e) => setFormData(prev => ({ ...prev, paymentDate: e.target.value }))}
                                />
                            </div>
                        </div>

                        {/* Payment Method */}
                        <div className="space-y-3">
                            <label className="text-sm font-bold text-gray-400 block">{t('form.method_label')}</label>
                            <div className="grid grid-cols-3 gap-4">
                                {[
                                    { id: 'CASH', label: t('form.method_cash'), icon: Icons.Banknote },
                                    { id: 'BANK_TRANSFER', label: t('form.method_bank'), icon: Icons.Building },
                                    { id: 'CHECK', label: t('form.method_check'), icon: Icons.Receipt }
                                ].map((method) => (
                                    <button
                                        key={method.id}
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, paymentMethod: method.id }))}
                                        className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all ${formData.paymentMethod === method.id
                                            ? 'bg-primary/20 border-primary text-primary'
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
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in slide-in-from-top-2 fade-in bg-white/5 p-6 rounded-2xl border border-dashed border-white/10">
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400 block">{t('form.bank_name_label')}</label>
                                    <input
                                        type="text"
                                        required
                                        className="input-field"
                                        value={formData.bankName}
                                        onChange={(e) => setFormData(prev => ({ ...prev, bankName: e.target.value }))}
                                        placeholder={t('form.bank_name_placeholder')}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400 block">{t('form.transfer_ref_label')}</label>
                                    <input
                                        type="text"
                                        required
                                        className="input-field font-mono"
                                        value={formData.transferReference}
                                        onChange={(e) => setFormData(prev => ({ ...prev, transferReference: e.target.value }))}
                                        placeholder={t('form.transfer_ref_placeholder')}
                                    />
                                </div>
                            </div>
                        )}

                        {formData.paymentMethod === 'CHECK' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in slide-in-from-top-2 fade-in bg-white/5 p-6 rounded-2xl border border-dashed border-white/10">
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400 block">{t('form.check_number_label')}</label>
                                    <input
                                        type="text"
                                        required
                                        className="input-field font-mono"
                                        value={formData.checkNumber}
                                        onChange={(e) => setFormData(prev => ({ ...prev, checkNumber: e.target.value }))}
                                        placeholder={t('form.check_number_placeholder')}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400 block">{t('form.check_date_label')}</label>
                                    <input
                                        type="date"
                                        required
                                        className="input-field"
                                        value={formData.checkDate}
                                        onChange={(e) => setFormData(prev => ({ ...prev, checkDate: e.target.value }))}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Notes */}
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400 block">{t('form.notes_label')}</label>
                            <textarea
                                className="input-field min-h-[100px] resize-none"
                                value={formData.notes}
                                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                                placeholder={t('form.notes_placeholder')}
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
                            <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-sm flex items-center gap-2 font-bold animate-in fade-in">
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
                                <>
                                    <Icons.RefreshCw className="w-6 h-6 animate-spin" />
                                    {t('actions.submitting')}
                                </>
                            ) : (
                                <>
                                    <Icons.Check className="w-5 h-5" />
                                    {t('actions.submit')}
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </DashboardLayout>
    );
}

