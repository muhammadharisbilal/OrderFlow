import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeId, slugify } from '../lib/utils';
import type {
  ActivityLog,
  Customer,
  Expense,
  IncomingStorefrontOrder,
  InventoryMovement,
  MemberRole,
  NotificationItem,
  Order,
  Product,
  PublicStorefront,
  UserProfile,
  Workspace,
  WorkspaceMember,
} from '../types';

/**
 * Recursively removes keys with `undefined` values (including inside arrays and nested objects)
 * so Firestore setDoc/updateDoc/batch calls never fail with "Unsupported field value: undefined".
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const cleaned: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (v !== undefined) {
          cleaned[k] = stripUndefined(v);
        }
      }
      return cleaned as T;
    }
  }
  return value;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    await setDoc(doc(db, 'users', profile.uid), stripUndefined(profile), { merge: false });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'photoURL' | 'defaultWorkspaceId' | 'theme' | 'updatedAt'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), stripUndefined({
      ...updates,
      updatedAt: new Date().toISOString(),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createWorkspaceWithOwner(
  owner: { uid: string; email: string; displayName: string },
  input: {
    name: string;
    category: string;
    currency: string;
    timezone: string;
    phone: string;
    address: string;
    defaultDeliveryCharge: number;
    stockReservationPolicy: 'on_create' | 'on_confirm';
    onboardingCompleted: boolean;
  }
): Promise<{ workspace: Workspace; member: WorkspaceMember }> {
  const now = new Date().toISOString();
  const workspaceId = sanitizeId('ws');
  const slug = `${slugify(input.name)}-${workspaceId.slice(-4)}`.toLowerCase();

  const workspace: Workspace = {
    id: workspaceId,
    name: input.name.trim().slice(0, 120),
    slug,
    ownerId: owner.uid,
    ownerName: owner.displayName.trim().slice(0, 120),
    category: input.category.trim().slice(0, 80) || 'General Retail',
    currency: input.currency || 'PKR',
    timezone: input.timezone || 'Asia/Karachi',
    phone: input.phone.trim().slice(0, 40),
    address: input.address.trim().slice(0, 300),
    orderPrefix: 'OF',
    nextOrderSeq: 1001,
    defaultDeliveryCharge: Math.max(0, Number(input.defaultDeliveryCharge) || 250),
    defaultPaymentMethod: 'COD',
    defaultOrderStatus: 'Pending Confirmation',
    allowNegativeStock: false,
    lowStockThreshold: 8,
    dateFormat: 'DD MMM YYYY',
    language: 'en',
    plan: 'growth',
    storefrontEnabled: true,
    storefrontTagline: `Shop directly from ${input.name.trim()}`,
    onboardingCompleted: input.onboardingCompleted,
    stockReservationPolicy: input.stockReservationPolicy || 'on_create',
    notifyNewOrder: true,
    notifyLowStock: true,
    notifyReturn: true,
    createdAt: now,
    updatedAt: now,
  };

  const member: WorkspaceMember = {
    id: owner.uid,
    userId: owner.uid,
    email: owner.email.slice(0, 200),
    displayName: owner.displayName.trim().slice(0, 120),
    role: 'owner',
    status: 'active',
    joinedAt: now,
    updatedAt: now,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', workspaceId), stripUndefined(workspace));
    batch.set(doc(db, 'workspaces', workspaceId, 'members', owner.uid), stripUndefined(member));
    batch.update(doc(db, 'users', owner.uid), stripUndefined({
      defaultWorkspaceId: workspaceId,
      updatedAt: now,
    }));
    await batch.commit();
    return { workspace, member };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}`);
  }
}

export async function getWorkspace(workspaceId: string): Promise<Workspace | null> {
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId));
    return snap.exists() ? (snap.data() as Workspace) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}`);
  }
}

export async function updateWorkspaceDoc(workspaceId: string, updates: Partial<Workspace>): Promise<void> {
  try {
    const payload: Record<string, unknown> = { ...updates, updatedAt: new Date().toISOString() };
    delete payload.id;
    delete payload.ownerId;
    delete payload.createdAt;
    await updateDoc(doc(db, 'workspaces', workspaceId), stripUndefined(payload));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workspaces/${workspaceId}`);
  }
}

export async function loadWorkspaceBundle(workspaceId: string, role: MemberRole) {
  try {
    const [
      membersSnap,
      productsSnap,
      customersSnap,
      ordersSnap,
      movementsSnap,
      notificationsSnap,
      logsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'workspaces', workspaceId, 'members'), limit(50))),
      getDocs(query(collection(db, 'workspaces', workspaceId, 'products'), orderBy('createdAt', 'desc'), limit(200))),
      getDocs(query(collection(db, 'workspaces', workspaceId, 'customers'), orderBy('createdAt', 'desc'), limit(250))),
      getDocs(query(collection(db, 'workspaces', workspaceId, 'orders'), orderBy('createdAt', 'desc'), limit(300))),
      getDocs(query(collection(db, 'workspaces', workspaceId, 'inventoryMovements'), orderBy('createdAt', 'desc'), limit(200))),
      getDocs(query(collection(db, 'workspaces', workspaceId, 'notifications'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'workspaces', workspaceId, 'activityLogs'), orderBy('createdAt', 'desc'), limit(100))),
    ]);

    let expenses: Expense[] = [];
    if (role === 'owner' || role === 'manager') {
      const expSnap = await getDocs(
        query(collection(db, 'workspaces', workspaceId, 'expenses'), orderBy('createdAt', 'desc'), limit(200))
      );
      expenses = expSnap.docs.map((d) => ({ ...(d.data() as Expense), id: d.id }));
    }

    return {
      members: membersSnap.docs.map((d) => ({ ...(d.data() as WorkspaceMember), id: d.id })),
      products: productsSnap.docs.map((d) => ({ ...(d.data() as Product), id: d.id })),
      customers: customersSnap.docs.map((d) => ({ ...(d.data() as Customer), id: d.id })),
      orders: ordersSnap.docs.map((d) => ({ ...(d.data() as Order), id: d.id })),
      movements: movementsSnap.docs.map((d) => ({ ...(d.data() as InventoryMovement), id: d.id })),
      expenses,
      notifications: notificationsSnap.docs.map((d) => ({ ...(d.data() as NotificationItem), id: d.id })),
      activityLogs: logsSnap.docs.map((d) => ({ ...(d.data() as ActivityLog), id: d.id })),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}`);
  }
}

export async function getMemberRecord(workspaceId: string, uid: string): Promise<WorkspaceMember | null> {
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'members', uid));
    return snap.exists() ? ({ ...(snap.data() as WorkspaceMember), id: snap.id }) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}/members/${uid}`);
  }
}

export async function saveProductDoc(workspaceId: string, product: Product): Promise<void> {
  const path = `workspaces/${workspaceId}/products/${product.id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'products', product.id), stripUndefined({
      ...product,
      workspaceId,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteProductDoc(workspaceId: string, productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/products/${productId}`);
  }
}

export async function saveCustomerDoc(workspaceId: string, customer: Customer): Promise<void> {
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'customers', customer.id), stripUndefined({
      ...customer,
      workspaceId,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}/customers/${customer.id}`);
  }
}

export async function deleteCustomerDoc(workspaceId: string, customerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'customers', customerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/customers/${customerId}`);
  }
}

export async function saveOrderDoc(workspaceId: string, order: Order): Promise<void> {
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'orders', order.id), stripUndefined({
      ...order,
      workspaceId,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}/orders/${order.id}`);
  }
}

export async function deleteOrderDoc(workspaceId: string, orderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'orders', orderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/orders/${orderId}`);
  }
}

export async function addMovementDoc(workspaceId: string, movement: InventoryMovement): Promise<void> {
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'inventoryMovements', movement.id), stripUndefined({
      ...movement,
      workspaceId,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `workspaces/${workspaceId}/inventoryMovements/${movement.id}`);
  }
}

export async function saveExpenseDoc(workspaceId: string, expense: Expense): Promise<void> {
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'expenses', expense.id), stripUndefined({
      ...expense,
      workspaceId,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}/expenses/${expense.id}`);
  }
}

export async function deleteExpenseDoc(workspaceId: string, expenseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'expenses', expenseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/expenses/${expenseId}`);
  }
}

export async function saveNotificationDoc(workspaceId: string, notification: NotificationItem): Promise<void> {
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'notifications', notification.id), stripUndefined({
      ...notification,
      workspaceId,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}/notifications/${notification.id}`);
  }
}

export async function markNotificationReadDoc(workspaceId: string, id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workspaces/${workspaceId}/notifications/${id}`);
  }
}

export async function addActivityLogDoc(workspaceId: string, log: ActivityLog): Promise<void> {
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'activityLogs', log.id), stripUndefined({
      ...log,
      workspaceId,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `workspaces/${workspaceId}/activityLogs/${log.id}`);
  }
}

export async function saveMemberDoc(workspaceId: string, member: WorkspaceMember): Promise<void> {
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'members', member.id), stripUndefined(member));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}/members/${member.id}`);
  }
}

export async function deleteMemberDoc(workspaceId: string, memberId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', memberId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/members/${memberId}`);
  }
}

// Public storefront projection (sanitized — zero PII, zero costs)
export async function syncPublicStorefront(workspace: Workspace, products: Product[]): Promise<void> {
  const sf: PublicStorefront = {
    workspaceId: workspace.id,
    slug: workspace.slug,
    businessName: workspace.name.slice(0, 120),
    category: workspace.category.slice(0, 80),
    tagline: (workspace.storefrontTagline || '').slice(0, 180),
    logoUrl: workspace.logoUrl || '',
    currency: workspace.currency || 'PKR',
    phone: workspace.phone || '',
    defaultDeliveryCharge: Math.max(0, Number(workspace.defaultDeliveryCharge) || 0),
    enabled: Boolean(workspace.storefrontEnabled),
    products: products
      .filter((p) => p.status === 'active')
      .slice(0, 100)
      .map((p) => ({
        id: p.id,
        name: p.name.slice(0, 120),
        description: (p.description || '').slice(0, 400),
        category: p.category.slice(0, 60),
        price: p.price,
        imageUrl: p.imageUrl || '',
        inStock: p.hasVariants ? p.variants.some((v) => v.stock > 0) : p.stock > 0,
        variants: p.variants.slice(0, 30).map((v) => ({
          id: v.id,
          label: v.label.slice(0, 60),
          price: v.price,
          inStock: v.stock > 0,
        })),
      })),
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'publicStorefronts', workspace.slug), stripUndefined(sf));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `publicStorefronts/${workspace.slug}`);
  }
}

export async function getPublicStorefront(slug: string): Promise<PublicStorefront | null> {
  try {
    const snap = await getDoc(doc(db, 'publicStorefronts', slug));
    return snap.exists() ? (snap.data() as PublicStorefront) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `publicStorefronts/${slug}`);
  }
}

export async function submitPublicStorefrontOrder(order: IncomingStorefrontOrder): Promise<void> {
  const path = `publicStorefronts/${order.slug}/incomingOrders/${order.id}`;
  try {
    await setDoc(doc(db, 'publicStorefronts', order.slug, 'incomingOrders', order.id), stripUndefined({
      ...order,
      status: 'pending',
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listIncomingStorefrontOrders(slug: string): Promise<IncomingStorefrontOrder[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'publicStorefronts', slug, 'incomingOrders'), orderBy('createdAt', 'desc'), limit(50))
    );
    return snap.docs.map((d) => ({ ...(d.data() as IncomingStorefrontOrder), id: d.id }));
  } catch {
    return [];
  }
}

export async function deleteIncomingStorefrontOrder(slug: string, orderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'publicStorefronts', slug, 'incomingOrders', orderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `publicStorefronts/${slug}/incomingOrders/${orderId}`);
  }
}
