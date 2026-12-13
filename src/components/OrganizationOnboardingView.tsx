import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { OFFICIAL_36_MAHARASHTRA_DISTRICTS } from '../data/maharashtra36Districts';
import { apiFetch } from '../lib/apiClient';
import { useDemo } from '../context/DemoContext';
import { useIndiq } from '../context/IndiqContext';
import type { OrganizationLocation, OrganizationProfile, OrganizationType } from '../types/indiq';

interface OrganizationOnboardingViewProps {
  onNavigateAuth?: () => void;
}

const ORG_TYPE_OPTIONS: { value: OrganizationType; label: string }[] = [
  { value: 'msme_factory', label: 'Manufacturing Plant / MSME Factory' },
  { value: 'industrial_supplier', label: 'Industrial Spare Parts Supplier / Dealer' },
  { value: 'oem', label: 'OEM Equipment Manufacturer' },
  { value: 'repair_shop', label: 'Repair, Rewind & Fabrication Workshop' },
  { value: 'logistics_warehouse', label: 'Industrial Corridor Logistics Partner' },
];

export function OrganizationOnboardingView({ onNavigateAuth }: OrganizationOnboardingViewProps) {
  const { user, profile, isAdmin, notify } = useIndiq();
  const { isDemoMode, activeDemoAccount } = useDemo();
  const queryClient = useQueryClient();

  const canSubmit = Boolean(user || isDemoMode);
  const canVerifyOrgs = isAdmin || activeDemoAccount?.roleId === 'platform_admin_sandbox';

  const [legalName, setLegalName] = useState(
    profile?.organizationName || activeDemoAccount?.organizationName || ''
  );
  const [orgType, setOrgType] = useState<OrganizationType>('msme_factory');
  const [primaryDistrict, setPrimaryDistrict] = useState(
    profile?.district || activeDemoAccount?.district || 'Ahilyanagar'
  );
  const [primaryIndustrialArea, setPrimaryIndustrialArea] = useState(
    profile?.industrialArea || activeDemoAccount?.industrialArea || ''
  );
  const [website, setWebsite] = useState('');
  const [gstinOrUdyamNote, setGstinOrUdyamNote] = useState('');
  const [claimedCompanyId, setClaimedCompanyId] = useState('');
  const [capabilitiesText, setCapabilitiesText] = useState(
    'Bearings & Power Transmission, Ash Handling Spares, Industrial Valves'
  );
  const [certificationsText, setCertificationsText] = useState('ISO 9001:2015, Udyam Registered');
  const [locations, setLocations] = useState<OrganizationLocation[]>([
    {
      label: 'Primary Plant / Store',
      district: profile?.district || activeDemoAccount?.district || 'Ahilyanagar',
      industrialArea: profile?.industrialArea || activeDemoAccount?.industrialArea || '',
      address: '',
      pincode: '',
    },
  ]);

  // Live completeness score
  const completenessScore = useMemo(() => {
    let score = 0;
    if (legalName.trim().length >= 3) score += 20;
    if (primaryDistrict.trim()) score += 10;
    if (primaryIndustrialArea.trim()) score += 15;
    if (website.trim()) score += 10;
    if (gstinOrUdyamNote.trim()) score += 15;
    if (capabilitiesText.trim()) score += 15;
    if (certificationsText.trim()) score += 10;
    if (locations.some((l) => l.address.trim().length >= 6)) score += 5;
    return Math.min(100, score);
  }, [
    legalName,
    primaryDistrict,
    primaryIndustrialArea,
    website,
    gstinOrUdyamNote,
    capabilitiesText,
    certificationsText,
    locations,
  ]);

  const orgsQuery = useQuery({
    queryKey: ['indiq-organizations', isDemoMode, user?.uid ?? 'guest'],
    queryFn: async (): Promise<{ organizations: OrganizationProfile[]; sandboxMode: boolean }> => {
      const res = await apiFetch('/api/organizations');
      if (!res.ok) throw new Error('Unable to load organizations.');
      return res.json();
    },
  });

  const registerOrgMutation = useMutation({
    mutationFn: async () => {
      const capabilities = capabilitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const certifications = certificationsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiFetch('/api/organizations', {
        method: 'POST',
        body: JSON.stringify({
          companyName: legalName.trim(),
          organizationType: orgType,
          description: `${legalName.trim()} industrial operations and spares hub in ${primaryIndustrialArea.trim()}, ${primaryDistrict}. Capabilities: ${capabilities.join(', ') || 'Industrial manufacturing & sourcing'}.`,
          district: primaryDistrict,
          industrialArea: primaryIndustrialArea.trim(),
          website: website.trim(),
          businessEmail: user?.email || 'procurement@indiq-demo.local',
          businessPhone: '+91-712-2400100',
          gstin: gstinOrUdyamNote.trim().slice(0, 20),
          claimedCompanyId: claimedCompanyId.trim() || undefined,
          capabilities,
          certifications,
          supplierCategories: capabilities.slice(0, 8),
          documentationNotes: gstinOrUdyamNote.trim(),
          locations: locations.filter((l) => l.label.trim() && l.district.trim()).map((l) => ({
            ...l,
            address: l.address.trim() || `${l.industrialArea || primaryIndustrialArea}, ${l.district}`,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to register organization.');
      return data;
    },
    onSuccess: () => {
      notify(
        'Organization registered with status "pending_review". Admin verification is required before Verified badge is issued.',
        'success'
      );
      void queryClient.invalidateQueries({ queryKey: ['indiq-organizations'] });
    },
    onError: (err) => {
      notify(err instanceof Error ? err.message : 'Registration failed.', 'error');
    },
  });

  const verifyOrgMutation = useMutation({
    mutationFn: async ({
      orgId,
      verificationStatus,
    }: {
      orgId: string;
      verificationStatus: 'verified' | 'rejected';
    }) => {
      const res = await apiFetch(`/api/organizations/${encodeURIComponent(orgId)}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          verificationStatus,
          notes:
            verificationStatus === 'verified'
              ? 'Verified by platform admin after GSTIN/Udyam and industrial address review.'
              : 'Additional industrial registration evidence requested.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification update failed.');
      return data;
    },
    onSuccess: (_d, vars) => {
      notify(`Organization verification updated to ${vars.verificationStatus}.`, 'success');
      void queryClient.invalidateQueries({ queryKey: ['indiq-organizations'] });
    },
    onError: (err) => {
      notify(err instanceof Error ? err.message : 'Verification failed.', 'error');
    },
  });

  const addLocationRow = () => {
    setLocations((prev) => [
      ...prev,
      {
        label: `Unit ${prev.length + 1}`,
        district: primaryDistrict,
        industrialArea: '',
        address: '',
        pincode: '',
      },
    ]);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
          Self-Service Industry Onboarding
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Register Your Factory, Supplier Hub or Repair Workshop
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Onboard your organization across Maharashtra MIDC clusters, declare plant locations and spare-part capabilities, and submit for admin verification. Profiles are never auto-verified.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Onboarding Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Organization Registration & Verification Request
            </h2>
            <span className="text-xs font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
              Profile Completeness: {completenessScore}%
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-sky-600 transition-all"
              style={{ width: `${completenessScore}%` }}
            />
          </div>

          {!canSubmit && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span>Sign in with your account or activate a Demo Sandbox role to submit an organization profile.</span>
              <button
                type="button"
                onClick={onNavigateAuth}
                className="rounded-md bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950"
              >
                Sign In / Demo Mode
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Registered Legal Name *
              </label>
              <input
                type="text"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                placeholder="e.g. Vidarbha Precision Engineering Pvt. Ltd."
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Organization Type *
              </label>
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as OrganizationType)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {ORG_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Primary District (All 36) *
              </label>
              <select
                value={primaryDistrict}
                onChange={(e) => setPrimaryDistrict(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {OFFICIAL_36_MAHARASHTRA_DISTRICTS.map((d) => (
                  <option key={d.districtId} value={d.districtName}>
                    {d.districtName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Primary MIDC / Industrial Area *
              </label>
              <input
                type="text"
                value={primaryIndustrialArea}
                onChange={(e) => setPrimaryIndustrialArea(e.target.value)}
                placeholder="e.g. Any Maharashtra MIDC / Industrial Area"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Official Website (Optional)
              </label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://company.co.in"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                GSTIN / Udyam Reference Note
              </label>
              <input
                type="text"
                value={gstinOrUdyamNote}
                onChange={(e) => setGstinOrUdyamNote(e.target.value)}
                placeholder="e.g. UDYAM-MH-20-XXXXXXX (for admin review)"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Claim Existing Registry ID (Optional)
              </label>
              <input
                type="text"
                value={claimedCompanyId}
                onChange={(e) => setClaimedCompanyId(e.target.value)}
                placeholder="e.g. cmp-ahilyanagar-001"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Spare Parts / Manufacturing Capabilities (comma-separated)
              </label>
              <input
                type="text"
                value={capabilitiesText}
                onChange={(e) => setCapabilitiesText(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Quality Certifications (comma-separated)
              </label>
              <input
                type="text"
                value={certificationsText}
                onChange={(e) => setCertificationsText(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Multi-Location Plant Units */}
          <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <MapPin className="h-3.5 w-3.5 text-sky-600" />
                Plant & Warehouse Locations ({locations.length})
              </span>
              <button
                type="button"
                onClick={addLocationRow}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Location
              </button>
            </div>

            {locations.map((loc, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-950"
              >
                <input
                  type="text"
                  value={loc.label}
                  onChange={(e) =>
                    setLocations((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                    )
                  }
                  placeholder="Unit Label"
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={loc.industrialArea}
                  onChange={(e) =>
                    setLocations((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, industrialArea: e.target.value } : x))
                    )
                  }
                  placeholder="MIDC Area"
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={loc.address}
                  onChange={(e) =>
                    setLocations((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, address: e.target.value } : x))
                    )
                  }
                  placeholder="Plot No. & Street"
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={loc.pincode}
                    onChange={(e) =>
                      setLocations((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, pincode: e.target.value } : x))
                      )
                    }
                    placeholder="Pincode"
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  {locations.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setLocations((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove location"
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <button
              type="button"
              disabled={
                !canSubmit ||
                registerOrgMutation.isPending ||
                legalName.trim().length < 3 ||
                primaryIndustrialArea.trim().length < 2
              }
              onClick={() => registerOrgMutation.mutate()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-50"
            >
              <Building2 className="h-4 w-4" />
              {registerOrgMutation.isPending
                ? 'Submitting for Verification...'
                : 'Submit Organization for Verification Review'}
            </button>
          </div>
        </section>

        {/* Registered Organizations & Admin Approval Queue */}
        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Submitted Organizations ({orgsQuery.data?.organizations.length ?? 0})
              </h2>
              <ShieldCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              All newly onboarded profiles enter <span className="font-mono">pending_review</span> until an INDIQ admin validates industrial documents.
            </p>

            <div className="mt-4 space-y-3">
              {orgsQuery.isLoading ? (
                <div className="h-24 rounded-lg bg-slate-100 dark:bg-slate-800" />
              ) : (orgsQuery.data?.organizations ?? []).length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
                  No self-service organizations submitted in this environment yet. Use the form to onboard your plant or supplier hub.
                </div>
              ) : (
                (orgsQuery.data?.organizations ?? []).map((org) => (
                  <div
                    key={org.id}
                    className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {org.companyName}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {org.industrialArea}, {org.district}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          org.verificationStatus === 'verified'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : org.verificationStatus === 'rejected'
                              ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                              : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        {org.verificationStatus === 'verified' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : org.verificationStatus === 'rejected' ? (
                          <XCircle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {org.verificationStatus.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                      <span>Completeness: {org.profileCompleteness}%</span>
                      <span>·</span>
                      <span>{org.locations.length} location(s)</span>
                      {org.isDemo && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            Demo Sandbox
                          </span>
                        </>
                      )}
                    </div>

                    {canVerifyOrgs && org.verificationStatus === 'pending_review' && (
                      <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() =>
                            verifyOrgMutation.mutate({
                              orgId: org.id,
                              verificationStatus: 'verified',
                            })
                          }
                          className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Approve & Verify
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            verifyOrgMutation.mutate({
                              orgId: org.id,
                              verificationStatus: 'rejected',
                            })
                          }
                          className="rounded-md border border-rose-300 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400"
                        >
                          Request Evidence
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
