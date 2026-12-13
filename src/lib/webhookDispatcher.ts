import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { INITIAL_DEMO_INVENTORY, INITIAL_DEMO_SUPPLIERS } from '../data/demoSuppliersAndInventory';
import { haversineDistanceKm, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import type {
  PartCategory,
  UrgentAlertRecipient,
  UrgentWebhookChannel,
  WebhookDeliveryReceipt,
} from '../types/indiq';

const WEBHOOK_SIGNING_KEY =
  process.env.WEBHOOK_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const ALLOWED_WEBHOOK_HOSTS = new Set([
  'ntfy.sh',
  'api.callmebot.com',
  'textbelt.com',
  'api.telegram.org',
  'discord.com',
  'discordapp.com',
  'hooks.slack.com',
  'webhook.site',
  'hook.eu1.make.com',
  'hook.eu2.make.com',
  'hook.us1.make.com',
  'hook.us2.make.com',
  'hooks.zapier.com',
]);

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  // Normalize IPv4-mapped IPv6 addresses (dotted or hex form) and apply full IPv4 checks
  if (lower.startsWith('::ffff:')) {
    const mapped = lower.slice(7);
    if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
    const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
      return isPrivateOrReservedIp(ipv4);
    }
    return true;
  }
  return (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80') ||
    lower.startsWith('ff')
  );
}

/**
 * Validates outbound webhook URLs against strict HTTPS, trusted free-gateway
 * hostname allowlist, and resolved public-IP checks to prevent SSRF.
 */
export async function validateSafeWebhookUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid webhook URL format.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS webhook URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in webhook URLs are not permitted.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    net.isIP(hostname) !== 0 ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Direct IP addresses and internal hostnames are blocked.');
  }

  if (!ALLOWED_WEBHOOK_HOSTS.has(hostname)) {
    throw new Error(
      `Host "${hostname}" is not in the permitted free notification gateway allowlist (${Array.from(ALLOWED_WEBHOOK_HOSTS).slice(0, 6).join(', ')}, etc.).`
    );
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
    throw new Error('Webhook target resolved to a restricted network range.');
  }

  return parsed;
}

export function maskEndpoint(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    const maskedSearch = u.search ? '?***redacted***' : '';
    const segments = u.pathname.split('/').filter(Boolean);
    const safePath =
      segments.length > 1
        ? `/${segments[0]}/${segments.slice(1).map((s) => (s.length > 6 ? `${s.slice(0, 3)}***` : '***')).join('/')}`
        : u.pathname;
    return `${u.origin}${safePath}${maskedSearch}`;
  } catch {
    return '***masked-endpoint***';
  }
}

export function signWebhookPayload(bodyStr: string): string {
  return `sha256=${crypto.createHmac('sha256', WEBHOOK_SIGNING_KEY).update(bodyStr).digest('hex')}`;
}

export function buildUrgentAlertText(input: {
  rfqNumber: string;
  factoryName: string;
  partName: string;
  partSku: string;
  quantity: number;
  urgency: 'urgent_24h' | 'breakdown_critical';
  originAreaName: string;
  district: string;
  technicalNotes?: string;
}): string {
  const tag =
    input.urgency === 'breakdown_critical'
      ? 'CRITICAL LINE DOWNTIME RFQ'
      : 'URGENT 24H SPARE PART RFQ';
  const lines = [
    `[INDIQ ${tag}] ${input.rfqNumber}`,
    `Part: ${input.partName} (${input.partSku})`,
    `Qty Needed: ${input.quantity}`,
    `Factory: ${input.factoryName}`,
    `Location: ${input.originAreaName}, ${input.district} (Maharashtra)`,
  ];
  if (input.technicalNotes?.trim()) {
    lines.push(`Specs/Notes: ${input.technicalNotes.trim().slice(0, 180)}`);
  }
  lines.push('Reply with confirmed stock availability & dispatch lead time.');
  return lines.join('\n');
}

export function findNearbyAlertRecipients(options: {
  partId?: string;
  category?: PartCategory;
  originAreaId?: string;
  district?: string;
  radiusKm: number;
  alertText: string;
}): { originAreaName: string; originDistrict: string; recipients: UrgentAlertRecipient[] } {
  const originArea =
    MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.id === options.originAreaId) ??
    MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.district === options.district) ??
    MAHARASHTRA_INDUSTRIAL_AREAS[0];

  const encodedMsg = encodeURIComponent(options.alertText);

  const candidates = INITIAL_DEMO_SUPPLIERS.map((sup) => {
    const distanceKm = haversineDistanceKm(originArea.lat, originArea.lng, sup.lat, sup.lng);
    const hasPartInStock = options.partId
      ? INITIAL_DEMO_INVENTORY.some(
          (i) => i.supplierId === sup.id && i.partId === options.partId && i.quantity > 0
        )
      : false;
    const matchesCategory = options.category
      ? sup.categoriesSupplied.includes(options.category)
      : true;
    const cleanPhone = sup.contactPhone.replace(/[^0-9]/g, '');

    return {
      sup,
      distanceKm,
      hasPartInStock,
      matchesCategory,
      recipient: {
        supplierId: sup.id,
        supplierName: sup.businessName,
        entityType: sup.entityType,
        district: sup.district,
        industrialAreaName: sup.industrialAreaName,
        distanceKm,
        verificationLevel: sup.verificationLevel,
        contactPhone: sup.contactPhone,
        hasPartInStock,
        isSurplusHolder: sup.sharesSurplusInventory,
        whatsappUrl: `https://wa.me/${cleanPhone || '919000000000'}?text=${encodedMsg}`,
        smsUrl: `sms:+${cleanPhone || '919000000000'}?body=${encodedMsg}`,
        isDemo: sup.isDemo,
      } satisfies UrgentAlertRecipient,
    };
  })
    .filter((c) => c.distanceKm <= options.radiusKm && (c.hasPartInStock || c.matchesCategory))
    .sort((a, b) => {
      if (a.hasPartInStock !== b.hasPartInStock) return a.hasPartInStock ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    })
    .slice(0, 10)
    .map((c) => c.recipient);

  return {
    originAreaName: originArea.name,
    originDistrict: originArea.district,
    recipients: candidates,
  };
}

export async function dispatchFreeWebhookAlert(options: {
  channel: UrgentWebhookChannel;
  alertText: string;
  rfqPayload: Record<string, unknown>;
  ntfyTopic?: string;
  callmebotPhone?: string;
  callmebotApiKey?: string;
  textbeltPhone?: string;
  customWebhookUrl?: string;
}): Promise<WebhookDeliveryReceipt> {
  const start = Date.now();
  const receiptId = `wh-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (options.channel === 'direct_links') {
    return {
      id: receiptId,
      channel: 'direct_links',
      targetLabel: 'Direct WhatsApp (wa.me) & SMS Links',
      maskedEndpoint: 'client://wa.me + sms:',
      status: 'ready_for_manual_send',
      latencyMs: Date.now() - start,
      message:
        'Generated zero-cost WhatsApp & SMS dispatch links for every matched Maharashtra supplier.',
      timestamp: new Date().toISOString(),
    };
  }

  try {
    if (options.channel === 'ntfy') {
      const cleanTopic = (options.ntfyTopic ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      if (cleanTopic.length < 3) {
        throw new Error('Provide an ntfy.sh topic name (at least 3 alphanumeric characters).');
      }
      const targetUrl = await validateSafeWebhookUrl(`https://ntfy.sh/${cleanTopic}`);
      const res = await fetch(targetUrl.toString(), {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(6000),
        headers: {
          Title: String(options.rfqPayload.title ?? 'INDIQ Urgent Downtime RFQ')
            .replace(/[\r\n\x00-\x1f]+/g, ' ')
            .trim()
            .slice(0, 160),
          Priority: options.rfqPayload.urgency === 'breakdown_critical' ? 'urgent' : 'high',
          Tags: 'warning,factory,wrench',
          'Content-Type': 'text/plain; charset=utf-8',
        },
        body: options.alertText,
      });

      return {
        id: receiptId,
        channel: 'ntfy',
        targetLabel: `ntfy.sh/${cleanTopic} (Free Push Webhook)`,
        maskedEndpoint: `https://ntfy.sh/${cleanTopic}`,
        status: res.ok ? 'delivered' : 'failed',
        httpStatus: res.status,
        latencyMs: Date.now() - start,
        message: res.ok
          ? `Live push alert delivered to ntfy.sh/${cleanTopic} (HTTP ${res.status}).`
          : `ntfy.sh returned HTTP ${res.status}.`,
        timestamp: new Date().toISOString(),
      };
    }

    if (options.channel === 'callmebot_whatsapp') {
      const phone = (options.callmebotPhone ?? '').replace(/[^0-9+]/g, '');
      const apikey = (options.callmebotApiKey ?? '').trim();
      if (phone.length < 10 || apikey.length < 3) {
        throw new Error('CallMeBot WhatsApp requires recipient phone (with country code, e.g. +91...) and free CallMeBot API key.');
      }
      const endpoint = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(options.alertText)}&apikey=${encodeURIComponent(apikey)}`;
      const targetUrl = await validateSafeWebhookUrl(endpoint);
      const res = await fetch(targetUrl.toString(), {
        method: 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(6000),
      });
      const bodyPreview = (await res.text()).slice(0, 140).replace(/<[^>]*>/g, '').trim();

      return {
        id: receiptId,
        channel: 'callmebot_whatsapp',
        targetLabel: `CallMeBot Free WhatsApp (${phone.slice(0, 4)}***${phone.slice(-3)})`,
        maskedEndpoint: maskEndpoint(endpoint),
        status: res.ok ? 'delivered' : 'failed',
        httpStatus: res.status,
        latencyMs: Date.now() - start,
        message: res.ok
          ? `WhatsApp alert queued via CallMeBot (${bodyPreview || `HTTP ${res.status}`}).`
          : `CallMeBot returned HTTP ${res.status}: ${bodyPreview}`,
        timestamp: new Date().toISOString(),
      };
    }

    if (options.channel === 'textbelt_sms') {
      const phone = (options.textbeltPhone ?? '').replace(/[^0-9+]/g, '');
      if (phone.length < 10) {
        throw new Error('TextBelt Free SMS requires a valid phone number (e.g. +9198XXXXXXXX).');
      }
      const targetUrl = await validateSafeWebhookUrl('https://textbelt.com/text');
      const res = await fetch(targetUrl.toString(), {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(6000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone,
          message: options.alertText.slice(0, 300),
          key: 'textbelt',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        quotaRemaining?: number;
      };
      const ok = res.ok && Boolean(json.success);

      return {
        id: receiptId,
        channel: 'textbelt_sms',
        targetLabel: `TextBelt Free SMS (${phone.slice(0, 4)}***${phone.slice(-3)})`,
        maskedEndpoint: 'https://textbelt.com/text',
        status: ok ? 'delivered' : 'failed',
        httpStatus: res.status,
        latencyMs: Date.now() - start,
        message: ok
          ? `SMS sent via TextBelt free tier (quota remaining: ${json.quotaRemaining ?? 0}).`
          : json.error || `TextBelt returned HTTP ${res.status} (free tier allows 1 SMS/day per IP).`,
        timestamp: new Date().toISOString(),
      };
    }

    if (options.channel === 'custom_webhook') {
      const rawUrl = (options.customWebhookUrl ?? '').trim();
      const targetUrl = await validateSafeWebhookUrl(rawUrl);
      const host = targetUrl.hostname.toLowerCase();

      const bodyObject =
        host.includes('discord')
          ? { content: `**INDIQ Urgent Procurement Alert**\n\`\`\`\n${options.alertText}\n\`\`\`` }
          : host.includes('slack')
            ? { text: `*INDIQ Urgent Procurement Alert*\n\`\`\`${options.alertText}\`\`\`` }
            : {
                event: 'indiq.rfq.urgent_breakdown',
                sentAt: new Date().toISOString(),
                message: options.alertText,
                payload: options.rfqPayload,
              };

      const bodyStr = JSON.stringify(bodyObject);
      const signature = signWebhookPayload(bodyStr);

      const res = await fetch(targetUrl.toString(), {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(6000),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'INDIQ-Urgent-Webhook/1.0',
          'X-INDIQ-Event': 'indiq.rfq.urgent_breakdown',
          'X-INDIQ-Signature-256': signature,
        },
        body: bodyStr,
      });

      return {
        id: receiptId,
        channel: 'custom_webhook',
        targetLabel: `HTTPS Webhook (${host})`,
        maskedEndpoint: maskEndpoint(rawUrl),
        status: res.ok ? 'delivered' : 'failed',
        httpStatus: res.status,
        latencyMs: Date.now() - start,
        message: res.ok
          ? `Signed webhook payload delivered to ${host} (HTTP ${res.status}).`
          : `Webhook endpoint returned HTTP ${res.status}.`,
        timestamp: new Date().toISOString(),
        signaturePreview: `${signature.slice(0, 18)}...`,
      };
    }

    throw new Error('Unsupported alert channel.');
  } catch (err) {
    return {
      id: receiptId,
      channel: options.channel,
      targetLabel: options.channel,
      maskedEndpoint: options.customWebhookUrl ? maskEndpoint(options.customWebhookUrl) : options.channel,
      status: 'failed',
      latencyMs: Date.now() - start,
      message: err instanceof Error ? err.message : 'Webhook dispatch failed.',
      timestamp: new Date().toISOString(),
    };
  }
}
