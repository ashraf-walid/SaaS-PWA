'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getAllLocations, addLocation, updateLocation, deleteLocation, setDefaultLocation, getDefaultLocationId } from '@/app/core/services/location.service';

export default function LocationsPage() {
    const router = useRouter();
    const [locations, setLocations] = useState([]);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [activeMenuId, setActiveMenuId] = useState(null);
    const [defaultLocId, setDefaultLocId] = useState(null);
    const [editingLocation, setEditingLocation] = useState(null);
    const [newLocation, setNewLocation] = useState({ name: '', type: 'STORE' });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadLocations();
    }, []);

    const loadLocations = async () => {
        setLoading(true);
        const [data, defId] = await Promise.all([
            getAllLocations(),
            getDefaultLocationId()
        ]);
        setLocations(data);
        setDefaultLocId(defId);
        setLoading(false);
    };

    const handleAddLocation = async (e) => {
        e.preventDefault();
        const result = await addLocation(newLocation);
        if (result.success) {
            setNewLocation({ name: '', type: 'STORE' });
            setIsAddModalOpen(false);
            loadLocations();
        } else {
            alert(result.errors.join('\n'));
        }
    };

    const handleToggleActive = async (loc) => {
        const result = await updateLocation(loc.id, { isActive: !loc.isActive });
        if (result.success) {
            setActiveMenuId(null);
            loadLocations();
        }
    };

    const handleSetDefault = async (id) => {
        const result = await setDefaultLocation(id);
        if (result.success) {
            setActiveMenuId(null);
            loadLocations();
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('هل أنت متأكد من حذف هذا المخزن نهائياً؟')) return;
        const result = await deleteLocation(id);
        if (result.success) {
            setActiveMenuId(null);
            loadLocations();
        } else {
            alert(result.errors.join('\n'));
        }
    };

    const handleEdit = (loc) => {
        setEditingLocation({ ...loc });
        setIsEditModalOpen(true);
        setActiveMenuId(null);
    };

    const handleUpdateLocation = async (e) => {
        e.preventDefault();
        const result = await updateLocation(editingLocation.id, {
            name: editingLocation.name,
            type: editingLocation.type
        });
        if (result.success) {
            setIsEditModalOpen(false);
            loadLocations();
        } else {
            alert(result.errors.join('\n'));
        }
    };

    return (
        <DashboardLayout>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                            <Icons.MapPin className="text-primary w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-foreground">إدارة المخازن</h1>
                            <p className="text-sm text-muted-foreground">إجمالي المواقع المسجلة: {locations.length}</p>
                        </div>
                    </div>

                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-6 py-3 bg-primary hover:bg-primary/90 text-foreground rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2"
                    >
                        <Icons.Plus className="w-5 h-5" />
                        إضافة مخزن / محل
                    </button>
                </div>

                {/* Locations Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {loading ? (
                        <p className="text-muted-foreground">جاري التحميل...</p>
                    ) : locations.length === 0 ? (
                        <div className="col-span-full py-20 text-center bg-secondary/20 dark:bg-white/5 border border-dashed border-border/50 dark:border-white/10 rounded-2xl">
                            <Icons.MapPin className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
                            <p className="text-muted-foreground">لا توجد مخازن مضافة بعد</p>
                        </div>
                    ) : (
                        locations.map(loc => (
                            <div key={loc.id} className={`bg-secondary/20 dark:bg-white/5 border p-6 rounded-2xl transition-all group relative ${loc.isActive ? 'border-border/50 dark:border-white/10 hover:border-primary/30' : 'border-red-500/20 opacity-75'}`}>
                                <div className="flex items-start justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <div className={`p-3 rounded-xl ${loc.type === 'STORE' ? 'bg-blue-500/10 text-blue-400' : 'bg-orange-500/10 text-orange-400'}`}>
                                            {loc.type === 'STORE' ? '🏪 محل' : '🏗️ مخزن'}
                                        </div>
                                        {defaultLocId === loc.id && (
                                            <span className="bg-primary/20 text-primary text-[10px] px-2 py-1 rounded-full border border-primary/30 font-bold">الافتراضي</span>
                                        )}
                                    </div>

                                    <div className="relative">
                                        <button
                                            onClick={() => setActiveMenuId(activeMenuId === loc.id ? null : loc.id)}
                                            className="p-2 rounded-lg bg-background dark:bg-white/5 text-muted-foreground hover:text-foreground transition-colors"
                                        >
                                            <Icons.Settings className="w-4 h-4" />
                                        </button>

                                        {activeMenuId === loc.id && (
                                            <>
                                                <div className="fixed inset-0 z-10" onClick={() => setActiveMenuId(null)}></div>
                                                <div className="absolute left-0 mt-2 w-48 bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-xl shadow-2xl z-20 overflow-hidden">
                                                    <button onClick={() => handleEdit(loc)} className="w-full px-4 py-2.5 text-right text-sm text-foreground hover:bg-secondary flex items-center gap-2">
                                                        <Icons.Edit className="w-4 h-4" /> تعديل البيانات
                                                    </button>
                                                    <button onClick={() => handleToggleActive(loc)} className="w-full px-4 py-2.5 text-right text-sm text-foreground hover:bg-secondary flex items-center gap-2">
                                                        {loc.isActive ? <Icons.EyeOff className="w-4 h-4" /> : <Icons.Eye className="w-4 h-4" />}
                                                        {loc.isActive ? 'تعطيل المخزن' : 'تفعيل المخزن'}
                                                    </button>
                                                    {defaultLocId !== loc.id && (
                                                        <button onClick={() => handleSetDefault(loc.id)} className="w-full px-4 py-2.5 text-right text-sm text-primary hover:bg-primary/5 flex items-center gap-2 font-bold">
                                                            <Icons.Check className="w-4 h-4" /> تعيين كالرئيسي
                                                        </button>
                                                    )}
                                                    <div className="border-t border-border/50 dark:border-white/5 my-1"></div>
                                                    <button onClick={() => handleDelete(loc.id)} className="w-full px-4 py-2.5 text-right text-sm text-red-400 hover:bg-red-500/5 flex items-center gap-2">
                                                        <Icons.Trash className="w-4 h-4" /> حذف نهائي
                                                    </button>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <h3 className={`text-xl font-bold mb-1 ${loc.isActive ? 'text-foreground' : 'text-muted-foreground'}`}>{loc.name}</h3>
                                <p className="text-sm text-muted-foreground mb-4 tracking-wider font-mono uppercase">{loc.id.split('-')[0]}</p>

                                <div className="pt-4 border-t border-border/50 dark:border-white/5 flex gap-2">
                                    <button
                                        disabled={!loc.isActive}
                                        onClick={() => router.push(`/locations/${loc.id}/inventory`)}
                                        className={`flex-1 py-2 rounded-lg text-sm transition-colors ${loc.isActive
                                            ? 'bg-secondary/50 dark:bg-white/5 text-foreground hover:bg-secondary dark:hover:bg-white/10'
                                            : 'bg-transparent text-muted-foreground cursor-not-allowed'
                                            }`}
                                    >
                                        عرض الجرد
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Add Modal */}
                {isAddModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                        <div className="bg-background dark:bg-gray-900 border border-border dark:border-white/10 w-full max-w-md rounded-2xl overflow-hidden shadow-2xl">
                            <div className="p-6 border-b border-border dark:border-white/10 flex justify-between items-center">
                                <h2 className="text-xl font-bold text-foreground">إضافة موقع جديد</h2>
                                <button onClick={() => setIsAddModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                                    <Icons.X />
                                </button>
                            </div>
                            <form onSubmit={handleAddLocation} className="p-6 space-y-4">
                                <div>
                                    <label className="block text-sm text-muted-foreground mb-2">اسم المخزن / المحل</label>
                                    <input
                                        type="text"
                                        required
                                        value={newLocation.name}
                                        onChange={e => setNewLocation({ ...newLocation, name: e.target.value })}
                                        className="w-full bg-secondary/30 dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-all"
                                        placeholder="مثلاً: مخزن أكتوبر الرئيسي"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm text-muted-foreground mb-2">نوع الموقع</label>
                                    <select
                                        value={newLocation.type}
                                        onChange={e => setNewLocation({ ...newLocation, type: e.target.value })}
                                        className="w-full bg-secondary/30 dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-all"
                                    >
                                        <option value="STORE" className="bg-background text-foreground">محل (معرض)</option>
                                        <option value="WAREHOUSE" className="bg-background text-foreground">مخزن (تخزين)</option>
                                    </select>
                                </div>
                                <div className="pt-4 text-left">
                                    <button type="submit" className="w-full py-4 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/20 transition-all hover:bg-primary/90">
                                        حفظ الموقع
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Edit Modal */}
                {isEditModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                        <div className="bg-background dark:bg-gray-900 border border-border dark:border-white/10 w-full max-w-md rounded-2xl overflow-hidden shadow-2xl">
                            <div className="p-6 border-b border-border dark:border-white/10 flex justify-between items-center">
                                <h2 className="text-xl font-bold text-foreground">تعديل بيانات الموقع</h2>
                                <button onClick={() => setIsEditModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                                    <Icons.X />
                                </button>
                            </div>
                            <form onSubmit={handleUpdateLocation} className="p-6 space-y-4">
                                <div>
                                    <label className="block text-sm text-muted-foreground mb-2">اسم المخزن / المحل</label>
                                    <input
                                        type="text"
                                        required
                                        value={editingLocation.name}
                                        onChange={e => setEditingLocation({ ...editingLocation, name: e.target.value })}
                                        className="w-full bg-secondary/30 dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm text-muted-foreground mb-2">نوع الموقع</label>
                                    <select
                                        value={editingLocation.type}
                                        onChange={e => setEditingLocation({ ...editingLocation, type: e.target.value })}
                                        className="w-full bg-secondary/30 dark:bg-black/40 border border-border dark:border-white/10 rounded-xl px-4 py-3 text-foreground focus:border-primary outline-none transition-all"
                                    >
                                        <option value="STORE" className="bg-background text-foreground">محل (معرض)</option>
                                        <option value="WAREHOUSE" className="bg-background text-foreground">مخزن (تخزين)</option>
                                    </select>
                                </div>
                                <div className="pt-4">
                                    <button type="submit" className="w-full py-4 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/20 transition-all hover:bg-primary/90">
                                        تحديث البيانات
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}
