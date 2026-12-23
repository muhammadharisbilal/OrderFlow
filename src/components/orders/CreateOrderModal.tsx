import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import {
  calculateOrderFinancials,
  formatMoney,
  PAKISTAN_CITIES,
} from '../../lib/utils';
import type { OrderItem, OrderSource, PaymentMethod } from '../../types';
import { Button, Field, Input, Modal, Select, Textarea } from '../ui/Primitives';

export function CreateOrderModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { workspace, products, customers, createOrder, pushToast } = useOrderFlow();
  const currency = workspace?.currency || 'PKR';

  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>('new');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAltPhone, setCustomerAltPhone] = useState('');
  const [customerCity, setCustomerCity] = useState('Lahore');
  const [customerAddress, setCustomerAddress] = useState('');

  const [productQuery, setProductQuery] = useState('');
  const [items, setItems] = useState<OrderItem[]>([]);

  const [discount, setDiscount] = useState('0');
  const [deliveryCharge, setDeliveryCharge] = useState(String(workspace?.defaultDeliveryCharge ?? 250));
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [packagingCost, setPackagingCost] = useState('0');
  const [amountPaid, setAmountPaid] = useState('0');

  const [source, setSource] = useState<OrderSource>('WhatsApp');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(workspace?.defaultPaymentMethod || 'COD');
  const [internalNotes, setInternalNotes] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeProducts = useMemo(
    () =>
      products
        .filter((p) => p.status === 'active')
        .filter((p) => {
          const q = productQuery.trim().toLowerCase();
          if (!q) return true;
          return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
        }),
    [products, productQuery]
  );

  const financials = useMemo(
    () =>
      calculateOrderFinancials({
        items,
        discount: Number(discount) || 0,
        deliveryCharge: Number(deliveryCharge) || 0,
        additionalCharges: Number(additionalCharges) || 0,
        packagingCost: Number(packagingCost) || 0,
        amountPaid: Number(amountPaid) || 0,
      }),
    [items, discount, deliveryCharge, additionalCharges, packagingCost, amountPaid]
  );

  const resetForm = () => {
    setCustomerMode('new');
    setSelectedCustomerId('');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAltPhone('');
    setCustomerCity('Lahore');
    setCustomerAddress('');
    setProductQuery('');
    setItems([]);
    setDiscount('0');
    setDeliveryCharge(String(workspace?.defaultDeliveryCharge ?? 250));
    setAdditionalCharges('0');
    setPackagingCost('0');
    setAmountPaid('0');
    setSource('WhatsApp');
    setPaymentMethod(workspace?.defaultPaymentMethod || 'COD');
    setInternalNotes('');
    setCustomerNotes('');
  };

  const handleSelectExisting = (id: string) => {
    setSelectedCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (c) {
      setCustomerName(c.name);
      setCustomerPhone(c.phone);
      setCustomerAltPhone(c.altPhone || '');
      setCustomerCity(c.city || 'Lahore');
      setCustomerAddress(c.address || '');
    }
  };

  const addItem = (productId: string, variantId?: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const variant = variantId ? prod.variants.find((v) => v.id === variantId) : undefined;
    const existingIdx = items.findIndex((i) => i.productId === productId && (i.variantId || '') === (variantId || ''));
    if (existingIdx >= 0) {
      const copy = [...items];
      const current = copy[existingIdx];
      copy[existingIdx] = {
        ...current,
        quantity: current.quantity + 1,
        lineTotal: (current.quantity + 1) * current.unitPrice - current.discount,
      };
      setItems(copy);
      return;
    }
    const unitPrice = variant ? variant.price : prod.price;
    const unitCost = variant ? variant.cost : prod.cost;
    setItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        variantId: variant?.id,
        variantLabel: variant?.label,
        sku: variant?.sku || prod.sku,
        quantity: 1,
        unitPrice,
        unitCost,
        discount: 0,
        lineTotal: unitPrice,
      },
    ]);
  };

  const updateItemField = (index: number, patch: Partial<OrderItem>) => {
    setItems((prev) =>
      prev.map((it, idx) => {
        if (idx !== index) return it;
        const next = { ...it, ...patch };
        next.quantity = Math.max(1, Number(next.quantity) || 1);
        next.unitPrice = Math.max(0, Number(next.unitPrice) || 0);
        next.discount = Math.max(0, Number(next.discount) || 0);
        next.lineTotal = Math.max(0, next.unitPrice * next.quantity - next.discount);
        return next;
      })
    );
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      pushToast('error', 'Missing customer details', 'Name, phone, and address are required.');
      return;
    }
    if (!items.length) {
      pushToast('error', 'Add at least one product');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createOrder({
        customerId: customerMode === 'existing' ? selectedCustomerId || undefined : undefined,
        customerName,
        customerPhone,
        customerAltPhone,
        customerCity,
        customerAddress,
        items,
        discount: Number(discount) || 0,
        deliveryCharge: Number(deliveryCharge) || 0,
        additionalCharges: Number(additionalCharges) || 0,
        packagingCost: Number(packagingCost) || 0,
        amountPaid: Number(amountPaid) || 0,
        source,
        paymentMethod,
        internalNotes,
        customerNotes,
      });
      if (created) {
        resetForm();
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create New Order"
      description="Order numbers and stock reservations are applied automatically."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={submitting || items.length === 0}>
            {submitting ? 'Saving order...' : `Save Order · ${formatMoney(financials.total, currency)}`}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section A: Customer */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Customer Information</h3>
            {customers.length > 0 && (
              <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setCustomerMode('new')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    customerMode === 'new' ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  New customer
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerMode('existing')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    customerMode === 'existing' ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Existing customer
                </button>
              </div>
            )}
          </div>

          {customerMode === 'existing' && (
            <Field label="Select customer">
              <Select value={selectedCustomerId} onChange={(e) => handleSelectExisting(e.target.value)}>
                <option value="">Choose a saved customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.phone} ({c.city})
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Field label="Full name" required>
              <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Ahmed Khan" />
            </Field>
            <Field label="Phone number" required>
              <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="0300-1234567" />
            </Field>
            <Field label="Alternative phone">
              <Input value={customerAltPhone} onChange={(e) => setCustomerAltPhone(e.target.value)} placeholder="Optional" />
            </Field>
            <Field label="City" required>
              <Select value={customerCity} onChange={(e) => setCustomerCity(e.target.value)}>
                {PAKISTAN_CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Complete delivery address" required className="sm:col-span-2">
              <Input value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} placeholder="House 14, Street 6, F-10/2" />
            </Field>
          </div>
        </section>

        {/* Section B: Products */}
        <section className="space-y-3 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Products & Variants</h3>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Search product or SKU..."
                className="pl-8 h-8 text-xs"
              />
            </div>
          </div>

          <div className="max-h-44 overflow-y-auto border border-[#E2E8F0] dark:border-slate-800 rounded-[10px] divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {activeProducts.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 text-center">No matching active products found.</div>
            ) : (
              activeProducts.map((p) =>
                p.hasVariants && p.variants.length > 0 ? (
                  <div key={p.id} className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-500">{p.sku} · {p.category}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {p.variants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => addItem(p.id, v.id)}
                          disabled={v.stock <= 0 && !workspace?.allowNegativeStock}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          {v.label}
                          <span className="text-slate-400 font-mono tabular-nums">({v.stock})</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div key={p.id} className="p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {p.sku} · {formatMoney(p.price, currency)} · {p.stock} in stock
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={p.stock <= 0 && !workspace?.allowNegativeStock}
                      onClick={() => addItem(p.id)}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </Button>
                  </div>
                )
              )
            )}
          </div>

          {items.length > 0 && (
            <div className="overflow-x-auto border border-[#E2E8F0] dark:border-slate-800 rounded-[10px]">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Item</th>
                    <th className="text-right px-2 py-2 font-medium w-20">Qty</th>
                    <th className="text-right px-2 py-2 font-medium w-28">Unit Price</th>
                    <th className="text-right px-2 py-2 font-medium w-24">Discount</th>
                    <th className="text-right px-3 py-2 font-medium w-28">Line Total</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                  {items.map((it, idx) => (
                    <tr key={`${it.productId}_${it.variantId || ''}`}>
                      <td className="px-3 py-2">
                        <div className="font-medium text-[#0F172A] dark:text-slate-100">{it.productName}</div>
                        <div className="text-[11px] text-slate-500">{it.variantLabel || it.sku}</div>
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min="1"
                          value={it.quantity}
                          onChange={(e) => updateItemField(idx, { quantity: Number(e.target.value) })}
                          className="h-8 text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min="0"
                          value={it.unitPrice}
                          onChange={(e) => updateItemField(idx, { unitPrice: Number(e.target.value) })}
                          className="h-8 text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min="0"
                          value={it.discount}
                          onChange={(e) => updateItemField(idx, { discount: Number(e.target.value) })}
                          className="h-8 text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums font-medium">
                        {formatMoney(it.lineTotal, currency)}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button type="button" onClick={() => removeItem(idx)} className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section C & D: Financials + Details */}
        <section className="grid lg:grid-cols-12 gap-6 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Order Details</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Order source">
                <Select value={source} onChange={(e) => setSource(e.target.value as OrderSource)}>
                  {(['WhatsApp', 'Instagram', 'Facebook', 'Website', 'Walk-in', 'Storefront', 'Other'] as OrderSource[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Payment method">
                <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
                  {(['COD', 'Bank Transfer', 'Cash', 'Other'] as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Order discount">
                <Input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="font-mono tabular-nums" />
              </Field>
              <Field label="Delivery charge">
                <Input type="number" min="0" value={deliveryCharge} onChange={(e) => setDeliveryCharge(e.target.value)} className="font-mono tabular-nums" />
              </Field>
              <Field label="Additional charges">
                <Input type="number" min="0" value={additionalCharges} onChange={(e) => setAdditionalCharges(e.target.value)} className="font-mono tabular-nums" />
              </Field>
              <Field label="Packaging cost (internal)">
                <Input type="number" min="0" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} className="font-mono tabular-nums" />
              </Field>
              <Field label="Amount paid now" className="sm:col-span-2">
                <Input type="number" min="0" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} className="font-mono tabular-nums" />
              </Field>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Internal notes">
                <Textarea rows={2} value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} placeholder="Visible only to your team" />
              </Field>
              <Field label="Customer notes">
                <Textarea rows={2} value={customerNotes} onChange={(e) => setCustomerNotes(e.target.value)} placeholder="Delivery instructions, etc." />
              </Field>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[12px] bg-slate-50 dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-800 p-4 space-y-2.5 text-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 pb-1">Financial Summary</h3>
              <div className="flex justify-between text-xs"><span className="text-slate-500">Subtotal</span><span className="font-mono tabular-nums">{formatMoney(financials.subtotal, currency)}</span></div>
              <div className="flex justify-between text-xs"><span className="text-slate-500">Discount</span><span className="font-mono tabular-nums text-rose-600">-{formatMoney(financials.discount, currency)}</span></div>
              <div className="flex justify-between text-xs"><span className="text-slate-500">Delivery charge</span><span className="font-mono tabular-nums">{formatMoney(financials.deliveryCharge, currency)}</span></div>
              {financials.additionalCharges > 0 && (
                <div className="flex justify-between text-xs"><span className="text-slate-500">Additional</span><span className="font-mono tabular-nums">{formatMoney(financials.additionalCharges, currency)}</span></div>
              )}
              <div className="border-t border-[#E2E8F0] dark:border-slate-800 pt-2.5 flex justify-between font-semibold">
                <span>Order Total</span>
                <span className="font-mono tabular-nums">{formatMoney(financials.total, currency)}</span>
              </div>
              <div className="flex justify-between text-xs"><span className="text-slate-500">Amount paid</span><span className="font-mono tabular-nums text-emerald-600">{formatMoney(financials.amountPaid, currency)}</span></div>
              <div className="flex justify-between text-xs font-medium"><span className="text-slate-700 dark:text-slate-300">Remaining balance</span><span className="font-mono tabular-nums">{formatMoney(financials.balanceDue, currency)}</span></div>
              <div className="border-t border-[#E2E8F0] dark:border-slate-800 pt-2.5 flex justify-between text-[11px] text-slate-500">
                <span>Est. profit (excl. delivery)</span>
                <span className="font-mono tabular-nums">{formatMoney(financials.estimatedProfit, currency)}</span>
              </div>
            </div>
          </div>
        </section>
      </form>
    </Modal>
  );
}
