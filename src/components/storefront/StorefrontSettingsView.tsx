import React, { useState } from 'react';
import { Copy, ExternalLink, Globe, RefreshCw } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { Button, Card, Field, Input, Textarea } from '../ui/Primitives';

export function StorefrontSettingsView({
  onPreviewStorefront,
}: {
  onPreviewStorefront: (slug: string) => void;
}) {
  const { workspace, products, incomingStorefrontOrders, updateWorkspace, syncStorefrontNow, pushToast, setRoute } = useOrderFlow();
  const [enabled, setEnabled] = useState(Boolean(workspace?.storefrontEnabled));
  const [tagline, setTagline] = useState(workspace?.storefrontTagline || '');
  const [syncing, setSyncing] = useState(false);

  if (!workspace) return null;

  const shareUrl = `${window.location.origin}${window.location.pathname}#/store/${workspace.slug}`;
  const activeCount = products.filter((p) => p.status === 'active').length;

  const handleSave = async () => {
    setSyncing(true);
    try {
      await updateWorkspace({ storefrontEnabled: enabled, storefrontTagline: tagline });
    } finally {
      setSyncing(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncStorefrontNow();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold tracking-tight">Public Storefront</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Share a mobile-first checkout link in your Instagram bio, Facebook page, or WhatsApp status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => onPreviewStorefront(workspace.slug)}>
            <ExternalLink className="w-3.5 h-3.5" />
            Preview Store
          </Button>
          <Button size="sm" onClick={handleSync} disabled={syncing}>
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Publish Catalog
          </Button>
        </div>
      </div>

      <Card className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0] dark:border-slate-800">
          <div>
            <p className="text-sm font-semibold flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#10B981]" />
              {enabled ? 'Storefront is enabled' : 'Storefront is paused'}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Only active product names, images, prices, and stock availability are published publicly. Costs and customer records stay strictly private.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4"
            />
            Accept public orders
          </label>
        </div>

        <Field label="Shareable Storefront URL">
          <div className="flex gap-2">
            <Input value={shareUrl} readOnly className="font-mono text-xs bg-slate-50 dark:bg-slate-900" />
            <Button
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl);
                pushToast('success', 'Storefront link copied');
              }}
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </Button>
          </div>
        </Field>

        <Field label="Storefront tagline">
          <Textarea
            rows={2}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Everyday essentials delivered across Pakistan via Cash on Delivery."
          />
        </Field>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-slate-500 tabular-nums">
            {activeCount} active products eligible · {incomingStorefrontOrders.length} pending submissions
          </span>
          <div className="flex items-center gap-2">
            {incomingStorefrontOrders.length > 0 && (
              <Button variant="emerald" size="sm" onClick={() => setRoute('orders')}>
                Review Inbox ({incomingStorefrontOrders.length})
              </Button>
            )}
            <Button onClick={handleSave} disabled={syncing}>Save Changes</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
