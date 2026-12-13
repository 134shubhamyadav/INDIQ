import { useEffect, useState } from 'react';
import { Building2, Factory, Loader2, LogIn, ShieldCheck } from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import type { UserRole } from '../types/indiq';

interface AuthOnboardingViewProps {
  onComplete: () => void;
}

export function AuthOnboardingView({ onComplete }: AuthOnboardingViewProps) {
  const { user, profile, isAdmin, handleGoogleSignIn, saveUserProfile, notify } = useIndiq();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [role, setRole] = useState<UserRole>(profile?.role ?? (isAdmin ? 'admin' : 'buyer'));
  const [organizationName, setOrganizationName] = useState(profile?.organizationName ?? '');
  const [district, setDistrict] = useState(profile?.district ?? 'Pune');
  const [industrialArea, setIndustrialArea] = useState(
    profile?.industrialArea ?? 'Chakan MIDC Phase I–IV'
  );
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setRole(profile.role);
      setOrganizationName(profile.organizationName);
      setDistrict(profile.district);
      setIndustrialArea(profile.industrialArea);
      setPhone(profile.phone);
    } else if (user) {
      setDisplayName(user.displayName ?? '');
    }
  }, [profile, user]);

  const areasForDistrict = MAHARASHTRA_INDUSTRIAL_AREAS.filter((a) => a.district === district);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveUserProfile({
        displayName: displayName.trim() || user?.displayName || 'INDIQ Member',
        role: isAdmin && role === 'admin' ? 'admin' : role === 'admin' ? 'buyer' : role,
        organizationName: organizationName.trim() || 'Maharashtra Industrial Unit',
        district,
        industrialArea,
        phone: phone.trim(),
      });
      onComplete();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-6 py-14">
      <div className="bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 space-y-6">
        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#09090B] dark:text-[#B8F34A] font-semibold">
            INDIQ Workspace Authentication
          </div>
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            {user ? 'Configure your Maharashtra Industrial Workspace' : 'Sign in to INDIQ'}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {user
              ? 'Select whether you operate as a Factory/Buyer procurement team or an Industrial Supplier to customize your workspace.'
              : 'Authenticate securely via Firebase Google Sign-In to persist inventory, RFQs, quotations, and surplus transfer requests.'}
          </p>
        </div>

        {!user ? (
          <div className="space-y-4 pt-2">
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Continue with Google Account
            </button>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center">
              Public catalog search, specification matching, and Maharashtra supplier discovery remain accessible without signing in.
            </p>
          </div>
        ) : (
          <form onSubmit={handleProfileSave} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('buyer')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  role === 'buyer'
                    ? 'border-[#09090B] dark:border-[#B8F34A] bg-zinc-100/80 dark:bg-[#B8F34A]/10'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <Factory className="w-5 h-5 text-[#09090B] dark:text-[#B8F34A] mb-2" />
                <div className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                  Factory / Buyer Team
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Source spare parts, send RFQs, compare quotes, and request factory surplus.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRole('supplier')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  role === 'supplier'
                    ? 'border-[#09090B] dark:border-[#B8F34A] bg-zinc-100/80 dark:bg-[#B8F34A]/10'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <Building2 className="w-5 h-5 text-[#09090B] dark:text-[#B8F34A] mb-2" />
                <div className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                  Industrial Supplier / Dealer
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Manage inventory & CSV stock uploads, confirm stock dates, and quote RFQs.
                </div>
              </button>
            </div>

            {isAdmin && (
              <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#09090B] dark:text-[#F4F4F2]">
                  <ShieldCheck className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A]" />
                  Platform Admin privileges enabled for {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => setRole('admin')}
                  className={`font-semibold cursor-pointer ${
                    role === 'admin' ? 'text-[#09090B] dark:text-[#B8F34A]' : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {role === 'admin' ? 'Selected: Admin' : 'Use Admin Role'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Your Full Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Factory / Business Name
                </label>
                <input
                  type="text"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="e.g. Precision Gears Pvt Ltd"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Maharashtra District
                </label>
                <select
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    const first = MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.district === e.target.value);
                    if (first) setIndustrialArea(first.name);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                >
                  {MAHARASHTRA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  MIDC Industrial Area
                </label>
                <select
                  value={industrialArea}
                  onChange={(e) => setIndustrialArea(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                >
                  {areasForDistrict.map((a) => (
                    <option key={a.id} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Procurement / Maintenance Contact Phone (Optional)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save & Enter Workspace
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
