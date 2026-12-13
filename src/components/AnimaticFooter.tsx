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

  // Subtle parallax drift on atmospheric contour arcs & horizon glow
  const arcY = useTransform(scrollYProgress, [0, 1], prefersReduced ? [0, 0] : [48, -12]);
  const arcScale = useTransform(scrollYProgress, [0, 1], prefersReduced ? [1, 1] : [0.94, 1.04]);
  const glowOpacity = useTransform(scrollYProgress, [0.1, 0.9], [0.25, 0.72]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  return (
    <footer
      ref={footerRef}
      className="relative overflow-hidden bg-[#07080A] text-[#F4F4F2] border-t border-white/10"
    >
      {/* Atmospheric architectural contour & orbital glow backdrop */}
      <motion.div
        aria-hidden="true"
        style={{ y: arcY, scale: arcScale, opacity: glowOpacity }}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-36 left-1/2 -translate-x-1/2 w-[920px] h-[420px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(184,243,74,0.14)_0%,rgba(125,160,185,0.06)_45%,transparent_72%)] blur-2xl" />
        <svg
          viewBox="0 0 1440 520"
          fill="none"
          className="absolute inset-x-0 bottom-0 w-full h-full opacity-35"
          preserveAspectRatio="none"
        >
          <path
            d="M-80 490 C 260 220, 620 150, 960 250 C 1180 315, 1340 240, 1520 110"
            stroke="url(#indiq-footer-arc-1)"
            strokeWidth="1.2"
          />
          <path
            d="M-60 520 C 310 300, 690 240, 1040 330 C 1240 382, 1370 330, 1520 220"
            stroke="url(#indiq-footer-arc-2)"
            strokeWidth="1"
            strokeDasharray="6 8"
            className="indiq-corridor-line"
          />
          <circle cx="720" cy="540" r="390" stroke="rgba(215,226,234,0.08)" strokeWidth="1" />
          <circle cx="720" cy="540" r="540" stroke="rgba(184,243,74,0.07)" strokeWidth="1" />
          <defs>
            <linearGradient id="indiq-footer-arc-1" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#646973" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#B8F34A" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#D7E2EA" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="indiq-footer-arc-2" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D7E2EA" stopOpacity="0.08" />
              <stop offset="55%" stopColor="#D7E2EA" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#B8F34A" stopOpacity="0.12" />
            </linearGradient>
          </defs>
        </svg>
      </motion.div>

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pt-16 sm:pt-20 pb-8">
        {/* Top Kinetic Callout Band */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12 sm:pb-14 border-b border-white/10">
          <div className="space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-[#B8F34A]">
              <Compass className="w-3.5 h-3.5" />
              <span>Maharashtra Industrial Spare-Parts Grid</span>
            </div>
            <h2 className="font-kinetic font-extrabold uppercase tracking-tight leading-[0.96] text-3xl sm:text-5xl md:text-6xl indiq-hero-heading">
              Keep Every Plant Running.
            </h2>
            <p className="text-sm sm:text-base text-[#A8B2BC] max-w-xl leading-relaxed">
              Source critical spares across all {districtCount} districts with 2D engineering blueprints,
              interactive 3D assemblies, and direct MIDC counter pickup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <MagneticCtaButton
              label="Browse Spare Catalog"
              onClick={() => onNavigate('discover')}
              variant="signal"
            />
            <button
              type="button"
              onClick={onOpenUrgent}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full border border-white/20 hover:border-[#B8F34A] text-[#D7E2EA] hover:text-[#B8F34A] font-kinetic font-semibold uppercase tracking-wider text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Urgent Breakdown Alert</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            <Magnet padding={40} strength={4}>
              <button
                type="button"
                onClick={scrollToTop}
                aria-label="Back to top"
                title="Back to top"
                className="group inline-flex items-center justify-center w-12 h-12 rounded-full border border-white/20 bg-white/[0.03] hover:bg-[#B8F34A] hover:border-[#B8F34A] text-[#D7E2EA] hover:text-[#09090B] transition-all duration-300 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
              </button>
            </Magnet>
          </div>
        </div>

        {/* 4-Column Industrial Directory & Quick Navigation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 py-12 sm:py-14 border-b border-white/10">
          {/* Col 1: Brand Statement */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#B8F34A] text-[#09090B] font-kinetic font-black text-sm">
                IQ
              </span>
              <span className="font-kinetic font-bold uppercase tracking-wider text-lg text-[#F4F4F2]">
                INDIQ Network
              </span>
            </div>
            <p className="text-sm text-[#98A2AD] leading-relaxed max-w-sm">
              Built for maintenance engineers, store managers, and industrial buyers needing immediate
              spare-part availability across every Maharashtra district.
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 font-mono text-xs text-[#D7E2EA]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#B8F34A]" />
                {verifiedCompanyCount} Verified Companies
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

          {/* Col 2: Plant Departments */}
          <div className="lg:col-span-3 space-y-3.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#7D8792]">
              Plant Departments
            </div>
            <ul className="space-y-2.5">
              {PLANT_DEPARTMENT_META.map((dept) => (
                <li key={dept.id}>
                  <button
                    type="button"
                    onClick={() => onSelectDepartment(dept.id)}
                    className="group inline-flex items-center gap-2 text-sm text-[#C6D0DA] hover:text-[#B8F34A] transition-colors text-left cursor-pointer"
                  >
                    <span>{dept.shortLabel}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Platform Workspaces */}
          <div className="lg:col-span-2 space-y-3.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#7D8792]">
              Platform
            </div>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'Find Spares', view: 'discover' as LandingNavigateTarget },
                { label: '3D Assemblies', view: 'catalog3d' as LandingNavigateTarget },
                { label: 'Nearby Emergency Hub', view: 'pilot' as LandingNavigateTarget },
                { label: 'INDIQ Network', view: 'network' as LandingNavigateTarget },
                { label: 'Register Organization', view: 'register-org' as LandingNavigateTarget },
              ].map((item) => (
                <li key={item.view}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.view)}
                    className="group inline-flex items-center gap-2 text-[#C6D0DA] hover:text-[#B8F34A] transition-colors cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Statewide Corridors */}
          <div className="lg:col-span-3 space-y-3.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#7D8792]">
              Statewide Corridors
            </div>
            <ul className="space-y-2.5 text-sm">
              {STATEWIDE_CORRIDORS.map((item) => (
                <li key={item.districtId}>
                  <button
                    type="button"
                    onClick={() => onOpenDistrict(item.districtId)}
                    className="group inline-flex items-center gap-2 text-[#C6D0DA] hover:text-[#B8F34A] transition-colors text-left cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Monumental Kinetic INDIQ Wordmark (edge-to-edge display with spring letter reveal & hover lift) */}
        <div className="pt-8 sm:pt-10 pb-4 select-none overflow-hidden" aria-label="INDIQ">
          <div className="flex items-baseline justify-between w-full leading-[0.82]">
            {WORDMARK_LETTERS.map((char, index) => (
              <motion.span
                key={`${char}-${index}`}
                initial={prefersReduced ? false : { opacity: 0, y: 72 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{
                  type: 'spring',
                  stiffness: 110,
                  damping: 18,
                  delay: prefersReduced ? 0 : index * 0.065,
                }}
                whileHover={
                  prefersReduced
                    ? undefined
                    : {
                        y: -14,
                        transition: { type: 'spring', stiffness: 320, damping: 18 },
                      }
                }
                className="font-kinetic font-black uppercase text-[21vw] sm:text-[18.5vw] lg:text-[15.5vw] tracking-tighter indiq-hero-heading-lime cursor-default transition-all duration-300 hover:drop-shadow-[0_0_28px_rgba(184,243,74,0.38)]"
              >
                {char}
              </motion.span>
            ))}
          </div>
        </div>

        {/* Clean Bottom Legal Bar */}
        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#7D8792]">
          <div>
            © {new Date().getFullYear()} INDIQ Industrial Intelligence Network · Equal coverage across all{' '}
            {districtCount} Maharashtra districts.
          </div>
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#98A2AD]">
            Find · Match · Dispatch
          </div>
        </div>
      </div>
    </footer>
  );
}
