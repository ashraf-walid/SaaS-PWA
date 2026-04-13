'use client';

/**
 * UsersManagement.jsx
 * ====================
 * Settings section for managing local app users.
 * Visible ONLY to admin role (enforced via ProtectedAction wrapper in settings/page.jsx).
 *
 * Features:
 *  - List all users with role, status, last login
 *  - Add new user (name, username, role, password)
 *  - Edit user (name, role)
 *  - Toggle active/inactive
 *  - Reset password (admin can reset any user's password)
 *  - First-time bootstrap: shows current admin default password warning
 */

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Icons from '@/components/Icons';
import {
    getAllUsers,
    createUser,
    updateUser,
    changePassword,
} from '@/app/utils/users';
import { ROLE_LABELS, ROLES } from '@/app/utils/permissions';
import { logAudit, AUDIT_ACTION, AUDIT_RESOURCE } from '@/app/core/services/auditLog.service';
import { useUser } from '@/app/contexts/UserContext';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { useLocale } from 'next-intl';

// ─── Helpers ────────────────────────────────────────────────────────────────

const ROLE_HUE = { admin: '262', accountant: '210', cashier: '142', warehouse: '25' };
const ROLE_COLOR_CLASS = {
    admin:      'bg-purple-500/15 text-purple-600 dark:text-purple-400',
    accountant: 'bg-blue-500/15   text-blue-600   dark:text-blue-400',
    cashier:    'bg-green-500/15  text-green-600  dark:text-green-400',
    warehouse:  'bg-orange-500/15 text-orange-600 dark:text-orange-400',
};

const getInitials = (name = '') =>
    name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

const EMPTY_FORM = { name: '', username: '', role: ROLES.CASHIER, password: '', confirmPassword: '' };
const EMPTY_PW   = { password: '', confirmPassword: '' };

// ─── Main Component ──────────────────────────────────────────────────────────

export default function UsersManagement() {
    const { currentUser } = useUser();
    const locale = useLocale();
    const dateFnsLocale = locale === 'ar' ? ar : enUS;

    const [users,       setUsers]       = useState([]);
    const [loading,     setLoading]     = useState(true);
    const [error,       setError]       = useState('');
    const [success,     setSuccess]     = useState('');

    // Modals
    const [showAddModal,    setShowAddModal]    = useState(false);
    const [editTarget,      setEditTarget]      = useState(null);   // user obj
    const [pwTarget,        setPwTarget]        = useState(null);   // user obj

    // Forms
    const [addForm,  setAddForm]  = useState(EMPTY_FORM);
    const [editForm, setEditForm] = useState({ name: '', role: '' });
    const [pwForm,   setPwForm]   = useState(EMPTY_PW);

    // Submission states
    const [addLoading,  setAddLoading]  = useState(false);
    const [editLoading, setEditLoading] = useState(false);
    const [pwLoading,   setPwLoading]   = useState(false);

    // Show / hide passwords
    const [showNewPw,  setShowNewPw]  = useState(false);
    const [showCfmPw,  setShowCfmPw]  = useState(false);

    // Auto-clear feedback
    useEffect(() => {
        if (!error && !success) return;
        const t = setTimeout(() => { setError(''); setSuccess(''); }, 4000);
        return () => clearTimeout(t);
    }, [error, success]);

    // ── Load users ───────────────────────────────────────────────
    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const all = await getAllUsers();
            setUsers(all);
        } catch (e) {
            setError('فشل تحميل المستخدمين');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadUsers(); }, [loadUsers]);

    // ── Add user ─────────────────────────────────────────────────
    const handleAddSubmit = async (e) => {
        e.preventDefault();
        if (addForm.password !== addForm.confirmPassword) {
            setError('كلمتا المرور غير متطابقتين');
            return;
        }
        if (addForm.password.length < 6) {
            setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
            return;
        }
        setAddLoading(true);
        setError('');
        try {
            const newUser = await createUser({
                username: addForm.username,
                password: addForm.password,
                name:     addForm.name,
                role:     addForm.role,
            });
            await logAudit(AUDIT_ACTION.CREATE, AUDIT_RESOURCE.USERS, {
                targetUserId: newUser.id,
                targetUsername: newUser.username,
                role: newUser.role,
            });
            setSuccess(`تم إنشاء المستخدم "${addForm.name}" بنجاح`);
            setAddForm(EMPTY_FORM);
            setShowAddModal(false);
            loadUsers();
        } catch (err) {
            setError(err.message || 'فشل إنشاء المستخدم');
        } finally {
            setAddLoading(false);
        }
    };

    // ── Edit user ────────────────────────────────────────────────
    const openEdit = (user) => {
        setEditTarget(user);
        setEditForm({ name: user.name, role: user.role });
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        setEditLoading(true);
        setError('');
        try {
            await updateUser(editTarget.id, { name: editForm.name, role: editForm.role });
            await logAudit(AUDIT_ACTION.EDIT, AUDIT_RESOURCE.USERS, {
                targetUserId: editTarget.id,
                changes: { name: editForm.name, role: editForm.role },
            });
            setSuccess('تم تحديث بيانات المستخدم');
            setEditTarget(null);
            loadUsers();
        } catch (err) {
            setError(err.message || 'فشل تحديث المستخدم');
        } finally {
            setEditLoading(false);
        }
    };

    // ── Toggle active ────────────────────────────────────────────
    const handleToggleActive = async (user) => {
        try {
            await updateUser(user.id, { isActive: !user.isActive });
            await logAudit(
                user.isActive ? AUDIT_ACTION.DEACTIVATE : AUDIT_ACTION.ACTIVATE,
                AUDIT_RESOURCE.USERS,
                { targetUserId: user.id, targetUsername: user.username }
            );
            setSuccess(user.isActive ? `تم تعطيل "${user.name}"` : `تم تفعيل "${user.name}"`);
            loadUsers();
        } catch (err) {
            setError(err.message || 'فشل تغيير حالة المستخدم');
        }
    };

    // ── Reset password ───────────────────────────────────────────
    const openPw = (user) => {
        setPwTarget(user);
        setPwForm(EMPTY_PW);
        setShowNewPw(false);
        setShowCfmPw(false);
    };

    const handlePwSubmit = async (e) => {
        e.preventDefault();
        if (pwForm.password !== pwForm.confirmPassword) {
            setError('كلمتا المرور غير متطابقتين');
            return;
        }
        if (pwForm.password.length < 6) {
            setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
            return;
        }
        setPwLoading(true);
        setError('');
        try {
            await changePassword(pwTarget.id, pwForm.password, null, true); // admin reset
            await logAudit(AUDIT_ACTION.RESET_PW, AUDIT_RESOURCE.USERS, {
                targetUserId: pwTarget.id,
                targetUsername: pwTarget.username,
            });
            setSuccess(`تم إعادة تعيين كلمة مرور "${pwTarget.name}"`);
            setPwTarget(null);
        } catch (err) {
            setError(err.message || 'فشل إعادة تعيين كلمة المرور');
        } finally {
            setPwLoading(false);
        }
    };

    // ─── Render ──────────────────────────────────────────────────────────────

    return (
        <div className="space-y-6 animate-fade-in mt-10">

            {/* Header */}
            <div className="flex items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-primary/15 rounded-xl flex items-center justify-center">
                        <Icons.Users className="text-primary w-6 h-6" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-foreground">إدارة المستخدمين</h2>
                        <p className="text-sm text-muted-foreground">إضافة وتعديل وإدارة صلاحيات المستخدمين</p>
                    </div>
                </div>
                <button
                    id="add-user-btn"
                    onClick={() => { setShowAddModal(true); setAddForm(EMPTY_FORM); }}
                    className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl transition-all shadow-lg shadow-primary/20 active:scale-95 text-sm"
                >
                    <Icons.Plus className="w-4 h-4" />
                    مستخدم جديد
                </button>
            </div>

            {/* Feedback */}
            {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 flex items-center gap-3 text-red-500 animate-fade-in">
                    <Icons.AlertCircle className="w-4 h-4 shrink-0" />
                    <p className="text-sm">{error}</p>
                </div>
            )}
            {success && (
                <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3 flex items-center gap-3 text-green-500 animate-fade-in">
                    <Icons.CheckCircle className="w-4 h-4 shrink-0" />
                    <p className="text-sm">{success}</p>
                </div>
            )}

            {/* Users Table */}
            <div className="bg-secondary/20 rounded-xl overflow-hidden border border-border/50">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-secondary/50 sticky top-0 backdrop-blur-sm">
                            <tr>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">المستخدم</th>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">اسم الدخول</th>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">الدور</th>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">آخر دخول</th>
                                <th className="px-4 py-3 text-start font-semibold text-muted-foreground">الحالة</th>
                                <th className="px-4 py-3 text-end font-semibold text-muted-foreground">إجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="px-4 py-10 text-center">
                                        <div className="flex justify-center">
                                            <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                                        </div>
                                    </td>
                                </tr>
                            ) : users.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-4 py-10 text-center text-muted-foreground">
                                        لا يوجد مستخدمون بعد
                                    </td>
                                </tr>
                            ) : (
                                users.map(user => (
                                    <tr key={user.id} className={`hover:bg-black/5 dark:hover:bg-white/5 transition-colors group ${!user.isActive ? 'opacity-50' : ''}`}>
                                        {/* Avatar + Name */}
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                                                    style={{ background: `hsl(${ROLE_HUE[user.role] || '262'}, 65%, 50%)` }}
                                                >
                                                    {getInitials(user.name)}
                                                </div>
                                                <div>
                                                    <p className="font-semibold text-foreground leading-tight">
                                                        {user.name + " "}
                                                        {user.id === currentUser?.userId && (
                                                            <span className="mr-2 text-[9px] bg-primary/15 text-primary px-1.5 py-0.5 rounded-full font-bold">أنت</span>
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        {/* Username */}
                                        <td className="px-4 py-3 text-muted-foreground font-mono text-xs" dir="ltr">
                                            {user.username}
                                        </td>

                                        {/* Role */}
                                        <td className="px-4 py-3">
                                            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${ROLE_COLOR_CLASS[user.role]}`}>
                                                {ROLE_LABELS[user.role]?.ar || user.role}
                                            </span>
                                        </td>

                                        {/* Last login */}
                                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                                            {user.lastLogin
                                                ? format(user.lastLogin, 'dd MMM yyyy - HH:mm', { locale: dateFnsLocale })
                                                : '—'}
                                        </td>

                                        {/* Status */}
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${user.isActive
                                                ? 'bg-green-500/15 text-green-600 dark:text-green-400'
                                                : 'bg-red-500/15 text-red-500'}`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-green-500' : 'bg-red-500'}`} />
                                                {user.isActive ? 'نشط' : 'معطَّل'}
                                            </span>
                                        </td>

                                        {/* Actions */}
                                        <td className="px-4 py-3">
                                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                {/* Edit */}
                                                <button
                                                    id={`edit-user-${user.id}`}
                                                    onClick={() => openEdit(user)}
                                                    className="p-1.5 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                                                    title="تعديل"
                                                >
                                                    <Icons.Edit className="w-4 h-4" />
                                                </button>

                                                {/* Reset password */}
                                                <button
                                                    id={`reset-pw-${user.id}`}
                                                    onClick={() => openPw(user)}
                                                    className="p-1.5 rounded-lg hover:bg-amber-500/10 text-muted-foreground hover:text-amber-500 transition-colors"
                                                    title="إعادة تعيين كلمة المرور"
                                                >
                                                    <Icons.Key className="w-4 h-4" />
                                                </button>

                                                {/* Toggle active — can't deactivate self */}
                                                {user.id !== currentUser?.userId && (
                                                    <button
                                                        id={`toggle-user-${user.id}`}
                                                        onClick={() => handleToggleActive(user)}
                                                        className={`p-1.5 rounded-lg transition-colors ${user.isActive
                                                            ? 'hover:bg-red-500/10 text-muted-foreground hover:text-red-500'
                                                            : 'hover:bg-green-500/10 text-muted-foreground hover:text-green-500'}`}
                                                        title={user.isActive ? 'تعطيل' : 'تفعيل'}
                                                    >
                                                        {user.isActive
                                                            ? <Icons.UserX className="w-4 h-4" />
                                                            : <Icons.UserCheck className="w-4 h-4" />}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Role legend */}
            <div className="flex flex-wrap gap-3 pt-2">
                {Object.entries(ROLE_LABELS).map(([key, val]) => (
                    <span key={key} className={`text-xs font-semibold px-3 py-1 rounded-full ${ROLE_COLOR_CLASS[key]}`}>
                        {val.ar}
                    </span>
                ))}
            </div>

            {/* ── ADD USER MODAL ───────────────────────────────────────── */}
            {showAddModal && (
                <Modal title="إضافة مستخدم جديد" onClose={() => setShowAddModal(false)}>
                    <form onSubmit={handleAddSubmit} className="space-y-4">
                        <FormField label="الاسم الكامل">
                            <input
                                className="input-field"
                                required
                                placeholder="أحمد محمد"
                                value={addForm.name}
                                onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))}
                            />
                        </FormField>

                        <FormField label="اسم الدخول (بالإنجليزية)">
                            <input
                                className="input-field"
                                required
                                dir="ltr"
                                placeholder="ahmed"
                                value={addForm.username}
                                onChange={e => setAddForm(f => ({ ...f, username: e.target.value.toLowerCase().replace(/\s/g, '') }))}
                            />
                        </FormField>

                        <FormField label="الدور">
                            <select
                                className="input-field dark:bg-gray-900 dark:text-white"
                                value={addForm.role}
                                onChange={e => setAddForm(f => ({ ...f, role: e.target.value }))}
                            >
                                {Object.entries(ROLE_LABELS).filter(([k]) => k !== ROLES.ADMIN).map(([key, val]) => (
                                    <option key={key} value={key} className="dark:bg-gray-900">{val.ar}</option>
                                ))}
                                <option value={ROLES.ADMIN} className="dark:bg-gray-900">مدير</option>
                            </select>
                        </FormField>

                        <FormField label="كلمة المرور">
                            <PasswordInput
                                value={addForm.password}
                                onChange={v => setAddForm(f => ({ ...f, password: v }))}
                                placeholder="6 أحرف على الأقل"
                            />
                        </FormField>

                        <FormField label="تأكيد كلمة المرور">
                            <PasswordInput
                                value={addForm.confirmPassword}
                                onChange={v => setAddForm(f => ({ ...f, confirmPassword: v }))}
                                placeholder="أعد إدخال كلمة المرور"
                            />
                        </FormField>

                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowAddModal(false)}
                                className="flex-1 py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-secondary/50 transition-colors font-medium text-sm"
                            >
                                إلغاء
                            </button>
                            <button
                                type="submit"
                                disabled={addLoading}
                                className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold transition-all shadow-lg shadow-primary/20 disabled:opacity-50 text-sm flex items-center justify-center gap-2"
                            >
                                {addLoading ? <Icons.RefreshCw className="w-4 h-4 animate-spin" /> : <Icons.Plus className="w-4 h-4" />}
                                إنشاء
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* ── EDIT USER MODAL ──────────────────────────────────────── */}
            {editTarget && (
                <Modal title={`تعديل: ${editTarget.name}`} onClose={() => setEditTarget(null)}>
                    <form onSubmit={handleEditSubmit} className="space-y-4">
                        <FormField label="الاسم الكامل">
                            <input
                                className="input-field"
                                required
                                value={editForm.name}
                                onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                            />
                        </FormField>

                        <FormField label="الدور">
                            <select
                                className="input-field dark:bg-gray-900 dark:text-white"
                                value={editForm.role}
                                onChange={e => setEditForm(f => ({ ...f, role: e.target.value }))}
                                disabled={editTarget.id === currentUser?.userId}
                            >
                                {Object.entries(ROLE_LABELS).map(([key, val]) => (
                                    <option key={key} value={key} className="dark:bg-gray-900">{val.ar}</option>
                                ))}
                            </select>
                            {editTarget.id === currentUser?.userId && (
                                <p className="text-xs text-muted-foreground mt-1">لا يمكنك تغيير دورك الحالي</p>
                            )}
                        </FormField>

                        <div className="flex gap-3 pt-2">
                            <button type="button" onClick={() => setEditTarget(null)}
                                className="flex-1 py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-secondary/50 transition-colors font-medium text-sm">
                                إلغاء
                            </button>
                            <button type="submit" disabled={editLoading}
                                className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold transition-all shadow-lg shadow-primary/20 disabled:opacity-50 text-sm flex items-center justify-center gap-2">
                                {editLoading ? <Icons.RefreshCw className="w-4 h-4 animate-spin" /> : <Icons.Check className="w-4 h-4" />}
                                حفظ
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* ── RESET PASSWORD MODAL ─────────────────────────────────── */}
            {pwTarget && (
                <Modal title={`إعادة تعيين كلمة مرور: ${pwTarget.name}`} onClose={() => setPwTarget(null)}>
                    <form onSubmit={handlePwSubmit} className="space-y-4">
                        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 text-sm text-amber-600 dark:text-amber-400">
                            ستُحدَّث كلمة المرور فوراً وسيحتاج المستخدم لاستخدامها عند دخوله القادم.
                        </div>

                        <FormField label="كلمة المرور الجديدة">
                            <PasswordInput
                                value={pwForm.password}
                                onChange={v => setPwForm(f => ({ ...f, password: v }))}
                                show={showNewPw}
                                onToggleShow={() => setShowNewPw(s => !s)}
                                placeholder="6 أحرف على الأقل"
                            />
                        </FormField>

                        <FormField label="تأكيد كلمة المرور">
                            <PasswordInput
                                value={pwForm.confirmPassword}
                                onChange={v => setPwForm(f => ({ ...f, confirmPassword: v }))}
                                show={showCfmPw}
                                onToggleShow={() => setShowCfmPw(s => !s)}
                                placeholder="أعد إدخال كلمة المرور"
                            />
                        </FormField>

                        <div className="flex gap-3 pt-2">
                            <button type="button" onClick={() => setPwTarget(null)}
                                className="flex-1 py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-secondary/50 transition-colors font-medium text-sm">
                                إلغاء
                            </button>
                            <button type="submit" disabled={pwLoading}
                                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-bold transition-all disabled:opacity-50 text-sm flex items-center justify-center gap-2">
                                {pwLoading ? <Icons.RefreshCw className="w-4 h-4 animate-spin" /> : <Icons.Key className="w-4 h-4" />}
                                تحديث
                            </button>
                        </div>
                    </form>
                </Modal>
            )}
        </div>
    );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function Modal({ title, onClose, children }) {
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    if (!mounted) return null;

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-background w-full max-w-md rounded-2xl shadow-2xl border border-border overflow-hidden animate-scale-in">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-border bg-secondary/20">
                    <h3 className="font-bold text-lg text-foreground">{title}</h3>
                    <button
                        onClick={onClose}
                        className="p-1.5 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 rounded-xl transition-colors text-muted-foreground"
                    >
                        <Icons.X className="w-5 h-5" />
                    </button>
                </div>
                {/* Body */}
                <div className="p-5">{children}</div>
            </div>
        </div>,
        document.body
    );
}

function FormField({ label, children }) {
    return (
        <div>
            <label className="label-text">{label}</label>
            {children}
        </div>
    );
}

function PasswordInput({ value, onChange, show, onToggleShow, placeholder }) {
    const [localShow, setLocalShow] = useState(false);
    const visible = show !== undefined ? show : localShow;
    const toggle  = onToggleShow || (() => setLocalShow(s => !s));

    return (
        <div className="relative">
            <input
                type={visible ? 'text' : 'password'}
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
                className="input-field pr-12 font-mono tracking-wider"
                required
                minLength={6}
            />
            <button type="button" onClick={toggle}
                className="absolute top-1/2 -translate-y-1/2 left-3 text-muted-foreground hover:text-foreground transition-colors"
                tabIndex={-1}>
                {visible
                    ? <Icons.EyeOff className="w-4 h-4" />
                    : <Icons.Eye className="w-4 h-4" />}
            </button>
        </div>
    );
}
