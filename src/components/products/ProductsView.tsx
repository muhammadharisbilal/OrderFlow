import React, { useMemo, useState } from 'react';
import { Archive, Edit2, Package, Plus, Search, Trash2 } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { PRODUCT_IMAGES } from '../../data/demoData';
import { formatMoney, sanitizeId } from '../../lib/utils';
import type { Product, ProductVariant } from '../../types';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  ProductImage,
  Select,
  StatusText,
  Textarea,
} from '../ui/Primitives';

export function ProductEditorModal({
  open,
  product,
  onClose,
}: {
  open: boolean;
  product?: Product | null;
  onClose: () => void;
}) {
  const { workspace, saveProduct } = useOrderFlow();
  const currency = workspace?.currency || 'PKR';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Apparel');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [stock, setStock] = useState('0');
  const [lowStockThreshold, setLowStockThreshold] = useState('8');
  const [imageUrl, setImageUrl] = useState('');
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (product) {
      setName(product.name);
      setDescription(product.description);
      setSku(product.sku);
      setCategory(product.category);
      setPrice(String(product.price));
      setCost(String(product.cost));
      setStock(String(product.stock));
      setLowStockThreshold(String(product.lowStockThreshold));
      setImageUrl(product.imageUrl || '');
      setHasVariants(product.hasVariants);
      setVariants(product.variants || []);
    } else {
      setName('');
      setDescription('');
      setSku(`OF-${Date.now().toString().slice(-4)}`);
      setCategory('Apparel');
      setPrice('');
      setCost('');
      setStock('10');
      setLowStockThreshold('8');
      setImageUrl('');
      setHasVariants(false);
      setVariants([]);
    }
  }, [open, product]);

  const addVariant = () => {
    if (variants.length >= 30) return;
    setVariants((prev) => [
      ...prev,
      {
        id: sanitizeId('var'),
        label: '',
        size: '',
        color: '',
        sku: `${sku || 'SKU'}-${prev.length + 1}`,
        price: Number(price) || 0,
        cost: Number(cost) || 0,
        stock: 0,
      },
    ]);
  };

  const updateVariant = (idx: number, patch: Partial<ProductVariant>) => {
    setVariants((prev) =>
      prev.map((v, i) => {
        if (i !== idx) return v;
        const next = { ...v, ...patch };
        if (patch.size !== undefined || patch.color !== undefined) {
          next.label = [next.size, next.color].filter(Boolean).join(' / ') || next.label;
        }
        return next;
      })
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim()) return;
    setSaving(true);
    try {
      await saveProduct({
        id: product?.id,
        name: name.trim(),
        description: description.trim(),
        sku: sku.trim(),
        category: category.trim() || 'General',
        price: Number(price) || 0,
        cost: Number(cost) || 0,
        stock: Number(stock) || 0,
        lowStockThreshold: Number(lowStockThreshold) || 0,
        imageUrl: imageUrl.trim(),
        status: product?.status || 'active',
        hasVariants,
        variants: hasVariants ? variants.filter((v) => v.label.trim() || v.sku.trim()) : [],
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? 'Edit Product' : 'Add Product'}
      description="Track selling price, purchase cost, SKUs, and size/color variants."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !name.trim() || !sku.trim()}>
            {saving ? 'Saving...' : 'Save Product'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-3.5">
          <Field label="Product name" required className="sm:col-span-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Men's Cotton T-Shirt" required />
          </Field>
          <Field label="SKU" required>
            <Input value={sku} onChange={(e) => setSku(e.target.value)} className="font-mono" required />
          </Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {['Apparel', 'Accessories', 'Footwear', 'Skincare', 'Electronics', 'Home', 'General'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label={`Selling price (${currency})`} required>
            <Input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="1850" className="font-mono tabular-nums" required />
          </Field>
          <Field label={`Purchase cost (${currency})`} required>
            <Input type="number" min="0" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="820" className="font-mono tabular-nums" required />
          </Field>
          {!hasVariants && (
            <Field label="Stock quantity">
              <Input type="number" value={stock} onChange={(e) => setStock(e.target.value)} className="font-mono tabular-nums" />
            </Field>
          )}
          <Field label="Low-stock alert threshold">
            <Input type="number" min="0" value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} className="font-mono tabular-nums" />
          </Field>
          <Field label="Product description" className="sm:col-span-2">
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description for catalog and public storefront..." />
          </Field>
          <Field label="Image URL (optional)" className="sm:col-span-2">
            <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://... or select a studio preset below" />
            <div className="flex flex-wrap gap-2 mt-2">
              {Object.entries(PRODUCT_IMAGES).map(([key, path]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setImageUrl(path)}
                  className={`w-10 h-10 rounded-lg overflow-hidden border-2 cursor-pointer ${
                    imageUrl === path ? 'border-[#172554]' : 'border-transparent'
                  }`}
                  title={`Use ${key} photo`}
                >
                  <img src={path} alt={key} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </Field>
        </div>

        <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={hasVariants}
                onChange={(e) => {
                  setHasVariants(e.target.checked);
                  if (e.target.checked && variants.length === 0) addVariant();
                }}
              />
              This product has variants (Size, Color, etc.)
            </label>
            {hasVariants && (
              <Button type="button" size="sm" variant="outline" onClick={addVariant} disabled={variants.length >= 30}>
                <Plus className="w-3.5 h-3.5" />
                Add Variant
              </Button>
            )}
          </div>

          {hasVariants && (
            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div key={v.id} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    value={v.size || ''}
                    onChange={(e) => updateVariant(idx, { size: e.target.value })}
                    placeholder="Size"
                    className="col-span-2 h-8 text-xs"
                  />
                  <Input
                    value={v.color || ''}
                    onChange={(e) => updateVariant(idx, { color: e.target.value })}
                    placeholder="Color"
                    className="col-span-2 h-8 text-xs"
                  />
                  <Input
                    value={v.sku}
                    onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                    placeholder="SKU"
                    className="col-span-3 h-8 text-xs font-mono"
                  />
                  <Input
                    type="number"
                    min="0"
                    value={v.price}
                    onChange={(e) => updateVariant(idx, { price: Number(e.target.value) })}
                    placeholder="Price"
                    className="col-span-2 h-8 text-xs font-mono tabular-nums"
                  />
                  <Input
                    type="number"
                    value={v.stock}
                    onChange={(e) => updateVariant(idx, { stock: Number(e.target.value) })}
                    placeholder="Qty"
                    className="col-span-2 h-8 text-xs font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 text-slate-400 hover:text-rose-500 flex justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

export function ProductsView({
  onAddProduct,
}: {
  onAddProduct: () => void;
}) {
  const { workspace, products, saveProduct, deleteProduct, memberRole } = useOrderFlow();
  const currency = workspace?.currency || 'PKR';
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const canEdit = memberRole === 'owner' || memberRole === 'manager';

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).sort(),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    });
  }, [products, search, catFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold tracking-tight">Products</h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {products.filter((p) => p.status === 'active').length} active products in catalog
          </p>
        </div>
        {canEdit && (
          <Button size="sm" onClick={onAddProduct}>
            <Plus className="w-3.5 h-3.5" />
            Add Product
          </Button>
        )}
      </div>

      <Card className="p-3.5 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by product name or SKU..." className="pl-8 h-9 text-xs" />
        </div>
        <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="sm:w-48 h-9 text-xs">
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Package}
            title="No products yet"
            description="Add your products with purchase cost and variants so OrderFlow can calculate real profit margins."
            action={canEdit && <Button size="sm" onClick={onAddProduct}><Plus className="w-3.5 h-3.5" />Add First Product</Button>}
          />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const margin = p.price > 0 ? Math.round(((p.price - p.cost) / p.price) * 100) : 0;
            const lowStock = p.stock <= p.lowStockThreshold;
            return (
              <Card key={p.id} className="overflow-hidden flex flex-col">
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <ProductImage src={p.imageUrl} alt={p.name} className="w-full h-full" />
                </div>
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{p.sku} · {p.category}</p>
                    </div>
                    <StatusText
                      label={p.status === 'archived' ? 'Archived' : lowStock ? (p.stock <= 0 ? 'Out of stock' : 'Low stock') : 'In stock'}
                      tone={p.status === 'archived' ? 'slate' : p.stock <= 0 ? 'rose' : lowStock ? 'amber' : 'emerald'}
                    />
                  </div>
                  <div className="flex items-baseline justify-between pt-2 mt-auto border-t border-[#E2E8F0] dark:border-slate-800 text-xs">
                    <div>
                      <span className="font-mono tabular-nums font-semibold text-sm">{formatMoney(p.price, currency)}</span>
                      <span className="text-slate-400 ml-1.5 font-mono tabular-nums">Cost {formatMoney(p.cost, currency)} ({margin}%)</span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">{p.stock} units</span>
                  </div>
                  {p.hasVariants && p.variants.length > 0 && (
                    <p className="text-[11px] text-slate-500">{p.variants.length} variants configured</p>
                  )}
                  {canEdit && (
                    <div className="flex items-center justify-end gap-1.5 pt-2">
                      <Button size="sm" variant="outline" onClick={() => setEditing(p)}>
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={p.status === 'active' ? 'Archive' : 'Activate'}
                        onClick={() =>
                          saveProduct({
                            ...p,
                            status: p.status === 'active' ? 'archived' : 'active',
                          })
                        }
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-rose-500" onClick={() => setDeleting(p)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ProductEditorModal open={Boolean(editing)} product={editing} onClose={() => setEditing(null)} />

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name}?`}
        description="This removes the product from your catalog and public storefront. Existing order records remain intact."
        confirmLabel="Delete Product"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await deleteProduct(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
