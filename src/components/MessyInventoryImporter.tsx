import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_DISTRICTS } from '../data/maharashtraAreas';
import { SAMPLE_MESSY_STOCK_PRESETS } from '../lib/messyInventoryParser';
import type { InventoryRecord, MessyInventoryDraftItem, SupplierProfile } from '../types/indiq';

interface MessyInventoryImporterProps {
  defaultDistrict?: string;
  defaultArea?: string;
  defaultOrgName?: string;
  defaultSupplierType?: SupplierProfile['entityType'];
  onPublished?: (count: number) => void;
}

export function MessyInventoryImporter({
  defaultDistrict = 'Ahilyanagar',
  defaultArea = 'MIDC Industrial Area',
  defaultOrgName,
  defaultSupplierType = 'participating_factory',
  onPublished,
}: MessyInventoryImporterProps) {
  const {
    user,
    profile,
    catalogParts,
    suppliers,
    addInventoryRecord,
    addSessionDemoInventory,
    notify,
  } = useIndiq();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [imageFileName, setImageFileName] = useState<string | null>(null);

  const [storeName, setStoreName] = useState(
    defaultOrgName || profile?.organizationName || 'Plant Maintenance Stores [Demo]'
  );
  const [supplierType, setSupplierType] = useState<SupplierProfile['entityType']>(defaultSupplierType);
  const [district, setDistrict] = useState(profile?.district || defaultDistrict);
  const [industrialArea, setIndustrialArea] = useState(profile?.industrialArea || defaultArea);

  const [parsing, setParsing] = useState(false);
  const [parseSummary, setParseSummary] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<MessyInventoryDraftItem[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [publishedCount, setPublishedCount] = useState<number | null>(null);

  const handleImageSelect = (file: File | null) => {
    if (!file) return;
    const allowed: Array<'image/jpeg' | 'image/png' | 'image/webp'> = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];
    if (!allowed.includes(file.type as 'image/jpeg' | 'image/png' | 'image/webp')) {
      setParseError('Upload a JPEG, PNG, or WebP photo of your paper stock register or shelf bin.');
      return;
    }
    if (file.size > 4.2 * 1024 * 1024) {
      setParseError('Photo exceeds 4.2 MB. Crop or take a smaller photo and retry.');
      return;
    }
    setParseError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setImageBase64(String(reader.result || ''));
      setImageMimeType(file.type as 'image/jpeg' | 'image/png' | 'image/webp');
      setImageFileName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleParse = async () => {
    if (!rawText.trim() && !imageBase64) {
      setParseError('Paste messy WhatsApp/Excel stock lines or upload a photo of a paper stock register.');
      return;
    }

    setParsing(true);
    setParseError(null);
    setParseSummary(null);
    setPublishedCount(null);

    try {
      const res = await fetch('/api/inventory/parse-messy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: rawText.trim() || undefined,
          imageBase64: imageBase64 || undefined,
          imageMimeType: imageBase64 ? imageMimeType : undefined,
          defaultDistrict: district,
          defaultArea: industrialArea,
        }),
      });
      const payload = (await res.json()) as {
        items?: MessyInventoryDraftItem[];
        summary?: string;
        error?: string;
      };
      if (!res.ok) {
        setParseError(payload.error || 'Could not parse stock input.');
        return;
      }
      setDrafts(payload.items ?? []);
      setParseSummary(payload.summary ?? `Parsed ${(payload.items ?? []).length} line(s).`);
    } catch {
      setParseError('Network error calling stock parser. Retry in a moment.');
    } finally {
      setParsing(false);
    }
  };

  const updateDraft = (id: string, patch: Partial<MessyInventoryDraftItem>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const isDraftPublishable = (d: MessyInventoryDraftItem) =>
    Boolean(d.matchedPartId) &&
    d.quantity > 0 &&
    d.unitPriceInr > 0 &&
    (d.confirmedBySupplier ?? (d.warnings.length === 0 && !d.needsManualMatch && !d.priceMissing));

  const readyDrafts = drafts.filter(isDraftPublishable);
  const reviewPendingCount = drafts.length - readyDrafts.length;

  const handlePublish = async () => {
    const valid = drafts.filter(isDraftPublishable);
    if (valid.length === 0) {
      notify(
        'Select a catalog SKU, enter a unit rate (> ₹0), and confirm any flagged rows before publishing.',
        'warning'
      );
      return;
    }

    setPublishing(true);
    try {
      if (user) {
        let saved = 0;
        for (const item of valid) {
          const part = catalogParts.find((p) => p.id === item.matchedPartId);
          if (!part) continue;
          await addInventoryRecord({
            supplierName: storeName.trim() || profile?.organizationName || 'Industrial Store',
            supplierType,
            partId: part.id,
            partSku: part.sku,
            partName: part.name,
            category: part.category,
            quantity: item.quantity,
            unitPriceInr: item.unitPriceInr,
            moq: 1,
            leadTimeHours: 1,
            status: item.quantity <= 2 ? 'low_stock' : 'in_stock',
            isSurplus: item.isSurplus,
            isShared: true,
            surplusCondition: item.isSurplus ? item.surplusCondition : undefined,
            district,
            industrialAreaName: industrialArea,
          });
          saved++;
        }
        setPublishedCount(saved);
        setDrafts((prev) => prev.filter((d) => !valid.some((v) => v.id === d.id)));
        onPublished?.(saved);
      } else {
        // Frictionless live-session publishing when not signed into Google
        const now = new Date().toISOString();
        const sessionRecords: InventoryRecord[] = valid
          .map((item, idx) => {
            const part = catalogParts.find((p) => p.id === item.matchedPartId);
            if (!part) return null;
            const districtSupplier = suppliers.find((s) => s.district === district);
            return {
              id: `inv-session-${Date.now()}-${idx}`,
              supplierId: districtSupplier?.id || suppliers[0]?.id || 'sup-demo-session-local',
              supplierName: `${storeName.trim()} [Live Session Import]`,
              supplierType,
              partId: part.id,
              partSku: part.sku,
              partName: part.name,
              category: part.category,
              quantity: item.quantity,
              unitPriceInr: item.unitPriceInr,
              moq: 1,
              leadTimeHours: 1,
              status: (item.quantity <= 2 ? 'low_stock' : 'in_stock') as InventoryRecord['status'],
              isSurplus: item.isSurplus,
              surplusCondition: item.isSurplus ? item.surplusCondition : undefined,
              district,
              industrialAreaName: industrialArea,
              lastConfirmedAt: now,
              provenance: 'supplier_submitted' as const,
              isDemo: false,
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);

        addSessionDemoInventory(sessionRecords);
        setPublishedCount(sessionRecords.length);
        setDrafts((prev) => prev.filter((d) => !valid.some((v) => v.id === d.id)));
        onPublished?.(sessionRecords.length);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to publish imported stock.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
            Imperfect Data Intake · Paper Register / WhatsApp / Excel
          </div>
          <h3 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
            Messy Stock Register &amp; Photo Digitizer
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {SAMPLE_MESSY_STOCK_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setRawText(preset.text);
                setImageBase64(null);
                setImageFileName(null);
                setParseError(null);
              }}
              className="px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:border-[#09090B] dark:hover:border-[#B8F34A] transition-colors cursor-pointer"
            >
              Load: {preset.sourceKind}
            </button>
          ))}
        </div>
      </div>

      {/* Store Metadata Row */}
      <div className="p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
              Store / Plant / Shop Name
            </label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[#09090B] dark:text-[#F4F4F2]"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
              Source Type
            </label>
            <select
              value={supplierType}
              onChange={(e) => setSupplierType(e.target.value as SupplierProfile['entityType'])}
              className="w-full px-3 py-2 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[#09090B] dark:text-[#F4F4F2]"
            >
              <option value="participating_factory">Factory Surplus Stores</option>
              <option value="repair_shop">Local Repair Shop / Workshop</option>
              <option value="authorized_dealer">Authorized Dealer</option>
              <option value="industrial_supplier">Industrial Supplier</option>
            </select>
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
              District
            </label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[#09090B] dark:text-[#F4F4F2]"
            >
              {MAHARASHTRA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
              MIDC / MIHAN Zone
            </label>
            <input
              type="text"
              value={industrialArea}
              onChange={(e) => setIndustrialArea(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[#09090B] dark:text-[#F4F4F2]"
            />
          </div>
        </div>

        {/* Input Grid: Messy Text + Photo Register Upload */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 space-y-1.5">
            <label className="flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <ClipboardPaste className="w-3.5 h-3.5 text-zinc-500" />
                Paste WhatsApp stock message, Excel/Sheets rows, or typed paper register notes
              </span>
              <span className="font-mono text-[10px] text-zinc-400">Works offline + AI assisted</span>
            </label>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={'e.g.\nSKF 6205 2RS bearing - 14 nos sealed Rs 370 rack A2 surplus\nRexroth 4WE6 24V valve - 2 pcs unused 7400 shelf H-4'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 font-mono text-xs text-[#09090B] dark:text-[#F4F4F2] focus:outline-none focus:border-[#09090B] dark:focus:border-[#B8F34A]"
            />
          </div>

          <div className="lg:col-span-4 flex flex-col justify-between rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-4 bg-[#F4F4F2]/40 dark:bg-[#09090B]/60">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                <Camera className="w-4 h-4 text-zinc-600 dark:text-[#B8F34A]" />
                Paper Stock Register Photo (OCR)
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Snap a handwritten storekeeper ledger, printed stock sheet, or bin card (JPEG/PNG/WebP up to 4 MB).
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleImageSelect(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </div>

            <div className="mt-3 space-y-2">
              {imageFileName ? (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono">
                  <span className="truncate text-[#09090B] dark:text-[#F4F4F2]">{imageFileName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setImageBase64(null);
                      setImageFileName(null);
                    }}
                    className="text-zinc-500 hover:text-red-500 cursor-pointer shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {imageFileName ? 'Replace Register Photo' : 'Upload Register Photo'}
              </button>
            </div>
          </div>
        </div>

        {/* Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            {parseSummary && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-[#B8F34A] font-medium">
                <Sparkles className="w-3.5 h-3.5" />
                {parseSummary}
              </span>
            )}
            {publishedCount !== null && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-[#B8F34A] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Published {publishedCount} stock line(s) — immediately searchable by nearby factories!
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={parsing}
            onClick={() => void handleParse()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60"
          >
            {parsing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" />
            )}
            {parsing ? 'Extracting & Matching SKUs…' : 'Extract & Match to Catalog'}
          </button>
        </div>

        {parseError && (
          <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{parseError}</span>
          </div>
        )}

        {/* Review & Confirm Grid */}
        {drafts.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                Verify Extracted Stock Lines ({readyDrafts.length}/{drafts.length} ready)
                {reviewPendingCount > 0 && (
                  <span className="ml-2 text-amber-700 dark:text-amber-400 font-normal">
                    · {reviewPendingCount} line(s) require SKU, price, or confirmation before publishing
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={publishing || readyDrafts.length === 0}
                onClick={() => void handlePublish()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-bold hover:opacity-90 transition cursor-pointer disabled:opacity-45"
              >
                {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                {user
                  ? `Publish ${readyDrafts.length} Confirmed Line(s)`
                  : `Publish ${readyDrafts.length} Confirmed Line(s) to Live Pool`}
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F4F4F2] dark:bg-[#09090B] text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-3 py-2.5">Raw Storekeeper Entry</th>
                    <th className="px-3 py-2.5">Matched Catalog Part</th>
                    <th className="px-3 py-2.5 w-20">Qty</th>
                    <th className="px-3 py-2.5 w-28">Rate (₹)</th>
                    <th className="px-3 py-2.5 w-32">Condition</th>
                    <th className="px-3 py-2.5 w-24">Confirm</th>
                    <th className="px-3 py-2.5 w-16 text-right">Match</th>
                    <th className="px-2 py-2.5 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {drafts.map((row) => {
                    const rowReady = isDraftPublishable(row);
                    const needsPrice = row.unitPriceInr <= 0;
                    const needsSku = !row.matchedPartId;
                    return (
                      <tr
                        key={row.id}
                        className={`align-top ${
                          !rowReady ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                        }`}
                      >
                        <td className="px-3 py-2.5 max-w-[220px]">
                          <div className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300 break-words">
                            {row.rawLine}
                          </div>
                          {row.warnings.length > 0 && (
                            <div className="text-[10px] text-amber-700 dark:text-amber-400 mt-1 space-y-0.5">
                              {row.warnings.slice(0, 2).map((w, idx) => (
                                <div key={idx}>{w}</div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 min-w-[230px]">
                          <select
                            value={row.matchedPartId ?? ''}
                            onChange={(e) => {
                              const nextPart = catalogParts.find((p) => p.id === e.target.value);
                              if (nextPart) {
                                updateDraft(row.id, {
                                  matchedPartId: nextPart.id,
                                  matchedPartSku: nextPart.sku,
                                  matchedPartName: nextPart.name,
                                  category: nextPart.category,
                                  needsManualMatch: false,
                                });
                              } else {
                                updateDraft(row.id, {
                                  matchedPartId: null,
                                  matchedPartSku: 'UNMATCHED',
                                  needsManualMatch: true,
                                  confirmedBySupplier: false,
                                });
                              }
                            }}
                            className={`w-full px-2 py-1.5 rounded bg-[#F4F4F2]/70 dark:bg-[#09090B] border text-xs text-[#09090B] dark:text-[#F4F4F2] ${
                              needsSku
                                ? 'border-amber-500 dark:border-amber-400'
                                : 'border-zinc-200 dark:border-zinc-800'
                            }`}
                          >
                            <option value="">-- Select matching catalog SKU --</option>
                            {catalogParts.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.sku} · {p.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min={1}
                            value={row.quantity}
                            onChange={(e) =>
                              updateDraft(row.id, { quantity: Math.max(1, Number(e.target.value) || 1) })
                            }
                            className="w-16 px-2 py-1.5 rounded bg-[#F4F4F2]/70 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 font-mono tabular-nums text-[#09090B] dark:text-[#F4F4F2]"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min={0}
                            value={row.unitPriceInr || ''}
                            placeholder="Enter ₹"
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              updateDraft(row.id, {
                                unitPriceInr: val,
                                priceMissing: val <= 0,
                              });
                            }}
                            className={`w-24 px-2 py-1.5 rounded bg-[#F4F4F2]/70 dark:bg-[#09090B] border font-mono tabular-nums text-[#09090B] dark:text-[#F4F4F2] ${
                              needsPrice
                                ? 'border-amber-500 dark:border-amber-400'
                                : 'border-zinc-200 dark:border-zinc-800'
                            }`}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            value={row.surplusCondition}
                            onChange={(e) => {
                              const cond = e.target.value as MessyInventoryDraftItem['surplusCondition'];
                              updateDraft(row.id, {
                                surplusCondition: cond,
                                isSurplus: cond !== 'unused_sealed' ? true : row.isSurplus,
                              });
                            }}
                            className="w-32 px-2 py-1.5 rounded bg-[#F4F4F2]/70 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[11px] text-[#09090B] dark:text-[#F4F4F2]"
                          >
                            <option value="unused_sealed">New / Sealed</option>
                            <option value="unused_open_box">Unused Open Box</option>
                            <option value="oem_overstock">OEM Overstock</option>
                            <option value="refurbished">Refurbished</option>
                            <option value="used">Used / Salvage</option>
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer pt-1">
                            <input
                              type="checkbox"
                              disabled={needsSku || needsPrice}
                              checked={Boolean(row.confirmedBySupplier) && !needsSku && !needsPrice}
                              onChange={(e) =>
                                updateDraft(row.id, { confirmedBySupplier: e.target.checked })
                              }
                              className="rounded border-zinc-300"
                            />
                            <span
                              className={`text-[11px] font-medium ${
                                rowReady
                                  ? 'text-emerald-700 dark:text-[#B8F34A]'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {needsSku ? 'Pick SKU' : needsPrice ? 'Add ₹' : rowReady ? 'Ready' : 'Confirm'}
                            </span>
                          </label>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <span
                            className={
                              row.confidence >= 70
                                ? 'text-emerald-700 dark:text-[#B8F34A] font-semibold'
                                : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {row.confidence}%
                          </span>
                        </td>
                        <td className="px-2 py-2.5">
                          <button
                            type="button"
                            onClick={() => removeDraft(row.id)}
                            aria-label="Remove row"
                            className="p-1 text-zinc-400 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
