import React, { useMemo, useState } from 'react';
import { Copy, ExternalLink, MessageCircle } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { buildWhatsAppTemplate, buildWhatsAppUrl, formatMoney } from '../../lib/utils';
import { Button, Card, Field, Select, Textarea } from '../ui/Primitives';

type TemplateType = 'confirmed' | 'shipped' | 'delivered' | 'payment' | 'custom';

export function WhatsAppView() {
  const { workspace, orders, pushToast } = useOrderFlow();
  const [selectedId, setSelectedId] = useState(orders[0]?.id || '');
  const [template, setTemplate] = useState<TemplateType>('confirmed');
  const [customMessage, setCustomMessage] = useState('');

  const order = useMemo(
    () => orders.find((o) => o.id === selectedId) || orders[0] || null,
    [orders, selectedId]
  );

  const preview = useMemo(() => {
    if (!order || !workspace) return '';
    return buildWhatsAppTemplate(template, order, workspace.name, customMessage);
  }, [order, workspace, template, customMessage]);

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    pushToast('success', `${label} copied`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-display font-bold tracking-tight">WhatsApp Tools</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Generate prefilled click-to-chat messages using live order and customer records.
        </p>
      </div>

      {!order ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          Create an order first to generate prefilled WhatsApp customer messages.
        </Card>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <Card className="p-5 lg:col-span-5 space-y-4">
            <Field label="Select order">
              <Select value={order.id} onChange={(e) => setSelectedId(e.target.value)}>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    #{o.orderNumber} — {o.customerName} ({formatMoney(o.total, workspace?.currency)})
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Message template">
              <div className="grid grid-cols-1 gap-1.5">
                {([
                  ['confirmed', 'Order Confirmation'],
                  ['shipped', 'Order Shipped & Tracking'],
                  ['delivered', 'Delivery Follow-up'],
                  ['payment', 'Payment / Balance Reminder'],
                  ['custom', 'Custom Message'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setTemplate(key)}
                    className={`px-3 py-2 rounded-lg text-left text-xs font-medium border transition-colors cursor-pointer ${
                      template === key
                        ? 'bg-[#172554] text-white border-[#172554] dark:bg-blue-600/20 dark:text-blue-300 dark:border-blue-500/40'
                        : 'bg-white dark:bg-[#0F172A] border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Field>

            {template === 'custom' && (
              <Field label="Custom text">
                <Textarea
                  rows={4}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder={`Assalam-o-Alaikum ${order.customerName}, ...`}
                />
              </Field>
            )}
          </Card>

          <Card className="p-5 lg:col-span-7 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-display font-semibold">Message Preview</h2>
                <span className="text-xs font-mono text-slate-500">{order.customerPhone}</span>
              </div>
              <div className="p-4 rounded-[12px] bg-slate-50 dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 whitespace-pre-wrap text-sm leading-relaxed">
                {preview}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
              <a
                href={buildWhatsAppUrl(order.customerPhone, preview)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 h-9 px-4 rounded-[10px] bg-[#10B981] hover:bg-[#059669] text-white text-sm font-medium transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Open WhatsApp
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <Button variant="outline" onClick={() => handleCopy(preview, 'Message')}>
                <Copy className="w-3.5 h-3.5" />
                Copy Message
              </Button>
              <Button variant="outline" onClick={() => handleCopy(order.customerPhone, 'Phone number')}>
                <Copy className="w-3.5 h-3.5" />
                Copy Phone
              </Button>
            </div>
          </Card>
        </div>
      )}

      <Card className="p-4 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-semibold text-[#0F172A] dark:text-slate-100">WhatsApp Business Cloud API:</span>{' '}
        Automated background sending and read receipts require Meta Business API credentials (not connected). Click-to-chat opens your own WhatsApp Web or mobile app so you control every message sent.
      </Card>
    </div>
  );
}
