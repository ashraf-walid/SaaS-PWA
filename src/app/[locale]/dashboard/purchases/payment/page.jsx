'use client';

import { useState, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { getSuppliers } from '@/app/core/services/supplier.service';
import { addSupplierPayment } from '@/app/core/services/supplierPayment.service';
import { useTranslations, useLocale } from 'next-intl';
import { useUser } from '@/app/contexts/UserContext';

export default function GeneralSupplierPaymentPage() {
    const t = useTranslations('SupplierPayment');
    const locale = useLocale();
    const isRTL = locale === 'ar';

    const router = useRouter();
    const { currentUser } = useUser();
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
                setSuppliers(data.filter(s => s.isActive));
            } catch (error) {
                console.error("Error loading suppliers:", error);
                setErrors([t('errors.load_failed')]);
            } finally {
                setLoading(false);
            }
        };
        loadSuppliers();
    }, [t]);

    useEffect(() => {
        if (selectedSupplierId) {
            const found = suppliers.find(s => s.id === selectedSupplierId);
            setSupplier(found || null);
            if (found && found.balanceType === 'CREDIT' && found.currentBalance > 0) {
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
            setErrors([t('messages.select_supplier_first')]);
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
                notes: formData.notes,
                userId: currentUser?.userId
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
                    router.push(`/suppliers/${supplier.id}`);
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
            <div className="flex items-center justify-center min-h-[400px] flex-col gap-4">
                <Icons.RefreshCw className="w-10 h-10 animate-spin text-primary/50" />
                <p className="text-muted-foreground animate-pulse">{t('loading')}</p>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Header */}
            <div className="flex items-center gap-4 mb-8">
                <button
                    onClick={() => router.back()}
                    className="w-10 h-10 bg-white/5 hover:bg-white/10 rounded-xl flex items-center justify-center text-gray-400 transition-colors"
                >
                    {isRTL ? <Icons.ArrowRight className="w-6 h-6" /> : <Icons.ArrowLeft className="w-6 h-6" />}
                </button>
                <div>
                    <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
                    <p className="text-sm text-gray-400">{t('subtitle')}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Selection & Info Column */}
                <div className="md:col-span-1 space-y-4">
                    {/* 1. Select Supplier */}
                    <div className="bg-card border border-border p-6 rounded-2xl shadow-sm">
                        <label className="block text-sm font-bold text-muted-foreground mb-2">{t('select_supplier.label')}</label>
                        <div className="relative">
                            <select
                                className="w-full bg-background dark:bg-black/30 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-amber-500/50 appearance-none"
                                value={selectedSupplierId}
                                onChange={(e) => setSelectedSupplierId(e.target.value)}
                            >
                                <option value="">{t('select_supplier.placeholder')}</option>
                                {suppliers.map(s => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                ))}
                            </select>
                            <Icons.ChevronLeft className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4 -rotate-90`} />
                        </div>
                    </div>

                    {/* 2. Info Display */}
                    {supplier && (
                        <div className="bg-card border border-border p-6 rounded-2xl shadow-sm animate-fade-in">
                            <div className="w-16 h-16 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-2xl flex items-center justify-center mb-4 mx-auto">
                                <Icons.Factory className="w-8 h-8" />
                            </div>
                            <h2 className="text-xl font-bold text-foreground text-center mb-1">{supplier.name}</h2>
                            <p className="text-sm text-muted-foreground text-center mb-6 font-mono">{supplier.phone}</p>

                            <div className="space-y-3 pt-4 border-t border-border/50">
                                <div className="text-center">
                                    <span className="text-xs font-bold text-muted-foreground uppercase block mb-1">{t('select_supplier.current_balance')}</span>
                                    <div className="flex flex-col items-center">
                                        <span className={`text-2xl font-black font-mono ${supplier.balanceType === 'CREDIT' ? 'text-red-500' : 'text-green-500'}`}>
                                            {supplier.currentBalance.toLocaleString()}
                                        </span>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 ${supplier.balanceType === 'CREDIT' ? 'bg-red-500/10 text-red-600 dark:text-red-400' : 'bg-green-500/10 text-green-600 dark:text-green-400'}`}>
                                            {supplier.balanceType === 'DEBIT' ? t('select_supplier.balance_debit') : t('select_supplier.balance_credit')}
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
                        <div className="bg-card border border-border p-8 rounded-3xl shadow-sm relative overflow-hidden animate-fade-in">
                            <form onSubmit={handleSubmit} className="space-y-8">
                                {/* Amount & Date */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-muted-foreground block">{t('form.amount_label')}</label>
                                        <div className="relative group">
                                            <input
                                                type="number"
                                                step="0.5"
                                                required
                                                className="w-full bg-background dark:bg-black/20 border-2 border-border focus:border-amber-500 rounded-2xl px-4 py-3 text-2xl font-mono font-bold text-foreground transition-all outline-none pl-12"
                                                value={formData.amount}
                                                onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                                                placeholder={t('form.amount_placeholder')}
                                            />
                                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">EGP</span>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-muted-foreground block">{t('form.date_label')}</label>
                                        <input
                                            type="date"
                                            required
                                            className="w-full bg-background dark:bg-black/20 border-2 border-border focus:border-amber-500/50 rounded-2xl px-4 py-3 text-foreground font-mono hover:bg-gray-50 dark:hover:bg-white/5 transition-all outline-none"
                                            value={formData.paymentDate}
                                            onChange={(e) => setFormData(prev => ({ ...prev, paymentDate: e.target.value }))}
                                        />
                                    </div>
                                </div>

                                {/* Payment Method */}
                                <div className="space-y-3">
                                    <label className="text-sm font-bold text-muted-foreground block">{t('form.method_label')}</label>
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
                                                    ? 'bg-amber-500/10 border-amber-500 text-amber-600 dark:text-amber-500 shadow-lg shadow-amber-500/20'
                                                    : 'bg-muted/30 border-transparent text-muted-foreground hover:bg-muted'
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
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in bg-muted/30 p-6 rounded-2xl border border-dashed border-border">
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-muted-foreground block">{t('form.bank_name_label')}</label>
                                            <input
                                                type="text"
                                                required
                                                className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-amber-500/50"
                                                value={formData.bankName}
                                                onChange={(e) => setFormData(prev => ({ ...prev, bankName: e.target.value }))}
                                                placeholder={t('form.bank_name_placeholder')}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-muted-foreground block">{t('form.transfer_ref_label')}</label>
                                            <input
                                                type="text"
                                                required
                                                className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-amber-500/50 font-mono"
                                                value={formData.transferReference}
                                                onChange={(e) => setFormData(prev => ({ ...prev, transferReference: e.target.value }))}
                                                placeholder={t('form.transfer_ref_placeholder')}
                                            />
                                        </div>
                                    </div>
                                )}

                                {formData.paymentMethod === 'CHECK' && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in bg-muted/30 p-6 rounded-2xl border border-dashed border-border">
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-muted-foreground block">{t('form.check_number_label')}</label>
                                            <input
                                                type="text"
                                                required
                                                className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-amber-500/50 font-mono"
                                                value={formData.checkNumber}
                                                onChange={(e) => setFormData(prev => ({ ...prev, checkNumber: e.target.value }))}
                                                placeholder={t('form.check_number_placeholder')}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-muted-foreground block">{t('form.check_date_label')}</label>
                                            <input
                                                type="date"
                                                required
                                                className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-amber-500/50"
                                                value={formData.checkDate}
                                                onChange={(e) => setFormData(prev => ({ ...prev, checkDate: e.target.value }))}
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Notes */}
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-muted-foreground block">{t('form.notes_label')}</label>
                                    <textarea
                                        className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-amber-500/50 min-h-[100px] resize-none"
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
                    ) : (
                        <div className="bg-card p-20 rounded-[2.5rem] text-center border-dashed border-2 border-border flex flex-col items-center justify-center h-full">
                            <div className="w-20 h-20 bg-muted/50 rounded-full flex items-center justify-center mb-6">
                                <Icons.Factory className="w-10 h-10 text-muted-foreground" />
                            </div>
                            <h3 className="text-xl font-bold text-foreground mb-2">{t('empty_state.title')}</h3>
                            <p className="text-muted-foreground">{t('empty_state.subtitle')}</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

