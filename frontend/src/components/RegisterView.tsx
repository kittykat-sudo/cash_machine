'use client';

import React, { useState, useEffect } from 'react';
import { Item, CartItem, PaymentMethod, Sale, OrderStatus } from '../types';
import { fetchItems, createSale } from '../services/api';
import { KeypadModal } from './KeypadModal';
import { ReceiptModal } from './ReceiptModal';
import { RecentBillsModal } from './RecentBillsModal';
import { EditBillModal } from './EditBillModal';
import { CollectPaymentModal } from './CollectPaymentModal';
import { CustomerLookupFields } from './CustomerLookupFields';
import {
  Plus,
  Minus,
  Trash2,
  Printer,
  Edit2,
  Sparkles,
  Search,
  CreditCard,
  Banknote,
  Building2,
  RotateCcw,
  Clock,
  Receipt,
  Calculator,
  Wallet,
} from 'lucide-react';

interface RegisterViewProps {
  onSaleCompleted: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({ onSaleCompleted }) => {
  const [items, setItems] = useState<Item[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [isJobOrder, setIsJobOrder] = useState<boolean>(false);
  const [jobStatus, setJobStatus] = useState<OrderStatus>('pending');
  const [jobNotes, setJobNotes] = useState<string>('');
  const [discount, setDiscount] = useState<number>(0);
  const [taxAmount, setTaxAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentMode, setPaymentMode] = useState<'full' | 'advance'>('full');
  const [advanceText, setAdvanceText] = useState<string>('');
  const [customerPayingText, setCustomerPayingText] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  // Quick Bill History / Edit / Collect Balance modals right from Register
  const [recentBillsOpen, setRecentBillsOpen] = useState<boolean>(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [collectingSale, setCollectingSale] = useState<Sale | null>(null);

  // Keypad state
  const [keypadConfig, setKeypadConfig] = useState<{
    open: boolean;
    title: string;
    initialVal: number;
    unit?: string;
    onConfirm: (val: number) => void;
  }>({
    open: false,
    title: '',
    initialVal: 0,
    onConfirm: () => {},
  });

  // Custom Item Modal State
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customDescription, setCustomDescription] = useState('Custom Print Job');
  const [customPrice, setCustomPrice] = useState<number>(50);
  const [customQty, setCustomQty] = useState<number>(1);

  useEffect(() => {
    loadItems();
  }, []);

  const loadItems = async () => {
    try {
      setLoading(true);
      const data = await fetchItems();
      setItems(data);
    } catch (err) {
      console.error('Failed to fetch items:', err);
    } finally {
      setLoading(false);
    }
  };

  const categories = [
    { id: 'all', label: 'All Items' },
    { id: 'printing', label: 'Printing' },
    { id: 'photocopy', label: 'Photocopy' },
    { id: 'lamination', label: 'Lamination' },
    { id: 'binding', label: 'Binding' },
    { id: 'stationery', label: 'Stationery' },
    { id: 'other', label: 'Other / Custom' },
  ];

  const filteredItems = items.filter((item) => {
    const matchesCategory =
      activeCategory === 'all' || item.category.toLowerCase() === activeCategory.toLowerCase();
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.barcode && item.barcode.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const addItemToCart = (item: Item) => {
    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.item_id === item.id);
      const unitPrice = Number(item.unit_price);
      if (existingIdx > -1) {
        const next = [...prev];
        const newQty = next[existingIdx].quantity + 1;
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: newQty,
          line_total: newQty * unitPrice,
        };
        return next;
      } else {
        return [
          ...prev,
          {
            item_id: item.id,
            description: item.name,
            quantity: 1,
            unit_price: unitPrice,
            line_total: unitPrice,
          },
        ];
      }
    });
  };

  const updateQuantity = (index: number, newQty: number) => {
    if (newQty <= 0) {
      removeFromCart(index);
      return;
    }
    setCart((prev) => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        quantity: newQty,
        line_total: newQty * next[index].unit_price,
      };
      return next;
    });
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, idx) => idx !== index));
  };

  const clearCart = () => {
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setIsJobOrder(false);
    setJobStatus('pending');
    setJobNotes('');
    setDiscount(0);
    setTaxAmount(0);
    setPaymentMode('full');
    setAdvanceText('');
    setCustomerPayingText('');
  };

  const openKeypadForQty = (index: number) => {
    const item = cart[index];
    setKeypadConfig({
      open: true,
      title: `Quantity for: ${item.description}`,
      initialVal: item.quantity,
      unit: 'pcs',
      onConfirm: (val) => {
        if (val > 0) updateQuantity(index, val);
        setKeypadConfig((k) => ({ ...k, open: false }));
      },
    });
  };

  const openKeypadForPrice = (index: number) => {
    const item = cart[index];
    setKeypadConfig({
      open: true,
      title: `Unit Price for: ${item.description}`,
      initialVal: item.unit_price,
      unit: 'Rs.',
      onConfirm: (val) => {
        if (val >= 0) {
          setCart((prev) => {
            const next = [...prev];
            next[index] = {
              ...next[index],
              unit_price: val,
              line_total: next[index].quantity * val,
            };
            return next;
          });
        }
        setKeypadConfig((k) => ({ ...k, open: false }));
      },
    });
  };

  const openKeypadForDiscount = () => {
    setKeypadConfig({
      open: true,
      title: 'Enter Discount Amount',
      initialVal: discount,
      unit: 'Rs.',
      onConfirm: (val) => {
        setDiscount(val);
        setKeypadConfig((k) => ({ ...k, open: false }));
      },
    });
  };

  const subtotal = cart.reduce((acc, curr) => acc + curr.line_total, 0);
  const netTotal = Math.max(0, Number((subtotal - discount + taxAmount).toFixed(2)));
  const rawAdvanceVal = Math.max(0, Number((parseFloat(advanceText) || 0).toFixed(2)));
  const effectiveAdvance =
    paymentMode === 'full' ? netTotal : Math.min(rawAdvanceVal, netTotal);
  const balanceDue =
    paymentMode === 'full'
      ? 0
      : Math.max(0, Number((netTotal - effectiveAdvance).toFixed(2)));

  const amountToSettleNow = paymentMode === 'full' ? netTotal : effectiveAdvance;
  const hasCustomerPayingInput = customerPayingText.trim() !== '';
  const parsedCustomerPaying = hasCustomerPayingInput
    ? Math.max(0, Number((parseFloat(customerPayingText) || 0).toFixed(2)))
    : amountToSettleNow;
  const isShortPayment =
    hasCustomerPayingInput && parsedCustomerPaying < amountToSettleNow;
  const shortBy = Math.max(
    0,
    Number((amountToSettleNow - parsedCustomerPaying).toFixed(2))
  );
  const changeToReturn = Math.max(
    0,
    Number((parsedCustomerPaying - amountToSettleNow).toFixed(2))
  );

  const openKeypadForAdvance = () => {
    setKeypadConfig({
      open: true,
      title: `Advance Payment (Total Rs. ${netTotal.toFixed(2)})`,
      initialVal: effectiveAdvance,
      unit: 'Rs.',
      onConfirm: (val) => {
        const clamped = Math.min(Math.max(0, val), netTotal);
        setAdvanceText(clamped > 0 ? clamped.toString() : '0');
        setKeypadConfig((k) => ({ ...k, open: false }));
      },
    });
  };

  const openKeypadForCustomerPaying = () => {
    setKeypadConfig({
      open: true,
      title: `Customer Paying (Due Now Rs. ${amountToSettleNow.toFixed(2)})`,
      initialVal: parsedCustomerPaying,
      unit: 'Rs.',
      onConfirm: (val) => {
        setCustomerPayingText(val >= 0 ? val.toString() : '');
        setKeypadConfig((k) => ({ ...k, open: false }));
      },
    });
  };

  const addCustomItem = () => {
    if (!customDescription.trim() || customPrice <= 0) return;
    setCart((prev) => [
      ...prev,
      {
        item_id: null,
        description: customDescription.trim(),
        quantity: customQty,
        unit_price: customPrice,
        line_total: customQty * customPrice,
      },
    ]);
    setCustomModalOpen(false);
    setCustomDescription('Custom Print Job');
    setCustomPrice(50);
    setCustomQty(1);
  };

  const handleCheckout = async () => {
    if (cart.length === 0 || isShortPayment) return;
    try {
      setSubmitting(true);
      const isAdvance = paymentMode === 'advance';
      const created = await createSale({
        items: cart,
        discount,
        tax_amount: taxAmount,
        payment_method: paymentMethod,
        advance_paid: isAdvance ? effectiveAdvance : 0,
        paid_amount: isAdvance ? effectiveAdvance : netTotal,
        tendered_amount: parsedCustomerPaying,
        customer_name: customerName.trim() || null,
        customer_phone: customerPhone.trim() || null,
        order_status: isJobOrder ? jobStatus : 'completed',
        notes: isJobOrder && jobNotes.trim() ? jobNotes.trim() : null,
      });

      setCompletedSale(created);
      clearCart();
      onSaleCompleted();
    } catch (err: any) {
      alert(`Error completing sale: ${err.message || err}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-56px)] md:h-screen overflow-hidden">
      {/* LEFT: Item Selection & Categories (Counter Speed Grid) */}
      <div className="flex-1 flex flex-col p-4 overflow-hidden border-r border-slate-200">
        {/* Search & Custom Item Bar */}
        <div className="flex items-center gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search print services or enter barcode..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
            />
          </div>

          <button
            onClick={() => setCustomModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl shadow-sm transition whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>+ Custom Line</span>
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none shrink-0">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold tracking-wide uppercase transition whitespace-nowrap shrink-0 shadow-sm ${
                activeCategory === cat.id
                  ? 'bg-slate-900 text-white ring-2 ring-emerald-500'
                  : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Large Items Grid */}
        <div className="flex-1 overflow-y-auto pr-1 mt-2">
          {loading ? (
            <div className="flex items-center justify-center h-48 text-slate-400 font-medium">
              Loading catalog items...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-slate-400">
              <p>No items found in this category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => addItemToCart(item)}
                  className="group relative flex flex-col justify-between p-3.5 bg-white hover:bg-emerald-50 active:bg-emerald-100 rounded-2xl border-2 border-slate-200 hover:border-emerald-500 transition-all text-left shadow-sm min-h-[95px]"
                >
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm leading-snug line-clamp-2">
                      {item.name}
                    </h4>
                    <span className="inline-block mt-0.5 text-[11px] text-slate-500 uppercase tracking-wider font-semibold">
                      /{item.unit}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2 pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-400 font-medium">LKR</span>
                    <span className="text-base font-extrabold text-emerald-700 group-hover:text-emerald-800 font-mono">
                      Rs. {Number(item.unit_price).toFixed(2)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Running Bill Panel (Receipt Tape) */}
      <div className="w-full lg:w-[440px] bg-white flex flex-col h-full shadow-lg border-l border-slate-200">
        {/* Running Bill Header */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-bold text-slate-900 text-base">Current Bill</h2>
            <p className="text-xs text-slate-500">{cart.length} item(s) on receipt</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRecentBillsOpen(true)}
              className="flex items-center gap-1 text-xs text-slate-700 hover:text-slate-950 font-semibold px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 transition shadow-sm"
              title="View, edit bills, or collect advance balances"
            >
              <Receipt className="w-3.5 h-3.5 text-emerald-600" />
              <span>Edit / Bills</span>
            </button>
            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="flex items-center gap-1 text-xs text-rose-600 hover:text-rose-800 font-semibold px-2 py-1.5 rounded-lg hover:bg-rose-50 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Receipt Line Items List */}
        <div className="flex-1 min-h-[120px] overflow-y-auto p-3 space-y-2 divide-y divide-slate-100">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
              <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                <Printer className="w-8 h-8 text-slate-300" />
              </div>
              <p className="font-semibold text-sm">Receipt is Empty</p>
              <p className="text-xs text-slate-400 mt-1 max-w-[220px]">
                Tap any product button on the left to start ringing up the sale.
              </p>
            </div>
          ) : (
            cart.map((line, idx) => (
              <div key={idx} className="pt-2 first:pt-0 flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-slate-800 truncate">
                    {line.description}
                  </div>
                  <button
                    type="button"
                    onClick={() => openKeypadForPrice(idx)}
                    className="text-xs text-slate-500 hover:text-emerald-700 font-mono flex items-center gap-1"
                    title="Tap to adjust unit price"
                  >
                    <span>Rs. {line.unit_price.toFixed(2)} each</span>
                    <Edit2 className="w-2.5 h-2.5 opacity-60" />
                  </button>
                </div>

                {/* Quantity Controls & Quick Keypad */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    onClick={() => updateQuantity(idx, line.quantity - 1)}
                    className="w-6 h-6 flex items-center justify-center text-slate-600 hover:bg-white rounded-lg transition"
                  >
                    <Minus className="w-3 h-3" />
                  </button>

                  <button
                    onClick={() => openKeypadForQty(idx)}
                    className="px-2 text-xs font-bold text-slate-800 hover:bg-white hover:text-emerald-700 rounded-md transition font-mono"
                    title="Tap to type custom quantity"
                  >
                    {line.quantity}
                  </button>

                  <button
                    onClick={() => updateQuantity(idx, line.quantity + 1)}
                    className="w-6 h-6 flex items-center justify-center text-slate-600 hover:bg-white rounded-lg transition"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                {/* Line Total */}
                <div className="text-right min-w-[75px]">
                  <div className="font-bold text-sm text-slate-900 font-mono">
                    Rs. {line.line_total.toFixed(2)}
                  </div>
                  <button
                    onClick={() => removeFromCart(idx)}
                    className="text-[10px] text-rose-500 hover:text-rose-700 flex items-center gap-0.5 justify-end w-full"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                    <span>remove</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Bill Summary & Payment Method */}
        <div className="bg-slate-50 border-t border-slate-200 flex flex-col max-h-[60vh] shrink-0">
          <div className="p-3.5 overflow-y-auto space-y-2.5">
            {/* Subtotal & Adjustments */}
            <div className="space-y-1 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span className="font-semibold text-slate-800 font-mono">
                  Rs. {subtotal.toFixed(2)}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <button
                  onClick={openKeypadForDiscount}
                  className="flex items-center gap-1 text-emerald-700 font-medium hover:underline"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Discount:</span>
                </button>
                <span className="font-semibold text-emerald-700 font-mono">
                  - Rs. {discount.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Customer Name & WhatsApp Phone (Debounced Paginated Directory Lookup) */}
            <div className="space-y-2">
              <CustomerLookupFields
                customerName={customerName}
                customerPhone={customerPhone}
                onCustomerNameChange={setCustomerName}
                onCustomerPhoneChange={setCustomerPhone}
                layout="stacked"
                pageSize={6}
                debounceMs={300}
              />

              {/* Order Fulfillment Type Toggle (Instant vs Job Order) */}
              <div className="pt-0.5">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    Order Type & Progress
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-1 bg-slate-200/80 p-0.5 rounded-xl text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setIsJobOrder(false)}
                    className={`py-1 rounded-lg transition ${
                      !isJobOrder
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ⚡ Instant Sale
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsJobOrder(true)}
                    className={`py-1 rounded-lg transition ${
                      isJobOrder
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    📁 Job Order
                  </button>
                </div>

                {/* Extra controls if Job Order */}
                {isJobOrder && (
                  <div className="mt-2 p-2 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-emerald-950 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-emerald-700" />
                        <span>Initial Progress:</span>
                      </span>
                      <select
                        value={jobStatus}
                        onChange={(e) => setJobStatus(e.target.value as OrderStatus)}
                        className="bg-white border border-emerald-300 text-emerald-900 text-[11px] rounded-lg px-2 py-0.5 font-bold focus:outline-none"
                      >
                        <option value="pending">⏳ Queued / Waiting</option>
                        <option value="in_progress">⚙️ Printing / Processing</option>
                        <option value="ready">🎉 Ready for Pickup</option>
                      </select>
                    </div>

                    <div>
                      <input
                        type="text"
                        placeholder="Special job instructions (e.g. 50 spiral sets)..."
                        value={jobNotes}
                        onChange={(e) => setJobNotes(e.target.value)}
                        className="w-full px-2.5 py-1 bg-white border border-emerald-200 rounded-lg text-[11px] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Payment Method Selector */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide block mb-1">
                Payment Method
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['cash', 'card', 'bank'] as PaymentMethod[]).map((m) => {
                  const Icon = m === 'cash' ? Banknote : m === 'card' ? CreditCard : Building2;
                  const isSelected = paymentMethod === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-bold capitalize transition border ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{m}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Full vs Advance Payment Toggle */}
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1">
                Payment Mode (Full / Advance)
              </label>
              <div className="grid grid-cols-2 gap-1 bg-slate-200/80 p-0.5 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMode('full');
                    setAdvanceText('');
                  }}
                  className={`py-1 rounded-lg transition ${
                    paymentMode === 'full'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ✅ Full Payment
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMode('advance');
                  }}
                  className={`py-1 rounded-lg transition flex items-center justify-center gap-1 ${
                    paymentMode === 'advance'
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Wallet className="w-3 h-3" />
                  <span>Advance / Balance</span>
                </button>
              </div>

              {paymentMode === 'full' ? (
                <div className="mt-2 p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-emerald-950 whitespace-nowrap">
                      Customer Paying (Rs.):
                    </label>
                    <div className="flex items-center gap-1 flex-1 max-w-[175px]">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder={netTotal.toFixed(2)}
                        value={customerPayingText}
                        onChange={(e) => setCustomerPayingText(e.target.value)}
                        className="w-full px-2.5 py-1 bg-white border border-emerald-300 rounded-lg text-xs font-mono font-bold text-right focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={openKeypadForCustomerPaying}
                        title="Open keypad"
                        className="p-1.5 bg-white border border-emerald-300 rounded-lg text-emerald-800 hover:bg-emerald-100 transition"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Cash Note Chips */}
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setCustomerPayingText('')}
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold transition ${
                        !hasCustomerPayingInput
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white hover:bg-emerald-100 border-emerald-200 text-emerald-900'
                      }`}
                    >
                      Exact
                    </button>
                    {[500, 1000, 2000, 5000].map((noteVal) => (
                      <button
                        key={noteVal}
                        type="button"
                        onClick={() => setCustomerPayingText(noteVal.toString())}
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold transition ${
                          customerPayingText === noteVal.toString()
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white hover:bg-emerald-100 border-emerald-200 text-emerald-900'
                        }`}
                      >
                        Rs. {noteVal}
                      </button>
                    ))}
                  </div>

                  {/* Change / Balance to Return */}
                  <div className="pt-1.5 border-t border-emerald-200/80 flex items-center justify-between text-[11px]">
                    {isShortPayment ? (
                      <>
                        <span className="text-rose-700 font-bold">
                          Short by: <span className="font-mono">Rs. {shortBy.toFixed(2)}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentMode('advance');
                            setAdvanceText(parsedCustomerPaying.toString());
                            setCustomerPayingText('');
                          }}
                          className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold transition"
                        >
                          Switch to Advance
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-slate-600 font-semibold">
                          Paying: <span className="font-mono font-bold text-slate-900">Rs. {parsedCustomerPaying.toFixed(2)}</span>
                        </span>
                        <span className="text-emerald-800 font-extrabold">
                          Balance Return: <span className="font-mono text-xs">Rs. {changeToReturn.toFixed(2)}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-2 p-2.5 bg-amber-50/80 border border-amber-200 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-amber-950 whitespace-nowrap">
                      Advance Paid (Rs.):
                    </label>
                    <div className="flex items-center gap-1 flex-1 max-w-[170px]">
                      <input
                        type="number"
                        min="0"
                        max={netTotal}
                        step="any"
                        placeholder="0.00"
                        value={advanceText}
                        onChange={(e) => setAdvanceText(e.target.value)}
                        className="w-full px-2.5 py-1 bg-white border border-amber-300 rounded-lg text-xs font-mono font-bold text-right focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <button
                        type="button"
                        onClick={openKeypadForAdvance}
                        title="Open keypad"
                        className="p-1.5 bg-white border border-amber-300 rounded-lg text-amber-800 hover:bg-amber-100 transition"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Quick percentage buttons */}
                  <div className="flex flex-wrap gap-1">
                    {[
                      { label: 'Rs. 0 (Pay Later)', val: '0' },
                      { label: '25%', val: Number((netTotal * 0.25).toFixed(2)).toString() },
                      { label: '50%', val: Number((netTotal * 0.5).toFixed(2)).toString() },
                      { label: '75%', val: Number((netTotal * 0.75).toFixed(2)).toString() },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setAdvanceText(preset.val)}
                        className="px-2 py-0.5 rounded-md bg-white hover:bg-amber-100 border border-amber-200 text-[10px] font-bold text-amber-900 transition"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* Balance summary */}
                  <div className="pt-1.5 border-t border-amber-200/80 flex items-center justify-between text-[11px]">
                    <span className="text-emerald-800 font-semibold">
                      Paid Now: <span className="font-mono font-bold">Rs. {effectiveAdvance.toFixed(2)}</span>
                    </span>
                    <span className="text-rose-700 font-extrabold">
                      Balance Due: <span className="font-mono">Rs. {balanceDue.toFixed(2)}</span>
                    </span>
                  </div>

                  {/* Customer Paying & Change Return for Advance */}
                  {effectiveAdvance > 0 && (
                    <div className="pt-1.5 border-t border-amber-200/80 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-bold text-amber-950 whitespace-nowrap">
                          Customer Paying (Rs.):
                        </label>
                        <div className="flex items-center gap-1 flex-1 max-w-[170px]">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder={effectiveAdvance.toFixed(2)}
                            value={customerPayingText}
                            onChange={(e) => setCustomerPayingText(e.target.value)}
                            className="w-full px-2.5 py-1 bg-white border border-amber-300 rounded-lg text-xs font-mono font-bold text-right focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                          <button
                            type="button"
                            onClick={openKeypadForCustomerPaying}
                            title="Open keypad"
                            className="p-1.5 bg-white border border-amber-300 rounded-lg text-amber-800 hover:bg-amber-100 transition"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        {isShortPayment ? (
                          <span className="text-rose-700 font-bold">
                            Cash given is less than advance by Rs. {shortBy.toFixed(2)}
                          </span>
                        ) : (
                          <>
                            <span className="text-slate-600 font-semibold">
                              Cash Given: <span className="font-mono font-bold">Rs. {parsedCustomerPaying.toFixed(2)}</span>
                            </span>
                            <span className="text-emerald-800 font-extrabold">
                              Balance Return: <span className="font-mono">Rs. {changeToReturn.toFixed(2)}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {balanceDue > 0 && !customerName.trim() && !customerPhone.trim() && (
                    <p className="text-[10px] text-amber-800 italic leading-tight">
                      Tip: Enter customer name or WhatsApp number above to track who owes this balance.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Large Total & Print Button (Pinned at bottom) */}
          <div className="px-4 py-3 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
            <div>
              <span className="text-[11px] text-slate-500 font-bold block uppercase">
                {paymentMode === 'advance' && balanceDue > 0 ? 'Net Total / Balance' : 'Net Total'}
              </span>
              <span className="text-xl font-black text-slate-900 font-mono tracking-tight block leading-tight">
                Rs. {netTotal.toFixed(2)}
              </span>
              {paymentMode === 'advance' && balanceDue > 0 && (
                <span className="text-[11px] font-bold text-amber-700 font-mono block">
                  Adv: Rs. {effectiveAdvance.toFixed(0)} • Bal: Rs. {balanceDue.toFixed(2)}
                </span>
              )}
              {changeToReturn > 0 && !isShortPayment && (
                <span className="text-[11px] font-bold text-emerald-700 font-mono block">
                  Return: Rs. {changeToReturn.toFixed(2)}
                </span>
              )}
            </div>

            <button
              onClick={handleCheckout}
              disabled={cart.length === 0 || submitting || isShortPayment}
              className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-extrabold text-sm shadow-lg transition-all ${
                cart.length === 0 || submitting || isShortPayment
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : paymentMode === 'advance' && balanceDue > 0
                  ? 'bg-amber-600 hover:bg-amber-700 active:scale-98 text-white shadow-amber-600/30'
                  : 'bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white shadow-emerald-600/30'
              }`}
            >
              <Printer className="w-5 h-5" />
              <span>
                {submitting
                  ? 'Recording...'
                  : paymentMode === 'advance' && balanceDue > 0
                  ? 'Save Advance Bill'
                  : 'Print & Complete'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Keypad Modal */}
      {keypadConfig.open && (
        <KeypadModal
          title={keypadConfig.title}
          initialValue={keypadConfig.initialVal}
          unit={keypadConfig.unit}
          onConfirm={keypadConfig.onConfirm}
          onClose={() => setKeypadConfig((k) => ({ ...k, open: false }))}
        />
      )}

      {/* Custom Item Quick Entry Modal */}
      {customModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <span>Add Custom Print / Service</span>
            </h3>

            <div className="space-y-3 mb-5">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="e.g. Thesis Hardcover Binding"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Unit Price (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={customQty}
                    onChange={(e) => setCustomQty(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="text-right text-xs text-slate-500">
                Total: <span className="font-bold text-slate-800 font-mono">Rs. {(customPrice * customQty).toFixed(2)}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={addCustomItem}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm shadow transition"
              >
                Add to Receipt
              </button>
              <button
                onClick={() => setCustomModalOpen(false)}
                className="px-4 py-2.5 border border-slate-300 text-slate-700 font-semibold rounded-xl text-sm hover:bg-slate-100 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bill Receipt Preview Modal */}
      {completedSale && (
        <ReceiptModal
          sale={completedSale}
          onClose={() => setCompletedSale(null)}
          onSaleUpdated={(updated) => {
            setCompletedSale(updated);
            onSaleCompleted();
          }}
        />
      )}

      {/* Recent Bills Modal */}
      <RecentBillsModal
        isOpen={recentBillsOpen}
        onClose={() => setRecentBillsOpen(false)}
        onEditBill={(sale) => setEditingSale(sale)}
        onCollectBalance={(sale) => setCollectingSale(sale)}
        onViewReceipt={(sale) => setCompletedSale(sale)}
      />

      {/* Edit Bill Modal */}
      <EditBillModal
        isOpen={Boolean(editingSale)}
        sale={editingSale}
        onClose={() => setEditingSale(null)}
        onSaved={(updated) => {
          setCompletedSale(updated);
          onSaleCompleted();
        }}
      />

      {/* Collect Balance Payment Modal */}
      <CollectPaymentModal
        isOpen={Boolean(collectingSale)}
        sale={collectingSale}
        onClose={() => setCollectingSale(null)}
        onPaymentCollected={(updated) => {
          setCompletedSale(updated);
          onSaleCompleted();
        }}
      />
    </div>
  );
};
