'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import {
    getAllLocations,
    addLocation,
    updateLocation,
    deleteLocation,
    setDefaultLocation,
    getDefaultLocationId
} from '@/app/core/services/location.service';
import { Link, useRouter } from '@/i18n/navigation';
import { useTranslations, useLocale } from 'next-intl';

export default function LocationsPage() {
    const t = useTranslations('Locations');
    const ct = useTranslations('Common');
    const locale = useLocale();
    const router = useRouter();

    const [locations, setLocations] = useState([]);
    const [defaultId, setDefaultId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [selectedLocation, setSelectedLocation] = useState(null);

    const [formData, setFormData] = useState({
        name: '',
        type: 'STORE', // STORE or WAREHOUSE
        isActive: true
    });

    const loadData = async () => {
        setLoading(true);
        try {
            const [allLocs, defId] = await Promise.all([
                getAllLocations(),
                getDefaultLocationId()
            ]);
            setLocations(allLocs);
            setDefaultId(defId);
        } catch (error) {
            console.error("Failed to load locations:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const filteredLocations = locations.filter(loc =>
        loc.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.name) return;

        let result;
        if (isEditModalOpen && selectedLocation) {
            result = await updateLocation(selectedLocation.id, formData);
        } else {
            result = await addLocation(formData);
        }

        if (result.success) {
            setIsAddModalOpen(false);
            setIsEditModalOpen(false);
            setFormData({ name: '', type: 'STORE', isActive: true });
            loadData();
        } else {
            alert(result.errors.join(', '));
        }
    };

    const handleSetDefault = async (id) => {
        const result = await setDefaultLocation(id);
        if (result.success) {
            setDefaultId(id);
            loadData();
        }
    };

    const handleDelete = async (id) => {
        if (confirm(t('delete_confirm'))) {
            const result = await deleteLocation(id);
            if (result.success) {
                loadData();
            } else {
                alert(result.errors.join(', '));
            }
        }
    };

    const openEditModal = (loc) => {
        setSelectedLocation(loc);
        setFormData({
            name: loc.name,
            type: loc.type,
            isActive: loc.isActive
        });
        setIsEditModalOpen(true);
    };

    return (
        <DashboardLayout>
            <div className="max-w-7xl mx-auto space-y-8 animate-fade-in" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                    <div className="flex items-center gap-5">
                        <div className="w-14 h-14 bg-linear-to-tr from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center text-white shadow-xl -rotate-3 transition-transform hover:rotate-0">
                            <Icons.MapPin className="w-8 h-8" />
                        </div>
                        <div>
                            <h1 className="text-4xl font-black text-foreground tracking-tight">{t('title')}</h1>
                            <p className="text-sm text-muted-foreground font-black uppercase tracking-widest mt-1">{t('subtitle')}</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                        <div className="relative">
                            <Icons.Search className={`absolute ${locale === 'ar' ? 'left-4' : 'right-4'} top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5`} />
                            <input
                                type="text"
                                placeholder={ct('search')}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className={`bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl ${locale === 'ar' ? 'pr-12 pl-6' : 'pl-12 pr-6'} py-4 text-sm focus:border-indigo-500 outline-none transition-all w-64 shadow-lg backdrop-blur-md placeholder:text-muted-foreground`}
                            />
                        </div>
                        <button
                            onClick={() => {
                                setFormData({ name: '', type: 'STORE', isActive: true });
                                setIsAddModalOpen(true);
                            }}
                            className="px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black transition-all shadow-xl shadow-indigo-500/30 flex items-center gap-3 text-sm transform hover:scale-[1.02] active:scale-95"
                        >
                            <Icons.Plus className="w-6 h-6" />
                            {t('add_new')}
                        </button>
                    </div>
                </div>

                {/* Stats Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-secondary/20 dark:bg-white/5 p-6 rounded-4xl border border-border/50 dark:border-white/10 flex items-center gap-4 shadow-sm group hover:shadow-indigo-500/10 transition-all">
                        <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-500 group-hover:scale-110 transition-transform">
                            <Icons.Box className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest leading-none mb-1">{t('total_locations')}</p>
                            <h3 className="text-2xl font-black text-foreground">{locations.length}</h3>
                        </div>
                    </div>
                </div>

                {/* Grid View */}
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-32 space-y-4">
                        <Icons.RefreshCw className="w-12 h-12 text-indigo-500 animate-spin" />
                        <p className="text-muted-foreground font-bold animate-pulse uppercase tracking-widest text-xs">{ct('loading')}</p>
                    </div>
                ) : filteredLocations.length === 0 ? (
                    <div className="bg-secondary/10 dark:bg-white/5 rounded-[3rem] border-2 border-dashed border-border/50 dark:border-white/10 py-32 text-center">
                        <Icons.MapPin className="w-20 h-20 text-muted-foreground/20 mx-auto mb-6" />
                        <p className="text-xl font-black text-muted-foreground">{t('no_locations')}</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredLocations.map(loc => (
                            <div
                                key={loc.id}
                                className={`relative bg-secondary/20 dark:bg-white/5 border-2 ${loc.isActive ? 'border-border/50 dark:border-white/10' : 'border-red-500/20 opacity-60'} rounded-[2.5rem] p-8 transition-all hover:scale-[1.02] hover:shadow-2xl hover:border-indigo-500/30 group`}
                            >
                                {defaultId === loc.id && (
                                    <div className={`absolute top-1 ${locale === 'ar' ? 'left-6' : 'right-6'} flex items-center gap-1 bg-amber-500/10 text-amber-500 text-[10px] font-black px-3 py-1.5 rounded-full border border-amber-500/30 shadow-lg shadow-amber-500/20`}>
                                        <Icons.Star className="w-3 h-3 fill-current" />
                                        {t('default_label')}
                                    </div>
                                )}

                                <div className="flex items-start gap-5 mb-8">
                                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${loc.type === 'STORE'
                                        ? 'bg-blue-500/10 text-blue-500'
                                        : 'bg-indigo-500/10 text-indigo-500'
                                        }`}>
                                        {loc.type === 'STORE' ? <Icons.Building className="w-8 h-8" /> : <Icons.Warehouse className="w-8 h-8" />}
                                    </div>
                                    <div className="flex-1 min-w-0 pr-12">
                                        <h3 className="text-xl font-black text-foreground truncate mb-1">
                                            {loc.name}
                                        </h3>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground bg-background dark:bg-black/30 px-2 py-1 rounded-md border border-border/50 dark:border-white/5">
                                            {loc.type === 'STORE' ? t('store_label') : t('warehouse_label')}
                                        </span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <Link
                                        href={`/locations/${loc.id}/inventory`}
                                        className="col-span-2 flex items-center justify-center gap-2 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-sm transition-all shadow-lg active:scale-95 mb-2"
                                    >
                                        <Icons.ClipboardList className="w-5 h-5" />
                                        {t('view_inventory')}
                                    </Link>

                                    <button
                                        onClick={() => openEditModal(loc)}
                                        className="flex items-center justify-center gap-2 py-3 bg-secondary/50 dark:bg-white/5 hover:bg-secondary dark:hover:bg-white/10 text-foreground rounded-2xl font-bold text-xs transition-all border border-border/50 dark:border-white/10 active:scale-95"
                                    >
                                        <Icons.Edit className="w-4 h-4" />
                                        {t('edit_data')}
                                    </button>

                                    {defaultId !== loc.id && loc.isActive && (
                                        <button
                                            onClick={() => handleSetDefault(loc.id)}
                                            className="flex items-center justify-center gap-2 py-3 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-500 rounded-2xl font-bold text-xs transition-all border border-amber-500/20 active:scale-95"
                                        >
                                            <Icons.Star className="w-4 h-4" />
                                            {t('set_default')}
                                        </button>
                                    )}

                                    <button
                                        onClick={() => handleDelete(loc.id)}
                                        className="flex items-center justify-center gap-2 py-3 bg-red-500/10 hover:bg-red-500 text-red-600 hover:text-white dark:text-red-400 rounded-2xl font-bold text-xs transition-all border border-red-500/20 active:scale-95"
                                    >
                                        <Icons.Trash className="w-4 h-4" />
                                        {t('delete_permanently')}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Modals */}
                {(isAddModalOpen || isEditModalOpen) && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/90 backdrop-blur-md animate-in fade-in duration-300" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
                        <div className="bg-background dark:bg-gray-950 border border-border dark:border-white/10 rounded-[3rem] w-full max-w-lg overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.5)] relative">
                            <div className="p-10 border-b border-border dark:border-white/10 flex justify-between items-center">
                                <h2 className="text-3xl font-black text-foreground tracking-tight">
                                    {isAddModalOpen ? t('add_modal.title') : t('edit_modal.title')}
                                </h2>
                                <button onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }} className="text-muted-foreground hover:text-foreground p-2 hover:bg-secondary rounded-2xl transition-all">
                                    <Icons.X className="w-8 h-8" />
                                </button>
                            </div>

                            <form onSubmit={handleSave} className="p-10 space-y-8">
                                <div className="space-y-3">
                                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest block ml-1">{t('add_modal.name_label')}</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className={`w-full bg-secondary/30 dark:bg-white/5 border border-border dark:border-white/10 rounded-2xl px-6 py-4 text-lg font-bold text-foreground focus:border-indigo-500 outline-none transition-all ${locale === 'ar' ? 'text-right' : 'text-left'}`}
                                        placeholder={t('add_modal.name_placeholder')}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, type: 'STORE' })}
                                        className={`flex flex-col items-center justify-center p-6 rounded-3xl border-2 transition-all gap-3 ${formData.type === 'STORE'
                                            ? 'bg-blue-500/10 border-blue-500/50 text-blue-500 ring-4 ring-blue-500/5'
                                            : 'bg-secondary/30 border-transparent text-muted-foreground hover:border-border'
                                            }`}
                                    >
                                        <Icons.Building className="w-8 h-8" />
                                        <span className="text-xs font-black uppercase tracking-widest">{t('store_label')}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, type: 'WAREHOUSE' })}
                                        className={`flex flex-col items-center justify-center p-6 rounded-3xl border-2 transition-all gap-3 ${formData.type === 'WAREHOUSE'
                                            ? 'bg-indigo-500/10 border-indigo-500/50 text-indigo-500 ring-4 ring-indigo-500/5'
                                            : 'bg-secondary/30 border-transparent text-muted-foreground hover:border-border'
                                            }`}
                                    >
                                        <Icons.Warehouse className="w-8 h-8" />
                                        <span className="text-xs font-black uppercase tracking-widest">{t('warehouse_label')}</span>
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-6 bg-indigo-600 text-white font-black text-2xl rounded-3xl shadow-2xl shadow-indigo-500/30 transition-all hover:bg-indigo-500 hover:scale-[1.02] active:scale-95"
                                >
                                    {isAddModalOpen ? t('add_modal.submit') : t('edit_modal.submit')}
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}
