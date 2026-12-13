import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquare,
  Send,
  Smartphone,
  Webhook,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { appendAuditLog } from '../lib/firestoreService';
import type {
  CatalogPart,
  UrgentBroadcastRecord,
  UrgentWebhookChannel,
} from '../types/indiq';

interface UrgentAlertCenterProps {
  prefillPart?: CatalogPart | null;
  prefillNotes?: string;
}

const STORAGE_KEY_SETTINGS = 'indiq_free_webhook_prefs_v1';
const STORAGE_KEY_HISTORY = 'indiq_urgent_broadcast_history_v1';

interface SavedWebhookPrefs {
  ntfyTopic: string;
  callmebotPhone: string;
  callmebotApiKey: string;
  textbeltPhone: string;
  customWebhookUrl: string;
}

export function UrgentAlertCenter({ prefillPart, prefillNotes = '' }: UrgentAlertCenterProps) {
  const { user, profile, catalogParts, notify } = useIndiq();

  const [partId, setPartId] = useState(prefillPart?.id ?? catalogParts[0]?.id ?? '');
  const [quantity, setQuantity] = useState(4);
  const [urgency, setUrgency] = useState<'breakdown_critical' | 'urgent_24h'>('breakdown_critical');
  const [originAreaId, setOriginAreaId] = useState(MAHARASHTRA_INDUSTRIAL_AREAS[0]?.id ?? '');
  const [radiusKm, setRadiusKm] = useState(60);
  const [notes, setNotes] = useState(prefillNotes);

  const [selectedChannels, setSelectedChannels] = useState<UrgentWebhookChannel[]>([
    'direct_links',
    'ntfy',
  ]);

  const [prefs, setPrefs] = useState<SavedWebhookPrefs>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedWebhookPrefs>;
        return {
          ntfyTopic: parsed.ntfyTopic || 'indiq-maharashtra-alerts',
          callmebotPhone: parsed.callmebotPhone || '',
          callmebotApiKey: '',
          textbeltPhone: parsed.textbeltPhone || '',
          customWebhookUrl: parsed.customWebhookUrl || '',
        };
      }
    } catch {
      // ignore
    }
    return {
      ntfyTopic: 'indiq-maharashtra-alerts',
      callmebotPhone: '',
      callmebotApiKey: '',
      textbeltPhone: '',
      customWebhookUrl: '',
    };
  });

  const [history, setHistory] = useState<UrgentBroadcastRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
      if (raw) return JSON.parse(raw) as UrgentBroadcastRecord[];
    } catch {
      // ignore
    }
    return [];
  });

  const [broadcasting, setBroadcasting] = useState(false);
  const [activeResult, setActiveResult] = useState<UrgentBroadcastRecord | null>(null);

  useEffect(() => {
    if (prefillPart) setPartId(prefillPart.id);
  }, [prefillPart]);

  useEffect(() => {
    if (prefillNotes) setNotes(prefillNotes);
  }, [prefillNotes]);

  useEffect(() => {
    try {
      // Never persist API keys to browser localStorage
      const { callmebotApiKey: _omitKey, ...safePrefs } = prefs;
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(safePrefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  const selectedPart = catalogParts.find((p) => p.id === partId) ?? catalogParts[0];

  const toggleChannel = (ch: UrgentWebhookChannel) => {
    setSelectedChannels((prev) => {
      if (ch === 'direct_links') return prev.includes(ch) ? prev : [...prev, ch];
      return prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch];
    });
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPart) return;
    setBroadcasting(true);
    try {
      const rfqNumber = `URG-MH-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
      const res = await fetch('/api/alerts/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rfqNumber,
          factoryName: profile?.organizationName || user?.displayName || 'Maharashtra Factory Unit',
          partId: selectedPart.id,
          partName: selectedPart.name,
          partSku: selectedPart.sku,
          category: selectedPart.category,
          quantity,
          urgency,
          originAreaId,
          radiusKm,
          technicalNotes: notes,
          channels: selectedChannels.length ? selectedChannels : ['direct_links'],
          ntfyTopic: prefs.ntfyTopic,
          callmebotPhone: prefs.callmebotPhone,
          callmebotApiKey: prefs.callmebotApiKey,
          textbeltPhone: prefs.textbeltPhone,
          customWebhookUrl: prefs.customWebhookUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Broadcast failed.');
      }

      const record = data as UrgentBroadcastRecord;
      setActiveResult(record);
      const nextHistory = [record, ...history].slice(0, 12);
      setHistory(nextHistory);
      try {
        localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(nextHistory));
      } catch {
        // ignore
      }

      if (user) {
        void appendAuditLog({
          action: 'URGENT_ALERT_BROADCAST',
          entityType: 'rfq',
          entityId: record.rfqNumber,
          summary: `Broadcasted ${record.urgency} alert for ${record.quantity} × ${record.partSku} within ${record.radiusKm} km of ${record.originAreaName} (${record.recipients.length} nearby suppliers).`,
        }).catch(() => undefined);
      }

      const deliveredCount = record.receipts.filter((r) => r.status === 'delivered').length;
      notify(
        `Matched ${record.recipients.length} nearby Maharashtra suppliers · ${deliveredCount} live webhook(s) delivered.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to dispatch urgent alert.', 'error');
    } finally {
      setBroadcasting(false);
    }
  };

  const handleCopyMessage = async (msg: string) => {
    try {
      await navigator.clipboard.writeText(msg);
      notify('Copied WhatsApp/SMS breakdown alert message to clipboard.', 'success');
    } catch {
      notify('Could not access clipboard.', 'warning');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 space-y-8">
      <div className="space-y-1">
        <div className="text-xs font-mono uppercase tracking-[0.14em] text-amber-600 dark:text-amber-400 font-semibold">
          Urgent Downtime Notification Module · 100% Free Webhook & Direct Gateways
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2]">
          Broadcast urgent WhatsApp, SMS & push webhook alerts to nearby suppliers
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-3xl">
          When a production machine stops, INDIQ locates suppliers and surplus factories within your
          Maharashtra MIDC radius and dispatches zero-cost webhook alerts (`ntfy.sh`, CallMeBot
          WhatsApp, TextBelt free SMS, signed Make/Zapier/Discord/Slack webhooks, plus direct{' '}
          <span className="font-mono">wa.me</span> & <span className="font-mono">sms:</span> links).
        </p>
      </div>

      <form onSubmit={handleBroadcast} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Breakdown RFQ Details */}
        <div className="lg:col-span-6 p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
          <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
            1. Breakdown Spare Part & Maharashtra Radius
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Required Spare Component
              </label>
              <select
                value={partId}
                onChange={(e) => setPartId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
              >
                {catalogParts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} ({p.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Quantity Required
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Priority Level
                </label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as typeof urgency)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                >
                  <option value="breakdown_critical">Breakdown Critical (Line Stopped)</option>
                  <option value="urgent_24h">Urgent (Need Within 24h)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Factory MIDC Zone
                </label>
                <select
                  value={originAreaId}
                  onChange={(e) => setOriginAreaId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                >
                  {MAHARASHTRA_INDUSTRIAL_AREAS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.district})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Supplier Alert Radius
                </label>
                <select
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                >
                  <option value={25}>Within 25 km (Same MIDC)</option>
                  <option value={60}>Within 60 km (District Belt)</option>
                  <option value={150}>Within 150 km (Regional)</option>
                  <option value={400}>Within 400 km (Statewide MH)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Breakdown / Technical Dispatch Notes
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Gate #2 emergency pickup vehicle ready; strictly need C3 clearance & rubber seal..."
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
              />
            </div>
          </div>
        </div>

        {/* Right: Free Webhook Channels */}
        <div className="lg:col-span-6 p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
          <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
            2. Free Delivery Channels & Webhooks (Zero Paid SMS/WhatsApp APIs)
          </h2>

          <div className="space-y-3 text-xs">
            {/* ntfy.sh */}
            <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-2">
              <label className="flex items-center justify-between cursor-pointer font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                <span className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedChannels.includes('ntfy')}
                    onChange={() => toggleChannel('ntfy')}
                  />
                  <BellRing className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A]" />
                  ntfy.sh Instant Push Webhook (100% Free, Zero Signup)
                </span>
                <span className="font-mono text-[10px] text-emerald-600">LIVE FREE</span>
              </label>
              {selectedChannels.includes('ntfy') && (
                <div className="pl-6 space-y-1">
                  <input
                    type="text"
                    value={prefs.ntfyTopic}
                    onChange={(e) => setPrefs({ ...prefs, ntfyTopic: e.target.value })}
                    placeholder="indiq-pune-alerts"
                    className="w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 font-mono"
                  />
                  <p className="text-[11px] text-zinc-500">
                    Subscribe free at <span className="font-mono">https://ntfy.sh/{prefs.ntfyTopic || 'indiq-maharashtra-alerts'}</span> on mobile or desktop.
                  </p>
                </div>
              )}
            </div>

            {/* CallMeBot Free WhatsApp */}
            <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-2">
              <label className="flex items-center justify-between cursor-pointer font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                <span className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedChannels.includes('callmebot_whatsapp')}
                    onChange={() => toggleChannel('callmebot_whatsapp')}
                  />
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  CallMeBot Free WhatsApp Webhook
                </span>
                <span className="font-mono text-[10px] text-zinc-500">OPTIONAL FREE</span>
              </label>
              {selectedChannels.includes('callmebot_whatsapp') && (
                <div className="pl-6 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={prefs.callmebotPhone}
                    onChange={(e) => setPrefs({ ...prefs, callmebotPhone: e.target.value })}
                    placeholder="+9198XXXXXXXX"
                    className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 font-mono"
                  />
                  <input
                    type="password"
                    value={prefs.callmebotApiKey}
                    onChange={(e) => setPrefs({ ...prefs, callmebotApiKey: e.target.value })}
                    placeholder="CallMeBot free key"
                    className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 font-mono"
                  />
                </div>
              )}
            </div>

            {/* TextBelt Free SMS */}
            <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-2">
              <label className="flex items-center justify-between cursor-pointer font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                <span className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedChannels.includes('textbelt_sms')}
                    onChange={() => toggleChannel('textbelt_sms')}
                  />
                  <Smartphone className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A]" />
                  TextBelt Free SMS Webhook (1 free SMS/day)
                </span>
                <span className="font-mono text-[10px] text-zinc-500">OPTIONAL FREE</span>
              </label>
              {selectedChannels.includes('textbelt_sms') && (
                <div className="pl-6">
                  <input
                    type="text"
                    value={prefs.textbeltPhone}
                    onChange={(e) => setPrefs({ ...prefs, textbeltPhone: e.target.value })}
                    placeholder="+9198XXXXXXXX"
                    className="w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 font-mono"
                  />
                </div>
              )}
            </div>

            {/* Custom Automation Webhook */}
            <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-2">
              <label className="flex items-center justify-between cursor-pointer font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                <span className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedChannels.includes('custom_webhook')}
                    onChange={() => toggleChannel('custom_webhook')}
                  />
                  <Webhook className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A]" />
                  Signed HTTPS Webhook (Make / Zapier / Discord / Slack / Webhook.site)
                </span>
                <span className="font-mono text-[10px] text-zinc-500">HMAC-SHA256</span>
              </label>
              {selectedChannels.includes('custom_webhook') && (
                <div className="pl-6">
                  <input
                    type="url"
                    value={prefs.customWebhookUrl}
                    onChange={(e) => setPrefs({ ...prefs, customWebhookUrl: e.target.value })}
                    placeholder="https://webhook.site/... or https://discord.com/api/webhooks/..."
                    className="w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 font-mono"
                  />
                </div>
              )}
            </div>

            <div className="text-[11px] text-zinc-500">
              Direct zero-cost WhatsApp (<span className="font-mono">wa.me</span>) & SMS (<span className="font-mono">sms:</span>) links are always generated for every nearby supplier matched.
            </div>
          </div>

          <button
            type="submit"
            disabled={broadcasting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {broadcasting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {broadcasting ? 'Dispatching Urgent Alerts...' : 'Broadcast Urgent Downtime Alert Now'}
          </button>
        </div>
      </form>

      {/* Active Broadcast Result */}
      {activeResult && (
        <section className="space-y-5">
          {/* Webhook Delivery Receipts */}
          <div className="p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-amber-600 dark:text-amber-400 font-semibold">
                  {activeResult.rfqNumber} · {activeResult.originAreaName} ({activeResult.radiusKm} km radius)
                </div>
                <h2 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  Webhook Delivery Receipts & Formatted Dispatch Text
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyMessage(activeResult.alertMessage)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Alert Message
              </button>
            </div>

            <pre className="p-3.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
              {activeResult.alertMessage}
            </pre>

            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl">
              {activeResult.receipts.map((rc) => (
                <div key={rc.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
                      {rc.status === 'delivered' || rc.status === 'ready_for_manual_send' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      {rc.targetLabel}
                    </div>
                    <div className="text-zinc-500 font-mono">
                      {rc.maskedEndpoint} · {rc.latencyMs} ms
                      {rc.signaturePreview ? ` · Sig ${rc.signaturePreview}` : ''}
                    </div>
                    <div className="text-zinc-600 dark:text-zinc-300">{rc.message}</div>
                  </div>
                  <span className="font-mono font-semibold uppercase text-xs text-[#09090B] dark:text-[#B8F34A] shrink-0">
                    {rc.status.replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Nearby Matched Maharashtra Suppliers */}
          <div className="p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Nearby Maharashtra Suppliers Targeted ({activeResult.recipients.length})
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Ranked by confirmed stock match and Haversine distance from {activeResult.originAreaName}. Sample supplier phone numbers are labeled DEMO.
              </p>
            </div>

            {activeResult.recipients.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No suppliers matched within {activeResult.radiusKm} km. Increase radius to 150 km or 400 km to cover adjacent Maharashtra industrial belts.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl">
                {activeResult.recipients.map((sup) => (
                  <div
                    key={sup.supplierId}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        {sup.supplierName}
                        {sup.hasPartInStock ? ' · Stock Listed' : ''}
                        {sup.isSurplusHolder ? ' · Surplus Holder' : ''}
                        {sup.isDemo ? ' · DEMO' : ''}
                      </div>
                      <div className="text-zinc-500 font-mono">
                        {sup.industrialAreaName}, {sup.district} · ~{sup.distanceKm} km · Level {sup.verificationLevel} · {sup.contactPhone}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={sup.whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        WhatsApp
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={sup.smsUrl}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-[#09090B] dark:text-[#F4F4F2] font-semibold"
                      >
                        SMS
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Broadcast History */}
      {history.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
            Recent Urgent Broadcast Log ({history.length})
          </h3>
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-xs">
            {history.slice(0, 6).map((item) => (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-mono font-semibold text-[#09090B] dark:text-[#B8F34A]">
                    {item.rfqNumber} · {item.partName} ({item.quantity} qty)
                  </div>
                  <div className="text-zinc-500">
                    {item.originAreaName} ({item.radiusKm} km) · {item.recipients.length} suppliers ·{' '}
                    {item.receipts.filter((r) => r.status === 'delivered').length} live webhook(s) delivered
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveResult(item)}
                  className="font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer self-start sm:self-auto"
                >
                  Inspect Log →
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
