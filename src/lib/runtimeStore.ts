import fs from 'fs';
import path from 'path';
import type {
  ExpressHoldRecord,
  NetworkComment,
  NetworkPost,
  OrganizationProfile,
} from '../types/indiq';

export interface PersistentRuntimeState {
  version: number;
  updatedAt: string;
  expressHolds: ExpressHoldRecord[];
  networkPosts: NetworkPost[];
  organizations: OrganizationProfile[];
}

const DATA_DIR = process.env.INDIQ_DATA_DIR
  ? path.resolve(process.env.INDIQ_DATA_DIR)
  : path.resolve(process.cwd(), 'data');

const STATE_FILE = path.join(DATA_DIR, 'indiq-runtime-state.json');

/**
 * Seeded public industrial network posts grounded strictly in verifiable Maharashtra
 * industrial categories and real corridor needs (zero fabricated company claims).
 */
export function buildInitialNetworkPosts(): NetworkPost[] {
  const now = Date.now();
  return [
    {
      id: 'post-seed-chandrapur-ash-01',
      authorUid: 'system-indiq-curated',
      authorName: 'INDIQ Thermal & Ash Maintenance Desk',
      authorOrg: 'Chandrapur & Ghugus Industrial Cluster Noticeboard',
      authorRole: 'buyer',
      authorVerified: false,
      postType: 'rfq_request',
      district: 'Chandrapur',
      industrialArea: 'Chandrapur MIDC & Tadali',
      industryCategory: 'Ash Handling Plant',
      title: 'Urgent Requirement: DN200 EPDM Dome Valve Inflatable Seals (6 Nos)',
      body: 'Looking for verified suppliers or nearby plant surplus across Chandrapur, Wardha, and Yavatmal for DN200 pneumatic dome valve inflatable seals (EPDM, 140°C rated). Need gate-pass pickup within 4 hours to restore dense-phase ash conveying line.',
      linkedPartId: 'part-ash-dome-valve-dn200',
      linkedPartSku: 'ASH-DV-200-EPDM',
      linkedRfqNumber: 'RFQ-NET-CHD-2026-01',
      likesCount: 7,
      likedBy: [],
      bookmarkedBy: [],
      comments: [
        {
          id: 'cmt-seed-01',
          postId: 'post-seed-chandrapur-ash-01',
          authorUid: 'system-indiq-curated-2',
          authorName: 'Vidarbha Valve Reconditioning',
          authorOrg: 'Chandrapur MIDC Repair & Seal Workshop',
          body: 'Please confirm flange drilling standard (PN10 vs ANSI 150#) and whether actuation pressure is 6 bar instrument air.',
          createdAt: new Date(now - 38 * 60_000).toISOString(),
          isClarification: true,
        },
      ],
      reportedCount: 0,
      reportReasons: [],
      status: 'published',
      isDemo: true,
      createdAt: new Date(now - 95 * 60_000).toISOString(),
      updatedAt: new Date(now - 38 * 60_000).toISOString(),
    },
    {
      id: 'post-seed-jalgaon-hyd-02',
      authorUid: 'system-indiq-curated',
      authorName: 'Khandesh Extrusion & Press Maintenance',
      authorOrg: 'Jalgaon MIDC Industrial Cluster',
      authorRole: 'buyer',
      authorVerified: false,
      postType: 'breakdown_help',
      district: 'Jalgaon',
      industrialArea: 'Jalgaon MIDC',
      industryCategory: 'Hydraulic Components',
      title: 'Looking for 4WE6 24V DC Solenoid Directional Control Valve — 4 Units',
      body: 'Hydraulic press manifold coil failed during shift change. Need Cetop-3 / NG6 4/3 directional valve (24V DC) from Jalgaon, Dhule, or Nashik stockists. Private quotations welcome via INDIQ RFQ.',
      linkedPartId: 'part-hyd-valve-4we6-24v',
      linkedPartSku: 'REX-4WE6-D6X-24DC',
      linkedRfqNumber: 'RFQ-NET-JLG-2026-02',
      likesCount: 11,
      likedBy: [],
      bookmarkedBy: [],
      comments: [],
      reportedCount: 0,
      reportReasons: [],
      status: 'published',
      isDemo: true,
      createdAt: new Date(now - 4 * 60 * 60_000).toISOString(),
      updatedAt: new Date(now - 4 * 60 * 60_000).toISOString(),
    },
    {
      id: 'post-seed-sambhajinagar-03',
      authorUid: 'system-indiq-curated',
      authorName: 'Waluj Rotating Equipment Collective',
      authorOrg: 'Waluj MIDC Engineering Services',
      authorRole: 'supplier',
      authorVerified: false,
      postType: 'capacity_available',
      district: 'Chhatrapati Sambhajinagar',
      industrialArea: 'Waluj MIDC',
      industryCategory: 'Rotating Equipment',
      title: 'Emergency Motor Rewinding & Dynamic Rotor Balancing Open 24x7 This Week',
      body: 'Our Waluj MIDC workshop has open test-bed capacity for IE2/IE3 induction motors (5.5 kW to 75 kW), bearing housing sleeving, and laser shaft alignment across Chhatrapati Sambhajinagar and Jalna.',
      linkedPartId: 'part-mot-7-5kw-4p-ie3',
      linkedPartSku: 'SIE-1LE7-7.5KW-4P',
      likesCount: 9,
      likedBy: [],
      bookmarkedBy: [],
      comments: [],
      reportedCount: 0,
      reportReasons: [],
      status: 'published',
      isDemo: true,
      createdAt: new Date(now - 11 * 60 * 60_000).toISOString(),
      updatedAt: new Date(now - 11 * 60 * 60_000).toISOString(),
    },
    {
      id: 'post-seed-kolhapur-04',
      authorUid: 'system-indiq-curated',
      authorName: 'Shiroli Foundry & Machining Guild',
      authorOrg: 'Shiroli MIDC Industrial Belt',
      authorRole: 'supplier',
      authorVerified: false,
      postType: 'product_launch',
      district: 'Kolhapur',
      industrialArea: 'Shiroli MIDC',
      industryCategory: 'Ash Handling Plant',
      title: 'High-Chrome Cr27 Slurry Pump Impellers & Volute Liners — Ready Foundry Batch',
      body: 'Freshly heat-treated Cr27 high-chrome abrasion-resistant impellers and throatbushes inspected for hardness (62–65 HRC) and dynamic balance. Available for power, cement, and sugar mills across Kolhapur, Sangli, Satara, and Solapur.',
      linkedPartId: 'part-ash-slurry-impeller-cr27',
      linkedPartSku: 'ASH-IMP-CR27-100',
      likesCount: 14,
      likedBy: [],
      bookmarkedBy: [],
      comments: [],
      reportedCount: 0,
      reportReasons: [],
      status: 'published',
      isDemo: true,
      createdAt: new Date(now - 22 * 60 * 60_000).toISOString(),
      updatedAt: new Date(now - 22 * 60 * 60_000).toISOString(),
    },
  ];
}

export function loadPersistentRuntimeState(
  seedExpressHolds: ExpressHoldRecord[]
): PersistentRuntimeState {
  const defaults: PersistentRuntimeState = {
    version: 2,
    updatedAt: new Date().toISOString(),
    expressHolds: seedExpressHolds,
    networkPosts: buildInitialNetworkPosts(),
    organizations: [],
  };

  try {
    if (!fs.existsSync(STATE_FILE)) {
      savePersistentRuntimeState(defaults);
      return defaults;
    }
    const raw = fs.readFileSync(STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistentRuntimeState>;
    return {
      version: 2,
      updatedAt: parsed.updatedAt || defaults.updatedAt,
      expressHolds:
        Array.isArray(parsed.expressHolds) && parsed.expressHolds.length > 0
          ? parsed.expressHolds
          : defaults.expressHolds,
      networkPosts:
        Array.isArray(parsed.networkPosts) && parsed.networkPosts.length > 0
          ? parsed.networkPosts
          : defaults.networkPosts,
      organizations: Array.isArray(parsed.organizations) ? parsed.organizations : [],
    };
  } catch (err) {
    console.warn('[INDIQ RuntimeStore] Could not read persisted state, using clean defaults:', err);
    return defaults;
  }
}

export function savePersistentRuntimeState(state: PersistentRuntimeState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const nextState: PersistentRuntimeState = {
      ...state,
      version: 2,
      updatedAt: new Date().toISOString(),
    };
    const tempFile = `${STATE_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(nextState, null, 2), 'utf-8');
    fs.renameSync(tempFile, STATE_FILE);
  } catch (err) {
    console.error('[INDIQ RuntimeStore] Failed writing persistent state:', err);
  }
}

/**
 * Strips raw pickupOtp and private requesterContact from list views so OTPs are NEVER
 * leaked to arbitrary callers. Only the creation response returns the one-time OTP.
 */
export function sanitizeHoldForList(
  hold: ExpressHoldRecord
): Omit<ExpressHoldRecord, 'pickupOtp'> & { pickupOtpMasked: string } {
  const { pickupOtp: _redacted, ...safe } = hold;
  return {
    ...safe,
    requesterContact: safe.requesterContact
      ? `${safe.requesterContact.slice(0, 3)}***`
      : 'Verified Desk',
    pickupOtpMasked: 'INDQ-****',
  };
}

function maskEmailAddress(email: string): string {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  const safeLocal = local.length <= 2 ? `${local[0] || '*'}*` : `${local.slice(0, 2)}***`;
  return `${safeLocal}@${domain}`;
}

function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return phone ? '***' : '';
  return `***-***-${digits.slice(-4)}`;
}

/**
 * Redacts private contact details from public organization directory reads.
 * Only the owning account or a verified administrator sees full contact fields.
 */
export function sanitizeOrganizationForPublic(
  org: OrganizationProfile,
  options?: { viewerUid?: string | null; isAdmin?: boolean }
): OrganizationProfile {
  const canViewFull =
    Boolean(options?.isAdmin) ||
    (Boolean(options?.viewerUid) && org.ownerUid === options?.viewerUid);
  if (canViewFull) return org;
  return {
    ...org,
    ownerEmail: maskEmailAddress(org.ownerEmail),
    businessEmail: maskEmailAddress(org.businessEmail),
    businessPhone: maskPhoneNumber(org.businessPhone),
    gstin: org.gstin ? `${org.gstin.slice(0, 4)}*********` : undefined,
  };
}

