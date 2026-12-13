import { Database, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';

export function AboutProvenanceView() {
  return (
    <div className="max-w-5xl mx-auto px-6 lg:px-8 py-12 space-y-12">
      <div className="space-y-4">
        <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#09090B] dark:text-[#B8F34A] font-semibold">
          About INDIQ · Architecture & Data Provenance
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#09090B] dark:text-[#F4F4F2]">
          Industrial discovery built on technical honesty.
        </h1>
        <p className="text-base text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-3xl">
          When a CNC spindle bearing or hydraulic directional valve fails in Chakan or Waluj MIDC,
          generic B2B classified portals waste hours with unverified listings and mismatched parts.
          INDIQ prioritizes specification-level accuracy, geographic proximity, stock confirmation
          timestamps, and peer factory surplus coordination.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <MapPin className="w-5 h-5 text-[#09090B] dark:text-[#B8F34A]" />
          <h2 className="font-display font-bold text-base text-[#09090B] dark:text-[#F4F4F2]">
            Officially Referenced MIDC Geography
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            All 16 Maharashtra industrial corridors reference public MIDC GIS portal boundaries and
            MoSPI/Udyam regional industrial clusters across Pune, Mumbai/MMR, Nashik, Chhatrapati
            Sambhajinagar, Nagpur, and Kolhapur.
          </p>
        </div>

        <div className="p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <ShieldCheck className="w-5 h-5 text-[#09090B] dark:text-[#B8F34A]" />
          <h2 className="font-display font-bold text-base text-[#09090B] dark:text-[#F4F4F2]">
            Five-Level Manual Verification
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            INDIQ never auto-awards verified badges. Suppliers progress from Level 1 (Unverified) to
            Level 5 (Stock Recently Confirmed) only via explicit Admin audit logged immutably to
            Firestore.
          </p>
        </div>

        <div className="p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <Database className="w-5 h-5 text-[#09090B] dark:text-[#B8F34A]" />
          <h2 className="font-display font-bold text-base text-[#09090B] dark:text-[#F4F4F2]">
            Explicit DEMO Separation
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Bundled demo suppliers, prices, stock quantities, and sample RFQs are transparently
            labeled <span className="font-mono font-semibold">DEMO</span>. User-submitted inventory,
            RFQs, quotations, and surplus requests are persisted live in Firestore.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
          Official Maharashtra Data References
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <a
            href="https://gis.midcindia.org/MIDCGISPortal/"
            target="_blank"
            rel="noreferrer"
            className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 hover:border-[#09090B] dark:hover:border-[#B8F34A] flex items-center justify-between gap-2"
          >
            <div>
              <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">MIDC GIS Portal</div>
              <div className="text-zinc-500 mt-0.5">Official Maharashtra industrial area map</div>
            </div>
            <ExternalLink className="w-4 h-4 text-zinc-400 shrink-0" />
          </a>
          <a
            href="https://data.gov.in/catalog/udyam-registration-msme-registration"
            target="_blank"
            rel="noreferrer"
            className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 hover:border-[#09090B] dark:hover:border-[#B8F34A] flex items-center justify-between gap-2"
          >
            <div>
              <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">data.gov.in · Udyam MSME</div>
              <div className="text-zinc-500 mt-0.5">Open Government Data (GODL-India)</div>
            </div>
            <ExternalLink className="w-4 h-4 text-zinc-400 shrink-0" />
          </a>
          <a
            href="https://microdata.gov.in/nada/index.php/catalog/asi"
            target="_blank"
            rel="noreferrer"
            className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 hover:border-[#09090B] dark:hover:border-[#B8F34A] flex items-center justify-between gap-2"
          >
            <div>
              <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">MoSPI ASI Microdata</div>
              <div className="text-zinc-500 mt-0.5">Annual Survey of Industries benchmarks</div>
            </div>
            <ExternalLink className="w-4 h-4 text-zinc-400 shrink-0" />
          </a>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
          Indexed Maharashtra MIDC Zones ({MAHARASHTRA_INDUSTRIAL_AREAS.length})
        </h2>
        <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#09090B] text-zinc-500 font-mono uppercase">
                <th className="p-3">Industrial Area</th>
                <th className="p-3">District</th>
                <th className="p-3">Coordinates</th>
                <th className="p-3">Primary Manufacturing Sectors</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {MAHARASHTRA_INDUSTRIAL_AREAS.map((area) => (
                <tr key={area.id}>
                  <td className="p-3 font-semibold text-[#09090B] dark:text-[#F4F4F2]">{area.name}</td>
                  <td className="p-3 text-zinc-600 dark:text-zinc-300">{area.district}</td>
                  <td className="p-3 font-mono text-zinc-500">
                    {area.lat.toFixed(4)}, {area.lng.toFixed(4)}
                  </td>
                  <td className="p-3 text-zinc-600 dark:text-zinc-400">
                    {area.primarySectors.join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
