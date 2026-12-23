import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Order, OrderStatus, PaymentStatus, PlanTier } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(amount: number, currency = 'PKR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'PKR') {
    return `Rs. ${Math.round(safe).toLocaleString('en-PK')}`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'PKR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDate(iso?: string, withTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  if (withTime) {
    return d.toLocaleString('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return d.toLocaleDateString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60) || 'my-store';
}

export function sanitizeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function normalizePkPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('03')) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizePkPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const ORDER_STATUSES: OrderStatus[] = [
  'Pending Confirmation',
  'Confirmed',
  'Processing',
  'Ready to Ship',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Return Requested',
  'Returned',
];

export const PAYMENT_STATUSES: PaymentStatus[] = ['Unpaid', 'Partially Paid', 'Paid', 'Refunded'];

export const VALID_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  'Pending Confirmation': ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Ready to Ship', 'Cancelled'],
  Processing: ['Ready to Ship', 'Shipped', 'Cancelled'],
  'Ready to Ship': ['Shipped', 'Cancelled'],
  Shipped: ['Delivered', 'Return Requested', 'Returned'],
  Delivered: ['Return Requested', 'Returned'],
  Cancelled: [],
  'Return Requested': ['Returned', 'Delivered'],
  Returned: [],
};

export function getOrderStatusStyle(status: OrderStatus): { text: string; bg: string; dot: string } {
  switch (status) {
    case 'Delivered':
      return { text: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50 dark:bg-emerald-950/50', dot: 'bg-emerald-500' };
    case 'Shipped':
    case 'Ready to Ship':
      return { text: 'text-blue-700 dark:text-blue-300', bg: 'bg-blue-50 dark:bg-blue-950/50', dot: 'bg-blue-500' };
    case 'Confirmed':
    case 'Processing':
      return { text: 'text-indigo-700 dark:text-indigo-300', bg: 'bg-indigo-50 dark:bg-indigo-950/50', dot: 'bg-indigo-500' };
    case 'Pending Confirmation':
      return { text: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-50 dark:bg-amber-950/50', dot: 'bg-amber-500' };
    case 'Return Requested':
    case 'Returned':
      return { text: 'text-orange-700 dark:text-orange-300', bg: 'bg-orange-50 dark:bg-orange-950/50', dot: 'bg-orange-500' };
    case 'Cancelled':
      return { text: 'text-rose-700 dark:text-rose-300', bg: 'bg-rose-50 dark:bg-rose-950/50', dot: 'bg-rose-500' };
  }
}

export function getPaymentStatusStyle(status: PaymentStatus): { text: string; bg: string } {
  switch (status) {
    case 'Paid':
      return { text: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50 dark:bg-emerald-950/50' };
    case 'Partially Paid':
      return { text: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-50 dark:bg-amber-950/50' };
    case 'Refunded':
      return { text: 'text-slate-700 dark:text-slate-300', bg: 'bg-slate-100 dark:bg-slate-800' };
    case 'Unpaid':
      return { text: 'text-rose-700 dark:text-rose-300', bg: 'bg-rose-50 dark:bg-rose-950/50' };
  }
}

export const COURIER_PRESETS: { name: string; trackingTemplate: string }[] = [
  { name: 'TCS', trackingTemplate: 'https://www.tcsexpress.com/track/' },
  { name: 'Leopards Courier', trackingTemplate: 'https://www.leopardscourier.com/leopards-tracking?cn=' },
  { name: 'Trax', trackingTemplate: 'https://sonic.pk/tracking?tracking_number=' },
  { name: 'PostEx', trackingTemplate: 'https://postex.pk/tracking?cn=' },
  { name: 'M&P', trackingTemplate: 'https://www.mulphilog.com/tracking?consignment=' },
  { name: 'Call Courier', trackingTemplate: 'https://callcourier.com.pk/tracking/?tc=' },
  { name: 'Rider', trackingTemplate: 'https://withrider.com/tracking/' },
  { name: 'Self Delivery', trackingTemplate: '' },
];

export const PAKISTAN_CITIES = [
  'Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar',
  'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Abbottabad', 'Bahawalpur',
  'Sargodha', 'Sukkur', 'Mardan', 'Gujrat', 'Sheikhupura', 'Rahim Yar Khan', 'Other',
];

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  audience: string;
  pricePkr: number;
  maxOrdersPerMonth: number;
  maxProducts: number;
  maxTeamMembers: number;
  storefront: boolean;
  csvExport: boolean;
  analytics: boolean;
  finances: boolean;
  features: string[];
}

export const PLAN_DEFINITIONS: Record<PlanTier, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    audience: 'For new solo sellers',
    pricePkr: 0,
    maxOrdersPerMonth: 50,
    maxProducts: 25,
    maxTeamMembers: 1,
    storefront: false,
    csvExport: false,
    analytics: false,
    finances: false,
    features: ['50 monthly orders', '25 active products', 'Basic inventory tracking', 'WhatsApp click-to-chat'],
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    audience: 'For growing Instagram & WhatsApp shops',
    pricePkr: 2499,
    maxOrdersPerMonth: 350,
    maxProducts: 150,
    maxTeamMembers: 2,
    storefront: false,
    csvExport: true,
    analytics: true,
    finances: true,
    features: ['350 monthly orders', '150 active products', 'Profit & COD ledger', 'CSV exports & invoices'],
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    audience: 'For scaling social commerce brands',
    pricePkr: 5999,
    maxOrdersPerMonth: 1500,
    maxProducts: 1000,
    maxTeamMembers: 5,
    storefront: true,
    csvExport: true,
    analytics: true,
    finances: true,
    features: ['1,500 monthly orders', 'Public storefront link', 'Up to 5 team members', 'Full analytics & reports'],
  },
  business: {
    id: 'business',
    name: 'Business',
    audience: 'For multi-staff retail operations',
    pricePkr: 12999,
    maxOrdersPerMonth: 10000,
    maxProducts: 5000,
    maxTeamMembers: 20,
    storefront: true,
    csvExport: true,
    analytics: true,
    finances: true,
    features: ['10,000 monthly orders', 'Up to 20 team members', 'Role-based permissions', 'Priority onboarding support'],
  },
};

export function exportToCsv(filename: string, rows: Record<string, string | number | boolean | undefined | null>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const str = val === undefined || val === null ? '' : String(val);
    if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function calculateOrderFinancials(order: Pick<Order, 'items' | 'discount' | 'deliveryCharge' | 'additionalCharges' | 'packagingCost' | 'amountPaid'>) {
  const subtotal = order.items.reduce((acc, item) => acc + Math.max(0, Number(item.unitPrice) * Number(item.quantity) - Number(item.discount || 0)), 0);
  const productCostTotal = order.items.reduce((acc, item) => acc + Math.max(0, Number(item.unitCost) * Number(item.quantity)), 0);
  const discount = Math.max(0, Number(order.discount || 0));
  const deliveryCharge = Math.max(0, Number(order.deliveryCharge || 0));
  const additionalCharges = Math.max(0, Number(order.additionalCharges || 0));
  const packagingCost = Math.max(0, Number(order.packagingCost || 0));
  const total = Math.max(0, subtotal - discount + deliveryCharge + additionalCharges);
  const amountPaid = Math.max(0, Number(order.amountPaid || 0));
  const balanceDue = Math.max(0, total - amountPaid);
  const netProductRevenue = Math.max(0, subtotal - discount);
  const estimatedProfit = netProductRevenue - productCostTotal - packagingCost;

  return {
    subtotal,
    productCostTotal,
    discount,
    deliveryCharge,
    additionalCharges,
    packagingCost,
    total,
    amountPaid,
    balanceDue,
    netProductRevenue,
    estimatedProfit,
  };
}

export function buildWhatsAppTemplate(
  template: 'confirmed' | 'shipped' | 'delivered' | 'payment' | 'custom',
  order: Order,
  businessName: string,
  customMessage?: string,
): string {
  const amount = formatMoney(order.total);
  const balance = formatMoney(order.balanceDue);
  switch (template) {
    case 'confirmed':
      return `Assalam-o-Alaikum ${order.customerName},\n\nYour order #${order.orderNumber} with ${businessName} has been confirmed.\n\nOrder Amount: ${amount}\nPayment Method: ${order.paymentMethod}\nDelivery City: ${order.customerCity}\n\nThank you for shopping with us!`;
    case 'shipped':
      return `Assalam-o-Alaikum ${order.customerName},\n\nGood news! Your order #${order.orderNumber} has been dispatched${order.courierName ? ` via ${order.courierName}` : ''}.${order.trackingNumber ? `\nTracking Number: ${order.trackingNumber}` : ''}${order.trackingUrl ? `\nTrack: ${order.trackingUrl}` : ''}\n\nCOD Amount: ${balance}\n\nThank you for choosing ${businessName}.`;
    case 'delivered':
      return `Assalam-o-Alaikum ${order.customerName},\n\nYour order #${order.orderNumber} from ${businessName} has been marked as delivered. We hope you love your purchase!\n\nPlease reply if you need any assistance.`;
    case 'payment':
      return `Assalam-o-Alaikum ${order.customerName},\n\nThis is a friendly reminder regarding your order #${order.orderNumber} with ${businessName}.\n\nRemaining Balance: ${balance}\n\nPlease share the payment confirmation once transferred. JazakAllah!`;
    case 'custom':
      return customMessage?.trim() || `Assalam-o-Alaikum ${order.customerName}, regarding your order #${order.orderNumber} with ${businessName}.`;
  }
}

export function validateWorkspaceSlug(slug: string): boolean {
  return /^[a-z0-9-]{2,80}$/.test(slug);
}
