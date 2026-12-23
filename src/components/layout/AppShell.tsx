import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  CreditCard,
  Globe,
  HelpCircle,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Sun,
  Truck,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { cn, formatDate } from '../../lib/utils';
import type { AppRoute } from '../../types';
import { Button, Modal } from '../ui/Primitives';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerManagerOnly?: boolean;
}

const PRIMARY_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'shipping', label: 'Shipping', icon: Truck },
  { id: 'finances', label: 'Finances', icon: Wallet, ownerManagerOnly: true },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'whatsapp', label: 'WhatsApp Tools', icon: MessageCircle },
  { id: 'storefront', label: 'Storefront', icon: Globe },
  { id: 'insights', label: 'Business Insights', icon: Lightbulb },
  { id: 'team', label: 'Team', icon: UserCog },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  children,
  onQuickCreateOrder,
  onQuickAddProduct,
  onQuickAddCustomer,
}: {
  children: React.ReactNode;
  onQuickCreateOrder: () => void;
  onQuickAddProduct: () => void;
  onQuickAddCustomer: () => void;
}) {
  const {
    workspace,
    userProfile,
    firebaseUser,
    memberRole,
    isDemoMode,
    route,
    setRoute,
    globalSearch,
    setGlobalSearch,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    incomingStorefrontOrders,
    theme,
    toggleTheme,
    logout,
  } = useOrderFlow();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const createRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (createRef.current && !createRef.current.contains(e.target as Node)) setCreateOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visibleNav = PRIMARY_NAV.filter((n) => !n.ownerManagerOnly || memberRole === 'owner' || memberRole === 'manager');
  const displayName = isDemoMode ? workspace?.ownerName || 'Haris Bilal' : userProfile?.displayName || firebaseUser?.displayName || 'Seller';
  const email = isDemoMode ? 'haris@zaraco.pk' : userProfile?.email || firebaseUser?.email || '';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const goTo = (id: AppRoute) => {
    setRoute(id);
    setMobileOpen(false);
  };

  const renderNavItems = (isMobile = false) => (
    <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
      {visibleNav.map((item) => {
        const active = route === item.id;
        const Icon = item.icon;
        const badgeCount =
          item.id === 'orders' && incomingStorefrontOrders.length > 0
            ? incomingStorefrontOrders.length
            : 0;
        return (
          <button
            key={item.id}
            onClick={() => goTo(item.id)}
            title={collapsed && !isMobile ? item.label : undefined}
            className={cn(
              'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[9px] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap',
              active
                ? 'bg-[#172554] text-white dark:bg-blue-600/20 dark:text-blue-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100',
              collapsed && !isMobile && 'justify-center px-0'
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {(!collapsed || isMobile) && (
              <>
                <span className="truncate flex-1 text-left">{item.label}</span>
                {badgeCount > 0 && (
                  <span className="text-[10px] font-mono tabular-nums font-semibold px-1.5 py-0.5 rounded bg-[#10B981] text-white">
                    {badgeCount}
                  </span>
                )}
              </>
            )}
          </button>
        );
      })}
    </nav>
  );

  const pageTitle = PRIMARY_NAV.find((n) => n.id === route)?.label || (route === 'billing' ? 'Subscription Plan' : 'Dashboard');

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col border-r border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#0F172A] sticky top-0 h-screen transition-[width] duration-200 shrink-0 no-print',
          collapsed ? 'w-[68px]' : 'w-[244px]'
        )}
      >
        <div className={cn('h-16 flex items-center border-b border-[#E2E8F0] dark:border-slate-800 px-3.5 shrink-0', collapsed ? 'justify-center' : 'justify-between')}>
          <button onClick={() => goTo('dashboard')} className="flex items-center gap-2.5 min-w-0 cursor-pointer">
            <div className="w-8 h-8 rounded-lg bg-[#172554] dark:bg-blue-600 text-white flex items-center justify-center font-display font-bold text-xs shrink-0">
              OF
            </div>
            {!collapsed && (
              <div className="min-w-0 text-left">
                <div className="font-display font-bold text-sm tracking-tight truncate">OrderFlow</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                  {workspace?.name}
                </div>
              </div>
            )}
          </button>
          {!collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="mx-auto mt-2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        {renderNavItems(false)}

        <div className="border-t border-[#E2E8F0] dark:border-slate-800 p-2.5 space-y-0.5 shrink-0">
          <button
            onClick={() => goTo('billing')}
            title={collapsed ? 'Subscription Plan' : undefined}
            className={cn(
              'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[9px] text-[13px] font-medium transition-colors cursor-pointer',
              route === 'billing'
                ? 'bg-[#172554] text-white dark:bg-blue-600/20 dark:text-blue-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800',
              collapsed && 'justify-center px-0'
            )}
          >
            <CreditCard className="w-4 h-4 shrink-0" />
            {!collapsed && (
              <span className="truncate flex-1 text-left">
                Plan · <span className="capitalize">{workspace?.plan || 'free'}</span>
              </span>
            )}
          </button>
          <button
            onClick={() => setHelpOpen(true)}
            title={collapsed ? 'Help & Support' : undefined}
            className={cn(
              'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[9px] text-[13px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors cursor-pointer',
              collapsed && 'justify-center px-0'
            )}
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">Help & Support</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-[268px] max-w-[85vw] bg-white dark:bg-[#0F172A] h-full flex flex-col border-r border-[#E2E8F0] dark:border-slate-800 z-10">
            <div className="h-16 flex items-center justify-between px-4 border-b border-[#E2E8F0] dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#172554] text-white flex items-center justify-center font-display font-bold text-xs">
                  OF
                </div>
                <div>
                  <div className="font-display font-bold text-sm">OrderFlow</div>
                  <div className="text-[11px] text-slate-500 truncate max-w-[140px]">{workspace?.name}</div>
                </div>
              </div>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg text-slate-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavItems(true)}
            <div className="border-t border-[#E2E8F0] dark:border-slate-800 p-3 space-y-1">
              <button onClick={() => goTo('billing')} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                <CreditCard className="w-4 h-4" />
                Subscription Plan
              </button>
              <button onClick={() => { setMobileOpen(false); setHelpOpen(true); }} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                <HelpCircle className="w-4 h-4" />
                Help & Support
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {isDemoMode && (
          <div className="bg-[#172554] text-white text-xs px-4 py-2 flex items-center justify-between gap-3 no-print">
            <span className="truncate">
              Demo workspace active — viewing sample Pakistani store data ({workspace?.name}). Changes stay in this browser session.
            </span>
            <button
              onClick={logout}
              className="font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in for real workspace
            </button>
          </div>
        )}

        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-b border-[#E2E8F0] dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block text-sm font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap shrink-0">
              {pageTitle}
            </div>
            <div className="relative max-w-sm w-full ml-1 sm:ml-4">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    setRoute('orders');
                  }
                }}
                placeholder="Search orders, phones, customers..."
                className="w-full h-9 pl-9 pr-3 rounded-[10px] text-xs sm:text-sm bg-slate-50 dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 border border-[#E2E8F0] dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#172554]/15 focus:border-[#172554]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-[10px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* Quick Create */}
            <div className="relative" ref={createRef}>
              <Button size="sm" onClick={() => setCreateOpen((o) => !o)} className="h-9 px-3">
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Create</span>
              </Button>
              {createOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-[12px] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-slate-700 shadow-lg py-1.5 z-40">
                  <button
                    onClick={() => { setCreateOpen(false); onQuickCreateOrder(); }}
                    className="w-full px-3.5 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4 text-slate-500" />
                    New Order
                  </button>
                  <button
                    onClick={() => { setCreateOpen(false); onQuickAddProduct(); }}
                    className="w-full px-3.5 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Package className="w-4 h-4 text-slate-500" />
                    Add Product
                  </button>
                  <button
                    onClick={() => { setCreateOpen(false); onQuickAddCustomer(); }}
                    className="w-full px-3.5 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-slate-500" />
                    Add Customer
                  </button>
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative h-9 w-9 rounded-[10px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-[12px] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-slate-700 shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between">
                    <span className="text-sm font-semibold">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllNotificationsRead}
                        className="text-xs font-medium text-[#172554] dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-700">
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">All caught up.</div>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            if (n.linkPath) setRoute(n.linkPath as AppRoute);
                            setNotifOpen(false);
                          }}
                          className={cn(
                            'w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer',
                            !n.read && 'bg-blue-50/40 dark:bg-blue-950/20'
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">{n.title}</p>
                            <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                              {formatDate(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{n.body}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-[10px] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-[#172554] dark:bg-blue-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-semibold truncate max-w-[120px]">{displayName}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{memberRole}</div>
                </div>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-[12px] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-slate-700 shadow-lg py-1.5 z-40">
                  <div className="px-3.5 py-2 border-b border-[#E2E8F0] dark:border-slate-700">
                    <p className="text-xs font-semibold truncate">{displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{email}</p>
                  </div>
                  <button
                    onClick={() => { setProfileOpen(false); setRoute('settings'); }}
                    className="w-full px-3.5 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-slate-500" />
                    Workspace settings
                  </button>
                  <button
                    onClick={() => { setProfileOpen(false); setRoute('billing'); }}
                    className="w-full px-3.5 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4 text-slate-500" />
                    Subscription plan
                  </button>
                  <button
                    onClick={() => { setProfileOpen(false); logout(); }}
                    className="w-full px-3.5 py-2 text-left text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    {isDemoMode ? 'Exit demo mode' : 'Sign out'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Help Modal */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Help & Quick Guide"
        description="Get the most out of OrderFlow"
        footer={<Button onClick={() => setHelpOpen(false)}>Close</Button>}
      >
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <div>
            <h4 className="font-semibold text-[#0F172A] dark:text-white">1. Track orders & payments separately</h4>
            <p className="text-xs mt-1">An order can be Shipped while still Unpaid (Cash on Delivery). Record actual collected cash inside Order Details so your COD balance and realized profit remain accurate.</p>
          </div>
          <div>
            <h4 className="font-semibold text-[#0F172A] dark:text-white">2. Safe return inventory policy</h4>
            <p className="text-xs mt-1">Marking an order as Returned does not automatically add units back to sellable stock. Inspect the returned parcel first, then click "Verify physical return & restock".</p>
          </div>
          <div>
            <h4 className="font-semibold text-[#0F172A] dark:text-white">3. Public storefront checkout link</h4>
            <p className="text-xs mt-1">Open the Storefront page to publish your catalog. Share the link on Instagram bio or WhatsApp — new customer submissions arrive in your Orders inbox without exposing private store data.</p>
          </div>
          <div>
            <h4 className="font-semibold text-[#0F172A] dark:text-white">4. Printable invoices & packing slips</h4>
            <p className="text-xs mt-1">Open any order and choose Print Invoice or Print Packing Slip for instant thermal/A4 printing.</p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
