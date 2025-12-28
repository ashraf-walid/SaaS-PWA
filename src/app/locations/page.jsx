'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/app/components/DashboardLayout';
import Icons from '@/components/Icons';
import { getLocations, addLocation, updateLocation } from '@/app/core/services/location.service';

export default function LocationsPage() {
    const [locations, setLocations] = useState([]);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [newLocation, setNewLocation] = useState({ name: '', type: 'STORE' });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadLocations();
    }, []);

    const loadLocations = async () => {
        setLoading(true);
        const data = await getLocations();
        setLocations(data);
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
            loadLocations();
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
                            <h1 className="text-3xl font-bold text-white">إدارة المخازن</h1>
                            <p className="text-sm text-gray-400">إجمالي المواقع المسجلة: {locations.length}</p>
                        </div>
                    </div>

                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2"
                    >
                        <Icons.Plus className="w-5 h-5" />
                        إضافة مخزن / محل
                    </button>
                </div>

                {/* Locations Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {loading ? (
                        <p className="text-gray-400">جاري التحميل...</p>
                    ) : locations.length === 0 ? (
                        <div className="col-span-full py-20 text-center bg-white/5 border border-white/10 rounded-2xl">
                            <Icons.MapPin className="w-16 h-16 text-gray-700 mx-auto mb-4" />
                            <p className="text-gray-400">لا توجد مخازن مضافة بعد</p>
                        </div>
                    ) : (
                        locations.map(loc => (
                            <div key={loc.id} className="bg-white/5 border border-white/10 p-6 rounded-2xl hover:border-primary/30 transition-all group">
                                <div className="flex items-start justify-between mb-4">
                                    <div className={`p-3 rounded-xl ${loc.type === 'STORE' ? 'bg-blue-500/10 text-blue-400' : 'bg-orange-500/10 text-orange-400'}`}>
                                        {loc.type === 'STORE' ? '🏪 محل بيع' : '🏗️ مستودع'}
                                    </div>
                                    <button
                                        onClick={() => handleToggleActive(loc)}
                                        className={`px-2 py-1 rounded text-xs ${loc.isActive ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}
                                    >
                                        {loc.isActive ? '● نشط' : '○ معطل'}
                                    </button>
                                </div>
                                <h3 className="text-xl font-bold text-white mb-1">{loc.name}</h3>
                                <p className="text-sm text-gray-500 mb-4 tracking-wider font-mono uppercase">{loc.id.split('-')[0]}</p>

                                <div className="pt-4 border-t border-white/5 flex gap-2">
                                    <button className="flex-1 py-2 rounded-lg bg-white/5 text-gray-300 hover:bg-white/10 transition-colors text-sm">
                                        عرض الجرد
                                    </button>
                                    <button className="p-2 rounded-lg bg-white/5 text-gray-500 hover:text-white transition-colors">
                                        <Icons.Settings className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Add Modal */}
                {isAddModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                        <div className="bg-gray-900 border border-white/10 w-full max-w-md rounded-2xl overflow-hidden shadow-2xl">
                            <div className="p-6 border-b border-white/10 flex justify-between items-center">
                                <h2 className="text-xl font-bold text-white">إضافة موقع جديد</h2>
                                <button onClick={() => setIsAddModalOpen(false)} className="text-gray-500 hover:text-white">
                                    <Icons.X />
                                </button>
                            </div>
                            <form onSubmit={handleAddLocation} className="p-6 space-y-4">
                                <div>
                                    <label className="block text-sm text-gray-400 mb-2">اسم المخزن / المحل</label>
                                    <input
                                        type="text"
                                        required
                                        value={newLocation.name}
                                        onChange={e => setNewLocation({ ...newLocation, name: e.target.value })}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none transition-all"
                                        placeholder="مثلاً: مخزن أكتوبر الرئيسي"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm text-gray-400 mb-2">نوع الموقع</label>
                                    <select
                                        value={newLocation.type}
                                        onChange={e => setNewLocation({ ...newLocation, type: e.target.value })}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none transition-all"
                                    >
                                        <option value="STORE">محل (معرض)</option>
                                        <option value="WAREHOUSE">مخزن (تخزين)</option>
                                    </select>
                                </div>
                                <div className="pt-4">
                                    <button type="submit" className="w-full py-4 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/20">
                                        حفظ الموقع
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
