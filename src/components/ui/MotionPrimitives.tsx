import { useState, type MouseEvent, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const SETTLE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface SpotlightSurfaceProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  asButton?: boolean;
}

/**
 * Precision pointer-tracking spotlight card inspired by Linear & Stripe B2B surfaces.
 * Single-elevation hairline border with subtle optical cobalt refraction on hover.
 */
export function SpotlightSurface({
  children,
  className = '',
  onClick,
  asButton = false,
}: SpotlightSurfaceProps) {
  const prefersReduced = useReducedMotion();
  const [coords, setCoords] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setCoords((prev) => ({ ...prev, active: false }));
  };

  const baseClasses = `relative overflow-hidden rounded-xl bg-white dark:bg-[#0E172A] border border-slate-200/90 dark:border-slate-800/90 transition-colors duration-200 hover:border-slate-300 dark:hover:border-slate-700 ${className}`;

  const overlay = !prefersReduced ? (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 transition-opacity duration-200"
      style={{
        opacity: coords.active ? 1 : 0,
        background: `radial-gradient(360px circle at ${coords.x}px ${coords.y}px, rgba(2, 132, 199, 0.085), transparent 68%)`,
      }}
    />
  ) : null;

  if (asButton) {
    return (
      <button
        type="button"
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={`text-left w-full cursor-pointer ${baseClasses}`}
      >
        {overlay}
        <div className="relative z-10 h-full">{children}</div>
      </button>
    );
  }

  return (
    <div
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={baseClasses}
    >
      {overlay}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

interface MotionRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Compositor-only entrance motion (transform + opacity) with zero DOM gating.
 */
export function MotionReveal({ children, delay = 0, className = '' }: MotionRevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.42, delay, ease: SETTLE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface CorridorNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  companies: number;
}

const CORRIDOR_NODES: CorridorNode[] = [
  { id: 'mh-palghar', label: 'Palghar · Tarapur', sublabel: '15 verified', x: 76, y: 88, companies: 15 },
  { id: 'mh-mumbai-suburban', label: 'Mumbai · Thane', sublabel: '74 verified', x: 96, y: 146, companies: 74 },
  { id: 'mh-raigad', label: 'Raigad · Taloja', sublabel: '16 verified', x: 112, y: 196, companies: 16 },
  { id: 'mh-nashik', label: 'Nashik · Satpur', sublabel: '15 verified', x: 178, y: 92, companies: 15 },
  { id: 'mh-pune', label: 'Pune · Chakan', sublabel: '55 verified', x: 184, y: 184, companies: 55 },
  { id: 'mh-kolhapur', label: 'Kolhapur · Sangli', sublabel: '27 verified', x: 192, y: 266, companies: 27 },
  { id: 'mh-chhatrapati-sambhajinagar', label: 'Sambhajinagar · Waluj', sublabel: '16 verified', x: 288, y: 136, companies: 16 },
  { id: 'mh-solapur', label: 'Solapur · Chincholi', sublabel: '12 verified', x: 306, y: 234, companies: 12 },
  { id: 'mh-nagpur', label: 'Nagpur · Butibori', sublabel: '16 verified', x: 458, y: 112, companies: 16 },
  { id: 'mh-chandrapur', label: 'Chandrapur · Tadali', sublabel: '8 verified', x: 472, y: 192, companies: 8 },
];

const CORRIDOR_EDGES: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [1, 3],
  [1, 4],
  [2, 4],
  [3, 4],
  [3, 6],
  [4, 5],
  [4, 6],
  [4, 7],
  [6, 7],
  [6, 8],
  [8, 9],
  [7, 9],
];

/**
 * Custom architectural vector schematic of Maharashtra's 36-district industrial freight & MIDC corridors.
 */
export function MaharashtraCorridorSchematic({
  onSelectDistrict,
}: {
  onSelectDistrict?: (districtId: string) => void;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>('mh-pune');

  return (
    <div className="relative w-full h-full min-h-[260px] flex flex-col justify-between">
      <svg
        viewBox="0 0 540 300"
        className="w-full h-auto"
        role="img"
        aria-label="Maharashtra MIDC industrial corridor schematic connecting Mumbai, Pune, Nashik, Chhatrapati Sambhajinagar, Kolhapur, and Nagpur"
      >
        <defs>
          <linearGradient id="indiq-schematic-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.06" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.015" />
          </linearGradient>
        </defs>

        {/* Simplified stylized Maharashtra silhouette polygon */}
        <path
          d="M 58 64 L 156 54 L 260 66 L 378 58 L 498 86 L 516 146 L 496 226 L 424 218 L 352 252 L 264 268 L 196 286 L 138 268 L 96 226 L 68 158 Z"
          fill="url(#indiq-schematic-fill)"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1.25"
          className="text-slate-900 dark:text-slate-100"
        />

        {/* Animated corridor freight links */}
        {CORRIDOR_EDGES.map(([aIdx, bIdx]) => {
          const a = CORRIDOR_NODES[aIdx];
          const b = CORRIDOR_NODES[bIdx];
          const active = hoveredId === a.id || hoveredId === b.id;
          return (
            <line
              key={`${a.id}-${b.id}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={active ? '#0284C7' : 'currentColor'}
              strokeOpacity={active ? 0.78 : 0.18}
              strokeWidth={active ? 1.8 : 1}
              className={active ? 'indiq-corridor-line' : 'text-slate-500 dark:text-slate-400'}
            />
          );
        })}

        {/* Interactive MIDC hub nodes */}
        {CORRIDOR_NODES.map((node) => {
          const isHovered = hoveredId === node.id;
          const radius = node.companies >= 50 ? 6.5 : node.companies >= 15 ? 5 : 4;
          return (
            <g
              key={node.id}
              onMouseEnter={() => setHoveredId(node.id)}
              onClick={() => onSelectDistrict?.(node.id)}
              className="cursor-pointer"
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={isHovered ? radius + 7 : radius + 3}
                fill="#0284C7"
                fillOpacity={isHovered ? 0.16 : 0.05}
                className="transition-all duration-200"
              />
              <circle
                cx={node.x}
                cy={node.y}
                r={radius}
                fill={isHovered ? '#0284C7' : '#0F2C59'}
                stroke="#ffffff"
                strokeWidth="1.5"
                className="dark:stroke-[#0E172A] transition-colors duration-200"
              />
              <text
                x={node.x + (node.x > 400 ? -10 : 10)}
                y={node.y - 6}
                textAnchor={node.x > 400 ? 'end' : 'start'}
                className={`text-[10px] font-medium transition-colors ${
                  isHovered
                    ? 'fill-[#0284C7] dark:fill-[#38BDF8] font-semibold'
                    : 'fill-slate-700 dark:fill-slate-300'
                }`}
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                {node.label}
              </text>
              {isHovered && (
                <text
                  x={node.x + (node.x > 400 ? -10 : 10)}
                  y={node.y + 8}
                  textAnchor={node.x > 400 ? 'end' : 'start'}
                  className="text-[9px] fill-slate-500 dark:fill-slate-400"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {node.sublabel}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
        <span>Click any industrial hub to inspect district intelligence</span>
        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
          36/36 districts · 397 companies
        </span>
      </div>
    </div>
  );
}
