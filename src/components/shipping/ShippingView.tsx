import React, { useMemo, useState } from 'react';
import { ExternalLink, Truck } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { COURIER_PRESETS, formatDate, formatMoney, isSafeHttpUrl } from '../../lib/utils';
import type { Order } from '../../types';
import { Button, Card, Field, Input, Modal, Select, StatusText, statusToTone } from '../ui/Primitives';

export function ShippingView() {
  const { workspace, orders, updateOrder, changeOrderStatus, setSelectedOrderId, pushToast } = useOrderFlow();
  const currency = workspace?.currency || 'PKR';
  const [tab, setTab] = useState<'awaiting' | 'shipped' | 'delivered' | 'returned'>('awaiting');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [courierName, setCourierName] = useState('TCS');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [markShipped, setMarkShipped] = useState(true);

  const buckets = useMemo(() => {
    return {
      awaiting: orders.filter((o) => ['Pending Confirmation', 'Confirmed', 'Processing', 'Ready to Ship'].includes(o.orderStatus)),
      shipped: orders.filter((o) => o.orderStatus === 'Shipped'),
      delivered: orders.filter((o) => o.orderStatus === 'Delivered'),
      returned: orders.filter((o) => ['Return Requested', 'Returned'].includes(o.orderStatus)),
    };
  }, [orders]);

  const list = buckets[tab];

  const openTrackingModal = (o: Order) => {
    setEditingOrder(o);
    setCourierName(o.courierName || 'TCS');
    setTrackingNumber(o.trackingNumber || '');
    setTrackingUrl(o.trackingUrl || '');
    setMarkShipped(o.orderStatus !== 'Shipped' && o.orderStatus !== 'Delivered');
  };

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    const preset = COURIER_PRESETS.find((c) => c.name === courierName);
    const derived =
      trackingUrl.trim() ||
      (preset?.trackingTemplate && trackingNumber.trim()
        ? `${preset.trackingTemplate}${encodeURIComponent(trackingNumber.trim())}`
        : '');
    await updateOrder(editingOrder.id, {
      courierName,
      trackingNumber: trackingNumber.trim(),
      trackingUrl: derived,
    });
    if (markShipped && ['Pending Confirmation', 'Confirmed', 'Processing', 'Ready to Ship'].includes(editingOrder.orderStatus)) {
      await changeOrderStatus(
        editingOrder.id,
        'Shipped',
        `Dispatched via ${courierName}${trackingNumber.trim() ? ` (CN# ${trackingNumber.trim()})` : ''}`,
        true
      );
    } else {
      pushToast('success', 'Tracking details updated');
    }
    setEditingOrder(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-display font-bold tracking-tight">Shipping & Delivery</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage courier handoffs, tracking numbers, and Pakistani courier tracking links.
        </p>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4">
          <p className="text-xs text-slate-500">Awaiting Shipment</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1 text-amber-600">{buckets.awaiting.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">In Transit / Shipped</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1 text-blue-600">{buckets.shipped.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Delivered</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1 text-[#10B981]">{buckets.delivered.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Returned / Requested</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1 text-orange-600">{buckets.returned.length}</p>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-slate-100 dark:bg-slate-800 w-fit">
        {([
          ['awaiting', `Awaiting (${buckets.awaiting.length})`],
          ['shipped', `Shipped (${buckets.shipped.length})`],
          ['delivered', `Delivered (${buckets.delivered.length})`],
          ['returned', `Returned (${buckets.returned.length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === key ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-xs' : 'text-slate-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
              <tr>
                <th className="text-left px-4 py-2.5 font-medium">Order</th>
                <th className="text-left px-3 py-2.5 font-medium">Destination</th>
                <th className="text-left px-3 py-2.5 font-medium">Courier / Tracking</th>
                <th className="text-left px-3 py-2.5 font-medium">Status</th>
                <th className="text-right px-3 py-2.5 font-medium">COD Due</th>
                <th className="text-right px-4 py-2.5 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {list.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3">
                    <button onClick={() => setSelectedOrderId(o.id)} className="font-mono font-semibold text-[#172554] dark:text-blue-400 hover:underline cursor-pointer">
                      {o.orderNumber}
                    </button>
                    <div className="text-[11px] text-slate-500">{formatDate(o.createdAt)}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-medium">{o.customerName}</div>
                    <div className="text-[11px] text-slate-500">{o.customerCity} · {o.customerPhone}</div>
                  </td>
                  <td className="px-3 py-3">
                    {o.courierName ? (
                      <div>
                        <span className="font-medium">{o.courierName}</span>
                        {o.trackingNumber && <div className="font-mono text-[11px] text-slate-500">{o.trackingNumber}</div>}
                        {o.trackingUrl && isSafeHttpUrl(o.trackingUrl) && (
                          <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] text-[#172554] dark:text-blue-400 hover:underline">
                            Open Tracking <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400">Not assigned</span>
                    )}
                  </td>
                  <td className="px-3 py-3"><StatusText label={o.orderStatus} tone={statusToTone(o.orderStatus)} /></td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums font-medium">{formatMoney(o.balanceDue, currency)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => openTrackingModal(o)}>
                      <Truck className="w-3 h-3" />
                      {o.trackingNumber ? 'Edit' : 'Dispatch'}
                    </Button>
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">No orders in this shipment stage.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-4 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="font-semibold text-[#0F172A] dark:text-slate-100">Courier API Automation:</span>{' '}
          Live airway bill booking for TCS, Leopards, Trax, and PostEx requires your merchant API credentials (not yet configured). Manual tracking numbers and direct courier lookup links are fully active.
        </div>
      </Card>

      <Modal
        open={Boolean(editingOrder)}
        onClose={() => setEditingOrder(null)}
        title={`Dispatch / Tracking — ${editingOrder?.orderNumber || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingOrder(null)}>Cancel</Button>
            <Button onClick={handleSaveTracking}>Save Details</Button>
          </>
        }
      >
        <form onSubmit={handleSaveTracking} className="space-y-3.5">
          <Field label="Courier provider">
            <Select value={courierName} onChange={(e) => setCourierName(e.target.value)}>
              {COURIER_PRESETS.map((c) => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Tracking / CN number">
            <Input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} className="font-mono" placeholder="e.g., 7729401823" />
          </Field>
          <Field label="Custom tracking URL (optional)" hint="Leave empty to auto-generate for supported Pakistani couriers.">
            <Input value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} placeholder="https://..." />
          </Field>
          {editingOrder && !['Shipped', 'Delivered'].includes(editingOrder.orderStatus) && (
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={markShipped} onChange={(e) => setMarkShipped(e.target.checked)} />
              Also mark order as Shipped
            </label>
          )}
        </form>
      </Modal>
    </div>
  );
}
