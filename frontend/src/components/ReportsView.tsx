'use client';

import React, { useState, useEffect } from 'react';
import { DailyReport, MonthlyReport } from '../types';
import { fetchDailyReport, fetchMonthlyReport } from '../services/api';
import { RevenueView } from './RevenueView';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShieldCheck,
  AlertTriangle,
  Calendar,
  Layers,
  PieChart,
  RefreshCw,
  Landmark,
  Target,
  BarChart3,
  ArrowRight,
} from 'lucide-react';

interface ReportsViewProps {
  onNavigate?: (tab: 'register' | 'orders' | 'revenue' | 'cashbook' | 'expenses' | 'reports' | 'items' | 'businessPlan') => void;
  onBalanceUpdated?: () => void;
  initialSubTab?: 'summary' | 'revenue';
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  onNavigate,
  onBalanceUpdated,
  initialSubTab = 'summary',
}) => {
  const [subTab, setSubTab] = useState<'summary' | 'revenue'>(initialSubTab);
  const [mode, setMode] = useState<'daily' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );

  const [dailyData, setDailyData] = useState<DailyReport | null>(null);
  const [monthlyData, setMonthlyData] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (mode === 'daily') {
      loadDaily(selectedDate);
    } else {
      loadMonthly(selectedMonth);
    }
  }, [mode, selectedDate, selectedMonth]);

  const loadDaily = async (date: string) => {
    try {
      setLoading(true);
      const data = await fetchDailyReport(date);
      setDailyData(data);
    } catch (err) {
      console.error('Failed to load daily report:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadMonthly = async (month: string) => {
    try {
      setLoading(true);
      const data = await fetchMonthlyReport(month);
      setMonthlyData(data);
    } catch (err) {
      console.error('Failed to load monthly report:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
      {/* View Switcher & Date Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">
            Day Summary, Profit & Audit
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Always-visible profit, cash positions, and automated day-close reconciliation.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Mode Switcher */}
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setMode('daily')}
              className={`px-3 py-1.5 rounded-lg transition ${
                mode === 'daily'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily
            </button>
            <button
              onClick={() => setMode('monthly')}
              className={`px-3 py-1.5 rounded-lg transition ${
                mode === 'monthly'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly
            </button>
          </div>

          {/* Date Picker */}
          {mode === 'daily' ? (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          ) : (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          )}

          <button
            onClick={() => (mode === 'daily' ? loadDaily(selectedDate) : loadMonthly(selectedMonth))}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Sub-tab Navigation */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setSubTab('summary')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold text-sm border-b-2 transition -mb-px ${
            subTab === 'summary'
              ? 'border-emerald-600 text-emerald-800 bg-white rounded-t-xl shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Day Summary & Audit</span>
        </button>
        <button
          onClick={() => setSubTab('revenue')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold text-sm border-b-2 transition -mb-px ${
            subTab === 'revenue'
              ? 'border-emerald-600 text-emerald-800 bg-white rounded-t-xl shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <TrendingUp className="w-4 h-4 text-emerald-600" />
          <span>Revenue Breakdown (Sales)</span>
        </button>
      </div>

      {subTab === 'revenue' ? (
        <RevenueView
          embedded={true}
          initialMode={mode}
          initialDate={selectedDate}
          initialMonth={selectedMonth}
          onNavigate={onNavigate}
          onBalanceUpdated={onBalanceUpdated}
        />
      ) : loading ? (
        <div className="p-12 text-center text-slate-400 font-medium">Loading report metrics...</div>
      ) : mode === 'daily' && dailyData ? (
        <div className="space-y-6">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Sales Revenue */}
            <div
              onClick={() => setSubTab('revenue')}
              className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer group"
              title="Click to view itemized revenue breakdown"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase text-slate-400">Total Sales</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900 font-mono">
                Rs. {Number(dailyData.total_sales).toFixed(2)}
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                <span>{dailyData.sales_count} bill(s) issued today</span>
                <span className="text-[11px] font-semibold text-emerald-600 group-hover:translate-x-0.5 transition flex items-center gap-0.5">
                  Breakdown &rarr;
                </span>
              </div>
              {Number(dailyData.total_balance_due || 0) > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-[11px] font-bold text-amber-700">
                  <span>Unpaid Balance Today:</span>
                  <span className="font-mono">Rs. {Number(dailyData.total_balance_due).toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Total Expenses */}
            <div
              onClick={() => onNavigate?.('expenses')}
              className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-rose-400 hover:shadow-md transition-all cursor-pointer group"
              title="Click to redirect into Expenses tab"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase text-slate-400">Total Expenses</span>
                <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center group-hover:bg-rose-600 group-hover:text-white transition">
                  <TrendingDown className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-rose-600 font-mono">
                Rs. {Number(dailyData.total_expenses).toFixed(2)}
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                <span>{dailyData.expenses_count} expense record(s)</span>
                <span className="text-[11px] font-semibold text-rose-600 group-hover:translate-x-0.5 transition flex items-center gap-0.5">
                  Expenses Tab &rarr;
                </span>
              </div>
            </div>

            {/* Net Profit */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase text-slate-400">Net Profit (Day)</span>
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div
                className={`text-2xl font-black font-mono ${
                  Number(dailyData.net_profit) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                Rs. {Number(dailyData.net_profit).toFixed(2)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Sales − Expenses</div>
            </div>

            {/* Current Drawer Cash */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase text-slate-400">Physical Cash Balance</span>
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-amber-800 font-mono">
                Rs. {Number(dailyData.current_cashbook_balance).toFixed(2)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Live drawer running balance</div>
            </div>
          </div>

          {/* Payment Method Breakdown & 3-Way Reconciliation */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Payment Method Breakdown */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="font-bold text-base text-slate-900 mb-4 flex items-center gap-2">
                <PieChart className="w-4 h-4 text-slate-600" />
                <span>Payment Breakdown</span>
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-sm font-semibold text-slate-700">Cash Payments</span>
                  <span className="font-mono font-bold text-slate-900">
                    Rs. {Number(dailyData.cash_sales).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-sm font-semibold text-slate-700">Card Payments</span>
                  <span className="font-mono font-bold text-slate-900">
                    Rs. {Number(dailyData.card_sales).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-sm font-semibold text-slate-700">Bank Transfers</span>
                  <span className="font-mono font-bold text-slate-900">
                    Rs. {Number(dailyData.bank_sales).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 bg-emerald-50/80 rounded-xl border border-emerald-200">
                  <span className="text-xs font-bold uppercase text-emerald-800">Collected Today</span>
                  <span className="font-mono font-black text-emerald-800">
                    Rs. {Number(dailyData.total_collected ?? (Number(dailyData.cash_sales) + Number(dailyData.card_sales) + Number(dailyData.bank_sales))).toFixed(2)}
                  </span>
                </div>
                {Number(dailyData.pending_receivables || 0) > 0 && (
                  <div
                    onClick={() => onNavigate?.('orders')}
                    className="flex justify-between items-center p-3 bg-amber-50 rounded-xl border border-amber-200 cursor-pointer hover:bg-amber-100/70 transition"
                    title="Click to view orders with pending customer balances"
                  >
                    <span className="text-xs font-bold text-amber-900">All Pending Balances</span>
                    <span className="font-mono font-black text-amber-800">
                      Rs. {Number(dailyData.pending_receivables).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* 3-Way Reconciliation Audit Card */}
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    {dailyData.reconciliation.is_balanced ? (
                      <ShieldCheck className="w-6 h-6 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-6 h-6 text-amber-500" />
                    )}
                    <h3 className="font-bold text-base text-slate-900">
                      Day-End Audit Reconciliation
                    </h3>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      dailyData.reconciliation.is_balanced
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {dailyData.reconciliation.is_balanced ? 'Balanced' : 'Discrepancy'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed mb-4">
                  {dailyData.reconciliation.explanation}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Cashbook Running Balance
                    </span>
                    <span className="text-base font-black font-mono text-slate-900">
                      Rs. {Number(dailyData.reconciliation.cashbook_balance).toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Sum(Cash In) − Sum(Cash Out)
                    </span>
                    <span className="text-base font-black font-mono text-slate-900">
                      Rs. {Number(dailyData.reconciliation.calculated_cash_position).toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Variance / Difference
                    </span>
                    <span
                      className={`text-base font-black font-mono ${
                        dailyData.reconciliation.is_balanced
                          ? 'text-emerald-600'
                          : 'text-amber-600'
                      }`}
                    >
                      Rs. {Number(dailyData.reconciliation.difference).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 italic">
                * Rule: Assets (Cash + Inventory) ≈ Owner's Equity. Day reconciliation verifies no unrecorded cash left the drawer.
              </div>
            </div>
          </div>
        </div>
      ) : mode === 'monthly' && monthlyData ? (
        <div className="space-y-6">
          {/* Monthly KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              onClick={() => setSubTab('revenue')}
              className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer group"
              title="Click to view how revenue was created"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase text-slate-400 block">
                  Monthly Revenue
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded group-hover:bg-emerald-600 group-hover:text-white transition">
                  View Breakdown &rarr;
                </span>
              </div>
              <div className="text-2xl font-black text-slate-900 font-mono">
                Rs. {Number(monthlyData.total_sales).toFixed(2)}
              </div>
              <div className="text-xs text-slate-500 mt-1">{monthlyData.sales_count} bills</div>
            </div>

            <div
              onClick={() => onNavigate?.('expenses')}
              className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-rose-400 hover:shadow-md transition-all cursor-pointer group"
              title="Click to redirect into Expenses tab"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase text-slate-400 block">
                  Monthly Expenses
                </span>
                <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded group-hover:bg-rose-600 group-hover:text-white transition">
                  Expenses Tab &rarr;
                </span>
              </div>
              <div className="text-2xl font-black text-rose-600 font-mono">
                Rs. {Number(monthlyData.total_expenses).toFixed(2)}
              </div>
              <div className="text-xs text-slate-500 mt-1">{monthlyData.expenses_count} expenses</div>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
              <span className="text-xs font-bold uppercase text-slate-400 block mb-1">
                Net Profit
              </span>
              <div
                className={`text-2xl font-black font-mono ${
                  Number(monthlyData.net_profit) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                Rs. {Number(monthlyData.net_profit).toFixed(2)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Retained Earnings</div>
            </div>
          </div>

          {/* Owner Loan & Month-End Break-Even Progress Panel */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-100 text-blue-700">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Loan Installment & Month-End Break-Even Progress
                  </h3>
                  <p className="text-xs text-slate-500">
                    Target: Rs. 456,250 / month to cover Rs. 92,500 fixed overhead + Rs. 90,000 min 0% loan installment (70k Silva + 20k CMM)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Break-Even Progress:</span>
                <span className="font-mono font-bold text-sm text-slate-900">
                  {Math.round((Number(monthlyData.total_sales) / 456250) * 100)}%
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 rounded-full ${
                  Number(monthlyData.total_sales) >= 456250
                    ? 'bg-emerald-500'
                    : 'bg-blue-600'
                }`}
                style={{
                  width: `${Math.min(100, Math.max(0, (Number(monthlyData.total_sales) / 456250) * 100))}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-500 block">Fixed Overhead</span>
                <span className="font-mono font-bold text-slate-900 text-sm">Rs. 92,500.00</span>
                <span className="text-[10px] text-slate-400 block">Manager + Bills (No rent)</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-500 block">Min 0% Loan Installment</span>
                <span className="font-mono font-bold text-blue-700 text-sm">Rs. 90,000.00</span>
                <span className="text-[10px] text-slate-400 block">70k Silva (min) + 20k CMM</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-500 block">Break-Even Target</span>
                <span className="font-mono font-bold text-amber-700 text-sm">Rs. 456,250.00</span>
                <span className="text-[10px] text-slate-400 block">~Rs. 17,548 / day</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-500 block">Projected Month-End Reinvestment</span>
                <span
                  className={`font-mono font-black text-sm ${
                    Number(monthlyData.total_sales) * 0.4 - 92500 - 90000 >= 0
                      ? 'text-emerald-700'
                      : 'text-rose-600'
                  }`}
                >
                  {Number(monthlyData.total_sales) * 0.4 - 92500 - 90000 >= 0 ? '+' : ''}
                  Rs. {(Number(monthlyData.total_sales) * 0.4 - 92500 - 90000).toLocaleString('en-LK', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="text-[10px] text-slate-400 block">Based on 40% margin model</span>
              </div>
            </div>
          </div>

          {/* Breakdown grids */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Sales by Service Category */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-base text-slate-900">Sales by Category</h3>
                <button
                  onClick={() => setSubTab('revenue')}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-1"
                >
                  <span>Revenue Breakdown &rarr;</span>
                </button>
              </div>
              {Object.keys(monthlyData.category_breakdown).length === 0 ? (
                <p className="text-xs text-slate-400">No category sales data for this month.</p>
              ) : (
                <div className="space-y-3">
                  {Object.entries(monthlyData.category_breakdown).map(([cat, amount]) => (
                    <div
                      key={cat}
                      onClick={() => setSubTab('revenue')}
                      className="flex justify-between items-center text-sm p-1.5 -mx-1.5 rounded-lg hover:bg-emerald-50/60 cursor-pointer transition"
                      title="Click to view in Revenue Breakdown"
                    >
                      <span className="capitalize font-medium text-slate-700">{cat}</span>
                      <span className="font-mono font-bold text-slate-900">
                        Rs. {amount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Expenses by Category */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-base text-slate-900">Expenses by Category</h3>
                {onNavigate && (
                  <button
                    onClick={() => onNavigate('expenses')}
                    className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1"
                  >
                    <span>Expenses Tab &rarr;</span>
                  </button>
                )}
              </div>
              {Object.keys(monthlyData.expense_breakdown).length === 0 ? (
                <p className="text-xs text-slate-400">No expense records for this month.</p>
              ) : (
                <div className="space-y-3">
                  {Object.entries(monthlyData.expense_breakdown).map(([cat, amount]) => (
                    <div
                      key={cat}
                      onClick={() => onNavigate?.('expenses')}
                      className="flex justify-between items-center text-sm p-1.5 -mx-1.5 rounded-lg hover:bg-rose-50/60 cursor-pointer transition"
                      title="Click to redirect into Expenses Tab"
                    >
                      <span className="capitalize font-medium text-slate-700">{cat}</span>
                      <span className="font-mono font-bold text-rose-600">
                        Rs. {amount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
