/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { OrderFlowProvider, useOrderFlow } from './context/OrderFlowContext';
import { AuthScreen } from './components/auth/AuthScreen';
import { OnboardingWizard } from './components/auth/OnboardingWizard';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './components/dashboard/DashboardView';
import { OrdersView } from './components/orders/OrdersView';
import { CreateOrderModal } from './components/orders/CreateOrderModal';
import { OrderDetailDrawer } from './components/orders/OrderDetailDrawer';
import { ProductEditorModal, ProductsView } from './components/products/ProductsView';
import { InventoryView } from './components/inventory/InventoryView';
import { CustomerModal, CustomersView } from './components/customers/CustomersView';
import { ShippingView } from './components/shipping/ShippingView';
import { FinancesView } from './components/finances/FinancesView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { WhatsAppView } from './components/whatsapp/WhatsAppView';
import { StorefrontSettingsView } from './components/storefront/StorefrontSettingsView';
import { PublicStorefrontPage } from './components/storefront/PublicStorefrontPage';
import {
  BillingView,
  InsightsView,
  SettingsView,
  TeamView,
} from './components/saas/TeamBillingSettingsViews';
import { ErrorBoundaryFallback, Skeleton, ToastViewport } from './components/ui/Primitives';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorBoundaryFallback
          error={this.state.error}
          onReset={() => {
            this.setState({ error: null });
            window.location.reload();
          }}
        />
      );
    }
    return this.props.children;
  }
}

function getStoreSlugFromUrl(): string | null {
  const hash = window.location.hash;
  if (hash.startsWith('#/store/')) {
    const slug = hash.replace('#/store/', '').split('?')[0].trim();
    if (slug) return slug;
  }
  const path = window.location.pathname;
  if (path.startsWith('/store/')) {
    const slug = path.replace('/store/', '').split('/')[0].trim();
    if (slug) return slug;
  }
  return null;
}

function OrderFlowRouter() {
  const {
    authReady,
    loadingWorkspace,
    firebaseUser,
    isDemoMode,
    workspace,
    route,
    orders,
    selectedOrderId,
    setSelectedOrderId,
    toasts,
    dismissToast,
  } = useOrderFlow();

  const [storeSlug, setStoreSlug] = useState<string | null>(() => getStoreSlugFromUrl());
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);

  useEffect(() => {
    const onHash = () => setStoreSlug(getStoreSlugFromUrl());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const openStorePreview = (slug: string) => {
    window.location.hash = `#/store/${slug}`;
    setStoreSlug(slug);
  };

  const closeStorePreview = () => {
    window.location.hash = '';
    setStoreSlug(null);
  };

  // Public customer-facing storefront route (no auth required)
  if (storeSlug) {
    return (
      <>
        <PublicStorefrontPage
          slug={storeSlug}
          onBack={firebaseUser || isDemoMode ? closeStorePreview : undefined}
        />
        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!authReady || loadingWorkspace) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] p-6 max-w-6xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-28" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (!firebaseUser && !isDemoMode) {
    return (
      <>
        <AuthScreen />
        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!workspace) {
    return (
      <>
        <OnboardingWizard />
        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const selectedOrder = selectedOrderId ? orders.find((o) => o.id === selectedOrderId) || null : null;

  return (
    <>
      <AppShell
        onQuickCreateOrder={() => setCreateOrderOpen(true)}
        onQuickAddProduct={() => setAddProductOpen(true)}
        onQuickAddCustomer={() => setAddCustomerOpen(true)}
      >
        {route === 'dashboard' && (
          <DashboardView
            onCreateOrder={() => setCreateOrderOpen(true)}
            onAddProduct={() => setAddProductOpen(true)}
            onAddCustomer={() => setAddCustomerOpen(true)}
          />
        )}
        {route === 'orders' && <OrdersView onCreateOrder={() => setCreateOrderOpen(true)} />}
        {route === 'products' && <ProductsView onAddProduct={() => setAddProductOpen(true)} />}
        {route === 'inventory' && <InventoryView />}
        {route === 'customers' && <CustomersView onAddCustomer={() => setAddCustomerOpen(true)} />}
        {route === 'shipping' && <ShippingView />}
        {route === 'finances' && <FinancesView />}
        {route === 'analytics' && <AnalyticsView />}
        {route === 'whatsapp' && <WhatsAppView />}
        {route === 'storefront' && <StorefrontSettingsView onPreviewStorefront={openStorePreview} />}
        {route === 'insights' && <InsightsView />}
        {route === 'team' && <TeamView />}
        {route === 'settings' && <SettingsView />}
        {route === 'billing' && <BillingView />}
      </AppShell>

      <CreateOrderModal open={createOrderOpen} onClose={() => setCreateOrderOpen(false)} />
      <ProductEditorModal open={addProductOpen} onClose={() => setAddProductOpen(false)} />
      <CustomerModal open={addCustomerOpen} onClose={() => setAddCustomerOpen(false)} />
      <OrderDetailDrawer order={selectedOrder} onClose={() => setSelectedOrderId(null)} />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <OrderFlowProvider>
        <OrderFlowRouter />
      </OrderFlowProvider>
    </ErrorBoundary>
  );
}
