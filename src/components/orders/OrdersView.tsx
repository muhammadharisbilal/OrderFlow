import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Inbox,
  Plus,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import {
  exportToCsv,
  formatDate,
  formatMoney,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
} from '../../lib/utils';
import type { OrderStatus, PaymentStatus } from '../../types';
import { Button, Card, EmptyState, Input, Select, StatusText, statusToTone } from '../ui/Primitives';

const PAGE_SIZE = 12;

export function OrdersView({
  onCreateOrder,
}: {
  onCreateOrder: () => void;
}) {
  const {
    workspace,
    orders,
    globalSearch,
    setSelectedOrderId,
    bulkChangeOrderStatus,
    incomingStorefrontOrders,
    acceptIncomingOrder,
    dismissIncomingOrder,
    pushToast,
  } = useOrderFlow();

  const currency = workspace?.currency || 'PKR';
  const [search, setSearch] = useState(globalSearch);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>('Confirmed');
  const [page, setPage] = useState(1);

  React.useEffect(() => {
    setSearch(globalSearch);
  }, [globalSearch]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (statusFilter !== 'all' && o.orderStatus !== statusFilter) return false;
        if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
        if (!q) return true;
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          o.customerCity.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        sortOrder === 'newest'
          ? b.createdAt.localeCompare(a.createdAt)
          : a.createdAt.localeCompare(b.createdAt)
      );
  }, [orders, search, statusFilter, paymentFilter, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleAll = () => {
    const pageIds = paged.map((o) => o.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleBulkUpdate = async () => {
    if (!selectedIds.length) return;
    const count = await bulkChangeOrderStatus(selectedIds, bulkStatus);
    setSelectedIds([]);
    pushToast('success', 'Bulk update complete', `Updated ${count} orders to ${bulkStatus}.`);
  };

  const handleExport = () => {
    exportToCsv(
      `orderflow-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered.map((o) => ({
        OrderNumber: o.orderNumber,
        Date: formatDate(o.createdAt),
        Customer: o.customerName,
        Phone: o.customerPhone,
        City: o.customerCity,
        Source: o.source,
        OrderStatus: o.orderStatus,
        PaymentStatus: o.paymentStatus,
        PaymentMethod: o.paymentMethod,
        Subtotal: o.subtotal,
        Discount: o.discount,
        DeliveryCharge: o.deliveryCharge,
        Total: o.total,
        Paid: o.amountPaid,
        BalanceDue: o.balanceDue,
        Courier: o.courierName || '',
        TrackingNumber: o.trackingNumber || '',
      }))
    );
    pushToast('success', 'Orders exported', `${filtered.length} rows downloaded as CSV.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold tracking-tight">Orders</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {filtered.length} matching orders · Order status and payment status tracked independently
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button size="sm" onClick={onCreateOrder}>
            <Plus className="w-3.5 h-3.5" />
            Create Order
          </Button>
        </div>
      </div>

      {/* Incoming Public Storefront Inbox */}
      {incomingStorefrontOrders.length > 0 && (
        <Card className="p-4 bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              <Inbox className="w-4 h-4 text-[#10B981]" />
              {incomingStorefrontOrders.length} incoming storefront order{incomingStorefrontOrders.length > 1 ? 's' : ''} awaiting review
            </div>
          </div>
          <div className="divide-y divide-emerald-200/70 dark:divide-emerald-900/70">
            {incomingStorefrontOrders.map((inc) => (
              <div key={inc.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-semibold text-[#0F172A] dark:text-slate-100">{inc.customerName}</span>
                  <span className="text-slate-500"> · {inc.customerPhone} · {inc.customerCity} · </span>
                  <span className="font-mono tabular-nums font-semibold">{formatMoney(inc.total, currency)}</span>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {inc.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button size="sm" variant="emerald" onClick={() => acceptIncomingOrder(inc)}>
                    <Check className="w-3.5 h-3.5" />
                    Accept Order
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => dismissIncomingOrder(inc.id)}>
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Filter Bar */}
      <Card className="p-3.5">
        <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="relative lg:col-span-4">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search order ID, customer, phone..."
              className="pl-8 h-9 text-xs"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="lg:col-span-3 h-9 text-xs">
            <option value="all">All order statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
          <Select value={paymentFilter} onChange={(e) => { setPaymentFilter(e.target.value); setPage(1); }} className="lg:col-span-3 h-9 text-xs">
            <option value="all">All payment statuses</option>
            {PAYMENT_STATUSES.map((s: PaymentStatus) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
          <Select value={sortOrder} onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')} className="lg:col-span-2 h-9 text-xs">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Select>
        </div>

        {selectedIds.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium tabular-nums">{selectedIds.length} orders selected</span>
            <div className="flex items-center gap-2">
              <Select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value as OrderStatus)} className="h-8 text-xs w-44">
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
              <Button size="sm" onClick={handleBulkUpdate}>Apply Status</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>Clear</Button>
            </div>
          </div>
        )}
      </Card>

      {/* Orders Table / Mobile Cards */}
      <Card className="overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No orders found"
            description={
              orders.length === 0
                ? 'Create your first order from WhatsApp, Instagram, or your public storefront.'
                : 'Try adjusting your search or filter selections.'
            }
            action={
              orders.length === 0 ? (
                <Button size="sm" onClick={onCreateOrder}>
                  <Plus className="w-3.5 h-3.5" />
                  Create First Order
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => { setSearch(''); setStatusFilter('all'); setPaymentFilter('all'); }}>
                  Reset Filters
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-[#E2E8F0] dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="w-10 px-4 py-2.5 text-left">
                      <input
                        type="checkbox"
                        checked={paged.length > 0 && paged.every((o) => selectedIds.includes(o.id))}
                        onChange={toggleAll}
                        aria-label="Select page orders"
                      />
                    </th>
                    <th className="px-3 py-2.5 text-left font-medium">Order</th>
                    <th className="px-3 py-2.5 text-left font-medium">Customer</th>
                    <th className="px-3 py-2.5 text-left font-medium hidden md:table-cell">Source</th>
                    <th className="px-3 py-2.5 text-left font-medium">Status</th>
                    <th className="px-3 py-2.5 text-left font-medium hidden sm:table-cell">Payment</th>
                    <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                  {paged.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(order.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(order.id) ? prev.filter((id) => id !== order.id) : [...prev, order.id]
                            )
                          }
                          aria-label={`Select order ${order.orderNumber}`}
                        />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-xs text-[#172554] dark:text-blue-400">
                          {order.orderNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">{formatDate(order.createdAt)}</div>
                      </td>
                      <td className="px-3 py-3 min-w-[160px]">
                        <div className="font-medium text-xs text-[#0F172A] dark:text-slate-100">{order.customerName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{order.customerPhone} · {order.customerCity}</div>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-400 hidden md:table-cell">
                        {order.source}
                      </td>
                      <td className="px-3 py-3">
                        <StatusText label={order.orderStatus} tone={statusToTone(order.orderStatus)} />
                      </td>
                      <td className="px-3 py-3 hidden sm:table-cell">
                        <StatusText label={order.paymentStatus} tone={statusToTone(order.paymentStatus)} />
                        {order.balanceDue > 0 && (
                          <div className="text-[10px] font-mono tabular-nums text-slate-400">
                            Due {formatMoney(order.balanceDue, currency)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums text-xs font-semibold">{formatMoney(order.total, currency)}</div>
                        <div className="text-[10px] text-slate-400">{order.paymentMethod}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 tabular-nums">Page {page} of {totalPages}</span>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                  <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
