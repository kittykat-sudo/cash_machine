'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Item, OrderStatus, PaymentMethod, Sale } from '../types';
import { fetchItems, updateFullSale } from '../services/api';
import { CustomerLookupFields } from './CustomerLookupFields';
import { WhatsAppActionModal } from './WhatsAppActionModal';
import {
  X,
  Save,
  Plus,
  Minus,
  Trash2,
  Search,
  Sparkles,
  AlertCircle,
  Banknote,
  CreditCard,
  Building2,
  Edit3,
  Clock,
} from 'lucide-react';

interface EditBillModalProps {
  isOpen: boolean;
  sale: Sale | null;
  onClose: () => void;
  onSaved: (updated: Sale) => void;
}

interface EditableLineItem {
  item_id?: number | null;
  description: string;
  quantity: number;
  unit_price: number;
}

export const EditBillModal: React.FC<EditBillModalProps> = ({
  isOpen,
  sale,
  onClose,
  onSaved,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderStatus, setOrderStatus] = useState<OrderStatus>('completed');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<EditableLineItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [taxAmount, setTaxAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [tenderedText, setTenderedText] = useState<string>('');
  const [editReason, setEditReason] = useState('');

  // Catalog picker & custom line
  const [catalogItems, setCatalogItems] = useState<Item[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [showCustomAdd, setShowCustomAdd] = useState(false);
  const [customDesc, setCustomDesc] = useState('');
  const [customQty, setCustomQty] = useState<number>(1);
  const [customPrice, setCustomPrice] = useState<number>(0);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notifyWhatsAppOnSave, setNotifyWhatsAppOnSave] = useState(false);
  const [whatsappPromptState, setWhatsappPromptState] = useState<{
    sale: Sale;
    status: OrderStatus;
  } | null>(null);

  useEffect(() => {
    if (isOpen && sale) {
      setCustomerName(sale.customer_name || '');
      setCustomerPhone(sale.customer_phone || '');
      setOrderStatus((sale.order_status || 'completed') as OrderStatus);
      setNotes(sale.notes || '');
      setItems(
        (sale.items || []).map((it) => ({
          item_id: it.item_id ?? null,
          description: it.description,
          quantity: Number(it.quantity) || 1,
          unit_price: Number(it.unit_price) || 0,
        }))
      );
      setDiscount(Number(sale.discount || 0));
      setTaxAmount(Number(sale.tax_amount || 0));
      setPaymentMethod((sale.payment_method || 'cash') as PaymentMethod);
      const initialPaid =
        sale.paid_amount !== undefined && sale.paid_amount !== null
          ? Number(sale.paid_amount)
          : Number(sale.total);
      setPaidAmount(initialPaid);
      setTenderedText(
        sale.tendered_amount !== undefined && sale.tendered_amount !== null
          ? Number(sale.tendered_amount).toString()
          : ''
      );
      setEditReason('');
      setErrorMsg(null);
      setCatalogSearch('');
      setShowCustomAdd(false);
      setNotifyWhatsAppOnSave(false);
      setWhatsappPromptState(null);

      fetchItems()
        .then(setCatalogItems)
        .catch((err) => console.warn('Failed to load catalog items for bill edit:', err));
    }
  }, [isOpen, sale]);

  const subtotal = useMemo(() => {
    return items.reduce((acc, it) => acc + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0), 0);
  }, [items]);

  const newTotal = useMemo(() => {
    return Math.max(0, Number((subtotal - (Number(discount) || 0) + (Number(taxAmount) || 0)).toFixed(2)));
  }, [subtotal, discount, taxAmount]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return catalogItems.slice(0, 12);
    return catalogItems
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          (c.barcode && c.barcode.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [catalogItems, catalogSearch]);

  if (!isOpen || !sale) return null;

  if (whatsappPromptState) {
    return (
      <WhatsAppActionModal
        isOpen={true}
        onClose={() => {
          setWhatsappPromptState(null);
          onClose();
        }}
        sale={whatsappPromptState.sale}
        initialMode="status"
        initialStatus={whatsappPromptState.status}
        onStatusUpdated={(updated) => {
          onSaved(updated);
        }}
      />
    );
  }

  const oldPaid =
    sale.paid_amount !== undefined && sale.paid_amount !== null
      ? Number(sale.paid_amount)
      : Number(sale.total);
  const roundedPaid = Number((Number(paidAmount) || 0).toFixed(2));
  const newBalanceDue = Math.max(0, Number((newTotal - roundedPaid).toFixed(2)));
  const cashbookDelta = Number((roundedPaid - oldPaid).toFixed(2));
  const hasTenderedInput = tenderedText.trim() !== '';
  const parsedTendered = hasTenderedInput
    ? Math.max(0, Number((parseFloat(tenderedText) || 0).toFixed(2)))
    : roundedPaid;
  const changeReturn = Math.max(0, Number((parsedTendered - roundedPaid).toFixed(2)));

  const handleItemChange = (index: number, patch: Partial<EditableLineItem>) => {
    setItems((prev) =>
      prev.map((it, idx) => (idx === index ? { ...it, ...patch } : it))
    );
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddCatalogItem = (catalogItem: Item) => {
    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.item_id === catalogItem.id);
      if (existingIdx > -1) {
        return prev.map((it, idx) =>
          idx === existingIdx ? { ...it, quantity: Number(it.quantity) + 1 } : it
        );
      }
      return [
        ...prev,
        {
          item_id: catalogItem.id,
          description: catalogItem.name,
          quantity: 1,
          unit_price: Number(catalogItem.unit_price),
        },
      ];
    });
    setCatalogSearch('');
  };

  const handleAddCustomLine = () => {
    if (!customDesc.trim() || customQty <= 0 || customPrice < 0) return;
    setItems((prev) => [
      ...prev,
      {
        item_id: null,
        description: customDesc.trim(),
        quantity: customQty,
        unit_price: customPrice,
      },
    ]);
    setCustomDesc('');
    setCustomQty(1);
    setCustomPrice(0);
    setShowCustomAdd(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (items.length === 0) {
      setErrorMsg('A bill must have at least one line item.');
      return;
    }
    for (const it of items) {
      if (!it.description.trim()) {
        setErrorMsg('All line items must have a description.');
        return;
      }
      if (!it.quantity || it.quantity <= 0) {
        setErrorMsg(`Quantity for "${it.description}" must be greater than 0.`);
        return;
      }
      if (it.unit_price < 0) {
        setErrorMsg(`Unit price for "${it.description}" cannot be negative.`);
        return;
      }
    }
    if (roundedPaid < 0) {
      setErrorMsg('Paid amount cannot be negative.');
      return;
    }
    if (roundedPaid > newTotal) {
      setErrorMsg(
        `Paid amount (Rs. ${roundedPaid.toFixed(2)}) cannot exceed the new bill total (Rs. ${newTotal.toFixed(2)}). Click "Match Total" or adjust paid amount.`
      );
      return;
    }
    if (hasTenderedInput && parsedTendered < roundedPaid) {
      setErrorMsg(
        `Customer paying amount (Rs. ${parsedTendered.toFixed(2)}) cannot be less than Total Paid (Rs. ${roundedPaid.toFixed(2)}).`
      );
      return;
    }

    try {
      setSaving(true);
      const oldAdvance = Number(sale.advance_paid || 0);
      const nextAdvance =
        newBalanceDue > 0
          ? roundedPaid
          : Math.min(oldAdvance, roundedPaid);

      const updated = await updateFullSale(sale.id, {
        customer_name: customerName.trim() || null,
        customer_phone: customerPhone.trim() || null,
        order_status: orderStatus,
        notes: notes.trim() || null,
        items: items.map((it) => ({
          item_id: it.item_id ?? null,
          description: it.description.trim(),
          quantity: Number(it.quantity),
          unit_price: Number(it.unit_price),
        })),
        discount: Number((Number(discount) || 0).toFixed(2)),
        tax_amount: Number((Number(taxAmount) || 0).toFixed(2)),
        payment_method: paymentMethod,
        paid_amount: roundedPaid,
        advance_paid: Number(nextAdvance.toFixed(2)),
        tendered_amount: parsedTendered,
        edit_reason: editReason.trim() || null,
      });

      onSaved(updated);
      if (notifyWhatsAppOnSave && (customerPhone.trim() || updated.customer_phone)) {
        setWhatsappPromptState({ sale: updated, status: orderStatus });
      } else {
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save bill changes');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[92vh] border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">
                Edit Bill #{sale.bill_number}
              </h3>
              <p className="text-xs text-slate-400">
                Created{' '}
                {new Date(sale.created_at).toLocaleString('en-LK', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50">
          {/* Customer, Status & Notes */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Customer & Order Details
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
              <div className="sm:col-span-2">
                <CustomerLookupFields
                  customerName={customerName}
                  customerPhone={customerPhone}
                  onCustomerNameChange={setCustomerName}
                  onCustomerPhoneChange={setCustomerPhone}
                  layout="inline"
                  pageSize={6}
                  debounceMs={300}
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-500" />
                  <span>Order Status</span>
                </label>
                <select
                  value={orderStatus}
                  onChange={(e) => {
                    const nextStatus = e.target.value as OrderStatus;
                    setOrderStatus(nextStatus);
                    if (nextStatus !== (sale.order_status || 'completed') && customerPhone.trim()) {
                      setNotifyWhatsAppOnSave(true);
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-bold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="pending">⏳ Queued / Pending</option>
                  <option value="in_progress">⚙️ In Progress</option>
                  <option value="ready">🎉 Ready for Pickup</option>
                  <option value="completed">✅ Completed</option>
                  <option value="cancelled">❌ Cancelled</option>
                </select>
                {customerPhone.trim() && (
                  <label className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={notifyWhatsAppOnSave}
                      onChange={(e) => setNotifyWhatsAppOnSave(e.target.checked)}
                      className="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Send WhatsApp update after saving</span>
                  </label>
                )}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                Job Notes / Instructions
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional print specifications or notes..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Line Items Editor */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Bill Items ({items.length})
              </h4>
              <button
                type="button"
                onClick={() => setShowCustomAdd((v) => !v)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{showCustomAdd ? 'Close Custom Line' : '+ Add Custom Item'}</span>
              </button>
            </div>

            {/* Inline Custom Item Add */}
            {showCustomAdd && (
              <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-5">
                  <label className="text-[10px] font-bold text-amber-900 uppercase block mb-0.5">
                    Description
                  </label>
                  <input
                    type="text"
                    value={customDesc}
                    onChange={(e) => setCustomDesc(e.target.value)}
                    placeholder="e.g. Urgent Binding"
                    className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg text-xs focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-bold text-amber-900 uppercase block mb-0.5">
                    Qty
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={customQty}
                    onChange={(e) => setCustomQty(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-mono focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[10px] font-bold text-amber-900 uppercase block mb-0.5">
                    Unit Price (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-mono focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddCustomLine}
                    className="w-full py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs transition"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            {/* Quick Add from Catalog */}
            <div className="space-y-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search price list to add another service/item..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              {catalogSearch.trim() && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {filteredCatalog.length === 0 ? (
                    <span className="text-[11px] text-slate-400">No catalog items matched.</span>
                  ) : (
                    filteredCatalog.map((ci) => (
                      <button
                        key={ci.id}
                        type="button"
                        onClick={() => handleAddCatalogItem(ci)}
                        className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-lg text-[11px] font-semibold transition"
                      >
                        <Plus className="w-3 h-3 text-emerald-600" />
                        <span>{ci.name}</span>
                        <span className="font-mono text-emerald-700">
                          (Rs. {Number(ci.unit_price).toFixed(2)})
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Editable Items Table */}
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              <div className="hidden sm:grid sm:grid-cols-12 gap-2 bg-slate-100 px-3 py-2 text-[10px] font-bold uppercase text-slate-500">
                <div className="col-span-5">Description</div>
                <div className="col-span-2 text-center">Qty</div>
                <div className="col-span-2 text-right">Unit Price</div>
                <div className="col-span-2 text-right">Total</div>
                <div className="col-span-1 text-right"></div>
              </div>

              {items.map((item, idx) => {
                const lineTotal = (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 items-center bg-white"
                  >
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => handleItemChange(idx, { description: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="sm:col-span-2 flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleItemChange(idx, {
                            quantity: Math.max(1, Number(item.quantity) - 1),
                          })
                        }
                        className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          handleItemChange(idx, { quantity: parseFloat(e.target.value) || 0 })
                        }
                        className="w-14 px-1.5 py-1 border border-slate-200 rounded-lg text-xs font-mono font-bold text-center focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleItemChange(idx, { quantity: Number(item.quantity) + 1 })
                        }
                        className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.unit_price}
                        onChange={(e) =>
                          handleItemChange(idx, { unit_price: parseFloat(e.target.value) || 0 })
                        }
                        className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs font-mono text-right focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="sm:col-span-2 text-right font-mono font-bold text-xs text-slate-900">
                      Rs. {lineTotal.toFixed(2)}
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={items.length <= 1}
                        onClick={() => handleRemoveItem(idx)}
                        title={items.length <= 1 ? 'Bill must have at least 1 item' : 'Remove item'}
                        className={`p-1.5 rounded-lg transition ${
                          items.length <= 1
                            ? 'text-slate-300 cursor-not-allowed'
                            : 'text-rose-500 hover:bg-rose-50 hover:text-rose-700'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totals, Payment & Cashbook Adjustment */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Totals, Advance / Paid Amount & Balance
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left: Discount, Tax, Payment Method */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Discount (Rs.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={discount}
                      onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Tax (Rs.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={taxAmount}
                      onChange={(e) => setTaxAmount(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['cash', 'card', 'bank'] as PaymentMethod[]).map((m) => {
                      const Icon = m === 'cash' ? Banknote : m === 'card' ? CreditCard : Building2;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`flex items-center justify-center gap-1 py-1.5 rounded-xl text-xs font-bold capitalize border transition ${
                            paymentMethod === m
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{m}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Edit Reason / Note <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="e.g. Added extra prints / corrected quantity"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Right: Summary & Paid Amount */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>New Subtotal:</span>
                  <span className="font-mono font-semibold">Rs. {subtotal.toFixed(2)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount:</span>
                    <span className="font-mono font-semibold">- Rs. {Number(discount).toFixed(2)}</span>
                  </div>
                )}
                {taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax:</span>
                    <span className="font-mono font-semibold">Rs. {Number(taxAmount).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2 border-t border-slate-200 text-sm font-black text-slate-900">
                  <span>New Bill Total:</span>
                  <span className="font-mono text-base">Rs. {newTotal.toFixed(2)}</span>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700">
                      Total Paid / Advance (Rs.)
                    </label>
                    <span className="text-[10px] text-slate-500">
                      Prev paid: Rs. {oldPaid.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaidAmount(newTotal)}
                      className="px-2 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[10px] font-bold transition"
                    >
                      Match Total (Rs. {newTotal.toFixed(2)})
                    </button>
                    {oldPaid <= newTotal && Math.abs(roundedPaid - oldPaid) > 0.009 && (
                      <button
                        type="button"
                        onClick={() => setPaidAmount(oldPaid)}
                        className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10px] font-bold transition"
                      >
                        Keep Prior (Rs. {oldPaid.toFixed(2)})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPaidAmount(0)}
                      className="px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 text-[10px] font-bold transition"
                    >
                      Rs. 0
                    </button>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-700">Balance Due:</span>
                  <span
                    className={`font-mono font-black text-sm ${
                      newBalanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    Rs. {newBalanceDue.toFixed(2)}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700">
                      Customer Paying (Rs.)
                    </label>
                    <span className="text-[10px] text-slate-500">
                      Change: Rs. {changeReturn.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder={roundedPaid.toFixed(2)}
                    value={tenderedText}
                    onChange={(e) => setTenderedText(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {cashbookDelta !== 0 && (
                  <div
                    className={`p-2 rounded-xl text-[11px] font-semibold ${
                      cashbookDelta > 0
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {cashbookDelta > 0
                      ? `Cashbook will record +Rs. ${cashbookDelta.toFixed(2)} (Cash In)`
                      : `Cashbook will record -Rs. ${Math.abs(cashbookDelta).toFixed(2)} (Adjustment / Cash Out)`}
                  </div>
                )}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-100 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Bill Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
