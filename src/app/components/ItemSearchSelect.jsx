'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icons from '@/components/Icons';
import { useTranslations, useLocale } from 'next-intl';

export default function ItemSearchSelect({
    items = [],
    value = '',
    onSelect,
    placeholder,
    required = false
}) {
    const t = useTranslations('Items');
    const ct = useTranslations('Common');
    const locale = useLocale();

    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filteredItems, setFilteredItems] = useState([]);
    const [coords, setCoords] = useState(null);
    const containerRef = useRef(null);
    const inputRef = useRef(null);

    // Get the currently selected item object
    const selectedItem = items.find(i => i.id === value);

    // Update coordinates
    const updateCoords = () => {
        if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            setCoords({
                top: rect.bottom,
                left: rect.left,
                width: rect.width
            });
        }
    };

    const handleOpen = () => {
        updateCoords();
        setIsOpen(true);
    };

    useEffect(() => {
        if (isOpen) {
            window.addEventListener('resize', updateCoords);
            window.addEventListener('scroll', updateCoords, true);
        }
        return () => {
            window.removeEventListener('resize', updateCoords);
            window.removeEventListener('scroll', updateCoords, true);
        };
    }, [isOpen]);

    // Filter items based on search term
    useEffect(() => {
        if (!searchTerm.trim()) {
            setFilteredItems(items.slice(0, 50));
            return;
        }

        const lowerSearch = searchTerm.toLowerCase();
        const filtered = items.filter(item =>
            item.name.toLowerCase().includes(lowerSearch) ||
            (item.sku && item.sku.toLowerCase().includes(lowerSearch))
        );
        setFilteredItems(filtered.slice(0, 50));
    }, [searchTerm, items]);

    // Handle clicking outside to close
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                // Also check if click is within the portal (dropdown)
                const dropdown = document.getElementById('search-dropdown-portal');
                if (dropdown && dropdown.contains(event.target)) return;

                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSelect = (item) => {
        onSelect(item.id);
        setTermFromItem(item);
        setIsOpen(false);
    };

    const setTermFromItem = (item) => {
        setSearchTerm(item ? `${item.name} (${item.sku || ct('no_sku')})` : '');
    };

    // Update search term UI if value changes externally
    useEffect(() => {
        if (selectedItem) {
            setSearchTerm(`${selectedItem.name} (${selectedItem.sku || ct('no_sku')})`);
        } else if (!value) {
            setSearchTerm('');
        }
    }, [value, selectedItem, ct]);

    const dropdownMenu = isOpen && coords && (
        <div
            id="search-dropdown-portal"
            className="fixed z-9999 bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden max-h-75 overflow-y-auto backdrop-blur-3xl animate-in fade-in zoom-in-95 duration-200"
            style={{
                top: coords.top + 8,
                left: coords.left,
                width: coords.width,
            }}
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
        >
            {filteredItems.length > 0 ? (
                <div className="p-2 space-y-1">
                    {filteredItems.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelect(item)}
                            className={`w-full ${locale === 'ar' ? 'text-right' : 'text-left'} px-4 py-3 rounded-xl transition-all flex items-center justify-between group ${item.id === value ? 'bg-primary/20 text-primary' : 'hover:bg-secondary/50 dark:hover:bg-white/5 text-muted-foreground'}`}
                        >
                            <div className="flex flex-col flex-1">
                                <div className="flex justify-between items-center">
                                    <span className={`font-bold ${item.id === value ? 'text-primary' : 'text-foreground'}`}>{item.name}</span>
                                    {item.quantity !== undefined && (
                                        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${item.quantity > 0 ? 'bg-primary/10 text-primary' : 'bg-red-500/10 text-red-500'} border border-current/10`}>
                                            <Icons.Package className="w-3 h-3" />
                                            <span className="text-[10px] font-black font-mono">{item.quantity}</span>
                                        </div>
                                    )}
                                </div>
                                <span className="text-[11px] text-muted-foreground font-mono tracking-widest uppercase">{item.sku || ct('no_sku')}</span>
                            </div>
                            <Icons.CornerDownLeft className={`w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity ${item.id === value ? 'text-primary opacity-100' : 'text-gray-600'} ${locale === 'ar' ? '' : 'rotate-180'} ${locale === 'ar' ? 'mr-3' : 'ml-3'}`} />
                        </button>
                    ))}
                </div>
            ) : (
                <div className="p-8 text-center bg-background dark:bg-gray-900/50">
                    <Icons.Package className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground text-sm">{ct('no_results')}</p>
                </div>
            )}
        </div>
    );

    return (
        <div className="relative w-full" ref={containerRef} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
            <div className="relative group">
                <div className={`absolute inset-y-0 ${locale === 'ar' ? 'right-0 pr-4' : 'left-0 pl-4'} flex items-center pointer-events-none text-gray-500 group-focus-within:text-primary transition-colors`}>
                    <Icons.Search className="w-5 h-5" />
                </div>

                <input
                    ref={inputRef}
                    type="text"
                    className={`w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl ${locale === 'ar' ? 'pr-12 pl-10' : 'pl-12 pr-10'} py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all placeholder:text-muted-foreground font-bold text-sm`}
                    placeholder={placeholder || t('search_placeholder')}
                    value={searchTerm}
                    onChange={(e) => {
                        setSearchTerm(e.target.value);
                        if (!isOpen) handleOpen();
                        if (!e.target.value) onSelect('');
                    }}
                    onFocus={handleOpen}
                    required={required && !value}
                />

                {searchTerm && (
                    <button
                        type="button"
                        onClick={() => {
                            setSearchTerm('');
                            onSelect('');
                            inputRef.current.focus();
                        }}
                        className={`absolute inset-y-0 ${locale === 'ar' ? 'left-3' : 'right-3'} flex items-center text-gray-500 hover:text-red-400 transition-colors`}
                    >
                        <Icons.X className="w-4 h-4" />
                    </button>
                )}
            </div>

            {isOpen && typeof document !== 'undefined' && createPortal(dropdownMenu, document.body)}
        </div>
    );
}
