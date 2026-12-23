import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, Store } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { Button, Card, Field, Input, Select } from '../ui/Primitives';

const CATEGORIES = [
  'Clothing & Fashion',
  'Cosmetics & Skincare',
  'Shoes & Accessories',
  'Electronics & Gadgets',
  'Home & Kitchen',
  'General Online Retail',
];

export function OnboardingWizard() {
  const { firebaseUser, userProfile, completeOnboarding, resendVerificationEmail, logout, enterDemoMode } = useOrderFlow();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState(userProfile?.displayName || firebaseUser?.displayName || '');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [currency, setCurrency] = useState('PKR');
  const [timezone, setTimezone] = useState('Asia/Karachi');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [deliveryCharge, setDeliveryCharge] = useState('250');
  const [stockPolicy, setStockPolicy] = useState<'on_create' | 'on_confirm'>('on_create');

  const [addFirstProduct, setAddFirstProduct] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodCost, setProdCost] = useState('');
  const [prodStock, setProdStock] = useState('10');

  if (firebaseUser && !firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center mx-auto">
            <Mail className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg font-display font-bold text-[#0F172A] dark:text-white">Verify your email address</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
              We sent a verification link to <strong className="text-slate-800 dark:text-slate-200">{firebaseUser.email}</strong>. Click the link, then refresh this page to create your workspace.
            </p>
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <Button onClick={() => window.location.reload()}>I have verified my email</Button>
            <Button variant="outline" onClick={resendVerificationEmail}>Resend verification email</Button>
            <Button variant="ghost" onClick={enterDemoMode}>Explore Demo Workspace meanwhile</Button>
            <Button variant="ghost" size="sm" onClick={logout}>Sign out</Button>
          </div>
        </Card>
      </div>
    );
  }

  const handleFinish = async () => {
    if (!name.trim()) {
      setStep(1);
      return;
    }
    setSaving(true);
    try {
      await completeOnboarding({
        name: name.trim(),
        ownerName: ownerName.trim() || 'Owner',
        category,
        currency,
        timezone,
        phone: phone.trim(),
        address: address.trim(),
        defaultDeliveryCharge: Math.max(0, Number(deliveryCharge) || 250),
        stockReservationPolicy: stockPolicy,
        firstProduct:
          addFirstProduct && prodName.trim()
            ? {
                name: prodName.trim(),
                sku: prodSku.trim() || 'SKU-001',
                price: Number(prodPrice) || 0,
                cost: Number(prodCost) || 0,
                stock: Number(prodStock) || 0,
                category,
              }
            : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#172554] text-white flex items-center justify-center font-display font-bold text-sm">
              OF
            </div>
            <span className="font-display font-bold text-base text-[#0F172A] dark:text-white">OrderFlow Setup</span>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">Step {step} of 4</span>
        </div>

        {/* Step progress bar */}
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-colors ${
                s <= step ? 'bg-[#172554] dark:bg-blue-500' : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        <Card className="p-6 sm:p-8 space-y-6">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-display font-bold text-[#0F172A] dark:text-white">Tell us about your business</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  This sets up your isolated workspace and public storefront identity.
                </p>
              </div>
              <Field label="Business name" required>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Noor Apparel Studio"
                  autoFocus
                />
              </Field>
              <Field label="Owner name" required>
                <Input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g., Haris Bilal"
                />
              </Field>
              <Field label="Business category">
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-display font-bold text-[#0F172A] dark:text-white">Business preferences</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Pre-configured for Pakistani social commerce sellers. You can edit these anytime.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Currency">
                  <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    <option value="PKR">PKR (Pakistani Rupee)</option>
                    <option value="USD">USD (US Dollar)</option>
                    <option value="AED">AED (UAE Dirham)</option>
                    <option value="GBP">GBP (British Pound)</option>
                  </Select>
                </Field>
                <Field label="Timezone">
                  <Select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                    <option value="Asia/Karachi">Asia/Karachi (PKT)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                    <option value="UTC">UTC</option>
                  </Select>
                </Field>
              </div>
              <Field label="Business WhatsApp / phone number">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300-1234567" />
              </Field>
              <Field label="Pickup / business address">
                <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Gulberg II, Lahore" />
              </Field>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-display font-bold text-[#0F172A] dark:text-white">Initial order & stock setup</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Choose your default delivery charge and when inventory should be reserved.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label={`Default delivery charge (${currency})`}>
                  <Input
                    type="number"
                    min="0"
                    value={deliveryCharge}
                    onChange={(e) => setDeliveryCharge(e.target.value)}
                  />
                </Field>
                <Field label="Reserve stock policy">
                  <Select value={stockPolicy} onChange={(e) => setStockPolicy(e.target.value as 'on_create' | 'on_confirm')}>
                    <option value="on_create">When order is created</option>
                    <option value="on_confirm">When order is confirmed</option>
                  </Select>
                </Field>
              </div>

              <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-medium text-[#0F172A] dark:text-slate-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addFirstProduct}
                    onChange={(e) => setAddFirstProduct(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Add my first product right now (optional)
                </label>

                {addFirstProduct && (
                  <div className="grid sm:grid-cols-2 gap-3 pt-1">
                    <Field label="Product name" className="sm:col-span-2">
                      <Input value={prodName} onChange={(e) => setProdName(e.target.value)} placeholder="e.g., Lawn 3-Piece Suit" />
                    </Field>
                    <Field label="SKU">
                      <Input value={prodSku} onChange={(e) => setProdSku(e.target.value)} placeholder="SKU-001" />
                    </Field>
                    <Field label="Starting stock">
                      <Input type="number" min="0" value={prodStock} onChange={(e) => setProdStock(e.target.value)} />
                    </Field>
                    <Field label={`Selling price (${currency})`}>
                      <Input type="number" min="0" value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} placeholder="2500" />
                    </Field>
                    <Field label={`Purchase cost (${currency})`}>
                      <Input type="number" min="0" value={prodCost} onChange={(e) => setProdCost(e.target.value)} placeholder="1400" />
                    </Field>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center mx-auto">
                <Store className="w-6 h-6 text-[#10B981]" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-[#0F172A] dark:text-white">
                  {name ? `${name} is ready` : 'Ready to launch'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-sm mx-auto">
                  Your private OrderFlow workspace will be provisioned in Cloud Firestore with role-based security rules and PKR defaults.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-2">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> {currency} currency</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> Delivery Rs. {deliveryCharge || 0}</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> Isolated workspace</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
            <div className="flex items-center gap-2">
              {step > 1 ? (
                <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={saving}>
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </Button>
              ) : (
                <Button variant="ghost" onClick={logout} disabled={saving}>
                  Sign out
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {step === 2 || step === 3 ? (
                <Button variant="outline" onClick={() => setStep(step + 1)} disabled={saving}>
                  Skip
                </Button>
              ) : null}
              {step < 4 ? (
                <Button
                  onClick={() => setStep(step + 1)}
                  disabled={step === 1 && !name.trim()}
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </Button>
              ) : (
                <Button variant="emerald" onClick={handleFinish} disabled={saving}>
                  {saving ? 'Creating workspace...' : 'Open Dashboard'}
                  <ArrowRight className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
