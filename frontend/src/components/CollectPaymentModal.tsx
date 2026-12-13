'use client';

import React, { useState, useEffect } from 'react';
import { PaymentMethod, Sale } from '../types';
import { collectSalePayment } from '../services/api';
import {
  X,
  Wallet,
  Banknote,
  CreditCard,
  Building2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface CollectPaymentModalProps {
  isOpen: boolean;
  sale: Sale | null;
  onClose: () => void;
  onPaymentCollected: (updated: Sale) => void;
}

export const CollectPaymentModal: React.FC<CollectPaymentModalProps> = ({
  isOpen,
  sale,
  onClose,
  onPaymentCollected,
}) => {
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [markCompleted, setMarkCompleted] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && sale) {
      const bal = Number(sale.balance_due || 0);
      setAmount(bal);
      setPaymentMethod((sale.payment_method || 'cash') as PaymentMethod);
      setNote('');
      setMarkCompleted(sale.order_status !== 'completed');
      setErrorMsg(null);
    }
  }, [isOpen, sale]);

  if (!isOpen || !sale) return null;

  const total = Number(sale.total || 0);
  const paid = sale.paid_amount !== undefined && sale.paid_amount !== null ? Number(sale.paid_amount) : total;
  const remaining = Math.max(0, Number((total - paid).toFixed(2)));
  const payNum = Number((Number(amount) || 0).toFixed(2));
  const afterBalance = Math.max(0, Number((remaining - payNum).toFixed(2)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (payNum <= 0) {
      setErrorMsg('Please enter an amount greater than Rs. 0.00.');
      return;
    }
    if (payNum > remaining) {
      setErrorMsg(`Amount cannot exceed remaining balance of Rs. ${remaining.toFixed(2)}.`);
      return;
    }

    try {
      setSubmitting(true);
      const updated = await collectSalePayment(sale.id, {
        amount: payNum,
        payment_method: paymentMethod,
        note: note.trim() || undefined,
        mark_completed: markCompleted && afterBalance === 0,
      });
      onPaymentCollected(updated);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to collect balance payment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-emerald-700 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-emerald-200" />
            <div>
              <h3 className="font-bold text-base leading-tight">Collect Balance Payment</h3>
              <p className="text-xs text-emerald-100">
                Bill #{sale.bill_number} • {sale.customer_name || 'Walk-in Customer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-100 hover:text-white hover:bg-emerald-600 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Bill Financial Summary */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Bill Total:</span>
              <span className="font-mono font-bold text-slate-900">Rs. {total.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Already Paid (Advance / Prior):</span>
              <span className="font-mono font-bold">Rs. {paid.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-1.5 border-t border-slate-200 text-sm font-black text-amber-700">
              <span>Balance Due:</span>
              <span className="font-mono text-base">Rs. {remaining.toFixed(2)}</span>
            </div>
          </div>

          {/* Payment History if any */}
          {sale.payments && sale.payments.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Payment History
              </span>
              <div className="max-h-24 overflow-y-auto space-y-1 text-[11px] bg-slate-50 p-2 rounded-xl border border-slate-100">
                {sale.payments.map((p) => (
                  <div key={p.id} className="flex justify-between text-slate-600">
                    <span>
                      {new Date(p.created_at).toLocaleDateString('en-LK')} •{' '}
                      <span className="uppercase font-semibold">{p.payment_method}</span> (
                      {p.payment_type})
                    </span>
                    <span className="font-mono font-bold text-slate-800">
                      Rs. {Number(p.amount).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Amount Input */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">Amount Collecting Now (Rs.)</label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setAmount(remaining)}
                  className="px-2 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[10px] font-bold"
                >
                  Full Balance
                </button>
                <button
                  type="button"
                  onClick={() => setAmount(Number((remaining / 2).toFixed(2)))}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold"
                >
                  50%
                </button>
              </div>
            </div>
            <input
              type="number"
              min="0.01"
              max={remaining}
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-base font-mono font-black focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-500">
              <span>Remaining after this payment:</span>
              <span className={`font-mono font-bold ${afterBalance > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                Rs. {afterBalance.toFixed(2)} {afterBalance === 0 ? '(Paid in Full)' : ''}
              </span>
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">Payment Method</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['cash', 'card', 'bank'] as PaymentMethod[]).map((m) => {
                const Icon = m === 'cash' ? Banknote : m === 'card' ? CreditCard : Building2;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold capitalize border transition ${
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

          {/* Note */}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Note <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Balance settled at pickup"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Mark Completed toggle if paying full balance */}
          {afterBalance === 0 && sale.order_status !== 'completed' && (
            <label className="flex items-center gap-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl cursor-pointer text-xs font-semibold text-emerald-900">
              <input
                type="checkbox"
                checked={markCompleted}
                onChange={(e) => setMarkCompleted(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span>Mark order status as Completed (✅)</span>
            </label>
          )}

          {errorMsg && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-slate-300 text-slate-700 font-semibold rounded-xl text-sm hover:bg-slate-100 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || payNum <= 0}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm shadow-md transition disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Recording...' : 'Record Payment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
