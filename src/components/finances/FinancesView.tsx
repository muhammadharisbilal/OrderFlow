import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2, Wallet } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import {
  calculateOrderFinancials,
  exportToCsv,
  formatDate,
  formatMoney,
} from '../../lib/utils';
import type { ExpenseCategory } from '../../types';
import { Button, Card, EmptyState, Field, Input, Modal, Select } from '../ui/Primitives';

export function FinancesView() {
  const { workspace, orders, expenses, memberRole, saveExpense, deleteExpense, pushToast } = useOrderFlow();
  const currency = workspace?.currency || 'PKR';

  const [expenseOpen, setExpenseOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('packaging');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  const summary = useMemo(() => {
    const active = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const delivered = orders.filter((o) => o.orderStatus === 'Delivered');
    const returned = orders.filter((o) => o.orderStatus === 'Returned');
    const pendingCod = orders.filter(
      (o) => o.paymentMethod === 'COD' && !['Cancelled', 'Returned'].includes(o.orderStatus) && o.balanceDue > 0
    );

    const grossSales = active.reduce((s, o) => s + o.subtotal, 0);
    const discounts = active.reduce((s, o) => s + (o.discount || 0), 0);
    const deliveredRevenue = delivered.reduce((s, o) => s + o.total, 0);
    const collectedCash = orders.reduce((s, o) => s + (o.amountPaid || 0), 0);
    const pendingCodAmount = pendingCod.reduce((s, o) => s + o.balanceDue, 0);
    const productCostsDelivered = delivered.reduce((s, o) => s + (o.productCostTotal || 0), 0);
    const productCostsActive = active.filter((o) => o.orderStatus !== 'Returned').reduce((s, o) => s + (o.productCostTotal || 0), 0);
    const orderPackaging = active.reduce((s, o) => s + (o.packagingCost || 0), 0);
    const returnedValue = returned.reduce((s, o) => s + o.total, 0);

    const deliveryExpenses = expenses.filter((e) => e.category === 'delivery').reduce((s, e) => s + e.amount, 0);
    const packagingExpenses = expenses.filter((e) => e.category === 'packaging').reduce((s, e) => s + e.amount, 0) + orderPackaging;
    const otherExpenses = expenses.filter((e) => !['delivery', 'packaging', 'refund'].includes(e.category)).reduce((s, e) => s + e.amount, 0);
    const refundExpenses = expenses.filter((e) => e.category === 'refund').reduce((s, e) => s + e.amount, 0);

    // Estimated profit: non-cancelled, non-returned orders
    const estimatedProfit = active
      .filter((o) => o.orderStatus !== 'Returned')
      .reduce((s, o) => s + calculateOrderFinancials(o).estimatedProfit, 0) - deliveryExpenses - otherExpenses;

    // Realized profit: strictly delivered & paid product revenue minus COGS & operating expenses
    const realizedNetRev = delivered
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + (o.subtotal - (o.discount || 0)), 0);
    const realizedCogs = delivered
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + (o.productCostTotal || 0), 0);
    const realizedProfit = realizedNetRev - realizedCogs - packagingExpenses - deliveryExpenses - otherExpenses - refundExpenses;

    return {
      grossSales,
      discounts,
      deliveredRevenue,
      collectedCash,
      pendingCodAmount,
      productCostsDelivered,
      productCostsActive,
      deliveryExpenses,
      packagingExpenses,
      otherExpenses,
      refundExpenses,
      returnedValue,
      estimatedProfit,
      realizedProfit,
    };
  }, [orders, expenses]);

  if (memberRole === 'staff') {
    return (
      <Card>
        <EmptyState
          icon={Wallet}
          title="Financial access restricted"
          description="Staff accounts cannot view operating expenses or profit ledgers. Contact your workspace owner."
        />
      </Card>
    );
  }

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !Number(amount)) return;
    await saveExpense({ title, category, amount: Number(amount), date, notes });
    setTitle('');
    setAmount('');
    setNotes('');
    setExpenseOpen(false);
  };

  const handleExport = () => {
    exportToCsv(`orderflow-finances-${new Date().toISOString().slice(0, 10)}.csv`, [
      { Metric: 'Gross Product Sales', Amount: summary.grossSales },
      { Metric: 'Discounts', Amount: summary.discounts },
      { Metric: 'Delivered Revenue', Amount: summary.deliveredRevenue },
      { Metric: 'Collected Cash', Amount: summary.collectedCash },
      { Metric: 'Pending COD Amount', Amount: summary.pendingCodAmount },
      { Metric: 'Product Costs (Active)', Amount: summary.productCostsActive },
      { Metric: 'Delivery Expenses', Amount: summary.deliveryExpenses },
      { Metric: 'Packaging Expenses', Amount: summary.packagingExpenses },
      { Metric: 'Other Operating Expenses', Amount: summary.otherExpenses },
      { Metric: 'Returned Orders Value', Amount: summary.returnedValue },
      { Metric: 'Estimated Profit', Amount: summary.estimatedProfit },
      { Metric: 'Realized Profit (Paid & Delivered)', Amount: summary.realizedProfit },
    ]);
    pushToast('success', 'Financial summary exported');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold tracking-tight">Finances</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pending COD is tracked separately from collected cash. Estimated profit is never labeled as realized profit.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button size="sm" onClick={() => setExpenseOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Add Expense
          </Button>
        </div>
      </div>

      {/* Primary Financial Distinction Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4">
          <p className="text-xs text-slate-500">Delivered Revenue</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5">{formatMoney(summary.deliveredRevenue, currency)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Collected cash: {formatMoney(summary.collectedCash, currency)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Pending COD Receivable</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5 text-amber-600">{formatMoney(summary.pendingCodAmount, currency)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Not counted as collected cash</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Estimated Profit</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5">{formatMoney(summary.estimatedProfit, currency)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Includes in-flight non-cancelled orders</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Realized Profit</p>
          <p className={`text-2xl font-display font-bold font-mono tabular-nums mt-1.5 ${summary.realizedProfit >= 0 ? 'text-[#10B981]' : 'text-rose-600'}`}>
            {formatMoney(summary.realizedProfit, currency)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Strictly paid & delivered orders</p>
        </Card>
      </div>

      {/* Breakdown Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
        <Card className="p-4 space-y-2">
          <h3 className="font-semibold text-sm mb-2">Sales & Discounts</h3>
          <div className="flex justify-between"><span className="text-slate-500">Gross product sales</span><span className="font-mono tabular-nums">{formatMoney(summary.grossSales, currency)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Discounts given</span><span className="font-mono tabular-nums text-rose-600">-{formatMoney(summary.discounts, currency)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Returns value</span><span className="font-mono tabular-nums text-orange-600">{formatMoney(summary.returnedValue, currency)}</span></div>
        </Card>
        <Card className="p-4 space-y-2">
          <h3 className="font-semibold text-sm mb-2">Direct Costs</h3>
          <div className="flex justify-between"><span className="text-slate-500">Product costs (active)</span><span className="font-mono tabular-nums">{formatMoney(summary.productCostsActive, currency)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Product costs (delivered)</span><span className="font-mono tabular-nums">{formatMoney(summary.productCostsDelivered, currency)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Refund expenses</span><span className="font-mono tabular-nums">{formatMoney(summary.refundExpenses, currency)}</span></div>
        </Card>
        <Card className="p-4 space-y-2">
          <h3 className="font-semibold text-sm mb-2">Business Expenses</h3>
          <div className="flex justify-between"><span className="text-slate-500">Delivery expenses</span><span className="font-mono tabular-nums">{formatMoney(summary.deliveryExpenses, currency)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Packaging expenses</span><span className="font-mono tabular-nums">{formatMoney(summary.packagingExpenses, currency)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Marketing & other</span><span className="font-mono tabular-nums">{formatMoney(summary.otherExpenses, currency)}</span></div>
        </Card>
      </div>

      {/* Expense Ledger */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-display font-semibold">Expense Ledger</h2>
          <span className="text-xs text-slate-500 tabular-nums">{expenses.length} entries</span>
        </div>
        {expenses.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No expenses recorded"
            description="Log courier fees, packaging supplies, and ad spend for accurate realized profit calculations."
            action={<Button size="sm" onClick={() => setExpenseOpen(true)}>Add First Expense</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium">Date</th>
                  <th className="text-left px-3 py-2.5 font-medium">Title</th>
                  <th className="text-left px-3 py-2.5 font-medium">Category</th>
                  <th className="text-right px-4 py-2.5 font-medium">Amount</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {expenses.map((exp) => (
                  <tr key={exp.id}>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDate(exp.date)}</td>
                    <td className="px-3 py-3 font-medium">
                      {exp.title}
                      {exp.notes && <div className="text-[11px] text-slate-500">{exp.notes}</div>}
                    </td>
                    <td className="px-3 py-3 capitalize text-slate-600 dark:text-slate-300">{exp.category}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">{formatMoney(exp.amount, currency)}</td>
                    <td className="px-2 py-3 text-right">
                      {memberRole === 'owner' && (
                        <button onClick={() => deleteExpense(exp.id)} className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        title="Record Expense"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setExpenseOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveExpense}>Save Expense</Button>
          </>
        }
      >
        <form onSubmit={handleSaveExpense} className="space-y-3.5">
          <Field label="Title" required>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Mailer boxes batch" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
                <option value="packaging">Packaging</option>
                <option value="delivery">Delivery / Courier</option>
                <option value="marketing">Marketing / Ads</option>
                <option value="refund">Refund</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label={`Amount (${currency})`} required>
              <Input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="font-mono tabular-nums" required />
            </Field>
          </div>
          <Field label="Date" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Notes (optional)">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
