import { useMemo, useState } from 'react';
import { AlertTriangle, Loader2, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useIndiq } from '../context/IndiqContext';
import { computeFreshnessLabel } from '../lib/matchingEngine';
import { usePlantOps } from '../lib/plantOpsStore';
import {
  VERIFICATION_LEVEL_LABELS,
  type SupplierVerificationLevel,
} from '../types/indiq';
import { DistrictIntelligenceDashboard } from './DistrictIntelligenceDashboard';
import { MlIntelligenceDashboard } from './MlIntelligenceDashboard';

export type AdminTab = 'overview' | 'ml' | 'districts' | 'verification' | 'quality' | 'audit';

export function AdminDashboard({ activeTab }: { activeTab: AdminTab }) {
  const {
    isAdmin,
    catalogParts,
    suppliers,
    inventory,
    auditLogs,
    verifySupplierLevel,
    notify,
  } = useIndiq();

  const { state: plantOps, upsertVerificationEvidence } = usePlantOps();
  const [notesBySupplier, setNotesBySupplier] = useState<Record<string, string>>({});
  const [levelBySupplier, setLevelBySupplier] = useState<
    Record<string, SupplierVerificationLevel>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [vaultDrafts, setVaultDrafts] = useState<
    Record<string, { gstinRef: string; isoCertRef: string; udyamRef: string; status: 'pending_review' | 'verified' | 'flagged'; notes: string }>
  >({});

  const districtData = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of suppliers) {
      map.set(s.district, (map.get(s.district) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([district, count]) => ({ district, count }));
  }, [suppliers]);

  const staleInventory = useMemo(() => {
    return inventory.filter((inv) => {
      const days = (Date.now() - new Date(inv.lastConfirmedAt).getTime()) / (1000 * 60 * 60 * 24);
      return days > 14;
    });
  }, [inventory]);

  if (activeTab === 'ml') {
    return <MlIntelligenceDashboard />;
  }

  if (!isAdmin) {
    return (
      <div className="p-8 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-2">
        <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-sm">
          <AlertTriangle className="w-5 h-5" />
          Admin Access Required
        </div>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          Supplier verification and platform governance controls are strictly restricted to verified Admin accounts by Firestore security rules.
        </p>
      </div>
    );
  }

  const handleSaveVerification = async (supplierId: string, currentLevel: SupplierVerificationLevel) => {
    const nextLevel = levelBySupplier[supplierId] ?? currentLevel;
    const notes = notesBySupplier[supplierId] ?? 'Manual admin audit completed.';
    setSavingId(supplierId);
    try {
      await verifySupplierLevel(supplierId, nextLevel, notes);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update verification level.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {activeTab === 'districts' && <DistrictIntelligenceDashboard />}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              INDIQ Governance & Platform Overview
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Real-time catalog coverage, Maharashtra district supply density, and verification oversight.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500">Catalog Parts</div>
              <div className="font-mono text-2xl font-bold mt-1">{catalogParts.length}</div>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500">Suppliers & Factories</div>
              <div className="font-mono text-2xl font-bold mt-1">{suppliers.length}</div>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500">Stale Inventory (&gt;14d)</div>
              <div className="font-mono text-2xl font-bold text-amber-600 mt-1">
                {staleInventory.length}
              </div>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500">Audit Events Logged</div>
              <div className="font-mono text-2xl font-bold mt-1">{auditLogs.length}</div>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-3">
            <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
              Supplier Distribution Across Maharashtra Districts
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={districtData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.2} />
                  <XAxis dataKey="district" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#09090B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="space-y-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Manual Supplier Verification Console (Levels 1–5)
            </h1>
            <p className="text-xs text-zinc-500 mt-1">
              Changes persist to Firestore <span className="font-mono">supplierVerifications</span> and create immutable audit entries.
            </p>
          </div>
          {/* Verification Evidence Vault (GSTIN / ISO / Udyam) */}
          <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Verification Evidence Vault (GSTIN · ISO 9001 · Udyam MSME)
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Audit submitted statutory credentials before elevating L1 directory accounts into verified L2–L5 suppliers.
              </p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {suppliers.slice(0, 6).map((sup) => {
                const ev = plantOps.verificationEvidence[sup.id];
                const draft = vaultDrafts[sup.id] ?? {
                  gstinRef: ev?.gstinRef ?? '27AABCS1429B1Z1',
                  isoCertRef: ev?.isoCertRef ?? (sup.isoCertifications?.[0] || 'Pending ISO upload'),
                  udyamRef: ev?.udyamRef ?? 'UDYAM-MH-26-0000000',
                  status: ev?.evidenceStatus ?? 'pending_review',
                  notes: ev?.reviewerNotes ?? '',
                };
                return (
                  <div
                    key={sup.id}
                    className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#09090B] space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#09090B] dark:text-[#F4F4F2] truncate">
                        {sup.businessName}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold uppercase ${
                          draft.status === 'verified'
                            ? 'text-emerald-700 dark:text-[#B8F34A]'
                            : draft.status === 'flagged'
                              ? 'text-rose-600'
                              : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {draft.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 font-mono text-[11px]">
                      <input
                        type="text"
                        value={draft.gstinRef}
                        onChange={(e) =>
                          setVaultDrafts((prev) => ({
                            ...prev,
                            [sup.id]: { ...draft, gstinRef: e.target.value },
                          }))
                        }
                        placeholder="GSTIN"
                        className="rounded border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-[#111317]"
                      />
                      <input
                        type="text"
                        value={draft.isoCertRef}
                        onChange={(e) =>
                          setVaultDrafts((prev) => ({
                            ...prev,
                            [sup.id]: { ...draft, isoCertRef: e.target.value },
                          }))
                        }
                        placeholder="ISO 9001 Ref"
                        className="rounded border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-[#111317]"
                      />
                      <input
                        type="text"
                        value={draft.udyamRef}
                        onChange={(e) =>
                          setVaultDrafts((prev) => ({
                            ...prev,
                            [sup.id]: { ...draft, udyamRef: e.target.value },
                          }))
                        }
                        placeholder="Udyam Ref"
                        className="rounded border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-[#111317]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setVaultDrafts((prev) => ({
                            ...prev,
                            [sup.id]: {
                              ...draft,
                              status: e.target.value as 'pending_review' | 'verified' | 'flagged',
                            },
                          }))
                        }
                        className="rounded border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-[#111317]"
                      >
                        <option value="pending_review">Pending Review</option>
                        <option value="verified">Evidence Verified</option>
                        <option value="flagged">Flag Discrepancy</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          upsertVerificationEvidence({
                            supplierId: sup.id,
                            supplierName: sup.businessName,
                            gstinRef: draft.gstinRef,
                            isoCertRef: draft.isoCertRef,
                            udyamRef: draft.udyamRef,
                            evidenceStatus: draft.status,
                            reviewerNotes: draft.notes || 'Admin compliance evidence reviewed.',
                            updatedAt: new Date().toISOString(),
                          });
                          notify(`Updated Verification Evidence Vault for ${sup.businessName}.`, 'success');
                        }}
                        className="px-2.5 py-1 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer"
                      >
                        Save Evidence
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
            {suppliers.map((sup) => {
              const selectedLevel = levelBySupplier[sup.id] ?? sup.verificationLevel;
              return (
                <div
                  key={sup.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A]" />
                      {sup.businessName}
                    </div>
                    <div className="text-zinc-500 font-mono">
                      {sup.industrialAreaName}, {sup.district} · Current: {VERIFICATION_LEVEL_LABELS[sup.verificationLevel]}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedLevel}
                      onChange={(e) =>
                        setLevelBySupplier((prev) => ({
                          ...prev,
                          [sup.id]: Number(e.target.value) as SupplierVerificationLevel,
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                    >
                      {([1, 2, 3, 4, 5] as SupplierVerificationLevel[]).map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {VERIFICATION_LEVEL_LABELS[lvl]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={notesBySupplier[sup.id] ?? ''}
                      onChange={(e) =>
                        setNotesBySupplier((prev) => ({ ...prev, [sup.id]: e.target.value }))
                      }
                      placeholder="Verification notes..."
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 w-48"
                    />
                    <button
                      type="button"
                      disabled={savingId === sup.id}
                      onClick={() => void handleSaveVerification(sup.id, sup.verificationLevel)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer"
                    >
                      {savingId === sup.id && <Loader2 className="w-3 h-3 animate-spin" />}
                      Save Level
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'quality' && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            Data Freshness & Stale Stock Audit ({staleInventory.length} flagged)
          </h1>
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-xs">
            {staleInventory.map((inv) => (
              <div key={inv.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                    {inv.partName} ({inv.partSku})
                  </div>
                  <div className="text-zinc-500">
                    {inv.supplierName} · {inv.district}
                  </div>
                </div>
                <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                  {computeFreshnessLabel(inv.lastConfirmedAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            Immutable Platform Audit Logs ({auditLogs.length})
          </h1>
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-mono font-semibold text-[#09090B] dark:text-[#B8F34A]">
                    {log.action} · {log.entityType} ({log.entityId})
                    {log.isDemo ? ' · DEMO' : ''}
                  </div>
                  <div className="text-[#09090B] dark:text-zinc-200 mt-0.5">{log.summary}</div>
                  <div className="text-zinc-500 mt-0.5">Actor: {log.actorEmail}</div>
                </div>
                <span className="font-mono text-zinc-400 shrink-0">
                  {log.createdAt.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
