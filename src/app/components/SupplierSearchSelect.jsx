'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import Icons from '@/components/Icons';
import { useTranslations, useLocale } from 'next-intl';

export default function SupplierSearchSelect({
  suppliers = [],
  value = '',
  onSelect,
  placeholder,
  required = false
}) {
  const t = useTranslations('AddPurchase');
  const ct = useTranslations('Common');
  const locale = useLocale();
  const isRTL = locale === 'ar';

  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredSuppliers, setFilteredSuppliers] = useState([]);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [coords, setCoords] = useState(null);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Get the currently selected supplier object - Memoized to prevent redundant searches
  const selectedSupplier = useMemo(() => 
    value === 'CASH' ? { id: 'CASH', name: t('supplier.direct_cash') } : suppliers.find(s => s.id === value),
  [suppliers, value, t]);

  // Update coordinates
  const updateCoords = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom,
        left: rect.left,
        width: rect.width,
      });
    }
  };

  const handleOpen = () => {
    updateCoords();
    setIsOpen(true);
    setHighlightedIndex(0);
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

  // Filter suppliers based on search term with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      // Always include CASH option at the top
      const cashOption = { id: 'CASH', name: t('supplier.direct_cash'), companyName: '', phone: '' };

      if (!searchTerm.trim()) {
        setFilteredSuppliers([cashOption, ...suppliers.slice(0, 50)]);
        return;
      }

      const lowerSearch = searchTerm.toLowerCase().trim();
      const words = lowerSearch.split(/\s+/);
      const filtered = suppliers.filter(supplier => {
        const name = supplier.name?.toLowerCase() || '';
        const companyName = supplier.companyName?.toLowerCase() || '';
        const phone = supplier.phone?.toLowerCase() || '';
        return words.every(word => name.includes(word) || companyName.includes(word) || phone.includes(word));
      });
      setFilteredSuppliers([cashOption, ...filtered.slice(0, 50)]);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, suppliers, t]);

  // Handle clicking outside to close
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        if (dropdownRef.current && dropdownRef.current.contains(event.target)) return;
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex(prev =>
          prev < filteredSuppliers.length - 1 ? prev + 1 : prev
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex(prev => prev > 0 ? prev - 1 : 0);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredSuppliers[highlightedIndex]) {
          handleSelect(filteredSuppliers[highlightedIndex]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, highlightedIndex, filteredSuppliers]);

  const handleSelect = (supplier) => {
    const supplierName = supplier.id === 'CASH' ? t('supplier.cash') : (supplier.companyName || supplier.name);
    onSelect(supplier.id, supplierName);
    setTermFromSupplier(supplier);
    setIsOpen(false);
  };

  const setTermFromSupplier = (supplier) => {
    if (!supplier) {
      setSearchTerm('');
      return;
    }

    if (supplier.id === 'CASH') {
      setSearchTerm(t('supplier.direct_cash'));
    } else {
      const displayName = supplier.companyName || supplier.name;
      setSearchTerm(supplier.phone ? `${displayName} (${supplier.phone})` : displayName);
    }
  };

  // Update search term UI if value changes externally
  useEffect(() => {
    if (selectedSupplier) {
      setTermFromSupplier(selectedSupplier);
    } else if (!value) {
      setSearchTerm('');
    }
  }, [value, selectedSupplier]);

  // Ensure browser validation blocks submission if required but no supplier is selected
  useEffect(() => {
    if (inputRef.current && required) {
      if (!value) {
        inputRef.current.setCustomValidity(ct('please_select_from_list') || 'Please select from the list');
      } else {
        inputRef.current.setCustomValidity('');
      }
    }
  }, [value, required, ct]);

  const dropdownMenu = isOpen && coords && (
    <div
      ref={dropdownRef}
      className="fixed z-9999 bg-background dark:bg-gray-900 border border-border dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden max-h-96 overflow-y-auto backdrop-blur-3xl animate-in fade-in zoom-in-95 duration-200"
      style={{
        top: coords.top + 8,
        left: coords.left,
        width: coords.width,
      }}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {filteredSuppliers.length > 0 ? (
        <div className="p-2 space-y-1">
          {filteredSuppliers.map((supplier, index) => (
            <button
              key={supplier.id}
              type="button"
              onClick={() => handleSelect(supplier)}
              className={`w-full ${isRTL ? 'text-right' : 'text-left'} px-4 py-3 rounded-xl transition-all flex items-center justify-between group ${supplier.id === value
                  ? 'bg-primary/20 text-primary'
                  : highlightedIndex === index
                    ? 'bg-secondary/70 dark:bg-white/10'
                    : 'hover:bg-secondary/50 dark:hover:bg-white/5 text-muted-foreground'
                } ${supplier.id === 'CASH' ? 'border-b border-border/30 dark:border-white/5' : ''}`}
            >
              <div className="flex items-center gap-3 flex-1">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${supplier.id === 'CASH'
                    ? 'bg-green-500/20 text-green-600 dark:text-green-500'
                    : 'bg-primary/10 text-primary'
                  }`}>
                  {supplier.id === 'CASH' ? (
                    <Icons.Banknote className="w-5 h-5" />
                  ) : (
                    <Icons.Building className="w-5 h-5" />
                  )}
                </div>
                <div className="flex flex-col flex-1">
                  <span className={`font-bold ${supplier.id === value ? 'text-primary' : 'text-foreground'}`}>
                    {supplier.companyName || supplier.name}
                  </span>
                  {supplier.phone && (
                    <span className="text-[11px] text-muted-foreground font-mono tracking-wide">
                      {supplier.phone}
                    </span>
                  )}
                </div>
              </div>
              <Icons.CornerDownLeft className={`w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity ${supplier.id === value ? 'text-primary opacity-100' : 'text-gray-600'
                } ${isRTL ? '' : 'rotate-180'} ${isRTL ? 'mr-3' : 'ml-3'}`} />
            </button>
          ))}
        </div>
      ) : (
        <div className="p-8 text-center bg-background dark:bg-gray-900/50">
          <Icons.Building className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">{ct('no_results')}</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="relative w-full" ref={containerRef} dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="relative group">
        <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-4' : 'left-0 pl-4'} flex items-center pointer-events-none text-gray-500 group-focus-within:text-primary transition-colors`}>
          <Icons.Building className="w-5 h-5" />
        </div>

        <input
          ref={inputRef}
          type="text"
          className={`w-full bg-background dark:bg-black/40 border border-border dark:border-white/10 rounded-xl ${isRTL ? 'pr-12 pl-10' : 'pl-12 pr-10'} py-3 text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all placeholder:text-muted-foreground font-bold text-sm`}
          placeholder={placeholder || t('supplier.select')}
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            if (!isOpen) handleOpen();
            if (!e.target.value) onSelect('', '');
          }}
          onFocus={handleOpen}
          required={required}
        />

        {searchTerm && (
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              onSelect('', '');
              inputRef.current.focus();
            }}
            className={`absolute inset-y-0 ${isRTL ? 'left-3' : 'right-3'} flex items-center text-gray-500 hover:text-red-400 transition-colors`}
          >
            <Icons.X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isOpen && typeof document !== 'undefined' && createPortal(dropdownMenu, document.body)}
    </div>
  );
}
