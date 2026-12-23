import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Boxes, Search, SlidersHorizontal } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { formatDate } from '../../lib/utils';
import type { MovementType, Product } from '../../types';
import { Button, Card, Field, Input, Modal, Select, StatusText } from '../ui/Primitives';

export function InventoryView() {
  const { products, movements, adjustStock, memberRole, workspace } = useOrderFlow();
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [variantId, setVariantId] = useState('');
  const [delta, setDelta] = useState('10');
  const [moveType, setMoveType] = useState<MovementType>('purchase');
  const [reason, setReason] = useState('');
  const [overrideNeg, setOverrideNeg] = useState(false);

  const canAdjust = memberRole === 'owner' || memberRole === 'manager';

  const stats = useMemo(() => {
    const active = products.filter((p) => p.status === 'active');
    return {
      totalProducts: active.length,
      totalUnits: active.reduce((s, p) => s + Number(p.stock || 0), 0),
      lowStock: active.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length,
      outOfStock: active.filter((p) => p.stock <= 0).length,
    };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= p.lowStockThreshold)) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    });
  }, [products, search, stockFilter]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const numeric = Number(delta);
    if (!numeric) return;
    const ok = await adjustStock({
      productId: adjustTarget.id,
      variantId: adjustTarget.hasVariants ? variantId : undefined,
      delta: numeric,
      type: moveType,
      reason: reason.trim() || `${moveType} stock adjustment`,
      overrideNegative: overrideNeg,
    });
    if (ok) {
      setAdjustTarget(null);
      setReason('');
      setDelta('10');
      setOverrideNeg(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-display font-bold tracking-tight">Inventory</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Stock levels, low-stock alerts, and immutable movement audit history.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4">
          <p className="text-xs text-slate-500">Total Products</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1">{stats.totalProducts}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Total Stock Units</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1">{stats.totalUnits}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Low-Stock Items</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1 text-amber-600">{stats.lowStock}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Out of Stock</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1 text-rose-600">{stats.outOfStock}</p>
        </Card>
      </div>

      <Card className="p-3.5 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products or SKUs..." className="pl-8 h-9 text-xs" />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {([['all', 'All'], ['low', 'Low Stock'], ['out', 'Out of Stock']] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setStockFilter(key)}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                stockFilter === key ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* Current Stock Levels */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
              <tr>
                <th className="text-left px-4 py-2.5 font-medium">Product</th>
                <th className="text-left px-3 py-2.5 font-medium">SKU</th>
                <th className="text-right px-3 py-2.5 font-medium">Available</th>
                <th className="text-right px-3 py-2.5 font-medium hidden sm:table-cell">Alert At</th>
                <th className="text-left px-3 py-2.5 font-medium">Status</th>
                <th className="text-right px-4 py-2.5 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#0F172A] dark:text-slate-100">{p.name}</div>
                    {p.hasVariants && p.variants.length > 0 && (
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {p.variants.map((v) => `${v.label}: ${v.stock}`).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono text-slate-500">{p.sku}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold">{p.stock}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-500 hidden sm:table-cell">{p.lowStockThreshold}</td>
                  <td className="px-3 py-3">
                    <StatusText
                      label={p.stock <= 0 ? 'Out of stock' : p.stock <= p.lowStockThreshold ? 'Low stock' : 'Healthy'}
                      tone={p.stock <= 0 ? 'rose' : p.stock <= p.lowStockThreshold ? 'amber' : 'emerald'}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canAdjust && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setAdjustTarget(p);
                          setVariantId(p.variants[0]?.id || '');
                        }}
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        Adjust
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    <Boxes className="w-5 h-5 mx-auto mb-2 opacity-50" />
                    No matching inventory items.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Stock Movement Ledger */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-display font-semibold">Recent Stock Movements</h2>
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium">Date</th>
                  <th className="text-left px-3 py-2.5 font-medium">Product</th>
                  <th className="text-left px-3 py-2.5 font-medium">Type</th>
                  <th className="text-left px-3 py-2.5 font-medium hidden md:table-cell">Reason</th>
                  <th className="text-right px-4 py-2.5 font-medium">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {movements.slice(0, 30).map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{formatDate(m.createdAt, true)}</td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium">{m.productName}</span>
                      {m.variantLabel && <span className="text-slate-500"> · {m.variantLabel}</span>}
                    </td>
                    <td className="px-3 py-2.5 capitalize text-slate-600 dark:text-slate-300">{m.type.replace('_', ' ')}</td>
                    <td className="px-3 py-2.5 text-slate-500 hidden md:table-cell">{m.reason}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                      <span className={`inline-flex items-center gap-0.5 ${m.quantityDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {m.quantityDelta >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </span>
                      <span className="text-[10px] text-slate-400 ml-1.5">({m.previousStock}→{m.newStock})</span>
                    </td>
                  </tr>
                ))}
                {movements.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">No stock movements recorded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Adjust Stock — ${adjustTarget?.name || ''}`}
        description="Use positive numbers to add stock and negative numbers to deduct."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAdjustTarget(null)}>Cancel</Button>
            <Button onClick={handleAdjust}>Save Adjustment</Button>
          </>
        }
      >
        <form onSubmit={handleAdjust} className="space-y-3.5">
          {adjustTarget?.hasVariants && adjustTarget.variants.length > 0 && (
            <Field label="Variant">
              <Select value={variantId} onChange={(e) => setVariantId(e.target.value)}>
                {adjustTarget.variants.map((v) => (
                  <option key={v.id} value={v.id}>{v.label} (Current: {v.stock})</option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Movement type">
            <Select value={moveType} onChange={(e) => setMoveType(e.target.value as MovementType)}>
              <option value="purchase">New purchase / restock</option>
              <option value="manual">Manual correction</option>
              <option value="return_verified">Returned goods received</option>
            </Select>
          </Field>
          <Field label="Quantity change (e.g. +15 or -2)" required>
            <Input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} className="font-mono tabular-nums" required />
          </Field>
          <Field label="Reason">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Restock batch from supplier" />
          </Field>
          {memberRole === 'owner' && !workspace?.allowNegativeStock && (
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={overrideNeg} onChange={(e) => setOverrideNeg(e.target.checked)} />
              Authorized override (allow negative stock)
            </label>
          )}
        </form>
      </Modal>
    </div>
  );
}
