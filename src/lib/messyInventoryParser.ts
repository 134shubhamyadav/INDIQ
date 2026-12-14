import type { CatalogPart, MessyInventoryDraftItem } from '../types/indiq';
import { runMultiStagePartMatching } from './matchingEngine';

/**
 * Deterministic, zero-cost parser for messy Indian factory storekeeper stock records:
 * - Handwritten stock register transcriptions
 * - WhatsApp spare-part forwards
 * - Rough CSV / TSV / Excel copy-paste rows
 *
 * Designed specifically for small and medium factories in MIDC / MIHAN clusters
 * where stock lives on paper registers or unstructured spreadsheets.
 */

export const SAMPLE_MESSY_STOCK_PRESETS: Array<{
  id: string;
  label: string;
  sourceKind: string;
  text: string;
}> = [
  {
    id: 'bhosari-whatsapp',
    label: 'Bhosari Storekeeper WhatsApp Forward',
    sourceKind: 'WhatsApp Message',
    text: [
      'Bhosari stores excess spare stock ready for pickup today:',
      '1) SKF 6205 2RS bearing - 14 nos sealed box Rs 370 rack A2 surplus',
      '2) Rexroth 4WE6 D6X 24V valve - 2 pcs unused open box 7400 shelf H-4',
      '3) Omron M18 flush sensor PNP E2B-M18KS08 - 6 nag Rs 1250 bin E1',
      '4) Fenner SPB 1800 V-belt - 10 pcs new overstock 440 rack B6',
    ].join('\n'),
  },
  {
    id: 'mihan-excel',
    label: 'MIHAN / Hingna Rough Excel Paste',
    sourceKind: 'Spreadsheet Paste',
    text: [
      'Item Description\tQty\tRate\tRack\tRemarks',
      'Bearing 25x52x15 6205-2RSH\t8\t360\tBin-12\tUnused factory surplus',
      'Viton oil seal 20x35x7 hyd pump\t15\t210\tSeal-Drawer-3\tSealed OEM pack',
      '6308-2Z C3 motor bearing\t5\t780\tRack-M2\tOverstock',
      'PT100 RTD sensor 6x150 SS316\t3\t1450\tInst-1\tUnused spare',
    ].join('\n'),
  },
  {
    id: 'repair-shop-notebook',
    label: 'Repair Workshop Register Notes',
    sourceKind: 'Paper Register Transcription',
    text: [
      '22210 E spherical roller brg 4 pcs @ 2450 shelf 3A',
      'Hydraulic gear pump 16cc 1 no unused 8900 bench 2',
      'UCP 205 pillow block bearing qty 9 rs 520 rack C1',
      'HTD 8M 1200 timing belt 7 nos Rs 710 hook 9 surplus',
    ].join('\n'),
  },
];

const HEADER_LINE_RE =
  /^(sr\.?\s*no|s\.?\s*no|item\s*(name|desc|description)?|part\s*(name|no|code)|description|particulars|qty|quantity|rate|price|rack|bin|remarks)[\t,|;]/i;

const SKIP_LINE_RE =
  /^(bhosari|chakan|mihan|hingna|nagpur|pune|stores?\s+list|excess\s+spare|stock\s+list|updated|date\s*:|contact\s*:|call\s*:|thanks|regards|---+)/i;

function extractQuantity(line: string): { qty: number; stripped: string } {
  // Explicit unit patterns: "14 nos", "6 pcs", "4 nag", "qty 9", "qty: 12", "x 8"
  const explicitPatterns = [
    /\b(?:qty|quantity|q)\s*[:=-]?\s*(\d{1,4})\b/i,
    /\b(\d{1,4})\s*(?:nos\.?|pcs\.?|pieces?|nag|units?|sets?|ea|no\.?)\b/i,
    /\bx\s*(\d{1,4})\b/i,
  ];
  for (const re of explicitPatterns) {
    const m = line.match(re);
    if (m) {
      const val = Number(m[1]);
      if (Number.isFinite(val) && val > 0 && val <= 10000) {
        return { qty: val, stripped: line.replace(m[0], ' ') };
      }
    }
  }
  return { qty: 1, stripped: line };
}

function extractPriceInr(line: string): { price: number | null; stripped: string } {
  const explicitPatterns = [
    /(?:rs\.?|inr|₹|@)\s*[:=-]?\s*(\d{2,6}(?:,\d{3})*(?:\.\d{1,2})?)/i,
    /\b(?:rate|price)\s*[:=-]?\s*(?:rs\.?|₹)?\s*(\d{2,6}(?:,\d{3})*)/i,
  ];
  for (const re of explicitPatterns) {
    const m = line.match(re);
    if (m) {
      const num = Number(m[1].replace(/,/g, ''));
      if (Number.isFinite(num) && num >= 10 && num <= 5000000) {
        return { price: Math.round(num), stripped: line.replace(m[0], ' ') };
      }
    }
  }
  return { price: null, stripped: line };
}

function extractShelfLocation(line: string): { shelf: string; stripped: string } {
  const m = line.match(
    /\b((?:rack|bin|shelf|drawer|hook|bench|bay|almirah|store)\s*[-:#]?\s*[a-z0-9-]{1,12})\b/i
  );
  if (m) {
    return { shelf: m[1].trim(), stripped: line.replace(m[0], ' ') };
  }
  return { shelf: '', stripped: line };
}

function detectCondition(
  line: string
): { isSurplus: boolean; condition: MessyInventoryDraftItem['surplusCondition'] } {
  const lower = line.toLowerCase();
  if (/\b(used|second\s*hand|pre[-\s]*owned|pulled|salvage|dismantled|old\s+stock)\b/.test(lower)) {
    return { isSurplus: true, condition: 'used' };
  }
  if (/\b(refurbished|reconditioned|repaired|overhauled|rewound)\b/.test(lower)) {
    return { isSurplus: true, condition: 'refurbished' };
  }
  const isSurplus =
    /\b(surplus|excess|unused|idle|overstock|dead\s*stock|extra|open\s*box|factory\s*stock)\b/.test(
      lower
    );
  if (/\bopen\s*box\b/.test(lower)) {
    return { isSurplus: true, condition: 'unused_open_box' };
  }
  if (/\b(overstock|oem\s*pack)\b/.test(lower)) {
    return { isSurplus: true, condition: 'oem_overstock' };
  }
  return { isSurplus, condition: 'unused_sealed' };
}

export function matchDraftLineToCatalog(
  rawLine: string,
  catalogParts: CatalogPart[],
  index: number,
  overrides?: {
    description?: string;
    quantity?: number;
    unitPriceInr?: number | null;
    shelfLocation?: string;
    isSurplus?: boolean;
    surplusCondition?: MessyInventoryDraftItem['surplusCondition'];
  }
): MessyInventoryDraftItem {
  // Handle tab/pipe/comma-separated spreadsheet rows cleanly
  const cols = rawLine
    .split(/\t|\|/)
    .map((c) => c.trim())
    .filter(Boolean);

  let descriptionText = overrides?.description ?? rawLine;
  let qty = overrides?.quantity ?? 0;
  let parsedPrice: number | null =
    overrides?.unitPriceInr !== undefined ? overrides.unitPriceInr : null;
  let shelf = overrides?.shelfLocation ?? '';

  if (!overrides?.description && cols.length >= 2) {
    descriptionText = cols[0];
    // Look for numeric qty / price columns
    for (let i = 1; i < cols.length; i++) {
      const col = cols[i];
      if (/^\d{1,4}$/.test(col) && qty === 0) {
        qty = Number(col);
      } else if (/^(?:rs\.?|₹)?\s*\d{2,6}(?:,\d{3})*$/i.test(col) && parsedPrice === null) {
        parsedPrice = Number(col.replace(/[^0-9]/g, ''));
      } else if (/(?:rack|bin|shelf|drawer|inst|bay|hook|bench)/i.test(col) && !shelf) {
        shelf = col;
      }
    }
  }

  // Strip leading numbering like "1)" or "2." or "- "
  const cleanedLine = descriptionText.replace(/^\s*(?:\d{1,3}[).:-]\s*|[-*•]\s*)/, '').trim();

  const qtyRes = qty > 0 ? { qty, stripped: cleanedLine } : extractQuantity(cleanedLine);
  const priceRes =
    parsedPrice !== null ? { price: parsedPrice, stripped: qtyRes.stripped } : extractPriceInr(qtyRes.stripped);
  const shelfRes = shelf ? { shelf, stripped: priceRes.stripped } : extractShelfLocation(priceRes.stripped);

  const condDetected = detectCondition(rawLine);
  const isSurplus = overrides?.isSurplus ?? condDetected.isSurplus;
  const surplusCondition = overrides?.surplusCondition ?? condDetected.condition;

  // Clean noise words so matching engine focuses on part number / dimensions / type
  const queryForMatch = shelfRes.stripped
    .replace(
      /\b(sealed\s*box|unused|used|refurbished|reconditioned|second\s*hand|open\s*box|surplus|overstock|new|original|ready|pickup|available|factory|stock)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  const matched = runMultiStagePartMatching({
    query: queryForMatch || cleanedLine,
    parts: catalogParts,
    suppliers: [],
    inventory: [],
    maxResults: 1,
  });

  const top = matched.results[0];
  const warnings: string[] = [];

  // Never silently assign catalogParts[0] when confidence is low or no real match exists
  const hasReliableMatch = Boolean(top && top.matchPercentage >= 50);
  const chosenPart = hasReliableMatch ? top!.part : null;
  const confidence = top ? Math.min(99, Math.max(0, top.matchPercentage)) : 0;
  const needsManualMatch = !chosenPart;
  const priceMissing = priceRes.price === null;

  if (needsManualMatch) {
    warnings.push('No reliable catalog match (<50%) — select the exact catalog SKU manually before publishing.');
  } else if (confidence < 75) {
    warnings.push('Moderate match confidence — verify SKU and dimensions before publishing.');
  }
  if (priceMissing) {
    warnings.push('Price missing — enter your confirmed unit rate (₹) before publishing.');
  }
  if (qtyRes.qty === 1 && !/\b1\s*(?:no|pc|nag|qty|unit|set)/i.test(rawLine)) {
    warnings.push('Quantity defaulted to 1 — verify physical shelf count.');
  }
  if (surplusCondition === 'used') {
    warnings.push('Detected as USED stock — verify physical condition and confirm before publishing.');
  } else if (surplusCondition === 'refurbished') {
    warnings.push('Detected as REFURBISHED stock — confirm overhaul/testing status before publishing.');
  }

  return {
    id: `draft-${index + 1}-${Date.now().toString(36).slice(-4)}`,
    rawLine: rawLine.trim(),
    matchedPartId: chosenPart ? chosenPart.id : null,
    matchedPartSku: chosenPart ? chosenPart.sku : 'UNMATCHED',
    matchedPartName: chosenPart ? chosenPart.name : cleanedLine,
    category: chosenPart ? chosenPart.category : 'Bearings',
    quantity: Math.max(1, qtyRes.qty),
    // Never silently invent a supplier price when missing
    unitPriceInr: priceRes.price ?? 0,
    priceMissing,
    needsManualMatch,
    confirmedBySupplier: !needsManualMatch && !priceMissing && warnings.length === 0,
    isSurplus,
    surplusCondition,
    shelfLocation: shelfRes.shelf,
    confidence,
    warnings,
  };
}

export function parseMessyInventoryText(
  rawText: string,
  catalogParts: CatalogPart[]
): {
  items: MessyInventoryDraftItem[];
  skippedLines: number;
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3);

  const items: MessyInventoryDraftItem[] = [];
  let skippedLines = 0;

  for (const line of lines) {
    if (HEADER_LINE_RE.test(line) || (SKIP_LINE_RE.test(line) && !/\d{3,4}/.test(line))) {
      skippedLines++;
      continue;
    }
    if (items.length >= 40) break;
    items.push(matchDraftLineToCatalog(line, catalogParts, items.length));
  }

  return { items, skippedLines };
}
