'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Sale } from '../types';
import { fetchSales } from '../services/api';
import { X, Search, Edit3, Wallet, Printer, RefreshCw, Receipt } from 'lucide-react';

interface RecentBillsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEditBill: (sale: Sale) => void;
  onCollectBalance: (sale: Sale) => void;
  onViewReceipt: (sale: Sale) => void;
}

export const RecentBillsModal: React.FC<RecentBillsModalProps> = ({
  isOpen,
  onClose,
  onEditBill,
  onCollectBalance,
  onViewReceipt,
}) => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [onlyBalanceDue, setOnlyBalanceDue] = useState(false);

  const loadSales = async () => {
    try {
      setLoading(true);
      const data = await fetchSales({
        limit: 100,
        has_balance: onlyBalanceDue ? true : undefined,
      });
      setSales(data);
    } catch (err) {
      console.error('Failed to load recent bills:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadSales();
    }
  }, [isOpen, onlyBalanceDue]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter(
      (s) =>
        s.bill_number.toLowerCase().includes(q) ||
        (s.customer_name && s.customer_name.toLowerCase().includes(q)) ||
        (s.customer_phone && s.customer_phone.toLowerCase().includes(q)) ||
        (s.items || []).some((i) => i.description.toLowerCase().includes(q))
    );
  }, [sales, search]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[88vh] border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-bold text-base">Recent Bills & Balances</h3>
              <p className="text-xs text-slate-400">
                Edit any bill, collect remaining advance balances, or reprint receipts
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

        {/* Search & Filter */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bill #, customer name, phone, or item..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyBalanceDue((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
              onlyBalanceDue
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            💰 Balance Due Only
          </button>

          <button
            type="button"
            onClick={loadSales}
            className="p-2 rounded-xl bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {loading ? (
            <div className="py-12 text-center text-slate-400 text-sm">Loading bills...</div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              No matching bills found.
            </div>
          ) : (
            filtered.map((sale) => {
              const bal = Number(sale.balance_due || 0);
              const paid =
                sale.paid_amount !== undefined && sale.paid_amount !== null
                  ? Number(sale.paid_amount)
                  : Number(sale.total);
              return (
                <div
                  key={sale.id}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-xs text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                        {sale.bill_number}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate">
                        {sale.customer_name || 'Walk-in Customer'}
                      </span>
                      {sale.order_status === 'cancelled' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                          Cancelled
                        </span>
                      )}
                      {bal > 0 && sale.order_status !== 'cancelled' && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                          Bal: Rs. {bal.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(sale.created_at).toLocaleString('en-LK', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}{' '}
                      • {sale.items?.length || 0} item(s) • Total:{' '}
                      <span className="font-mono font-bold text-slate-800">
                        Rs. {Number(sale.total).toFixed(2)}
                      </span>
                      {bal > 0 && (
                        <span className="text-emerald-700 font-semibold">
                          {' '}
                          (Paid: Rs. {paid.toFixed(2)})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {bal > 0 && sale.order_status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onCollectBalance(sale);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition shadow-sm"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Collect</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditBill(sale);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-sm"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onViewReceipt(sale);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Bill</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
