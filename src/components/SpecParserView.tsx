import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  FileText,
  FileUp,
  GitCompare,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_DISTRICTS } from '../data/maharashtraAreas';
import {
  INVENTORY_STATUS_LABELS,
  type CatalogPart,
  type ExtractedSpecProfile,
  type PartMatchResult,
} from '../types/indiq';

interface SpecParserViewProps {
  onSendToDiscovery: (query: string, district?: string) => void;
  onInspectPart: (part: CatalogPart) => void;
  onOpenRfq: (part: CatalogPart) => void;
  onBroadcastUrgent: (part: CatalogPart, notes?: string) => void;
}

const SAMPLE_MESSY_NOTES = [
  {
    label: 'CNC Spindle Bearing (Kolhapur)',
    text: 'VMC-3 spindle seized during shift B at Shiroli MIDC Kolhapur. Pulled bearing out, race stamped SKF 6205 2RS C3 (maybe 2RSH). Vernier reading ID 25mm, OD 52mm, width 15mm. Rubber seals both sides. Line stopped — need 4 pcs urgently today.',
  },
  {
    label: 'Hydraulic Valve (Chhatrapati Sambhajinagar)',
    text: 'Press #2 hydraulic manifold directional spool valve stuck in Waluj MIDC Chhatrapati Sambhajinagar. Tag barely readable: Bosch Rexroth 4WE6 D6X 24V DC solenoid coil, 315 bar CETOP 3 mount. Looking for exact or Yuken DSG-01 equivalent.',
  },
  {
    label: 'IE3 Motor Breakdown (Chandrapur)',
    text: 'Cooling tower drive motor burnt winding at Chandrapur MIDC. Nameplate: 7.5 kW 10 HP, 415V 3-phase 50Hz, 1440 RPM 4-pole, IE3 efficiency, IEC 132M foot mount B3 IP55 TEFC. Siemens or ABB preferred.',
  },
];

/**
 * Generates a real, standards-compliant minimal PDF-1.4 document in browser memory
 * containing a technical SKF 6205-2RSH / 25x52x15mm datasheet so users can test
 * PDF upload end-to-end with zero external files required.
 */
function buildSampleDatasheetPdfBase64(): string {
  const lines = [
    'INDIQ TECHNICAL COMPONENT DATASHEET (SAMPLE)',
    'Manufacturer: SKF Industrial',
    'Part Number (MPN): 6205-2RSH / Alternative: 6205-2RS1, 6205 DDU',
    'Category: Bearings - Deep Groove Ball Bearing',
    'Inner Diameter (d): 25 mm',
    'Outer Diameter (D): 52 mm',
    'Width (B): 15 mm',
    'Seal Type: 2RS Contact Nitrile Rubber Seals (Both Sides)',
    'Radial Internal Clearance: C3 (High-Speed Electric Motor)',
    'Operating Temperature: -30 to +110 C | Max Speed: 8500 RPM',
    'Plant Location: Chakan MIDC Phase II, Pune, Maharashtra - Urgent Replacement',
  ];

  const streamContent =
    'BT\n/F1 11 Tf\n48 760 Td\n16 TL\n' +
    lines.map((l, idx) => `${idx === 0 ? '' : 'T* '}(${l.replace(/[()\\]/g, '')}) Tj`).join('\n') +
    '\nET';

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return btoa(pdf);
}

export function SpecParserView({
  onSendToDiscovery,
  onInspectPart,
  onOpenRfq,
  onBroadcastUrgent,
}: SpecParserViewProps) {
  const { comparePartIds, toggleComparePart, notify } = useIndiq();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [notes, setNotes] = useState('');
  const [district, setDistrict] = useState('All');
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [pdfSizeKb, setPdfSizeKb] = useState<number>(0);

  const [parsing, setParsing] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedSpecProfile | null>(null);
  const [matches, setMatches] = useState<PartMatchResult[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      notify('Please upload a PDF datasheet (.pdf).', 'warning');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      notify('PDF exceeds the 4 MB free upload limit.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const clean = result.replace(/^data:application\/pdf;base64,/i, '');
      setPdfBase64(clean);
      setPdfFileName(file.name);
      setPdfSizeKb(Math.max(1, Math.round(file.size / 1024)));
      setErrorMsg(null);
      notify(`Attached PDF datasheet: ${file.name}`, 'info');
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSamplePdf = () => {
    const sampleB64 = buildSampleDatasheetPdfBase64();
    setPdfBase64(sampleB64);
    setPdfFileName('SKF_6205-2RSH_C3_Sample_Datasheet.pdf');
    setPdfSizeKb(2);
    setErrorMsg(null);
    notify('Generated sample SKF 6205-2RSH PDF datasheet ready to parse.', 'info');
  };

  const handleParseAndMatch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!notes.trim() && !pdfBase64) {
      setErrorMsg('Paste messy maintenance notes or attach a PDF datasheet first.');
      return;
    }

    setParsing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/specs/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: notes.trim() || undefined,
          pdfBase64: pdfBase64 || undefined,
          fileName: pdfFileName || undefined,
          district,
          maxResults: 10,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to parse specifications.');
      }
      setExtracted(data.extracted as ExtractedSpecProfile);
      setMatches((data.results ?? []) as PartMatchResult[]);
      notify(
        `Extracted ${Object.keys(data.extracted?.specs ?? {}).length} specs and matched ${data.results?.length ?? 0} catalog parts.`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Specification parsing failed.';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setParsing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#09090B] dark:text-[#B8F34A] font-semibold">
            Zero-Cost AI Specification Parser · PDF + Technician Notes
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2]">
            Extract structured specs from PDF datasheets or messy breakdown notes
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-3xl">
            Upload a manufacturer PDF datasheet or paste raw shop-floor notes. INDIQ extracts
            dimensions, MPNs, manufacturer, category, and electrical/fluid specs—then queries the
            8-stage Maharashtra matching engine automatically.
          </p>
        </div>
      </div>

      {/* Input Grid */}
      <form onSubmit={handleParseAndMatch} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* PDF Upload Dropzone */}
        <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                1. Upload PDF Datasheet (Optional)
              </h2>
              <span className="text-[11px] font-mono text-zinc-500">Max 4 MB · Free</span>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileChange(e.dataTransfer.files?.[0] ?? null);
              }}
              className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#09090B] dark:hover:border-[#B8F34A] dark:hover:border-[#B8F34A] rounded-xl p-6 text-center transition-colors space-y-3 bg-zinc-50/50 dark:bg-[#09090B]"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                className="hidden"
              />
              <FileUp className="w-7 h-7 text-[#09090B] dark:text-[#B8F34A] mx-auto" />
              {pdfFileName ? (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] break-all">
                    {pdfFileName}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500">
                    {pdfSizeKb} KB attached · Ready for extraction
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPdfBase64(null);
                      setPdfFileName(null);
                      setPdfSizeKb(0);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline pt-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove PDF
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">
                    Drag & drop a bearing, motor, pump, or valve PDF datasheet here
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#111317] text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] hover:border-[#09090B] dark:hover:border-[#B8F34A] cursor-pointer"
                  >
                    Choose PDF File
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">No PDF handy?</span>
            <button
              type="button"
              onClick={handleLoadSamplePdf}
              className="font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
            >
              Generate & Attach Sample PDF Datasheet →
            </button>
          </div>
        </div>

        {/* Messy Notes Textarea */}
        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
              2. Paste Messy Maintenance / Breakdown Notes
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="parser-district" className="text-zinc-500">
                Filter District:
              </label>
              <select
                id="parser-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="px-2.5 py-1 rounded-md bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-xs"
              >
                <option value="All">All Maharashtra</option>
                {MAHARASHTRA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={5}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Paste WhatsApp message from shift engineer, vernier measurements, nameplate text, or damaged label notes..."
            className="w-full p-3.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-sm text-[#09090B] dark:text-[#F4F4F2] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B] dark:focus:border-[#B8F34A]"
          />

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-zinc-500 font-medium">Sample notes:</span>
            {SAMPLE_MESSY_NOTES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setNotes(sample.text);
                  setErrorMsg(null);
                }}
                className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 hover:border-[#09090B] dark:hover:border-[#B8F34A] text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Uses free-tier Gemini multimodal parser with 100% local `unpdf` + deterministic fallback. Never fabricates missing specs.
            </span>
            <button
              type="submit"
              disabled={parsing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {parsing ? 'Extracting Specs & Matching...' : 'Parse Specs & Match Catalog'}
            </button>
          </div>
        </div>
      </form>

      {/* Extracted Specification Output + Instant Matches */}
      {extracted && (
        <div className="space-y-6">
          <section className="p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <div>
                <div className="text-xs font-mono text-[#09090B] dark:text-[#B8F34A] font-semibold">
                  Structured Extraction Complete · Engine: {extracted.extractionMethod}
                </div>
                <h2 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
                  {extracted.partName || 'Extracted Industrial Component Profile'}
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">{extracted.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => onSendToDiscovery(extracted.synthesizedQuery, district)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#09090B] dark:border-[#B8F34A] text-[#09090B] dark:text-[#B8F34A] text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-[#B8F34A]/10 cursor-pointer shrink-0"
              >
                Open Query in Full Discovery
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-zinc-500 block">Category</span>
                <span className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                  {extracted.category ?? 'Not explicitly stated'}
                </span>
              </div>
              <div>
                <span className="text-zinc-500 block">Manufacturer</span>
                <span className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                  {extracted.manufacturer ?? 'Not stated'}
                </span>
              </div>
              <div>
                <span className="text-zinc-500 block">Detected MPN</span>
                <span className="font-mono font-bold text-[#09090B] dark:text-[#B8F34A]">
                  {extracted.mpn ?? 'None detected'}
                </span>
              </div>
              <div>
                <span className="text-zinc-500 block">Maharashtra Location / Urgency</span>
                <span className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                  {extracted.detectedLocation ?? 'All Maharashtra'}
                  {extracted.detectedUrgency ? ' · URGENT' : ''}
                </span>
              </div>
            </div>

            {Object.keys(extracted.specs).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 p-4 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs">
                {Object.entries(extracted.specs).map(([k, v]) => (
                  <div key={k}>
                    <div className="text-zinc-500 font-mono text-[11px]">{k}</div>
                    <div className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
                      {v}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {extracted.warnings.length > 0 && (
              <div className="space-y-1 text-xs text-amber-700 dark:text-amber-400">
                {extracted.warnings.map((w) => (
                  <div key={w} className="flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="text-[11px] font-mono text-zinc-500">
              Synthesized Matching Query: <strong className="text-zinc-700 dark:text-zinc-300">{extracted.synthesizedQuery}</strong>
            </div>
          </section>

          {/* Instant Matching Engine Results */}
          <section className="space-y-4">
            <h3 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Instant Catalog Matches ({matches.length})
            </h3>
            {matches.length === 0 ? (
              <div className="p-8 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-500">
                No direct catalog matches scored above threshold. Try adding dimensions or MPN details to your notes.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {matches.slice(0, 6).map((res) => {
                  const { part } = res;
                  const topOffer = res.nearbySuppliers[0];
                  const isCompared = comparePartIds.includes(part.id);
                  return (
                    <article
                      key={part.id}
                      className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-xs font-mono text-zinc-500">
                              {part.category} · {part.manufacturer} · {part.sku}
                            </div>
                            <button
                              type="button"
                              onClick={() => onInspectPart(part)}
                              className="text-left font-display font-bold text-base text-[#09090B] dark:text-[#F4F4F2] hover:text-[#09090B] dark:text-[#B8F34A] cursor-pointer mt-0.5"
                            >
                              {part.name}
                            </button>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-lg font-bold text-[#09090B] dark:text-[#B8F34A] tabular-nums">
                              {res.matchPercentage}%
                            </div>
                            <div className="text-[10px] text-zinc-500">match</div>
                          </div>
                        </div>

                        <div className="text-xs font-mono text-zinc-700 dark:text-zinc-300">
                          MPN: <strong>{part.mpn}</strong> · {part.dimensionsSummary}
                        </div>

                        {res.matchingSpecs.length > 0 && (
                          <div className="text-xs text-emerald-700 dark:text-emerald-400 flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>
                              {res.matchingSpecs.map((m) => `${m.attribute}: ${m.actual}`).join(' · ')}
                            </span>
                          </div>
                        )}
                        {res.differences.length > 0 && (
                          <div className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>
                              Review: {res.differences.map((d) => `${d.attribute} ${d.actual} vs ${d.requested}`).join(' · ')}
                            </span>
                          </div>
                        )}

                        {topOffer && (
                          <div className="text-xs text-zinc-600 dark:text-zinc-400 pt-1">
                            Closest stock: <strong>{topOffer.supplierName}</strong> ({topOffer.district}
                            {topOffer.distanceKm !== null ? `, ~${topOffer.distanceKm} km` : ''}) ·{' '}
                            {INVENTORY_STATUS_LABELS[topOffer.status]} · ₹{topOffer.unitPriceInr.toLocaleString('en-IN')}
                            {topOffer.isDemo ? ' · DEMO' : ''}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={() => onOpenRfq(part)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Create RFQ
                        </button>
                        <button
                          type="button"
                          onClick={() => onBroadcastUrgent(part, notes.trim() || extracted.summary)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          Urgent Alert
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleComparePart(part.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                        >
                          <GitCompare className="w-3.5 h-3.5" />
                          {isCompared ? 'In Compare' : 'Compare'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
