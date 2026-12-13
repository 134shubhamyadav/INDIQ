import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { extractText } from 'unpdf';
import { z } from 'zod';
import { INITIAL_CATALOG_PARTS } from './src/data/catalogParts.ts';
import { INITIAL_DEMO_INVENTORY, INITIAL_DEMO_SUPPLIERS } from './src/data/demoSuppliersAndInventory.ts';
import { MAHARASHTRA_INDUSTRIAL_AREAS } from './src/data/maharashtraAreas.ts';
import {
  buildInitialDistrictProgress,
  MAHARASHTRA_36_DISTRICTS,
} from './src/data/maharashtraDistrictsMaster.ts';
import {
  INITIAL_DISTRICT_IMPORT_JOBS,
  INITIAL_DUPLICATE_REVIEW_QUEUE,
  INITIAL_PUNE_VERIFIED_COMPANIES,
} from './src/data/puneVerifiedCompanies.ts';
import {
  INITIAL_THANE_DUPLICATE_QUEUE,
  INITIAL_THANE_IMPORT_JOB,
  INITIAL_THANE_VERIFIED_COMPANIES,
} from './src/data/thaneVerifiedCompanies.ts';
import {
  INITIAL_MUMBAI_CITY_VERIFIED_COMPANIES,
  INITIAL_MUMBAI_DUPLICATE_QUEUE,
  INITIAL_MUMBAI_IMPORT_JOBS,
  INITIAL_MUMBAI_SUBURBAN_VERIFIED_COMPANIES,
} from './src/data/mumbaiVerifiedCompanies.ts';
import {
  INITIAL_NASHIK_RAIGAD_DUPLICATE_QUEUE,
  INITIAL_NASHIK_RAIGAD_IMPORT_JOBS,
  INITIAL_NASHIK_VERIFIED_COMPANIES,
  INITIAL_RAIGAD_VERIFIED_COMPANIES,
} from './src/data/nashikRaigadVerifiedCompanies.ts';
import {
  INITIAL_KOLHAPUR_VERIFIED_COMPANIES,
  INITIAL_NAGPUR_KOLHAPUR_DUPLICATE_QUEUE,
  INITIAL_NAGPUR_KOLHAPUR_IMPORT_JOBS,
  INITIAL_NAGPUR_VERIFIED_COMPANIES,
} from './src/data/nagpurKolhapurVerifiedCompanies.ts';
import {
  INITIAL_PALGHAR_VERIFIED_COMPANIES,
  INITIAL_SAMBHAJINAGAR_PALGHAR_DUPLICATE_QUEUE,
  INITIAL_SAMBHAJINAGAR_PALGHAR_IMPORT_JOBS,
  INITIAL_SAMBHAJINAGAR_VERIFIED_COMPANIES,
} from './src/data/sambhajinagarPalgharVerifiedCompanies.ts';
import {
  INITIAL_AHILYANAGAR_SOLAPUR_DUPLICATE_QUEUE,
  INITIAL_AHILYANAGAR_SOLAPUR_IMPORT_JOBS,
  INITIAL_AHILYANAGAR_VERIFIED_COMPANIES,
  INITIAL_SOLAPUR_VERIFIED_COMPANIES,
} from './src/data/ahilyanagarSolapurVerifiedCompanies.ts';
import {
  INITIAL_AMRAVATI_VERIFIED_COMPANIES,
  INITIAL_BATCH_A_DUPLICATE_QUEUE,
  INITIAL_BATCH_A_IMPORT_JOBS,
  INITIAL_JALGAON_VERIFIED_COMPANIES,
  INITIAL_SANGLI_VERIFIED_COMPANIES,
  INITIAL_SATARA_VERIFIED_COMPANIES,
} from './src/data/batchA_SangliSataraJalgaonAmravati.ts';
import {
  INITIAL_BATCH_B_DUPLICATE_QUEUE,
  INITIAL_BATCH_B_IMPORT_JOBS,
  INITIAL_JALNA_VERIFIED_COMPANIES,
  INITIAL_LATUR_VERIFIED_COMPANIES,
  INITIAL_NANDED_VERIFIED_COMPANIES,
  INITIAL_YAVATMAL_VERIFIED_COMPANIES,
} from './src/data/batchB_NandedLaturJalnaYavatmal.ts';
import {
  INITIAL_AKOLA_VERIFIED_COMPANIES,
  INITIAL_BATCH_C_DUPLICATE_QUEUE,
  INITIAL_BATCH_C_IMPORT_JOBS,
  INITIAL_CHANDRAPUR_VERIFIED_COMPANIES,
  INITIAL_DHULE_VERIFIED_COMPANIES,
  INITIAL_WARDHA_VERIFIED_COMPANIES,
} from './src/data/batchC_AkolaDhuleWardhaChandrapur.ts';
import {
  INITIAL_BATCH_D_DUPLICATE_QUEUE,
  INITIAL_BATCH_D_IMPORT_JOBS,
  INITIAL_BEED_VERIFIED_COMPANIES,
  INITIAL_DHARASHIV_VERIFIED_COMPANIES,
  INITIAL_PARBHANI_VERIFIED_COMPANIES,
  INITIAL_RATNAGIRI_VERIFIED_COMPANIES,
} from './src/data/batchD_BeedDharashivParbhaniRatnagiri.ts';
import {
  INITIAL_BATCH_E_DUPLICATE_QUEUE,
  INITIAL_BATCH_E_IMPORT_JOBS,
  INITIAL_BHANDARA_VERIFIED_COMPANIES,
  INITIAL_GONDIA_VERIFIED_COMPANIES,
  INITIAL_SINDHUDURG_VERIFIED_COMPANIES,
  INITIAL_WASHIM_VERIFIED_COMPANIES,
} from './src/data/batchE_SindhudurgBhandaraGondiaWashim.ts';
import {
  INITIAL_BATCH_F_DUPLICATE_QUEUE,
  INITIAL_BATCH_F_IMPORT_JOBS,
  INITIAL_BULDHANA_VERIFIED_COMPANIES,
  INITIAL_GADCHIROLI_VERIFIED_COMPANIES,
  INITIAL_HINGOLI_VERIFIED_COMPANIES,
  INITIAL_NANDURBAR_VERIFIED_COMPANIES,
} from './src/data/batchF_HingoliNandurbarGadchiroliBuldhana.ts';
import {
  computeMaharashtraOverview,
  computeMaharashtraQualitySummary,
  exportCompaniesToCsv,
  generateDistrictCompletionReport,
  parseDistrictCsvRows,
  runIdempotentDistrictImport,
} from './src/lib/districtResearchEngine.ts';
import { MIDC_INDUSTRIAL_AREAS_REGISTRY } from './src/data/midcIndustrialAreasRegistry.ts';
import {
  MAHARASHTRA_UDYAM_AGGREGATES,
  parseOfficialUdyamCsv,
} from './src/data/maharashtraUdyamAggregates.ts';
import { buildCompanyCorrectionAuditSummary } from './src/data/companyCorrectionAuditTrail.ts';
import {
  compareCatalogParts,
  parseQueryDeterministically,
  runMultiStagePartMatching,
} from './src/lib/matchingEngine.ts';
import {
  extractSpecsDeterministically,
  normalizeCategoryValue,
} from './src/lib/specParser.ts';
import {
  buildUrgentAlertText,
  dispatchFreeWebhookAlert,
  findNearbyAlertRecipients,
} from './src/lib/webhookDispatcher.ts';
import {
  matchDraftLineToCatalog,
  parseMessyInventoryText,
} from './src/lib/messyInventoryParser.ts';
import type {
  ExpressHoldRecord,
  ExpressHoldStatus,
  ExtractedSpecProfile,
  MessyInventoryDraftItem,
  PartCategory,
  UrgentWebhookChannel,
} from './src/types/indiq.ts';
import { ALL_PART_CATEGORIES } from './src/types/indiq.ts';
import type {
  DistrictImportJob,
  DistrictResearchProgress,
  DistrictResearchStatus,
  DistrictUdyamAggregateRecord,
  DuplicateReviewItem,
  IndustrialCompanyRecord,
  IndustrialVerificationLevel,
} from './src/types/maharashtraDb.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

// Baseline HTTP security headers (iframe-safe: omits X-Frame-Options so preview embedding works)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  next();
});

// Bounded in-memory rate limiters with automatic expired-entry pruning
function createRateLimiter(options: { windowMs: number; maxRequests: number; message: string; maxKeys?: number }) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const maxKeys = options.maxKeys ?? 5000;

  const pruneExpired = (now: number) => {
    for (const [key, entry] of buckets.entries()) {
      if (now > entry.resetAt) buckets.delete(key);
    }
    if (buckets.size > maxKeys) {
      const overflow = buckets.size - maxKeys;
      let removed = 0;
      for (const key of buckets.keys()) {
        buckets.delete(key);
        removed += 1;
        if (removed >= overflow) break;
      }
    }
  };

  const timer = setInterval(() => pruneExpired(Date.now()), Math.max(60_000, options.windowMs));
  timer.unref();

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    if (buckets.size > maxKeys) pruneExpired(now);
    const bucket = buckets.get(ip);
    if (!bucket || now > bucket.resetAt) {
      buckets.set(ip, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }
    if (bucket.count >= options.maxRequests) {
      res.status(429).json({ error: options.message });
      return;
    }
    bucket.count += 1;
    next();
  };
}

const apiRateLimit = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 120,
  message: 'Rate limit exceeded. Please wait a minute and retry.',
});

const broadcastRateLimit = createRateLimiter({
  windowMs: 10 * 60_000,
  maxRequests: 15,
  message: 'Too many outbound urgent alert broadcasts from this IP. Please wait before retrying.',
});

app.use('/api', apiRateLimit);

// Server-side Gemini client (optional enhancement; core engine works 100% locally)
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai =
  geminiApiKey && geminiApiKey !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;

const MatchRequestSchema = z.object({
  query: z.string().max(400).default(''),
  category: z.string().max(80).optional(),
  district: z.string().max(80).optional(),
  originLat: z.number().min(-90).max(90).optional(),
  originLng: z.number().min(-180).max(180).optional(),
  useAiParsing: z.boolean().optional().default(true),
  maxResults: z.number().int().min(1).max(50).optional().default(24),
});

const CompareRequestSchema = z.object({
  partIds: z.array(z.string().max(128)).min(2).max(4),
});

const CsvParseSchema = z.object({
  csvText: z.string().min(5).max(120_000),
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'indiq-api',
    catalogCount: INITIAL_CATALOG_PARTS.length,
    industrialAreaCount: MAHARASHTRA_INDUSTRIAL_AREAS.length,
    aiParsingAvailable: Boolean(ai),
  });
});

app.get('/api/industrial-areas', (_req, res) => {
  res.json({ areas: MAHARASHTRA_INDUSTRIAL_AREAS });
});

app.post('/api/parts/match', async (req, res) => {
  const parsed = MatchRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid search payload', details: parsed.error.flatten() });
    return;
  }

  const { query, category, district, originLat, originLng, useAiParsing, maxResults } = parsed.data;
  const baseIntent = parseQueryDeterministically(query);

  let aiOverride: Partial<typeof baseIntent> | undefined;

  // Optional Gemini structured query extraction — STRICTLY never invents specs or overrides catalog truth
  if (ai && useAiParsing && query.trim().length >= 5) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Extract structured industrial spare-part search parameters from this Maharashtra factory maintenance request: "${query}".
Only extract fields explicitly stated or unambiguously implied in standard industrial terminology. Never invent dimensions, part numbers, or compatibility guarantees.`,
        config: {
          systemInstruction:
            'You are an industrial maintenance query parser for Maharashtra manufacturing plants. Return concise JSON matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                description: `One of: ${ALL_PART_CATEGORIES.join(', ')} or empty string if unclear.`,
              },
              mpnOrSku: {
                type: Type.STRING,
                description: 'Part number or SKU code if mentioned, else empty string.',
              },
              innerDiameterMm: { type: Type.NUMBER, description: 'Bore/ID in mm if stated, else 0.' },
              outerDiameterMm: { type: Type.NUMBER, description: 'OD in mm if stated, else 0.' },
              widthMm: { type: Type.NUMBER, description: 'Width in mm if stated, else 0.' },
              sealType: { type: Type.STRING, description: 'Seal or shield code (e.g., 2RS, ZZ, Viton) if stated, else empty.' },
              clearance: { type: Type.STRING, description: 'Bearing clearance (CN, C3) if stated, else empty.' },
              maharashtraLocation: { type: Type.STRING, description: 'Maharashtra city or MIDC name if mentioned, else empty.' },
              urgent: { type: Type.BOOLEAN, description: 'True if machine breakdown or urgent need is expressed.' },
              conciseSummary: { type: Type.STRING, description: 'One-sentence factual summary of the parsed search criteria.' },
            },
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (rawText) {
        const extracted = JSON.parse(rawText) as {
          category?: string;
          mpnOrSku?: string;
          innerDiameterMm?: number;
          outerDiameterMm?: number;
          widthMm?: number;
          sealType?: string;
          clearance?: string;
          maharashtraLocation?: string;
          urgent?: boolean;
          conciseSummary?: string;
        };

        const validCat = ALL_PART_CATEGORIES.includes(extracted.category as PartCategory)
          ? (extracted.category as PartCategory)
          : baseIntent.detectedCategory;

        const aiDims =
          extracted.innerDiameterMm && extracted.innerDiameterMm > 0
            ? {
                id: extracted.innerDiameterMm,
                od: extracted.outerDiameterMm && extracted.outerDiameterMm > 0 ? extracted.outerDiameterMm : baseIntent.detectedDimensionsMm?.od,
                width: extracted.widthMm && extracted.widthMm > 0 ? extracted.widthMm : baseIntent.detectedDimensionsMm?.width,
              }
            : baseIntent.detectedDimensionsMm;

        let aiLoc = baseIntent.detectedLocation;
        if (!aiLoc && extracted.maharashtraLocation) {
          const locLower = extracted.maharashtraLocation.toLowerCase();
          const matchedArea = MAHARASHTRA_INDUSTRIAL_AREAS.find(
            (a) =>
              a.city.toLowerCase().includes(locLower) ||
              a.district.toLowerCase().includes(locLower) ||
              a.name.toLowerCase().includes(locLower)
          );
          if (matchedArea) {
            aiLoc = { label: `${matchedArea.name} (${matchedArea.district})`, lat: matchedArea.lat, lng: matchedArea.lng };
          }
        }

        const extraSpecs: Record<string, string> = {};
        if (extracted.sealType) extraSpecs.sealType = extracted.sealType;
        if (extracted.clearance) extraSpecs.clearance = extracted.clearance;

        aiOverride = {
          detectedCategory: validCat,
          detectedMpnOrSku: extracted.mpnOrSku || baseIntent.detectedMpnOrSku,
          detectedDimensionsMm: aiDims,
          detectedLocation: aiLoc,
          detectedUrgency: Boolean(extracted.urgent || baseIntent.detectedUrgency),
          detectedSpecs: extraSpecs,
          aiEnhanced: true,
          aiNote:
            extracted.conciseSummary ||
            'Enhanced with structured technical query parsing + deterministic catalog compatibility validation.',
        };
      }
    } catch (err) {
      console.error('Gemini query parsing fallback to local engine:', err);
      // Graceful fallback: local deterministic matcher runs cleanly without fabricating AI output
    }
  }

  const output = runMultiStagePartMatching({
    query,
    categoryFilter: (category as PartCategory | 'All') || 'All',
    districtFilter: district || 'All',
    originLat,
    originLng,
    parts: INITIAL_CATALOG_PARTS,
    suppliers: INITIAL_DEMO_SUPPLIERS,
    inventory: INITIAL_DEMO_INVENTORY,
    parsedIntentOverride: aiOverride,
    maxResults,
  });

  res.json(output);
});

app.post('/api/parts/compare', (req, res) => {
  const parsed = CompareRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Select between 2 and 4 valid part IDs to compare.' });
    return;
  }
  const selected = parsed.data.partIds
    .map((id) => INITIAL_CATALOG_PARTS.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (selected.length < 2) {
    res.status(404).json({ error: 'At least two matching catalog parts are required.' });
    return;
  }
  res.json(compareCatalogParts(selected));
});

app.post('/api/inventory/parse-csv', (req, res) => {
  const parsed = CsvParseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid CSV payload.' });
    return;
  }

  const lines = parsed.data.csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    res.status(400).json({ error: 'CSV must contain a header row and at least one inventory row.' });
    return;
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const skuIdx = headers.findIndex((h) => h === 'sku' || h === 'part_sku' || h === 'mpn');
  const qtyIdx = headers.findIndex((h) => h === 'quantity' || h === 'qty' || h === 'stock');
  const priceIdx = headers.findIndex((h) => h === 'price' || h === 'unit_price_inr' || h === 'unitpriceinr');
  const moqIdx = headers.findIndex((h) => h === 'moq');
  const leadIdx = headers.findIndex((h) => h === 'lead_time_hours' || h === 'leadtimehours' || h === 'lead_hours');
  const surplusIdx = headers.findIndex((h) => h === 'is_surplus' || h === 'surplus');
  const statusIdx = headers.findIndex((h) => h === 'status');
  const districtIdx = headers.findIndex((h) => h === 'district');
  const areaIdx = headers.findIndex((h) => h === 'industrial_area' || h === 'industrialarea');

  if (skuIdx === -1 || qtyIdx === -1 || priceIdx === -1) {
    res.status(400).json({
      error: 'CSV header must include columns: sku (or mpn), quantity (or qty), and price (or unit_price_inr).',
    });
    return;
  }

  const ALLOWED_STATUSES = new Set([
    'in_stock',
    'low_stock',
    'out_of_stock',
    'on_request',
    'availability_unknown',
  ]);

  const validRows: Array<{
    partId: string;
    partSku: string;
    partName: string;
    category: PartCategory;
    quantity: number;
    unitPriceInr: number;
    moq: number;
    leadTimeHours: number;
    status: string;
    isSurplus: boolean;
    district: string;
    industrialAreaName: string;
  }> = [];
  const errors: string[] = [];

  for (let i = 1; i < Math.min(lines.length, 51); i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const skuOrMpn = (cols[skuIdx] ?? '').toLowerCase();
    const qty = Number(cols[qtyIdx]);
    const price = Number(cols[priceIdx]);
    const moq = moqIdx >= 0 && cols[moqIdx] ? Math.max(1, Number(cols[moqIdx])) : 1;
    const lead = leadIdx >= 0 && cols[leadIdx] ? Math.max(1, Number(cols[leadIdx])) : 12;
    const isSurplus = surplusIdx >= 0 ? cols[surplusIdx]?.toLowerCase() === 'true' : false;
    const rawStatus = statusIdx >= 0 ? (cols[statusIdx] ?? '').toLowerCase() : '';
    const status = ALLOWED_STATUSES.has(rawStatus)
      ? rawStatus
      : qty > 0
        ? 'in_stock'
        : 'out_of_stock';
    const district = districtIdx >= 0 && cols[districtIdx] ? cols[districtIdx] : 'Pune';
    const industrialAreaName =
      areaIdx >= 0 && cols[areaIdx] ? cols[areaIdx] : `${district} MIDC Industrial Belt`;

    const matchedPart = INITIAL_CATALOG_PARTS.find(
      (p) =>
        p.sku.toLowerCase() === skuOrMpn ||
        p.mpn.toLowerCase() === skuOrMpn ||
        p.altMpns.some((a) => a.toLowerCase() === skuOrMpn)
    );

    if (!matchedPart) {
      errors.push(`Row ${i + 1}: SKU/MPN "${cols[skuIdx]}" not found in INDIQ catalog.`);
      continue;
    }
    if (Number.isNaN(qty) || qty < 0 || Number.isNaN(price) || price < 0) {
      errors.push(`Row ${i + 1}: Invalid numeric quantity or unit price.`);
      continue;
    }

    validRows.push({
      partId: matchedPart.id,
      partSku: matchedPart.sku,
      partName: matchedPart.name,
      category: matchedPart.category,
      quantity: Math.round(qty),
      unitPriceInr: Math.round(price),
      moq: Number.isNaN(moq) ? 1 : Math.round(moq),
      leadTimeHours: Number.isNaN(lead) ? 12 : Math.round(lead),
      status,
      isSurplus,
      district,
      industrialAreaName,
    });
  }

  res.json({ validRows, errors, totalProcessed: Math.min(lines.length - 1, 50) });
});

const SpecParseRequestSchema = z.object({
  text: z.string().max(20000).optional(),
  pdfBase64: z.string().max(5_600_000).optional(),
  fileName: z.string().max(180).optional(),
  district: z.string().max(80).optional(),
  maxResults: z.number().int().min(1).max(30).default(12),
});

app.post('/api/specs/parse', async (req, res) => {
  const parsed = SpecParseRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid specification parser input payload.' });
    return;
  }

  const { text, pdfBase64, fileName, district, maxResults } = parsed.data;
  const trimmedText = (text ?? '').trim();

  if (!trimmedText && !pdfBase64) {
    res.status(400).json({ error: 'Provide messy component notes or upload a PDF datasheet.' });
    return;
  }

  let extractedPdfText = '';
  let cleanPdfBase64: string | null = null;

  if (pdfBase64) {
    cleanPdfBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/i, '').trim();
    const pdfBuf = Buffer.from(cleanPdfBase64, 'base64');
    if (pdfBuf.byteLength > 4 * 1024 * 1024) {
      res.status(413).json({ error: 'PDF datasheet exceeds 4 MB free upload limit.' });
      return;
    }
    if (pdfBuf.byteLength < 5 || pdfBuf.subarray(0, 5).toString('ascii') !== '%PDF-') {
      res.status(400).json({ error: 'Uploaded file is not a valid PDF document.' });
      return;
    }

    try {
      const pdfResult = await extractText(new Uint8Array(pdfBuf), { mergePages: true });
      extractedPdfText = String(pdfResult.text ?? '');
    } catch (pdfErr) {
      console.warn('Local unpdf extraction warning (will still attempt multimodal parse if available):', pdfErr);
    }
  }

  const combinedSourceText = [trimmedText, extractedPdfText].filter(Boolean).join('\n').trim();
  const baseProfile = extractSpecsDeterministically(
    combinedSourceText || fileName || 'industrial component datasheet',
    cleanPdfBase64 ? 'pdf' : 'text'
  );

  let finalProfile: ExtractedSpecProfile = baseProfile;

  // Use server-side free-tier Gemini 4 Hydrogen for high-accuracy structured PDF & messy-note parsing
  if (ai) {
    try {
      const instruction = `You are an industrial maintenance & mechanical specification parser for INDIQ (Maharashtra B2B spare parts).
Extract ONLY specifications explicitly present in the provided PDF datasheet or technician notes.
NEVER invent dimensions, tolerances, materials, or part numbers that are not explicitly stated.
Valid categories: ${ALL_PART_CATEGORIES.join(', ')}.`;

      const contentParts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = [];

      if (cleanPdfBase64) {
        contentParts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: cleanPdfBase64,
          },
        });
      }

      contentParts.push({
        text: trimmedText
          ? `Technician notes / context:\n${trimmedText}\n\nExtract structured industrial spare-part specifications.`
          : `Extract structured industrial spare-part specifications from this PDF datasheet (${fileName ?? 'datasheet.pdf'}).`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: contentParts },
        config: {
          systemInstruction: instruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              partName: { type: Type.STRING },
              category: { type: Type.STRING },
              manufacturer: { type: Type.STRING },
              mpn: { type: Type.STRING },
              altMpns: { type: Type.ARRAY, items: { type: Type.STRING } },
              innerDiameterMm: { type: Type.NUMBER },
              outerDiameterMm: { type: Type.NUMBER },
              widthMm: { type: Type.NUMBER },
              lengthMm: { type: Type.NUMBER },
              sealType: { type: Type.STRING },
              clearance: { type: Type.STRING },
              material: { type: Type.STRING },
              powerKw: { type: Type.STRING },
              voltage: { type: Type.STRING },
              pressureBar: { type: Type.STRING },
              speedRpm: { type: Type.STRING },
              ratio: { type: Type.STRING },
              threadOrPort: { type: Type.STRING },
              maharashtraLocation: { type: Type.STRING },
              urgent: { type: Type.BOOLEAN },
              summary: { type: Type.STRING },
              warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });

      const rawJson = response.text?.trim();
      if (rawJson) {
        const aiData = JSON.parse(rawJson) as {
          partName?: string;
          category?: string;
          manufacturer?: string;
          mpn?: string;
          altMpns?: string[];
          innerDiameterMm?: number;
          outerDiameterMm?: number;
          widthMm?: number;
          lengthMm?: number;
          sealType?: string;
          clearance?: string;
          material?: string;
          powerKw?: string;
          voltage?: string;
          pressureBar?: string;
          speedRpm?: string;
          ratio?: string;
          threadOrPort?: string;
          maharashtraLocation?: string;
          urgent?: boolean;
          summary?: string;
          warnings?: string[];
        };

        const mergedCategory = normalizeCategoryValue(aiData.category) ?? baseProfile.category;
        const mergedDims = {
          ...(baseProfile.dimensionsMm ?? {}),
          ...(aiData.innerDiameterMm && aiData.innerDiameterMm > 0 ? { innerDiameterMm: aiData.innerDiameterMm } : {}),
          ...(aiData.outerDiameterMm && aiData.outerDiameterMm > 0 ? { outerDiameterMm: aiData.outerDiameterMm } : {}),
          ...(aiData.widthMm && aiData.widthMm > 0 ? { widthMm: aiData.widthMm } : {}),
          ...(aiData.lengthMm && aiData.lengthMm > 0 ? { lengthMm: aiData.lengthMm } : {}),
        };
        const hasDims = Object.keys(mergedDims).length > 0;

        const mergedSpecs: Record<string, string> = { ...baseProfile.specs };
        if (mergedDims.innerDiameterMm) mergedSpecs.innerDiameterMm = `${mergedDims.innerDiameterMm} mm`;
        if (mergedDims.outerDiameterMm) mergedSpecs.outerDiameterMm = `${mergedDims.outerDiameterMm} mm`;
        if (mergedDims.widthMm) mergedSpecs.widthMm = `${mergedDims.widthMm} mm`;
        if (mergedDims.lengthMm) mergedSpecs.lengthMm = `${mergedDims.lengthMm} mm`;
        if (aiData.sealType) mergedSpecs.sealType = aiData.sealType;
        if (aiData.clearance) mergedSpecs.clearance = aiData.clearance;
        if (aiData.material) mergedSpecs.material = aiData.material;
        if (aiData.powerKw) mergedSpecs.powerKw = aiData.powerKw;
        if (aiData.voltage) mergedSpecs.voltage = aiData.voltage;
        if (aiData.pressureBar) mergedSpecs.pressureBar = aiData.pressureBar;
        if (aiData.speedRpm) mergedSpecs.speedRpm = aiData.speedRpm;
        if (aiData.ratio) mergedSpecs.ratio = aiData.ratio;
        if (aiData.threadOrPort) mergedSpecs.threadOrPort = aiData.threadOrPort;

        const mergedMpn = aiData.mpn?.trim() || baseProfile.mpn;
        const mergedMfr = aiData.manufacturer?.trim() || baseProfile.manufacturer;
        const mergedLocation = aiData.maharashtraLocation?.trim() || baseProfile.detectedLocation;

        const queryTokens = [
          mergedMpn,
          mergedDims.innerDiameterMm && mergedDims.outerDiameterMm && mergedDims.widthMm
            ? `${mergedDims.innerDiameterMm}x${mergedDims.outerDiameterMm}x${mergedDims.widthMm}`
            : null,
          mergedMfr,
          mergedCategory,
          aiData.sealType,
          aiData.clearance,
          aiData.powerKw,
          aiData.voltage,
          aiData.material,
          mergedLocation,
        ].filter(Boolean);

        finalProfile = {
          partName: aiData.partName?.trim() || baseProfile.partName,
          category: mergedCategory,
          manufacturer: mergedMfr,
          mpn: mergedMpn,
          altMpns: Array.from(new Set([...(aiData.altMpns ?? []), ...baseProfile.altMpns])).slice(0, 6),
          dimensionsMm: hasDims ? mergedDims : null,
          specs: mergedSpecs,
          detectedLocation: mergedLocation,
          detectedUrgency: Boolean(aiData.urgent || baseProfile.detectedUrgency),
          summary:
            aiData.summary?.trim() ||
            `Parsed structured technical specifications using Gemini (${cleanPdfBase64 ? 'PDF multimodal' : 'text'}).`,
          warnings: Array.from(new Set([...(aiData.warnings ?? []), ...baseProfile.warnings])).slice(0, 5),
          extractionMethod: cleanPdfBase64 ? 'gemini-multimodal-pdf' : 'gemini-text',
          rawExcerpt: baseProfile.rawExcerpt || `${fileName ?? 'PDF datasheet'} (multimodal)`,
          synthesizedQuery:
            queryTokens.length > 0 ? queryTokens.join(' ') : baseProfile.synthesizedQuery,
        };
      }
    } catch (err) {
      console.warn('Gemini spec parser fell back to zero-cost local parser:', err);
    }
  }

  // Instantly query the 8-stage INDIQ matching engine using the extracted profile
  let locOverride: { label: string; lat: number; lng: number } | null = null;
  if (finalProfile.detectedLocation) {
    const locLower = finalProfile.detectedLocation.toLowerCase();
    const matchedArea = MAHARASHTRA_INDUSTRIAL_AREAS.find(
      (a) =>
        locLower.includes(a.city.toLowerCase()) ||
        locLower.includes(a.district.toLowerCase()) ||
        locLower.includes(a.name.toLowerCase().split(' ')[0])
    );
    if (matchedArea) {
      locOverride = {
        label: `${matchedArea.name} (${matchedArea.district})`,
        lat: matchedArea.lat,
        lng: matchedArea.lng,
      };
    }
  }

  const matchOutput = runMultiStagePartMatching({
    query: finalProfile.synthesizedQuery,
    categoryFilter: 'All',
    districtFilter: district || 'All',
    parts: INITIAL_CATALOG_PARTS,
    suppliers: INITIAL_DEMO_SUPPLIERS,
    inventory: INITIAL_DEMO_INVENTORY,
    parsedIntentOverride: {
      detectedCategory: finalProfile.category,
      detectedMpnOrSku: finalProfile.mpn,
      detectedDimensionsMm: finalProfile.dimensionsMm
        ? {
            id: finalProfile.dimensionsMm.innerDiameterMm,
            od: finalProfile.dimensionsMm.outerDiameterMm,
            width: finalProfile.dimensionsMm.widthMm,
          }
        : null,
      detectedLocation: locOverride,
      detectedUrgency: finalProfile.detectedUrgency,
      detectedSpecs: finalProfile.specs,
      aiEnhanced: finalProfile.extractionMethod.startsWith('gemini'),
      aiNote: finalProfile.summary,
    },
    maxResults,
  });

  res.json({
    extracted: finalProfile,
    intent: matchOutput.intent,
    results: matchOutput.results,
  });
});

const UrgentBroadcastSchema = z.object({
  rfqNumber: z.string().min(3).max(40).default('RFQ-MH-URGENT'),
  factoryName: z.string().min(2).max(160).default('Maharashtra Manufacturing Plant'),
  partId: z.string().max(128).optional(),
  partName: z.string().min(2).max(200),
  partSku: z.string().min(2).max(80),
  category: z.string().max(60).optional(),
  quantity: z.number().int().min(1).max(100000).default(1),
  urgency: z.enum(['urgent_24h', 'breakdown_critical']).default('breakdown_critical'),
  originAreaId: z.string().max(80).optional(),
  district: z.string().max(80).optional(),
  radiusKm: z.number().min(10).max(500).default(60),
  technicalNotes: z.string().max(800).optional(),
  channels: z
    .array(z.enum(['ntfy', 'callmebot_whatsapp', 'textbelt_sms', 'custom_webhook', 'direct_links']))
    .min(1)
    .max(5)
    .default(['direct_links']),
  ntfyTopic: z.string().max(80).optional(),
  callmebotPhone: z.string().max(24).optional(),
  callmebotApiKey: z.string().max(64).optional(),
  textbeltPhone: z.string().max(24).optional(),
  customWebhookUrl: z.string().max(500).optional(),
});

app.post('/api/alerts/broadcast', broadcastRateLimit, async (req, res) => {
  const parsed = UrgentBroadcastSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid urgent broadcast payload.', details: parsed.error.flatten() });
    return;
  }

  const input = parsed.data;
  const matchedCat = normalizeCategoryValue(input.category) ?? undefined;
  const originArea =
    MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.id === input.originAreaId) ??
    MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.district === input.district) ??
    MAHARASHTRA_INDUSTRIAL_AREAS[0];

  const alertMessage = buildUrgentAlertText({
    rfqNumber: input.rfqNumber,
    factoryName: input.factoryName,
    partName: input.partName,
    partSku: input.partSku,
    quantity: input.quantity,
    urgency: input.urgency,
    originAreaName: originArea.name,
    district: originArea.district,
    technicalNotes: input.technicalNotes,
  });

  const { originAreaName, originDistrict, recipients } = findNearbyAlertRecipients({
    partId: input.partId,
    category: matchedCat,
    originAreaId: originArea.id,
    district: originArea.district,
    radiusKm: input.radiusKm,
    alertText: alertMessage,
  });

  const rfqPayload = {
    title: `${input.urgency === 'breakdown_critical' ? 'CRITICAL DOWNTIME' : 'URGENT RFQ'}: ${input.partSku} (${input.quantity} qty)`,
    rfqNumber: input.rfqNumber,
    factoryName: input.factoryName,
    partName: input.partName,
    partSku: input.partSku,
    quantity: input.quantity,
    urgency: input.urgency,
    originAreaName,
    originDistrict,
    radiusKm: input.radiusKm,
    matchedSupplierCount: recipients.length,
    matchedSuppliers: recipients.map((r) => ({
      supplierName: r.supplierName,
      district: r.district,
      industrialArea: r.industrialAreaName,
      distanceKm: r.distanceKm,
      hasPartInStock: r.hasPartInStock,
      isSurplusHolder: r.isSurplusHolder,
    })),
  };

  const uniqueChannels = Array.from(new Set(input.channels)) as UrgentWebhookChannel[];
  const receipts = await Promise.all(
    uniqueChannels.map((channel) =>
      dispatchFreeWebhookAlert({
        channel,
        alertText: alertMessage,
        rfqPayload,
        ntfyTopic: input.ntfyTopic,
        callmebotPhone: input.callmebotPhone,
        callmebotApiKey: input.callmebotApiKey,
        textbeltPhone: input.textbeltPhone,
        customWebhookUrl: input.customWebhookUrl,
      })
    )
  );

  res.json({
    id: `bcast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    rfqNumber: input.rfqNumber,
    factoryName: input.factoryName,
    partName: input.partName,
    partSku: input.partSku,
    quantity: input.quantity,
    urgency: input.urgency,
    originAreaName,
    originDistrict,
    radiusKm: input.radiusKm,
    alertMessage,
    recipients,
    receipts,
    createdAt: new Date().toISOString(),
  });
});

// ==================== MAHARASHTRA 36-DISTRICT INDUSTRIAL INTELLIGENCE API ====================

let mhCompaniesState: IndustrialCompanyRecord[] = [
  ...INITIAL_PUNE_VERIFIED_COMPANIES,
  ...INITIAL_THANE_VERIFIED_COMPANIES,
  ...INITIAL_MUMBAI_CITY_VERIFIED_COMPANIES,
  ...INITIAL_MUMBAI_SUBURBAN_VERIFIED_COMPANIES,
  ...INITIAL_NASHIK_VERIFIED_COMPANIES,
  ...INITIAL_RAIGAD_VERIFIED_COMPANIES,
  ...INITIAL_NAGPUR_VERIFIED_COMPANIES,
  ...INITIAL_KOLHAPUR_VERIFIED_COMPANIES,
  ...INITIAL_SAMBHAJINAGAR_VERIFIED_COMPANIES,
  ...INITIAL_PALGHAR_VERIFIED_COMPANIES,
  ...INITIAL_AHILYANAGAR_VERIFIED_COMPANIES,
  ...INITIAL_SOLAPUR_VERIFIED_COMPANIES,
  ...INITIAL_SANGLI_VERIFIED_COMPANIES,
  ...INITIAL_SATARA_VERIFIED_COMPANIES,
  ...INITIAL_JALGAON_VERIFIED_COMPANIES,
  ...INITIAL_AMRAVATI_VERIFIED_COMPANIES,
  ...INITIAL_NANDED_VERIFIED_COMPANIES,
  ...INITIAL_LATUR_VERIFIED_COMPANIES,
  ...INITIAL_JALNA_VERIFIED_COMPANIES,
  ...INITIAL_YAVATMAL_VERIFIED_COMPANIES,
  ...INITIAL_AKOLA_VERIFIED_COMPANIES,
  ...INITIAL_DHULE_VERIFIED_COMPANIES,
  ...INITIAL_WARDHA_VERIFIED_COMPANIES,
  ...INITIAL_CHANDRAPUR_VERIFIED_COMPANIES,
  ...INITIAL_BEED_VERIFIED_COMPANIES,
  ...INITIAL_DHARASHIV_VERIFIED_COMPANIES,
  ...INITIAL_PARBHANI_VERIFIED_COMPANIES,
  ...INITIAL_RATNAGIRI_VERIFIED_COMPANIES,
  ...INITIAL_SINDHUDURG_VERIFIED_COMPANIES,
  ...INITIAL_BHANDARA_VERIFIED_COMPANIES,
  ...INITIAL_GONDIA_VERIFIED_COMPANIES,
  ...INITIAL_WASHIM_VERIFIED_COMPANIES,
  ...INITIAL_HINGOLI_VERIFIED_COMPANIES,
  ...INITIAL_NANDURBAR_VERIFIED_COMPANIES,
  ...INITIAL_GADCHIROLI_VERIFIED_COMPANIES,
  ...INITIAL_BULDHANA_VERIFIED_COMPANIES,
];
const initialImportedCountsByDistrict: Record<string, number> = {};
for (const c of mhCompaniesState) {
  initialImportedCountsByDistrict[c.district_id] =
    (initialImportedCountsByDistrict[c.district_id] ?? 0) + 1;
}
let mhProgressState: DistrictResearchProgress[] = buildInitialDistrictProgress(
  initialImportedCountsByDistrict
);
let mhDuplicatesState: DuplicateReviewItem[] = [
  ...INITIAL_BATCH_F_DUPLICATE_QUEUE,
  ...INITIAL_BATCH_E_DUPLICATE_QUEUE,
  ...INITIAL_BATCH_D_DUPLICATE_QUEUE,
  ...INITIAL_BATCH_C_DUPLICATE_QUEUE,
  ...INITIAL_BATCH_B_DUPLICATE_QUEUE,
  ...INITIAL_BATCH_A_DUPLICATE_QUEUE,
  ...INITIAL_AHILYANAGAR_SOLAPUR_DUPLICATE_QUEUE,
  ...INITIAL_SAMBHAJINAGAR_PALGHAR_DUPLICATE_QUEUE,
  ...INITIAL_NAGPUR_KOLHAPUR_DUPLICATE_QUEUE,
  ...INITIAL_NASHIK_RAIGAD_DUPLICATE_QUEUE,
  ...INITIAL_MUMBAI_DUPLICATE_QUEUE,
  ...INITIAL_THANE_DUPLICATE_QUEUE,
  ...INITIAL_DUPLICATE_REVIEW_QUEUE,
];
let mhImportJobsState: DistrictImportJob[] = [
  ...INITIAL_BATCH_F_IMPORT_JOBS,
  ...INITIAL_BATCH_E_IMPORT_JOBS,
  ...INITIAL_BATCH_D_IMPORT_JOBS,
  ...INITIAL_BATCH_C_IMPORT_JOBS,
  ...INITIAL_BATCH_B_IMPORT_JOBS,
  ...INITIAL_BATCH_A_IMPORT_JOBS,
  ...INITIAL_AHILYANAGAR_SOLAPUR_IMPORT_JOBS,
  ...INITIAL_SAMBHAJINAGAR_PALGHAR_IMPORT_JOBS,
  ...INITIAL_NAGPUR_KOLHAPUR_IMPORT_JOBS,
  ...INITIAL_NASHIK_RAIGAD_IMPORT_JOBS,
  ...INITIAL_MUMBAI_IMPORT_JOBS,
  INITIAL_THANE_IMPORT_JOB,
  ...INITIAL_DISTRICT_IMPORT_JOBS,
];
let mhUdyamAggregatesState: DistrictUdyamAggregateRecord[] = [...MAHARASHTRA_UDYAM_AGGREGATES];

app.get('/api/maharashtra-db/overview', (_req, res) => {
  const overview = computeMaharashtraOverview(
    mhProgressState,
    mhCompaniesState,
    mhDuplicatesState
  );
  res.json({
    overview,
    districts: MAHARASHTRA_36_DISTRICTS.map((d) => {
      const progress = mhProgressState.find((p) => p.district_id === d.district_id);
      const count = mhCompaniesState.filter((c) => c.district_id === d.district_id).length;
      return {
        ...d,
        progress: progress
          ? { ...progress, companies_imported: count }
          : null,
      };
    }),
    importJobs: mhImportJobsState,
    duplicateQueue: mhDuplicatesState,
  });
});

app.get('/api/maharashtra-db/quality', (_req, res) => {
  const quality = computeMaharashtraQualitySummary(
    mhCompaniesState,
    mhProgressState,
    mhDuplicatesState,
    MIDC_INDUSTRIAL_AREAS_REGISTRY,
    mhUdyamAggregatesState
  );
  const correctionAudit = buildCompanyCorrectionAuditSummary(mhCompaniesState);
  res.json({
    quality,
    correctionAudit,
  });
});

app.get('/api/maharashtra-db/midc-registry', (req, res) => {
  const districtFilter = String(req.query.district_id || '').trim();
  const classificationFilter = String(req.query.classification || '').trim();

  const filtered = MIDC_INDUSTRIAL_AREAS_REGISTRY.filter((area) => {
    if (districtFilter && area.district_id !== districtFilter) return false;
    if (classificationFilter && area.area_classification !== classificationFilter) return false;
    return true;
  });

  res.json({
    total: filtered.length,
    totalRegistryCount: MIDC_INDUSTRIAL_AREAS_REGISTRY.length,
    districtsCovered: new Set(MIDC_INDUSTRIAL_AREAS_REGISTRY.map((a) => a.district_id)).size,
    verifiedOfficialIdCount: filtered.filter((a) => a.midc_area_id !== null).length,
    verifiedCoordinatesCount: filtered.filter((a) => a.coordinates !== null).length,
    areas: filtered,
  });
});

app.get('/api/maharashtra-db/udyam-aggregates', (_req, res) => {
  const importedCount = mhUdyamAggregatesState.filter(
    (u) => u.data_status === 'official_ogd_imported'
  ).length;
  res.json({
    totalDistricts: mhUdyamAggregatesState.length,
    importedCount,
    pendingCount: mhUdyamAggregatesState.length - importedCount,
    sourceUrl: 'https://data.gov.in/catalog/udyam-registration-msme-registration',
    license: 'Government Open Data License - India (GODL-India)',
    aggregates: mhUdyamAggregatesState,
  });
});

app.get('/api/maharashtra-db/districts/:districtId', (req, res) => {
  const districtId = String(req.params.districtId || '').trim();
  const master = MAHARASHTRA_36_DISTRICTS.find((d) => d.district_id === districtId);
  if (!master) {
    res.status(404).json({ error: `District "${districtId}" not found in Maharashtra 36-district master list.` });
    return;
  }

  const companies = mhCompaniesState.filter((c) => c.district_id === districtId);
  const duplicates = mhDuplicatesState.filter((d) => d.district_id === districtId);
  const jobs = mhImportJobsState.filter((j) => j.district_id === districtId);
  const report = generateDistrictCompletionReport(
    districtId,
    mhProgressState,
    mhCompaniesState,
    mhDuplicatesState
  );

  res.json({
    district: master,
    progress: mhProgressState.find((p) => p.district_id === districtId) ?? null,
    companies,
    duplicates,
    importJobs: jobs,
    completionReport: report,
  });
});

app.get('/api/maharashtra-db/districts/:districtId/export', (req, res) => {
  const districtId = String(req.params.districtId || '').trim();
  const format = String(req.query.format || 'json').toLowerCase();

  const companies =
    districtId === 'all'
      ? mhCompaniesState
      : mhCompaniesState.filter((c) => c.district_id === districtId);

  if (districtId !== 'all' && !MAHARASHTRA_36_DISTRICTS.some((d) => d.district_id === districtId)) {
    res.status(404).json({ error: 'Unknown Maharashtra district ID.' });
    return;
  }

  const safeFileSlug = districtId.replace(/[^a-z0-9_-]/gi, '');

  if (format === 'csv') {
    const csv = exportCompaniesToCsv(companies);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="indiq-${safeFileSlug}-industrial-companies.csv"`
    );
    res.send(csv);
    return;
  }

  const report =
    districtId === 'all'
      ? computeMaharashtraOverview(mhProgressState, mhCompaniesState, mhDuplicatesState)
      : generateDistrictCompletionReport(
          districtId,
          mhProgressState,
          mhCompaniesState,
          mhDuplicatesState
        );

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="indiq-${safeFileSlug}-industrial-companies.json"`
  );
  res.json({
    exported_at: new Date().toISOString(),
    district_id: districtId,
    record_count: companies.length,
    summary: report,
    companies,
  });
});

const BOOTSTRAPPED_ADMIN_EMAIL = '134shubhamyadav@gmail.com';
let firebasePublicApiKey = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsedCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
    firebasePublicApiKey = parsedCfg.apiKey ?? '';
  }
} catch {
  firebasePublicApiKey = '';
}

async function requireAdminAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = String(req.headers.authorization || '');
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !firebasePublicApiKey) {
    res.status(401).json({ error: 'Verified Admin authentication token is required for this action.' });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebasePublicApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: match[1] }),
      }
    );
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
      return;
    }
    const payload = (await verifyRes.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const account = payload.users?.[0];
    const email = (account?.email ?? '').toLowerCase();
    if (!account?.emailVerified || email !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      res.status(403).json({ error: 'Admin privileges required for district database governance actions.' });
      return;
    }
    res.locals.adminEmail = email;
    next();
  } catch {
    res.status(503).json({ error: 'Authentication verification service temporarily unavailable.' });
  }
}

const DistrictStatusUpdateSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'paused', 'completed', 'needs_reverification']),
  actorEmail: z.string().email().max(200).optional(),
});

app.post('/api/maharashtra-db/districts/:districtId/status', requireAdminAuth, (req, res) => {
  const districtId = String(req.params.districtId || '').trim();
  const parsed = DistrictStatusUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid district status payload.' });
    return;
  }

  const idx = mhProgressState.findIndex((p) => p.district_id === districtId);
  if (idx === -1) {
    res.status(404).json({ error: 'District not found.' });
    return;
  }

  const nextStatus = parsed.data.status as DistrictResearchStatus;
  const today = new Date().toISOString().slice(0, 10);
  const existing = mhProgressState[idx];

  mhProgressState[idx] = {
    ...existing,
    status: nextStatus,
    started_at: existing.started_at ?? (nextStatus !== 'pending' ? today : null),
    completed_at: nextStatus === 'completed' ? today : existing.completed_at,
    last_updated_at: today,
  };

  res.json({ progress: mhProgressState[idx] });
});

const DistrictCsvImportSchema = z.object({
  districtId: z.string().min(3).max(64),
  csvText: z.string().min(10).max(200_000),
  sourceLabel: z.string().min(2).max(200).default('Admin Verified CSV Import'),
  triggeredBy: z.string().min(2).max(160).default('INDIQ Admin'),
});

app.post('/api/maharashtra-db/import-csv', requireAdminAuth, (req, res) => {
  const parsed = DistrictCsvImportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid district CSV import payload.', details: parsed.error.flatten() });
    return;
  }

  const { districtId, csvText, sourceLabel, triggeredBy } = parsed.data;
  if (!MAHARASHTRA_36_DISTRICTS.some((d) => d.district_id === districtId)) {
    res.status(404).json({ error: 'Unknown Maharashtra district ID.' });
    return;
  }

  const { rows, parseErrors } = parseDistrictCsvRows(csvText);
  if (rows.length === 0) {
    res.status(400).json({ error: parseErrors[0] ?? 'No valid company rows found in CSV.', parseErrors });
    return;
  }

  const verifiedActor = String(res.locals.adminEmail || triggeredBy);
  const outcome = runIdempotentDistrictImport({
    districtId,
    candidates: rows,
    existingCompanies: mhCompaniesState,
    existingDuplicates: mhDuplicatesState,
    triggeredBy: verifiedActor,
    sourceLabel,
  });

  mhCompaniesState = outcome.updatedCompanies;
  if (outcome.newDuplicates.length > 0) {
    mhDuplicatesState = [...outcome.newDuplicates, ...mhDuplicatesState];
  }
  mhImportJobsState = [outcome.job, ...mhImportJobsState].slice(0, 40);

  const pIdx = mhProgressState.findIndex((p) => p.district_id === districtId);
  if (pIdx >= 0) {
    const distCount = mhCompaniesState.filter((c) => c.district_id === districtId).length;
    const dupCount = mhDuplicatesState.filter((d) => d.district_id === districtId).length;
    const today = new Date().toISOString().slice(0, 10);
    mhProgressState[pIdx] = {
      ...mhProgressState[pIdx],
      companies_imported: distCount,
      duplicates_detected: dupCount,
      total_raw_leads_reviewed: mhProgressState[pIdx].total_raw_leads_reviewed + rows.length,
      started_at: mhProgressState[pIdx].started_at ?? today,
      last_updated_at: today,
      status:
        mhProgressState[pIdx].status === 'pending' ? 'in_progress' : mhProgressState[pIdx].status,
    };
  }

  res.json({
    job: outcome.job,
    parseErrors,
    rejectedReasons: outcome.rejectedReasons,
    newDuplicates: outcome.newDuplicates,
    districtCompanyCount: mhCompaniesState.filter((c) => c.district_id === districtId).length,
  });
});

const DuplicateResolveSchema = z.object({
  status: z.enum(['kept_separate', 'marked_subsidiary', 'merged']),
  reviewNotes: z.string().max(800).default(''),
  reviewedBy: z.string().max(160).default('INDIQ Admin'),
});

app.post('/api/maharashtra-db/duplicates/:itemId/resolve', requireAdminAuth, (req, res) => {
  const itemId = String(req.params.itemId || '').trim();
  const parsed = DuplicateResolveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid duplicate resolution payload.' });
    return;
  }

  const idx = mhDuplicatesState.findIndex((d) => d.id === itemId);
  if (idx === -1) {
    res.status(404).json({ error: 'Duplicate review item not found.' });
    return;
  }

  mhDuplicatesState[idx] = {
    ...mhDuplicatesState[idx],
    status: parsed.data.status,
    review_notes: parsed.data.reviewNotes || mhDuplicatesState[idx].review_notes,
    reviewed_by: String(res.locals.adminEmail || parsed.data.reviewedBy),
    reviewed_at: new Date().toISOString(),
  };

  res.json({ item: mhDuplicatesState[idx] });
});

const CompanyReverifySchema = z.object({
  verificationLevel: z.number().int().min(1).max(6),
  evidenceNotes: z.string().max(1000).optional(),
  operatingStatus: z.enum(['Active', 'Inactive', 'Unknown']).optional(),
});

app.post('/api/maharashtra-db/companies/:companyId/reverify', requireAdminAuth, (req, res) => {
  const companyId = String(req.params.companyId || '').trim();
  const parsed = CompanyReverifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid company verification payload.' });
    return;
  }

  const idx = mhCompaniesState.findIndex((c) => c.company_id === companyId);
  if (idx === -1) {
    res.status(404).json({ error: 'Company record not found.' });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  mhCompaniesState[idx] = {
    ...mhCompaniesState[idx],
    verification_level: parsed.data.verificationLevel as IndustrialVerificationLevel,
    operating_status: parsed.data.operatingStatus ?? mhCompaniesState[idx].operating_status,
    evidence_notes: parsed.data.evidenceNotes ?? mhCompaniesState[idx].evidence_notes,
    last_verified_at: today,
  };

  res.json({ company: mhCompaniesState[idx] });
});

const UdyamCsvImportSchema = z.object({
  csvText: z.string().min(20).max(500_000),
  reportingPeriod: z.string().min(4).max(60).default('Official OGD Import'),
});

app.post('/api/maharashtra-db/udyam-aggregates/import-csv', requireAdminAuth, (req, res) => {
  const parsed = UdyamCsvImportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Udyam OGD CSV import payload.' });
    return;
  }

  const { updatedRecords, unmatchedRows } = parseOfficialUdyamCsv(
    parsed.data.csvText,
    parsed.data.reportingPeriod
  );
  if (updatedRecords.length === 0) {
    res.status(400).json({
      error: unmatchedRows[0] ?? 'No Maharashtra districts matched in the uploaded Udyam CSV.',
      warnings: unmatchedRows,
    });
    return;
  }

  const updatesById = new Map<string, DistrictUdyamAggregateRecord>(
    updatedRecords.map((r) => [r.district_id, r])
  );
  mhUdyamAggregatesState = mhUdyamAggregatesState.map(
    (existing) => updatesById.get(existing.district_id) ?? existing
  );

  res.json({
    importedDistricts: updatedRecords.length,
    warnings: unmatchedRows,
    aggregates: mhUdyamAggregatesState,
  });
});

// ==================== MESSY REGISTER / PHOTO / WHATSAPP INVENTORY PARSER ====================

const MessyInventoryParseSchema = z.object({
  rawText: z.string().max(40_000).optional(),
  imageBase64: z.string().max(7_000_000).optional(),
  imageMimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
  defaultDistrict: z.string().max(80).optional(),
  defaultArea: z.string().max(140).optional(),
});

app.post('/api/inventory/parse-messy', async (req, res) => {
  const parsed = MessyInventoryParseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid messy stock register payload.' });
    return;
  }

  const { rawText, imageBase64, imageMimeType } = parsed.data;
  const trimmedText = (rawText ?? '').trim();

  if (!trimmedText && !imageBase64) {
    res.status(400).json({
      error: 'Paste messy stock register text/WhatsApp/Excel rows or upload a photo of a paper stock sheet.',
    });
    return;
  }

  // Image OCR path requires server-side Gemini 4 Hydrogen multimodal model — never fabricate OCR lines
  if (imageBase64 && !trimmedText && !ai) {
    res.status(400).json({
      error:
        'Photo OCR of handwritten/printed stock registers requires server-side GEMINI_API_KEY. Paste text, WhatsApp list, or spreadsheet rows to parse offline immediately.',
    });
    return;
  }

  if (imageBase64 && ai) {
    try {
      const cleanBase64 = imageBase64.replace(/^data:image\/[a-z+]+;base64,/i, '').trim();
      const buf = Buffer.from(cleanBase64, 'base64');
      if (buf.byteLength > 4.5 * 1024 * 1024) {
        res.status(413).json({ error: 'Register photo exceeds 4.5 MB limit. Compress or crop the image and retry.' });
        return;
      }

      const ocrPrompt = `You are digitizing a real Indian industrial storekeeper's spare-parts stock register, shelf photo, or handwritten notebook from a Maharashtra MIDC / MIHAN factory or repair shop.
Extract EVERY legible spare-part line item with its raw text, description/part code, quantity (integer, default 1 if unreadable), unit price in INR (0 if not written), rack/bin/shelf code (empty if not written), and whether it looks like unused surplus/overstock.
Never invent lines that are not visible in the image.`;

      const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [
        {
          inlineData: {
            mimeType: imageMimeType ?? 'image/jpeg',
            data: cleanBase64,
          },
        },
        {
          text: trimmedText
            ? `${ocrPrompt}\n\nAdditional storekeeper context:\n${trimmedText}`
            : ocrPrompt,
        },
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    rawLine: { type: Type.STRING },
                    description: { type: Type.STRING },
                    quantity: { type: Type.INTEGER },
                    unitPriceInr: { type: Type.NUMBER },
                    shelfLocation: { type: Type.STRING },
                    isSurplus: { type: Type.BOOLEAN },
                  },
                },
              },
              notes: { type: Type.STRING },
            },
          },
        },
      });

      const rawJson = (response.text ?? '').trim();
      if (rawJson) {
        const extracted = JSON.parse(rawJson) as {
          items?: Array<{
            rawLine?: string;
            description?: string;
            quantity?: number;
            unitPriceInr?: number;
            shelfLocation?: string;
            isSurplus?: boolean;
          }>;
          notes?: string;
        };

        const drafts: MessyInventoryDraftItem[] = (extracted.items ?? [])
          .slice(0, 40)
          .map((row, idx) =>
            matchDraftLineToCatalog(row.rawLine || row.description || 'Unknown item', INITIAL_CATALOG_PARTS, idx, {
              description: row.description || row.rawLine,
              quantity: row.quantity && row.quantity > 0 ? Math.round(row.quantity) : undefined,
              unitPriceInr: row.unitPriceInr && row.unitPriceInr > 0 ? Math.round(row.unitPriceInr) : null,
              shelfLocation: row.shelfLocation || '',
              isSurplus: typeof row.isSurplus === 'boolean' ? row.isSurplus : undefined,
            })
          );

        res.json({
          items: drafts,
          skippedLines: 0,
          method: 'gemini-multimodal-ocr',
          summary:
            extracted.notes ||
            `Extracted ${drafts.length} spare-part line(s) from uploaded register image using Gemini 4 Hydrogen.`,
        });
        return;
      }
    } catch (err) {
      console.error('Gemini messy register OCR failed:', err);
      if (!trimmedText) {
        res.status(502).json({
          error:
            'Could not read the uploaded register photo cleanly. Try a sharper photo or paste the text directly.',
        });
        return;
      }
    }
  }

  // Deterministic messy text / WhatsApp / rough spreadsheet parser (always works offline)
  const localParsed = parseMessyInventoryText(trimmedText, INITIAL_CATALOG_PARTS);

  // Optional Gemini text normalization if local confidence is low or user pasted unstructured prose
  if (ai && localParsed.items.length === 0 && trimmedText.length >= 10) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Parse this unstructured factory storekeeper message into spare-part inventory lines:\n${trimmedText}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    rawLine: { type: Type.STRING },
                    description: { type: Type.STRING },
                    quantity: { type: Type.INTEGER },
                    unitPriceInr: { type: Type.NUMBER },
                    shelfLocation: { type: Type.STRING },
                    isSurplus: { type: Type.BOOLEAN },
                  },
                },
              },
            },
          },
        },
      });
      const rawJson = (response.text ?? '').trim();
      if (rawJson) {
        const extracted = JSON.parse(rawJson) as {
          items?: Array<{
            rawLine?: string;
            description?: string;
            quantity?: number;
            unitPriceInr?: number;
            shelfLocation?: string;
            isSurplus?: boolean;
          }>;
        };
        const drafts = (extracted.items ?? []).slice(0, 40).map((row, idx) =>
          matchDraftLineToCatalog(row.rawLine || row.description || '', INITIAL_CATALOG_PARTS, idx, {
            description: row.description,
            quantity: row.quantity,
            unitPriceInr: row.unitPriceInr && row.unitPriceInr > 0 ? row.unitPriceInr : null,
            shelfLocation: row.shelfLocation,
            isSurplus: row.isSurplus,
          })
        );
        res.json({
          items: drafts,
          skippedLines: 0,
          method: 'gemini-text-parser',
          summary: `Parsed ${drafts.length} spare-part line(s) from unstructured message.`,
        });
        return;
      }
    } catch (err) {
      console.warn('Gemini messy text parser fallback:', err);
    }
  }

  res.json({
    items: localParsed.items,
    skippedLines: localParsed.skippedLines,
    method: 'deterministic-local',
    summary: `Parsed ${localParsed.items.length} spare-part line(s) deterministically (${localParsed.skippedLines} header/note line(s) skipped).`,
  });
});

// ==================== EXPRESS LINE-DOWN HOLD & GATE-PASS PICKUP API ====================

const INITIAL_DEMO_EXPRESS_HOLDS: ExpressHoldRecord[] = [
  {
    id: 'hold-demo-mihan-01',
    holdCode: 'HLD-MHN-7390',
    pickupOtp: 'INDQ-7390',
    partId: 'part-hyd-4we6d-24v',
    partSku: 'INDQ-HYD-4WE6D-24V',
    partName: 'Hydraulic Directional Solenoid Valve 4WE6 D6X/EG24N9K4',
    quantity: 1,
    unitPriceInr: 7250,
    totalPriceInr: 7250,
    supplierId: 'sup-demo-hingna-rep-02',
    supplierName: 'Hingna Hydraulic Valve & Seal Repair Bay [DEMO Repair Shop]',
    supplierType: 'repair_shop',
    supplierArea: 'Hingna MIDC Industrial Estate',
    supplierDistrict: 'Nagpur',
    distanceKm: 5.4,
    requesterOrg: 'MIHAN Aero-Tooling & CNC Assembly Unit [DEMO]',
    requesterContact: '+91-00000-00204 (Demo Maintenance)',
    machineLineNote: '250T Hydraulic press directional spool coil open-circuit',
    pickupMode: 'self_pickup_runner',
    pickupEtaMinutes: 40,
    hourlyDowntimeCostInr: 15000,
    baselineCourierHours: 18,
    estimatedDowntimeSavedInr: 260000,
    status: 'confirmed_held',
    expiresAt: new Date(Date.now() + 100 * 60_000).toISOString(),
    createdAt: new Date(Date.now() - 20 * 60_000).toISOString(),
    updatedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    isDemo: true,
  },
  {
    id: 'hold-demo-bhosari-02',
    holdCode: 'HLD-BHS-4812',
    pickupOtp: 'INDQ-4812',
    partId: 'part-brg-6205-2rs',
    partSku: 'INDQ-BRG-6205-2RS',
    partName: 'Deep Groove Ball Bearing 6205-2RSH',
    quantity: 4,
    unitPriceInr: 365,
    totalPriceInr: 1460,
    supplierId: 'sup-demo-bhosari-rep-01',
    supplierName: 'Bhosari Spindle, Bearing & Gearbox Repair Works [DEMO Repair Shop]',
    supplierType: 'repair_shop',
    supplierArea: 'Pimpri-Chinchwad / Bhosari MIDC',
    supplierDistrict: 'Pune',
    distanceKm: 2.8,
    requesterOrg: 'Precision Auto Stamping Unit, Bhosari Sector 7 [DEMO]',
    requesterContact: '+91-00000-00101 (Demo Maintenance)',
    machineLineNote: 'CNC VMC-04 main spindle bearing seized during shift 2',
    pickupMode: 'self_pickup_runner',
    pickupEtaMinutes: 35,
    hourlyDowntimeCostInr: 18000,
    baselineCourierHours: 18,
    estimatedDowntimeSavedInr: 313500,
    status: 'runner_dispatched',
    expiresAt: new Date(Date.now() + 90 * 60_000).toISOString(),
    createdAt: new Date(Date.now() - 30 * 60_000).toISOString(),
    updatedAt: new Date(Date.now() - 8 * 60_000).toISOString(),
    isDemo: true,
  },
];

let expressHoldsState: ExpressHoldRecord[] = [...INITIAL_DEMO_EXPRESS_HOLDS];

const CreateExpressHoldSchema = z.object({
  partId: z.string().min(2).max(128),
  partSku: z.string().min(2).max(80),
  partName: z.string().min(2).max(200),
  quantity: z.number().int().min(1).max(1000),
  unitPriceInr: z.number().min(0).max(50_000_000),
  supplierId: z.string().min(2).max(128),
  supplierName: z.string().min(2).max(200),
  supplierType: z
    .enum(['industrial_supplier', 'authorized_dealer', 'participating_factory', 'repair_shop'])
    .default('industrial_supplier'),
  supplierArea: z.string().min(2).max(160),
  supplierDistrict: z.string().min(2).max(80),
  distanceKm: z.number().min(0).max(2000).nullable().optional(),
  requesterOrg: z.string().min(2).max(180),
  requesterContact: z.string().min(3).max(80).default('Plant Maintenance Desk'),
  machineLineNote: z.string().max(400).default('Production line stoppage — express gate pickup'),
  pickupMode: z.enum(['self_pickup_runner', 'local_tempo_porter']).default('self_pickup_runner'),
  hourlyDowntimeCostInr: z.number().min(500).max(5_000_000).default(15000),
  baselineCourierHours: z.number().min(4).max(168).default(18),
});

const PatchExpressHoldSchema = z.object({
  status: z.enum([
    'requested',
    'confirmed_held',
    'runner_dispatched',
    'picked_up_line_restored',
    'cancelled',
  ]),
  pickupOtp: z.string().max(24).optional(),
});

app.get('/api/express-holds', (req, res) => {
  const district = String(req.query.district || '').trim();
  const list = district
    ? expressHoldsState.filter((h) => h.supplierDistrict.toLowerCase() === district.toLowerCase())
    : expressHoldsState;
  res.json({ holds: list });
});

app.post('/api/express-holds', (req, res) => {
  const parsed = CreateExpressHoldSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Express Line-Down Hold payload.', details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const otpNum = String(crypto.randomInt(1000, 10000));
  const districtPrefix = d.supplierDistrict.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X');
  const baseEta = d.pickupMode === 'self_pickup_runner' ? 30 : 48;
  const distMins = d.distanceKm !== null && d.distanceKm !== undefined ? Math.round(d.distanceKm * 2.8) : 12;
  const pickupEtaMinutes = Math.min(180, Math.max(15, baseEta + distMins));
  const savedHours = Math.max(1, d.baselineCourierHours - pickupEtaMinutes / 60);
  const estimatedDowntimeSavedInr = Math.round(d.hourlyDowntimeCostInr * savedHours);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 2 * 60 * 60_000).toISOString();

  const record: ExpressHoldRecord = {
    id: `hold-${Date.now()}-${otpNum}`,
    holdCode: `HLD-${districtPrefix}-${otpNum}`,
    pickupOtp: `INDQ-${otpNum}`,
    partId: d.partId,
    partSku: d.partSku,
    partName: d.partName,
    quantity: d.quantity,
    unitPriceInr: Math.round(d.unitPriceInr),
    totalPriceInr: Math.round(d.unitPriceInr * d.quantity),
    supplierId: d.supplierId,
    supplierName: d.supplierName,
    supplierType: d.supplierType,
    supplierArea: d.supplierArea,
    supplierDistrict: d.supplierDistrict,
    distanceKm: d.distanceKm ?? null,
    requesterOrg: d.requesterOrg,
    requesterContact: d.requesterContact,
    machineLineNote: d.machineLineNote,
    pickupMode: d.pickupMode,
    pickupEtaMinutes,
    hourlyDowntimeCostInr: Math.round(d.hourlyDowntimeCostInr),
    baselineCourierHours: d.baselineCourierHours,
    estimatedDowntimeSavedInr,
    status: 'requested',
    expiresAt,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    isDemo: false,
  };

  expressHoldsState = [record, ...expressHoldsState].slice(0, 40);
  res.status(201).json({ hold: record });
});

const ALLOWED_EXPRESS_HOLD_TRANSITIONS: Record<ExpressHoldStatus, ExpressHoldStatus[]> = {
  requested: ['confirmed_held', 'cancelled'],
  confirmed_held: ['runner_dispatched', 'cancelled'],
  runner_dispatched: ['picked_up_line_restored', 'cancelled'],
  picked_up_line_restored: [],
  cancelled: [],
};

function safeOtpMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided.trim().toUpperCase(), 'utf8');
  const b = Buffer.from(expected.trim().toUpperCase(), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

app.patch('/api/express-holds/:holdId', (req, res) => {
  const holdId = String(req.params.holdId || '').trim();
  const parsed = PatchExpressHoldSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Express Hold status transition payload.' });
    return;
  }

  const idx = expressHoldsState.findIndex((h) => h.id === holdId);
  if (idx === -1) {
    res.status(404).json({ error: 'Express hold record not found.' });
    return;
  }

  const existing = expressHoldsState[idx];
  const nextStatus = parsed.data.status as ExpressHoldStatus;
  const allowedNext = ALLOWED_EXPRESS_HOLD_TRANSITIONS[existing.status] ?? [];
  if (!allowedNext.includes(nextStatus)) {
    res.status(409).json({
      error: `Invalid hold transition from "${existing.status}" to "${nextStatus}".`,
    });
    return;
  }

  if (nextStatus === 'picked_up_line_restored') {
    const providedOtp = parsed.data.pickupOtp ?? '';
    if (!providedOtp.trim() || !safeOtpMatch(providedOtp, existing.pickupOtp)) {
      res.status(400).json({
        error: 'Valid Gate-Pass Pickup OTP is required to confirm handover and line restoration.',
      });
      return;
    }
  }

  expressHoldsState[idx] = {
    ...existing,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };

  res.json({ hold: expressHoldsState[idx] });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`INDIQ Industrial Intelligence Network running on http://0.0.0.0:${port}`);
  });
}

startServer();
