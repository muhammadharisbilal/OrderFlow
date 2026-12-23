import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../lib/firebase';
import {
  addActivityLogDoc,
  addMovementDoc,
  createWorkspaceWithOwner,
  deleteCustomerDoc,
  deleteExpenseDoc,
  deleteIncomingStorefrontOrder,
  deleteMemberDoc,
  deleteOrderDoc,
  deleteProductDoc,
  getMemberRecord,
  getUserProfile,
  getWorkspace,
  listIncomingStorefrontOrders,
  loadWorkspaceBundle,
  markNotificationReadDoc,
  saveCustomerDoc,
  saveExpenseDoc,
  saveMemberDoc,
  saveNotificationDoc,
  saveOrderDoc,
  saveProductDoc,
  syncPublicStorefront,
  updateUserProfile,
  updateWorkspaceDoc,
  upsertUserProfile,
} from '../services/firestoreService';
import { createDemoDataset } from '../data/demoData';
import {
  calculateOrderFinancials,
  sanitizeId,
  slugify,
  VALID_STATUS_TRANSITIONS,
} from '../lib/utils';
import type {
  ActivityLog,
  AppRoute,
  Customer,
  Expense,
  IncomingStorefrontOrder,
  InventoryMovement,
  MemberRole,
  MovementType,
  NotificationItem,
  Order,
  OrderItem,
  OrderPaymentEntry,
  OrderSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  UserProfile,
  Workspace,
  WorkspaceMember,
} from '../types';
import type { ToastItem } from '../components/ui/Primitives';

interface CreateOrderInput {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerAltPhone?: string;
  customerCity: string;
  customerAddress: string;
  items: OrderItem[];
  discount: number;
  deliveryCharge: number;
  additionalCharges: number;
  packagingCost: number;
  amountPaid: number;
  source: OrderSource;
  paymentMethod: PaymentMethod;
  internalNotes?: string;
  customerNotes?: string;
  initialStatus?: OrderStatus;
}

interface OrderFlowContextValue {
  authReady: boolean;
  loadingWorkspace: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  isDemoMode: boolean;
  workspace: Workspace | null;
  memberRole: MemberRole;
  members: WorkspaceMember[];
  products: Product[];
  customers: Customer[];
  orders: Order[];
  movements: InventoryMovement[];
  expenses: Expense[];
  notifications: NotificationItem[];
  activityLogs: ActivityLog[];
  incomingStorefrontOrders: IncomingStorefrontOrder[];
  route: AppRoute;
  setRoute: (r: AppRoute) => void;
  selectedOrderId: string | null;
  setSelectedOrderId: (id: string | null) => void;
  globalSearch: string;
  setGlobalSearch: (s: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toasts: ToastItem[];
  pushToast: (type: ToastItem['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  // Auth
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  // Onboarding & Workspace
  completeOnboarding: (data: {
    name: string;
    ownerName: string;
    category: string;
    currency: string;
    timezone: string;
    phone: string;
    address: string;
    defaultDeliveryCharge: number;
    stockReservationPolicy: 'on_create' | 'on_confirm';
    firstProduct?: { name: string; sku: string; price: number; cost: number; stock: number; category: string };
  }) => Promise<void>;
  updateWorkspace: (updates: Partial<Workspace>) => Promise<void>;
  loadSampleDataIntoWorkspace: () => Promise<void>;
  syncStorefrontNow: () => Promise<void>;
  refreshWorkspaceData: () => Promise<void>;
  // Products & Inventory
  saveProduct: (product: Omit<Product, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Product | null>;
  deleteProduct: (productId: string) => Promise<void>;
  adjustStock: (input: {
    productId: string;
    variantId?: string;
    delta: number;
    type: MovementType;
    reason: string;
    orderId?: string;
    overrideNegative?: boolean;
  }) => Promise<boolean>;
  // Customers
  saveCustomer: (customer: Omit<Customer, 'id' | 'workspaceId' | 'totalOrders' | 'deliveredOrders' | 'cancelledOrders' | 'returnedOrders' | 'totalSpent' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Customer | null>;
  deleteCustomer: (customerId: string) => Promise<void>;
  // Orders
  createOrder: (input: CreateOrderInput) => Promise<Order | null>;
  updateOrder: (orderId: string, updates: Partial<Order>) => Promise<boolean>;
  changeOrderStatus: (orderId: string, nextStatus: OrderStatus, note?: string, force?: boolean) => Promise<boolean>;
  recordOrderPayment: (orderId: string, amount: number, method: PaymentMethod, note?: string) => Promise<boolean>;
  verifyReturnAndRestock: (orderId: string) => Promise<boolean>;
  bulkChangeOrderStatus: (orderIds: string[], nextStatus: OrderStatus) => Promise<number>;
  deleteOrder: (orderId: string) => Promise<void>;
  acceptIncomingOrder: (incoming: IncomingStorefrontOrder) => Promise<boolean>;
  dismissIncomingOrder: (incomingId: string) => Promise<void>;
  // Expenses
  saveExpense: (expense: Omit<Expense, 'id' | 'workspaceId' | 'createdBy' | 'createdAt'> & { id?: string }) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  // Team
  addTeamMember: (input: { displayName: string; email: string; role: MemberRole }) => Promise<void>;
  updateMemberRole: (memberId: string, role: MemberRole) => Promise<void>;
  removeMember: (memberId: string) => Promise<void>;
  // Notifications
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const OrderFlowContext = createContext<OrderFlowContextValue | null>(null);

export function useOrderFlow() {
  const ctx = useContext(OrderFlowContext);
  if (!ctx) throw new Error('useOrderFlow must be used inside OrderFlowProvider');
  return ctx;
}

export function OrderFlowProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [memberRole, setMemberRole] = useState<MemberRole>('owner');
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [incomingStorefrontOrders, setIncomingStorefrontOrders] = useState<IncomingStorefrontOrder[]>([]);

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return (localStorage.getItem('orderflow_theme') as 'light' | 'dark') || 'light';
    } catch {
      return 'light';
    }
  });

  const creatingOrderRef = useRef(false);

  const pushToast = useCallback((type: ToastItem['type'], title: string, description?: string) => {
    const id = sanitizeId('toast');
    setToasts((prev) => [...prev.slice(-4), { id, type, title, description }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Apply theme cleanly to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('orderflow_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        updateUserProfile(firebaseUser.uid, { theme: next }).catch(() => {});
      }
      return next;
    });
  }, [firebaseUser, isDemoMode]);

  const clearWorkspaceState = useCallback(() => {
    setWorkspace(null);
    setMembers([]);
    setProducts([]);
    setCustomers([]);
    setOrders([]);
    setMovements([]);
    setExpenses([]);
    setNotifications([]);
    setActivityLogs([]);
    setIncomingStorefrontOrders([]);
    setSelectedOrderId(null);
  }, []);

  const loadAuthenticatedUserWorkspace = useCallback(async (user: User) => {
    setLoadingWorkspace(true);
    try {
      let profile = await getUserProfile(user.uid);
      if (!profile) {
        if (!user.emailVerified) {
          setUserProfile({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'Seller',
            photoURL: user.photoURL || '',
            theme,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          clearWorkspaceState();
          return;
        }
        const now = new Date().toISOString();
        profile = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'Seller',
          photoURL: user.photoURL || '',
          theme,
          createdAt: now,
          updatedAt: now,
        };
        await upsertUserProfile(profile);
      }
      setUserProfile(profile);
      if (profile.theme && (profile.theme === 'light' || profile.theme === 'dark')) {
        setTheme(profile.theme);
      }

      if (profile.defaultWorkspaceId) {
        const member = await getMemberRecord(profile.defaultWorkspaceId, user.uid);
        if (member) {
          const ws = await getWorkspace(profile.defaultWorkspaceId);
          if (ws) {
            setWorkspace(ws);
            setMemberRole(member.role);
            const bundle = await loadWorkspaceBundle(ws.id, member.role);
            setMembers(bundle.members);
            setProducts(bundle.products);
            setCustomers(bundle.customers);
            setOrders(bundle.orders);
            setMovements(bundle.movements);
            setExpenses(bundle.expenses);
            setNotifications(bundle.notifications);
            setActivityLogs(bundle.activityLogs);
            const incoming = await listIncomingStorefrontOrders(ws.slug);
            setIncomingStorefrontOrders(incoming);
            return;
          }
        }
      }
      clearWorkspaceState();
    } catch (err) {
      pushToast('error', 'Could not load workspace', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, [clearWorkspaceState, pushToast, theme]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsDemoMode(false);
        await loadAuthenticatedUserWorkspace(user);
      } else {
        setUserProfile(null);
        setIsDemoMode((prev) => {
          if (!prev) clearWorkspaceState();
          return prev;
        });
      }
      setAuthReady(true);
    });
    return unsub;
  }, [clearWorkspaceState, loadAuthenticatedUserWorkspace]);

  const refreshWorkspaceData = useCallback(async () => {
    if (isDemoMode || !workspace) return;
    setLoadingWorkspace(true);
    try {
      const bundle = await loadWorkspaceBundle(workspace.id, memberRole);
      setMembers(bundle.members);
      setProducts(bundle.products);
      setCustomers(bundle.customers);
      setOrders(bundle.orders);
      setMovements(bundle.movements);
      setExpenses(bundle.expenses);
      setNotifications(bundle.notifications);
      setActivityLogs(bundle.activityLogs);
      const incoming = await listIncomingStorefrontOrders(workspace.slug);
      setIncomingStorefrontOrders(incoming);
    } finally {
      setLoadingWorkspace(false);
    }
  }, [isDemoMode, memberRole, workspace]);

  // Activity logger helper
  const logActivity = useCallback(
    async (action: string, targetType: string, targetId: string, summary: string) => {
      if (!workspace) return;
      const actorId = isDemoMode ? 'demo_owner' : firebaseUser?.uid || 'system';
      const actorName = isDemoMode ? workspace.ownerName : userProfile?.displayName || firebaseUser?.displayName || 'User';
      const entry: ActivityLog = {
        id: sanitizeId('act'),
        workspaceId: workspace.id,
        actorId,
        actorName,
        actorRole: memberRole,
        action,
        targetType,
        targetId,
        summary: summary.slice(0, 240),
        createdAt: new Date().toISOString(),
      };
      setActivityLogs((prev) => [entry, ...prev].slice(0, 120));
      if (!isDemoMode) {
        await addActivityLogDoc(workspace.id, entry);
      }
    },
    [firebaseUser, isDemoMode, memberRole, userProfile, workspace]
  );

  const addNotification = useCallback(
    async (type: NotificationItem['type'], title: string, body: string, linkPath?: string) => {
      if (!workspace) return;
      const notif: NotificationItem = {
        id: sanitizeId('not'),
        workspaceId: workspace.id,
        type,
        title: title.slice(0, 140),
        body: body.slice(0, 300),
        read: false,
        linkPath,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [notif, ...prev].slice(0, 60));
      if (!isDemoMode) {
        await saveNotificationDoc(workspace.id, notif);
      }
    },
    [isDemoMode, workspace]
  );

  // Auth Actions
  const loginWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    await sendEmailVerification(cred.user);
    pushToast('info', 'Verification email sent', 'Please verify your email to unlock workspace creation.');
  }, [pushToast]);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
    pushToast('success', 'Reset link sent', 'Check your inbox for password reset instructions.');
  }, [pushToast]);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    pushToast('success', 'Verification email resent', 'Check your inbox and reload once verified.');
  }, [pushToast]);

  const logout = useCallback(async () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      clearWorkspaceState();
      setRoute('dashboard');
      return;
    }
    await signOut(auth);
    clearWorkspaceState();
    setRoute('dashboard');
  }, [clearWorkspaceState, isDemoMode]);

  const enterDemoMode = useCallback(() => {
    const demo = createDemoDataset();
    setIsDemoMode(true);
    setWorkspace(demo.workspace);
    setMemberRole('owner');
    setMembers(demo.members);
    setProducts(demo.products);
    setCustomers(demo.customers);
    setOrders(demo.orders);
    setMovements(demo.movements);
    setExpenses(demo.expenses);
    setNotifications(demo.notifications);
    setActivityLogs(demo.activityLogs);
    setIncomingStorefrontOrders(demo.incomingStorefrontOrders);
    setRoute('dashboard');
    pushToast('info', 'Demo workspace active', 'Explore realistic sample data. Changes stay in this browser session.');
  }, [pushToast]);

  const exitDemoMode = useCallback(() => {
    setIsDemoMode(false);
    clearWorkspaceState();
    setRoute('dashboard');
  }, [clearWorkspaceState]);

  // Onboarding
  const completeOnboarding = useCallback(
    async (data: {
      name: string;
      ownerName: string;
      category: string;
      currency: string;
      timezone: string;
      phone: string;
      address: string;
      defaultDeliveryCharge: number;
      stockReservationPolicy: 'on_create' | 'on_confirm';
      firstProduct?: { name: string; sku: string; price: number; cost: number; stock: number; category: string };
    }) => {
      if (!firebaseUser) return;
      const { workspace: ws, member } = await createWorkspaceWithOwner(
        {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: data.ownerName || userProfile?.displayName || 'Owner',
        },
        {
          name: data.name,
          category: data.category,
          currency: data.currency,
          timezone: data.timezone,
          phone: data.phone,
          address: data.address,
          defaultDeliveryCharge: data.defaultDeliveryCharge,
          stockReservationPolicy: data.stockReservationPolicy,
          onboardingCompleted: true,
        }
      );

      setWorkspace(ws);
      setMemberRole('owner');
      setMembers([member]);
      setUserProfile((prev) => (prev ? { ...prev, defaultWorkspaceId: ws.id, displayName: data.ownerName } : prev));

      let createdProducts: Product[] = [];
      if (data.firstProduct?.name.trim()) {
        const now = new Date().toISOString();
        const prod: Product = {
          id: sanitizeId('prod'),
          workspaceId: ws.id,
          name: data.firstProduct.name.trim(),
          description: '',
          sku: data.firstProduct.sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
          category: data.firstProduct.category.trim() || 'General',
          price: Math.max(0, Number(data.firstProduct.price) || 0),
          cost: Math.max(0, Number(data.firstProduct.cost) || 0),
          stock: Math.max(0, Number(data.firstProduct.stock) || 0),
          lowStockThreshold: 5,
          status: 'active',
          hasVariants: false,
          variants: [],
          createdAt: now,
          updatedAt: now,
        };
        await saveProductDoc(ws.id, prod);
        createdProducts = [prod];
        setProducts(createdProducts);
      }

      if (ws.storefrontEnabled) {
        await syncPublicStorefront(ws, createdProducts).catch(() => {});
      }

      pushToast('success', 'Workspace ready', `${ws.name} is set up and connected to Firestore.`);
      setRoute('dashboard');
    },
    [firebaseUser, pushToast, userProfile]
  );

  const updateWorkspace = useCallback(
    async (updates: Partial<Workspace>) => {
      if (!workspace) return;
      const next: Workspace = { ...workspace, ...updates, updatedAt: new Date().toISOString() };
      setWorkspace(next);
      if (!isDemoMode) {
        await updateWorkspaceDoc(workspace.id, updates);
        if (next.storefrontEnabled || updates.storefrontEnabled === false) {
          await syncPublicStorefront(next, products).catch(() => {});
        }
      }
      pushToast('success', 'Settings saved');
    },
    [isDemoMode, products, pushToast, workspace]
  );

  const syncStorefrontNow = useCallback(async () => {
    if (!workspace) return;
    if (isDemoMode) {
      pushToast('info', 'Storefront preview ready', 'In a live workspace this publishes to your public URL.');
      return;
    }
    await syncPublicStorefront(workspace, products);
    pushToast('success', 'Storefront published', `Catalog synced for /store/${workspace.slug}`);
  }, [isDemoMode, products, pushToast, workspace]);

  const loadSampleDataIntoWorkspace = useCallback(async () => {
    if (!workspace || isDemoMode) return;
    const demo = createDemoDataset();
    const now = new Date().toISOString();
    const wsId = workspace.id;
    const nextProducts = demo.products.map((p) => ({
      ...p,
      id: sanitizeId('prod'),
      workspaceId: wsId,
      createdAt: now,
      updatedAt: now,
    }));
    const nextCustomers = demo.customers.slice(0, 3).map((c) => ({
      ...c,
      id: sanitizeId('cust'),
      workspaceId: wsId,
      totalOrders: 1,
      deliveredOrders: 1,
      cancelledOrders: 0,
      returnedOrders: 0,
      createdAt: now,
      updatedAt: now,
    }));
    for (const p of nextProducts) {
      await saveProductDoc(wsId, p);
    }
    for (const c of nextCustomers) {
      await saveCustomerDoc(wsId, c);
    }
    setProducts((prev) => [...nextProducts, ...prev]);
    setCustomers((prev) => [...nextCustomers, ...prev]);
    await syncPublicStorefront(workspace, [...nextProducts, ...products]).catch(() => {});
    pushToast('success', 'Sample catalog added', `${nextProducts.length} products and ${nextCustomers.length} customers added.`);
  }, [isDemoMode, products, pushToast, workspace]);

  // Products CRUD
  const saveProduct = useCallback(
    async (input: Omit<Product, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<Product | null> => {
      if (!workspace) return null;
      const now = new Date().toISOString();
      const existing = input.id ? products.find((p) => p.id === input.id) : undefined;
      const totalStock = input.hasVariants
        ? input.variants.reduce((acc, v) => acc + Number(v.stock || 0), 0)
        : Number(input.stock || 0);

      const prod: Product = {
        ...input,
        id: existing ? existing.id : sanitizeId('prod'),
        workspaceId: workspace.id,
        name: input.name.trim().slice(0, 140),
        description: (input.description || '').slice(0, 1000),
        sku: input.sku.trim().slice(0, 64),
        category: input.category.trim().slice(0, 80) || 'General',
        price: Math.max(0, Number(input.price) || 0),
        cost: Math.max(0, Number(input.cost) || 0),
        stock: totalStock,
        lowStockThreshold: Math.max(0, Number(input.lowStockThreshold) || 0),
        imageUrl: (input.imageUrl || '').slice(0, 500),
        variants: input.hasVariants ? input.variants.slice(0, 30) : [],
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };

      const updatedList = existing
        ? products.map((p) => (p.id === prod.id ? prod : p))
        : [prod, ...products];

      setProducts(updatedList);
      if (!isDemoMode) {
        await saveProductDoc(workspace.id, prod);
        if (workspace.storefrontEnabled) {
          await syncPublicStorefront(workspace, updatedList).catch(() => {});
        }
      }
      await logActivity(
        existing ? 'product.updated' : 'product.created',
        'product',
        prod.id,
        `${existing ? 'Updated' : 'Created'} product ${prod.name}`
      );
      pushToast('success', existing ? 'Product updated' : 'Product added', prod.name);
      return prod;
    },
    [isDemoMode, logActivity, products, pushToast, workspace]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!workspace) return;
      const target = products.find((p) => p.id === productId);
      const updatedList = products.filter((p) => p.id !== productId);
      setProducts(updatedList);
      if (!isDemoMode) {
        await deleteProductDoc(workspace.id, productId);
        if (workspace.storefrontEnabled) {
          await syncPublicStorefront(workspace, updatedList).catch(() => {});
        }
      }
      if (target) await logActivity('product.deleted', 'product', productId, `Deleted product ${target.name}`);
      pushToast('success', 'Product deleted');
    },
    [isDemoMode, logActivity, products, pushToast, workspace]
  );

  const adjustStock = useCallback(
    async (input: {
      productId: string;
      variantId?: string;
      delta: number;
      type: MovementType;
      reason: string;
      orderId?: string;
      overrideNegative?: boolean;
    }): Promise<boolean> => {
      if (!workspace) return false;
      const prod = products.find((p) => p.id === input.productId);
      if (!prod) return false;
      const allowNeg = input.overrideNegative || workspace.allowNegativeStock;
      const now = new Date().toISOString();

      let previousStock = prod.stock;
      let newStock = prod.stock + input.delta;
      let variantLabel: string | undefined;
      let updatedVariants = [...prod.variants];

      if (prod.hasVariants && input.variantId) {
        const idx = prod.variants.findIndex((v) => v.id === input.variantId);
        if (idx === -1) return false;
        const v = prod.variants[idx];
        previousStock = v.stock;
        newStock = v.stock + input.delta;
        if (newStock < 0 && !allowNeg) {
          pushToast('error', 'Insufficient stock', `Only ${v.stock} units available for ${prod.name} (${v.label}).`);
          return false;
        }
        variantLabel = v.label;
        updatedVariants[idx] = { ...v, stock: newStock };
      } else {
        if (newStock < 0 && !allowNeg) {
          pushToast('error', 'Insufficient stock', `Only ${prod.stock} units available for ${prod.name}.`);
          return false;
        }
      }

      const nextProdTotal = prod.hasVariants
        ? updatedVariants.reduce((s, v) => s + v.stock, 0)
        : newStock;

      const updatedProd: Product = {
        ...prod,
        stock: nextProdTotal,
        variants: updatedVariants,
        updatedAt: now,
      };

      const nextProducts = products.map((p) => (p.id === prod.id ? updatedProd : p));
      setProducts(nextProducts);

      const movement: InventoryMovement = {
        id: sanitizeId('mov'),
        workspaceId: workspace.id,
        productId: prod.id,
        productName: prod.name,
        variantId: input.variantId,
        variantLabel,
        type: input.type,
        quantityDelta: input.delta,
        previousStock,
        newStock,
        reason: input.reason.slice(0, 240),
        orderId: input.orderId,
        createdBy: isDemoMode ? 'demo_owner' : firebaseUser?.uid || 'system',
        createdByName: isDemoMode ? workspace.ownerName : userProfile?.displayName || 'User',
        createdAt: now,
      };
      setMovements((prev) => [movement, ...prev]);

      if (!isDemoMode) {
        await saveProductDoc(workspace.id, updatedProd);
        await addMovementDoc(workspace.id, movement);
      }

      if (nextProdTotal <= prod.lowStockThreshold && prod.stock > prod.lowStockThreshold) {
        await addNotification(
          'low_stock',
          `Low stock: ${prod.name}`,
          `Only ${nextProdTotal} units left (threshold ${prod.lowStockThreshold}).`,
          'inventory'
        );
      }

      return true;
    },
    [addNotification, firebaseUser, isDemoMode, products, pushToast, userProfile, workspace]
  );

  // Customers CRUD
  const saveCustomer = useCallback(
    async (
      input: Omit<Customer, 'id' | 'workspaceId' | 'totalOrders' | 'deliveredOrders' | 'cancelledOrders' | 'returnedOrders' | 'totalSpent' | 'createdAt' | 'updatedAt'> & { id?: string }
    ): Promise<Customer | null> => {
      if (!workspace) return null;
      const now = new Date().toISOString();
      const existing = input.id ? customers.find((c) => c.id === input.id) : undefined;
      const cust: Customer = {
        id: existing ? existing.id : sanitizeId('cust'),
        workspaceId: workspace.id,
        name: input.name.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 32),
        altPhone: (input.altPhone || '').trim().slice(0, 32),
        email: (input.email || '').trim().slice(0, 200),
        address: (input.address || '').trim().slice(0, 400),
        city: input.city.trim().slice(0, 80) || 'Karachi',
        notes: (input.notes || '').trim().slice(0, 600),
        totalOrders: existing ? existing.totalOrders : 0,
        deliveredOrders: existing ? existing.deliveredOrders : 0,
        cancelledOrders: existing ? existing.cancelledOrders : 0,
        returnedOrders: existing ? existing.returnedOrders : 0,
        totalSpent: existing ? existing.totalSpent : 0,
        lastOrderAt: existing?.lastOrderAt,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      setCustomers((prev) => (existing ? prev.map((c) => (c.id === cust.id ? cust : c)) : [cust, ...prev]));
      if (!isDemoMode) await saveCustomerDoc(workspace.id, cust);
      pushToast('success', existing ? 'Customer updated' : 'Customer added', cust.name);
      return cust;
    },
    [customers, isDemoMode, pushToast, workspace]
  );

  const deleteCustomer = useCallback(
    async (customerId: string) => {
      if (!workspace) return;
      setCustomers((prev) => prev.filter((c) => c.id !== customerId));
      if (!isDemoMode) await deleteCustomerDoc(workspace.id, customerId);
      pushToast('success', 'Customer removed');
    },
    [isDemoMode, pushToast, workspace]
  );

  // Recalculate customer rollup stats safely
  const syncCustomerStats = useCallback(
    async (customerId: string, updatedOrdersList: Order[]) => {
      if (!workspace) return;
      const cust = customers.find((c) => c.id === customerId);
      if (!cust) return;
      const custOrders = updatedOrdersList.filter((o) => o.customerId === customerId);
      const delivered = custOrders.filter((o) => o.orderStatus === 'Delivered');
      const updatedCust: Customer = {
        ...cust,
        totalOrders: custOrders.length,
        deliveredOrders: delivered.length,
        cancelledOrders: custOrders.filter((o) => o.orderStatus === 'Cancelled').length,
        returnedOrders: custOrders.filter((o) => o.orderStatus === 'Returned').length,
        totalSpent: delivered.reduce((s, o) => s + Number(o.total || 0), 0),
        lastOrderAt: custOrders[0]?.createdAt || cust.lastOrderAt,
        updatedAt: new Date().toISOString(),
      };
      setCustomers((prev) => prev.map((c) => (c.id === customerId ? updatedCust : c)));
      if (!isDemoMode) await saveCustomerDoc(workspace.id, updatedCust);
    },
    [customers, isDemoMode, workspace]
  );

  // Create Order with stock validation & duplicate submit guard
  const createOrder = useCallback(
    async (input: CreateOrderInput): Promise<Order | null> => {
      if (!workspace || creatingOrderRef.current) return null;
      if (!input.items.length) {
        pushToast('error', 'Add at least one product');
        return null;
      }
      creatingOrderRef.current = true;
      try {
        const now = new Date().toISOString();
        const orderStatus: OrderStatus = input.initialStatus || workspace.defaultOrderStatus || 'Pending Confirmation';
        const shouldReserveStock =
          workspace.stockReservationPolicy === 'on_create' || orderStatus === 'Confirmed' || orderStatus === 'Processing';

        // Check stock before mutating anything
        if (shouldReserveStock && !workspace.allowNegativeStock) {
          for (const item of input.items) {
            const prod = products.find((p) => p.id === item.productId);
            if (!prod) continue;
            if (prod.hasVariants && item.variantId) {
              const v = prod.variants.find((vt) => vt.id === item.variantId);
              if (v && v.stock < item.quantity) {
                pushToast('error', 'Insufficient stock', `${prod.name} (${v.label}) has only ${v.stock} left.`);
                return null;
              }
            } else if (prod.stock < item.quantity) {
              pushToast('error', 'Insufficient stock', `${prod.name} has only ${prod.stock} left.`);
              return null;
            }
          }
        }

        // Find or create customer
        let customerId = input.customerId;
        if (!customerId) {
          const existingByPhone = customers.find(
            (c) => c.phone.replace(/\D/g, '') === input.customerPhone.replace(/\D/g, '')
          );
          if (existingByPhone) {
            customerId = existingByPhone.id;
          } else {
            const newCust: Customer = {
              id: sanitizeId('cust'),
              workspaceId: workspace.id,
              name: input.customerName.trim().slice(0, 120),
              phone: input.customerPhone.trim().slice(0, 32),
              altPhone: (input.customerAltPhone || '').trim().slice(0, 32),
              address: input.customerAddress.trim().slice(0, 400),
              city: input.customerCity.trim().slice(0, 80) || 'Karachi',
              totalOrders: 1,
              deliveredOrders: 0,
              cancelledOrders: 0,
              returnedOrders: 0,
              totalSpent: 0,
              lastOrderAt: now,
              createdAt: now,
              updatedAt: now,
            };
            setCustomers((prev) => [newCust, ...prev]);
            if (!isDemoMode) await saveCustomerDoc(workspace.id, newCust);
            customerId = newCust.id;
          }
        }

        const fin = calculateOrderFinancials({
          items: input.items,
          discount: input.discount,
          deliveryCharge: input.deliveryCharge,
          additionalCharges: input.additionalCharges,
          packagingCost: input.packagingCost,
          amountPaid: input.amountPaid,
        });

        let paymentStatus: PaymentStatus = 'Unpaid';
        if (fin.amountPaid >= fin.total && fin.total > 0) paymentStatus = 'Paid';
        else if (fin.amountPaid > 0) paymentStatus = 'Partially Paid';

        const seq = workspace.nextOrderSeq || 1001;
        const orderNumber = `${workspace.orderPrefix || 'OF'}-${seq}`;
        const actorId = isDemoMode ? 'demo_owner' : firebaseUser?.uid || 'system';
        const actorName = isDemoMode ? workspace.ownerName : userProfile?.displayName || 'User';

        const payments: OrderPaymentEntry[] = fin.amountPaid > 0
          ? [{
              id: sanitizeId('pay'),
              amount: fin.amountPaid,
              method: input.paymentMethod,
              note: 'Initial payment recorded with order',
              recordedBy: actorName,
              timestamp: now,
            }]
          : [];

        const order: Order = {
          id: sanitizeId('ord'),
          workspaceId: workspace.id,
          orderNumber,
          customerId,
          customerName: input.customerName.trim().slice(0, 120),
          customerPhone: input.customerPhone.trim().slice(0, 32),
          customerAltPhone: (input.customerAltPhone || '').trim().slice(0, 32),
          customerCity: input.customerCity.trim().slice(0, 80),
          customerAddress: input.customerAddress.trim().slice(0, 400),
          items: input.items,
          subtotal: fin.subtotal,
          discount: fin.discount,
          deliveryCharge: fin.deliveryCharge,
          additionalCharges: fin.additionalCharges,
          packagingCost: fin.packagingCost,
          total: fin.total,
          productCostTotal: fin.productCostTotal,
          amountPaid: fin.amountPaid,
          balanceDue: fin.balanceDue,
          orderStatus,
          paymentStatus,
          source: input.source,
          paymentMethod: input.paymentMethod,
          stockReserved: shouldReserveStock,
          returnedVerified: false,
          internalNotes: (input.internalNotes || '').slice(0, 800),
          customerNotes: (input.customerNotes || '').slice(0, 800),
          timeline: [
            {
              id: sanitizeId('tl'),
              status: orderStatus,
              note: `Order created via ${input.source}`,
              actorName,
              timestamp: now,
            },
          ],
          payments,
          createdBy: actorId,
          updatedBy: actorId,
          createdAt: now,
          updatedAt: now,
        };

        const nextOrders = [order, ...orders];
        setOrders(nextOrders);
        setWorkspace((prev) => (prev ? { ...prev, nextOrderSeq: seq + 1, updatedAt: now } : prev));

        if (!isDemoMode) {
          await saveOrderDoc(workspace.id, order);
          await updateWorkspaceDoc(workspace.id, { nextOrderSeq: seq + 1 });
        }

        // Apply stock reservations
        if (shouldReserveStock) {
          for (const item of input.items) {
            await adjustStock({
              productId: item.productId,
              variantId: item.variantId,
              delta: -Math.abs(item.quantity),
              type: 'reservation',
              reason: `Reserved for order ${orderNumber}`,
              orderId: order.id,
              overrideNegative: workspace.allowNegativeStock,
            });
          }
        }

        await syncCustomerStats(customerId, nextOrders);
        await addNotification(
          'new_order',
          `Order ${orderNumber} created`,
          `${order.customerName} · Rs. ${Math.round(order.total).toLocaleString()} (${order.source})`,
          'orders'
        );
        await logActivity('order.created', 'order', order.id, `Created order ${orderNumber} for ${order.customerName}`);
        pushToast('success', `Order ${orderNumber} created`, `Total Rs. ${Math.round(order.total).toLocaleString()}`);
        return order;
      } finally {
        creatingOrderRef.current = false;
      }
    },
    [addNotification, adjustStock, customers, firebaseUser, isDemoMode, logActivity, orders, products, pushToast, syncCustomerStats, userProfile, workspace]
  );

  const updateOrder = useCallback(
    async (orderId: string, updates: Partial<Order>): Promise<boolean> => {
      if (!workspace) return false;
      const existing = orders.find((o) => o.id === orderId);
      if (!existing) return false;
      const actorId = isDemoMode ? 'demo_owner' : firebaseUser?.uid || 'system';
      const now = new Date().toISOString();
      const next: Order = { ...existing, ...updates, updatedBy: actorId, updatedAt: now };
      setOrders((prev) => prev.map((o) => (o.id === orderId ? next : o)));
      if (!isDemoMode) await saveOrderDoc(workspace.id, next);
      return true;
    },
    [firebaseUser, isDemoMode, orders, workspace]
  );

  const changeOrderStatus = useCallback(
    async (orderId: string, nextStatus: OrderStatus, note?: string, force = false): Promise<boolean> => {
      if (!workspace) return false;
      const order = orders.find((o) => o.id === orderId);
      if (!order) return false;
      if (order.orderStatus === nextStatus) return true;

      if (!force && !VALID_STATUS_TRANSITIONS[order.orderStatus].includes(nextStatus)) {
        pushToast('error', 'Invalid transition', `Cannot move from ${order.orderStatus} to ${nextStatus}.`);
        return false;
      }

      const now = new Date().toISOString();
      const actorId = isDemoMode ? 'demo_owner' : firebaseUser?.uid || 'system';
      const actorName = isDemoMode ? workspace.ownerName : userProfile?.displayName || 'User';

      const updates: Partial<Order> = {
        orderStatus: nextStatus,
        timeline: [
          ...order.timeline,
          {
            id: sanitizeId('tl'),
            status: nextStatus,
            note: note || `Status updated to ${nextStatus}`,
            actorName,
            timestamp: now,
          },
        ],
        updatedBy: actorId,
        updatedAt: now,
      };

      if (nextStatus === 'Shipped' && !order.shippedAt) updates.shippedAt = now;
      if (nextStatus === 'Delivered') updates.deliveredAt = now;

      // Reserve stock on confirmation if policy is on_confirm
      if (
        (nextStatus === 'Confirmed' || nextStatus === 'Processing') &&
        !order.stockReserved
      ) {
        for (const item of order.items) {
          await adjustStock({
            productId: item.productId,
            variantId: item.variantId,
            delta: -Math.abs(item.quantity),
            type: 'reservation',
            reason: `Reserved for order ${order.orderNumber}`,
            orderId: order.id,
            overrideNegative: workspace.allowNegativeStock,
          });
        }
        updates.stockReserved = true;
      }

      // Release reserved stock on cancellation
      if (nextStatus === 'Cancelled' && order.stockReserved) {
        for (const item of order.items) {
          await adjustStock({
            productId: item.productId,
            variantId: item.variantId,
            delta: Math.abs(item.quantity),
            type: 'cancellation',
            reason: `Released from cancelled order ${order.orderNumber}`,
            orderId: order.id,
          });
        }
        updates.stockReserved = false;
        updates.balanceDue = 0;
      }

      // IMPORTANT: Returned orders do NOT auto-restore sellable inventory!
      if (nextStatus === 'Returned') {
        updates.returnedVerified = false;
        updates.balanceDue = 0;
        await addNotification(
          'return',
          `Return marked for ${order.orderNumber}`,
          'Verify physical goods inside Order Details before restoring sellable stock.',
          'orders'
        );
      }

      const nextOrders = orders.map((o) => (o.id === orderId ? { ...o, ...updates } : o));
      setOrders(nextOrders);
      if (!isDemoMode) await saveOrderDoc(workspace.id, { ...order, ...updates });

      await syncCustomerStats(order.customerId, nextOrders);
      await logActivity(
        'order.status_changed',
        'order',
        order.id,
        `Changed ${order.orderNumber} from ${order.orderStatus} to ${nextStatus}`
      );
      pushToast('success', `${order.orderNumber} updated`, `Status is now ${nextStatus}`);
      return true;
    },
    [addNotification, adjustStock, firebaseUser, isDemoMode, logActivity, orders, pushToast, syncCustomerStats, userProfile, workspace]
  );

  const verifyReturnAndRestock = useCallback(
    async (orderId: string): Promise<boolean> => {
      if (!workspace) return false;
      const order = orders.find((o) => o.id === orderId);
      if (!order || order.orderStatus !== 'Returned' || order.returnedVerified) return false;
      const now = new Date().toISOString();
      const actorName = isDemoMode ? workspace.ownerName : userProfile?.displayName || 'User';

      for (const item of order.items) {
        await adjustStock({
          productId: item.productId,
          variantId: item.variantId,
          delta: Math.abs(item.quantity),
          type: 'return_verified',
          reason: `Physical return verified for ${order.orderNumber}`,
          orderId: order.id,
        });
      }

      const updated: Order = {
        ...order,
        returnedVerified: true,
        timeline: [
          ...order.timeline,
          {
            id: sanitizeId('tl'),
            status: 'Return Verified',
            note: 'Returned items inspected physically and restored to sellable stock',
            actorName,
            timestamp: now,
          },
        ],
        updatedAt: now,
      };
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (!isDemoMode) await saveOrderDoc(workspace.id, updated);
      await logActivity('inventory.return_verified', 'order', order.id, `Verified return & restocked ${order.orderNumber}`);
      pushToast('success', 'Return verified & restocked', `Sellable stock updated for ${order.orderNumber}`);
      return true;
    },
    [adjustStock, isDemoMode, logActivity, orders, pushToast, userProfile, workspace]
  );

  const recordOrderPayment = useCallback(
    async (orderId: string, amount: number, method: PaymentMethod, note?: string): Promise<boolean> => {
      if (!workspace) return false;
      const order = orders.find((o) => o.id === orderId);
      if (!order || amount <= 0) return false;
      const now = new Date().toISOString();
      const actorName = isDemoMode ? workspace.ownerName : userProfile?.displayName || 'User';
      const entry: OrderPaymentEntry = {
        id: sanitizeId('pay'),
        amount,
        method,
        note,
        recordedBy: actorName,
        timestamp: now,
      };
      const newPaid = Math.min(order.total, order.amountPaid + amount);
      const newBalance = Math.max(0, order.total - newPaid);
      const paymentStatus: PaymentStatus =
        newBalance === 0 ? 'Paid' : newPaid > 0 ? 'Partially Paid' : 'Unpaid';

      const updated: Order = {
        ...order,
        amountPaid: newPaid,
        balanceDue: newBalance,
        paymentStatus,
        payments: [...order.payments, entry],
        timeline: [
          ...order.timeline,
          {
            id: sanitizeId('tl'),
            status: `Payment (${method})`,
            note: `Collected Rs. ${Math.round(amount).toLocaleString()}${note ? ` — ${note}` : ''}`,
            actorName,
            timestamp: now,
          },
        ],
        updatedAt: now,
      };
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (!isDemoMode) await saveOrderDoc(workspace.id, updated);
      await logActivity('order.payment_recorded', 'order', order.id, `Recorded Rs. ${Math.round(amount).toLocaleString()} payment on ${order.orderNumber}`);
      pushToast('success', 'Payment recorded', `Remaining balance: Rs. ${Math.round(newBalance).toLocaleString()}`);
      return true;
    },
    [isDemoMode, logActivity, orders, pushToast, userProfile, workspace]
  );

  const bulkChangeOrderStatus = useCallback(
    async (orderIds: string[], nextStatus: OrderStatus): Promise<number> => {
      let count = 0;
      for (const id of orderIds) {
        const ok = await changeOrderStatus(id, nextStatus, `Bulk status update to ${nextStatus}`, true);
        if (ok) count += 1;
      }
      return count;
    },
    [changeOrderStatus]
  );

  const deleteOrder = useCallback(
    async (orderId: string) => {
      if (!workspace) return;
      const order = orders.find((o) => o.id === orderId);
      const nextOrders = orders.filter((o) => o.id !== orderId);
      setOrders(nextOrders);
      if (selectedOrderId === orderId) setSelectedOrderId(null);
      if (!isDemoMode) await deleteOrderDoc(workspace.id, orderId);
      if (order) {
        await syncCustomerStats(order.customerId, nextOrders);
        await logActivity('order.deleted', 'order', orderId, `Deleted order ${order.orderNumber}`);
      }
      pushToast('success', 'Order deleted');
    },
    [isDemoMode, logActivity, orders, pushToast, selectedOrderId, syncCustomerStats, workspace]
  );

  const acceptIncomingOrder = useCallback(
    async (incoming: IncomingStorefrontOrder): Promise<boolean> => {
      if (!workspace) return false;
      const orderItems: OrderItem[] = incoming.items.map((it) => {
        const prod = products.find((p) => p.id === it.productId);
        const variant = prod?.variants.find((v) => v.id === it.variantId);
        const unitCost = variant ? variant.cost : prod?.cost || 0;
        return {
          productId: it.productId,
          productName: it.productName,
          variantId: it.variantId,
          variantLabel: it.variantLabel,
          sku: variant?.sku || prod?.sku || 'SF',
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          unitCost,
          discount: 0,
          lineTotal: it.lineTotal,
        };
      });
      const created = await createOrder({
        customerName: incoming.customerName,
        customerPhone: incoming.customerPhone,
        customerCity: incoming.customerCity,
        customerAddress: incoming.customerAddress,
        customerNotes: incoming.customerNotes,
        items: orderItems,
        discount: 0,
        deliveryCharge: incoming.deliveryCharge,
        additionalCharges: 0,
        packagingCost: 0,
        amountPaid: 0,
        source: 'Storefront',
        paymentMethod: 'COD',
        initialStatus: 'Pending Confirmation',
      });
      if (!created) return false;
      setIncomingStorefrontOrders((prev) => prev.filter((o) => o.id !== incoming.id));
      if (!isDemoMode) await deleteIncomingStorefrontOrder(workspace.slug, incoming.id);
      return true;
    },
    [createOrder, isDemoMode, products, workspace]
  );

  const dismissIncomingOrder = useCallback(
    async (incomingId: string) => {
      if (!workspace) return;
      setIncomingStorefrontOrders((prev) => prev.filter((o) => o.id !== incomingId));
      if (!isDemoMode) await deleteIncomingStorefrontOrder(workspace.slug, incomingId);
      pushToast('info', 'Submission dismissed');
    },
    [isDemoMode, pushToast, workspace]
  );

  // Expenses
  const saveExpense = useCallback(
    async (input: Omit<Expense, 'id' | 'workspaceId' | 'createdBy' | 'createdAt'> & { id?: string }) => {
      if (!workspace) return;
      const existing = input.id ? expenses.find((e) => e.id === input.id) : undefined;
      const now = new Date().toISOString();
      const exp: Expense = {
        id: existing ? existing.id : sanitizeId('exp'),
        workspaceId: workspace.id,
        title: input.title.trim().slice(0, 140),
        category: input.category,
        amount: Math.max(0, Number(input.amount) || 0),
        orderId: input.orderId,
        notes: (input.notes || '').slice(0, 400),
        date: input.date,
        createdBy: existing ? existing.createdBy : isDemoMode ? 'demo_owner' : firebaseUser?.uid || 'system',
        createdAt: existing ? existing.createdAt : now,
      };
      setExpenses((prev) => (existing ? prev.map((e) => (e.id === exp.id ? exp : e)) : [exp, ...prev]));
      if (!isDemoMode) await saveExpenseDoc(workspace.id, exp);
      pushToast('success', existing ? 'Expense updated' : 'Expense recorded');
    },
    [expenses, firebaseUser, isDemoMode, pushToast, workspace]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      if (!workspace) return;
      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
      if (!isDemoMode) await deleteExpenseDoc(workspace.id, expenseId);
      pushToast('success', 'Expense deleted');
    },
    [isDemoMode, pushToast, workspace]
  );

  // Team
  const addTeamMember = useCallback(
    async (input: { displayName: string; email: string; role: MemberRole }) => {
      if (!workspace) return;
      if (memberRole !== 'owner') {
        pushToast('error', 'Owner permission required');
        return;
      }
      const safeRole: MemberRole = input.role === 'owner' ? 'manager' : input.role;
      const now = new Date().toISOString();
      const m: WorkspaceMember = {
        id: sanitizeId('mem'),
        userId: sanitizeId('pending'),
        email: input.email.trim().toLowerCase(),
        displayName: input.displayName.trim(),
        role: safeRole,
        status: 'invited',
        joinedAt: now,
        updatedAt: now,
      };
      setMembers((prev) => [...prev, m]);
      if (!isDemoMode) await saveMemberDoc(workspace.id, m);
      await logActivity('team.invited', 'member', m.id, `Invited ${m.displayName} as ${safeRole}`);
      pushToast('success', 'Team invite created', `${m.email} added as ${safeRole}`);
    },
    [isDemoMode, logActivity, memberRole, pushToast, workspace]
  );

  const updateMemberRole = useCallback(
    async (memberId: string, role: MemberRole) => {
      if (!workspace || memberRole !== 'owner') return;
      const target = members.find((m) => m.id === memberId);
      if (!target || target.role === 'owner') return;
      const updated = { ...target, role, updatedAt: new Date().toISOString() };
      setMembers((prev) => prev.map((m) => (m.id === memberId ? updated : m)));
      if (!isDemoMode) await saveMemberDoc(workspace.id, updated);
      await logActivity('team.role_changed', 'member', memberId, `Changed ${target.displayName} role to ${role}`);
      pushToast('success', 'Role updated');
    },
    [isDemoMode, logActivity, memberRole, members, pushToast, workspace]
  );

  const removeMember = useCallback(
    async (memberId: string) => {
      if (!workspace || memberRole !== 'owner') return;
      const target = members.find((m) => m.id === memberId);
      if (!target || target.role === 'owner') return;
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      if (!isDemoMode) await deleteMemberDoc(workspace.id, memberId);
      await logActivity('team.removed', 'member', memberId, `Removed ${target.displayName} from workspace`);
      pushToast('success', 'Member removed');
    },
    [isDemoMode, logActivity, memberRole, members, pushToast, workspace]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (!workspace) return;
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      if (!isDemoMode) await markNotificationReadDoc(workspace.id, id);
    },
    [isDemoMode, workspace]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!workspace) return;
    const unread = notifications.filter((n) => !n.read);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (!isDemoMode) {
      await Promise.all(unread.map((n) => markNotificationReadDoc(workspace.id, n.id)));
    }
  }, [isDemoMode, notifications, workspace]);

  const value = useMemo<OrderFlowContextValue>(
    () => ({
      authReady,
      loadingWorkspace,
      firebaseUser,
      userProfile,
      isDemoMode,
      workspace,
      memberRole,
      members,
      products,
      customers,
      orders,
      movements,
      expenses,
      notifications,
      activityLogs,
      incomingStorefrontOrders,
      route,
      setRoute,
      selectedOrderId,
      setSelectedOrderId,
      globalSearch,
      setGlobalSearch,
      theme,
      toggleTheme,
      toasts,
      pushToast,
      dismissToast,
      loginWithGoogle,
      loginWithEmail,
      registerWithEmail,
      resetPassword,
      resendVerificationEmail,
      logout,
      enterDemoMode,
      exitDemoMode,
      completeOnboarding,
      updateWorkspace,
      loadSampleDataIntoWorkspace,
      syncStorefrontNow,
      refreshWorkspaceData,
      saveProduct,
      deleteProduct,
      adjustStock,
      saveCustomer,
      deleteCustomer,
      createOrder,
      updateOrder,
      changeOrderStatus,
      recordOrderPayment,
      verifyReturnAndRestock,
      bulkChangeOrderStatus,
      deleteOrder,
      acceptIncomingOrder,
      dismissIncomingOrder,
      saveExpense,
      deleteExpense,
      addTeamMember,
      updateMemberRole,
      removeMember,
      markNotificationRead,
      markAllNotificationsRead,
    }),
    [
      acceptIncomingOrder,
      activityLogs,
      addTeamMember,
      adjustStock,
      authReady,
      bulkChangeOrderStatus,
      changeOrderStatus,
      completeOnboarding,
      createOrder,
      customers,
      deleteCustomer,
      deleteExpense,
      deleteOrder,
      deleteProduct,
      dismissIncomingOrder,
      dismissToast,
      enterDemoMode,
      exitDemoMode,
      expenses,
      firebaseUser,
      globalSearch,
      incomingStorefrontOrders,
      isDemoMode,
      loadSampleDataIntoWorkspace,
      loadingWorkspace,
      loginWithEmail,
      loginWithGoogle,
      logout,
      markAllNotificationsRead,
      markNotificationRead,
      memberRole,
      members,
      movements,
      notifications,
      orders,
      products,
      pushToast,
      recordOrderPayment,
      refreshWorkspaceData,
      registerWithEmail,
      removeMember,
      resendVerificationEmail,
      resetPassword,
      route,
      saveCustomer,
      saveExpense,
      saveProduct,
      selectedOrderId,
      syncStorefrontNow,
      theme,
      toasts,
      toggleTheme,
      updateMemberRole,
      updateOrder,
      updateWorkspace,
      userProfile,
      verifyReturnAndRestock,
      workspace,
    ]
  );

  return <OrderFlowContext.Provider value={value}>{children}</OrderFlowContext.Provider>;
}
