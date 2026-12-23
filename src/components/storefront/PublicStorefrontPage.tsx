import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { getPublicStorefront, submitPublicStorefrontOrder } from '../../services/firestoreService';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { formatMoney, PAKISTAN_CITIES, sanitizeId } from '../../lib/utils';
import type { IncomingStorefrontOrder, PublicStorefront } from '../../types';
import { Button, Card, Field, Input, ProductImage, Select, Textarea } from '../ui/Primitives';

interface CartItem {
  key: string;
  productId: string;
  productName: string;
  variantId?: string;
  variantLabel?: string;
  unitPrice: number;
  quantity: number;
}

export function PublicStorefrontPage({
  slug,
  onBack,
}: {
  slug: string;
  onBack?: () => void;
}) {
  const { workspace, products, isDemoMode } = useOrderFlow();
  const [store, setStore] = useState<PublicStorefront | null>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmationId, setConfirmationId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        // If previewing demo workspace locally, render from active demo state
        if (isDemoMode && workspace && workspace.slug === slug) {
          if (!active) return;
          setStore({
            workspaceId: workspace.id,
            slug: workspace.slug,
            businessName: workspace.name,
            category: workspace.category,
            tagline: workspace.storefrontTagline,
            currency: workspace.currency,
            phone: workspace.phone,
            defaultDeliveryCharge: workspace.defaultDeliveryCharge,
            enabled: workspace.storefrontEnabled,
            products: products
              .filter((p) => p.status === 'active')
              .map((p) => ({
                id: p.id,
                name: p.name,
                description: p.description,
                category: p.category,
                price: p.price,
                imageUrl: p.imageUrl,
                inStock: p.stock > 0,
                variants: p.variants.map((v) => ({
                  id: v.id,
                  label: v.label,
                  price: v.price,
                  inStock: v.stock > 0,
                })),
              })),
            updatedAt: new Date().toISOString(),
          });
          return;
        }
        const sf = await getPublicStorefront(slug);
        if (active) setStore(sf);
      } catch {
        if (active) setStore(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug, isDemoMode, workspace, products]);

  const subtotal = cart.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
  const delivery = store ? store.defaultDeliveryCharge : 0;
  const total = subtotal + (cart.length > 0 ? delivery : 0);

  const addToCart = (
    productId: string,
    productName: string,
    unitPrice: number,
    variantId?: string,
    variantLabel?: string
  ) => {
    const key = `${productId}_${variantId || 'base'}`;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { key, productId, productName, variantId, variantLabel, unitPrice, quantity: 1 }];
    });
    setCartOpen(true);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot) return; // silent spam trap
    if (!store || !cart.length) return;
    if (name.trim().length < 2 || phone.trim().length < 7 || address.trim().length < 5) {
      setError('Please enter your full name, valid phone number, and complete delivery address.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const orderId = sanitizeId('sfo');
      const payload: IncomingStorefrontOrder = {
        id: orderId,
        slug: store.slug,
        workspaceId: store.workspaceId,
        customerName: name.trim(),
        customerPhone: phone.trim(),
        customerCity: city,
        customerAddress: address.trim(),
        customerNotes: notes.trim(),
        items: cart.map((it) => ({
          productId: it.productId,
          productName: it.productName,
          variantId: it.variantId,
          variantLabel: it.variantLabel,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.unitPrice * it.quantity,
        })),
        subtotal,
        deliveryCharge: delivery,
        total,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      if (!isDemoMode) {
        await submitPublicStorefrontOrder(payload);
      }
      setConfirmationId(orderId.slice(-6).toUpperCase());
      setCart([]);
      setCartOpen(false);
    } catch {
      setError('Could not submit order right now. Please try again or contact the store on WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] text-sm text-slate-500">
        Loading storefront...
      </div>
    );
  }

  if (!store || !store.enabled) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] p-6">
        <Card className="max-w-md w-full p-8 text-center space-y-4">
          <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto" />
          <h1 className="text-lg font-display font-bold">Storefront unavailable</h1>
          <p className="text-sm text-slate-500">
            This store has not published its catalog yet or is temporarily paused.
          </p>
          {onBack && <Button onClick={onBack}>Back to OrderFlow</Button>}
        </Card>
      </div>
    );
  }

  if (confirmationId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] p-6">
        <Card className="max-w-md w-full p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6 text-[#10B981]" />
          </div>
          <h1 className="text-xl font-display font-bold">Order received!</h1>
          <p className="text-sm text-slate-500 leading-relaxed">
            Thank you, {name}. Your request <span className="font-mono font-semibold text-[#0F172A] dark:text-white">#{confirmationId}</span> has been sent to <strong>{store.businessName}</strong> for confirmation.
          </p>
          <p className="text-xs text-slate-500">Payment method: Cash on Delivery · Delivery charge: {formatMoney(delivery, store.currency)}</p>
          <div className="flex flex-col gap-2 pt-2">
            <Button onClick={() => setConfirmationId(null)}>Continue Shopping</Button>
            {onBack && <Button variant="outline" onClick={onBack}>Back to Seller Workspace</Button>}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100">
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-b border-[#E2E8F0] dark:border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button onClick={onBack} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="Back to workspace">
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="font-display font-bold text-base truncate">{store.businessName}</h1>
            <p className="text-[11px] text-slate-500 truncate">{store.category}</p>
          </div>
        </div>
        <Button size="sm" onClick={() => setCartOpen(true)}>
          <ShoppingBag className="w-4 h-4" />
          Cart ({cart.reduce((s, i) => s + i.quantity, 0)})
        </Button>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {store.tagline && (
          <div className="max-w-2xl">
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">{store.tagline}</p>
            <p className="text-xs text-slate-500 mt-1.5">
              Cash on Delivery available · Standard shipping {formatMoney(store.defaultDeliveryCharge, store.currency)}
            </p>
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {store.products.map((p) => (
            <Card key={p.id} className="overflow-hidden flex flex-col">
              <div className="aspect-square w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                <ProductImage src={p.imageUrl} alt={p.name} className="w-full h-full" />
              </div>
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div>
                  <h2 className="text-sm font-semibold">{p.name}</h2>
                  {p.description && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>}
                </div>
                <div className="mt-auto pt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono tabular-nums font-bold text-sm">{formatMoney(p.price, store.currency)}</span>
                    {!p.inStock && <span className="text-[11px] font-medium text-rose-600">Out of stock</span>}
                  </div>
                  {p.variants.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {p.variants.map((v) => (
                        <button
                          key={v.id}
                          disabled={!v.inStock}
                          onClick={() => addToCart(p.id, p.name, v.price, v.id, v.label)}
                          className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[#E2E8F0] dark:border-slate-700 hover:bg-[#172554] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      className="w-full"
                      disabled={!p.inStock}
                      onClick={() => addToCart(p.id, p.name, p.price)}
                    >
                      Add to Cart
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </main>

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
          <div className="flex-1" onClick={() => setCartOpen(false)} />
          <div className="w-full max-w-md bg-white dark:bg-[#111827] h-full flex flex-col border-l border-[#E2E8F0] dark:border-slate-800">
            <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display font-bold text-base">Your Order</h2>
              <button onClick={() => setCartOpen(false)} className="text-sm text-slate-500 cursor-pointer">Close</button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {cart.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-10">Your cart is empty.</p>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((it) => (
                      <div key={it.key} className="flex items-center justify-between gap-3 text-xs border-b border-[#E2E8F0] dark:border-slate-800 pb-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold truncate">{it.productName}</p>
                          {it.variantLabel && <p className="text-slate-500">{it.variantLabel}</p>}
                          <p className="font-mono tabular-nums mt-0.5">{formatMoney(it.unitPrice, store.currency)}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((x) => (x.key === it.key ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x))
                              )
                            }
                            className="w-7 h-7 rounded border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-mono tabular-nums">{it.quantity}</span>
                          <button
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((x) => (x.key === it.key ? { ...x, quantity: x.quantity + 1 } : x))
                              )
                            }
                            className="w-7 h-7 rounded border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button onClick={() => setCart((prev) => prev.filter((x) => x.key !== it.key))} className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="text-xs space-y-1.5 bg-slate-50 dark:bg-slate-900 p-3.5 rounded-lg">
                    <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span className="font-mono tabular-nums">{formatMoney(subtotal, store.currency)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Delivery</span><span className="font-mono tabular-nums">{formatMoney(delivery, store.currency)}</span></div>
                    <div className="flex justify-between font-bold text-sm pt-1.5 border-t border-[#E2E8F0] dark:border-slate-800">
                      <span>Total (COD)</span><span className="font-mono tabular-nums">{formatMoney(total, store.currency)}</span>
                    </div>
                  </div>

                  <form onSubmit={handleCheckout} className="space-y-3">
                    {/* Honeypot */}
                    <input type="text" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" />
                    <Field label="Full name" required>
                      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required />
                    </Field>
                    <Field label="Phone / WhatsApp number" required>
                      <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300-1234567" required />
                    </Field>
                    <Field label="City" required>
                      <Select value={city} onChange={(e) => setCity(e.target.value)}>
                        {PAKISTAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </Select>
                    </Field>
                    <Field label="Complete delivery address" required>
                      <Textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / Flat, Street, Sector / Area" required />
                    </Field>
                    <Field label="Order notes (optional)">
                      <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Timing instructions..." />
                    </Field>
                    {error && <p className="text-xs text-rose-600">{error}</p>}
                    <Button type="submit" variant="emerald" className="w-full h-11" disabled={submitting}>
                      {submitting ? 'Submitting order...' : `Place COD Order · ${formatMoney(total, store.currency)}`}
                    </Button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
