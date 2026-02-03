// src/app/features/suppliers/AddSupplier.jsx

'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { addSupplier } from "@/app/core/services/supplier.service";
import { useTranslations, useLocale } from 'next-intl';

export default function AddSupplier() {
    const t = useTranslations('AddSupplier');
    const locale = useLocale();
    const isRTL = locale === 'ar';

    const router = useRouter();
    const [formData, setFormData] = useState({
        name: '',
        companyName: '',
        phone: '',
        email: '',
        address: '',
        openingBalance: '',
        balanceType: 'CREDIT',
        isActive: true
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState([]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors([]);
        setIsSubmitting(true);

        try {
            const supplierData = {
                ...formData,
                name: formData.name.trim(),
                companyName: formData.companyName.trim(),
                phone: formData.phone.trim(),
                email: formData.email.trim(),
                address: formData.address.trim(),
                openingBalance: parseFloat(formData.openingBalance) || 0,
            };

            const result = await addSupplier(supplierData);

            if (!result.success) {
                setErrors(result.errors);
                setIsSubmitting(false);
                return;
            }

            // Success
            setTimeout(() => {
                router.push('/suppliers');
            }, 500);

        } catch (error) {
            console.error('Unexpected error:', error);
            setErrors([t('errors.unexpected')]);
            setIsSubmitting(false);
        }
    };

    const handleCancel = () => {
        router.back();
    };

    return (
        <div className="max-w-4xl mx-auto" dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Header */}
            <div className="mb-6">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 bg-primary/20 rounded-lg flex items-center justify-center">
                        <Icons.Factory className="text-primary w-6 h-6" />
                    </div>
                    <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
                </div>
                <p className={`text-muted-foreground ${isRTL ? 'mr-13' : 'ml-13'}`}>{t('subtitle')}</p>
            </div>

            {/* Error Display */}
            {errors.length > 0 && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6">
                    <div className="flex items-start gap-3">
                        <span className="text-2xl">⚠️</span>
                        <div className="flex-1">
                            <h3 className="font-bold text-red-400 mb-2">{t('errors.form_errors')}</h3>
                            <ul className="list-disc list-inside space-y-1">
                                {errors.map((error, index) => (
                                    <li key={index} className="text-sm text-red-300">{error}</li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Basic Information */}
                <div className="glass-panel p-6 rounded-2xl space-y-6">
                    <h2 className="text-xl font-bold text-foreground flex items-center gap-2 border-b border-border/20 dark:border-white/5 pb-4">
                        <Icons.Building className="text-primary w-5 h-5" />
                        {t('sections.supplier_info')}
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="md:col-span-2">
                            <label className="label-text">{t('form.name_label')}</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder={t('form.name_placeholder')}
                                    className={`input-field ${isRTL ? 'pr-10' : 'pl-10'}`}
                                    required
                                />
                                <Icons.User className={`absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 text-muted-foreground`} />
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className="label-text">{t('form.company_label')}</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="companyName"
                                    value={formData.companyName}
                                    onChange={handleChange}
                                    placeholder={t('form.company_placeholder')}
                                    className={`input-field ${isRTL ? 'pr-10' : 'pl-10'}`}
                                />
                                <Icons.Factory className={`absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5`} />
                            </div>
                        </div>

                        <div>
                            <label className="label-text">{t('form.phone_label')}</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder={t('form.phone_placeholder')}
                                    className="input-field"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="label-text">{t('form.email_label')}</label>
                            <div className="relative">
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder={t('form.email_placeholder')}
                                    className="input-field text-left font-mono"
                                    dir="ltr"
                                />
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className="label-text">{t('form.address_label')}</label>
                            <textarea
                                name="address"
                                value={formData.address}
                                onChange={handleChange}
                                placeholder={t('form.address_placeholder')}
                                className="input-field min-h-25 py-3 resize-none"
                            />
                        </div>
                    </div>
                </div>

                {/* Financial Info */}
                <div className="glass-panel p-6 rounded-2xl space-y-6">
                    <h2 className="text-xl font-bold text-foreground flex items-center gap-2 border-b border-border/20 dark:border-white/5 pb-4">
                        <Icons.Wallet className="text-primary w-5 h-5" />
                        {t('sections.opening_balance')}
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div>
                            <label className="label-text">{t('form.balance_amount_label')}</label>
                            <div className="relative">
                                <input
                                    type="number"
                                    name="openingBalance"
                                    value={formData.openingBalance}
                                    onChange={handleChange}
                                    placeholder="0"
                                    step="0.5"
                                    min="0"
                                    className="input-field text-right font-mono"
                                    dir="ltr"
                                />
                                <span className={`absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 text-muted-foreground text-sm`}>EGP</span>
                            </div>
                        </div>

                        <div>
                            <label className="label-text">{t('form.balance_type_label')}</label>
                            <select
                                name="balanceType"
                                value={formData.balanceType}
                                onChange={handleChange}
                                className="input-field font-bold"
                            >
                                <option value="DEBIT" className="bg-background dark:bg-gray-900 text-red-500 dark:text-red-400">{t('form.balance_type_debit')}</option>
                                <option value="CREDIT" className="bg-background dark:bg-gray-900 text-green-500 dark:text-green-400">{t('form.balance_type_credit')}</option>
                            </select>
                            <p className="text-xs text-muted-foreground mt-2 px-1">
                                {formData.balanceType === 'DEBIT'
                                    ? t('form.balance_type_debit_hint')
                                    : t('form.balance_type_credit_hint')}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Status Toggle */}
                <div className="glass-panel p-6 rounded-2xl flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-bold text-foreground">{t('form.status_title')}</h3>
                        <p className="text-sm text-muted-foreground">{t('form.status_description')}</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input
                            type="checkbox"
                            name="isActive"
                            checked={formData.isActive}
                            onChange={handleChange}
                            className="sr-only peer"
                        />
                        <div className={`w-14 h-7 bg-muted dark:bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 ${isRTL ? 'after:right-0.5' : 'after:left-0.5'} after:bg-white after:border-border dark:after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary shadow-lg`}></div>
                    </label>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-4 justify-end pt-4">
                    <button
                        type="button"
                        onClick={handleCancel}
                        disabled={isSubmitting}
                        className="px-8 py-3 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary/50 dark:hover:bg-white/5 transition-colors font-bold disabled:opacity-50"
                    >
                        {t('actions.cancel')}
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="px-10 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2 disabled:opacity-50 group active:scale-95"
                    >
                        {isSubmitting ? (
                            <>
                                <Icons.RefreshCw className="w-5 h-5 animate-spin" />
                                {t('actions.saving')}
                            </>
                        ) : (
                            <>
                                <Icons.Check className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                {t('actions.save')}
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
}
