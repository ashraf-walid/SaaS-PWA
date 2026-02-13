// src/app/suppliers/[id]/edit/page.jsx

'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { getSupplierById, updateSupplier } from "@/app/core/services/supplier.service";
import DashboardLayout from '@/app/components/DashboardLayout';
import { useTranslations, useLocale } from 'next-intl';

import { useParams } from 'next/navigation';

export default function EditSupplierPage({ params }) {
    const t = useTranslations('EditSupplier');
    const locale = useLocale();
    const isRTL = locale === 'ar';

    const router = useRouter();
    const paramsValues = use(params);
    const clientParams = useParams();
    const id = (paramsValues?.id === 'OFFLINE_CACHE' || !paramsValues?.id)
        ? (clientParams?.id || paramsValues?.id)
        : paramsValues.id;
    const supplierId = id;

    const [formData, setFormData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [errors, setErrors] = useState([]);

    useEffect(() => {
        const loadData = async () => {
            if (!supplierId || supplierId === 'OFFLINE_CACHE') {
                return;
            }
            setLoading(true);
            try {
                const supplier = await getSupplierById(supplierId);
                if (!supplier) {
                    router.replace('/suppliers');
                    return;
                }
                setFormData(supplier);
            } catch (err) {
                console.error("Load Error:", err);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [supplierId, router]);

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
        setIsSaving(true);

        try {
            const dataToUpdate = {
                ...formData,
                name: formData.name.trim(),
                companyName: formData.companyName.trim(),
                phone: formData.phone.trim(),
                email: formData.email.trim(),
                address: formData.address.trim(),
                openingBalance: parseFloat(formData.openingBalance) || 0,
            };

            const result = await updateSupplier(supplierId, dataToUpdate);

            if (!result.success) {
                setErrors(result.errors);
                setIsSaving(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }

            router.push('/suppliers');
        } catch (error) {
            console.error('Update error:', error);
            setErrors([t('errors.save_failed')]);
            setIsSaving(false);
        }
    };

    if (loading || supplierId === 'OFFLINE_CACHE') {
        return (
            <DashboardLayout>
                <div className="p-8 flex items-center justify-center min-h-[400px] flex-col gap-4">
                    <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
                    <p className="text-muted-foreground">System is resolving offline data...</p>
                </div>
            </DashboardLayout>
        );
    }

    if (!formData) {
        return (
            <DashboardLayout>
                <div className="p-8 text-center space-y-4">
                    <p className="text-red-500 font-bold">{t('not_found')}</p>
                    <button onClick={() => router.back()} className="text-primary hover:underline">{t('back')}</button>
                </div>
            </DashboardLayout>
        );
    }

    return (
        <DashboardLayout>
            <div className="max-w-4xl mx-auto" dir={isRTL ? 'rtl' : 'ltr'}>
                <div className="mb-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/20 rounded-lg flex items-center justify-center">
                            <Icons.Edit className="text-primary w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
                            <p className="text-muted-foreground mt-1">{t('subtitle')}</p>
                        </div>
                    </div>
                </div>

                {errors.length > 0 && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6 text-red-400">
                        <ul className="list-disc list-inside space-y-1">
                            {errors.map((error, index) => <li key={index} className="text-sm">{error}</li>)}
                        </ul>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="glass-panel p-6 rounded-2xl space-y-6">
                        <h2 className="text-xl font-bold text-foreground flex items-center gap-2 border-b border-border/20 dark:border-white/5 pb-4">
                            <Icons.Building className="text-primary w-5 h-5" />
                            {t('sections.basic_info')}
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="md:col-span-2">
                                <label className="label-text">{t('form.name_label')}</label>
                                <input type="text" name="name" value={formData.name} onChange={handleChange} className="input-field" required />
                            </div>
                            <div className="md:col-span-2">
                                <label className="label-text">{t('form.company_label')}</label>
                                <input type="text" name="companyName" value={formData.companyName} onChange={handleChange} className="input-field" />
                            </div>
                            <div>
                                <label className="label-text">{t('form.phone_label')}</label>
                                <input type="text" name="phone" value={formData.phone} onChange={handleChange} className="input-field" />
                            </div>
                            <div>
                                <label className="label-text">{t('form.email_label')}</label>
                                <input type="email" name="email" value={formData.email} onChange={handleChange} className="input-field text-left" dir="ltr" />
                            </div>
                            <div className="md:col-span-2">
                                <label className="label-text">{t('form.address_label')}</label>
                                <textarea name="address" value={formData.address} onChange={handleChange} className="input-field min-h-25 py-3 resize-none" />
                            </div>
                        </div>
                    </div>

                    <div className="glass-panel p-6 rounded-2xl space-y-6">
                        <h2 className="text-xl font-bold text-foreground flex items-center gap-2 border-b border-border/20 dark:border-white/5 pb-4">
                            <Icons.Wallet className="text-primary w-5 h-5" />
                            {t('sections.opening_balance')}
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div>
                                <label className="label-text">{t('form.balance_amount_label')}</label>
                                <input type="number" name="openingBalance" value={formData.openingBalance} onChange={handleChange} className="input-field text-right" dir="ltr" />
                            </div>
                            <div>
                                <label className="label-text">{t('form.balance_type_label')}</label>
                                <select name="balanceType" value={formData.balanceType} onChange={handleChange} className="input-field font-bold">
                                    <option value="DEBIT" className="bg-background dark:bg-gray-900 text-red-500 dark:text-red-400">{t('form.balance_type_debit')}</option>
                                    <option value="CREDIT" className="bg-background dark:bg-gray-900 text-green-500 dark:text-green-400">{t('form.balance_type_credit')}</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="glass-panel p-6 rounded-2xl flex items-center justify-between">
                        <div>
                            <h3 className="text-lg font-bold text-foreground">{t('form.status_title')}</h3>
                            <p className="text-sm text-muted-foreground">{t('form.status_description')}</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" name="isActive" checked={formData.isActive} onChange={handleChange} className="sr-only peer" />
                            <div className={`w-14 h-7 bg-muted dark:bg-white/10 rounded-full peer peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-0.5 ${isRTL ? 'after:right-0.5' : 'after:left-0.5'} after:bg-white after:border-border dark:after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary`}></div>
                        </label>
                    </div>

                    <div className="flex items-center gap-4 pt-4">
                        <button type="submit" disabled={isSaving} className="flex-1 py-4 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50">
                            {isSaving ? (
                                <>
                                    <Icons.RefreshCw className="w-6 h-6 animate-spin" />
                                    {t('actions.saving')}
                                </>
                            ) : (
                                <>
                                    <Icons.Check className="w-6 h-6" />
                                    {t('actions.save')}
                                </>
                            )}
                        </button>
                        <button type="button" onClick={() => router.push('/suppliers')} className="px-8 py-4 rounded-xl bg-secondary/80 dark:bg-white/5 text-foreground dark:text-white font-bold border border-border/60 dark:border-white/5 shadow-sm hover:bg-secondary dark:hover:bg-white/10 transition-all">
                            {t('actions.cancel')}
                        </button>
                    </div>
                </form>
            </div>
        </DashboardLayout>
    );
}

