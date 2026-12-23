import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { exportToCsv, formatMoney } from '../../lib/utils';
import { Button, Card } from '../ui/Primitives';

export function AnalyticsView() {
  const { workspace, orders, products, customers, theme, pushToast } = useOrderFlow();
  const currency = workspace?.currency || 'PKR';

  const metrics = useMemo(() => {
    const total = orders.length;
    const delivered = orders.filter((o) => o.orderStatus === 'Delivered').length;
    const cancelled = orders.filter((o) => o.orderStatus === 'Cancelled').length;
    const returned = orders.filter((o) => o.orderStatus === 'Returned').length;
    const valid = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const aov = valid.length > 0 ? valid.reduce((s, o) => s + o.total, 0) / valid.length : 0;
    const repeatCustomers = customers.filter((c) => c.totalOrders >= 2).length;
    const repeatRate = customers.length > 0 ? (repeatCustomers / customers.length) * 100 : 0;

    return {
      total,
      delivered,
      cancelled,
      returned,
      deliveryRate: total > 0 ? (delivered / total) * 100 : 0,
      cancelRate: total > 0 ? (cancelled / total) * 100 : 0,
      returnRate: total > 0 ? (returned / total) * 100 : 0,
      aov,
      repeatCustomers,
      repeatRate,
    };
  }, [orders, customers]);

  const bySource = useMemo(() => {
    const map = new Map<string, { source: string; orders: number; revenue: number }>();
    orders.forEach((o) => {
      const prev = map.get(o.source) || { source: o.source, orders: 0, revenue: 0 };
      prev.orders += 1;
      if (o.orderStatus !== 'Cancelled') prev.revenue += o.total;
      map.set(o.source, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.orders - a.orders);
  }, [orders]);

  const byCity = useMemo(() => {
    const map = new Map<string, { city: string; orders: number; revenue: number }>();
    orders.forEach((o) => {
      const prev = map.get(o.customerCity) || { city: o.customerCity, orders: 0, revenue: 0 };
      prev.orders += 1;
      if (o.orderStatus !== 'Cancelled') prev.revenue += o.total;
      map.set(o.customerCity, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 8);
  }, [orders]);

  const productPerf = useMemo(() => {
    const map = new Map<string, { id: string; name: string; sku: string; units: number; revenue: number; cost: number; stock: number }>();
    products.forEach((p) => {
      map.set(p.id, { id: p.id, name: p.name, sku: p.sku, units: 0, revenue: 0, cost: 0, stock: p.stock });
    });
    orders
      .filter((o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Returned')
      .forEach((o) => {
        o.items.forEach((it) => {
          const prev = map.get(it.productId) || { id: it.productId, name: it.productName, sku: it.sku, units: 0, revenue: 0, cost: 0, stock: 0 };
          prev.units += it.quantity;
          prev.revenue += it.lineTotal;
          prev.cost += it.unitCost * it.quantity;
          map.set(it.productId, prev);
        });
      });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [orders, products]);

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
    borderRadius: 10,
    fontSize: 12,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold tracking-tight">Analytics & Reports</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Channel attribution, delivery rates, product profitability, and city demand.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            exportToCsv(
              `orderflow-product-report-${new Date().toISOString().slice(0, 10)}.csv`,
              productPerf.map((p) => ({
                Product: p.name,
                SKU: p.sku,
                UnitsSold: p.units,
                Revenue: p.revenue,
                COGS: p.cost,
                GrossProfit: p.revenue - p.cost,
                RemainingStock: p.stock,
              }))
            );
            pushToast('success', 'Product report downloaded');
          }}
        >
          <Download className="w-3.5 h-3.5" />
          Export Product CSV
        </Button>
      </div>

      {/* Rate KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <Card className="p-4">
          <p className="text-xs text-slate-500">Avg. Order Value</p>
          <p className="text-xl font-display font-bold font-mono tabular-nums mt-1.5">{formatMoney(metrics.aov, currency)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Delivery Rate</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5 text-[#10B981]">{metrics.deliveryRate.toFixed(1)}%</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Cancellation Rate</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5 text-rose-600">{metrics.cancelRate.toFixed(1)}%</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Return Rate</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5 text-orange-600">{metrics.returnRate.toFixed(1)}%</p>
        </Card>
        <Card className="p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500">Repeat Buyers</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5">{metrics.repeatRate.toFixed(0)}%</p>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="text-sm font-display font-semibold mb-4">Orders by Sales Channel</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bySource}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="source" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={30} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="orders" fill="#172554" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-display font-semibold mb-4">Top Cities by Revenue</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCity} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis dataKey="city" type="category" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={85} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatMoney(Number(v ?? 0), currency)} />
                <Bar dataKey="revenue" fill="#10B981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Product Profitability Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-slate-800">
          <h2 className="text-sm font-display font-semibold">Product Performance & Gross Profitability</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
              <tr>
                <th className="text-left px-4 py-2.5 font-medium">Product</th>
                <th className="text-right px-3 py-2.5 font-medium">Units Sold</th>
                <th className="text-right px-3 py-2.5 font-medium">Revenue</th>
                <th className="text-right px-3 py-2.5 font-medium hidden sm:table-cell">COGS</th>
                <th className="text-right px-3 py-2.5 font-medium">Gross Profit</th>
                <th className="text-right px-4 py-2.5 font-medium">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {productPerf.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-[11px] font-mono text-slate-500">{p.sku}</div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">{p.units}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">{formatMoney(p.revenue, currency)}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-500 hidden sm:table-cell">{formatMoney(p.cost, currency)}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-[#10B981]">{formatMoney(p.revenue - p.cost, currency)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{p.stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
