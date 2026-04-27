'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from '@/i18n/navigation';
import Icons from '@/components/Icons';
import { getCustomerById } from '@/app/core/services/customer.service';
import { getSales } from '@/app/core/services/sale.service';
import { getSaleReturns } from '@/app/core/services/saleReturn.service';
import { getCustomerPaymentsByCustomerId } from '@/app/core/services/customerPayment.service';
import { validateCustomerPayment } from '@/app/core/validators/customerPayment.validator';
import { addCustomerPayment } from '@/app/core/services/customerPayment.service';
import { useTranslations, useLocale } from 'next-intl';
import { getRealIdFromUrl, ID_PATTERNS } from '@/app/utils/offlineId';
import { useUser } from '@/app/contexts/UserContext';
import { getAllUsers } from '@/app/utils/users';

export default function CustomerPaymentPage({ params }) {
    const t = useTranslations('CustomerPayment');
    const tb = useTranslations('CustomerDetails');
    const locale = useLocale();
    const isRTL = locale === 'ar';
    const paramsValues = use(params);
    const customerId = getRealIdFromUrl(paramsValues, ID_PATTERNS.customers);
    const router = useRouter();
    const { currentUser } = useUser();
    const [customer, setCustomer] = useState(null);
    const [loading, setLoading] = useState(true);
    const [balanceLoading, setBalanceLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState([]);
    const [success, setSuccess] = useState(false);
    const [netBalance, setNetBalance] = useState(null);
    const [users, setUsers] = useState([]);
    const [assignedUserId, setAssignedUserId] = useState(null);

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
        const loadCustomer = async () => {
            if (!customerId || customerId === 'OFFLINE_CACHE') {
                return;
            }
            try {
                const [data, allUsers] = await Promise.all([
                    getCustomerById(customerId),
                    getAllUsers()
                ]);
                if (data) {
                    setCustomer(data);
                } else {
                    setErrors([t('errors.customer_not_found')]);
                }
                setUsers(allUsers.filter(u => u.isActive));
            } catch (err) {
                console.error(err);
                setErrors([t('errors.load_failed')]);
            } finally {
                setLoading(false);
            }
        };

        if (customerId) {
            loadCustomer();
        }
    }, [customerId, t]);

    useEffect(() => {
        const computeBalance = async () => {
            if (!customerId) {
                setNetBalance(null);
                return;
            }
            setBalanceLoading(true);
            try {
                const [custData, allSales, allReturns, allPayments] = await Promise.all([
                    getCustomerById(customerId),
                    getSales(),
                    getSaleReturns(),
                    getCustomerPaymentsByCustomerId(customerId)
                ]);

                if (!custData) {
                    setNetBalance(null);
                    return;
                }

                const customerSales = allSales.filter(sale => sale.customerId === customerId);
                const customerReturns = (allReturns || []).filter(ret => ret.customerId === customerId);
                const grossSales = customerSales.reduce((sum, s) => sum + (s.grandTotal || 0), 0);
                const totalReturns = customerReturns.reduce((sum, r) => sum + (r.grandTotal || 0), 0);
                const totalSales = grossSales - totalReturns;
                const paidOnInvoices = customerSales.reduce((sum, s) => sum + (s.paidAmount || 0), 0);
                const refundedOnReturns = customerReturns.reduce((sum, r) => sum + (r.refundedAmount || 0), 0);
                const directCollectionsTotal = (allPayments || []).reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
                const totalPaid = (paidOnInvoices - refundedOnReturns) + directCollectionsTotal;
                
                // Include Opening Balance
                const opening = custData.balanceType === 'CREDIT' ? -(custData.openingBalance || 0) : (custData.openingBalance || 0);
                const remaining = opening + totalSales - totalPaid;

                setNetBalance(Math.abs(remaining) < 0.01 ? 0 : remaining);
            } catch (e) {
                setNetBalance(null);
            } finally {
                setBalanceLoading(false);
            }
        };
        computeBalance();
    }, [customerId]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors([]);
        setSuccess(false);

        // Validation
        const validation = validateCustomerPayment({ ...form, customerId });
        if (!validation.isValid) {
            setErrors(validation.errors);
            return;
        }

        setSubmitting(true);

        try {
            const paymentData = {
                customerId,
                customerName: customer.name,
                ...form,
                userId: currentUser?.userId,
                assignedUserId: assignedUserId || currentUser?.userId
            };

            const result = await addCustomerPayment(paymentData);

            if (result.success) {
                setSuccess(true);
                // Redirect after short delay
                setTimeout(() => {
                    router.push(`/customers`); // Or to customer details
                }, 1500);
            } else {
                setErrors([result.error || t('errors.operation_failed')]);
            }
        } catch (err) {
            console.error(err);
            setErrors([t('errors.unexpected')]);
        } finally {
            setSubmitting(false);
        }
    };

    if (loading || customerId === 'OFFLINE_CACHE') {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
                <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
                <p className="text-muted-foreground font-medium italic">System is resolving offline data...</p>
            </div>
        );
    }

    if (!customer) {
        return (
            <div className="p-12 text-center space-y-4">
                <div className="bg-red-500/10 border border-red-500/20 p-6 rounded-[2rem] max-w-md mx-auto">
                    <Icons.AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-4" />
                    <p className="text-red-500 font-bold text-xl">{t('errors.customer_not_found')}</p>
                    <p className="text-sm text-muted-foreground mt-2 font-mono">ID: {customerId}</p>
                </div>
                <button onClick={() => router.back()} className="text-primary hover:underline font-bold transition-all px-8 py-2 bg-primary/10 rounded-full">{t('back')}</button>
            </div>
        );
    }

    const balanceDisplay = balanceLoading || netBalance === null
        ? { text: '—', color: 'text-muted-foreground', label: t('loading') }
        : (netBalance === 0
            ? { text: '0.00 EGP', color: 'text-muted-foreground', label: tb('balance_status.settled') }
            : netBalance > 0
                ? { text: `${Math.abs(netBalance).toLocaleString()} EGP`, color: 'text-red-500 font-bold', label: tb('balance_status.debit') }
                : { text: `${Math.abs(netBalance).toLocaleString()} EGP`, color: 'text-green-500 font-bold', label: tb('balance_status.credit') });

    // Note: Assuming standard debit behavior for Customer. Positive Balance = Debt.

    return (
        <>
            <div className="max-w-4xl mx-auto space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="flex items-center gap-4 mb-8">
                    <button
                        onClick={() => router.back()}
                        className="w-10 h-10 bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 rounded-xl flex items-center justify-center text-muted-foreground transition-colors"
                    >
                        {isRTL ? <Icons.ArrowRight className="w-6 h-6" /> : <Icons.ArrowLeft className="w-6 h-6" />}
                    </button>
                    <div>
                        <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
                        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Customer Info Card */}
                    <div className="md:col-span-1 space-y-4">
                        <div className="bg-card border border-border p-6 rounded-2xl shadow-sm">
                            <div className="w-16 h-16 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mb-4 mx-auto">
                                <Icons.Users className="w-8 h-8" />
                            </div>
                            <h2 className="text-xl font-bold text-foreground text-center mb-1">{customer.name}</h2>
                            <p className="text-sm text-muted-foreground text-center mb-6 font-mono">{customer.phone}</p>

                            <div className="space-y-3 pt-4 border-t border-border/50">
                                <div className="text-center">
                                    <span className="text-xs font-bold text-muted-foreground uppercase block mb-1">{t('customer_info.current_balance')}</span>
                                    <span className={`text-2xl font-black font-mono ${balanceDisplay.color}`}>
                                        {balanceDisplay.text}
                                    </span>
                                    <div className="text-[10px] text-muted-foreground font-bold mt-1">{balanceDisplay.label}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Payment Form */}
                    <div className="md:col-span-2">
                        <div className="bg-card border border-border p-8 rounded-3xl shadow-sm relative overflow-hidden">
                            {/* Success Overlay */}
                            {success && (
                                <div className="absolute inset-0 bg-green-500/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center animate-fade-in">
                                    <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mb-4 shadow-xl animate-bounce">
                                        <Icons.Check className="w-10 h-10 text-green-600" />
                                    </div>
                                    <h3 className="text-2xl font-black text-white">{t('success.title')}</h3>
                                    <p className="text-white/80 mt-2">{t('success.subtitle')}</p>
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-6">
                                {/* Amount Input */}
                                <div>
                                    <label className="block text-sm font-bold text-muted-foreground mb-2">{t('form.amount_label')}</label>
                                    <div className="relative group">
                                        <input
                                            type="number"
                                            step="0.5"
                                            className={`w-full bg-background dark:bg-black/20 border-2 border-border focus:border-green-500 rounded-2xl py-4 ${isRTL ? 'pr-6 pl-20' : 'pl-6 pr-20'} text-3xl font-black text-green-600 dark:text-green-400 font-mono outline-none transition-all group-hover:bg-gray-50 dark:group-hover:bg-black/30 placeholder:text-muted-foreground/50`}
                                            placeholder={t('form.amount_placeholder')}
                                            value={form.amount}
                                            onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                            disabled={submitting}
                                        />
                                        <div className={`absolute ${isRTL ? 'left-6' : 'right-6'} top-1/2 -translate-y-1/2 text-muted-foreground font-bold`}>EGP</div>
                                    </div>
                                </div>

                                {/* Payment Method */}
                                <div>
                                    <label className="block text-sm font-bold text-muted-foreground mb-2">{t('form.payment_method_label')}</label>
                                    <div className="grid grid-cols-3 gap-4">
                                        {[
                                            { id: 'CASH', label: t('form.method_cash'), icon: Icons.Banknote },
                                            { id: 'BANK_TRANSFER', label: t('form.method_bank'), icon: Icons.Building },
                                            { id: 'CHECK', label: t('form.method_check'), icon: Icons.Receipt }
                                        ].map((method) => (
                                            <button
                                                key={method.id}
                                                type="button"
                                                onClick={() => setForm({ ...form, paymentMethod: method.id })}
                                                className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${form.paymentMethod === method.id
                                                    ? 'border-green-500 bg-green-500/10 text-green-600 dark:text-green-400 shadow-lg shadow-green-500/10'
                                                    : 'border-border bg-gray-800 dark:bg-white/5 text-muted-foreground hover:bg-gray-600 dark:hover:bg-white/10'
                                                    }`}
                                            >
                                                <method.icon className={`w-6 h-6 ${form.paymentMethod === method.id ? 'text-green-600 dark:text-green-400' : ''}`} />
                                                <span className="text-xs font-bold">{method.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Assigned User (Admin Only) */}
                                {currentUser?.role === 'admin' && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-bold text-muted-foreground mb-2">{t('form.assigned_user_label') || "المسؤول عن العهدة"}</label>
                                        <select
                                            className="w-full bg-background dark:bg-black/20 border-2 border-border focus:border-green-500 rounded-2xl px-4 py-3 text-sm font-bold text-foreground outline-none transition-all group-hover:bg-gray-50 dark:group-hover:bg-black/30"
                                            value={assignedUserId || ''}
                                            onChange={(e) => setAssignedUserId(e.target.value)}
                                        >
                                            {users.map(u => (
                                                <option key={u.id} value={u.id}>
                                                    {u.name} ({u.role})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {/* Dynamic Fields based on Method */}
                                <div className="rounded-2xl p-4 space-y-4 animate-fade-in">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-muted-foreground mb-1">{t('form.payment_date_label')}</label>
                                            <input
                                                type="date"
                                                className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none cursor-not-allowed opacity-70"
                                                value={form.paymentDate}
                                                readOnly
                                            />
                                        </div>

                                        {/* Bank Fields */}
                                        {form.paymentMethod === 'BANK_TRANSFER' && (
                                            <>
                                                <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                                                    <div>
                                                        <label className="block text-xs font-bold text-muted-foreground mb-1">{t('form.bank_name_label')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-green-500/50"
                                                            placeholder={t('form.bank_name_placeholder')}
                                                            value={form.bankName}
                                                            onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-muted-foreground mb-1">{t('form.transfer_ref_label')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-green-500/50"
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
                                                        <label className="block text-xs font-bold text-muted-foreground mb-1">{t('form.check_number_label')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-green-500/50"
                                                            value={form.checkNumber}
                                                            onChange={(e) => setForm({ ...form, checkNumber: e.target.value })}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-muted-foreground mb-1">{t('form.check_date_label')}</label>
                                                        <input
                                                            type="date"
                                                            className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none cursor-not-allowed opacity-70"
                                                            value={form.checkDate}
                                                            readOnly
                                                        />
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-muted-foreground mb-1">{t('form.notes_label')}</label>
                                        <textarea
                                            className="w-full bg-background dark:bg-black/20 border border-border rounded-xl px-4 py-3 text-foreground outline-none focus:border-green-500/50 min-h-[80px]"
                                            placeholder={t('form.notes_placeholder')}
                                            value={form.notes}
                                            onChange={(e) => setForm({ ...form, notes: e.target.value })}
                                        ></textarea>
                                    </div>
                                </div>

                                {errors.length > 0 && (
                                    <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-xl">
                                        {errors.map((err, i) => (
                                            <div key={i} className="flex items-center gap-2 text-destructive text-sm font-bold">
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
                                    {submitting ? (
                                        <>
                                            <Icons.RefreshCw className="w-6 h-6 animate-spin" />
                                            {t('actions.submitting')}
                                        </>
                                    ) : (
                                        <>
                                            <Icons.Banknote className="w-6 h-6" />
                                            {t('actions.submit')}
                                        </>
                                    )}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

