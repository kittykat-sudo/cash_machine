'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  ShoppingCart,
  TrendingUp,
  BookOpen,
  Receipt,
  BarChart3,
  Settings2,
  Wallet,
  Landmark,
  Clock,
  ImagePlus,
  Pin,
  PinOff,
  ChevronRight,
  ChevronLeft,
  Menu,
  X,
} from 'lucide-react';

export type AppTab =
  | 'register'
  | 'orders'
  | 'whatsappStudio'
  | 'revenue'
  | 'cashbook'
  | 'expenses'
  | 'reports'
  | 'items'
  | 'businessPlan';

interface NavbarProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  cashBalance: number;
  cashierName: string;
  hasOpeningFloat: boolean;
  onOpenDrawerModal: () => void;
  onOpenWhatsAppModal?: () => void;
  isWhatsAppConnected?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  cashBalance,
  cashierName,
  hasOpeningFloat,
  onOpenDrawerModal,
  onOpenWhatsAppModal,
  isWhatsAppConnected,
}) => {
  const [isPinned, setIsPinned] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isTouchExpanded, setIsTouchExpanded] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const sidebarRef = useRef<HTMLElement | null>(null);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressHoverUntilLeaveRef = useRef(false);

  const isExpanded = isPinned || isHovered || isTouchExpanded;

  const tabs = [
    { id: 'register', label: 'Cash Register', icon: ShoppingCart },
    { id: 'orders', label: 'Orders & WhatsApp', icon: Clock },
    { id: 'whatsappStudio', label: 'Proofs & Bulk Ads', icon: ImagePlus },
    { id: 'revenue', label: 'Revenue', icon: TrendingUp },
    { id: 'cashbook', label: 'Cashbook', icon: BookOpen },
    { id: 'expenses', label: 'Expenses', icon: Receipt },
    { id: 'reports', label: 'Day Summary & Profit', icon: BarChart3 },
    { id: 'items', label: 'Price List', icon: Settings2 },
    { id: 'businessPlan', label: 'Loan & Month-End', icon: Landmark },
  ] as const;

  const cashierInitials = cashierName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'CC';

  const formattedBalance = Number(cashBalance).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) {
        clearTimeout(leaveTimerRef.current);
      }
    };
  }, []);

  // Auto-collapse touch-expanded desktop sidebar when tapping/clicking outside
  useEffect(() => {
    if (!isTouchExpanded || isPinned) return;

    const handleOutsidePointer = (event: MouseEvent | TouchEvent) => {
      if (sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) {
        setIsTouchExpanded(false);
      }
    };

    document.addEventListener('mousedown', handleOutsidePointer);
    document.addEventListener('touchstart', handleOutsidePointer);
    return () => {
      document.removeEventListener('mousedown', handleOutsidePointer);
      document.removeEventListener('touchstart', handleOutsidePointer);
    };
  }, [isTouchExpanded, isPinned]);

  // Close expanded/mobile sidebar on Escape
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileOpen(false);
        if (!isPinned) {
          setIsHovered(false);
          setIsTouchExpanded(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPinned]);

  const handleMouseEnter = () => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (suppressHoverUntilLeaveRef.current) return;
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    suppressHoverUntilLeaveRef.current = false;
    if (isPinned) return;
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
    }
    leaveTimerRef.current = setTimeout(() => {
      setIsHovered(false);
      setIsTouchExpanded(false);
    }, 160);
  };

  const collapseIfUnpinned = () => {
    setIsMobileOpen(false);
    if (!isPinned) {
      if (leaveTimerRef.current) {
        clearTimeout(leaveTimerRef.current);
        leaveTimerRef.current = null;
      }
      suppressHoverUntilLeaveRef.current = true;
      setIsHovered(false);
      setIsTouchExpanded(false);
    }
  };

  const handleTabSelect = (tabId: NavbarProps['activeTab']) => {
    setActiveTab(tabId);
    collapseIfUnpinned();
  };

  const handleDrawerClick = () => {
    collapseIfUnpinned();
    onOpenDrawerModal();
  };

  const handleWhatsAppClick = () => {
    collapseIfUnpinned();
    onOpenWhatsAppModal?.();
  };

  const handleToggleExpand = () => {
    if (isExpanded) {
      setIsPinned(false);
      setIsHovered(false);
      setIsTouchExpanded(false);
      suppressHoverUntilLeaveRef.current = true;
    } else {
      suppressHoverUntilLeaveRef.current = false;
      setIsTouchExpanded(true);
    }
  };

  const handleTogglePin = () => {
    setIsPinned((prev) => {
      const next = !prev;
      if (!next) {
        setIsHovered(false);
        setIsTouchExpanded(false);
        suppressHoverUntilLeaveRef.current = true;
      }
      return next;
    });
  };

  const renderSidebarBody = (expanded: boolean, isMobileDrawer = false) => (
    <div className="flex flex-col h-full w-full overflow-hidden">
      {/* Brand Header */}
      <div className="px-2.5 py-3.5 border-b border-slate-800/90 flex items-center shrink-0">
        <button
          type="button"
          onClick={() => {
            if (!isMobileDrawer && !expanded) {
              suppressHoverUntilLeaveRef.current = false;
              setIsTouchExpanded(true);
            }
          }}
          className="w-12 shrink-0 flex items-center justify-center focus:outline-none"
          title="Chathura Printers — Cash Register & POS"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center font-bold text-lg text-slate-950 shadow-sm shadow-emerald-500/20">
            CP
          </div>
        </button>

        <div
          className={`min-w-0 flex-1 pr-1 transition-opacity duration-150 ${
            expanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <h1 className="font-bold text-sm tracking-tight leading-tight text-white whitespace-nowrap truncate">
            CHATHURA PRINTERS
          </h1>
          <span className="text-[11px] text-slate-400 whitespace-nowrap block">
            Cash Register &amp; POS
          </span>
        </div>

        {expanded && !isMobileDrawer && (
          <button
            type="button"
            onClick={handleTogglePin}
            className={`shrink-0 p-1.5 rounded-lg transition border ${
              isPinned
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25'
                : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            title={isPinned ? 'Unpin sidebar (enable auto-collapse)' : 'Pin sidebar open'}
            aria-label={isPinned ? 'Unpin sidebar' : 'Pin sidebar open'}
          >
            {isPinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
          </button>
        )}

        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2.5 space-y-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabSelect(tab.id)}
              title={!expanded ? tab.label : undefined}
              className={`w-full h-10 flex items-center rounded-xl text-sm font-medium transition-colors overflow-hidden ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <span className="w-12 shrink-0 flex items-center justify-center">
                <Icon className="w-[18px] h-[18px]" />
              </span>
              <span
                className={`pr-3 whitespace-nowrap truncate transition-opacity duration-150 ${
                  expanded ? 'opacity-100' : 'opacity-0'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Status & Quick Actions */}
      <div className="px-2.5 py-3 border-t border-slate-800/90 space-y-2 shrink-0 bg-slate-900/95">
        {/* Cash Drawer */}
        <button
          type="button"
          onClick={handleDrawerClick}
          className={`w-full h-[52px] flex items-center rounded-xl border transition-all text-left shadow-sm overflow-hidden ${
            hasOpeningFloat
              ? 'bg-slate-800 hover:bg-slate-700/90 border-slate-700 text-white'
              : 'bg-amber-950/70 border-amber-500/80 text-amber-200 hover:bg-amber-900/80 ring-2 ring-amber-500/40'
          }`}
          title={`Cash Drawer: Rs. ${formattedBalance}${!hasOpeningFloat ? ' (Set Float)' : ''} — Click to view or set morning drawer float`}
        >
          <span className="w-[46px] shrink-0 flex items-center justify-center relative">
            <Wallet className={`w-5 h-5 ${hasOpeningFloat ? 'text-emerald-400' : 'text-amber-400'}`} />
            {!hasOpeningFloat && !expanded && (
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-slate-900 animate-pulse absolute -top-1 right-2.5" />
            )}
          </span>
          <div
            className={`min-w-0 flex-1 pr-3 transition-opacity duration-150 ${
              expanded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Cash Drawer</span>
              {!hasOpeningFloat && (
                <span className="text-[9px] px-1.5 py-0.5 bg-amber-400 text-slate-950 font-extrabold rounded uppercase leading-none">
                  Set Float
                </span>
              )}
            </div>
            <div className="text-sm font-bold text-emerald-400 font-mono truncate whitespace-nowrap">
              Rs. {formattedBalance}
            </div>
          </div>
        </button>

        {/* WhatsApp Status */}
        {onOpenWhatsAppModal && (
          <button
            type="button"
            onClick={handleWhatsAppClick}
            className={`w-full h-10 flex items-center rounded-xl border text-xs font-semibold transition shadow-sm overflow-hidden ${
              isWhatsAppConnected
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/60'
                : 'bg-amber-950/60 border-amber-500/60 text-amber-300 hover:bg-amber-900/60'
            }`}
            title={isWhatsAppConnected ? 'WhatsApp 0718865022 Connected' : 'Click to Link WhatsApp 0718865022'}
          >
            <span className="w-[46px] shrink-0 flex items-center justify-center relative">
              <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.529 1.831.815 2.791.815 3.182 0 5.768-2.586 5.768-5.767.001-3.18-2.585-5.766-5.768-5.766zm9.965 5.766c0 5.519-4.481 10-10 10-1.748 0-3.385-.45-4.819-1.238l-7.177 1.88 1.916-6.996c-.859-1.488-1.353-3.216-1.353-5.056 0-5.519 4.481-10 10-10 5.519 0 10 4.481 10 10z" />
              </svg>
              {!expanded && (
                <span
                  className={`w-2 h-2 rounded-full ring-2 ring-slate-900 absolute -top-0.5 right-3 ${
                    isWhatsAppConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
              )}
            </span>
            <div
              className={`flex items-center gap-1.5 pr-3 whitespace-nowrap truncate transition-opacity duration-150 ${
                expanded ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isWhatsAppConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span>{isWhatsAppConnected ? '0718865022' : 'Link WhatsApp'}</span>
            </div>
          </button>
        )}

        {/* Cashier Status */}
        <div
          className="w-full h-10 flex items-center rounded-xl overflow-hidden"
          title={`${cashierName} — Online`}
        >
          <span className="w-12 shrink-0 flex items-center justify-center relative">
            <span className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[11px] font-bold text-slate-200">
              {cashierInitials}
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-900 absolute bottom-0 right-2" />
          </span>
          <div
            className={`min-w-0 flex-1 pr-2 transition-opacity duration-150 ${
              expanded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="text-xs font-semibold text-slate-200 truncate whitespace-nowrap">
              {cashierName}
            </div>
            <div className="text-[10px] text-emerald-400 whitespace-nowrap">Online</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Compact Header (< md) */}
      <header className="md:hidden h-14 bg-slate-900 text-white px-3 flex items-center justify-between gap-2 shadow-md sticky top-0 z-30 no-print shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center font-bold text-sm text-slate-950 shrink-0">
            CP
          </div>
          <span className="font-bold text-sm tracking-tight truncate">CHATHURA PRINTERS</span>
        </div>

        <button
          type="button"
          onClick={handleDrawerClick}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold shrink-0 transition ${
            hasOpeningFloat
              ? 'bg-slate-800 border-slate-700 text-emerald-400'
              : 'bg-amber-950/70 border-amber-500/80 text-amber-300 ring-1 ring-amber-500/50'
          }`}
          title="Cash Drawer"
        >
          <Wallet className={`w-3.5 h-3.5 ${hasOpeningFloat ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span>Rs. {formattedBalance}</span>
        </button>
      </header>

      {/* Mobile Slide-over Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] no-print"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Slide-over Left Sidebar */}
      <aside
        className={`md:hidden fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white border-r border-slate-800 shadow-2xl transform transition-transform duration-200 ease-out no-print ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderSidebarBody(true, true)}
      </aside>

      {/* Desktop Layout Spacer (reserves collapsed rail width, or full width when pinned) */}
      <div
        className={`hidden md:block shrink-0 transition-[width] duration-200 ease-out no-print ${
          isPinned ? 'w-64' : 'w-[68px]'
        }`}
        aria-hidden="true"
      />

      {/* Desktop Auto-Collapsing Left Sidebar */}
      <aside
        ref={sidebarRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`hidden md:flex fixed inset-y-0 left-0 z-40 flex-col bg-slate-900 text-white border-r border-slate-800 transition-[width,box-shadow] duration-200 ease-out no-print ${
          isExpanded
            ? isPinned
              ? 'w-64 shadow-lg'
              : 'w-64 shadow-2xl shadow-slate-950/60'
            : 'w-[68px] shadow-md'
        }`}
      >
        {/* Edge Collapse / Expand Handle */}
        <button
          type="button"
          onClick={handleToggleExpand}
          className="absolute -right-3 top-6 z-50 w-6 h-6 rounded-full bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-emerald-600 hover:border-emerald-500 shadow-md flex items-center justify-center transition-colors"
          title={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
          aria-label={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          {isExpanded ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>

        {renderSidebarBody(isExpanded, false)}
      </aside>
    </>
  );
};
