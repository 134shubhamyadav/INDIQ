import { useRef } from 'react';
import { Download, FileText } from 'lucide-react';
import type { CatalogPart, PartDiagramType } from '../types/indiq';

interface PartTechnicalDiagramProps {
  part: Pick<
    CatalogPart,
    'name' | 'sku' | 'mpn' | 'category' | 'department' | 'dimensionsSummary' | 'specifications' | 'diagramType'
  >;
  className?: string;
  compact?: boolean;
  showActions?: boolean;
}

interface CadTheme {
  accent: string;
  muted: string;
  stroke: string;
  hatchSteel: string;
  hatchBronze: string;
  hatchSeal: string;
  arrowId: string;
  arrowStartId: string;
}

function getSpecVal(
  specs: Record<string, string | number | boolean> | undefined,
  keys: string[],
  fallback: string
): string {
  if (!specs) return fallback;
  for (const k of keys) {
    if (specs[k] !== undefined && specs[k] !== null && String(specs[k]).trim() !== '') {
      return String(specs[k]);
    }
  }
  return fallback;
}

/**
 * Reusable engineering dimension line with extension ticks, arrowheads, and readable label.
 */
function DimLine({
  x1,
  y1,
  x2,
  y2,
  label,
  theme,
  offset = 0,
  vertical = false,
  fontSize = 8,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
  theme: CadTheme;
  offset?: number;
  vertical?: boolean;
  fontSize?: number;
}) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={theme.accent}
        strokeWidth="0.95"
        markerStart={`url(#${theme.arrowStartId})`}
        markerEnd={`url(#${theme.arrowId})`}
      />
      {vertical ? (
        <text
          x={mx + offset}
          y={my + 2.5}
          textAnchor={offset < 0 ? 'end' : 'start'}
          fontSize={fontSize}
          fontWeight="600"
          fill={theme.accent}
          fontFamily="'IBM Plex Mono', 'JetBrains Mono', monospace"
        >
          {label}
        </text>
      ) : (
        <text
          x={mx}
          y={my + offset}
          textAnchor="middle"
          fontSize={fontSize}
          fontWeight="600"
          fill={theme.accent}
          fontFamily="'IBM Plex Mono', 'JetBrains Mono', monospace"
        >
          {label}
        </text>
      )}
    </g>
  );
}

/**
 * Reusable angled leader callout pointing from a feature to a clean label.
 */
function Callout({
  px,
  py,
  tx,
  ty,
  label,
  theme,
  align = 'start',
}: {
  px: number;
  py: number;
  tx: number;
  ty: number;
  label: string;
  theme: CadTheme;
  align?: 'start' | 'end';
}) {
  const elbowX = align === 'start' ? tx - 4 : tx + 4;
  return (
    <g>
      <circle cx={px} cy={py} r="1.9" fill={theme.accent} />
      <polyline
        points={`${px},${py} ${elbowX},${ty} ${tx},${ty}`}
        stroke={theme.stroke}
        strokeOpacity="0.6"
        strokeWidth="0.8"
        fill="none"
      />
      <text
        x={align === 'start' ? tx + 2.5 : tx - 2.5}
        y={ty + 2.5}
        textAnchor={align}
        fontSize="6.7"
        fill={theme.stroke}
        fillOpacity="0.88"
        fontFamily="'IBM Plex Mono', 'JetBrains Mono', monospace"
      >
        {label}
      </text>
    </g>
  );
}

function renderGeometry(
  type: PartDiagramType,
  specs: Record<string, string | number | boolean> | undefined,
  dimSummary: string,
  theme: CadTheme
) {
  const { accent, stroke: strokeMain, hatchSteel, hatchBronze, hatchSeal } = theme;
  const mono = "'IBM Plex Mono', 'JetBrains Mono', monospace";

  const dn = getSpecVal(specs, ['nominalSize', 'nominalBore', 'nominalValveSize', 'connectionSize', 'portSize'], '');
  const f2f = getSpecVal(specs, ['faceToFaceMm', 'overallHeightMm', 'heightMm', 'lengthMm', 'faceLengthMm'], '');
  const pcd = getSpecVal(specs, ['flangePcdMm', 'outerDiameterMm', 'rollerDiameterMm', 'outerRingOdMm'], '');
  const idMm = getSpecVal(specs, ['boreMm', 'innerDiameterMm', 'suctionBoreMm', 'shaftDiameterMm', 'pinBoreMm'], '');
  const odMm = getSpecVal(specs, ['outerDiameterMm', 'odMm', 'flangeOdMm'], '');
  const widthMm = getSpecVal(specs, ['widthMm', 'thicknessMm', 'wallThicknessMm', 'strokeMm', 'pitchMm'], '');
  const flangeOd = getSpecVal(specs, ['flangeOdMm', 'bonnetFlangeOdMm'], '');

  switch (type) {
    // ── 1. OPERATING SHAFT (Multi-view Elevation + Keyway End Section A-A) ──
    case 'operating_shaft':
      return (
        <g>
          {/* Longitudinal Centerline */}
          <line x1="26" y1="98" x2="254" y2="98" stroke={accent} strokeOpacity="0.55" strokeWidth="0.8" strokeDasharray="10 3 2 3" />

          {/* Left Square Actuator Drive Tang */}
          <rect x="38" y="86" width="32" height="24" rx="1" stroke={strokeMain} strokeWidth="1.6" fill={accent} fillOpacity="0.1" />
          <line x1="38" y1="92" x2="70" y2="92" stroke={strokeMain} strokeOpacity="0.45" strokeWidth="0.9" />
          <line x1="38" y1="104" x2="70" y2="104" stroke={strokeMain} strokeOpacity="0.45" strokeWidth="0.9" />

          {/* Left Journal Step + Gland Seal Sleeve */}
          <rect x="70" y="80" width="44" height="36" stroke={strokeMain} strokeWidth="1.6" fill={`url(#${hatchSteel})`} fillOpacity="0.22" />
          <rect x="78" y="76" width="28" height="4" stroke={accent} strokeWidth="1.1" fill={`url(#${hatchSeal})`} />
          <rect x="78" y="116" width="28" height="4" stroke={accent} strokeWidth="1.1" fill={`url(#${hatchSeal})`} />

          {/* Bronze Thrust Collar Shoulder */}
          <rect x="114" y="68" width="24" height="60" rx="1.5" stroke={strokeMain} strokeWidth="1.7" fill={`url(#${hatchBronze})`} />
          <line x1="114" y1="80" x2="138" y2="80" stroke={strokeMain} strokeOpacity="0.35" strokeWidth="0.8" />
          <line x1="114" y1="116" x2="138" y2="116" stroke={strokeMain} strokeOpacity="0.35" strokeWidth="0.8" />

          {/* Main Hard-Chrome Shaft Body + Keyway Slot */}
          <rect x="138" y="80" width="68" height="36" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="148" y="76" width="48" height="8" rx="1" stroke={accent} strokeWidth="1.4" fill={accent} fillOpacity="0.25" />

          {/* Threaded / Locknut & Circlip End */}
          <rect x="206" y="83" width="32" height="30" stroke={strokeMain} strokeWidth="1.6" />
          {[210, 214, 218, 222, 226].map((tx) => (
            <line key={tx} x1={tx} y1="83" x2={tx} y2="113" stroke={strokeMain} strokeOpacity="0.35" strokeWidth="0.7" />
          ))}
          <rect x="218" y="77" width="8" height="42" stroke={strokeMain} strokeWidth="1.3" fill={strokeMain} fillOpacity="0.08" />
          <line x1="232" y1="79" x2="232" y2="117" stroke={accent} strokeWidth="1.4" />
          {/* Right chamfer tip */}
          <polygon points="238,83 244,87 244,109 238,113" stroke={strokeMain} strokeWidth="1.5" fill="none" />

          {/* Section cutting plane A-A */}
          <line x1="172" y1="54" x2="172" y2="140" stroke={accent} strokeWidth="0.9" strokeDasharray="6 3" />
          <text x="172" y="50" textAnchor="middle" fontSize="6.8" fontWeight="700" fill={accent} fontFamily={mono}>A</text>
          <text x="172" y="148" textAnchor="middle" fontSize="6.8" fontWeight="700" fill={accent} fontFamily={mono}>A</text>

          {/* End Cross-Section A-A (Right) showing keyway geometry */}
          <circle cx="300" cy="96" r="28" stroke={strokeMain} strokeWidth="1.6" fill={`url(#${hatchSteel})`} fillOpacity="0.25" />
          <circle cx="300" cy="96" r="19" stroke={strokeMain} strokeWidth="1.4" fill="none" />
          <rect x="294" y="64" width="12" height="10" rx="1" stroke={accent} strokeWidth="1.5" fill={accent} fillOpacity="0.28" />
          <line x1="266" y1="96" x2="334" y2="96" stroke={accent} strokeOpacity="0.45" strokeWidth="0.7" strokeDasharray="8 2 2 2" />
          <line x1="300" y1="58" x2="300" y2="132" stroke={accent} strokeOpacity="0.45" strokeWidth="0.7" strokeDasharray="8 2 2 2" />
          <text x="300" y="47" textAnchor="middle" fontSize="7" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            SECTION A-A
          </text>
          <text x="300" y="138" textAnchor="middle" fontSize="6.8" fill={accent} fontFamily={mono}>
            KEY {getSpecVal(specs, ['keySize'], '14×9 mm')}
          </text>

          {/* Dimensions */}
          <line x1="38" y1="114" x2="38" y2="160" stroke={strokeMain} strokeOpacity="0.35" strokeWidth="0.7" />
          <line x1="244" y1="112" x2="244" y2="160" stroke={strokeMain} strokeOpacity="0.35" strokeWidth="0.7" />
          <DimLine x1={38} y1={155} x2={244} y2={155} label={`L = ${f2f || '620'} mm OVERALL`} theme={theme} offset={10} />
          <DimLine x1={26} y1={80} x2={26} y2={116} label={`Ø${idMm || '50'}`} theme={theme} vertical offset={-4} fontSize={7.2} />

          {/* Engineering Callouts */}
          <Callout px={54} py={86} tx={46} ty={52} label="SQ. TANG 28mm" theme={theme} align="start" />
          <Callout px={92} py={76} tx={92} ty={40} label="FKM SLEEVE" theme={theme} align="start" />
          <Callout px={126} py={68} tx={118} ty={58} label="THRUST COLLAR" theme={theme} align="end" />
          <Callout px={178} py={76} tx={188} ty={44} label="DIN 6885 KEY" theme={theme} align="start" />
          <Callout px={222} py={77} tx={212} ty={60} label="LOCKNUT" theme={theme} align="start" />
        </g>
      );

    // ── 2. 2" VALVE GUIDE SLEEVE (DN50 Flanged Cutaway + Bolt Circle End View) ──
    case 'valve_guide_2in':
      return (
        <g>
          {/* Left View: Full Half-Section Cutaway of 2" Flanged Guide */}
          <line x1="126" y1="28" x2="126" y2="166" stroke={accent} strokeOpacity="0.6" strokeWidth="0.8" strokeDasharray="10 3 2 3" />

          {/* Left wall (hatched EN8 steel housing) */}
          <path
            d="M 52 54 L 84 54 L 84 42 L 100 42 L 100 144 L 80 144 L 80 72 L 52 72 Z"
            fill={`url(#${hatchSteel})`}
            stroke={strokeMain}
            strokeWidth="1.5"
          />
          {/* Right wall (hatched EN8 steel housing) */}
          <path
            d="M 200 54 L 168 54 L 168 42 L 152 42 L 152 144 L 172 144 L 172 72 L 200 72 Z"
            fill={`url(#${hatchSteel})`}
            stroke={strokeMain}
            strokeWidth="1.5"
          />

          {/* Pressed Phosphor-Bronze Liner Sleeve (twin hatched inner walls) */}
          <rect x="100" y="48" width="9" height="90" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />
          <rect x="143" y="48" width="9" height="90" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />
          {/* Internal lubrication oil grooves */}
          <rect x="107" y="76" width="2.5" height="6" fill={accent} />
          <rect x="142.5" y="76" width="2.5" height="6" fill={accent} />
          <rect x="107" y="106" width="2.5" height="6" fill={accent} />
          <rect x="142.5" y="106" width="2.5" height="6" fill={accent} />

          {/* Top Viton Dust Wiper Seal */}
          <rect x="101" y="38" width="9" height="10" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.2" />
          <rect x="142" y="38" width="9" height="10" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.2" />

          {/* Bottom Pilot Collar + Static O-Ring */}
          <circle cx="172" cy="133" r="3" fill={accent} />
          <circle cx="80" cy="133" r="3" fill={accent} />

          {/* Flange Mounting Bolt Holes (4 × M12) */}
          <rect x="60" y="54" width="10" height="18" fill="none" stroke={strokeMain} strokeWidth="1" strokeDasharray="3 2" />
          <rect x="182" y="54" width="10" height="18" fill="none" stroke={strokeMain} strokeWidth="1" strokeDasharray="3 2" />

          {/* Radial 1/8" BSP Grease Port (Right side) */}
          <rect x="172" y="92" width="18" height="10" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />
          <rect x="190" y="94" width="8" height="6" stroke={accent} strokeWidth="1.2" fill="none" />

          {/* Right View: End Plan Bolt Circle (4 × M12) */}
          <circle cx="294" cy="96" r="40" stroke={strokeMain} strokeWidth="1.5" fill="none" />
          <circle cx="294" cy="96" r="31" stroke={accent} strokeOpacity="0.65" strokeWidth="0.9" strokeDasharray="6 3" />
          <circle cx="294" cy="96" r="22" stroke={strokeMain} strokeWidth="1.3" fill={`url(#${hatchBronze})`} fillOpacity="0.45" />
          <circle cx="294" cy="96" r="15" stroke={strokeMain} strokeWidth="1.5" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" />
          {[45, 135, 225, 315].map((deg) => (
            <circle
              key={deg}
              cx="294"
              cy="65"
              r="4"
              transform={`rotate(${deg} 294 96)`}
              stroke={accent}
              strokeWidth="1.3"
              fill={accent}
              fillOpacity="0.2"
            />
          ))}
          <text x="294" y="45" textAnchor="middle" fontSize="6.8" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            PLAN · 4×M12
          </text>
          <text x="294" y="148" textAnchor="middle" fontSize="6.8" fill={accent} fontFamily={mono}>
            FLG Ø{flangeOd || '128'}
          </text>

          {/* Dimensions */}
          <DimLine x1={109} y1={154} x2={143} y2={154} label={`ID Ø${idMm || '50.8'} (2")`} theme={theme} offset={10} />
          <DimLine x1={38} y1={42} x2={38} y2={144} label={`L ${f2f || '145'}`} theme={theme} vertical offset={-4} fontSize={7.2} />

          {/* Callouts */}
          <Callout px={150} py={40} tx={186} ty={33} label="FKM WIPER" theme={theme} align="start" />
          <Callout px={198} py={97} tx={206} ty={97} label={'1/8" BSP'} theme={theme} align="start" />
          <Callout px={147} py={120} tx={186} ty={126} label="PB2 BRONZE" theme={theme} align="start" />
          <Callout px={172} py={133} tx={186} ty={141} label="PILOT O-RING" theme={theme} align="start" />
        </g>
      );

    // ── 3. 1.5" VALVE GUIDE SLEEVE (DN40 Slim Cartridge Cutaway + End View) ──
    case 'valve_guide_1_5in':
      return (
        <g>
          {/* Longitudinal Centerline */}
          <line x1="126" y1="24" x2="126" y2="168" stroke={accent} strokeOpacity="0.6" strokeWidth="0.8" strokeDasharray="10 3 2 3" />

          {/* Slender long-stroke cartridge body walls (hatched SS316) */}
          <path
            d="M 74 44 L 96 44 L 96 34 L 106 34 L 106 150 L 92 150 L 92 58 L 74 58 Z"
            fill={`url(#${hatchSteel})`}
            stroke={strokeMain}
            strokeWidth="1.5"
          />
          <path
            d="M 178 44 L 156 44 L 156 34 L 146 34 L 146 150 L 160 150 L 160 58 L 178 58 Z"
            fill={`url(#${hatchSteel})`}
            stroke={strokeMain}
            strokeWidth="1.5"
          />

          {/* Hex wrench shoulder collar */}
          <rect x="82" y="44" width="12" height="8" fill={strokeMain} fillOpacity="0.18" stroke={strokeMain} strokeWidth="1" />
          <rect x="158" y="44" width="12" height="8" fill={strokeMain} fillOpacity="0.18" stroke={strokeMain} strokeWidth="1" />

          {/* Sintered Oilite Bronze Inner Bush */}
          <rect x="106" y="42" width="7" height="102" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />
          <rect x="139" y="42" width="7" height="102" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />

          {/* Triple External Cartridge O-Ring Seals */}
          {[76, 104, 132].map((oy) => (
            <g key={oy}>
              <circle cx="91.5" cy={oy} r="3.2" fill={accent} stroke={strokeMain} strokeWidth="0.8" />
              <circle cx="160.5" cy={oy} r="3.2" fill={accent} stroke={strokeMain} strokeWidth="0.8" />
            </g>
          ))}

          {/* Top PTFE Wiper & Spring-Steel Circlip */}
          <rect x="107" y="34" width="7" height="8" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.1" />
          <rect x="138" y="34" width="7" height="8" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.1" />
          <line x1="104" y1="31" x2="148" y2="31" stroke={accent} strokeWidth="1.8" strokeDasharray="6 2" />

          {/* Right View: Hex Wrench Collar End Plan */}
          <polygon
            points="294,58 326,76 326,114 294,132 262,114 262,76"
            stroke={strokeMain}
            strokeWidth="1.6"
            fill="none"
          />
          <circle cx="294" cy="95" r="24" stroke={strokeMain} strokeWidth="1.2" strokeDasharray="4 2" fill="none" />
          <circle cx="294" cy="95" r="18" stroke={strokeMain} strokeWidth="1.2" fill={`url(#${hatchBronze})`} fillOpacity="0.45" />
          <circle cx="294" cy="95" r="12" stroke={strokeMain} strokeWidth="1.5" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" />
          <text x="294" y="46" textAnchor="middle" fontSize="6.8" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            HEX END VIEW
          </text>
          <text x="294" y="146" textAnchor="middle" fontSize="6.8" fill={accent} fontFamily={mono}>
            AF {getSpecVal(specs, ['hexCollarMm'], '72')} · OD Ø{odMm || '64'}
          </text>

          {/* Dimensions */}
          <DimLine x1={113} y1={159} x2={139} y2={159} label={`ID Ø${idMm || '38.1'} (1.5")`} theme={theme} offset={10} />
          <DimLine x1={48} y1={34} x2={48} y2={150} label={`L ${f2f || '160'}`} theme={theme} vertical offset={-4} fontSize={7.2} />

          {/* Callouts */}
          <Callout px={146} py={31} tx={184} ty={31} label="CIRCLIP + WIPER" theme={theme} align="start" />
          <Callout px={163} py={76} tx={184} ty={76} label="3× FKM O-RING" theme={theme} align="start" />
          <Callout px={144} py={108} tx={184} ty={108} label="OILITE BRONZE" theme={theme} align="start" />
          <Callout px={160} py={142} tx={184} ty={140} label="PILOT NOSE" theme={theme} align="start" />
        </g>
      );

    // ── 4. INTERNAL VALVE BODY (True Section Cutaway Elevation + Seat Pocket) ──
    case 'valve_body':
      return (
        <g>
          {/* Centerlines */}
          <line x1="56" y1="108" x2="294" y2="108" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <line x1="176" y1="30" x2="176" y2="172" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />

          {/* Upper Hatched Body Casting Wall (around bonnet neck & flanges) */}
          <path
            d="M 74 58 L 92 58 L 92 84 L 130 84 L 134 52 L 112 52 L 112 40 L 148 40 L 148 52 L 142 52 L 142 94 L 92 94 L 92 100 L 74 100 Z"
            fill={`url(#${hatchSteel})`}
            stroke={strokeMain}
            strokeWidth="1.5"
          />
          <path
            d="M 278 58 L 260 58 L 260 84 L 222 84 L 218 52 L 240 52 L 240 40 L 204 40 L 204 52 L 210 52 L 210 94 L 260 94 L 260 100 L 278 100 Z"
            fill={`url(#${hatchSteel})`}
            stroke={strokeMain}
            strokeWidth="1.5"
          />

          {/* Lower Hatched Body Shell + Bottom Drain Boss */}
          <path
            d="M 74 116 L 92 116 L 92 122 L 132 122 L 148 144 L 166 144 L 166 160 L 186 160 L 186 144 L 204 144 L 220 122 L 260 122 L 260 116 L 278 116 L 278 158 L 260 158 L 260 132 L 224 132 L 206 154 L 194 154 L 194 166 L 158 166 L 158 154 L 146 154 L 128 132 L 92 132 L 92 158 L 74 158 Z"
            fill={`url(#${hatchSteel})`}
            stroke={strokeMain}
            strokeWidth="1.5"
          />

          {/* Replaceable SS316 / Stellite-6 Internal Seat Ring Pocket */}
          <rect x="148" y="102" width="12" height="16" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.5" />
          <rect x="192" y="102" width="12" height="16" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.5" />
          <line x1="160" y1="108" x2="192" y2="108" stroke={accent} strokeWidth="1.3" strokeDasharray="3 2" />

          {/* Flow direction arrow through body */}
          <path d="M 102 108 L 134 108 M 128 103 L 134 108 L 128 113" stroke={accent} strokeWidth="1.4" fill="none" />

          {/* Flange bolt hole dashed lines */}
          <line x1="74" y1="68" x2="92" y2="68" stroke={strokeMain} strokeDasharray="2 2" strokeWidth="0.9" />
          <line x1="74" y1="148" x2="92" y2="148" stroke={strokeMain} strokeDasharray="2 2" strokeWidth="0.9" />
          <line x1="260" y1="68" x2="278" y2="68" stroke={strokeMain} strokeDasharray="2 2" strokeWidth="0.9" />
          <line x1="260" y1="148" x2="278" y2="148" stroke={strokeMain} strokeDasharray="2 2" strokeWidth="0.9" />

          {/* Bonnet flange stud holes & gasket groove */}
          <line x1="120" y1="40" x2="120" y2="52" stroke={accent} strokeDasharray="2 2" strokeWidth="0.9" />
          <line x1="232" y1="40" x2="232" y2="52" stroke={accent} strokeDasharray="2 2" strokeWidth="0.9" />
          <rect x="148" y="38" width="56" height="4" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="0.9" />

          {/* Drain Plug */}
          <rect x="170" y="160" width="12" height="8" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.1" />

          {/* Dimensions */}
          <DimLine x1={74} y1={174} x2={278} y2={174} label={`F2F ${f2f || '310'} mm · ${dn || 'DN200'}`} theme={theme} offset={10} />
          <DimLine x1={54} y1={58} x2={54} y2={158} label={`PCD ${pcd || '295'}`} theme={theme} vertical offset={-4} fontSize={6.8} />

          {/* Callouts */}
          <Callout px={224} py={40} tx={252} ty={33} label="BONNET FLG + GSK" theme={theme} align="start" />
          <Callout px={204} py={108} tx={236} ty={102} label="SS316 SEAT" theme={theme} align="start" />
          <Callout px={182} py={164} tx={226} ty={164} label='1/2" DRAIN PLUG' theme={theme} align="start" />
          <Callout px={118} py={84} tx={64} ty={36} label="WCB CAST SHELL" theme={theme} align="start" />
        </g>
      );

    // ── 5. INTERNAL VALVE BONNET & STUFFING BOX (Cutaway + Packing Stack) ──
    case 'valve_bonnet':
      return (
        <g>
          {/* Vertical Centerline */}
          <line x1="154" y1="20" x2="154" y2="174" stroke={accent} strokeOpacity="0.6" strokeWidth="0.8" strokeDasharray="10 3 2 3" />

          {/* Left Hatched Domed Bonnet Cover + Stuffing Box Tower */}
          <path
            d="M 68 144 L 68 128 L 106 128 Q 112 96 124 84 L 124 44 L 140 44 L 140 88 L 128 110 L 128 144 Z"
            fill={`url(#${hatchSteel})`}
            stroke={strokeMain}
            strokeWidth="1.5"
          />
          {/* Right Hatched Domed Bonnet Cover + Stuffing Box Tower */}
          <path
            d="M 240 144 L 240 128 L 202 128 Q 196 96 184 84 L 184 44 L 168 44 L 168 88 L 180 110 L 180 144 Z"
            fill={`url(#${hatchSteel})`}
            stroke={strokeMain}
            strokeWidth="1.5"
          />

          {/* Spiral-Wound Body-Bonnet Gasket on bottom face */}
          <rect x="108" y="144" width="22" height="6" fill={accent} fillOpacity="0.32" stroke={accent} strokeWidth="1.2" />
          <rect x="178" y="144" width="22" height="6" fill={accent} fillOpacity="0.32" stroke={accent} strokeWidth="1.2" />

          {/* B7/2H Flange Stud Bolts & Hex Nuts (Left & Right) */}
          {[82, 226].map((bx) => (
            <g key={bx}>
              <rect x={bx - 3.5} y="116" width="7" height="36" fill={strokeMain} fillOpacity="0.18" stroke={strokeMain} strokeWidth="1.2" />
              <rect x={bx - 7} y="121" width="14" height="7" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />
              <rect x={bx - 7} y="144" width="14" height="6" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />
            </g>
          ))}

          {/* Braided Graphite Packing Ring Stack (4 rings) + Brass Lantern Ring */}
          {[50, 58, 74, 82].map((py) => (
            <g key={py}>
              <rect x="140" y={py} width="8" height="7" fill={`url(#${hatchSeal})`} stroke={strokeMain} strokeWidth="0.9" />
              <rect x="160" y={py} width="8" height="7" fill={`url(#${hatchSeal})`} stroke={strokeMain} strokeWidth="0.9" />
            </g>
          ))}
          <rect x="140" y="66" width="8" height="7" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1" />
          <rect x="160" y="66" width="8" height="7" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1" />

          {/* Internal Stem Backseat & Bronze Guide Bush */}
          <rect x="132" y="102" width="14" height="24" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />
          <rect x="162" y="102" width="14" height="24" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />

          {/* Twin-Bolt Packing Gland Follower Flange */}
          <rect x="108" y="34" width="92" height="10" rx="1.5" fill={strokeMain} fillOpacity="0.14" stroke={accent} strokeWidth="1.5" />
          <rect x="140" y="44" width="8" height="6" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1" />
          <rect x="160" y="44" width="8" height="6" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1" />
          {/* Gland preload bolts */}
          <line x1="118" y1="26" x2="118" y2="54" stroke={strokeMain} strokeWidth="1.4" />
          <line x1="190" y1="26" x2="190" y2="54" stroke={strokeMain} strokeWidth="1.4" />

          {/* Dimensions */}
          <DimLine x1={68} y1={164} x2={240} y2={164} label={`FLG Ø${flangeOd || '265'} · PCD ${pcd || '225'}`} theme={theme} offset={10} />
          <DimLine x1={44} y1={34} x2={44} y2={150} label={`H ${f2f || '285'}`} theme={theme} vertical offset={-4} fontSize={7.2} />

          {/* Callouts */}
          <Callout px={198} py={39} tx={244} ty={38} label="GLAND FOLLOWER" theme={theme} align="start" />
          <Callout px={168} py={69} tx={244} ty={68} label="PACKING + LANTERN" theme={theme} align="start" />
          <Callout px={176} py={110} tx={244} ty={102} label="BACKSEAT BUSH" theme={theme} align="start" />
          <Callout px={226} py={124} tx={244} ty={124} label="8× B7/2H STUDS" theme={theme} align="start" />
          <Callout px={200} py={147} tx={244} ty={147} label="SPIRAL GASKET" theme={theme} align="start" />
        </g>
      );

    // ── UPGRADED DOME VALVE (Cutaway Body + Dome + Shaft + Inflatable Seal) ──
    case 'dome_valve':
      return (
        <g>
          {/* Pneumatic rotary actuator box */}
          <rect x="128" y="24" width="100" height="28" rx="3" fill={`url(#${hatchSteel})`} fillOpacity="0.28" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="150" y1="24" x2="150" y2="52" stroke={strokeMain} strokeOpacity="0.5" />
          <line x1="206" y1="24" x2="206" y2="52" stroke={strokeMain} strokeOpacity="0.5" />
          {/* Actuator crank linkage */}
          <path d="M 228 38 L 254 38 L 240 100" stroke={accent} strokeWidth="2" fill="none" />
          <circle cx="240" cy="100" r="4" fill={accent} />

          {/* Top & Bottom Flanges (Hatched) */}
          <rect x="112" y="62" width="132" height="12" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="112" y="148" width="132" height="12" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          {/* Cast steel body side walls (cutaway hatched) */}
          <rect x="130" y="74" width="12" height="74" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.4" />
          <rect x="214" y="74" width="12" height="74" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.4" />

          {/* Hemisphere dome + inflatable seal */}
          <path d="M 142 114 A 36 28 0 0 1 214 114 Z" stroke={accent} strokeWidth="1.8" fill={accent} fillOpacity="0.14" />
          <rect x="142" y="80" width="10" height="10" rx="2" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.3" />
          <rect x="204" y="80" width="10" height="10" rx="2" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.3" />

          {/* Operating Shaft & Guide Bush */}
          <rect x="214" y="95" width="32" height="10" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />
          <line x1="178" y1="16" x2="178" y2="168" stroke={accent} strokeOpacity="0.5" strokeDasharray="10 3 2 3" strokeWidth="0.8" />

          {/* Dimensions */}
          <DimLine x1={82} y1={62} x2={82} y2={160} label={`F2F ${f2f || '310'}`} theme={theme} vertical offset={-4} fontSize={7.2} />
          <DimLine x1={112} y1={171} x2={244} y2={171} label={`${dn || 'DN200'} · PCD ${pcd || '295'}`} theme={theme} offset={10} />

          {/* Callouts */}
          <Callout px={214} py={85} tx={258} ty={76} label="INFLATABLE SEAL" theme={theme} align="start" />
          <Callout px={240} py={100} tx={258} ty={114} label={'SHAFT + 2" GUIDE'} theme={theme} align="start" />
          <Callout px={178} py={100} tx={98} ty={38} label="HARD-CHROME DOME" theme={theme} align="end" />
        </g>
      );

    case 'inflatable_seal':
      return (
        <g>
          <circle cx="118" cy="94" r="56" stroke={strokeMain} strokeWidth="1.7" fill={`url(#${hatchSeal})`} fillOpacity="0.35" />
          <circle cx="118" cy="94" r="39" stroke={accent} strokeWidth="1.8" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" />
          <circle cx="118" cy="94" r="47.5" stroke={strokeMain} strokeDasharray="6 3" strokeOpacity="0.5" strokeWidth="0.8" />
          {/* Inflation stem */}
          <rect x="172" y="89" width="22" height="10" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.4" />
          {/* Cross section view A-A */}
          <path d="M 244 62 L 290 62 L 298 76 L 298 112 L 290 126 L 244 126 L 236 112 L 236 76 Z" stroke={strokeMain} strokeWidth="1.6" fill={`url(#${hatchSeal})`} />
          <path d="M 254 78 L 280 78 L 284 94 L 280 110 L 254 110 L 250 94 Z" stroke={accent} strokeWidth="1.3" strokeDasharray="3 2" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" />
          <text x="267" y="51" textAnchor="middle" fontSize="7" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            SECTION A-A
          </text>
          <DimLine x1={236} y1={138} x2={298} y2={138} label={`H ${f2f || '36'} · 6 BAR`} theme={theme} offset={10} />
          <DimLine x1={62} y1={164} x2={174} y2={164} label={`ID ${idMm || '210'} × OD ${odMm || '286'}`} theme={theme} offset={10} />
          <Callout px={190} py={94} tx={206} ty={44} label={'1/4" BSP STEM'} theme={theme} align="start" />
        </g>
      );

    case 'knife_gate_valve':
      return (
        <g>
          <line x1="178" y1="14" x2="178" y2="170" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          {/* Double-acting pneumatic cylinder */}
          <rect x="148" y="20" width="60" height="40" rx="2" fill={`url(#${hatchSteel})`} fillOpacity="0.28" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="148" y1="31" x2="208" y2="31" stroke={accent} strokeWidth="1.2" />
          <rect x="174" y="60" width="8" height="36" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.4" />
          {/* Yoke columns */}
          <line x1="154" y1="60" x2="154" y2="96" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="202" y1="60" x2="202" y2="96" stroke={strokeMain} strokeWidth="1.6" />
          {/* Wafer body + bore */}
          <rect x="134" y="96" width="88" height="68" rx="4" fill={`url(#${hatchSteel})`} fillOpacity="0.18" stroke={strokeMain} strokeWidth="1.7" />
          <circle cx="178" cy="130" r="27" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" stroke={strokeMain} strokeWidth="1.5" />
          <circle cx="178" cy="130" r="34" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="5 3" />
          {/* Descending SS316 bevel knife blade */}
          <path d="M 153 96 L 203 96 L 203 128 L 178 139 L 153 128 Z" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.6" />
          {/* Gland packing lip across top slot */}
          <rect x="150" y="93" width="56" height="6" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1" />
          {/* Right wafer side-section */}
          <rect x="266" y="96" width="22" height="68" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="275" y="96" width="4" height="38" fill={accent} fillOpacity="0.55" />
          <text x="277" y="88" textAnchor="middle" fontSize="6.4" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            SIDE
          </text>
          <DimLine x1={266} y1={174} x2={288} y2={174} label={`F2F ${f2f || '70'}`} theme={theme} offset={9} fontSize={7} />
          <DimLine x1={134} y1={174} x2={222} y2={174} label={`${dn || 'DN200'} · PCD ${pcd || '295'}`} theme={theme} offset={9} />
          <Callout px={203} py={112} tx={228} ty={68} label="SS316 BLADE" theme={theme} align="start" />
          <Callout px={150} py={96} tx={92} ty={78} label="GLAND SEAL" theme={theme} align="end" />
          <Callout px={208} py={38} tx={228} ty={38} label="AIR CYL Ø160" theme={theme} align="start" />
        </g>
      );

    case 'slurry_impeller':
      return (
        <g>
          <line x1="60" y1="94" x2="294" y2="94" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <line x1="128" y1="30" x2="128" y2="158" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <circle cx="128" cy="94" r="56" stroke={strokeMain} strokeWidth="1.8" fill={`url(#${hatchSteel})`} fillOpacity="0.16" />
          <circle cx="128" cy="94" r="22" stroke={strokeMain} strokeWidth="1.5" fill={`url(#${hatchBronze})`} />
          <circle cx="128" cy="94" r="11" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" stroke={accent} strokeWidth="1.6" />
          {[0, 72, 144, 216, 288].map((deg) => (
            <path key={deg} d="M 128 72 Q 154 62 178 80" transform={`rotate(${deg} 128 94)`} stroke={accent} strokeWidth="2.1" fill="none" />
          ))}
          {/* Section A-A shrouded cutaway */}
          <rect x="234" y="42" width="12" height="104" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.4" />
          <rect x="266" y="42" width="12" height="104" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.4" />
          <rect x="246" y="54" width="20" height="80" stroke={accent} strokeWidth="1.2" strokeDasharray="3 2" fill="none" />
          <rect x="218" y="78" width="16" height="32" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.4" />
          <text x="256" y="34" textAnchor="middle" fontSize="6.8" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            SECTION A-A
          </text>
          <text x="256" y="159" textAnchor="middle" fontSize="7" fontWeight="600" fill={accent} fontFamily={mono}>
            Cr27 A05 · 600 BHN
          </text>
          <DimLine x1={72} y1={164} x2={184} y2={164} label={`OD Ø${odMm || '365'} · ${getSpecVal(specs, ['hubThread'], 'M52×4')}`} theme={theme} offset={10} />
          <Callout px={174} py={80} tx={196} ty={44} label="5 CLOSED VANES" theme={theme} align="start" />
        </g>
      );

    case 'rotary_airlock':
      return (
        <g>
          <line x1="180" y1="24" x2="180" y2="168" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <line x1="112" y1="97" x2="248" y2="97" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <rect x="112" y="34" width="136" height="12" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="112" y="148" width="136" height="12" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <circle cx="180" cy="97" r="49" stroke={strokeMain} strokeWidth="1.8" fill={`url(#${hatchSteel})`} fillOpacity="0.18" />
          <circle cx="180" cy="97" r="41" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" stroke={strokeMain} strokeOpacity="0.45" strokeDasharray="4 2" />
          <circle cx="180" cy="97" r="13" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.6" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line key={deg} x1="180" y1="84" x2="180" y2="57" transform={`rotate(${deg} 180 97)`} stroke={accent} strokeWidth="1.8" />
          ))}
          <DimLine x1={82} y1={34} x2={82} y2={160} label={`H ${f2f || '380'}`} theme={theme} vertical offset={-4} fontSize={7.2} />
          <DimLine x1={112} y1={171} x2={248} y2={171} label={`INLET ${getSpecVal(specs, ['inletFlangeMm'], '300×300')} · 8V`} theme={theme} offset={10} />
          <Callout px={216} py={68} tx={258} ty={62} label="HARDOX-450 TIPS" theme={theme} align="start" />
        </g>
      );

    case 'wear_elbow':
      return (
        <g>
          <path d="M 96 154 L 96 104 A 68 68 0 0 1 164 36 L 238 36" stroke={strokeMain} strokeWidth="2.2" fill="none" />
          <path d="M 140 154 L 140 104 A 24 24 0 0 1 164 80 L 238 80" stroke={strokeMain} strokeWidth="2.2" fill="none" />
          {/* Inner basalt wear lining */}
          <path d="M 104 154 L 104 104 A 60 60 0 0 1 164 44 L 238 44" stroke={accent} strokeWidth="2.4" strokeDasharray="6 3" fill="none" />
          <path d="M 132 154 L 132 104 A 32 32 0 0 1 164 72 L 238 72" stroke={accent} strokeWidth="1.2" strokeDasharray="4 3" fill="none" />
          <rect x="84" y="154" width="68" height="10" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="238" y="24" width="10" height="68" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <line x1="164" y1="104" x2="118" y2="58" stroke={accent} strokeWidth="1.1" markerEnd={`url(#${theme.arrowId})`} />
          <text x="172" y="114" fontSize="8" fontWeight="600" fill={accent} fontFamily={mono}>
            R = {getSpecVal(specs, ['bendRadiusMm'], '900')} mm
          </text>
          <DimLine x1={96} y1={174} x2={140} y2={174} label={`${dn || 'DN150'} · 90°`} theme={theme} offset={10} />
          <Callout px={196} py={40} tx={258} ty={114} label="25mm BASALT TILE" theme={theme} align="start" />
        </g>
      );

    case 'gate_valve':
    case 'globe_valve':
      return (
        <g>
          {/* Centerline */}
          <line x1="74" y1="127" x2="286" y2="127" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <line x1="180" y1="18" x2="180" y2="168" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          {/* Handwheel + Operating Stem */}
          <line x1="138" y1="24" x2="222" y2="24" stroke={accent} strokeWidth="2.6" />
          <rect x="177" y="24" width="6" height="58" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.2" />
          {/* Yoke & Bolted Bonnet Cover */}
          <path d="M 160 44 L 160 76 L 200 76 L 200 44" stroke={strokeMain} strokeWidth="1.5" fill="none" />
          <rect x="142" y="76" width="76" height="12" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="169" y="58" width="22" height="18" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.1" />
          {/* Body Flanges (Hatched) */}
          <rect x="88" y="94" width="14" height="66" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="258" y="94" width="14" height="66" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <path d="M 102 106 L 146 106 L 154 88 L 206 88 L 214 106 L 258 106" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          <path d="M 102 148 L 146 148 L 162 162 L 198 162 L 214 148 L 258 148" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          {type === 'gate_valve' ? (
            <polygon points="168,100 192,100 187,154 173,154" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.6" />
          ) : (
            <path d="M 156 127 Q 180 109 204 127 Q 180 145 156 127 Z" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.6" />
          )}
          <DimLine x1={88} y1={172} x2={272} y2={172} label={`${dn || 'DN150'} · F2F ${f2f || '267'} · ${getSpecVal(specs, ['pressureClass', 'pressureRating'], 'CL150')}`} theme={theme} offset={10} />
          <Callout px={218} py={82} tx={252} ty={58} label="BONNET + PACKING" theme={theme} align="start" />
          <Callout px={180} py={128} tx={252} ty={164} label={type === 'gate_valve' ? 'WEDGE DISC' : 'GLOBE PLUG'} theme={theme} align="start" />
        </g>
      );

    case 'butterfly_valve':
      return (
        <g>
          {/* Side wafer thickness cutaway */}
          <rect x="276" y="64" width="22" height="92" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="285" y="74" width="4" height="72" fill={accent} fillOpacity="0.6" />
          <text x="287" y="56" textAnchor="middle" fontSize="6.4" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            SIDE
          </text>
          <DimLine x1={276} y1={168} x2={298} y2={168} label={`F2F ${f2f || '56'}`} theme={theme} offset={10} fontSize={6.8} />
          {/* Front Concentric View */}
          <line x1="180" y1="26" x2="236" y2="26" stroke={accent} strokeWidth="2.4" />
          <rect x="148" y="42" width="44" height="10" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="164" y="26" width="12" height="32" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.4" />
          <circle cx="170" cy="110" r="46" stroke={strokeMain} strokeWidth="1.8" fill={`url(#${hatchSteel})`} fillOpacity="0.22" />
          <circle cx="170" cy="110" r="36" stroke={accent} strokeWidth="1.7" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" />
          <line x1="170" y1="54" x2="170" y2="164" stroke={accent} strokeWidth="1.2" strokeDasharray="8 3 2 3" />
          {[35, 145, 215, 325].map((deg) => (
            <circle key={deg} cx="170" cy="58" r="5" transform={`rotate(${deg} 170 110)`} stroke={strokeMain} strokeWidth="1.3" />
          ))}
          <DimLine x1={124} y1={168} x2={216} y2={168} label={`${dn || 'DN150'} · ${getSpecVal(specs, ['topFlange'], 'ISO 5211')}`} theme={theme} offset={10} />
          <Callout px={174} py={88} tx={78} ty={76} label="DISC + EPDM SEAT" theme={theme} align="end" />
        </g>
      );

    case 'check_valve':
      return (
        <g>
          <line x1="76" y1="110" x2="284" y2="110" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <rect x="86" y="76" width="14" height="68" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="260" y="76" width="14" height="68" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="142" y="54" width="76" height="12" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="148" y="66" width="64" height="4" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="0.8" />
          <path d="M 100 88 L 146 88 L 152 66 L 208 66 L 214 88 L 260 88" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          <path d="M 100 132 L 152 146 L 208 146 L 260 132" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          <circle cx="164" cy="84" r="4.5" fill={accent} />
          <line x1="164" y1="84" x2="198" y2="122" stroke={accent} strokeWidth="2.6" />
          <path d="M 114 110 L 144 110 M 138 104 L 144 110 L 138 116" stroke={accent} strokeWidth="1.5" fill="none" />
          <DimLine x1={86} y1={164} x2={274} y2={164} label={`NRV ${dn || 'DN150'} · F2F ${f2f || '356'} mm`} theme={theme} offset={10} />
          <Callout px={196} py={118} tx={240} ty={52} label="SWING CLAPPER" theme={theme} align="start" />
        </g>
      );

    case 'flange_gasket':
      return (
        <g>
          <line x1="80" y1="96" x2="216" y2="96" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <line x1="148" y1="30" x2="148" y2="162" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <circle cx="148" cy="96" r="56" stroke={strokeMain} strokeWidth="1.6" fill={`url(#${hatchSteel})`} fillOpacity="0.22" />
          <circle cx="148" cy="96" r="44" stroke={accent} strokeWidth="2.4" strokeDasharray="3 2" fill={`url(#${hatchSeal})`} fillOpacity="0.35" />
          <circle cx="148" cy="96" r="34" stroke={strokeMain} strokeWidth="1.6" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" />
          <rect x="234" y="88" width="76" height="16" fill={`url(#${hatchSteel})`} fillOpacity="0.2" stroke={strokeMain} strokeWidth="1.5" />
          <rect x="240" y="82" width="12" height="28" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.5" />
          <rect x="292" y="82" width="12" height="28" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.5" />
          <text x="272" y="72" textAnchor="middle" fontSize="6.8" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            STUD SECTION
          </text>
          <text x="272" y="130" textAnchor="middle" fontSize="7.2" fill={accent} fontFamily={mono}>
            B7 / 2H STUDS
          </text>
          <DimLine x1={92} y1={166} x2={204} y2={166} label={`ID ${idMm || '182.6'} × OD ${pcd || '222.3'} × ${widthMm || '4.5'}`} theme={theme} offset={10} />
        </g>
      );

    case 'pulse_jet_valve':
      return (
        <g>
          {/* Solenoid pilot coil */}
          <rect x="154" y="24" width="46" height="32" rx="2" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.14" />
          <rect x="172" y="56" width="10" height="8" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1" />
          {/* Bolted diaphragm bonnet + flexible diaphragm */}
          <rect x="128" y="64" width="98" height="20" rx="2" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <line x1="132" y1="76" x2="222" y2="76" stroke={accent} strokeWidth="2" strokeDasharray="5 2" />
          {/* 90-degree cast aluminum body */}
          <path d="M 104 84 L 216 84 L 216 148 L 154 148 L 154 128 L 104 128 Z" fill={`url(#${hatchSteel})`} fillOpacity="0.2" stroke={strokeMain} strokeWidth="1.8" />
          <path d="M 114 106 L 184 106 L 184 142" stroke={accent} strokeWidth="1.8" fill="none" markerEnd={`url(#${theme.arrowId})`} />
          <DimLine x1={154} y1={160} x2={216} y2={160} label={`${dn || '1.5" BSP'}`} theme={theme} offset={10} />
          <Callout px={200} py={38} tx={236} ty={38} label={getSpecVal(specs, ['coilVoltage'], '24V DC COIL')} theme={theme} align="start" />
          <Callout px={222} py={76} tx={236} ty={74} label="DIAPHRAGM" theme={theme} align="start" />
          <Callout px={104} py={106} tx={64} ty={60} label="COMPRESSED AIR IN" theme={theme} align="start" />
        </g>
      );

    case 'steam_trap':
    case 'safety_relief_valve':
      return (
        <g>
          <line x1="180" y1="16" x2="180" y2="162" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <rect x="150" y="24" width="60" height="58" rx="3" fill={`url(#${hatchSteel})`} fillOpacity="0.22" stroke={strokeMain} strokeWidth="1.6" />
          <path d="M 164 34 L 196 42 L 164 50 L 196 58 L 164 66 L 196 74" stroke={accent} strokeWidth="1.7" fill="none" />
          <rect x="120" y="82" width="120" height="62" rx="4" fill={`url(#${hatchSteel})`} fillOpacity="0.16" stroke={strokeMain} strokeWidth="1.8" />
          <rect x="92" y="96" width="14" height="34" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="254" y="96" width="14" height="34" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <line x1="106" y1="113" x2="120" y2="113" stroke={accent} strokeWidth="2" />
          <line x1="240" y1="113" x2="254" y2="113" stroke={accent} strokeWidth="2" />
          <circle cx="180" cy="113" r="14" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.6" />
          <DimLine x1={92} y1={164} x2={268} y2={164} label={`${dn || 'DN15 / DN50'} · ${getSpecVal(specs, ['maxPressureBar', 'setPressureRangeBar'], '42 BAR MAX')}`} theme={theme} offset={10} />
          <Callout px={210} py={52} tx={244} ty={44} label="CALIBRATED SPRING" theme={theme} align="start" />
        </g>
      );

    case 'conveyor_idler':
      return (
        <g>
          <rect x="142" y="96" width="76" height="24" rx="3" fill={`url(#${hatchSteel})`} fillOpacity="0.22" stroke={strokeMain} strokeWidth="1.8" />
          <rect x="76" y="72" width="66" height="22" rx="3" transform="rotate(30 109 83)" fill={`url(#${hatchSteel})`} fillOpacity="0.18" stroke={accent} strokeWidth="1.7" />
          <rect x="218" y="72" width="66" height="22" rx="3" transform="rotate(-30 251 83)" fill={`url(#${hatchSteel})`} fillOpacity="0.18" stroke={accent} strokeWidth="1.7" />
          {/* Internal bearing end caps */}
          <rect x="142" y="102" width="7" height="12" fill={`url(#${hatchBronze})`} />
          <rect x="211" y="102" width="7" height="12" fill={`url(#${hatchBronze})`} />
          {/* Base channel frame */}
          <line x1="64" y1="134" x2="296" y2="134" stroke={strokeMain} strokeWidth="2.8" />
          <line x1="88" y1="98" x2="88" y2="134" stroke={strokeMain} strokeWidth="1.8" />
          <line x1="272" y1="98" x2="272" y2="134" stroke={strokeMain} strokeWidth="1.8" />
          <DimLine x1={64} y1={154} x2={296} y2={154} label={`BELT ${getSpecVal(specs, ['beltWidthMm'], '1200')} mm · Ø${pcd || '139.7'} ROLLER`} theme={theme} offset={10} />
          <Callout px={108} py={72} tx={180} ty={38} label="35° TROUGHING SET" theme={theme} align="start" />
        </g>
      );

    case 'scraper_chain':
      return (
        <g>
          <rect x="74" y="82" width="102" height="32" rx="14" fill={`url(#${hatchSteel})`} fillOpacity="0.2" stroke={strokeMain} strokeWidth="1.8" />
          <rect x="184" y="82" width="102" height="32" rx="14" fill={`url(#${hatchSteel})`} fillOpacity="0.2" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="102" cy="98" r="9" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.6" />
          <circle cx="180" cy="98" r="9" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.6" />
          <circle cx="258" cy="98" r="9" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.6" />
          <rect x="166" y="48" width="28" height="28" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.16" />
          <DimLine x1={102} y1={134} x2={180} y2={134} label={`PITCH ${widthMm || '142'} mm`} theme={theme} offset={10} />
          <DimLine x1={74} y1={164} x2={286} y2={164} label={`${getSpecVal(specs, ['material', 'breakingLoadKn'], 'FORGED ALLOY')} · PIN Ø${getSpecVal(specs, ['pinDiameterMm', 'pinBoreMm'], '25')}`} theme={theme} offset={10} />
          <Callout px={194} py={60} tx={236} ty={44} label="SCRAPER FLIGHT" theme={theme} align="start" />
        </g>
      );

    case 'ball_bearing':
    case 'roller_bearing':
    case 'pillow_block':
      return (
        <g>
          {/* Radial Crosshairs */}
          <line x1="60" y1="94" x2="184" y2="94" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <line x1="122" y1="34" x2="122" y2="154" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          {/* Outer Race, Cage Pitch, Inner Race */}
          <circle cx="122" cy="94" r="52" stroke={strokeMain} strokeWidth="1.8" fill={`url(#${hatchSteel})`} fillOpacity="0.24" />
          <circle cx="122" cy="94" r="39" stroke={strokeMain} strokeWidth="1.1" strokeOpacity="0.65" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" />
          <circle cx="122" cy="94" r="31.5" stroke={accent} strokeWidth="0.8" strokeDasharray="4 3" />
          <circle cx="122" cy="94" r="24" stroke={accent} strokeWidth="1.8" fill={`url(#${hatchBronze})`} fillOpacity="0.34" />
          <circle cx="122" cy="94" r="14" stroke={strokeMain} strokeWidth="1.4" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <circle key={deg} cx="122" cy="62.5" r="5.5" transform={`rotate(${deg} 122 94)`} stroke={accent} strokeWidth="1.3" fill={accent} fillOpacity="0.16" />
          ))}
          {type === 'pillow_block' && (
            <path d="M 52 146 L 192 146 L 192 134 L 166 134 L 154 114 M 52 146 L 52 134 L 78 134 L 90 114" stroke={strokeMain} strokeWidth="1.8" fill={`url(#${hatchSteel})`} fillOpacity="0.2" />
          )}
          {/* True Axial Section A-A */}
          <rect x="234" y="42" width="38" height="14" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="234" y="132" width="38" height="14" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <circle cx="253" cy="64" r="7" stroke={accent} strokeWidth="1.5" fill={accent} fillOpacity="0.2" />
          <circle cx="253" cy="124" r="7" stroke={accent} strokeWidth="1.5" fill={accent} fillOpacity="0.2" />
          <rect x="234" y="72" width="38" height="10" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.3" />
          <rect x="234" y="106" width="38" height="10" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.3" />
          <rect x="234" y="82" width="38" height="24" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" stroke={strokeMain} strokeWidth="0.9" strokeDasharray="3 2" />
          <text x="253" y="33" textAnchor="middle" fontSize="6.8" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            SECTION A-A
          </text>
          <DimLine x1={234} y1={158} x2={272} y2={158} label={`W ${widthMm || '15'}`} theme={theme} offset={10} fontSize={7.2} />
          <DimLine x1={70} y1={164} x2={174} y2={164} label={`ID ${idMm || '25'} × OD ${odMm || '52'}`} theme={theme} offset={10} />
        </g>
      );

    case 'induction_motor':
      return (
        <g>
          {/* Shaft axis centerline */}
          <line x1="68" y1="91" x2="310" y2="91" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          {/* Rear Fan Cowl */}
          <path d="M 86 52 Q 70 52 70 91 Q 70 130 86 130 L 106 130 L 106 52 Z" fill={`url(#${hatchSteel})`} fillOpacity="0.28" stroke={strokeMain} strokeWidth="1.5" />
          {/* Finned TEFC Frame */}
          <rect x="106" y="48" width="128" height="86" rx="4" fill={`url(#${hatchSteel})`} fillOpacity="0.18" stroke={strokeMain} strokeWidth="1.8" />
          {[58, 69, 80, 102, 113, 124].map((y) => (
            <line key={y} x1="112" y1={y} x2="228" y2={y} stroke={strokeMain} strokeOpacity="0.45" strokeWidth="1.1" />
          ))}
          {/* Terminal Box */}
          <rect x="148" y="26" width="46" height="22" fill={`url(#${hatchSteel})`} fillOpacity="0.2" stroke={accent} strokeWidth="1.6" />
          {/* Drive End Shield + Shaft + Key */}
          <rect x="234" y="54" width="10" height="74" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="244" y="83" width="46" height="16" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.7" />
          <rect x="252" y="79" width="32" height="4" fill={accent} />
          {/* B3 Mounting Feet */}
          <rect x="114" y="134" width="112" height="12" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <DimLine x1={70} y1={164} x2={290} y2={164} label={`${getSpecVal(specs, ['powerKw', 'frameSize'], '3-PH TEFC')} · ${getSpecVal(specs, ['rpm', 'voltage'], '415V 50Hz')}`} theme={theme} offset={10} />
          <Callout px={268} py={79} tx={260} ty={44} label="KEYED DE SHAFT" theme={theme} align="start" />
        </g>
      );

    case 'centrifugal_pump':
    case 'worm_gearbox':
      return (
        <g>
          <line x1="88" y1="95" x2="286" y2="95" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <line x1="170" y1="22" x2="170" y2="158" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          {/* Volute / Housing with mounting feet */}
          <rect x="110" y="48" width="120" height="94" rx="10" fill={`url(#${hatchSteel})`} fillOpacity="0.2" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="170" cy="95" r="32" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" stroke={accent} strokeWidth="1.8" />
          <circle cx="170" cy="95" r="14" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.5" />
          {/* Top discharge / motor flange */}
          <rect x="150" y="24" width="40" height="24" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="142" y="24" width="56" height="6" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.1" />
          {/* Side suction / input flange */}
          <rect x="230" y="81" width="38" height="28" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.5" />
          <rect x="262" y="75" width="7" height="40" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.4" />
          {/* Feet */}
          <rect x="116" y="142" width="108" height="9" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.4" />
          <DimLine x1={110} y1={164} x2={269} y2={164} label={dimSummary.slice(0, 34)} theme={theme} offset={10} />
          <Callout px={170} py={95} tx={82} ty={56} label={type === 'worm_gearbox' ? 'BRONZE WHEEL' : 'IMPELLER BORE'} theme={theme} align="end" />
        </g>
      );

    case 'solenoid_valve':
      return (
        <g>
          <rect x="64" y="72" width="46" height="42" rx="2" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.14" />
          <rect x="250" y="72" width="46" height="42" rx="2" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.14" />
          <rect x="110" y="64" width="140" height="58" fill={`url(#${hatchSteel})`} fillOpacity="0.22" stroke={strokeMain} strokeWidth="1.8" />
          {/* Internal spool */}
          <line x1="88" y1="93" x2="272" y2="93" stroke={accent} strokeWidth="3.2" strokeOpacity="0.55" />
          <line x1="156" y1="64" x2="156" y2="122" stroke={strokeMain} strokeOpacity="0.5" />
          <line x1="204" y1="64" x2="204" y2="122" stroke={strokeMain} strokeOpacity="0.5" />
          <text x="133" y="99" textAnchor="middle" fontSize="10" fontWeight="700" fill={accent} fontFamily={mono}>A</text>
          <text x="180" y="99" textAnchor="middle" fontSize="10" fontWeight="700" fill={strokeMain} fontFamily={mono}>P·T</text>
          <text x="227" y="99" textAnchor="middle" fontSize="10" fontWeight="700" fill={accent} fontFamily={mono}>B</text>
          <DimLine x1={64} y1={148} x2={296} y2={148} label={`${getSpecVal(specs, ['mountingPattern', 'portSize'], 'CETOP 3 / NG6')} · ${getSpecVal(specs, ['coilVoltage'], '24V DC')}`} theme={theme} offset={10} />
          <Callout px={88} py={72} tx={116} ty={40} label="SOLENOID A (IP65)" theme={theme} align="start" />
        </g>
      );

    case 'pneumatic_cylinder':
      return (
        <g>
          <line x1="60" y1="95" x2="304" y2="95" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          {/* End caps & Tie rods */}
          <rect x="74" y="60" width="16" height="70" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="198" y="60" width="16" height="70" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="90" y="66" width="108" height="58" stroke={strokeMain} strokeWidth="1.8" />
          <line x1="74" y1="68" x2="214" y2="68" stroke={strokeMain} strokeWidth="1.4" strokeDasharray="4 2" />
          <line x1="74" y1="122" x2="214" y2="122" stroke={strokeMain} strokeWidth="1.4" strokeDasharray="4 2" />
          {/* Piston head + PU seals */}
          <rect x="128" y="72" width="18" height="46" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.5" />
          {/* Hard-chrome Piston Rod */}
          <rect x="146" y="88" width="144" height="14" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.7" />
          <DimLine x1={74} y1={154} x2={290} y2={154} label={dimSummary.slice(0, 38)} theme={theme} offset={10} />
          <Callout px={137} py={72} tx={120} ty={40} label="PU SEAL PISTON" theme={theme} align="start" />
        </g>
      );

    case 'proximity_sensor':
      return (
        <g>
          <line x1="60" y1="94" x2="300" y2="94" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <rect x="92" y="76" width="146" height="36" rx="2" fill={`url(#${hatchSteel})`} fillOpacity="0.2" stroke={strokeMain} strokeWidth="1.8" />
          {[106, 118, 130, 142, 154, 166, 178, 190, 202, 214, 226].map((x) => (
            <line key={x} x1={x} y1="76" x2={x} y2="112" stroke={strokeMain} strokeOpacity="0.4" strokeWidth="0.9" />
          ))}
          <rect x="76" y="80" width="16" height="28" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.6" />
          {/* Lock nuts */}
          <rect x="122" y="66" width="10" height="56" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.3" />
          <rect x="184" y="66" width="10" height="56" fill={`url(#${hatchBronze})`} stroke={strokeMain} strokeWidth="1.3" />
          <path d="M 238 94 L 290 94" stroke={accent} strokeWidth="2.4" />
          <DimLine x1={76} y1={146} x2={238} y2={146} label={dimSummary.slice(0, 38)} theme={theme} offset={10} />
          <Callout px={84} py={80} tx={64} ty={44} label="SENSING FACE" theme={theme} align="start" />
        </g>
      );

    case 'v_belt_pulley':
      return (
        <g>
          <line x1="68" y1="96" x2="294" y2="96" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          <circle cx="116" cy="96" r="38" fill={`url(#${hatchSteel})`} fillOpacity="0.22" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="116" cy="96" r="14" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.6" />
          <circle cx="246" cy="96" r="24" fill={`url(#${hatchSteel})`} fillOpacity="0.22" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="246" cy="96" r="9" fill={`url(#${hatchBronze})`} stroke={accent} strokeWidth="1.6" />
          <line x1="116" y1="58" x2="246" y2="72" stroke={accent} strokeWidth="2.6" />
          <line x1="116" y1="134" x2="246" y2="120" stroke={accent} strokeWidth="2.6" />
          <DimLine x1={116} y1={154} x2={246} y2={154} label={dimSummary.slice(0, 34)} theme={theme} offset={10} />
        </g>
      );

    case 'filter_element':
      return (
        <g>
          <line x1="132" y1="24" x2="132" y2="168" stroke={accent} strokeOpacity="0.5" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          {/* Top/Bottom End Caps */}
          <rect x="86" y="38" width="92" height="12" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          <rect x="86" y="142" width="92" height="12" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.6" />
          {/* Pleated Media Cutaway */}
          <rect x="92" y="50" width="80" height="92" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.5" />
          <rect x="112" y="50" width="40" height="92" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" stroke={strokeMain} strokeWidth="1.2" strokeDasharray="3 2" />
          {/* Plan view on right */}
          <circle cx="272" cy="96" r="38" stroke={strokeMain} strokeWidth="1.6" fill={`url(#${hatchSeal})`} />
          <circle cx="272" cy="96" r="19" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" stroke={accent} strokeWidth="1.6" />
          <text x="272" y="46" textAnchor="middle" fontSize="6.8" fontWeight="700" fill={strokeMain} fontFamily={mono}>
            END VIEW
          </text>
          <DimLine x1={58} y1={38} x2={58} y2={154} label={`H ${f2f || '240'}`} theme={theme} vertical offset={-4} fontSize={7.2} />
          <DimLine x1={86} y1={168} x2={178} y2={168} label={dimSummary.slice(0, 30)} theme={theme} offset={10} />
        </g>
      );

    case 'coupling_fastener':
    default:
      return (
        <g>
          <line x1="60" y1="95" x2="296" y2="95" stroke={accent} strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="10 3 2 3" />
          {/* Left & Right Jaw Hubs + Polyurethane Star Spider */}
          <rect x="86" y="60" width="58" height="70" rx="3" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.7" />
          <rect x="144" y="66" width="22" height="58" fill={`url(#${hatchSeal})`} stroke={accent} strokeWidth="1.6" />
          <rect x="166" y="60" width="58" height="70" rx="3" fill={`url(#${hatchSteel})`} stroke={strokeMain} strokeWidth="1.7" />
          <rect x="86" y="84" width="138" height="22" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" stroke={strokeMain} strokeWidth="1.1" strokeDasharray="4 2" />
          {/* End Spider Plan */}
          <circle cx="282" cy="95" r="28" fill={`url(#${hatchBronze})`} fillOpacity="0.28" stroke={accent} strokeWidth="1.6" />
          <circle cx="282" cy="95" r="11" fill="#F7F7F5" className="dark:fill-[#0B0C0F]" stroke={strokeMain} strokeWidth="1.4" />
          <DimLine x1={86} y1={154} x2={224} y2={154} label={dimSummary.slice(0, 34)} theme={theme} offset={10} />
          <Callout px={155} py={66} tx={184} ty={40} label="ELASTOMER SPIDER" theme={theme} align="start" />
        </g>
      );
  }
}

export function PartTechnicalDiagram({
  part,
  className = 'w-full h-44',
  compact = false,
  showActions = false,
}: PartTechnicalDiagramProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const diagramType: PartDiagramType = part.diagramType ?? 'gate_valve';
  const safeId = part.sku.replace(/[^a-zA-Z0-9_-]/g, '');

  const theme: CadTheme = {
    accent: 'var(--cad-accent)',
    muted: 'currentColor',
    stroke: 'currentColor',
    hatchSteel: `hatch-steel-${safeId}`,
    hatchBronze: `hatch-bronze-${safeId}`,
    hatchSeal: `hatch-seal-${safeId}`,
    arrowId: `dim-arrow-${safeId}`,
    arrowStartId: `dim-arrow-start-${safeId}`,
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const raw = svgRef.current.outerHTML
      .replace(/var\(--cad-accent\)/g, '#2F5E06')
      .replace(/currentColor/g, '#18181B');
    const standalone = raw.replace(
      '<svg ',
      '<svg style="background:#F7F7F5;color:#18181B" '
    );
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${standalone}`], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeId || 'indiq-part'}-2d-drawing.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSpecSheet = () => {
    const svgMarkup = (svgRef.current?.outerHTML ?? '')
      .replace(/var\(--cad-accent\)/g, '#2F5E06')
      .replace(/currentColor/g, '#18181B');
    const specRows = Object.entries(part.specifications ?? {})
      .map(
        ([k, v]) =>
          `<tr><td style="padding:6px 10px;border:1px solid #d4d4d8;font-weight:600;text-transform:capitalize">${k.replace(/([A-Z])/g, ' $1')}</td><td style="padding:6px 10px;border:1px solid #d4d4d8;font-family:monospace">${String(v)}</td></tr>`
      )
      .join('');
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${part.mpn} — INDIQ 2D Spec Sheet</title><style>body{font-family:system-ui,sans-serif;max-width:840px;margin:24px auto;padding:0 16px;color:#09090b}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}.drawing{border:1px solid #18181b;background:#F7F7F5;padding:12px;margin-top:14px}@media print{.noprint{display:none}}</style></head><body><button class="noprint" onclick="window.print()" style="float:right;padding:6px 12px;cursor:pointer">Print / Save PDF</button><div style="font-family:monospace;font-size:12px;color:#52525b">INDIQ 2.0 · REFERENCE ENGINEERING SPEC SHEET · SKU ${part.sku}</div><h1 style="margin:6px 0 4px;font-size:20px">${part.name}</h1><div style="font-family:monospace;font-size:13px;color:#2F5E06">${part.mpn} · ${part.dimensionsSummary}</div><div class="drawing">${svgMarkup}</div><h2 style="font-size:14px;margin-top:18px">Technical Specifications</h2><table><tbody>${specRows}</tbody></table><p style="font-size:11px;color:#52525b;margin-top:16px">Reference visual drawing only — verify OEM dimensional tolerances before machining or emergency procurement.</p></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeId || 'indiq-part'}-spec-sheet.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className={`relative overflow-hidden bg-[#F7F7F5] dark:bg-[#0B0C0F] text-zinc-800 dark:text-zinc-200 [--cad-accent:#2F5E06] dark:[--cad-accent:#B8F34A] flex flex-col justify-between ${className}`}
      aria-label={`2D engineering dimension diagram for ${part.name}`}
    >
      {showActions && !compact && (
        <div className="absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/90 dark:bg-[#18181B]/90 border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-[10px] font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2] hover:border-[#2F5E06] dark:hover:border-[#B8F34A] cursor-pointer"
          >
            <Download className="w-3 h-3" />
            SVG
          </button>
          <button
            type="button"
            onClick={handleDownloadSpecSheet}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/90 dark:bg-[#18181B]/90 border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-[10px] font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2] hover:border-[#2F5E06] dark:hover:border-[#B8F34A] cursor-pointer"
          >
            <FileText className="w-3 h-3" />
            Spec Sheet
          </button>
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox="0 0 360 202"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          {/* Drafting grid (minor + major) */}
          <pattern id={`cad-grid-${safeId}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 12 0 L 12 24 M 0 12 L 24 12" fill="none" stroke="currentColor" strokeOpacity="0.045" strokeWidth="0.45" />
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="0.6" />
          </pattern>

          {/* 45° ISO Metal Cutaway Hatch */}
          <pattern id={theme.hatchSteel} width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" strokeOpacity="0.24" strokeWidth="0.9" />
          </pattern>

          {/* Opposing Bronze Liner / Seat Ring Hatch */}
          <pattern id={theme.hatchBronze} width="5" height="5" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
            <rect width="5" height="5" fill="#C99A45" fillOpacity="0.14" />
            <line x1="0" y1="0" x2="0" y2="5" stroke="#B78328" strokeOpacity="0.55" strokeWidth="0.85" />
          </pattern>

          {/* Dense Cross-Hatch for Seals & Braided Packing */}
          <pattern id={theme.hatchSeal} width="4.5" height="4.5" patternUnits="userSpaceOnUse">
            <path d="M 0 4.5 L 4.5 0 M 0 0 L 4.5 4.5" stroke="var(--cad-accent)" strokeOpacity="0.55" strokeWidth="0.65" />
          </pattern>

          {/* Dimension Arrowheads */}
          <marker id={theme.arrowId} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M 0 0.8 L 5.2 3 L 0 5.2 Z" fill="var(--cad-accent)" />
          </marker>
          <marker id={theme.arrowStartId} markerWidth="6" markerHeight="6" refX="1" refY="3" orient="auto">
            <path d="M 5.2 0.8 L 0 3 L 5.2 5.2 Z" fill="var(--cad-accent)" />
          </marker>
        </defs>

        <rect width="360" height="202" fill={`url(#cad-grid-${safeId})`} />

        {/* Outer engineering sheet border */}
        <rect x="6" y="6" width="348" height="190" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
        <rect x="9" y="9" width="342" height="184" stroke="currentColor" strokeOpacity="0.08" strokeWidth="0.6" />

        {/* Top-left CAD tag */}
        {!compact && (
          <text
            x="16"
            y="20"
            fontSize="7"
            fontWeight="600"
            fill="currentColor"
            fillOpacity="0.65"
            fontFamily="'IBM Plex Mono', 'JetBrains Mono', monospace"
          >
            2D ENGINEERING DRAWING · {part.mpn}
          </text>
        )}

        {/* Top-right Third-Angle Projection symbol + Units */}
        <g transform="translate(302, 17)">
          <circle cx="0" cy="0" r="3" stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.7" />
          <circle cx="0" cy="0" r="1.4" stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.6" />
          <polygon points="6,-1.6 13,-3 13,3 6,1.6" stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.7" fill="none" />
        </g>
        <text
          x="346"
          y="20"
          textAnchor="end"
          fontSize="6.6"
          fill="currentColor"
          fillOpacity="0.52"
          fontFamily="'IBM Plex Mono', 'JetBrains Mono', monospace"
        >
          MM · NTS
        </text>

        {renderGeometry(diagramType, part.specifications, part.dimensionsSummary, theme)}

        {/* Bottom-right compact CAD title strip */}
        {!compact && (
          <g transform="translate(232, 179)">
            <rect x="0" y="0" width="118" height="13" fill="currentColor" fillOpacity="0.05" stroke="currentColor" strokeOpacity="0.18" strokeWidth="0.6" />
            <text
              x="59"
              y="8.8"
              textAnchor="middle"
              fontSize="5.8"
              fill="currentColor"
              fillOpacity="0.62"
              fontFamily="'IBM Plex Mono', 'JetBrains Mono', monospace"
            >
              REF DRAWING · VERIFY OEM TOL.
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
