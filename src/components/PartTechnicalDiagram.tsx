import type { CatalogPart, PartDiagramType } from '../types/indiq';

interface PartTechnicalDiagramProps {
  part: Pick<
    CatalogPart,
    'name' | 'sku' | 'mpn' | 'category' | 'department' | 'dimensionsSummary' | 'specifications' | 'diagramType'
  >;
  className?: string;
  compact?: boolean;
}

function getSpecVal(specs: Record<string, string | number | boolean> | undefined, keys: string[], fallback: string): string {
  if (!specs) return fallback;
  for (const k of keys) {
    if (specs[k] !== undefined && specs[k] !== null && String(specs[k]).trim() !== '') {
      return String(specs[k]);
    }
  }
  return fallback;
}

function renderGeometry(type: PartDiagramType, specs: Record<string, string | number | boolean> | undefined, dimSummary: string) {
  const accent = '#B8F34A';
  const strokeMain = 'currentColor';

  // Common primary numeric dimensions for dynamic callouts
  const dn = getSpecVal(specs, ['nominalSize', 'nominalBore', 'nominalValveSize', 'connectionSize', 'portSize'], '');
  const f2f = getSpecVal(specs, ['faceToFaceMm', 'overallHeightMm', 'heightMm', 'lengthMm', 'faceLengthMm'], '');
  const pcd = getSpecVal(specs, ['flangePcdMm', 'outerDiameterMm', 'rollerDiameterMm', 'outerRingOdMm'], '');
  const idMm = getSpecVal(specs, ['boreMm', 'innerDiameterMm', 'suctionBoreMm', 'shaftDiameterMm', 'pinBoreMm'], '');
  const odMm = getSpecVal(specs, ['outerDiameterMm', 'odMm', 'flangeOdMm'], '');
  const widthMm = getSpecVal(specs, ['widthMm', 'thicknessMm', 'wallThicknessMm', 'strokeMm', 'pitchMm'], '');

  switch (type) {
    case 'dome_valve':
      return (
        <g>
          {/* Pneumatic rotary actuator box on top */}
          <rect x="132" y="24" width="96" height="30" rx="3" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="152" y1="24" x2="152" y2="54" stroke={strokeMain} strokeOpacity="0.45" />
          <line x1="208" y1="24" x2="208" y2="54" stroke={strokeMain} strokeOpacity="0.45" />
          {/* Actuator crank linkage */}
          <path d="M 228 39 L 252 39 L 242 98" stroke={accent} strokeWidth="1.8" fill="none" />
          <circle cx="242" cy="98" r="4" fill={accent} />
          {/* Top Flange */}
          <rect x="116" y="64" width="128" height="12" stroke={strokeMain} strokeWidth="1.6" />
          {/* Cast steel body + hemisphere dome */}
          <path d="M 134 76 L 134 148 L 226 148 L 226 76" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          <path d="M 142 114 A 38 30 0 0 1 218 114 Z" stroke={accent} strokeWidth="1.8" fill={accent} fillOpacity="0.12" />
          {/* Inflatable seal groove */}
          <rect x="134" y="84" width="10" height="10" rx="2" stroke={accent} strokeWidth="1.4" />
          <rect x="216" y="84" width="10" height="10" rx="2" stroke={accent} strokeWidth="1.4" />
          {/* Bottom Flange */}
          <rect x="116" y="148" width="128" height="12" stroke={strokeMain} strokeWidth="1.6" />
          {/* Centerline */}
          <line x1="180" y1="14" x2="180" y2="174" stroke={accent} strokeOpacity="0.45" strokeDasharray="5 3" />
          {/* Dimension lines */}
          <line x1="88" y1="64" x2="88" y2="160" stroke={accent} strokeWidth="1" />
          <line x1="82" y1="64" x2="112" y2="64" stroke={accent} strokeWidth="0.8" />
          <line x1="82" y1="160" x2="112" y2="160" stroke={accent} strokeWidth="0.8" />
          <text x="82" y="114" textAnchor="end" fontSize="9" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {f2f ? `H ${f2f} mm` : 'F2F 310 mm'}
          </text>
          <text x="180" y="182" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dn || 'DN200'} · {pcd ? `PCD ${pcd} mm` : 'PN16 FLANGE'}
          </text>
        </g>
      );

    case 'inflatable_seal':
      return (
        <g>
          {/* Plan ring */}
          <circle cx="122" cy="96" r="56" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="122" cy="96" r="39" stroke={accent} strokeWidth="1.8" />
          <circle cx="122" cy="96" r="47.5" stroke={strokeMain} strokeDasharray="4 3" strokeOpacity="0.45" />
          {/* Inflation stem */}
          <rect x="176" y="91" width="18" height="10" stroke={accent} strokeWidth="1.4" />
          {/* Cross section view on right */}
          <path d="M 244 64 L 288 64 L 296 78 L 296 114 L 288 128 L 244 128 L 236 114 L 236 78 Z" stroke={strokeMain} strokeWidth="1.6" fill={accent} fillOpacity="0.1" />
          <path d="M 254 78 L 278 78 L 282 96 L 278 114 L 254 114 L 250 96 Z" stroke={accent} strokeWidth="1.3" strokeDasharray="3 2" />
          <text x="266" y="54" textAnchor="middle" fontSize="8.5" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            SECTION A-A
          </text>
          <text x="266" y="144" textAnchor="middle" fontSize="8.5" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {f2f ? `H ${f2f} mm` : 'H 36 mm'} · 6 BAR
          </text>
          <text x="122" y="172" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            ID {idMm || '210'} × OD {odMm || '286'} mm
          </text>
        </g>
      );

    case 'knife_gate_valve':
      return (
        <g>
          {/* Pneumatic cylinder on top */}
          <rect x="150" y="18" width="60" height="44" rx="2" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="150" y1="30" x2="210" y2="30" stroke={accent} strokeWidth="1.2" />
          {/* Piston rod & yoke */}
          <rect x="176" y="62" width="8" height="34" stroke={accent} strokeWidth="1.5" />
          <line x1="156" y1="62" x2="156" y2="96" stroke={strokeMain} strokeWidth="1.4" />
          <line x1="204" y1="62" x2="204" y2="96" stroke={strokeMain} strokeWidth="1.4" />
          {/* Wafer body */}
          <rect x="136" y="96" width="88" height="72" rx="4" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="180" cy="132" r="28" stroke={strokeMain} strokeWidth="1.5" />
          {/* Knife gate blade partially descending */}
          <path d="M 155 96 L 205 96 L 205 130 L 180 140 L 155 130 Z" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="1.6" />
          {/* Side wafer thickness callout */}
          <rect x="262" y="96" width="24" height="72" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="262" y1="176" x2="286" y2="176" stroke={accent} strokeWidth="1.2" />
          <text x="274" y="188" textAnchor="middle" fontSize="8.5" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            F2F {f2f || '70'}
          </text>
          <text x="180" y="185" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dn || 'DN200'} · PCD {pcd || '295'} mm
          </text>
        </g>
      );

    case 'slurry_impeller':
      return (
        <g>
          {/* Closed 5-vane impeller front view */}
          <circle cx="132" cy="96" r="58" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="132" cy="96" r="22" stroke={strokeMain} strokeWidth="1.5" />
          <circle cx="132" cy="96" r="11" stroke={accent} strokeWidth="1.6" />
          {[0, 72, 144, 216, 288].map((deg) => (
            <path
              key={deg}
              d="M 132 74 Q 158 64 184 82"
              transform={`rotate(${deg} 132 96)`}
              stroke={accent}
              strokeWidth="1.8"
              fill="none"
            />
          ))}
          {/* Side profile cross-section */}
          <rect x="234" y="44" width="44" height="104" rx="2" stroke={strokeMain} strokeWidth="1.5" />
          <rect x="244" y="54" width="24" height="84" stroke={accent} strokeWidth="1.4" strokeDasharray="3 2" />
          <rect x="220" y="80" width="14" height="32" stroke={strokeMain} strokeWidth="1.4" />
          <text x="256" y="164" textAnchor="middle" fontSize="8.5" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            Cr27 A05
          </text>
          <text x="132" y="174" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            OD Ø{odMm || '365'} mm · {getSpecVal(specs, ['hubThread', 'suctionBoreMm'], '5 VANES')}
          </text>
        </g>
      );

    case 'rotary_airlock':
      return (
        <g>
          {/* Top & bottom square flanges */}
          <rect x="112" y="34" width="136" height="12" stroke={strokeMain} strokeWidth="1.6" />
          <rect x="112" y="148" width="136" height="12" stroke={strokeMain} strokeWidth="1.6" />
          {/* Cylindrical rotor casing */}
          <circle cx="180" cy="97" r="49" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="180" cy="97" r="13" stroke={accent} strokeWidth="1.6" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="180"
              y1="84"
              x2="180"
              y2="50"
              transform={`rotate(${deg} 180 97)`}
              stroke={accent}
              strokeWidth="1.6"
            />
          ))}
          <text x="180" y="180" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            INLET {getSpecVal(specs, ['inletFlangeMm'], '300×300')} · H {f2f || '380'} mm
          </text>
        </g>
      );

    case 'wear_elbow':
      return (
        <g>
          {/* 90-degree long radius bend with inner basalt lining */}
          <path d="M 96 154 L 96 104 A 68 68 0 0 1 164 36 L 238 36" stroke={strokeMain} strokeWidth="2.2" fill="none" />
          <path d="M 140 154 L 140 104 A 24 24 0 0 1 164 80 L 238 80" stroke={strokeMain} strokeWidth="2.2" fill="none" />
          {/* Inner 25mm basalt tile lining dashed */}
          <path d="M 104 154 L 104 104 A 60 60 0 0 1 164 44 L 238 44" stroke={accent} strokeWidth="1.6" strokeDasharray="5 3" fill="none" />
          {/* Flanges */}
          <rect x="86" y="154" width="64" height="10" stroke={strokeMain} strokeWidth="1.6" />
          <rect x="238" y="26" width="10" height="64" stroke={strokeMain} strokeWidth="1.6" />
          {/* Radius callout */}
          <line x1="164" y1="104" x2="118" y2="58" stroke={accent} strokeWidth="1.1" />
          <text x="176" y="114" fontSize="9" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            R = {getSpecVal(specs, ['bendRadiusMm'], '900')} mm
          </text>
          <text x="180" y="182" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dn || 'DN150'} · 90° · 25mm BASALT LINING
          </text>
        </g>
      );

    case 'gate_valve':
    case 'globe_valve':
      return (
        <g>
          {/* Handwheel */}
          <line x1="138" y1="24" x2="222" y2="24" stroke={accent} strokeWidth="2.4" />
          <line x1="180" y1="24" x2="180" y2="74" stroke={strokeMain} strokeWidth="2" />
          {/* Yoke & Bonnet */}
          <path d="M 162 44 L 162 78 L 198 78 L 198 44" stroke={strokeMain} strokeWidth="1.4" fill="none" />
          <rect x="148" y="78" width="64" height="12" stroke={strokeMain} strokeWidth="1.6" />
          {/* Body + Left/Right Flanges */}
          <rect x="92" y="96" width="14" height="64" stroke={strokeMain} strokeWidth="1.8" />
          <rect x="254" y="96" width="14" height="64" stroke={strokeMain} strokeWidth="1.8" />
          <path d="M 106 108 L 146 108 L 154 90 L 206 90 L 214 108 L 254 108" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          <path d="M 106 148 L 146 148 L 162 162 L 198 162 L 214 148 L 254 148" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          {/* Wedge or Globe plug */}
          {type === 'gate_valve' ? (
            <polygon points="170,104 190,104 186,152 174,152" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="1.6" />
          ) : (
            <path d="M 156 128 Q 180 110 204 128 Q 180 146 156 128 Z" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="1.6" />
          )}
          {/* F2F Dimension */}
          <line x1="92" y1="174" x2="268" y2="174" stroke={accent} strokeWidth="1" />
          <text x="180" y="186" textAnchor="middle" fontSize="9" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dn || 'DN150'} · F2F {f2f || '267'} mm · {getSpecVal(specs, ['pressureClass', 'pressureRating'], 'CL150')}
          </text>
        </g>
      );

    case 'butterfly_valve':
      return (
        <g>
          {/* ISO 5211 top flange & lever */}
          <line x1="180" y1="26" x2="234" y2="26" stroke={accent} strokeWidth="2.4" />
          <rect x="160" y="42" width="40" height="10" stroke={strokeMain} strokeWidth="1.5" />
          <rect x="174" y="26" width="12" height="32" stroke={strokeMain} strokeWidth="1.5" />
          {/* Concentric body & disc */}
          <circle cx="180" cy="110" r="46" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="180" cy="110" r="36" stroke={accent} strokeWidth="1.6" />
          <line x1="180" y1="58" x2="180" y2="162" stroke={accent} strokeWidth="1.5" strokeDasharray="4 3" />
          {/* Lug bolt ears */}
          {[35, 145, 215, 325].map((deg) => (
            <circle key={deg} cx="180" cy="58" r="5" transform={`rotate(${deg} 180 110)`} stroke={strokeMain} strokeWidth="1.3" />
          ))}
          <text x="180" y="178" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dn || 'DN150'} · WAFER F2F {f2f || '56'} mm · {getSpecVal(specs, ['topFlange'], 'ISO 5211')}
          </text>
        </g>
      );

    case 'check_valve':
      return (
        <g>
          {/* Flanged body */}
          <rect x="86" y="76" width="14" height="68" stroke={strokeMain} strokeWidth="1.8" />
          <rect x="260" y="76" width="14" height="68" stroke={strokeMain} strokeWidth="1.8" />
          <rect x="142" y="54" width="76" height="12" stroke={strokeMain} strokeWidth="1.6" />
          <path d="M 100 88 L 146 88 L 152 66 L 208 66 L 214 88 L 260 88" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          <path d="M 100 132 L 152 146 L 208 146 L 260 132" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          {/* Hinged swing clapper */}
          <circle cx="164" cy="84" r="4" fill={accent} />
          <line x1="164" y1="84" x2="198" y2="122" stroke={accent} strokeWidth="2.4" />
          {/* Flow arrow */}
          <path d="M 116 110 L 144 110 M 138 104 L 144 110 L 138 116" stroke={accent} strokeWidth="1.5" fill="none" />
          <text x="180" y="176" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            NRV {dn || 'DN150'} · F2F {f2f || '356'} mm · SWING CHECK
          </text>
        </g>
      );

    case 'flange_gasket':
      return (
        <g>
          <circle cx="152" cy="96" r="56" stroke={strokeMain} strokeWidth="1.6" />
          <circle cx="152" cy="96" r="44" stroke={accent} strokeWidth="2.4" strokeDasharray="3 2" />
          <circle cx="152" cy="96" r="34" stroke={strokeMain} strokeWidth="1.6" />
          {/* Stud bolt + hex nut detail */}
          <rect x="236" y="88" width="76" height="16" stroke={strokeMain} strokeWidth="1.5" />
          <rect x="242" y="82" width="12" height="28" stroke={accent} strokeWidth="1.5" />
          <rect x="294" y="82" width="12" height="28" stroke={accent} strokeWidth="1.5" />
          <text x="274" y="130" textAnchor="middle" fontSize="8.5" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            B7 / 2H STUDS
          </text>
          <text x="152" y="174" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            ID {idMm || '182.6'} × OD {pcd || '222.3'} × {widthMm || '4.5'} mm
          </text>
        </g>
      );

    case 'pulse_jet_valve':
      return (
        <g>
          {/* Solenoid coil block */}
          <rect x="154" y="22" width="46" height="34" rx="2" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.1" />
          {/* Diaphragm bonnet */}
          <rect x="132" y="62" width="90" height="20" rx="2" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="136" y1="74" x2="218" y2="74" stroke={accent} strokeWidth="1.5" strokeDasharray="4 2" />
          {/* Right-angle 90° body (inlet left, outlet bottom) */}
          <path d="M 108 86 L 214 86 L 214 148 L 154 148 L 154 128 L 108 128 Z" stroke={strokeMain} strokeWidth="1.8" fill="none" />
          <path d="M 118 107 L 182 107 L 182 140" stroke={accent} strokeWidth="1.5" fill="none" />
          <text x="180" y="176" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dn || '1.5" BSP (DN40)'} · {getSpecVal(specs, ['coilVoltage', 'operatingPressureBar'], '24V DC PILOT')}
          </text>
        </g>
      );

    case 'steam_trap':
    case 'safety_relief_valve':
      return (
        <g>
          {/* Top cap / spring housing */}
          <rect x="154" y="24" width="52" height="58" rx="3" stroke={strokeMain} strokeWidth="1.6" />
          {/* Spring zigzag inside */}
          <path d="M 164 34 L 196 42 L 164 50 L 196 58 L 164 66 L 196 74" stroke={accent} strokeWidth="1.5" fill="none" />
          {/* Body */}
          <rect x="120" y="82" width="120" height="62" rx="4" stroke={strokeMain} strokeWidth="1.8" />
          <line x1="120" y1="113" x2="96" y2="113" stroke={accent} strokeWidth="2" />
          <line x1="240" y1="113" x2="264" y2="113" stroke={accent} strokeWidth="2" />
          <circle cx="180" cy="113" r="14" stroke={accent} strokeWidth="1.6" />
          <text x="180" y="174" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dn || 'DN15 / DN50'} · {getSpecVal(specs, ['maxPressureBar', 'setPressureRangeBar'], '42 BAR MAX')}
          </text>
        </g>
      );

    case 'conveyor_idler':
      return (
        <g>
          {/* 35° Troughing 3-roll set */}
          <rect x="142" y="96" width="76" height="24" rx="3" stroke={strokeMain} strokeWidth="1.8" />
          <rect x="76" y="72" width="66" height="22" rx="3" transform="rotate(30 109 83)" stroke={accent} strokeWidth="1.7" />
          <rect x="218" y="72" width="66" height="22" rx="3" transform="rotate(-30 251 83)" stroke={accent} strokeWidth="1.7" />
          {/* Base channel frame */}
          <line x1="68" y1="134" x2="292" y2="134" stroke={strokeMain} strokeWidth="2.4" />
          <line x1="88" y1="98" x2="88" y2="134" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="272" y1="98" x2="272" y2="134" stroke={strokeMain} strokeWidth="1.6" />
          <text x="180" y="168" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            BELT {getSpecVal(specs, ['beltWidthMm'], '1200')} mm · Ø{pcd || '139.7'} mm ROLLER
          </text>
        </g>
      );

    case 'scraper_chain':
      return (
        <g>
          {/* Forged drag chain links + scraper flights */}
          <rect x="78" y="82" width="96" height="32" rx="14" stroke={strokeMain} strokeWidth="1.8" />
          <rect x="186" y="82" width="96" height="32" rx="14" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="102" cy="98" r="9" stroke={accent} strokeWidth="1.8" />
          <circle cx="180" cy="98" r="9" stroke={accent} strokeWidth="1.8" />
          <circle cx="258" cy="98" r="9" stroke={accent} strokeWidth="1.8" />
          {/* Welded flight bar */}
          <rect x="166" y="50" width="28" height="26" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.14" />
          {/* Pitch dimension */}
          <line x1="102" y1="138" x2="180" y2="138" stroke={accent} strokeWidth="1.1" />
          <text x="141" y="152" textAnchor="middle" fontSize="8.5" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            PITCH {widthMm || '142'} mm
          </text>
          <text x="180" y="176" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {getSpecVal(specs, ['material', 'breakingLoadKn'], 'FORGED ALLOY')} · PIN Ø{getSpecVal(specs, ['pinDiameterMm', 'pinBoreMm'], '25')} mm
          </text>
        </g>
      );

    case 'ball_bearing':
    case 'roller_bearing':
    case 'pillow_block':
      return (
        <g>
          {/* Front radial view */}
          <circle cx="122" cy="94" r="52" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="122" cy="94" r="39" stroke={strokeMain} strokeWidth="1.1" strokeOpacity="0.6" />
          <circle cx="122" cy="94" r="24" stroke={accent} strokeWidth="1.8" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <circle key={deg} cx="122" cy="62.5" r="5.5" transform={`rotate(${deg} 122 94)`} stroke={accent} strokeWidth="1.3" />
          ))}
          {type === 'pillow_block' && (
            <path d="M 56 146 L 188 146 L 188 134 L 166 134 L 154 114 M 56 146 L 56 134 L 78 134 L 90 114" stroke={strokeMain} strokeWidth="1.6" fill="none" />
          )}
          {/* Section view */}
          <rect x="234" y="42" width="38" height="104" stroke={strokeMain} strokeWidth="1.6" />
          <rect x="234" y="68" width="38" height="52" stroke={accent} strokeWidth="1.4" strokeDasharray="3 2" />
          <line x1="234" y1="158" x2="272" y2="158" stroke={accent} strokeWidth="1.1" />
          <text x="253" y="172" textAnchor="middle" fontSize="8.5" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            W {widthMm || '15'}
          </text>
          <text x="122" y="176" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            ID {idMm || '25'} × OD {odMm || '52'} mm
          </text>
        </g>
      );

    case 'induction_motor':
      return (
        <g>
          {/* Finned motor stator frame */}
          <rect x="108" y="48" width="132" height="86" rx="4" stroke={strokeMain} strokeWidth="1.8" />
          {[62, 74, 86, 98, 110, 122].map((y) => (
            <line key={y} x1="116" y1={y} x2="232" y2={y} stroke={strokeMain} strokeOpacity="0.4" />
          ))}
          {/* Terminal box */}
          <rect x="150" y="28" width="46" height="20" stroke={accent} strokeWidth="1.5" />
          {/* Drive shaft */}
          <rect x="240" y="83" width="44" height="16" stroke={accent} strokeWidth="1.8" />
          {/* Foot mounting */}
          <rect x="116" y="134" width="116" height="12" stroke={strokeMain} strokeWidth="1.6" />
          <text x="180" y="174" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {getSpecVal(specs, ['powerKw', 'frameSize'], '3-PH MOTOR')} · {getSpecVal(specs, ['rpm', 'voltage'], '415V 50Hz')}
          </text>
        </g>
      );

    case 'centrifugal_pump':
    case 'worm_gearbox':
      return (
        <g>
          {/* Volute / Gearbox housing */}
          <rect x="112" y="48" width="124" height="94" rx="10" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="174" cy="95" r="32" stroke={accent} strokeWidth="1.7" />
          <circle cx="174" cy="95" r="12" stroke={strokeMain} strokeWidth="1.5" />
          {/* Discharge / Input flange */}
          <rect x="156" y="24" width="36" height="24" stroke={strokeMain} strokeWidth="1.5" />
          <rect x="236" y="83" width="34" height="24" stroke={accent} strokeWidth="1.5" />
          <text x="180" y="174" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dimSummary.slice(0, 40)}
          </text>
        </g>
      );

    case 'solenoid_valve':
      return (
        <g>
          {/* 4/3 ISO Directional Valve Body + Dual Coils */}
          <rect x="68" y="76" width="46" height="36" rx="2" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.1" />
          <rect x="246" y="76" width="46" height="36" rx="2" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.1" />
          <rect x="114" y="66" width="132" height="58" stroke={strokeMain} strokeWidth="1.8" />
          {/* P T A B ports */}
          <line x1="158" y1="66" x2="158" y2="124" stroke={strokeMain} strokeOpacity="0.45" />
          <line x1="202" y1="66" x2="202" y2="124" stroke={strokeMain} strokeOpacity="0.45" />
          <text x="136" y="100" textAnchor="middle" fontSize="10" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">A</text>
          <text x="180" y="100" textAnchor="middle" fontSize="10" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">P·T</text>
          <text x="224" y="100" textAnchor="middle" fontSize="10" fill={accent} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">B</text>
          <text x="180" y="168" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {getSpecVal(specs, ['mountingPattern', 'portSize'], 'CETOP 3 / NG6')} · {getSpecVal(specs, ['coilVoltage'], '24V DC')}
          </text>
        </g>
      );

    case 'pneumatic_cylinder':
      return (
        <g>
          {/* ISO Barrel + Tie rods + Piston Rod */}
          <rect x="78" y="64" width="136" height="62" rx="3" stroke={strokeMain} strokeWidth="1.8" />
          <line x1="78" y1="74" x2="214" y2="74" stroke={strokeMain} strokeOpacity="0.4" />
          <line x1="78" y1="116" x2="214" y2="116" stroke={strokeMain} strokeOpacity="0.4" />
          <rect x="128" y="74" width="16" height="42" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.15" />
          <rect x="144" y="88" width="144" height="14" stroke={accent} strokeWidth="1.8" />
          <text x="180" y="168" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dimSummary.slice(0, 42)}
          </text>
        </g>
      );

    case 'proximity_sensor':
      return (
        <g>
          {/* Threaded cylindrical barrel M18/M12 */}
          <rect x="92" y="76" width="146" height="36" rx="3" stroke={strokeMain} strokeWidth="1.8" />
          {[112, 124, 136, 148, 160, 172, 184, 196, 208].map((x) => (
            <line key={x} x1={x} y1="76" x2={x} y2="112" stroke={strokeMain} strokeOpacity="0.35" />
          ))}
          <rect x="78" y="80" width="14" height="28" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.6" />
          {/* Cable + M12 connector */}
          <path d="M 238 94 L 284 94" stroke={accent} strokeWidth="2" />
          <text x="180" y="166" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dimSummary.slice(0, 42)}
          </text>
        </g>
      );

    case 'v_belt_pulley':
      return (
        <g>
          {/* Pulley + Belt Loop */}
          <circle cx="116" cy="96" r="36" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="116" cy="96" r="14" stroke={accent} strokeWidth="1.5" />
          <circle cx="246" cy="96" r="24" stroke={strokeMain} strokeWidth="1.8" />
          <circle cx="246" cy="96" r="9" stroke={accent} strokeWidth="1.5" />
          <line x1="116" y1="60" x2="246" y2="72" stroke={accent} strokeWidth="2.2" />
          <line x1="116" y1="132" x2="246" y2="120" stroke={accent} strokeWidth="2.2" />
          <text x="180" y="170" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dimSummary.slice(0, 42)}
          </text>
        </g>
      );

    default:
      return (
        <g>
          {/* Precision cylindrical industrial cartridge / element */}
          <rect x="116" y="42" width="128" height="106" rx="4" stroke={strokeMain} strokeWidth="1.8" />
          <rect x="132" y="54" width="96" height="82" stroke={accent} strokeWidth="1.4" strokeDasharray="4 3" />
          <line x1="92" y1="95" x2="268" y2="95" stroke={accent} strokeOpacity="0.45" strokeDasharray="5 3" />
          <text x="180" y="174" textAnchor="middle" fontSize="9" fill={strokeMain} fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif">
            {dimSummary.slice(0, 42)}
          </text>
        </g>
      );
  }
}

export function PartTechnicalDiagram({
  part,
  className = 'w-full h-44',
  compact = false,
}: PartTechnicalDiagramProps) {
  const diagramType: PartDiagramType = part.diagramType ?? 'gate_valve';
  const safeId = part.sku.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <div
      className={`relative overflow-hidden bg-[#F7F7F5] dark:bg-[#0B0C0F] text-zinc-700 dark:text-zinc-200 flex flex-col justify-between ${className}`}
      aria-label={`2D engineering dimension diagram for ${part.name}`}
    >
      <svg
        viewBox="0 0 360 202"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern id={`cad-grid-${safeId}`} width="18" height="18" patternUnits="userSpaceOnUse">
            <path
              d="M 18 0 L 0 0 0 18"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.09"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect width="360" height="202" fill={`url(#cad-grid-${safeId})`} />
        {/* Outer drawing border */}
        <rect
          x="6"
          y="6"
          width="348"
          height="190"
          stroke="currentColor"
          strokeOpacity="0.18"
          strokeWidth="0.9"
        />
        {/* Top-left CAD tag */}
        {!compact && (
          <text
            x="14"
            y="20"
            fontSize="7.5"
            fill="currentColor"
            fillOpacity="0.55"
            fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif"
          >
            2D FITMENT DRAWING · {part.mpn}
          </text>
        )}
        {/* Top-right projection marker */}
        <text
          x="346"
          y="20"
          textAnchor="end"
          fontSize="7.5"
          fill="currentColor"
          fillOpacity="0.45"
          fontFamily="'DM Sans', 'Plus Jakarta Sans', sans-serif"
        >
          MM · NTS
        </text>

        {renderGeometry(diagramType, part.specifications, part.dimensionsSummary)}
      </svg>
    </div>
  );
}
