import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { formatDate, formatMoney, PAKISTAN_CITIES } from '../../lib/utils';
import type { Customer } from '../../types';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  StatusText,
  statusToTone,
  Textarea,
} from '../ui/Primitives';

export function CustomerModal({
  open,
  customer,
  onClose,
}: {
  open: boolean;
  customer?: Customer | null;
  onClose: () => void;
}) {
  const { saveCustomer } = useOrderFlow();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Lahore');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setName(customer?.name || '');
    setPhone(customer?.phone || '');
    setAltPhone(customer?.altPhone || '');
    setEmail(customer?.email || '');
    setCity(customer?.city || 'Lahore');
    setAddress(customer?.address || '');
    setNotes(customer?.notes || '');
  }, [open, customer]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    await saveCustomer({
      id: customer?.id,
      name,
      phone,
      altPhone,
      email,
      city,
      address,
      notes,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? 'Edit Customer' : 'Add Customer'}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!name.trim() || !phone.trim()}>Save Customer</Button>
        </>
      }
    >
      <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Full name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Phone number" required>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300-1234567" required />
        </Field>
        <Field label="Alternative phone">
          <Input value={altPhone} onChange={(e) => setAltPhone(e.target.value)} />
        </Field>
        <Field label="Email (optional)">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="City" required>
          <Select value={city} onChange={(e) => setCity(e.target.value)}>
            {PAKISTAN_CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Address">
          <Input value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <Field label="Customer notes" className="sm:col-span-2">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Preferences, call instructions..." />
        </Field>
      </form>
    </Modal>
  );
}

export function CustomersView({ onAddCustomer }: { onAddCustomer: () => void }) {
  const { workspace, customers, orders, deleteCustomer, setSelectedOrderId, memberRole } = useOrderFlow();
  const currency = workspace?.currency || 'PKR';
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<'all' | 'repeat' | 'new' | 'high' | 'risk'>('all');
  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(null);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);

  const enriched = useMemo(() => {
    return customers.map((c) => {
      const custOrders = orders.filter((o) => o.customerId === c.id);
      const delivered = custOrders.filter((o) => o.orderStatus === 'Delivered');
      return {
        ...c,
        orders: custOrders,
        pendingCount: custOrders.filter((o) => !['Delivered', 'Cancelled', 'Returned'].includes(o.orderStatus)).length,
        deliveredCount: delivered.length,
        cancelledCount: custOrders.filter((o) => o.orderStatus === 'Cancelled').length,
        returnedCount: custOrders.filter((o) => o.orderStatus === 'Returned').length,
        spent: delivered.reduce((s, o) => s + o.total, 0),
      };
    });
  }, [customers, orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((c) => {
      if (segment === 'repeat' && c.totalOrders < 2) return false;
      if (segment === 'new' && c.totalOrders > 1) return false;
      if (segment === 'high' && c.spent < 5000) return false;
      if (segment === 'risk' && c.cancelledCount + c.returnedCount === 0) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q) || c.city.toLowerCase().includes(q);
    });
  }, [enriched, search, segment]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold tracking-tight">Customers</h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {customers.length} total customers · Lifetime spend counts delivered orders only
          </p>
        </div>
        <Button size="sm" onClick={onAddCustomer}>
          <Plus className="w-3.5 h-3.5" />
          Add Customer
        </Button>
      </div>

      <Card className="p-3.5 flex flex-col lg:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, phone, or city..." className="pl-8 h-9 text-xs" />
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {([
            ['all', 'All'],
            ['repeat', 'Repeat'],
            ['new', 'New'],
            ['high', 'High-Value'],
            ['risk', 'Returns/Cancels'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setSegment(key)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                segment === key ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No customers match this view"
            description="Customers are automatically saved when you create orders, or you can add them directly."
            action={<Button size="sm" onClick={onAddCustomer}><Plus className="w-3.5 h-3.5" />Add Customer</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium">Customer</th>
                  <th className="text-left px-3 py-2.5 font-medium">City</th>
                  <th className="text-right px-3 py-2.5 font-medium">Orders</th>
                  <th className="text-right px-3 py-2.5 font-medium hidden sm:table-cell">Delivered</th>
                  <th className="text-right px-3 py-2.5 font-medium hidden md:table-cell">Cancels / Returns</th>
                  <th className="text-right px-4 py-2.5 font-medium">Delivered Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setActiveCustomer(c)}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#0F172A] dark:text-slate-100">{c.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{c.phone}</div>
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{c.city}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{c.totalOrders}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-600 hidden sm:table-cell">{c.deliveredCount}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-500 hidden md:table-cell">
                      {c.cancelledCount} / {c.returnedCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                      {formatMoney(c.spent, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Customer Profile Drawer */}
      {activeCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45">
          <div className="flex-1" onClick={() => setActiveCustomer(null)} />
          <div className="w-full max-w-lg bg-white dark:bg-[#111827] h-full border-l border-[#E2E8F0] dark:border-slate-800 flex flex-col">
            <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-display font-bold">{activeCustomer.name}</h2>
                <p className="text-xs font-mono text-slate-500">{activeCustomer.phone} · {activeCustomer.city}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => { setEditing(activeCustomer); setActiveCustomer(null); }}>
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit
                </Button>
                {(memberRole === 'owner' || memberRole === 'manager') && (
                  <Button size="sm" variant="ghost" className="text-rose-500" onClick={() => setDeleting(activeCustomer)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
                <button onClick={() => setActiveCustomer(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {(() => {
                const detail = enriched.find((x) => x.id === activeCustomer.id);
                if (!detail) return null;
                return (
                  <>
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                        <p className="text-[11px] text-slate-500">Orders</p>
                        <p className="text-lg font-mono font-bold tabular-nums">{detail.totalOrders}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                        <p className="text-[11px] text-slate-500">Delivered</p>
                        <p className="text-lg font-mono font-bold tabular-nums text-emerald-600">{detail.deliveredCount}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                        <p className="text-[11px] text-slate-500">Spent</p>
                        <p className="text-sm font-mono font-bold tabular-nums mt-1">{formatMoney(detail.spent, currency)}</p>
                      </div>
                    </div>
                    <div className="text-xs space-y-1">
                      <p><span className="text-slate-500">Address:</span> {detail.address || '—'}</p>
                      {detail.email && <p><span className="text-slate-500">Email:</span> {detail.email}</p>}
                      {detail.notes && <p><span className="text-slate-500">Notes:</span> {detail.notes}</p>}
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Order History</h3>
                      {detail.orders.length === 0 ? (
                        <p className="text-xs text-slate-500">No orders yet.</p>
                      ) : (
                        <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 border border-[#E2E8F0] dark:border-slate-800 rounded-[10px]">
                          {detail.orders.map((o) => (
                            <button
                              key={o.id}
                              onClick={() => { setActiveCustomer(null); setSelectedOrderId(o.id); }}
                              className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center justify-between text-xs cursor-pointer"
                            >
                              <div>
                                <div className="font-mono font-semibold">{o.orderNumber}</div>
                                <div className="text-[11px] text-slate-500">{formatDate(o.createdAt)}</div>
                              </div>
                              <div className="text-right">
                                <div className="font-mono tabular-nums font-semibold">{formatMoney(o.total, currency)}</div>
                                <StatusText label={o.orderStatus} tone={statusToTone(o.orderStatus)} />
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      <CustomerModal open={Boolean(editing)} customer={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Remove ${deleting?.name}?`}
        description="This removes the customer profile record. Past order records will stay intact."
        confirmLabel="Remove Customer"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await deleteCustomer(deleting.id);
            setActiveCustomer(null);
          }
          setDeleting(null);
        }}
      />
    </div>
  );
}
