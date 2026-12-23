export type OrderStatus =
  | 'Pending Confirmation'
  | 'Confirmed'
  | 'Processing'
  | 'Ready to Ship'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Return Requested'
  | 'Returned';

export type PaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Refunded';
export type OrderSource = 'WhatsApp' | 'Instagram' | 'Facebook' | 'Website' | 'Walk-in' | 'Storefront' | 'Other';
export type PaymentMethod = 'COD' | 'Bank Transfer' | 'Cash' | 'Other';
export type MemberRole = 'owner' | 'manager' | 'staff';
export type PlanTier = 'free' | 'starter' | 'growth' | 'business';
export type ExpenseCategory = 'delivery' | 'packaging' | 'marketing' | 'refund' | 'other';
export type MovementType = 'purchase' | 'reservation' | 'cancellation' | 'return_verified' | 'manual';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  defaultWorkspaceId?: string;
  theme: 'light' | 'dark';
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  ownerName: string;
  category: string;
  currency: string;
  timezone: string;
  phone: string;
  address: string;
  logoUrl?: string;
  orderPrefix: string;
  nextOrderSeq: number;
  defaultDeliveryCharge: number;
  defaultPaymentMethod: PaymentMethod;
  defaultOrderStatus: OrderStatus;
  allowNegativeStock: boolean;
  lowStockThreshold: number;
  dateFormat: string;
  language: string;
  plan: PlanTier;
  storefrontEnabled: boolean;
  storefrontTagline: string;
  onboardingCompleted: boolean;
  stockReservationPolicy: 'on_create' | 'on_confirm';
  notifyNewOrder?: boolean;
  notifyLowStock?: boolean;
  notifyReturn?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: MemberRole;
  status: 'active' | 'invited';
  joinedAt: string;
  updatedAt: string;
}

export interface ProductVariant {
  id: string;
  label: string;
  size?: string;
  color?: string;
  sku: string;
  price: number;
  cost: number;
  stock: number;
}

export interface Product {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  sku: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl?: string;
  status: 'active' | 'archived';
  hasVariants: boolean;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  workspaceId: string;
  name: string;
  phone: string;
  altPhone?: string;
  email?: string;
  address: string;
  city: string;
  notes?: string;
  totalOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  returnedOrders: number;
  totalSpent: number;
  lastOrderAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  variantId?: string;
  variantLabel?: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  discount: number;
  lineTotal: number;
}

export interface OrderTimelineEvent {
  id: string;
  status: string;
  note: string;
  actorName: string;
  timestamp: string;
}

export interface OrderPaymentEntry {
  id: string;
  amount: number;
  method: PaymentMethod;
  note?: string;
  recordedBy: string;
  timestamp: string;
}

export interface Order {
  id: string;
  workspaceId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAltPhone?: string;
  customerCity: string;
  customerAddress: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  additionalCharges: number;
  packagingCost: number;
  total: number;
  productCostTotal: number;
  amountPaid: number;
  balanceDue: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  source: OrderSource;
  paymentMethod: PaymentMethod;
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  shippedAt?: string;
  deliveredAt?: string;
  stockReserved?: boolean;
  returnedVerified?: boolean;
  internalNotes?: string;
  customerNotes?: string;
  timeline: OrderTimelineEvent[];
  payments: OrderPaymentEntry[];
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  workspaceId: string;
  productId: string;
  productName: string;
  variantId?: string;
  variantLabel?: string;
  type: MovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  orderId?: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  workspaceId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  orderId?: string;
  notes?: string;
  date: string;
  createdBy: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  workspaceId: string;
  type: 'new_order' | 'low_stock' | 'return' | 'team' | 'system';
  title: string;
  body: string;
  read: boolean;
  linkPath?: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  workspaceId: string;
  actorId: string;
  actorName: string;
  actorRole: MemberRole;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface PublicStorefrontProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  imageUrl?: string;
  inStock: boolean;
  variants: { id: string; label: string; price: number; inStock: boolean }[];
}

export interface PublicStorefront {
  workspaceId: string;
  slug: string;
  businessName: string;
  category: string;
  tagline: string;
  logoUrl?: string;
  currency: string;
  phone: string;
  defaultDeliveryCharge: number;
  enabled: boolean;
  products: PublicStorefrontProduct[];
  updatedAt: string;
}

export interface IncomingStorefrontOrder {
  id: string;
  slug: string;
  workspaceId: string;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  customerAddress: string;
  customerNotes?: string;
  items: {
    productId: string;
    productName: string;
    variantId?: string;
    variantLabel?: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  subtotal: number;
  deliveryCharge: number;
  total: number;
  status: 'pending';
  createdAt: string;
}

export type AppRoute =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'customers'
  | 'shipping'
  | 'finances'
  | 'analytics'
  | 'whatsapp'
  | 'insights'
  | 'storefront'
  | 'team'
  | 'settings'
  | 'billing';
