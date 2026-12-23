import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowUp, ArrowUpRight, Compass, Factory, MapPin, ShieldCheck } from 'lucide-react';
import { Magnet, MagneticCtaButton } from './motion/KineticPrimitives';
import { PLANT_DEPARTMENT_META, type PlantDepartment } from '../types/indiq';
import type { LandingNavigateTarget } from './PublicLanding';

interface AnimaticFooterProps {
  onNavigate: (view: LandingNavigateTarget) => void;
  onSelectDepartment: (dept: PlantDepartment) => void;
  onOpenDistrict: (districtId: string) => void;
  onOpenUrgent: () => void;
  verifiedCompanyCount: number;
  districtCount: number;
  catalogCount: number;
}

const WORDMARK_LETTERS = ['I', 'N', 'D', 'I', 'Q'];

const STATEWIDE_CORRIDORS: Array<{ label: string; districtId: string }> = [
  { label: 'Konkan & Thane Belt', districtId: 'mh-thane' },
  { label: 'Western MH & Pune', districtId: 'mh-pune' },
  { label: 'Vidarbha & Nagpur', districtId: 'mh-nagpur' },
  { label: 'Marathwada & Waluj', districtId: 'mh-chhatrapati-sambhajinagar' },
  { label: 'North MH & Nashik', districtId: 'mh-nashik' },
  { label: 'Kolhapur & Sangli', districtId: 'mh-kolhapur' },
];

export function AnimaticFooter({
  onNavigate,
  onSelectDepartment,
  onOpenDistrict,
  onOpenUrgent,
  verifiedCompanyCount,
  districtCount,
  catalogCount,
}: AnimaticFooterProps) {
  const footerRef = useRef<HTMLElement | null>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: footerRef,
    offset: ['start end', 'end end'],
  });

  const arcY = useTransform(scrollYProgress, [0, 1], prefersReduced ? [0, 0] : [28, -8]);
  const glowOpacity = useTransform(scrollYProgress, [0.1, 0.9], [0.22, 0.65]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  return (
    <footer
      ref={footerRef}
      className="relative overflow-hidden bg-[#09090B] text-[#F4F4F2] border-t border-[#09090B]/15"
    >
      {/* Subtle animated architectural contour geometry */}
      <motion.div
        aria-hidden="true"
        style={{ y: arcY, opacity: glowOpacity }}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-36 left-1/2 -translate-x-1/2 w-[880px] h-[360px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(184,243,74,0.12)_0%,rgba(161,161,170,0.05)_48%,transparent_72%)] blur-2xl" />
        <svg
          viewBox="0 0 1440 480"
          fill="none"
          className="absolute inset-x-0 bottom-0 w-full h-full opacity-35"
          preserveAspectRatio="none"
        >
          <path
            d="M-80 450 C 260 210, 620 145, 960 240 C 1180 302, 1340 230, 1520 105"
            stroke="url(#indiq-footer-arc-1)"
            strokeWidth="1.2"
          />
          <path
            d="M-60 475 C 310 275, 690 220, 1040 310 C 1240 360, 1370 305, 1520 205"
            stroke="url(#indiq-footer-arc-2)"
            strokeWidth="1"
            strokeDasharray="6 8"
            className="indiq-corridor-line"
          />
          <circle cx="720" cy="510" r="360" stroke="rgba(244,244,242,0.08)" strokeWidth="1" />
          <circle cx="720" cy="510" r="500" stroke="rgba(184,243,74,0.07)" strokeWidth="1" />
          <defs>
            <linearGradient id="indiq-footer-arc-1" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#71717A" stopOpacity="0.12" />
              <stop offset="50%" stopColor="#B8F34A" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#F4F4F2" stopOpacity="0.16" />
            </linearGradient>
            <linearGradient id="indiq-footer-arc-2" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F4F4F2" stopOpacity="0.08" />
              <stop offset="55%" stopColor="#F4F4F2" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#B8F34A" stopOpacity="0.12" />
            </linearGradient>
          </defs>
        </svg>
      </motion.div>

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pt-14 sm:pt-18 pb-8">
        {/* Top Action Band */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 sm:pb-12 border-b border-white/10">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-xs text-[#B8F34A]">
              <Compass className="w-3.5 h-3.5" />
              <span>Maharashtra Industrial Spare-Parts Network</span>
            </div>
            <h2 className="font-display font-bold tracking-tight leading-[1.06] text-3xl sm:text-4xl lg:text-5xl text-[#F4F4F2]">
              Keep every production line moving.
            </h2>
            <p className="text-sm sm:text-base text-[#A1A1AA] max-w-xl leading-relaxed">
              Verified spare discovery across all {districtCount} districts with 2D engineering
              drawings, interactive 3D assemblies, and structured supplier RFQs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <MagneticCtaButton
              label="Browse Spare Catalog"
              onClick={() => onNavigate('discover')}
              variant="signal"
            />
            <button
              type="button"
              onClick={onOpenUrgent}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-white/20 hover:border-[#B8F34A] text-[#F4F4F2] hover:text-[#B8F34A] font-display font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Emergency Pickup Hub</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            <Magnet padding={36} strength={4}>
              <button
                type="button"
                onClick={scrollToTop}
                aria-label="Back to top"
                title="Back to top"
                className="group inline-flex items-center justify-center w-11 h-11 rounded-full border border-white/20 bg-white/[0.04] hover:bg-[#B8F34A] hover:border-[#B8F34A] text-[#F4F4F2] hover:text-[#09090B] transition-all duration-200 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4 transition-transform duration-200 group-hover:-translate-y-0.5" />
              </button>
            </Magnet>
          </div>
        </div>

        {/* Clean 4-Column Internal Workspace Directory */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 py-10 sm:py-12 border-b border-white/10">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded bg-[#B8F34A] text-[#09090B] font-display font-bold text-xs">
                IQ
              </span>
              <span className="font-display font-bold tracking-tight text-lg text-[#F4F4F2]">
                INDIQ
              </span>
            </div>
            <p className="text-sm text-[#A1A1AA] leading-relaxed max-w-sm">
              Industrial spare-parts discovery, technical verification, and direct procurement
              connecting factories, dealers, and repair shops across Maharashtra.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 font-mono text-xs text-[#D4D4D8] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#B8F34A]" />
                {verifiedCompanyCount} Stockists
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Factory className="w-3.5 h-3.5 text-[#B8F34A]" />
                {catalogCount} Spare Lines
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#B8F34A]" />
                {districtCount} Districts
              </span>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <div className="font-mono text-xs text-zinc-400">Plant Departments</div>
            <ul className="space-y-2">
              {PLANT_DEPARTMENT_META.map((dept) => (
                <li key={dept.id}>
                  <button
                    type="button"
                    onClick={() => onSelectDepartment(dept.id)}
                    className="group inline-flex items-center gap-1.5 text-sm text-[#D4D4D8] hover:text-[#B8F34A] transition-colors text-left cursor-pointer"
                  >
                    <span>{dept.shortLabel}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <div className="font-mono text-xs text-zinc-400">Workspaces</div>
            <ul className="space-y-2 text-sm">
              {[
                { label: 'User Guide', view: 'guide' as LandingNavigateTarget },
                { label: 'Find Spares', view: 'discover' as LandingNavigateTarget },
                { label: '3D Assemblies', view: 'catalog3d' as LandingNavigateTarget },
                { label: 'Nearby Map', view: 'suppliers' as LandingNavigateTarget },
                { label: 'INDIQ Network', view: 'network' as LandingNavigateTarget },
                { label: 'Buyer & Seller Hub', view: 'workspace' as LandingNavigateTarget },
                { label: 'Register Plant', view: 'register-org' as LandingNavigateTarget },
              ].map((item) => (
                <li key={item.view}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.view)}
                    className="group inline-flex items-center gap-1.5 text-[#D4D4D8] hover:text-[#B8F34A] transition-colors cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <div className="font-mono text-xs text-zinc-400">Statewide Corridors</div>
            <ul className="space-y-2 text-sm">
              {STATEWIDE_CORRIDORS.map((item) => (
                <li key={item.districtId}>
                  <button
                    type="button"
                    onClick={() => onOpenDistrict(item.districtId)}
                    className="group inline-flex items-center gap-1.5 text-[#D4D4D8] hover:text-[#B8F34A] transition-colors text-left cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Kinetic Spring Wordmark */}
        <div className="pt-6 sm:pt-8 pb-3 select-none overflow-hidden" aria-label="INDIQ">
          <div className="flex items-baseline justify-between w-full leading-[0.84]">
            {WORDMARK_LETTERS.map((char, index) => (
              <motion.span
                key={`${char}-${index}`}
                initial={prefersReduced ? false : { opacity: 0, y: 48 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  type: 'spring',
                  stiffness: 120,
                  damping: 20,
                  delay: prefersReduced ? 0 : index * 0.055,
                }}
                whileHover={
                  prefersReduced
                    ? undefined
                    : {
                        y: -10,
                        transition: { type: 'spring', stiffness: 320, damping: 20 },
                      }
                }
                className="font-display font-extrabold uppercase text-[19vw] sm:text-[16vw] lg:text-[13.5vw] tracking-tighter indiq-hero-heading-lime cursor-default"
              >
                {char}
              </motion.span>
            ))}
          </div>
        </div>

        {/* Quiet Legal Bar */}
        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-zinc-400">
          <div>
            © {new Date().getFullYear()} INDIQ Industrial Spare-Parts Network · Coverage across all{' '}
            {districtCount} Maharashtra districts.
          </div>
          <div className="flex items-center gap-4 font-mono text-[11px] text-zinc-400">
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="hover:text-[#B8F34A] transition-colors cursor-pointer"
            >
              Data Transparency
            </button>
            <span aria-hidden="true">·</span>
            <span>Search · Verify · Procure</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
