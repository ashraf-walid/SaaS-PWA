'use client';

import { useState, useEffect } from 'react';
import { getAllUsers } from '@/app/utils/users';
import { ROLES, ROLE_LABELS, PERMISSIONS } from '@/app/utils/permissions';
import Icons from '@/components/Icons';
import { useTranslations } from 'next-intl';

export default function PermissionsMatrix() {
    const t = useTranslations('Settings.permissions');
    const ct = useTranslations('Common');
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const load = async () => {
            const all = await getAllUsers();
            setUsers(all);
            setLoading(false);
        };
        load();
    }, []);

    const resources = [
        { key: 'sales', icon: <Icons.ShoppingCart className="w-4 h-4" /> },
        { key: 'purchases', icon: <Icons.Truck className="w-4 h-4" /> },
        { key: 'items', icon: <Icons.List className="w-4 h-4" /> },
        { key: 'customers', icon: <Icons.Users className="w-4 h-4" /> },
        { key: 'suppliers', icon: <Icons.Truck className="w-4 h-4" /> },
        { key: 'treasury', icon: <Icons.Wallet className="w-4 h-4" /> },
        { key: 'expenses', icon: <Icons.Receipt className="w-4 h-4" /> },
        { key: 'reports', icon: <Icons.BarChart3 className="w-4 h-4" /> },
        { key: 'settings', icon: <Icons.Settings className="w-4 h-4" /> },
    ];

    const specials = [
        { key: 'edit', resource: 'items', label: 'تعديل أصناف', icon: <Icons.Edit className="w-3 h-3" /> },
        { key: 'view_cost', resource: 'items', label: 'رؤية التكلفة', icon: <Icons.Eye className="w-3 h-3" /> },
        { key: 'edit_cost', resource: 'items', label: 'تغيير التكلفة', icon: <Icons.Key className="w-3 h-3" /> },
    ];

    if (loading) return (
        <div className="flex justify-center p-10">
            <Icons.RefreshCw className="w-8 h-8 animate-spin text-primary/40" />
        </div>
    );

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4 mb-2">
                <div className="w-10 h-10 bg-blue-500/15 rounded-xl flex items-center justify-center">
                    <Icons.ShieldAlert className="text-blue-500 w-5 h-5" />
                </div>
                <div>
                    <h2 className="text-xl font-bold text-foreground">نظرة عامة على الصلاحيات</h2>
                    <p className="text-xs text-muted-foreground">توضيح ما يمكن لكل مستخدم القيام به بناءً على دوره</p>
                </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-border/50 bg-background/50 backdrop-blur-sm">
                <table className="w-full text-xs text-start rtl">
                    <thead className="bg-secondary/50 border-b border-border/50 font-black uppercase text-muted-foreground">
                        <tr>
                            <th className="px-4 py-4 text-start font-bold whitespace-nowrap bg-secondary/30 sticky right-0 z-10">المستخدم / الدور</th>
                            <th className="bg-border/20 w-px p-0"></th>
                            {resources.map(res => (
                                <th key={res.key} className="px-4 py-4 text-center font-bold whitespace-nowrap min-w-24">
                                    <div className="flex flex-col items-center gap-1">
                                        {res.icon}
                                        <span>{ct(res.key) || res.key}</span>
                                    </div>
                                </th>
                            ))}
                            <th className="bg-border/20 w-px p-0 px-2 opacity-50">|</th>
                            {specials.map(sp => (
                                <th key={sp.key} className="px-4 py-4 text-center font-bold whitespace-nowrap min-w-24 text-primary/70 bg-primary/5">
                                    <div className="flex flex-col items-center gap-1">
                                        {sp.icon}
                                        <span>{sp.label}</span>
                                    </div>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border/30">
                        {users.map(user => {
                            const userPerms = PERMISSIONS[user.role] || {};
                            return (
                                <tr key={user.id} className="hover:bg-primary/5 transition-colors group">
                                    <td className="px-4 py-4 bg-background/80 backdrop-blur-md sticky right-0 z-10 border-l border-border/20">
                                        <div className="flex flex-col">
                                            <span className="font-bold text-foreground text-sm">{user.name}</span>
                                            <span className="text-[10px] text-muted-foreground opacity-60 uppercase font-black">{ROLE_LABELS[user.role]?.ar}</span>
                                        </div>
                                    </td>
                                    <td className="bg-border/10 w-px p-0"></td>
                                    {resources.map(res => {
                                        const actions = userPerms[res.key] || [];
                                        const hasAccess = actions.length > 0;
                                        const isAll = (actions.includes('delete') && actions.includes('edit')) || user.role === 'admin';
                                        
                                        return (
                                            <td key={res.key} className="px-4 py-4 text-center">
                                                <div className="flex flex-col items-center justify-center gap-1">
                                                    {hasAccess ? (
                                                        <>
                                                            <div className="w-6 h-6 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500 border border-emerald-500/20">
                                                                <Icons.Check className="w-3 h-3" />
                                                            </div>
                                                            <span className="text-[9px] font-bold text-emerald-600/70">
                                                                {isAll ? 'كامل' : 'محدود'}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <div className="w-6 h-6 rounded-full bg-rose-500/5 flex items-center justify-center text-rose-500/30">
                                                            <Icons.X className="w-3 h-3" />
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        );
                                    })}
                                    <td className="bg-border/10 w-px p-0"></td>
                                    {specials.map(sp => {
                                        const rolePerms = PERMISSIONS[user.role]?.[sp.resource] || [];
                                        const hasSpec = rolePerms.includes(sp.key) || user.role === 'admin';

                                        return (
                                            <td key={sp.key} className="px-4 py-4 text-center bg-primary/2">
                                                <div className="flex flex-col items-center justify-center">
                                                    {hasSpec ? (
                                                        <Icons.CheckCircle className="w-4 h-4 text-primary shadow-sm" />
                                                    ) : (
                                                        <Icons.X className="w-3 h-3 text-muted-foreground/20" />
                                                    )}
                                                </div>
                                            </td>
                                        );
                                    })}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Explanation Legend */}
            <div className="flex flex-wrap gap-6 mt-4 p-4 rounded-xl bg-muted/20 border border-border/50 text-[10px]">
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
                        <Icons.Check className="w-2 h-2" />
                    </div>
                    <span className="text-muted-foreground font-medium">يستطيع الوصول / القيام بالعمليات</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-rose-500/5 flex items-center justify-center text-rose-500/30">
                        <Icons.X className="w-2 h-2" />
                    </div>
                    <span className="text-muted-foreground font-medium">لا يملك صلاحية الوصول</span>
                </div>
                <div className="flex items-center gap-2 ml-auto">
                    <Icons.CheckCircle className="w-3 h-3 text-primary" />
                    <span className="text-primary font-bold italic">صلاحيات تفصيلية (مثل التكلفة والتعديل)</span>
                </div>
            </div>
        </div>
    );
}
