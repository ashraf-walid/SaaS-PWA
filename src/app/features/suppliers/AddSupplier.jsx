// src/app/features/suppliers/AddSupplier.jsx

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Icons from '@/components/Icons';
import { addSupplier } from "@/app/core/services/supplier.service";

export default function AddSupplier() {
    const router = useRouter();
    const [formData, setFormData] = useState({
        name: '',
        companyName: '',
        phone: '',
        email: '',
        address: '',
        openingBalance: '',
        balanceType: 'DEBIT', // DEBIT (له) / CREDIT (عليه)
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
            setErrors(['حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.']);
            setIsSubmitting(false);
        }
    };

    const handleCancel = () => {
        router.back();
    };

    return (
        <div className="max-w-4xl mx-auto" dir="rtl">
            {/* Header */}
            <div className="mb-6">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 bg-primary/20 rounded-lg flex items-center justify-center">
                        <Icons.Factory className="text-primary w-6 h-6" />
                    </div>
                    <h1 className="text-3xl font-bold text-white">إضافة مورد جديد</h1>
                </div>
                <p className="text-gray-400 mr-13">قم بتسجيل بيانات المورد الجديد وتحديد المديونية السابقة</p>
            </div>

            {/* Error Display */}
            {errors.length > 0 && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6">
                    <div className="flex items-start gap-3">
                        <span className="text-2xl">⚠️</span>
                        <div className="flex-1">
                            <h3 className="font-bold text-red-400 mb-2">يوجد أخطاء في النموذج</h3>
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
                    <h2 className="text-xl font-bold text-white flex items-center gap-2 border-b border-white/5 pb-4">
                        <Icons.Building className="text-primary w-5 h-5" />
                        معلومات المورد
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="md:col-span-2">
                            <label className="label-text">اسم المورد (أو المسؤول) *</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="مثال: م/ أحمد علي"
                                    className="input-field pr-10"
                                    required
                                />
                                <Icons.User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className="label-text">اسم الشركة / المصنع</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="companyName"
                                    value={formData.companyName}
                                    onChange={handleChange}
                                    placeholder="مثال: شركة الهدى للاستيراد"
                                    className="input-field pr-10"
                                />
                                <Icons.Factory className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
                            </div>
                        </div>

                        <div>
                            <label className="label-text">رقم الهاتف</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder="01xxxxxxxxx"
                                    className="input-field"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="label-text">البريد الإلكتروني</label>
                            <div className="relative">
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="supplier@example.com"
                                    className="input-field text-left font-mono"
                                    dir="ltr"
                                />
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className="label-text">العنوان</label>
                            <textarea
                                name="address"
                                value={formData.address}
                                onChange={handleChange}
                                placeholder="أدخل عنوان المورد بالتفصيل..."
                                className="input-field min-h-[100px] py-3 resize-none"
                            />
                        </div>
                    </div>
                </div>

                {/* Financial Info */}
                <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-6">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2 border-b border-white/5 pb-4">
                        <Icons.Wallet className="text-primary w-5 h-5" />
                        الرصيد الافتتاحي
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div>
                            <label className="label-text">قيمة الرصيد</label>
                            <div className="relative">
                                <input
                                    type="number"
                                    name="openingBalance"
                                    value={formData.openingBalance}
                                    onChange={handleChange}
                                    placeholder="0"
                                    step="1"
                                    min="0"
                                    className="input-field text-right font-mono"
                                    dir="ltr"
                                />
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">EGP</span>
                            </div>
                        </div>

                        <div>
                            <label className="label-text">نوع الرصيد</label>
                            <select
                                name="balanceType"
                                value={formData.balanceType}
                                onChange={handleChange}
                                className="input-field font-bold"
                            >
                                <option value="DEBIT" className="bg-gray-900 text-red-400">رصيد له (مدين - لنا لديه)</option>
                                <option value="CREDIT" className="bg-gray-900 text-green-400">رصيد عليه (دائن - له عندنا)</option>
                            </select>
                            <p className="text-xs text-gray-500 mt-2 px-1">
                                {formData.balanceType === 'DEBIT'
                                    ? 'المورد يبدأ بمديونية لصالحنا (نحن نطالبه بهذا المبلغ)'
                                    : 'المورد يطالبنا بهذا المبلغ كمديونية سابقة له علينا'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Status Toggle */}
                <div className="glass-panel p-6 rounded-2xl border border-white/10 flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-bold text-white">حالة المورد</h3>
                        <p className="text-sm text-gray-400">الموردون المعطلون لا يظهرون في طلبات الشراء</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input
                            type="checkbox"
                            name="isActive"
                            checked={formData.isActive}
                            onChange={handleChange}
                            className="sr-only peer"
                        />
                        <div className="w-14 h-7 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary shadow-lg"></div>
                    </label>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-4 justify-end pt-4">
                    <button
                        type="button"
                        onClick={handleCancel}
                        disabled={isSubmitting}
                        className="px-8 py-3 rounded-xl text-gray-300 hover:text-white hover:bg-white/5 transition-colors font-bold disabled:opacity-50"
                    >
                        إلغاء
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="px-10 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2 disabled:opacity-50 group active:scale-95"
                    >
                        {isSubmitting ? (
                            <>
                                <Icons.RefreshCw className="w-5 h-5 animate-spin" />
                                جاري الحفظ...
                            </>
                        ) : (
                            <>
                                <Icons.Check className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                حفظ المورد
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
}
