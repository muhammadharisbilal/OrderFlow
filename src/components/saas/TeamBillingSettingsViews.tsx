import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { formatDate, formatMoney, PLAN_DEFINITIONS } from '../../lib/utils';
import type { MemberRole, PaymentMethod, PlanTier } from '../../types';
import { Button, Card, Field, Input, Modal, Select } from '../ui/Primitives';

/* ---------------------- TEAM VIEW ---------------------- */
export function TeamView() {
  const { workspace, members, activityLogs, memberRole, addTeamMember, updateMemberRole, removeMember } = useOrderFlow();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MemberRole>('staff');

  const isOwner = memberRole === 'owner';

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !email.trim()) return;
    await addTeamMember({ displayName, email, role });
    setDisplayName('');
    setEmail('');
    setRole('staff');
    setInviteOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold tracking-tight">Team & Permissions</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Role-based access enforced directly in Firestore security rules ({workspace?.name}).
          </p>
        </div>
        {isOwner && (
          <Button size="sm" onClick={() => setInviteOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Invite Member
          </Button>
        )}
      </div>

      {/* Role Summary */}
      <div className="grid sm:grid-cols-3 gap-3.5 text-xs">
        <Card className="p-4">
          <p className="font-semibold text-sm">Owner</p>
          <p className="text-slate-500 mt-1">Full access to workspace settings, team roles, financial ledger, and deletions.</p>
        </Card>
        <Card className="p-4">
          <p className="font-semibold text-sm">Manager</p>
          <p className="text-slate-500 mt-1">Orders, products, inventory, customers, reports, and expenses. Cannot change roles.</p>
        </Card>
        <Card className="p-4">
          <p className="font-semibold text-sm">Staff</p>
          <p className="text-slate-500 mt-1">Create/update orders, tracking, and customers. Restricted from financial expenses & settings.</p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
            <tr>
              <th className="text-left px-4 py-2.5 font-medium">Member</th>
              <th className="text-left px-3 py-2.5 font-medium">Status</th>
              <th className="text-left px-3 py-2.5 font-medium">Role</th>
              <th className="text-right px-4 py-2.5 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3">
                  <div className="font-medium">{m.displayName}</div>
                  <div className="text-[11px] text-slate-500">{m.email}</div>
                </td>
                <td className="px-3 py-3 capitalize text-slate-600 dark:text-slate-300">{m.status}</td>
                <td className="px-3 py-3">
                  {isOwner && m.role !== 'owner' ? (
                    <Select
                      value={m.role}
                      onChange={(e) => updateMemberRole(m.id, e.target.value as MemberRole)}
                      className="h-8 text-xs w-32"
                    >
                      <option value="manager">Manager</option>
                      <option value="staff">Staff</option>
                    </Select>
                  ) : (
                    <span className="capitalize font-medium">{m.role}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {isOwner && m.role !== 'owner' && (
                    <Button size="sm" variant="ghost" className="text-rose-500" onClick={() => removeMember(m.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-slate-800">
          <h2 className="text-sm font-display font-semibold">Activity Audit Log</h2>
        </div>
        <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 max-h-80 overflow-y-auto">
          {activityLogs.slice(0, 30).map((log) => (
            <div key={log.id} className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <span className="font-medium">{log.actorName}</span>
                <span className="text-slate-400"> ({log.actorRole}) · </span>
                <span className="text-slate-600 dark:text-slate-300">{log.summary}</span>
              </div>
              <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">{formatDate(log.createdAt, true)}</span>
            </div>
          ))}
          {activityLogs.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-500">No activity recorded yet.</div>
          )}
        </div>
      </Card>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Team Member"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button onClick={handleInvite}>Add Member</Button>
          </>
        }
      >
        <form onSubmit={handleInvite} className="space-y-3.5">
          <Field label="Full name" required>
            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
          </Field>
          <Field label="Email address" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Role">
            <Select value={role} onChange={(e) => setRole(e.target.value as MemberRole)}>
              <option value="staff">Staff (orders & customers)</option>
              <option value="manager">Manager (catalog, inventory & reports)</option>
            </Select>
          </Field>
        </form>
      </Modal>
    </div>
  );
}

/* ---------------------- BILLING / SUBSCRIPTION VIEW ---------------------- */
export function BillingView() {
  const { workspace, orders, products, members, pushToast } = useOrderFlow();
  const currentPlanId: PlanTier = workspace?.plan || 'free';
  const currentPlan = PLAN_DEFINITIONS[currentPlanId];

  const monthOrders = useMemo(() => {
    const now = new Date();
    return orders.filter((o) => {
      const d = new Date(o.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
  }, [orders]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-display font-bold tracking-tight">Subscription Plan</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Usage limits and SaaS tiers prepared for commercial billing. Payment gateway is not yet connected.
        </p>
      </div>

      {/* Current Usage */}
      <Card className="p-5 grid sm:grid-cols-3 gap-5">
        <div>
          <p className="text-xs text-slate-500">Current Plan</p>
          <p className="text-lg font-display font-bold mt-1">{currentPlan.name}</p>
          <p className="text-xs text-slate-500">{currentPlan.audience}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Monthly Orders Usage</p>
          <p className="text-lg font-mono font-bold tabular-nums mt-1">
            {monthOrders} / {currentPlan.maxOrdersPerMonth}
          </p>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-2 overflow-hidden">
            <div className="h-full bg-[#172554] dark:bg-blue-500" style={{ width: `${Math.min(100, (monthOrders / currentPlan.maxOrdersPerMonth) * 100)}%` }} />
          </div>
        </div>
        <div>
          <p className="text-xs text-slate-500">Catalog & Team</p>
          <p className="text-sm font-mono tabular-nums mt-1.5">{products.length} / {currentPlan.maxProducts} products</p>
          <p className="text-sm font-mono tabular-nums">{members.length} / {currentPlan.maxTeamMembers} members</p>
        </div>
      </Card>

      {/* Plans Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(Object.values(PLAN_DEFINITIONS)).map((plan) => {
          const isCurrent = plan.id === currentPlanId;
          return (
            <Card key={plan.id} className={`p-5 flex flex-col ${isCurrent ? 'border-[#172554] dark:border-blue-500 ring-1 ring-[#172554]/20' : ''}`}>
              <h3 className="text-sm font-display font-bold">{plan.name}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">{plan.audience}</p>
              <div className="mt-4">
                <span className="text-2xl font-display font-bold font-mono tabular-nums">
                  {plan.pricePkr === 0 ? 'Free' : `Rs. ${plan.pricePkr.toLocaleString()}`}
                </span>
                {plan.pricePkr > 0 && <span className="text-xs text-slate-500"> /mo</span>}
              </div>
              <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                className="mt-5 w-full"
                size="sm"
                variant={isCurrent ? 'secondary' : 'outline'}
                disabled={isCurrent}
                onClick={() =>
                  pushToast(
                    'info',
                    'Billing gateway pending',
                    `Plan changes to ${plan.name} are managed administratively until a payment provider is connected.`
                  )
                }
              >
                {isCurrent ? 'Current Plan' : `Request ${plan.name}`}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------- DATA-DRIVEN BUSINESS INSIGHTS VIEW ---------------------- */
export function InsightsView() {
  const { workspace, orders, products, customers } = useOrderFlow();
  const currency = workspace?.currency || 'PKR';

  const insights = useMemo(() => {
    const list: { icon: React.ComponentType<{ className?: string }>; tone: string; title: string; detail: string }[] = [];
    const lowStock = products.filter((p) => p.status === 'active' && p.stock <= p.lowStockThreshold);
    if (lowStock.length > 0) {
      list.push({
        icon: AlertTriangle,
        tone: 'text-amber-600',
        title: `${lowStock.length} product${lowStock.length > 1 ? 's' : ''} below restock threshold`,
        detail: `${lowStock.map((p) => `${p.name} (${p.stock} left)`).slice(0, 3).join(', ')}. Replenish soon to prevent missed social media orders.`,
      });
    }

    const total = orders.length;
    const cancelled = orders.filter((o) => o.orderStatus === 'Cancelled').length;
    const returned = orders.filter((o) => o.orderStatus === 'Returned').length;
    if (total > 0) {
      const cancelRate = (cancelled / total) * 100;
      const returnRate = (returned / total) * 100;
      if (cancelRate >= 10 || returnRate >= 10) {
        list.push({
          icon: TrendingDown,
          tone: 'text-rose-600',
          title: `Cancellation (${cancelRate.toFixed(1)}%) & return (${returnRate.toFixed(1)}%) alert`,
          detail: 'Confirm orders via WhatsApp click-to-chat before courier dispatch to reduce fake or rejected COD parcels.',
        });
      }
    }

    const repeatCount = customers.filter((c) => c.totalOrders >= 2).length;
    if (repeatCount > 0) {
      list.push({
        icon: TrendingUp,
        tone: 'text-[#10B981]',
        title: `${repeatCount} repeat customer${repeatCount > 1 ? 's' : ''} identified`,
        detail: `Repeat buyers represent ${customers.length > 0 ? Math.round((repeatCount / customers.length) * 100) : 0}% of your customer list.`,
      });
    }

    const pendingCod = orders.filter((o) => o.paymentMethod === 'COD' && o.balanceDue > 0 && !['Cancelled', 'Returned'].includes(o.orderStatus));
    if (pendingCod.length > 0) {
      const sum = pendingCod.reduce((s, o) => s + o.balanceDue, 0);
      list.push({
        icon: Lightbulb,
        tone: 'text-[#172554] dark:text-blue-400',
        title: `${formatMoney(sum, currency)} pending COD across ${pendingCod.length} orders`,
        detail: 'Reconcile courier settlements inside Order Details as cash arrives so realized profit stays accurate.',
      });
    }

    return list;
  }, [orders, products, customers, currency]);

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl font-display font-bold tracking-tight">Business Insights</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Calculated directly from your authorized workspace orders, stock levels, and customer history. Zero fabricated figures.
        </p>
      </div>

      {insights.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          Add more orders and products to generate actionable operational insights.
        </Card>
      ) : (
        <div className="space-y-3">
          {insights.map((ins) => {
            const Icon = ins.icon;
            return (
              <Card key={ins.title} className="p-5 flex items-start gap-3.5">
                <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${ins.tone}`} />
                <div>
                  <h3 className="text-sm font-semibold">{ins.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{ins.detail}</p>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="p-4 text-xs text-slate-500">
        <span className="font-semibold text-[#0F172A] dark:text-slate-100">Optional AI Summarization:</span>{' '}
        This module is cleanly isolated so natural-language weekly summaries can be connected to a server-side endpoint later without altering core order management.
      </Card>
    </div>
  );
}

/* ---------------------- SETTINGS VIEW ---------------------- */
export function SettingsView() {
  const { workspace, memberRole, updateWorkspace, theme, toggleTheme } = useOrderFlow();
  const [name, setName] = useState(workspace?.name || '');
  const [category, setCategory] = useState(workspace?.category || '');
  const [phone, setPhone] = useState(workspace?.phone || '');
  const [address, setAddress] = useState(workspace?.address || '');
  const [currency, setCurrency] = useState(workspace?.currency || 'PKR');
  const [timezone, setTimezone] = useState(workspace?.timezone || 'Asia/Karachi');
  const [orderPrefix, setOrderPrefix] = useState(workspace?.orderPrefix || 'OF');
  const [defaultDeliveryCharge, setDefaultDeliveryCharge] = useState(String(workspace?.defaultDeliveryCharge ?? 250));
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState<PaymentMethod>(workspace?.defaultPaymentMethod || 'COD');
  const [stockReservationPolicy, setStockReservationPolicy] = useState<'on_create' | 'on_confirm'>(workspace?.stockReservationPolicy || 'on_create');
  const [allowNegativeStock, setAllowNegativeStock] = useState(Boolean(workspace?.allowNegativeStock));
  const [lowStockThreshold, setLowStockThreshold] = useState(String(workspace?.lowStockThreshold ?? 8));
  const [notifyNewOrder, setNotifyNewOrder] = useState(workspace?.notifyNewOrder ?? true);
  const [notifyLowStock, setNotifyLowStock] = useState(workspace?.notifyLowStock ?? true);
  const [notifyReturn, setNotifyReturn] = useState(workspace?.notifyReturn ?? true);

  if (!workspace) return null;
  const isOwner = memberRole === 'owner';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    await updateWorkspace({
      name: name.trim() || workspace.name,
      category: category.trim(),
      phone: phone.trim(),
      address: address.trim(),
      currency,
      timezone,
      orderPrefix: orderPrefix.trim().toUpperCase().slice(0, 8) || 'OF',
      defaultDeliveryCharge: Math.max(0, Number(defaultDeliveryCharge) || 0),
      defaultPaymentMethod,
      stockReservationPolicy,
      allowNegativeStock,
      lowStockThreshold: Math.max(0, Number(lowStockThreshold) || 0),
      notifyNewOrder,
      notifyLowStock,
      notifyReturn,
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold tracking-tight">Settings</h1>
          <p className="text-xs text-slate-500 mt-0.5">Configure your business profile, defaults, stock policy, and appearance.</p>
        </div>
        {isOwner && <Button type="submit">Save Settings</Button>}
      </div>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-display font-semibold">Business Profile</h2>
        <div className="grid sm:grid-cols-2 gap-3.5">
          <Field label="Business name">
            <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!isOwner} />
          </Field>
          <Field label="Category">
            <Input value={category} onChange={(e) => setCategory(e.target.value)} disabled={!isOwner} />
          </Field>
          <Field label="WhatsApp / phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!isOwner} />
          </Field>
          <Field label="Address">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} disabled={!isOwner} />
          </Field>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-display font-semibold">Preferences & Order Defaults</h2>
        <div className="grid sm:grid-cols-3 gap-3.5">
          <Field label="Currency">
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={!isOwner}>
              <option value="PKR">PKR</option>
              <option value="USD">USD</option>
              <option value="AED">AED</option>
              <option value="GBP">GBP</option>
            </Select>
          </Field>
          <Field label="Timezone">
            <Select value={timezone} onChange={(e) => setTimezone(e.target.value)} disabled={!isOwner}>
              <option value="Asia/Karachi">Asia/Karachi</option>
              <option value="Asia/Dubai">Asia/Dubai</option>
              <option value="UTC">UTC</option>
            </Select>
          </Field>
          <Field label="Order ID prefix">
            <Input value={orderPrefix} onChange={(e) => setOrderPrefix(e.target.value)} className="font-mono" disabled={!isOwner} />
          </Field>
          <Field label="Default delivery charge">
            <Input type="number" min="0" value={defaultDeliveryCharge} onChange={(e) => setDefaultDeliveryCharge(e.target.value)} className="font-mono" disabled={!isOwner} />
          </Field>
          <Field label="Default payment method">
            <Select value={defaultPaymentMethod} onChange={(e) => setDefaultPaymentMethod(e.target.value as PaymentMethod)} disabled={!isOwner}>
              <option value="COD">COD</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash">Cash</option>
              <option value="Other">Other</option>
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-display font-semibold">Inventory Policy</h2>
        <div className="grid sm:grid-cols-2 gap-3.5">
          <Field label="Stock reservation policy">
            <Select value={stockReservationPolicy} onChange={(e) => setStockReservationPolicy(e.target.value as 'on_create' | 'on_confirm')} disabled={!isOwner}>
              <option value="on_create">Reserve when order is created</option>
              <option value="on_confirm">Reserve when order is confirmed</option>
            </Select>
          </Field>
          <Field label="Default low-stock threshold">
            <Input type="number" min="0" value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} className="font-mono" disabled={!isOwner} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input type="checkbox" checked={allowNegativeStock} onChange={(e) => setAllowNegativeStock(e.target.checked)} disabled={!isOwner} />
          Allow negative stock (authorized override)
        </label>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-display font-semibold">Notifications & Appearance</h2>
        <div className="flex flex-wrap gap-5 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={notifyNewOrder} onChange={(e) => setNotifyNewOrder(e.target.checked)} disabled={!isOwner} />
            New orders
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={notifyLowStock} onChange={(e) => setNotifyLowStock(e.target.checked)} disabled={!isOwner} />
            Low stock alerts
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={notifyReturn} onChange={(e) => setNotifyReturn(e.target.checked)} disabled={!isOwner} />
            Returned orders
          </label>
        </div>
        <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium">Interface theme</p>
            <p className="text-[11px] text-slate-500">Current: {theme === 'light' ? 'Light mode' : 'Dark mode'}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={toggleTheme}>
            Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
          </Button>
        </div>
      </Card>
    </form>
  );
}
