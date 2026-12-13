'use client';

import React, { useState, useEffect } from 'react';
import { Navbar, AppTab } from '../components/Navbar';
import { RegisterView } from '../components/RegisterView';
import { OrdersView } from '../components/OrdersView';
import { WhatsAppCampaignsView } from '../components/WhatsAppCampaignsView';
import { RevenueView } from '../components/RevenueView';
import { CashbookView } from '../components/CashbookView';
import { ExpensesView } from '../components/ExpensesView';
import { ReportsView } from '../components/ReportsView';
import { ItemsView } from '../components/ItemsView';
import { BusinessPlanView } from '../components/BusinessPlanView';
import { OpeningFloatModal } from '../components/OpeningFloatModal';
import { WhatsAppConnectModal } from '../components/WhatsAppConnectModal';
import { fetchCashBalance, fetchWhatsAppStatus } from '../services/api';

export default function Home() {
  const [activeTab, setActiveTab] = useState<AppTab>('register');
  const [cashBalance, setCashBalance] = useState<number>(0);
  const [hasOpeningFloat, setHasOpeningFloat] = useState<boolean>(true);
  const [showFloatModal, setShowFloatModal] = useState<boolean>(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState<boolean>(false);
  const [isWhatsAppConnected, setIsWhatsAppConnected] = useState<boolean>(false);
  const [cashierName, setCashierName] = useState<string>('Counter Cashier');

  useEffect(() => {
    updateBalance(true);
    checkWhatsApp();
  }, []);

  const checkWhatsApp = async () => {
    try {
      const res = await fetchWhatsAppStatus();
      setIsWhatsAppConnected(!!res?.connected);
    } catch {
      // silent
    }
  };

  const updateBalance = async (isInitialLoad = false) => {
    try {
      const data = await fetchCashBalance();
      const balance = Number(data.running_balance) || 0;
      setCashBalance(balance);
      setHasOpeningFloat(data.has_opening_float);

      // If opening float has not been recorded yet for today, prompt the cashier
      if (isInitialLoad && !data.has_opening_float) {
        setShowFloatModal(true);
      }
    } catch (err) {
      console.warn('Could not fetch initial balance:', err);
    }
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-slate-100">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        cashBalance={cashBalance}
        cashierName={cashierName}
        hasOpeningFloat={hasOpeningFloat}
        onOpenDrawerModal={() => setShowFloatModal(true)}
        onOpenWhatsAppModal={() => setShowWhatsAppModal(true)}
        isWhatsAppConnected={isWhatsAppConnected}
      />

      <main className="flex-1 min-w-0 overflow-x-hidden">
        {activeTab === 'register' && (
          <RegisterView onSaleCompleted={() => updateBalance(false)} />
        )}
        {activeTab === 'orders' && (
          <OrdersView
            onNavigate={(tab) => setActiveTab(tab)}
            onBalanceUpdated={() => updateBalance(false)}
          />
        )}
        {activeTab === 'whatsappStudio' && <WhatsAppCampaignsView />}
        {activeTab === 'revenue' && (
          <RevenueView
            onNavigate={(tab) => setActiveTab(tab)}
            onBalanceUpdated={() => updateBalance(false)}
          />
        )}
        {activeTab === 'cashbook' && (
          <CashbookView onBalanceUpdated={() => updateBalance(false)} />
        )}
        {activeTab === 'expenses' && (
          <ExpensesView onExpenseAdded={() => updateBalance(false)} />
        )}
        {activeTab === 'reports' && (
          <ReportsView
            onNavigate={(tab) => setActiveTab(tab)}
            onBalanceUpdated={() => updateBalance(false)}
          />
        )}
        {activeTab === 'items' && <ItemsView />}
        {activeTab === 'businessPlan' && <BusinessPlanView />}
      </main>

      <OpeningFloatModal
        currentBalance={cashBalance}
        isOpen={showFloatModal}
        onClose={() => setShowFloatModal(false)}
        onFloatRecorded={() => updateBalance(false)}
      />

      <WhatsAppConnectModal
        isOpen={showWhatsAppModal}
        onClose={() => setShowWhatsAppModal(false)}
        onConnected={() => {
          setIsWhatsAppConnected(true);
        }}
      />
    </div>
  );
}
