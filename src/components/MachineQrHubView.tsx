import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Download,
  MapPin,
  Phone,
  Plus,
  QrCode,
  ScanLine,
  Send,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { MAHARASHTRA_DISTRICTS } from '../data/maharashtraAreas';
import { useCart } from '../context/CartContext';
import {
  type PlantMachineAsset,
  usePlantOps,
} from '../lib/plantOpsStore';
import { buildQrSvgMarkup, generateQrMatrix } from '../lib/qrMatrix';
import type { CatalogPart, InventoryRecord, SupplierProfile } from '../types/indiq';

interface MachineQrHubViewProps {
  catalogParts: CatalogPart[];
  suppliers: SupplierProfile[];
  inventory: InventoryRecord[];
  initialMachineId?: string | null;
  onInspectPart?: (partId: string) => void;
  onSendBomRfq?: (machine: PlantMachineAsset, parts: CatalogPart[]) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

const QRPreviewSvg: React.FC<{ value: string; size?: number }> = ({ value, size = 148 }) => {
  const matrix = useMemo(() => generateQrMatrix(value), [value]);
  const quiet = 2;
  const total = matrix.size + quiet * 2;
  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="rounded-lg border border-zinc-200 bg-white p-1.5"
      aria-label={`QR code for ${value}`}
    >
      <rect width={total} height={total} fill="#FFFFFF" />
      {matrix.modules.map((row, r) =>
        row.map((dark, c) =>
          dark ? (
            <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} fill="#09090B" />
          ) : null
        )
      )}
    </svg>
  );
};

export const MachineQrHubView: React.FC<MachineQrHubViewProps> = ({
  catalogParts,
  suppliers,
  inventory,
  initialMachineId,
  onInspectPart,
  onSendBomRfq,
  onNotify,
}) => {
  const { state, addMachine } = usePlantOps();
  const { addPartToCart } = useCart();

  const [selectedMachineId, setSelectedMachineId] = useState<string>(
    initialMachineId || state.machines[0]?.id || ''
  );
  const [scanMode, setScanMode] = useState<boolean>(Boolean(initialMachineId));
  const [showAddForm, setShowAddForm] = useState(false);

  const [assetCode, setAssetCode] = useState('');
  const [machineName, setMachineName] = useState('');
  const [plantLocation, setPlantLocation] = useState('');
  const [district, setDistrict] = useState('Pune');
  const [oemModel, setOemModel] = useState('');
  const [hourlyLoss, setHourlyLoss] = useState('25000');
  const [selectedPartIds, setSelectedPartIds] = useState<string[]>([
    'part-ahp-operating-shaft-dv200',
    'part-ahp-guide-2in',
  ]);

  const activeMachine =
    state.machines.find((m) => m.id === selectedMachineId) ?? state.machines[0] ?? null;

  const bomParts = useMemo(() => {
    if (!activeMachine) return [];
    return activeMachine.partIds
      .map((pid) => catalogParts.find((p) => p.id === pid))
      .filter((p): p is CatalogPart => Boolean(p));
  }, [activeMachine, catalogParts]);

  const nearbyBomSuppliers = useMemo(() => {
    if (!activeMachine) return [];
    const partIdSet = new Set(activeMachine.partIds);
    const matchingInv = inventory.filter(
      (i) => partIdSet.has(i.partId) && i.status !== 'out_of_stock' && i.quantity > 0
    );
    const bySup = new Map<
      string,
      { supplier: SupplierProfile; matchedParts: string[]; minLeadHours: number }
    >();
    for (const inv of matchingInv) {
      const sup = suppliers.find((s) => s.id === inv.supplierId);
      if (!sup) continue;
      const existing = bySup.get(sup.id);
      if (existing) {
        if (!existing.matchedParts.includes(inv.partSku)) existing.matchedParts.push(inv.partSku);
        existing.minLeadHours = Math.min(existing.minLeadHours, inv.leadTimeHours);
      } else {
        bySup.set(sup.id, {
          supplier: sup,
          matchedParts: [inv.partSku],
          minLeadHours: inv.leadTimeHours,
        });
      }
    }
    return Array.from(bySup.values())
      .sort((a, b) => {
        if (a.supplier.district === activeMachine.district && b.supplier.district !== activeMachine.district) return -1;
        if (b.supplier.district === activeMachine.district && a.supplier.district !== activeMachine.district) return 1;
        return b.matchedParts.length - a.matchedParts.length;
      })
      .slice(0, 6);
  }, [activeMachine, inventory, suppliers]);

  const qrDeepLink = useMemo(() => {
    if (!activeMachine) return '';
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://indiq.industrial';
    return `${origin}/?machine=${encodeURIComponent(activeMachine.id)}`;
  }, [activeMachine]);

  const handleDownloadStickerHtml = () => {
    if (!activeMachine) return;
    const qrSvg = buildQrSvgMarkup(qrDeepLink, 190);
    const bomRows = bomParts
      .map(
        (p) =>
          `<tr><td style="padding:5px 8px;border:1px solid #d4d4d8;font-family:monospace">${p.sku}</td><td style="padding:5px 8px;border:1px solid #d4d4d8">${p.name}</td><td style="padding:5px 8px;border:1px solid #d4d4d8;font-family:monospace">${p.mpn}</td></tr>`
      )
      .join('');
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${activeMachine.assetCode} — INDIQ Shop-Floor QR Asset Sticker</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 720px; margin: 24px auto; padding: 0 16px; color: #09090b; }
    .sticker { border: 2px solid #09090b; border-radius: 10px; padding: 18px; display: flex; gap: 20px; align-items: center; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
    th { background: #f4f4f5; text-align: left; padding: 6px 8px; border: 1px solid #d4d4d8; }
    @media print { .noprint { display: none; } }
  </style>
</head>
<body>
  <button class="noprint" onclick="window.print()" style="float:right;padding:7px 14px;cursor:pointer;font-weight:600">Print QR Sticker</button>
  <div style="font-family:monospace;font-size:11px;color:#52525b;margin-bottom:8px">INDIQ · SHOP-FLOOR BREAKDOWN QR ASSET TAG</div>
  <div class="sticker">
    <div>${qrSvg}</div>
    <div>
      <div style="font-family:monospace;font-size:13px;font-weight:700;color:#2F5E06">${activeMachine.assetCode}</div>
      <h1 style="margin:4px 0;font-size:19px">${activeMachine.machineName}</h1>
      <div style="font-size:13px;color:#3f3f46">${activeMachine.plantLocation} · ${activeMachine.district}</div>
      <div style="font-size:12px;margin-top:6px"><strong>OEM:</strong> ${activeMachine.oemModel}</div>
      <div style="font-family:monospace;font-size:11px;color:#52525b;margin-top:6px">Scan 24x7 for BOM, 3D/2D drawings & emergency MIDC dispatch:<br/>${qrDeepLink}</div>
    </div>
  </div>
  <h2 style="font-size:14px;margin-top:18px">Linked Critical Spare Parts BOM (${bomParts.length})</h2>
  <table>
    <thead><tr><th>SKU</th><th>Component</th><th>OEM MPN</th></tr></thead>
    <tbody>${bomRows}</tbody>
  </table>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeMachine.assetCode.toLowerCase()}-qr-sticker.html`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded printable QR sticker for ${activeMachine.assetCode}.`, 'success');
  };

  const handleAddBomToCart = () => {
    if (!activeMachine || bomParts.length === 0) return;
    let added = 0;
    for (const part of bomParts) {
      const inv = inventory.find((i) => i.partId === part.id && i.status !== 'out_of_stock');
      addPartToCart(part, {
        quantity: 1,
        preferredSupplierId: inv?.supplierId,
        preferredSupplierName: inv?.supplierName,
        notes: `QR BOM breakdown (${activeMachine.assetCode})`,
      });
      added++;
    }
    onNotify(`Added ${added} BOM parts from ${activeMachine.assetCode} to your procurement cart.`, 'success');
  };

  const handleCreateMachine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetCode.trim() || !machineName.trim()) {
      onNotify('Enter an Asset Code and Machine Name to generate a QR tag.', 'warning');
      return;
    }
    const created = addMachine({
      assetCode: assetCode.trim().toUpperCase(),
      machineName: machineName.trim(),
      plantLocation: plantLocation.trim() || `${district} Plant Shop Floor`,
      district,
      department: 'Production & Maintenance',
      oemModel: oemModel.trim() || 'Industrial OEM Equipment',
      criticality: 'High',
      hourlyDowntimeLossInr: Math.max(2000, Number(hourlyLoss) || 25000),
      partIds: selectedPartIds.length > 0 ? selectedPartIds : [catalogParts[0]?.id].filter(Boolean),
      notes: 'QR sticker tagged via INDIQ Shop-Floor Asset Hub.',
    });
    setSelectedMachineId(created.id);
    setShowAddForm(false);
    setAssetCode('');
    setMachineName('');
    setPlantLocation('');
    setOemModel('');
    onNotify(`Generated QR asset tag ${created.assetCode}.`, 'success');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.14em] text-sky-700 dark:text-[#B8F34A]">
            <QrCode className="h-4 w-4" />
            <span>Shop-Floor QR Asset Tagging & 2 AM Scan-to-Source</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            Machine QR Registry & Instant Breakdown BOM
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
            Print physical QR stickers for plant equipment. Scanning a machine sticker opens its exact spare-part BOM, 3D/2D drawings, and nearest open Maharashtra suppliers in one tap.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setScanMode((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              scanMode
                ? 'border-sky-600 bg-sky-600 text-white dark:border-[#B8F34A] dark:bg-[#B8F34A] dark:text-[#09090B]'
                : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-400 dark:border-zinc-700 dark:bg-[#111317] dark:text-zinc-200'
            }`}
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span>{scanMode ? 'Exit 2 AM Scan View' : 'Simulate QR Scan'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3 py-2 text-xs font-semibold text-[#F4F4F2] hover:bg-zinc-800 dark:bg-[#F4F4F2] dark:text-[#09090B] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Machine QR Tag</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateMachine}
          className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111317] space-y-4"
        >
          <div className="text-sm font-semibold text-[#09090B] dark:text-[#F4F4F2]">
            Register Plant Machine & Generate QR Sticker
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">Asset Code *</span>
              <input
                type="text"
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                placeholder="e.g. AHP-DV200-U3-01"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-[#09090B]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">Machine Name *</span>
              <input
                type="text"
                value={machineName}
                onChange={(e) => setMachineName(e.target.value)}
                placeholder="e.g. Boiler Ash Handling Dome Valve #1"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-[#09090B]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">OEM Model / Spec</span>
              <input
                type="text"
                value={oemModel}
                onChange={(e) => setOemModel(e.target.value)}
                placeholder="e.g. Clyde Bergemann DV-200"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-[#09090B]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">District</span>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-[#09090B]"
              >
                {MAHARASHTRA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">Shop-Floor Location</span>
              <input
                type="text"
                value={plantLocation}
                onChange={(e) => setPlantLocation(e.target.value)}
                placeholder="e.g. Bay 3 · Silo Line"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-[#09090B]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">Downtime Loss (₹ / hr)</span>
              <input
                type="number"
                value={hourlyLoss}
                onChange={(e) => setHourlyLoss(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
              />
            </label>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Link Critical Spare Parts to BOM ({selectedPartIds.length} selected)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800">
              {catalogParts.slice(0, 18).map((p) => {
                const checked = selectedPartIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedPartIds((prev) =>
                          prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                        )
                      }
                    />
                    <span className="truncate">{p.sku} · {p.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium dark:border-zinc-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-700 px-4 py-1.5 text-xs font-semibold text-white dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
            >
              Save & Generate QR
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Machine selector list */}
        <div className="lg:col-span-4 space-y-3">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-500">
            Tagged Plant Machines ({state.machines.length})
          </div>
          {state.machines.map((m) => {
            const active = activeMachine?.id === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMachineId(m.id)}
                className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  active
                    ? 'border-sky-600 bg-sky-50/50 dark:border-[#B8F34A] dark:bg-[#B8F34A]/5'
                    : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#111317]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-sky-700 dark:text-[#B8F34A]">
                    {m.assetCode}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    {m.partIds.length} BOM SKUs · {m.district}
                  </span>
                </div>
                <div className="mt-1 font-display text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  {m.machineName}
                </div>
                <div className="mt-1 text-xs text-zinc-500 truncate">{m.plantLocation}</div>
              </button>
            );
          })}
        </div>

        {/* Right: Active Machine QR Sticker + Scan-to-Source BOM */}
        {activeMachine && (
          <div className="lg:col-span-8 space-y-5">
            {scanMode && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    <strong>Shop-Floor QR Resolved:</strong> {activeMachine.assetCode} ·{' '}
                    Est. downtime exposure{' '}
                    <span className="font-mono font-bold tabular-nums">
                      ₹{activeMachine.hourlyDowntimeLossInr.toLocaleString('en-IN')}/hr
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddBomToCart}
                    className="rounded-lg border border-zinc-800/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] dark:bg-[#09090B] dark:text-[#F4F4F2] cursor-pointer"
                  >
                    Stage Full BOM
                  </button>
                  {onSendBomRfq && (
                    <button
                      type="button"
                      onClick={() => onSendBomRfq(activeMachine, bomParts)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#09090B] px-3 py-1 text-xs font-semibold text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                    >
                      <Send className="h-3 w-3" />
                      <span>1-Click Breakdown BOM RFQ</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Printable Sticker Card */}
            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111317] flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                <QRPreviewSvg value={qrDeepLink} size={140} />
                <div className="space-y-1.5">
                  <div className="font-mono text-xs font-bold text-sky-700 dark:text-[#B8F34A]">
                    {activeMachine.assetCode} · {activeMachine.criticality.toUpperCase()}
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2]">
                    {activeMachine.machineName}
                  </h2>
                  <div className="text-xs text-zinc-600 dark:text-zinc-400">
                    {activeMachine.plantLocation} · {activeMachine.district}
                  </div>
                  <div className="text-xs text-zinc-500">
                    OEM: <span className="font-medium text-zinc-800 dark:text-zinc-200">{activeMachine.oemModel}</span>
                  </div>
                  <div className="font-mono text-[11px] text-zinc-400 break-all">
                    Scan link: {qrDeepLink}
                  </div>
                </div>
              </div>

              <div className="flex sm:flex-col gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadStickerHtml}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 hover:border-sky-600/40 dark:border-zinc-700 dark:bg-[#09090B] dark:text-zinc-200 whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Print QR Sticker</span>
                </button>
                {onSendBomRfq && (
                  <button
                    type="button"
                    onClick={() => onSendBomRfq(activeMachine, bomParts)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3 py-2 text-xs font-semibold text-[#F4F4F2] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:text-[#09090B] whitespace-nowrap cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>RFQ Full BOM ({bomParts.length})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Linked Spare Parts BOM */}
            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111317] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  <Wrench className="h-4 w-4 text-sky-700 dark:text-[#B8F34A]" />
                  <span>Machine Spare-Part BOM ({bomParts.length} verified SKUs)</span>
                </div>
                <span className="text-xs text-zinc-500">{activeMachine.notes}</span>
              </div>

              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {bomParts.map((part) => (
                  <div
                    key={part.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span className="font-semibold text-sky-700 dark:text-[#B8F34A]">
                          {part.sku}
                        </span>
                        <span className="text-zinc-400">·</span>
                        <span className="text-zinc-600 dark:text-zinc-400">{part.mpn}</span>
                        <span className="text-zinc-400">·</span>
                        <span className="text-zinc-500 tabular-nums">
                          Ref ₹{part.referencePriceInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        {part.name}
                      </div>
                      <div className="text-xs text-zinc-500 font-mono">
                        {part.dimensionsSummary}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {onInspectPart && (
                        <button
                          type="button"
                          onClick={() => onInspectPart(part.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 hover:border-sky-600/40 dark:border-zinc-700 dark:text-zinc-200 whitespace-nowrap cursor-pointer"
                        >
                          <Box className="h-3.5 w-3.5" />
                          <span>3D / 2D Split</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Nearest Ready Suppliers for this Machine */}
            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111317] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  <MapPin className="h-4 w-4 text-emerald-600 dark:text-[#B8F34A]" />
                  <span>Nearest Open Stock-Holding Suppliers for {activeMachine.assetCode}</span>
                </div>
                <span className="text-xs text-zinc-500">Demo/verified stock coverage</span>
              </div>

              {nearbyBomSuppliers.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No direct local inventory matches loaded; use 1-Click Breakdown BOM RFQ to solicit quotes across Maharashtra.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {nearbyBomSuppliers.map(({ supplier, matchedParts, minLeadHours }) => (
                    <div
                      key={supplier.id}
                      className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#09090B] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#09090B] dark:text-[#F4F4F2] truncate">
                          {supplier.businessName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700 dark:text-[#B8F34A] shrink-0">
                          <ShieldCheck className="h-3 w-3" /> L{supplier.verificationLevel}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {supplier.industrialAreaName}, {supplier.district} · ETA {minLeadHours}h
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-[#B8F34A]" />
                          {matchedParts.length} BOM SKUs
                        </span>
                        {supplier.contactPhone && (
                          <a
                            href={`tel:${supplier.contactPhone}`}
                            className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-sky-700 dark:text-[#B8F34A] hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            <span>{supplier.contactPhone}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
