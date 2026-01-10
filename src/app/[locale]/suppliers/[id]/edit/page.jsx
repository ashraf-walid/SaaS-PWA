// src/app/suppliers/[id]/edit/page.jsx

'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Icons from '@/components/Icons';
import { getSupplierById, updateSupplier } from "@/app/core/services/supplier.service";
import DashboardLayout from '@/app/components/DashboardLayout';

export default function EditSupplierPage({ params }) {
    const router = useRouter();
    const { id: supplierId } = use(params);

    const [formData, setFormData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [errors, setErrors] = useState([]);

    useEffect(() => {
        const loadData = async () => {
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
            setErrors(['حدث خطأ أثناء حفظ البيانات.']);
            setIsSaving(false);
        }
    };

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px]">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
                </div>
            </DashboardLayout>
        );
    }

    if (!formData) return null;

    return (
        <DashboardLayout>
            <div className="max-w-4xl mx-auto" dir="rtl">
                <div className="mb-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/20 rounded-lg flex items-center justify-center">
                            <Icons.Edit className="text-primary w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white">تعديل بيانات المورد</h1>
                            <p className="text-gray-400 mt-1">تحديث معلومات التواصل والحساب المالي للمورد</p>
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
                    <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-6">
                        <h2 className="text-xl font-bold text-white flex items-center gap-2 border-b border-white/5 pb-4">
                            <Icons.Building className="text-primary w-5 h-5" />
                            المعلومات الأساسية
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="md:col-span-2">
                                <label className="label-text">اسم المورد *</label>
                                <input type="text" name="name" value={formData.name} onChange={handleChange} className="input-field" required />
                            </div>
                            <div className="md:col-span-2">
                                <label className="label-text">اسم الشركة / المصنع</label>
                                <input type="text" name="companyName" value={formData.companyName} onChange={handleChange} className="input-field" />
                            </div>
                            <div>
                                <label className="label-text">رقم الهاتف</label>
                                <input type="text" name="phone" value={formData.phone} onChange={handleChange} className="input-field" />
                            </div>
                            <div>
                                <label className="label-text">البريد الإلكتروني</label>
                                <input type="email" name="email" value={formData.email} onChange={handleChange} className="input-field text-left" dir="ltr" />
                            </div>
                            <div className="md:col-span-2">
                                <label className="label-text">العنوان</label>
                                <textarea name="address" value={formData.address} onChange={handleChange} className="input-field min-h-[100px] py-3 resize-none" />
                            </div>
                        </div>
                    </div>

                    <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-6">
                        <h2 className="text-xl font-bold text-white flex items-center gap-2 border-b border-white/5 pb-4">
                            <Icons.Wallet className="text-primary w-5 h-5" />
                            الرصيد الافتتاحي
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div>
                                <label className="label-text">قيمة الرصيد</label>
                                <input type="number" name="openingBalance" value={formData.openingBalance} onChange={handleChange} className="input-field text-right" dir="ltr" />
                            </div>
                            <div>
                                <label className="label-text">نوع الرصيد</label>
                                <select name="balanceType" value={formData.balanceType} onChange={handleChange} className="input-field font-bold">
                                    <option value="DEBIT" className="bg-gray-900 text-red-400">لك فلوس عنده (مدين - لنا لديه)</option>
                                    <option value="CREDIT" className="bg-gray-900 text-green-400">عليك فلوس له (دائن - له مستحقات مالية)</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="glass-panel p-6 rounded-2xl border border-white/10 flex items-center justify-between">
                        <div>
                            <h3 className="text-lg font-bold text-white">حالة المورد</h3>
                            <p className="text-sm text-gray-400">تعطيل المورد يمنع ظهوره في عمليات الشراء</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" name="isActive" checked={formData.isActive} onChange={handleChange} className="sr-only peer" />
                            <div className="w-14 h-7 bg-white/10 rounded-full peer peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                    </div>

                    <div className="flex items-center gap-4 pt-4">
                        <button type="submit" disabled={isSaving} className="flex-1 py-4 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50">
                            {isSaving ? <Icons.RefreshCw className="w-6 h-6 animate-spin" /> : <> <Icons.Check className="w-6 h-6" /> حفظ التعديلات </>}
                        </button>
                        <button type="button" onClick={() => router.push('/suppliers')} className="px-8 py-4 rounded-xl bg-white/5 text-gray-300 hover:text-white font-bold border border-white/5">إلغاء</button>
                    </div>
                </form>
            </div>
        </DashboardLayout>
    );
}
