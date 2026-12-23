import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Download,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import {
  calculateOrderFinancials,
  exportToCsv,
  formatDate,
  formatMoney,
} from '../../lib/utils';
import { Button, Card, Input, ProductImage, StatusText, statusToTone } from '../ui/Primitives';

type DateRangePreset = 'today' | '7d' | '30d' | 'month' | 'custom';

const STATUS_COLORS: Record<string, string> = {
  Delivered: '#10B981',
  Shipped: '#3B82F6',
  'Ready to Ship': '#60A5FA',
  Confirmed: '#6366F1',
  Processing: '#818CF8',
  'Pending Confirmation': '#F59E0B',
  'Return Requested': '#FB923C',
  Returned: '#EA580C',
  Cancelled: '#EF4444',
};

export function DashboardView({
  onCreateOrder,
  onAddProduct,
  onAddCustomer,
}: {
  onCreateOrder: () => void;
  onAddProduct: () => void;
  onAddCustomer: () => void;
}) {
  const {
    workspace,
    orders,
    products,
    customers,
    isDemoMode,
    setRoute,
    setSelectedOrderId,
    loadSampleDataIntoWorkspace,
    pushToast,
    theme,
  } = useOrderFlow();

  const currency = workspace?.currency || 'PKR';
  const [preset, setPreset] = useState<DateRangePreset>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [seeding, setSeeding] = useState(false);

  const filteredOrders = useMemo(() => {
    const now = new Date();
    let start: Date | null = null;
    let end: Date | null = null;

    if (preset === 'today') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (preset === '7d') {
      start = new Date(now.getTime() - 7 * 86400000);
    } else if (preset === '30d') {
      start = new Date(now.getTime() - 30 * 86400000);
    } else if (preset === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (preset === 'custom') {
      if (customFrom) start = new Date(`${customFrom}T00:00:00`);
      if (customTo) end = new Date(`${customTo}T23:59:59`);
    }

    return orders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      if (start && t < start.getTime()) return false;
      if (end && t > end.getTime()) return false;
      return true;
    });
  }, [orders, preset, customFrom, customTo]);

  const kpis = useMemo(() => {
    const valid = filteredOrders.filter((o) => o.orderStatus !== 'Cancelled');
    const delivered = filteredOrders.filter((o) => o.orderStatus === 'Delivered');
    const pending = filteredOrders.filter((o) =>
      ['Pending Confirmation', 'Confirmed', 'Processing', 'Ready to Ship'].includes(o.orderStatus)
    );
    const revenue = valid.reduce((s, o) => s + o.total, 0);
    const estimatedProfit = valid
      .filter((o) => o.orderStatus !== 'Returned')
      .reduce((s, o) => s + calculateOrderFinancials(o).estimatedProfit, 0);
    const deliveredRevenue = delivered.reduce((s, o) => s + o.total, 0);

    return {
      totalOrders: filteredOrders.length,
      revenue,
      deliveredRevenue,
      pendingCount: pending.length,
      deliveredCount: delivered.length,
      estimatedProfit,
    };
  }, [filteredOrders]);

  const timeSeries = useMemo(() => {
    const map = new Map<string, { label: string; revenue: number; orders: number; delivered: number; returned: number }>();
    filteredOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-PK', { day: '2-digit', month: 'short' });
      const prev = map.get(key) || { label, revenue: 0, orders: 0, delivered: 0, returned: 0 };
      prev.orders += 1;
      if (o.orderStatus !== 'Cancelled') prev.revenue += o.total;
      if (o.orderStatus === 'Delivered') prev.delivered += 1;
      if (o.orderStatus === 'Returned') prev.returned += 1;
      map.set(key, prev);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val);
  }, [filteredOrders]);

  const statusDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    filteredOrders.forEach((o) => counts.set(o.orderStatus, (counts.get(o.orderStatus) || 0) + 1));
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [filteredOrders]);

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.status === 'active' && p.stock <= p.lowStockThreshold).slice(0, 5),
    [products]
  );

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number; imageUrl?: string }>();
    filteredOrders
      .filter((o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Returned')
      .forEach((o) => {
        o.items.forEach((it) => {
          const prev = map.get(it.productId) || {
            name: it.productName,
            qty: 0,
            revenue: 0,
            imageUrl: products.find((p) => p.id === it.productId)?.imageUrl,
          };
          prev.qty += it.quantity;
          prev.revenue += it.lineTotal;
          map.set(it.productId, prev);
        });
      });
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [filteredOrders, products]);

  const handleExportReport = () => {
    exportToCsv(
      `orderflow-dashboard-${new Date().toISOString().slice(0, 10)}.csv`,
      filteredOrders.map((o) => ({
        Order: o.orderNumber,
        Date: formatDate(o.createdAt),
        Customer: o.customerName,
        City: o.customerCity,
        Status: o.orderStatus,
        PaymentStatus: o.paymentStatus,
        Total: o.total,
        EstimatedProfit: calculateOrderFinancials(o).estimatedProfit,
      }))
    );
    pushToast('success', 'Report exported');
  };

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
    borderRadius: 10,
    fontSize: 12,
    color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
  };

  // Empty new workspace state
  if (orders.length === 0 && products.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Welcome to {workspace?.name}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Your workspace is ready. Add your first product and create an order to see live sales analytics.
          </p>
        </div>

        <Card className="p-8 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#172554]/10 dark:bg-blue-500/15 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6 text-[#172554] dark:text-blue-400" />
          </div>
          <div className="max-w-md mx-auto">
            <h2 className="text-lg font-display font-bold">Start running your orders from one place</h2>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
              Add products with purchase costs so OrderFlow can automatically track stock levels, generate invoices, and compute profit margins.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button onClick={onAddProduct}>
              <Package className="w-4 h-4" />
              Add First Product
            </Button>
            <Button variant="outline" onClick={onCreateOrder}>
              <Plus className="w-4 h-4" />
              Create Order
            </Button>
            {!isDemoMode && (
              <Button
                variant="emerald"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await loadSampleDataIntoWorkspace();
                  } finally {
                    setSeeding(false);
                  }
                }}
              >
                <Sparkles className="w-4 h-4" />
                {seeding ? 'Loading catalog...' : 'Load Sample Pakistani Catalog'}
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Date Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-display font-bold tracking-tight">Dashboard</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live metrics calculated directly from {filteredOrders.length} orders in selected period
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 p-1 rounded-[10px] bg-slate-100 dark:bg-slate-800">
            {([
              ['today', 'Today'],
              ['7d', '7 Days'],
              ['30d', '30 Days'],
              ['month', 'This Month'],
              ['custom', 'Custom'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setPreset(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                  preset === key ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-xs' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <Input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="h-8 text-xs w-36" />
              <span className="text-xs text-slate-400">to</span>
              <Input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="h-8 text-xs w-36" />
            </div>
          )}
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <Card className="p-4">
          <p className="text-xs text-slate-500">Total Orders</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5">{kpis.totalOrders}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Gross Revenue</p>
          <p className="text-xl font-display font-bold font-mono tabular-nums mt-1.5">{formatMoney(kpis.revenue, currency)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">Delivered: {formatMoney(kpis.deliveredRevenue, currency)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Pending Orders</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5 text-amber-600">{kpis.pendingCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Delivered Orders</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5 text-[#10B981]">{kpis.deliveredCount}</p>
        </Card>
        <Card className="p-4 col-span-2 md:col-span-1">
          <p className="text-xs text-slate-500">Estimated Profit</p>
          <p className="text-xl font-display font-bold font-mono tabular-nums mt-1.5">{formatMoney(kpis.estimatedProfit, currency)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Excludes cancellations & returns</p>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={onCreateOrder}><Plus className="w-3.5 h-3.5" />Create Order</Button>
        <Button size="sm" variant="outline" onClick={onAddProduct}><Package className="w-3.5 h-3.5" />Add Product</Button>
        <Button size="sm" variant="outline" onClick={onAddCustomer}><UserPlus className="w-3.5 h-3.5" />Add Customer</Button>
        <Button size="sm" variant="outline" onClick={handleExportReport}><Download className="w-3.5 h-3.5" />Export Report</Button>
      </div>

      {/* Sales Analytics Charts */}
      <div className="grid lg:grid-cols-12 gap-4">
        <Card className="p-5 lg:col-span-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-display font-semibold">Revenue Over Time</h2>
            <span className="text-[11px] text-slate-500">Excludes cancelled orders</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeries}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#172554" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#172554" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={56} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatMoney(Number(val ?? 0), currency)} />
                <Area type="monotone" dataKey="revenue" stroke="#172554" strokeWidth={2} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-4">
          <h2 className="text-sm font-display font-semibold mb-4">Order Status Distribution</h2>
          <div className="h-64 w-full">
            {statusDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">No orders in range</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDistribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {statusDistribution.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#64748B'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1">
            {statusDistribution.map((s) => (
              <span key={s.name} className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[s.name] || '#64748B' }} />
                {s.name} ({s.value})
              </span>
            ))}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-6">
          <h2 className="text-sm font-display font-semibold mb-4">Orders Over Time</h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={30} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="orders" fill="#172554" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-6">
          <h2 className="text-sm font-display font-semibold mb-4">Delivered vs Returned</h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={30} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="delivered" name="Delivered" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="returned" name="Returned" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Orders + Side Lists */}
      <div className="grid lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-8 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-display font-semibold">Recent Orders</h2>
            <button onClick={() => setRoute('orders')} className="text-xs font-medium text-[#172554] dark:text-blue-400 hover:underline cursor-pointer">
              View all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium">Order ID</th>
                  <th className="text-left px-3 py-2.5 font-medium">Customer</th>
                  <th className="text-left px-3 py-2.5 font-medium hidden sm:table-cell">Date</th>
                  <th className="text-left px-3 py-2.5 font-medium">Payment</th>
                  <th className="text-left px-3 py-2.5 font-medium">Status</th>
                  <th className="text-right px-4 py-2.5 font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {filteredOrders.slice(0, 8).map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => setSelectedOrderId(o.id)}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-[#172554] dark:text-blue-400">{o.orderNumber}</td>
                    <td className="px-3 py-3">{o.customerName}</td>
                    <td className="px-3 py-3 text-slate-500 hidden sm:table-cell">{formatDate(o.createdAt)}</td>
                    <td className="px-3 py-3"><StatusText label={o.paymentStatus} tone={statusToTone(o.paymentStatus)} /></td>
                    <td className="px-3 py-3"><StatusText label={o.orderStatus} tone={statusToTone(o.orderStatus)} /></td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">{formatMoney(o.total, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="lg:col-span-4 space-y-4">
          {/* Low Stock */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Low Stock
              </h2>
              <button onClick={() => setRoute('inventory')} className="text-xs font-medium text-[#172554] dark:text-blue-400 hover:underline cursor-pointer">
                Manage
              </button>
            </div>
            {lowStockProducts.length === 0 ? (
              <p className="text-xs text-slate-500">All active products are well stocked.</p>
            ) : (
              <div className="space-y-2.5">
                {lowStockProducts.map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs gap-2">
                    <span className="truncate font-medium">{p.name}</span>
                    <span className={`font-mono tabular-nums font-semibold shrink-0 ${p.stock <= 0 ? 'text-rose-600' : 'text-amber-600'}`}>
                      {p.stock} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Top Products */}
          <Card className="p-4 space-y-3">
            <h2 className="text-sm font-display font-semibold">Top-Selling Products</h2>
            {topProducts.length === 0 ? (
              <p className="text-xs text-slate-500">No sales in this period yet.</p>
            ) : (
              <div className="space-y-2.5">
                {topProducts.map((tp) => (
                  <div key={tp.name} className="flex items-center gap-2.5 text-xs">
                    <ProductImage src={tp.imageUrl} alt={tp.name} className="w-9 h-9 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{tp.name}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">{tp.qty} units sold</p>
                    </div>
                    <span className="font-mono tabular-nums font-semibold shrink-0">{formatMoney(tp.revenue, currency)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Recent Customers */}
          <Card className="p-4 space-y-2.5">
            <h2 className="text-sm font-display font-semibold">Recent Customers</h2>
            <div className="space-y-2">
              {customers.slice(0, 4).map((c) => (
                <div key={c.id} className="flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{c.name}</p>
                    <p className="text-[11px] text-slate-500">{c.city}</p>
                  </div>
                  <span className="font-mono tabular-nums text-slate-500">{c.totalOrders} orders</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
