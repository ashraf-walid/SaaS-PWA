// src/app/customers/[id]/edit/page.jsx

'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { getCustomerById, updateCustomer } from "@/app/core/services/customer.service";
import DashboardLayout from '@/app/components/DashboardLayout';
import { useTranslations, useLocale } from 'next-intl';

import { useParams } from 'next/navigation';

export default function EditCustomerPage({ params }) {
    const t = useTranslations('EditCustomer');
    const locale = useLocale();
    const isRTL = locale === 'ar';
    const router = useRouter();

    const paramsValues = use(params);
    const clientParams = useParams();
    const id = (paramsValues?.id === 'OFFLINE_CACHE' || !paramsValues?.id)
        ? (clientParams?.id || paramsValues?.id)
        : paramsValues.id;
    const customerId = id;

    const [formData, setFormData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [errors, setErrors] = useState([]);

    useEffect(() => {
        const loadCustomer = async () => {
            if (!customerId || customerId === 'OFFLINE_CACHE') {
                return;
            }
            setLoading(true);
            try {
                const customer = await getCustomerById(customerId);
                if (!customer) {
                    router.replace('/customers');
                    return;
                }
                setFormData(customer);
            } catch (err) {
                console.error("Load Error:", err);
            } finally {
                setLoading(false);
            }
        };

        loadCustomer();
    }, [customerId, router]);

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
                phone: formData.phone.trim(),
                email: formData.email.trim(),
                address: formData.address.trim(),
                openingBalance: parseFloat(formData.openingBalance) || 0,
            };

            const result = await updateCustomer(customerId, dataToUpdate);

            if (!result.success) {
                setErrors(result.errors);
                setIsSaving(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }

            // Success
            router.push('/customers');
        } catch (error) {
            console.error('Update error:', error);
            setErrors([t('errors.save_failed')]);
            setIsSaving(false);
        }
    };

    if (loading || customerId === 'OFFLINE_CACHE') {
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
                {/* Header */}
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

                {/* Error Display */}
                {errors.length > 0 && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6">
                        <div className="flex items-start gap-3">
                            <span className="text-2xl">⚠️</span>
                            <div className="flex-1">
                                <h3 className="font-bold text-red-400 mb-2">{t('errors.title')}</h3>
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
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-6">
                        <h2 className="text-xl font-bold text-foreground flex items-center gap-2 border-b border-border/20 dark:border-white/5 pb-4">
                            <Icons.User className="text-primary w-5 h-5" />
                            {t('section_basic')}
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
                                        className={`input-field ${isRTL ? 'pr-10' : 'pl-10'}`}
                                        required
                                    />
                                    <Icons.User className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground`} />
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
                                        className={`input-field ${isRTL ? 'pr-10' : 'pl-10'}`}
                                    />
                                    <Icons.Phone className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground size-4`} />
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
                                        className={`input-field ${isRTL ? 'text-left pr-10' : 'text-left pl-10'}`}
                                        dir="ltr"
                                    />
                                    <Icons.Email className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-muted-foreground size-4`} />
                                </div>
                            </div>

                            <div className="md:col-span-2">
                                <label className="label-text">{t('form.address_label')}</label>
                                <textarea
                                    name="address"
                                    value={formData.address}
                                    onChange={handleChange}
                                    placeholder={t('form.address_placeholder')}
                                    className="input-field min-h-[100px] py-3 resize-none"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Financial Info */}
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-6">
                        <h2 className="text-xl font-bold text-foreground flex items-center gap-2 border-b border-border/20 dark:border-white/5 pb-4">
                            <Icons.Wallet className="text-primary w-5 h-5" />
                            {t('section_financial')}
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div>
                                <label className="label-text">{t('form.balance_value_label')}</label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        name="openingBalance"
                                        value={formData.openingBalance}
                                        onChange={handleChange}
                                        placeholder="0.00"
                                        step="0.5"
                                        min="0"
                                        className="input-field pl-16 text-left font-mono"
                                        dir="rtl"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">EGP</span>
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
                                    <option value="DEBIT" className="bg-gray-900 text-red-400">{t('form.balance_type_debit')}</option>
                                    <option value="CREDIT" className="bg-gray-900 text-green-400">{t('form.balance_type_credit')}</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Status Toggle */}
                    <div className="glass-panel p-6 rounded-2xl border border-border/80 dark:border-white/10 flex items-center justify-between">
                        <div>
                            <h3 className="text-lg font-bold text-foreground">{t('section_status')}</h3>
                            <p className="text-sm text-muted-foreground">{t('form.status_desc')}</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                name="isActive"
                                checked={formData.isActive}
                                onChange={handleChange}
                                className="sr-only peer"
                            />
                            <div className={`w-14 h-7 bg-muted dark:bg-white/10 peer-focus:outline-none rounded-full peer ${isRTL ? 'peer-checked:after:-translate-x-full' : 'peer-checked:after:translate-x-full'} peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 ${isRTL ? 'after:right-0.5' : 'after:left-0.5'} after:bg-white after:border-border dark:after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary shadow-lg`}></div>
                        </label>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-4 pt-4">
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="flex-1 py-4 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/25 flex items-center justify-center gap-2 disabled:opacity-50 group"
                        >
                            {isSaving ? (
                                <>
                                    <Icons.RefreshCw className="w-6 h-6 animate-spin" />
                                    {t('actions.saving')}
                                </>
                            ) : (
                                <>
                                    <Icons.Check className="w-6 h-6 group-hover:scale-110 transition-transform" />
                                    {t('actions.save')}
                                </>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => router.push('/customers')}
                            className="px-8 py-4 rounded-xl bg-secondary/80 dark:bg-white/5 text-foreground hover:bg-secondary dark:hover:bg-white/10 transition-all font-bold border border-border/60 dark:border-white/5"
                        >
                            {t('actions.cancel')}
                        </button>
                    </div>
                </form>
            </div>
        </DashboardLayout>
    );
}

