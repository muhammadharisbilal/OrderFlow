import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  PackageCheck,
  Printer,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import {
  buildWhatsAppTemplate,
  buildWhatsAppUrl,
  COURIER_PRESETS,
  formatDate,
  formatMoney,
  isSafeHttpUrl,
  VALID_STATUS_TRANSITIONS,
} from '../../lib/utils';
import type { Order, OrderStatus, PaymentMethod } from '../../types';
import { Button, ConfirmDialog, Field, Input, Select, StatusText, statusToTone, Textarea } from '../ui/Primitives';

export function OrderDetailDrawer({
  order,
  onClose,
}: {
  order: Order | null;
  onClose: () => void;
}) {
  const {
    workspace,
    memberRole,
    changeOrderStatus,
    updateOrder,
    recordOrderPayment,
    verifyReturnAndRestock,
    deleteOrder,
    pushToast,
  } = useOrderFlow();

  const [courierName, setCourierName] = useState(order?.courierName || 'TCS');
  const [trackingNumber, setTrackingNumber] = useState(order?.trackingNumber || '');
  const [trackingUrl, setTrackingUrl] = useState(order?.trackingUrl || '');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>(order?.paymentMethod || 'COD');
  const [payNote, setPayNote] = useState('');
  const [internalNote, setInternalNote] = useState(order?.internalNotes || '');
  const [confirmAction, setConfirmAction] = useState<{ status: OrderStatus; title: string; desc: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [printMode, setPrintMode] = useState<'invoice' | 'packing' | null>(null);

  React.useEffect(() => {
    if (!order) return;
    setCourierName(order.courierName || 'TCS');
    setTrackingNumber(order.trackingNumber || '');
    setTrackingUrl(order.trackingUrl || '');
    setPayMethod(order.paymentMethod);
    setInternalNote(order.internalNotes || '');
    setPayAmount(order.balanceDue > 0 ? String(order.balanceDue) : '');
  }, [order?.id, order?.balanceDue, order?.courierName, order?.trackingNumber, order?.trackingUrl, order?.internalNotes, order?.paymentMethod]);

  if (!order || !workspace) return null;

  const currency = workspace.currency || 'PKR';
  const nextStatuses = VALID_STATUS_TRANSITIONS[order.orderStatus] || [];

  const handleSaveShipping = async () => {
    const preset = COURIER_PRESETS.find((c) => c.name === courierName);
    const derivedUrl =
      trackingUrl.trim() ||
      (preset?.trackingTemplate && trackingNumber.trim()
        ? `${preset.trackingTemplate}${encodeURIComponent(trackingNumber.trim())}`
        : '');
    await updateOrder(order.id, {
      courierName,
      trackingNumber: trackingNumber.trim(),
      trackingUrl: derivedUrl,
    });
    setTrackingUrl(derivedUrl);
    pushToast('success', 'Shipping details saved');
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    await recordOrderPayment(order.id, amt, payMethod, payNote.trim() || undefined);
    setPayNote('');
  };

  const handlePrint = (mode: 'invoice' | 'packing') => {
    setPrintMode(mode);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const handleShareWhatsApp = (template: 'confirmed' | 'shipped' | 'delivered' | 'payment') => {
    const msg = buildWhatsAppTemplate(template, order, workspace.name);
    window.open(buildWhatsAppUrl(order.customerPhone, msg), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]">
      <div className="flex-1" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111827] h-full border-l border-[#E2E8F0] dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 no-print">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-display font-bold font-mono tabular-nums">#{order.orderNumber}</h2>
              <StatusText label={order.orderStatus} tone={statusToTone(order.orderStatus)} />
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <StatusText label={order.paymentStatus} tone={statusToTone(order.paymentStatus)} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {formatDate(order.createdAt, true)} · Source: {order.source}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => handlePrint('invoice')}>
              <Printer className="w-3.5 h-3.5" />
              Invoice
            </Button>
            <Button variant="outline" size="sm" onClick={() => handlePrint('packing')} className="hidden sm:inline-flex">
              Packing Slip
            </Button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 no-print">
          {/* Status Action Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {nextStatuses.map((st) => {
              const isDestructive = st === 'Cancelled' || st === 'Returned';
              return (
                <Button
                  key={st}
                  size="sm"
                  variant={isDestructive ? 'outline' : st === 'Delivered' ? 'emerald' : 'primary'}
                  className={isDestructive ? 'text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400' : ''}
                  onClick={() => {
                    if (isDestructive) {
                      setConfirmAction({
                        status: st,
                        title: st === 'Cancelled' ? `Cancel order ${order.orderNumber}?` : `Mark ${order.orderNumber} as Returned?`,
                        desc:
                          st === 'Cancelled'
                            ? 'Reserved inventory will be released back to stock and remaining balance cleared.'
                            : 'Returned inventory will NOT be added back automatically until you physically inspect and verify the parcel.',
                      });
                    } else {
                      changeOrderStatus(order.id, st);
                    }
                  }}
                >
                  Mark {st}
                </Button>
              );
            })}

            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                handleShareWhatsApp(
                  order.orderStatus === 'Shipped'
                    ? 'shipped'
                    : order.orderStatus === 'Delivered'
                    ? 'delivered'
                    : order.balanceDue > 0 && order.orderStatus !== 'Pending Confirmation'
                    ? 'payment'
                    : 'confirmed'
                )
              }
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
              WhatsApp
            </Button>
          </div>

          {/* Return Verification Banner */}
          {order.orderStatus === 'Returned' && !order.returnedVerified && (
            <div className="p-4 rounded-[12px] bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-orange-900 dark:text-orange-200">Returned parcel awaiting physical verification</p>
                <p className="text-[11px] text-orange-700 dark:text-orange-300 mt-0.5">
                  Sellable stock is withheld until goods are physically received and inspected.
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => verifyReturnAndRestock(order.id)}>
                <PackageCheck className="w-3.5 h-3.5" />
                Verify & Restock
              </Button>
            </div>
          )}

          {/* Customer & Shipping Info */}
          <div className="grid sm:grid-cols-2 gap-6 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Customer</h3>
              <p className="text-sm font-semibold">{order.customerName}</p>
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono">
                <span>{order.customerPhone}</span>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(order.customerPhone);
                    pushToast('info', 'Phone number copied');
                  }}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Copy phone"
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">{order.customerAddress}, {order.customerCity}</p>
              {order.customerNotes && (
                <p className="text-xs text-amber-700 dark:text-amber-400 pt-1">Note: {order.customerNotes}</p>
              )}
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" /> Shipping & Tracking
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <Select value={courierName} onChange={(e) => setCourierName(e.target.value)} className="h-8 text-xs">
                  {COURIER_PRESETS.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </Select>
                <Input
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="CN / Tracking #"
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={handleSaveShipping}>Save Tracking</Button>
                {trackingUrl && isSafeHttpUrl(trackingUrl) && (
                  <a
                    href={trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#172554] dark:text-blue-400 hover:underline"
                  >
                    Track Parcel <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Order Items</h3>
            <div className="border border-[#E2E8F0] dark:border-slate-800 rounded-[10px] overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Product</th>
                    <th className="text-right px-2 py-2 font-medium">Qty</th>
                    <th className="text-right px-2 py-2 font-medium">Price</th>
                    <th className="text-right px-3 py-2 font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                  {order.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2.5">
                        <div className="font-medium">{it.productName}</div>
                        <div className="text-[11px] text-slate-500">{it.variantLabel || it.sku}</div>
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">{it.quantity}</td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">{formatMoney(it.unitPrice, currency)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium">{formatMoney(it.lineTotal, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-end gap-1 pt-2 text-xs">
              <div className="flex justify-between w-60"><span className="text-slate-500">Subtotal</span><span className="font-mono tabular-nums">{formatMoney(order.subtotal, currency)}</span></div>
              {order.discount > 0 && <div className="flex justify-between w-60"><span className="text-slate-500">Discount</span><span className="font-mono tabular-nums text-rose-600">-{formatMoney(order.discount, currency)}</span></div>}
              <div className="flex justify-between w-60"><span className="text-slate-500">Delivery</span><span className="font-mono tabular-nums">{formatMoney(order.deliveryCharge, currency)}</span></div>
              {order.additionalCharges > 0 && <div className="flex justify-between w-60"><span className="text-slate-500">Additional</span><span className="font-mono tabular-nums">{formatMoney(order.additionalCharges, currency)}</span></div>}
              <div className="flex justify-between w-60 text-sm font-semibold pt-1.5 border-t border-[#E2E8F0] dark:border-slate-800">
                <span>Total</span><span className="font-mono tabular-nums">{formatMoney(order.total, currency)}</span>
              </div>
              <div className="flex justify-between w-60"><span className="text-slate-500">Paid</span><span className="font-mono tabular-nums text-emerald-600">{formatMoney(order.amountPaid, currency)}</span></div>
              <div className="flex justify-between w-60 font-medium"><span>Balance due</span><span className="font-mono tabular-nums">{formatMoney(order.balanceDue, currency)}</span></div>
            </div>
          </div>

          {/* Payment History & Record */}
          <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Payment History</h3>
            {order.payments.length > 0 ? (
              <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 border border-[#E2E8F0] dark:border-slate-800 rounded-[10px]">
                {order.payments.map((p) => (
                  <div key={p.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-medium">{p.method}</span>
                      <span className="text-slate-400"> · {formatDate(p.timestamp, true)}</span>
                      {p.note && <p className="text-[11px] text-slate-500">{p.note}</p>}
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-emerald-600">{formatMoney(p.amount, currency)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No payments collected yet.</p>
            )}

            {order.balanceDue > 0 && order.orderStatus !== 'Cancelled' && (
              <form onSubmit={handleAddPayment} className="grid sm:grid-cols-12 gap-2 items-end">
                <Field label="Collect amount" className="sm:col-span-4">
                  <Input
                    type="number"
                    min="1"
                    max={order.balanceDue}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder={String(order.balanceDue)}
                    className="h-8 font-mono tabular-nums"
                  />
                </Field>
                <Field label="Method" className="sm:col-span-3">
                  <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="h-8 text-xs">
                    <option value="COD">COD</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Other">Other</option>
                  </Select>
                </Field>
                <Field label="Reference" className="sm:col-span-3">
                  <Input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Optional" className="h-8 text-xs" />
                </Field>
                <Button type="submit" size="sm" variant="emerald" className="sm:col-span-2 h-8">
                  Record
                </Button>
              </form>
            )}
          </div>

          {/* Internal Notes */}
          <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Internal Notes</h3>
            <Textarea
              rows={2}
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Add team notes about this order..."
            />
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await updateOrder(order.id, { internalNotes: internalNote });
                pushToast('success', 'Note saved');
              }}
            >
              Save Note
            </Button>
          </div>

          {/* Timeline */}
          <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Order Timeline</h3>
            <div className="space-y-2.5">
              {order.timeline.slice().reverse().map((ev) => (
                <div key={ev.id} className="flex items-start gap-2.5 text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <span className="font-medium text-[#0F172A] dark:text-slate-100">{ev.status}</span>
                    <span className="text-slate-400"> · {ev.actorName} · {formatDate(ev.timestamp, true)}</span>
                    <p className="text-slate-500">{ev.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {memberRole === 'owner' && (
            <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-800 flex justify-end">
              <Button variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="w-3.5 h-3.5" />
                Delete order
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Hidden Printable Invoice / Packing Slip */}
      <div id="printable-document" className="hidden print:block bg-white text-slate-900 p-8">
        <div className="flex justify-between items-start border-b border-slate-300 pb-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold">{workspace.name}</h1>
            <p className="text-xs text-slate-600">{workspace.address}</p>
            <p className="text-xs text-slate-600">{workspace.phone}</p>
          </div>
          <div className="text-right">
            <h2 className="text-lg font-bold uppercase">{printMode === 'packing' ? 'Packing Slip' : 'Invoice'}</h2>
            <p className="text-sm font-mono font-semibold">#{order.orderNumber}</p>
            <p className="text-xs text-slate-600">{formatDate(order.createdAt)}</p>
          </div>
        </div>
        <div className="mb-6 text-sm">
          <p className="font-semibold">Ship To:</p>
          <p>{order.customerName} ({order.customerPhone})</p>
          <p>{order.customerAddress}, {order.customerCity}</p>
          {order.courierName && <p className="mt-1 text-xs">Courier: {order.courierName} {order.trackingNumber ? `— CN# ${order.trackingNumber}` : ''}</p>}
        </div>
        <table className="w-full text-sm border-collapse mb-6">
          <thead>
            <tr className="border-b border-slate-300">
              <th className="text-left py-2">Item</th>
              <th className="text-right py-2">Qty</th>
              {printMode !== 'packing' && <th className="text-right py-2">Unit Price</th>}
              {printMode !== 'packing' && <th className="text-right py-2">Amount</th>}
            </tr>
          </thead>
          <tbody>
            {order.items.map((it, idx) => (
              <tr key={idx} className="border-b border-slate-200">
                <td className="py-2">{it.productName} {it.variantLabel ? `(${it.variantLabel})` : ''}</td>
                <td className="py-2 text-right font-mono">{it.quantity}</td>
                {printMode !== 'packing' && <td className="py-2 text-right font-mono">{formatMoney(it.unitPrice, currency)}</td>}
                {printMode !== 'packing' && <td className="py-2 text-right font-mono">{formatMoney(it.lineTotal, currency)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {printMode !== 'packing' && (
          <div className="flex flex-col items-end gap-1 text-sm">
            <div>Subtotal: <span className="font-mono">{formatMoney(order.subtotal, currency)}</span></div>
            {order.discount > 0 && <div>Discount: <span className="font-mono">-{formatMoney(order.discount, currency)}</span></div>}
            <div>Delivery: <span className="font-mono">{formatMoney(order.deliveryCharge, currency)}</span></div>
            <div className="text-base font-bold border-t border-slate-300 pt-1 mt-1">
              Total ({order.paymentMethod}): <span className="font-mono">{formatMoney(order.total, currency)}</span>
            </div>
            <div>COD Balance Due: <span className="font-mono font-bold">{formatMoney(order.balanceDue, currency)}</span></div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ''}
        description={confirmAction?.desc || ''}
        confirmLabel={confirmAction?.status === 'Cancelled' ? 'Cancel Order' : 'Mark Returned'}
        destructive
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (confirmAction) {
            await changeOrderStatus(order.id, confirmAction.status);
            setConfirmAction(null);
          }
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete order ${order.orderNumber}?`}
        description="This permanently removes the order record. Cancel orders instead if you want to keep an audit trail."
        confirmLabel="Delete Order"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteOrder(order.id);
          setConfirmDelete(false);
          onClose();
        }}
      />
    </div>
  );
}
