'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Customer, PaginatedCustomersResponse } from '../types';
import { fetchCustomers, saveCustomer } from '../services/api';
import { formatDisplayPhone } from '../services/whatsapp';
import { useDebounce } from '../hooks/useDebounce';
import {
  User,
  Phone,
  Users,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Check,
  UserPlus,
} from 'lucide-react';

interface CustomerLookupFieldsProps {
  customerName: string;
  customerPhone: string;
  onCustomerNameChange: (value: string) => void;
  onCustomerPhoneChange: (value: string) => void;
  /** 'stacked' fits narrow sidebar (RegisterView); 'inline' renders 2 columns (EditBillModal) */
  layout?: 'stacked' | 'inline';
  pageSize?: number;
  debounceMs?: number;
}

interface PopoverPos {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
}

export const CustomerLookupFields: React.FC<CustomerLookupFieldsProps> = ({
  customerName,
  customerPhone,
  onCustomerNameChange,
  onCustomerPhoneChange,
  layout = 'stacked',
  pageSize = 6,
  debounceMs = 300,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeMode, setActiveMode] = useState<'name' | 'phone' | 'browse'>('name');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedCustomersResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [savingQuick, setSavingQuick] = useState(false);
  const [popoverPos, setPopoverPos] = useState<PopoverPos | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Determine active search string based on which field triggered the lookup
  const rawQuery =
    activeMode === 'browse'
      ? ''
      : activeMode === 'phone'
      ? customerPhone.trim()
      : customerName.trim();

  const { debouncedValue: debouncedRawQuery, isDebouncing } = useDebounce(rawQuery, debounceMs);
  const debouncedQuery = activeMode === 'browse' ? '' : debouncedRawQuery;

  // Reset to page 1 whenever the debounced query or active mode changes
  useEffect(() => {
    setPage(1);
    setHighlightIndex(-1);
  }, [debouncedQuery, activeMode]);

  // Clear selected badge if inputs are manually cleared or diverged
  useEffect(() => {
    if (!selectedCustomer) return;
    const sameName = (selectedCustomer.name || '') === customerName;
    const samePhone = (selectedCustomer.phone || '') === customerPhone;
    if (!sameName || !samePhone) {
      setSelectedCustomer(null);
    }
  }, [customerName, customerPhone, selectedCustomer]);

  // Fetch customers ON DEMAND only when the dropdown is open
  useEffect(() => {
    if (!isOpen) return;

    const controller = new AbortController();
    let cancelled = false;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetchCustomers(
          {
            search: debouncedQuery || undefined,
            page,
            page_size: pageSize,
          },
          controller.signal
        );
        if (!cancelled) {
          setData(res);
          setHighlightIndex(res.items.length > 0 ? 0 : -1);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || cancelled) return;
        setError('Could not load saved customers');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isOpen, debouncedQuery, page, pageSize]);

  // Keep portal dropdown anchored to active input (flips above if near viewport bottom)
  const updatePosition = useCallback(() => {
    const anchor =
      activeMode === 'phone' && phoneInputRef.current
        ? phoneInputRef.current
        : nameInputRef.current || containerRef.current;
    if (!anchor) return;

    const rect = anchor.getBoundingClientRect();
    const minWidth = Math.max(rect.width, 280);
    const maxLeft = Math.max(8, window.innerWidth - minWidth - 8);
    const left = Math.min(rect.left, maxLeft);

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openAbove = spaceBelow < 260 && spaceAbove > spaceBelow;

    if (openAbove) {
      setPopoverPos({
        left,
        width: minWidth,
        bottom: window.innerHeight - rect.top + 6,
      });
    } else {
      setPopoverPos({
        left,
        width: minWidth,
        top: rect.bottom + 6,
      });
    }
  }, [activeMode]);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleReposition = () => updatePosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, updatePosition]);

  // Close when clicking outside inputs and dropdown
  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const handleSelectCustomer = (customer: Customer) => {
    onCustomerNameChange(customer.name || '');
    onCustomerPhoneChange(customer.phone || '');
    setSelectedCustomer(customer);
    setIsOpen(false);
    setHighlightIndex(-1);
  };

  const handleQuickSaveNew = async () => {
    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();
    if (!cleanName && !cleanPhone) return;

    try {
      setSavingQuick(true);
      const saved = await saveCustomer({
        name: cleanName || null,
        phone: cleanPhone || null,
      });
      setSelectedCustomer(saved);
      setIsOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to save customer');
    } finally {
      setSavingQuick(false);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    const items = data?.items || [];
    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length > 0) {
        setHighlightIndex((prev) => (prev + 1) % items.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length > 0) {
        setHighlightIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
      }
      return;
    }
    if (e.key === 'Enter' && highlightIndex >= 0 && highlightIndex < items.length) {
      e.preventDefault();
      handleSelectCustomer(items[highlightIndex]);
    }
  };

  const openForField = (mode: 'name' | 'phone' | 'browse') => {
    setActiveMode(mode);
    setPage(1);
    setIsOpen(true);
  };

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const totalPages = data?.total_pages ?? 1;
  const startIdx = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIdx = Math.min(currentPage * pageSize, total);
  const canQuickSave = Boolean((customerName.trim() || customerPhone.trim()) && !selectedCustomer);

  const dropdownPortal =
    isOpen && popoverPos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              left: `${popoverPos.left}px`,
              width: `${popoverPos.width}px`,
              ...(popoverPos.top !== undefined
                ? { top: `${popoverPos.top}px` }
                : { bottom: `${popoverPos.bottom}px` }),
              zIndex: 70,
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-xs"
          >
            {/* Dropdown Header */}
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-700 min-w-0">
                <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">
                  {debouncedQuery
                    ? `Matches for "${debouncedQuery}"`
                    : 'Saved Customers'}
                </span>
                {data && (
                  <span className="px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700 text-[10px] font-mono shrink-0">
                    {total}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {(loading || isDebouncing) && (
                  <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
                  title="Close suggestions"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Results List */}
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {error ? (
                <div className="p-3 text-center text-rose-600 font-medium">{error}</div>
              ) : loading && items.length === 0 ? (
                <div className="p-4 flex items-center justify-center gap-2 text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Searching customers...</span>
                </div>
              ) : items.length === 0 ? (
                <div className="p-3.5 text-center space-y-1.5">
                  <p className="text-slate-500 font-medium">
                    {debouncedQuery
                      ? `No saved customer matching "${debouncedQuery}".`
                      : 'No saved customers yet.'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    New customer details are saved automatically when the bill is completed.
                  </p>
                </div>
              ) : (
                items.map((cust, idx) => {
                  const isHighlighted = idx === highlightIndex;
                  const isCurrent = selectedCustomer?.id === cust.id;
                  return (
                    <button
                      key={cust.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectCustomer(cust);
                      }}
                      onMouseEnter={() => setHighlightIndex(idx)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition ${
                        isHighlighted
                          ? 'bg-emerald-50 text-emerald-950'
                          : 'bg-white hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 truncate">
                            {cust.name || 'Unnamed Customer'}
                          </span>
                          {isCurrent && (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono truncate">
                          {cust.phone ? formatDisplayPhone(cust.phone) : 'No phone saved'}
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="inline-block px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600">
                          {cust.visit_count || 1} {cust.visit_count === 1 ? 'bill' : 'bills'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Quick Save Action + Pagination Footer */}
            <div className="px-2.5 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              {total > 0 ? (
                <div className="flex items-center justify-between w-full gap-2">
                  <span className="text-[10px] text-slate-500 font-medium">
                    Showing {startIdx}–{endIdx} of {total}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!data?.has_prev || loading}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border text-[11px] font-semibold transition ${
                        !data?.has_prev || loading
                          ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <ChevronLeft className="w-3 h-3" />
                      <span>Prev</span>
                    </button>

                    <span className="px-1.5 text-[10px] font-mono font-bold text-slate-600">
                      {currentPage}/{totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={!data?.has_next || loading}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setPage((p) => p + 1)}
                      className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border text-[11px] font-semibold transition ${
                        !data?.has_next || loading
                          ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ) : null}

              {canQuickSave && (
                <button
                  type="button"
                  disabled={savingQuick}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleQuickSaveNew}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    {savingQuick ? 'Saving customer...' : 'Save Customer to Directory Now'}
                  </span>
                </button>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  const isInline = layout === 'inline';

  return (
    <div ref={containerRef} className={isInline ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-2'}>
      {/* Customer Name Field */}
      <div>
        <div className="flex items-center justify-between mb-1 gap-1">
          <label
            className={
              isInline
                ? 'text-[11px] font-semibold text-slate-600 flex items-center gap-1'
                : 'text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1'
            }
          >
            <span>Customer Name</span>
            {!isInline && (
              <span className="text-slate-400 font-normal lowercase">(optional)</span>
            )}
          </label>
          <div className="flex items-center gap-1.5">
            {selectedCustomer && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-full">
                <Check className="w-2.5 h-2.5" />
                <span>Linked</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                if (isOpen && activeMode === 'browse') {
                  setIsOpen(false);
                } else {
                  openForField('browse');
                }
              }}
              className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded-md transition"
              title="Browse saved customers"
            >
              <Users className="w-2.5 h-2.5" />
              <span>Directory</span>
            </button>
            {(customerName || customerPhone) && (
              <button
                type="button"
                onClick={() => {
                  onCustomerNameChange('');
                  onCustomerPhoneChange('');
                  setSelectedCustomer(null);
                }}
                className="text-[10px] text-slate-400 hover:text-rose-500 font-medium"
              >
                clear
              </button>
            )}
          </div>
        </div>
        <div className="relative">
          <User className="absolute left-3 top-2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          <input
            ref={nameInputRef}
            type="text"
            placeholder="Walk-in / Customer name..."
            value={customerName}
            autoComplete="off"
            onFocus={() => openForField('name')}
            onChange={(e) => {
              onCustomerNameChange(e.target.value);
              setActiveMode('name');
              setPage(1);
              if (!isOpen) setIsOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            className={
              isInline
                ? 'w-full pl-8 pr-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500'
                : 'w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm'
            }
          />
        </div>
      </div>

      {/* WhatsApp / Phone Field */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label
            className={
              isInline
                ? 'text-[11px] font-semibold text-slate-600 flex items-center gap-1'
                : 'text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1'
            }
          >
            <Phone className="w-3 h-3 text-emerald-600" />
            <span>{isInline ? 'WhatsApp / Phone' : 'WhatsApp Number'}</span>
          </label>
          {customerPhone && (
            <span className="text-[10px] font-mono text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
              {formatDisplayPhone(customerPhone)}
            </span>
          )}
        </div>
        <div className="relative">
          <div className="absolute left-3 top-2 flex items-center pointer-events-none">
            <svg className="w-3.5 h-3.5 fill-emerald-600" viewBox="0 0 24 24">
              <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.529 1.831.815 2.791.815 3.182 0 5.768-2.586 5.768-5.767.001-3.18-2.585-5.766-5.768-5.766zm9.965 5.766c0 5.519-4.481 10-10 10-1.748 0-3.385-.45-4.819-1.238l-7.177 1.88 1.916-6.996c-.859-1.488-1.353-3.216-1.353-5.056 0-5.519 4.481-10 10-10 5.519 0 10 4.481 10 10z" />
            </svg>
          </div>
          <input
            ref={phoneInputRef}
            type="tel"
            placeholder="e.g. 077 8683088"
            value={customerPhone}
            autoComplete="off"
            onFocus={() => openForField('phone')}
            onChange={(e) => {
              onCustomerPhoneChange(e.target.value);
              setActiveMode('phone');
              setPage(1);
              if (!isOpen) setIsOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            className={
              isInline
                ? 'w-full pl-8 pr-3 py-2 border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500'
                : 'w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm'
            }
          />
        </div>
      </div>

      {dropdownPortal}
    </div>
  );
};
