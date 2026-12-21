import type { CatalogPart } from '../../types/indiq';

export type IndustrialModelFamily =
  | 'bearings'
  | 'power-transmission'
  | 'motors-pumps'
  | 'other-equipment'
  | 'valve-internals';

export type IndustrialModelId =
  // Bearings (6)
  | 'deep-groove-ball-bearing'
  | 'tapered-roller-bearing'
  | 'spherical-roller-bearing'
  | 'angular-contact-bearing'
  | 'needle-roller-bearing'
  | 'pillow-block-bearing'
  // Power transmission (5)
  | 'worm-gearbox'
  | 'helical-gearbox'
  | 'flexible-shaft-coupling'
  | 'timing-belt-pulley'
  | 'chain-sprocket-drive'
  // Motors and pumps (7)
  | 'three-phase-induction-motor'
  | 'servo-motor'
  | 'stepper-motor'
  | 'hydraulic-gear-pump'
  | 'hydraulic-vane-pump'
  | 'centrifugal-pump'
  | 'submersible-pump'
  // Other equipment (6)
  | 'hydraulic-cylinder'
  | 'pneumatic-directional-valve'
  | 'solenoid-valve'
  | 'air-compressor'
  | 'industrial-cooling-fan'
  | 'screw-conveyor'
  // Valve internals & guides (5)
  | 'valve-operating-shaft'
  | 'valve-guide-2in'
  | 'valve-guide-1-5in'
  | 'valve-body-internal'
  | 'valve-bonnet-internal';

export type LegacyIndustrialModelAlias = 'bearing' | 'motor' | 'pump' | 'gearbox';
export type IndustrialModelKind = IndustrialModelId | LegacyIndustrialModelAlias;

export interface IndustrialModelPartMeta {
  id: string;
  label: string;
  role: string;
  material: string;
}

export interface IndustrialModelMeta {
  id: IndustrialModelId;
  visualModelCode: string;
  name: string;
  shortName: string;
  family: IndustrialModelFamily;
  familyLabel: string;
  builderModule: IndustrialModelFamily;
  geometrySignature: string;
  summary: string;
  proceduralDisclaimer: string;
  parts: IndustrialModelPartMeta[];
  catalogMatchCategories: string[];
  catalogMatchKeywords: string[];
  fallbackImage: string;
}

export const PROCEDURAL_MODEL_DISCLAIMER =
  'Approximate procedural 3D visual assembly for structural inspection only — not an OEM CAD blueprint or dimensional tolerance drawing. Refer to linked catalog specifications for exact procurement dimensions.';

export const INDUSTRIAL_MODEL_FAMILIES: Array<{
  id: IndustrialModelFamily;
  label: string;
  shortLabel: string;
}> = [
  { id: 'bearings', label: 'Bearings', shortLabel: 'Bearings (6)' },
  { id: 'power-transmission', label: 'Power Transmission', shortLabel: 'Transmission (5)' },
  { id: 'motors-pumps', label: 'Motors & Pumps', shortLabel: 'Motors & Pumps (7)' },
  { id: 'other-equipment', label: 'Other Industrial Equipment', shortLabel: 'Equipment (6)' },
  { id: 'valve-internals', label: 'Valve Internals & Guides', shortLabel: 'Valve Internals (5)' },
];

export const LEGACY_MODEL_ALIAS_MAP: Record<LegacyIndustrialModelAlias, IndustrialModelId> = {
  bearing: 'deep-groove-ball-bearing',
  motor: 'three-phase-induction-motor',
  pump: 'hydraulic-gear-pump',
  gearbox: 'worm-gearbox',
};

export const INDUSTRIAL_MODEL_REGISTRY: IndustrialModelMeta[] = [
  // ────────────────────────── BEARINGS (6) ──────────────────────────
  {
    id: 'deep-groove-ball-bearing',
    visualModelCode: 'VM-BRG-01',
    name: 'Deep-Groove Ball Bearing',
    shortName: 'Deep-Groove Bearing',
    family: 'bearings',
    familyLabel: 'Bearings',
    builderModule: 'bearings',
    geometrySignature: 'Concentric grooved races, single-row spherical balls, ribbon cage, dual lip seals',
    summary: 'Single-row radial ball bearing assembly with inner/outer races, brass retainer cage, and dual contact seals.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'outer-race', label: 'Outer Raceway Ring', role: 'Housing-fit radial load carrier', material: 'Chrome Alloy Steel' },
      { id: 'inner-race', label: 'Inner Raceway Ring', role: 'Shaft-fit rotating track', material: 'Chrome Alloy Steel' },
      { id: 'ball-complement', label: 'Steel Ball Complement', role: 'Low-friction rolling elements (10x)', material: 'Hardened Bearing Steel' },
      { id: 'retainer-cage', label: 'Pressed Retainer Cage', role: 'Maintains uniform ball pitch', material: 'Brass / Stamped Steel' },
      { id: 'front-seal', label: 'Front Contact Lip Seal', role: 'Excludes dust and retains grease', material: 'NBR Elastomer' },
      { id: 'rear-seal', label: 'Rear Contact Lip Seal', role: 'Secondary contamination barrier', material: 'NBR Elastomer' },
    ],
    catalogMatchCategories: ['Bearings'],
    catalogMatchKeywords: ['deep groove', '6205', '6206', '6305', '6308', '6004', '6005', '6207', '6208'],
    fallbackImage: '/src/assets/images/part_precision_bearing_1797065645329.jpg',
  },
  {
    id: 'tapered-roller-bearing',
    visualModelCode: 'VM-BRG-02',
    name: 'Tapered Roller Bearing',
    shortName: 'Tapered Roller',
    family: 'bearings',
    familyLabel: 'Bearings',
    builderModule: 'bearings',
    geometrySignature: 'Separable conical outer cup, flanged inner cone, tilted frustum rollers, stamped conical cage',
    summary: 'Separable cup-and-cone tapered roller assembly built for combined heavy radial and axial thrust loads.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'outer-cup', label: 'Outer Tapered Cup', role: 'Separable conical outer race', material: 'Case-Hardened Steel' },
      { id: 'inner-cone', label: 'Inner Ribbed Cone', role: 'Flanged shaft raceway with thrust rib', material: 'Case-Hardened Steel' },
      { id: 'tapered-rollers', label: 'Conical Roller Set', role: 'Angled frustum line-contact rollers (14x)', material: 'Through-Hardened Steel' },
      { id: 'conical-cage', label: 'Conical Window Cage', role: 'Retains roller alignment on cone', material: 'Stamped Brass / Steel' },
      { id: 'thrust-washer', label: 'Thrust Retaining Rib Ring', role: 'Guides large roller ends under axial load', material: 'Hardened Alloy Steel' },
    ],
    catalogMatchCategories: ['Bearings'],
    catalogMatchKeywords: ['tapered', '30206', '30205', '32208', 'cup and cone'],
    fallbackImage: '/src/assets/images/part_precision_bearing_1797065645329.jpg',
  },
  {
    id: 'spherical-roller-bearing',
    visualModelCode: 'VM-BRG-03',
    name: 'Spherical Roller Bearing',
    shortName: 'Spherical Roller',
    family: 'bearings',
    familyLabel: 'Bearings',
    builderModule: 'bearings',
    geometrySignature: 'Double-row barrel rollers, concave spherical outer race with lubrication groove & holes, central guide ring',
    summary: 'Self-aligning double-row barrel roller bearing with circumferential lubrication groove for shock-loaded shafts.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'spherical-outer', label: 'Spherical Outer Ring (W33)', role: 'Concave spherical track with lube groove', material: 'Bearing Alloy Steel' },
      { id: 'dual-inner', label: 'Double-Race Inner Ring', role: 'Twin raceways for barrel roller rows', material: 'Bearing Alloy Steel' },
      { id: 'roller-row-a', label: 'Barrel Roller Row A', role: 'Symmetric crowned rollers (Row 1)', material: 'Hardened Chrome Steel' },
      { id: 'roller-row-b', label: 'Barrel Roller Row B', role: 'Symmetric crowned rollers (Row 2)', material: 'Hardened Chrome Steel' },
      { id: 'guide-ring', label: 'Central Floating Guide Ring', role: 'Separates and centers twin roller banks', material: 'Machined Brass' },
      { id: 'dual-cages', label: 'Twin Window Cages', role: 'Guides rollers under angular misalignment', material: 'Machined Bronze' },
    ],
    catalogMatchCategories: ['Bearings'],
    catalogMatchKeywords: ['spherical', '22210', '22212', 'self-aligning'],
    fallbackImage: '/src/assets/images/part_precision_bearing_1797065645329.jpg',
  },
  {
    id: 'angular-contact-bearing',
    visualModelCode: 'VM-BRG-04',
    name: 'Angular Contact Bearing',
    shortName: 'Angular Contact',
    family: 'bearings',
    familyLabel: 'Bearings',
    builderModule: 'bearings',
    geometrySignature: 'Asymmetric high/low shoulder races, 40-degree load line, stepped polymer/brass cage',
    summary: 'Asymmetric high-shoulder single-row ball bearing engineered for high-speed spindle axial and radial loads.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'asym-outer', label: 'Asymmetric Outer Ring', role: 'High thrust shoulder on one side, relieved opposite', material: 'Precision Chrome Steel' },
      { id: 'asym-inner', label: 'Stepped Inner Ring', role: 'Opposing axial thrust shoulder', material: 'Precision Chrome Steel' },
      { id: 'precision-balls', label: 'High-Speed Ball Complement', role: '40° contact-angle ball train (12x)', material: 'Grade 5 Bearing Steel' },
      { id: 'stepped-cage', label: 'One-Piece Pocket Cage', role: 'Outer-land guided high-RPM retainer', material: 'Machined Brass / PA66' },
      { id: 'contact-marker', label: 'Thrust Direction Index Ring', role: 'Indicates primary axial load orientation', material: 'Laser-Marked Steel' },
    ],
    catalogMatchCategories: ['Bearings'],
    catalogMatchKeywords: ['angular contact', '7208', '7206', '7308', 'spindle'],
    fallbackImage: '/src/assets/images/part_precision_bearing_1797065645329.jpg',
  },
  {
    id: 'needle-roller-bearing',
    visualModelCode: 'VM-BRG-05',
    name: 'Needle Roller Bearing',
    shortName: 'Needle Roller',
    family: 'bearings',
    familyLabel: 'Bearings',
    builderModule: 'bearings',
    geometrySignature: 'Low-section drawn outer cup, high-aspect-ratio slender needle rollers (24x), compact split cage',
    summary: 'Ultra-low radial cross-section bearing packed with high-length-to-diameter needle rollers for compact gearboxes.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'drawn-cup', label: 'Thin-Wall Machined Outer Ring', role: 'Compact housing shell with oil hole', material: 'Case-Hardened Steel' },
      { id: 'needle-pack', label: 'Slender Needle Roller Array', role: '24 elongated cylindrical rollers', material: 'Hardened Bearing Steel' },
      { id: 'needle-cage', label: 'Slotted Needle Retainer', role: 'Prevents needle skewing at speed', material: 'Spring Steel / Brass' },
      { id: 'inner-sleeve', label: 'Hardened Inner Shaft Sleeve', role: 'Optional ground raceway for unhardened shafts', material: 'Ground Alloy Steel' },
      { id: 'end-wipers', label: 'Compact Lip Wiper Rings', role: 'Retains lubricant inside thin profile', material: 'NBR Elastomer' },
    ],
    catalogMatchCategories: ['Bearings'],
    catalogMatchKeywords: ['needle', 'nk', 'hk', 'nu 207', 'cylindrical roller'],
    fallbackImage: '/src/assets/images/part_precision_bearing_1797065645329.jpg',
  },
  {
    id: 'pillow-block-bearing',
    visualModelCode: 'VM-BRG-06',
    name: 'Pillow Block Bearing',
    shortName: 'Pillow Block',
    family: 'bearings',
    familyLabel: 'Bearings',
    builderModule: 'bearings',
    geometrySignature: 'Cast-iron bolted base pedestal, spherical housing seat, wide-inner-ring set-screw insert, top grease zerk',
    summary: 'Two-bolt cast-iron plummer block housing with self-aligning wide inner ring insert and top lubrication fitting.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'cast-housing', label: 'Cast-Iron Pedestal Housing', role: 'Two-bolt slotted mounting base with spherical bore', material: 'GG25 Cast Iron' },
      { id: 'insert-bearing', label: 'Self-Aligning Insert Bearing', role: 'Spherical OD outer ring + sealed ball set', material: 'Chrome Steel' },
      { id: 'locking-collar', label: 'Extended Inner Ring & Set Screws', role: 'Locks insert directly onto shaft', material: 'Black-Oxide Steel' },
      { id: 'grease-nipple', label: 'Relubrication Grease Nipple', role: 'Top hydraulic zerk fitting', material: 'Plated Brass' },
      { id: 'base-bolts', label: 'Base Mounting Bolts', role: 'Secures pedestal to frame bedplate', material: 'Grade 8.8 Steel' },
    ],
    catalogMatchCategories: ['Bearings'],
    catalogMatchKeywords: ['pillow block', 'ucp', 'plummer', 'mounted'],
    fallbackImage: '/src/assets/images/part_precision_bearing_1797065645329.jpg',
  },

  // ────────────────────── POWER TRANSMISSION (5) ────────────────────
  {
    id: 'worm-gearbox',
    visualModelCode: 'VM-TRN-07',
    name: 'Worm Gearbox',
    shortName: 'Worm Gearbox',
    family: 'power-transmission',
    familyLabel: 'Power Transmission',
    builderModule: 'power-transmission',
    geometrySignature: 'Ribbed cubic aluminum housing, 90-degree threaded steel worm shaft, bronze worm wheel, IEC B5 flange',
    summary: 'Right-angle die-cast worm speed reducer with hardened worm screw, bronze output wheel, and IEC motor flange.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'cubic-housing', label: 'Ribbed Cubic Gearbox Housing', role: 'Heat-dissipating universal mount body', material: 'Die-Cast Aluminum' },
      { id: 'bronze-wheel', label: 'Bronze Worm Wheel & Bore', role: 'High-reduction hollow output gear', material: 'Phosphor Bronze' },
      { id: 'worm-shaft', label: 'Hardened Worm Input Shaft', role: 'Perpendicular helical screw drive', material: 'Case-Hardened Steel' },
      { id: 'iec-flange', label: 'IEC B5 Motor Input Flange', role: 'Direct electric motor mounting interface', material: 'Cast Graphite Iron' },
      { id: 'output-caps', label: 'Output Bearing End Covers', role: 'Seals hollow output shaft bearings', material: 'Cast Iron + Viton' },
    ],
    catalogMatchCategories: ['Gearboxes'],
    catalogMatchKeywords: ['worm', 'nmrv', 'reducer'],
    fallbackImage: '/src/assets/images/part_industrial_gearbox_1797065646450.jpg',
  },
  {
    id: 'helical-gearbox',
    visualModelCode: 'VM-TRN-08',
    name: 'Helical Gearbox',
    shortName: 'Helical Gearbox',
    family: 'power-transmission',
    familyLabel: 'Power Transmission',
    builderModule: 'power-transmission',
    geometrySignature: 'Elongated cast-iron inline housing, multi-stage angled-tooth helical gear train, countershaft, keyed solid output',
    summary: 'High-efficiency multi-stage inline helical speed reducer with angled gear stages and cast-iron footed casing.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'inline-casing', label: 'Footed Cast-Iron Casing', role: 'Rigid coaxial oil-bath gear enclosure', material: 'EN-GJL-200 Cast Iron' },
      { id: 'input-pinion', label: 'Stage-1 Helical Pinion & Shaft', role: 'High-speed motor input stage', material: 'Carburized Alloy Steel' },
      { id: 'countershaft-cluster', label: 'Intermediate Countershaft Gears', role: 'Compound helical torque multiplication', material: 'Case-Hardened Steel' },
      { id: 'output-bull-gear', label: 'Output Bull Gear & Keyed Shaft', role: 'Low-speed high-torque solid output', material: 'Hardened Forged Steel' },
      { id: 'front-seal-plate', label: 'Output Seal Carrier & Breather', role: 'Prevents oil leak and balances pressure', material: 'Machined Aluminum' },
    ],
    catalogMatchCategories: ['Gearboxes'],
    catalogMatchKeywords: ['helical', 'r57', 'k77', 'inline', 'planetary'],
    fallbackImage: '/src/assets/images/part_industrial_gearbox_1797065646450.jpg',
  },
  {
    id: 'flexible-shaft-coupling',
    visualModelCode: 'VM-TRN-09',
    name: 'Flexible Shaft Coupling',
    shortName: 'Shaft Coupling',
    family: 'power-transmission',
    familyLabel: 'Power Transmission',
    builderModule: 'power-transmission',
    geometrySignature: 'Twin interlocking 3-jaw cast hubs with keyways, polyurethane 6-lobe star spider insert, radial clamp screws',
    summary: 'Curved-jaw elastomeric shaft coupling absorbing torsional vibration and minor shaft misalignment.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'drive-hub', label: 'Drive-Side Jaw Hub', role: '3-jaw keyed hub for motor shaft', material: 'Cast Iron / Sintered Steel' },
      { id: 'elastomer-spider', label: 'Elastomer Star Spider', role: 'Damps shock loads and isolates vibration', material: 'Polyurethane 92A' },
      { id: 'driven-hub', label: 'Driven-Side Jaw Hub', role: 'Interlocking 3-jaw hub for pump/gearbox', material: 'Cast Iron / Sintered Steel' },
      { id: 'shaft-keys', label: 'Parallel Shaft Keys & Set Screws', role: 'Positive torque lock onto shafts', material: 'Hardened Carbon Steel' },
      { id: 'alignment-ring', label: 'Outer Retaining Shroud Ring', role: 'Visual alignment & radial containment', material: 'Anodized Aluminum' },
    ],
    catalogMatchCategories: ['Couplings'],
    catalogMatchKeywords: ['coupling', 'jaw', 'l100', 'l110', 'spider', 'tyre', 'disc'],
    fallbackImage: '/src/assets/images/part_industrial_gearbox_1797065646450.jpg',
  },
  {
    id: 'timing-belt-pulley',
    visualModelCode: 'VM-TRN-10',
    name: 'Timing Belt and Pulley',
    shortName: 'Timing Belt Drive',
    family: 'power-transmission',
    familyLabel: 'Power Transmission',
    builderModule: 'power-transmission',
    geometrySignature: 'Twin flanged toothed synchronous pulleys (driver & driven), tensioned closed-loop cogged belt, taper-lock bushes',
    summary: 'Zero-slip synchronous toothed pulley and reinforced timing belt drive with taper-lock shaft bushings.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'driver-pulley', label: 'Driver Toothed Pulley', role: 'Small flanged synchronous pinion pulley', material: 'Machined Aluminum' },
      { id: 'driven-pulley', label: 'Driven Toothed Pulley', role: 'Large reduction synchronous pulley', material: 'Cast Iron / Aluminum' },
      { id: 'timing-belt', label: 'Cogged Synchronous Belt', role: 'Glass-cord reinforced toothed belt loop', material: 'Neoprene + Fiberglass' },
      { id: 'taper-bushes', label: 'Taper-Lock Shaft Bushes', role: 'Concentric keyless/keyed shaft clamping', material: 'Machined Cast Iron' },
      { id: 'tensioner-idler', label: 'Spring Idler Tensioner', role: 'Maintains belt tooth engagement tension', material: 'Chrome Steel' },
    ],
    catalogMatchCategories: ['Belts & Pulleys'],
    catalogMatchKeywords: ['timing belt', 'htd', 'pulley', 'taper-lock', 'v-belt', 'spb'],
    fallbackImage: '/src/assets/images/part_industrial_gearbox_1797065646450.jpg',
  },
  {
    id: 'chain-sprocket-drive',
    visualModelCode: 'VM-TRN-11',
    name: 'Chain and Sprocket Drive',
    shortName: 'Chain & Sprocket',
    family: 'power-transmission',
    familyLabel: 'Power Transmission',
    builderModule: 'power-transmission',
    geometrySignature: 'Hardened scalloped-tooth drive & driven sprockets with boss hubs, articulated roller chain link loop, master link clip',
    summary: 'Heavy-duty positive-engagement roller chain and hardened steel sprocket transmission for conveyors and hoists.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'drive-sprocket', label: 'Drive Pinion Sprocket', role: 'Hardened-tooth small input sprocket', material: 'C45 Hardened Steel' },
      { id: 'driven-sprocket', label: 'Driven Wheel Sprocket', role: 'Large hubbed torque output sprocket', material: 'C45 Hardened Steel' },
      { id: 'roller-chain', label: 'Articulated Roller Chain Loop', role: 'Inner/outer link plates, pins & bushings', material: 'Alloy Steel' },
      { id: 'hub-collars', label: 'Keyed Hub Bosses', role: 'Locks sprockets onto parallel shafts', material: 'Machined Steel' },
      { id: 'chain-guide', label: 'UHMWPE Wear Guide Rail', role: 'Controls slack-side chain whip', material: 'Low-Friction Polymer' },
    ],
    catalogMatchCategories: ['Belts & Pulleys', 'Couplings', 'Gearboxes'],
    catalogMatchKeywords: ['chain', 'sprocket', 'pulley', 'bush', 'belt'],
    fallbackImage: '/src/assets/images/part_industrial_gearbox_1797065646450.jpg',
  },

  // ────────────────────── MOTORS & PUMPS (7) ────────────────────────
  {
    id: 'three-phase-induction-motor',
    visualModelCode: 'VM-MTR-12',
    name: 'Three-Phase Induction Motor',
    shortName: 'Induction Motor',
    family: 'motors-pumps',
    familyLabel: 'Motors & Pumps',
    builderModule: 'motors-pumps',
    geometrySignature: 'Radially finned cast-iron TEFC barrel, B3 mounting feet, top terminal box, copper stator, squirrel-cage rotor & rear fan cowl',
    summary: 'TEFC 3-phase squirrel-cage induction motor with finned stator frame, keyed drive shaft, and rear cooling fan.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'finned-frame', label: 'Finned Cast-Iron Stator Frame', role: 'Heat-dissipating IP55 enclosure & B3 feet', material: 'Cast Iron' },
      { id: 'terminal-box', label: 'Top Terminal Junction Box', role: '3-phase U/V/W power wiring enclosure', material: 'Cast Iron / Aluminum' },
      { id: 'copper-stator', label: 'Copper Stator Winding Core', role: 'Rotating magnetic field laminated core', material: 'Enameled Copper' },
      { id: 'rotor-shaft', label: 'Squirrel-Cage Rotor & Keyed Shaft', role: 'Torque-producing rotor on output shaft', material: 'Silicon Steel + Chrome Shaft' },
      { id: 'drive-end-shield', label: 'Drive-End Bearing Shield', role: 'Centers front bearing and shaft seal', material: 'Cast Iron' },
      { id: 'cooling-fan', label: 'Rear Cooling Fan & Cowl', role: 'Forces airflow across radial stator fins', material: 'Aluminum / Sheet Steel' },
    ],
    catalogMatchCategories: ['Motors'],
    catalogMatchKeywords: ['induction motor', 'ie3', 'ie2', 'tefc', 'b3', 'b5', 'brake motor'],
    fallbackImage: '/src/assets/images/part_industrial_motor_1797065642969.jpg',
  },
  {
    id: 'servo-motor',
    visualModelCode: 'VM-MTR-13',
    name: 'Servo Motor',
    shortName: 'AC Servo Motor',
    family: 'motors-pumps',
    familyLabel: 'Motors & Pumps',
    builderModule: 'motors-pumps',
    geometrySignature: 'Square extruded anodized body, 4-bolt precision square front flange, low-inertia shaft, rear optical encoder cap, dual circular MIL connectors',
    summary: 'Compact brushless AC servo motor with square mounting flange, high-resolution rear encoder, and dual power/feedback plugs.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'servo-stator', label: 'Square Extruded Servo Housing', role: 'Compact low-inertia laminated stator shell', material: 'Black Anodized Aluminum' },
      { id: 'square-flange', label: 'Precision 4-Bolt Square Flange', role: 'Pilot spigot for planetary gearhead mounting', material: 'Machined Aluminum' },
      { id: 'pm-rotor', label: 'Permanent-Magnet Rotor & Shaft', role: 'High-torque NdFeB rotor with oil seal', material: 'Alloy Steel + Magnet Core' },
      { id: 'encoder-module', label: 'Rear 17-Bit Optical Encoder Cap', role: 'Closed-loop angular position feedback', material: 'Cast Aluminum Housing' },
      { id: 'mil-connectors', label: 'Power & Encoder Connectors', role: 'IP65 shielded cable glands', material: 'Nickel-Plated Brass' },
    ],
    catalogMatchCategories: ['Motors', 'Sensors'],
    catalogMatchKeywords: ['servo', 'encoder', 'ecma', '750w'],
    fallbackImage: '/src/assets/images/part_industrial_motor_1797065642969.jpg',
  },
  {
    id: 'stepper-motor',
    visualModelCode: 'VM-MTR-14',
    name: 'Stepper Motor',
    shortName: 'Stepper Motor',
    family: 'motors-pumps',
    familyLabel: 'Motors & Pumps',
    builderModule: 'motors-pumps',
    geometrySignature: 'NEMA square laminated steel stack clamped between chamfered aluminum end-bells, 4 through-bolts, D-flat output shaft, side wire pigtail plug',
    summary: 'Hybrid bipolar NEMA-style stepper motor with visible laminated stator stack, multi-tooth rotor, and D-cut shaft.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'laminated-stack', label: 'Laminated Steel Stator Stack', role: 'Multi-pole electromagnetic step core', material: 'Black-Oxide Silicon Steel' },
      { id: 'front-bell', label: 'Front NEMA Mounting End-Bell', role: '4-corner threaded face with pilot boss', material: 'Die-Cast Aluminum' },
      { id: 'rear-bell', label: 'Rear End-Bell & Through-Bolts', role: 'Clamps stator stack and rear bearing', material: 'Aluminum + Steel Bolts' },
      { id: 'toothed-rotor', label: 'Toothed Hybrid Rotor & D-Shaft', role: '1.8° step-angle precision magnetic rotor', material: 'Hardened Steel' },
      { id: 'phase-connector', label: '4-Pin Bipolar Phase Header', role: 'A+/A-/B+/B- coil winding termination', material: 'Industrial Polymer + Brass' },
    ],
    catalogMatchCategories: ['Motors', 'Machine Accessories'],
    catalogMatchKeywords: ['stepper', 'servo', 'ballscrew', 'linear', 'motor'],
    fallbackImage: '/src/assets/images/part_industrial_motor_1797065642969.jpg',
  },
  {
    id: 'hydraulic-gear-pump',
    visualModelCode: 'VM-PMP-15',
    name: 'Hydraulic Gear Pump',
    shortName: 'Hydraulic Gear Pump',
    family: 'motors-pumps',
    familyLabel: 'Motors & Pumps',
    builderModule: 'motors-pumps',
    geometrySignature: 'Figure-8 extruded aluminum center body, twin meshing spur gears, SAE-A 2-bolt front flange, high-pressure Viton lip seal, rear tie-bolted cover',
    summary: 'External positive-displacement hydraulic gear pump with twin precision meshing gears and SAE mounting flange.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'figure8-body', label: 'Figure-8 Aluminum Center Body', role: 'High-pressure gear cavity with BSP ports', material: 'Extruded Aluminum Alloy' },
      { id: 'drive-gear', label: 'Drive Gear & Input Shaft', role: 'Primary meshing external spur gear', material: 'Case-Hardened Steel' },
      { id: 'idler-gear', label: 'Driven Idler Gear', role: 'Counter-rotating fluid displacement gear', material: 'Phosphor Bronze / Steel' },
      { id: 'viton-seal', label: 'High-Pressure Shaft Lip Seal', role: 'Prevents case-pressure oil blowout', material: 'FKM Viton' },
      { id: 'sae-flange', label: 'SAE-A 2-Bolt Front Flange', role: 'Bell-housing mounting interface', material: 'Cast Iron' },
      { id: 'rear-cover', label: 'Rear End Cover & Tie Bolts', role: 'Clamps pressure-balanced wear plates', material: 'Cast Iron + Steel Bolts' },
    ],
    catalogMatchCategories: ['Pumps', 'Hydraulic Components'],
    catalogMatchKeywords: ['gear pump', '16 cc', 'azpf', 'gp2', 'hydraulic pump'],
    fallbackImage: '/src/assets/images/part_hydraulic_pump_1797065643516.jpg',
  },
  {
    id: 'hydraulic-vane-pump',
    visualModelCode: 'VM-PMP-16',
    name: 'Hydraulic Vane Pump',
    shortName: 'Hydraulic Vane Pump',
    family: 'motors-pumps',
    familyLabel: 'Motors & Pumps',
    builderModule: 'motors-pumps',
    geometrySignature: 'Cylindrical cast-iron pump cartridge body, eccentric elliptical cam ring, slotted rotor with sliding radial vanes, pressure port plates',
    summary: 'Low-noise fixed-displacement cartridge vane pump featuring an elliptical cam ring and radially sliding vane blades.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'vane-housing', label: 'Cast-Iron Pump Barrel & Foot', role: 'Foot-mounted pressure housing with ports', material: 'Ductile Cast Iron' },
      { id: 'cam-ring', label: 'Elliptical Hardened Cam Ring', role: 'Creates dual suction/discharge chambers', material: 'Hardened Tool Steel' },
      { id: 'slotted-rotor', label: 'Slotted Rotor & Sliding Vanes', role: '10 radially sliding steel displacement vanes', material: 'Alloy Steel' },
      { id: 'port-plates', label: 'Front & Rear Side Port Plates', role: 'Balances axial hydraulic forces on rotor', material: 'Bronze-Faced Steel' },
      { id: 'input-shaft-cover', label: 'Splined Input Shaft & Front Cover', role: 'Transmits drive torque into vane cartridge', material: 'Chrome Steel + Cast Iron' },
    ],
    catalogMatchCategories: ['Pumps'],
    catalogMatchKeywords: ['vane pump', 'pv2r1', 'vane', 'a10vso'],
    fallbackImage: '/src/assets/images/part_hydraulic_pump_1797065643516.jpg',
  },
  {
    id: 'centrifugal-pump',
    visualModelCode: 'VM-PMP-17',
    name: 'Centrifugal Pump',
    shortName: 'Centrifugal Pump',
    family: 'motors-pumps',
    familyLabel: 'Motors & Pumps',
    builderModule: 'motors-pumps',
    geometrySignature: 'Spiral snail-shell volute casing with axial suction & tangential top discharge flanges, curved-vane impeller, mechanical seal, bearing pedestal',
    summary: 'End-suction back-pull-out centrifugal process pump with spiral volute casing, radial impeller, and mechanical seal.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'volute-casing', label: 'Spiral Volute Casing & Flanges', role: 'Converts velocity head to discharge pressure', material: 'Cast Iron / SS304' },
      { id: 'radial-impeller', label: 'Curved-Vane Closed Impeller', role: 'Accelerates process fluid radially outward', material: 'SS304 / Bronze' },
      { id: 'mechanical-seal', label: 'SiC/Carbon Mechanical Seal', role: 'Dynamic shaft leak barrier behind impeller', material: 'SiC / Carbon / Viton' },
      { id: 'backplate-lantern', label: 'Backplate & Bearing Frame', role: 'Supports shaft bearings & mounting foot', material: 'Cast Iron' },
      { id: 'pump-shaft', label: 'Stainless Drive Shaft & Key', role: 'Couples to electric motor via flexible coupling', material: 'SS316 / EN8 Steel' },
    ],
    catalogMatchCategories: ['Pumps'],
    catalogMatchKeywords: ['centrifugal', 'kirloskar', 'multistage', 'mechanical pump seal', 'coolant pump'],
    fallbackImage: '/src/assets/images/part_hydraulic_pump_1797065643516.jpg',
  },
  {
    id: 'submersible-pump',
    visualModelCode: 'VM-PMP-18',
    name: 'Submersible Pump',
    shortName: 'Submersible Pump',
    family: 'motors-pumps',
    familyLabel: 'Motors & Pumps',
    builderModule: 'motors-pumps',
    geometrySignature: 'Tall slender vertical stainless multistage column, perforated intake strainer mesh, stacked diffuser stages, top threaded discharge head & cable guard',
    summary: 'Vertical hermetically sealed multistage submersible pump with perforated intake screen and stacked impeller bowls.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'sub-motor-shell', label: 'Hermetic Stainless Motor Shell', role: 'Submerged water-cooled lower motor unit', material: 'SS304 Stainless Steel' },
      { id: 'suction-strainer', label: 'Perforated Intake Strainer', role: 'Filters solids entering stage-1 suction', material: 'Perforated SS304' },
      { id: 'multistage-bowls', label: 'Stacked Impeller & Diffuser Bowls', role: '4-stage vertical head multiplication stack', material: 'SS304 / Noryl' },
      { id: 'discharge-head', label: 'Top Discharge Head & Check Valve', role: 'Threaded outlet preventing backflow spin', material: 'Cast SS304 / Brass' },
      { id: 'cable-guard', label: 'Flat Submersible Cable Guard', role: 'Protects waterproof power drop lead', material: 'SS304 Channel' },
    ],
    catalogMatchCategories: ['Pumps'],
    catalogMatchKeywords: ['submersible', 'multistage', 'cr 5', 'immersion', 'coolant'],
    fallbackImage: '/src/assets/images/part_hydraulic_pump_1797065643516.jpg',
  },

  // ────────────────────── OTHER EQUIPMENT (6) ───────────────────────
  {
    id: 'hydraulic-cylinder',
    visualModelCode: 'VM-EQP-19',
    name: 'Hydraulic Cylinder',
    shortName: 'Hydraulic Cylinder',
    family: 'other-equipment',
    familyLabel: 'Other Industrial Equipment',
    builderModule: 'other-equipment',
    geometrySignature: 'Honed tubular barrel with 4 external tie-rods, square front/rear clevis end caps, chrome piston rod with clevis eye, internal piston & PU seals',
    summary: 'Double-acting tie-rod hydraulic linear actuator with hard-chrome piston rod, piston seal pack, and clevis mounts.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'honed-barrel', label: 'Honed Seamless Cylinder Barrel', role: 'High-pressure fluid containment tube', material: 'ST52 Honed Steel' },
      { id: 'piston-rod', label: 'Hard-Chrome Piston Rod & Eye', role: 'Transfers linear thrust to machine load', material: 'Hard-Chrome Alloy Steel' },
      { id: 'piston-seals', label: 'Piston Head & Seal Cartridge', role: 'Separates extend/retract pressure chambers', material: 'Steel + PU/NBR Seals' },
      { id: 'rod-gland', label: 'Front Rod Gland & Wiper Cap', role: 'Guides rod and excludes contaminants', material: 'Cast Steel + Bronze Bush' },
      { id: 'rear-clevis', label: 'Rear Cap, Ports & Tie-Rods', role: 'Clamps barrel with 4 high-tensile tie-rods', material: 'Forged Steel' },
    ],
    catalogMatchCategories: ['Hydraulic Components', 'Pneumatic Components'],
    catalogMatchKeywords: ['cylinder', 'seal kit', '63 mm', 'iso 15552', 'pneumatic cylinder'],
    fallbackImage: '/src/assets/images/part_hydraulic_pump_1797065643516.jpg',
  },
  {
    id: 'pneumatic-directional-valve',
    visualModelCode: 'VM-EQP-20',
    name: 'Pneumatic Directional Valve',
    shortName: 'Pneumatic 5/2 Valve',
    family: 'other-equipment',
    familyLabel: 'Other Industrial Equipment',
    builderModule: 'other-equipment',
    geometrySignature: 'Machined anodized rectangular 5-port valve manifold block, stepped internal spool, dual pilot end caps, exhaust silencers, DIN coil block',
    summary: '5/2-way pilot-operated pneumatic spool valve with sintered bronze exhaust mufflers and manual override actuator.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'valve-body', label: 'Anodized 5-Port Valve Body', role: 'Routes P, A, B, R, S compressed air ports', material: 'Anodized Aluminum' },
      { id: 'sliding-spool', label: 'Precision Balanced Air Spool', role: 'Shifts air flow paths between actuator ports', material: 'Hard-Anodized Aluminum + NBR' },
      { id: 'pilot-solenoid', label: 'Pilot Solenoid Operator & DIN Plug', role: '24V DC pilot actuator with manual override', material: 'Encapsulated Coil + Polymer' },
      { id: 'return-spring', label: 'Spring Return End Cap', role: 'Resets spool to home position on de-energize', material: 'Anodized Aluminum + Spring' },
      { id: 'exhaust-silencers', label: 'Sintered Exhaust Silencers', role: 'Damps compressed air exhaust noise', material: 'Sintered Porous Bronze' },
    ],
    catalogMatchCategories: ['Pneumatic Components', 'Hydraulic Components'],
    catalogMatchKeywords: ['5/2', 'pneumatic solenoid', 'directional valve', '4we6', 'dsg-01', 'frl'],
    fallbackImage: '/src/assets/images/part_hydraulic_pump_1797065643516.jpg',
  },
  {
    id: 'solenoid-valve',
    visualModelCode: 'VM-EQP-21',
    name: 'Solenoid Valve',
    shortName: 'Process Solenoid Valve',
    family: 'other-equipment',
    familyLabel: 'Other Industrial Equipment',
    builderModule: 'other-equipment',
    geometrySignature: 'Forged brass 2-way inline hex-port valve body, bolted bonnet & diaphragm, vertical stainless armature tube, encapsulated square coil & DIN 43650 plug',
    summary: '2/2-way inline pilot-operated forged brass process solenoid valve with vertical plunger tube and DIN electrical connector.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'brass-body', label: 'Forged Brass Inline Body', role: 'Hex-threaded 2-way process flow passage', material: 'Forged CW617N Brass' },
      { id: 'diaphragm-seat', label: 'Elastomer Diaphragm & Bonnet', role: 'Seals main orifice against line pressure', material: 'NBR / EPDM + Brass' },
      { id: 'plunger-tube', label: 'Core Tube & Magnetic Plunger', role: 'Lifts pilot orifice when energized', material: 'SS304 + Ferritic Core' },
      { id: 'solenoid-coil', label: 'IP65 Encapsulated Coil Block', role: 'Generates electromagnetic actuation field', material: 'Copper Winding + Epoxy' },
      { id: 'din-connector', label: 'DIN 43650A Electrical Plug', role: 'Sealed field-wiring connector with gasket', material: 'Glass-Filled Nylon' },
    ],
    catalogMatchCategories: ['Industrial Valves', 'Hydraulic Components'],
    catalogMatchKeywords: ['solenoid valve', '2/2-way', 'asco', 'ball valve', 'globe valve', 'needle valve'],
    fallbackImage: '/src/assets/images/part_hydraulic_pump_1797065643516.jpg',
  },
  {
    id: 'air-compressor',
    visualModelCode: 'VM-EQP-22',
    name: 'Air Compressor',
    shortName: 'Air Compressor',
    family: 'other-equipment',
    familyLabel: 'Other Industrial Equipment',
    builderModule: 'other-equipment',
    geometrySignature: 'Horizontal cylindrical pressure receiver tank on saddle feet, V-twin finned compressor pump head, spoked flywheel, drive motor, manifold gauge',
    summary: 'Tank-mounted industrial air compressor assembly with V-twin finned compression cylinders, flywheel, and air receiver.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'receiver-tank', label: 'Horizontal Air Receiver Tank', role: 'Stores compressed air and damps pulsations', material: 'Welded Carbon Steel' },
      { id: 'vtwin-head', label: 'V-Twin Finned Compression Head', role: 'Two-stage air compression with cooling fins', material: 'Cast Iron + Aluminum' },
      { id: 'flywheel-drive', label: 'Spoked Cooling Flywheel & Belt', role: 'Transfers motor power and blows cooling air', material: 'Cast Iron' },
      { id: 'drive-motor', label: 'Electric Drive Motor', role: 'Powers compressor head via V-belt drive', material: 'Cast Graphite Frame' },
      { id: 'pressure-manifold', label: 'Pressure Switch, Gauge & Drain', role: 'Regulates cut-in/cut-out and safety relief', material: 'Brass + Steel' },
    ],
    catalogMatchCategories: ['Compressors', 'Filters'],
    catalogMatchKeywords: ['compressor', 'separator', 'unloader', 'mpv', 'condensate', 'coalescing'],
    fallbackImage: '/src/assets/images/part_industrial_motor_1797065642969.jpg',
  },
  {
    id: 'industrial-cooling-fan',
    visualModelCode: 'VM-EQP-23',
    name: 'Industrial Cooling Fan',
    shortName: 'Industrial Cooling Fan',
    family: 'other-equipment',
    familyLabel: 'Other Industrial Equipment',
    builderModule: 'other-equipment',
    geometrySignature: 'Deep cylindrical duct shroud with mounting flanges, 7 pitched airfoil blades on central hub, concentric wire safety grille, rear hub motor & struts',
    summary: 'High-airflow axial ducted cooling fan with pitched impeller blades, protective concentric wire guard, and flange ring.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'duct-shroud', label: 'Flanged Venturi Duct Shroud', role: 'Channels axial airflow with minimal tip loss', material: 'Powder-Coated Steel' },
      { id: 'pitched-impeller', label: '7-Blade Pitched Axial Impeller', role: 'Generates high-volume cooling airflow', material: 'Cast Aluminum / Glass-PA' },
      { id: 'hub-motor', label: 'External-Rotor Hub Motor', role: 'Direct-drive compact fan motor & struts', material: 'Die-Cast Aluminum' },
      { id: 'wire-grille', label: 'Concentric Safety Wire Guard', role: 'Protects operators from rotating blades', material: 'Chrome-Plated Steel Wire' },
      { id: 'junction-gland', label: 'Side Capacitor & Terminal Pod', role: 'Houses thermal protector and power leads', material: 'Industrial Graphite Polymer' },
    ],
    catalogMatchCategories: ['Filters', 'Motors', 'Electrical Components'],
    catalogMatchKeywords: ['fan', 'cooling', 'blower', 'panel', 'motor'],
    fallbackImage: '/src/assets/images/part_industrial_motor_1797065642969.jpg',
  },
  {
    id: 'screw-conveyor',
    visualModelCode: 'VM-EQP-24',
    name: 'Screw Conveyor',
    shortName: 'Screw Conveyor',
    family: 'other-equipment',
    familyLabel: 'Other Industrial Equipment',
    builderModule: 'other-equipment',
    geometrySignature: 'U-shaped open-top stainless trough with top flange lip, continuous helical auger flights around central pipe, feed hopper, discharge chute, geared end drive',
    summary: 'Helical auger bulk-material screw conveyor featuring U-trough casing, continuous spiral flighting, and end geared drive.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'u-trough', label: 'Flanged U-Trough Casing', role: 'Guides bulk solids along conveying axis', material: 'SS304 / Mild Steel' },
      { id: 'helical-auger', label: 'Continuous Helical Auger Screw', role: 'Advances granular/powder media axially', material: 'Hardened SS304 Flighting' },
      { id: 'feed-hopper', label: 'Inlet Feed Hopper & Chute', role: 'Receives metered bulk material into trough', material: 'Fabricated Sheet Steel' },
      { id: 'end-bearings', label: 'End Pedestal Bearings & Seals', role: 'Supports auger shaft with dust packing', material: 'Cast Iron + PTFE Packing' },
      { id: 'geared-drive', label: 'End Geared Motor Drive Unit', role: 'Provides low-speed high-torque rotation', material: 'Cast Graphite + Aluminum' },
    ],
    catalogMatchCategories: ['Gearboxes', 'Bearings', 'Machine Accessories'],
    catalogMatchKeywords: ['conveyor', 'screw', 'nmrv', 'pillow block', 'ballscrew', 'gearbox'],
    fallbackImage: '/src/assets/images/part_industrial_gearbox_1797065646450.jpg',
  },

  // ─────────────────── VALVE INTERNALS & GUIDES (5) ─────────────────
  {
    id: 'valve-operating-shaft',
    visualModelCode: 'VM-VLV-25',
    name: 'Valve Operating Shaft Assembly',
    shortName: 'Operating Shaft',
    family: 'valve-internals',
    familyLabel: 'Valve Internals & Guides',
    builderModule: 'valve-internals',
    geometrySignature: 'Stepped hard-chrome valve stem shaft, square actuator drive tang, DIN 6885 parallel keyway, bronze thrust collar & washers, gland seal journal sleeve, locknut & lever collar',
    summary: 'Hard-chrome stepped dome/isolation valve operating shaft with drive tang, parallel key, thrust collar, and gland seal journal sleeve.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'stepped-shaft-core', label: 'Hard-Chrome Stepped Shaft', role: 'Main torque-transmitting stem with chamfered shoulders', material: 'Hard-Chrome EN19 / SS410' },
      { id: 'actuator-drive-tang', label: 'Square Actuator Drive Tang', role: 'Positive-lock coupling interface for pneumatic actuator', material: 'Machined SS410 Steel' },
      { id: 'parallel-key-slot', label: 'DIN 6885 Parallel Key & Keyway', role: 'Transfers rotary torque into dome / gate arm hub', material: 'Hardened C45 / Bronze Key' },
      { id: 'thrust-collar-pack', label: 'Thrust Collar & Wear Washers', role: 'Absorbs axial pressure blowout and locates shaft axially', material: 'Phosphor Bronze PB1' },
      { id: 'gland-journal-sleeve', label: 'Gland Seal Journal Sleeve & O-Rings', role: 'Hard-surfaced replaceable wear sleeve for stuffing box', material: 'Hard-Chrome SS316 + FKM' },
      { id: 'retaining-hardware', label: 'Locknut, Circlip & Index Pin', role: 'Prevents axial drift inside bottom guide bearing', material: 'Black-Oxide Alloy Steel' },
      { id: 'crank-lever-hub', label: 'Drive Lever Collar & Pivot Pin', role: 'Connects keyed shaft to dome crank or linkage arm', material: 'SG Iron / Forged Steel' },
    ],
    catalogMatchCategories: ['Ash Handling Spares', 'Industrial Valves'],
    catalogMatchKeywords: ['operating shaft', 'valve shaft', 'drive shaft', 'stem', 'dome valve'],
    fallbackImage: '/src/assets/images/part_ash_dome_valve_1797164314027.jpg',
  },
  {
    id: 'valve-guide-2in',
    visualModelCode: 'VM-VLV-26',
    name: '2" Valve Guide Sleeve Assembly (DN50)',
    shortName: '2" Guide Sleeve',
    family: 'valve-internals',
    familyLabel: 'Valve Internals & Guides',
    builderModule: 'valve-internals',
    geometrySignature: 'Flanged EN8 steel 2-inch guide housing, pressed phosphor-bronze liner with twin oil grooves, 4×M12 bolt circle, top dust wiper seal, 1/8" BSP radial grease port, lower pilot collar',
    summary: 'Heavy-duty flanged 2" (DN50) valve shaft guide bush with pressed phosphor-bronze bore liner, lube grooves, and ash dust wiper.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'guide-outer-housing', label: '2" Flanged Steel Guide Housing', role: 'Rigid bolt-on guide body for 2" / DN50 valve shaft', material: 'Hardened Carbon Steel EN8' },
      { id: 'bronze-bushing-liner', label: 'Phosphor-Bronze Bore Liner', role: 'Low-friction replaceable 2" ID bearing sleeve with lube grooves', material: 'Phosphor Bronze PB2' },
      { id: 'top-wiper-seal', label: 'Ash Dust Wiper & Lip Seal', role: 'Blocks abrasive fly-ash ingress along operating shaft', material: 'Viton FKM / Polyurethane' },
      { id: 'flange-mounting-bolts', label: 'Flange Bolt Circle (4 × M12)', role: 'Locates guide housing concentrically on bonnet face', material: 'SS304 / B7 Alloy Steel' },
      { id: 'lubrication-port', label: 'Hydraulic Grease Port (1/8" BSP)', role: 'Feeds high-temp grease to internal bronze oil grooves', material: 'Nickel-Plated Brass' },
      { id: 'lower-seat-collar', label: 'Lower Pilot Collar & Static O-Ring', role: 'Pilots 2" guide sleeve flush inside valve neck', material: 'SS316 + High-Temp FKM' },
    ],
    catalogMatchCategories: ['Ash Handling Spares', 'Industrial Valves'],
    catalogMatchKeywords: ['2" guide', '2 inch guide', 'dn50 guide', 'guide bush', 'guide sleeve'],
    fallbackImage: '/src/assets/images/part_ash_dome_valve_1797164314027.jpg',
  },
  {
    id: 'valve-guide-1-5in',
    visualModelCode: 'VM-VLV-27',
    name: '1.5" Valve Guide Sleeve Assembly (DN40)',
    shortName: '1.5" Guide Sleeve',
    family: 'valve-internals',
    familyLabel: 'Valve Internals & Guides',
    builderModule: 'valve-internals',
    geometrySignature: 'Slender long-stroke SS316 cartridge guide body, sintered Oilite bronze inner bush, triple external FKM/NBR gland O-rings, hex wrench collar, top PTFE wiper & snap-ring',
    summary: 'Compact long-stroke 1.5" (DN40) cartridge valve guide sleeve with sintered bronze inner bush, triple O-ring seals, and retaining circlip.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'cartridge-guide-body', label: '1.5" Cartridge Guide Body', role: 'Compact long-stroke sleeve housing for 1.5" / DN40 stem', material: 'Hardened SS316 / Alloy Steel' },
      { id: 'sintered-bronze-bush', label: 'Sintered Bronze Inner Bush', role: 'Oil-impregnated 1.5" ID bearing track for low stem friction', material: 'Sintered Oilite Bronze' },
      { id: 'cartridge-orings', label: 'Triple Cartridge O-Ring Seals', role: 'Seals outer sleeve OD inside bonnet bore against leak bypass', material: 'FKM Viton + NBR Backup' },
      { id: 'wiper-snap-ring', label: 'Stem Wiper & Retaining Circlip', role: 'Locks 1.5" bush axially and scrapes scale off valve stem', material: 'Spring Steel + PTFE Wiper' },
      { id: 'hex-collar-oil-port', label: 'Hex Wrench Collar & Grease Port', role: 'Allows cartridge removal with standard spanner + lube feed', material: 'Hardened Steel + Brass' },
      { id: 'lower-pilot-nose', label: 'Chamfered Pilot Thrust Ring', role: 'Guides assembly alignment during rapid plant turnaround', material: 'Hardened Carbon Steel' },
    ],
    catalogMatchCategories: ['Ash Handling Spares', 'Industrial Valves'],
    catalogMatchKeywords: ['1.5" guide', '1.5 inch guide', 'dn40 guide', 'guide bush', 'guide sleeve'],
    fallbackImage: '/src/assets/images/part_ash_dome_valve_1797164314027.jpg',
  },
  {
    id: 'valve-body-internal',
    visualModelCode: 'VM-VLV-28',
    name: 'Internal Valve Body Casting (Cutaway)',
    shortName: 'Valve Body Spare',
    family: 'valve-internals',
    familyLabel: 'Valve Internals & Guides',
    builderModule: 'valve-internals',
    geometrySignature: 'Quarter-sectioned cast steel pressure shell, twin raised-face 8-bolt PN16 pipe flanges, internal replaceable SS316 seat ring pocket, top bonnet flange & spiral gasket, bottom drain plug',
    summary: 'Sectioned ASTM A216 WCB internal valve body casting showing seat ring pocket, raised-face flanges, lower shaft guide, and bonnet mating neck.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'valve-body-shell', label: 'Cast Steel Valve Body (Cutaway)', role: 'Pressure-retaining WCB shell sectioned to expose internal cavity', material: 'ASTM A216 WCB Cast Steel' },
      { id: 'inlet-outlet-flanges', label: 'PN16 Inlet & Outlet Flanges', role: 'Raised-face machined pipe ends with 8-bolt circles', material: 'WCB Steel + Machined RF' },
      { id: 'internal-seat-ring', label: 'Replaceable Internal Seat Ring', role: 'Hard-faced shutoff seat pocketed inside flow chamber', material: 'SS316 / Stellite 6 Trim' },
      { id: 'bonnet-mating-flange', label: 'Top Bonnet Flange & Gasket', role: 'Bolted body-to-bonnet sealing ring with spiral gasket', material: 'WCB Flange + SS316/Graphite' },
      { id: 'lower-body-guide', label: 'Internal Lower Shaft Guide Boss', role: 'Stabilizes shaft/plug tip inside high-velocity flow zone', material: 'Hardened Bronze / SS410' },
      { id: 'bottom-drain-plug', label: 'Bottom Purge / Drain Plug', role: 'Allows ash slurry flushing and hydro-test draining', material: 'Forged Steel / Brass NPT' },
    ],
    catalogMatchCategories: ['Industrial Valves', 'Ash Handling Spares'],
    catalogMatchKeywords: ['valve body', 'internal valve body', 'body casting', 'seat ring', 'gate valve', 'dome valve'],
    fallbackImage: '/src/assets/images/part_process_industrial_valve_1797164315708.jpg',
  },
  {
    id: 'valve-bonnet-internal',
    visualModelCode: 'VM-VLV-29',
    name: 'Internal Valve Bonnet & Stuffing Box',
    shortName: 'Valve Bonnet Spare',
    family: 'valve-internals',
    familyLabel: 'Valve Internals & Guides',
    builderModule: 'valve-internals',
    geometrySignature: 'Domed bolted pressure cover plate, 8×B7/2H stud bolts & nuts, spiral-wound bottom gasket, vertical stuffing box tower, braided graphite packing rings, lantern ring, twin-bolt gland follower',
    summary: 'Bolted WCB pressure-retaining valve bonnet spare with stuffing box, graphite packing stack, brass lantern ring, backseat guide bush, and gland follower.',
    proceduralDisclaimer: PROCEDURAL_MODEL_DISCLAIMER,
    parts: [
      { id: 'bonnet-pressure-cover', label: 'Bolted Bonnet Cover & Neck', role: 'Upper pressure boundary housing with vertical stuffing box', material: 'ASTM A216 WCB Cast Steel' },
      { id: 'bonnet-flange-gasket', label: 'Spiral-Wound Bonnet Gasket', role: 'Zero-leak pressure seal between valve body and bonnet flange', material: 'SS316 Winding + Graphite' },
      { id: 'bonnet-flange-studs', label: 'Bonnet Studs & Hex Nuts (8 × B7)', role: 'Clamps bonnet flange to valve body against line pressure', material: 'ASTM A193 B7 / A194 2H' },
      { id: 'stem-packing-stack', label: 'Graphite Packing & Lantern Ring', role: 'Stacked stem seals preventing fugitive leakage along shaft', material: 'Flexible Graphite + Brass' },
      { id: 'backseat-guide-bush', label: 'Internal Backseat & Guide Bush', role: 'Centers operating shaft and isolates packing at full-open stop', material: 'SS410 / Phosphor Bronze' },
      { id: 'gland-follower-flange', label: 'Packing Gland Follower & Bolts', role: 'Applies uniform axial preload to stem packing ring stack', material: 'SS304 / Forged Carbon Steel' },
    ],
    catalogMatchCategories: ['Industrial Valves', 'Ash Handling Spares'],
    catalogMatchKeywords: ['valve bonnet', 'bonnet assembly', 'stuffing box', 'gland follower', 'packing', 'gate valve'],
    fallbackImage: '/src/assets/images/part_process_industrial_valve_1797164315708.jpg',
  },
];

export const INDUSTRIAL_MODEL_MAP: Record<IndustrialModelId, IndustrialModelMeta> =
  INDUSTRIAL_MODEL_REGISTRY.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<IndustrialModelId, IndustrialModelMeta>);

export function resolveIndustrialModelId(idOrAlias: IndustrialModelKind): IndustrialModelId {
  if (idOrAlias in LEGACY_MODEL_ALIAS_MAP) {
    return LEGACY_MODEL_ALIAS_MAP[idOrAlias as LegacyIndustrialModelAlias];
  }
  return idOrAlias as IndustrialModelId;
}

export function getIndustrialModelMeta(idOrAlias: IndustrialModelKind): IndustrialModelMeta {
  return INDUSTRIAL_MODEL_MAP[resolveIndustrialModelId(idOrAlias)];
}

/**
 * Connect a visual 3D model to real catalog products without conflating
 * approximate procedural geometry with actual SKU/MPN specifications.
 */
export function matchCatalogPartsForModel(
  idOrAlias: IndustrialModelKind,
  allParts: CatalogPart[],
  limit = 6
): CatalogPart[] {
  const meta = getIndustrialModelMeta(idOrAlias);
  const scored = allParts
    .map((part) => {
      const hay = `${part.name} ${part.subType} ${part.category} ${part.mpn} ${part.description}`.toLowerCase();
      let score = 0;
      if (meta.catalogMatchCategories.includes(part.category)) score += 3;
      for (const kw of meta.catalogMatchKeywords) {
        if (hay.includes(kw.toLowerCase())) score += 5;
      }
      return { part, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((e) => e.part);
}

/**
 * Resolve the closest matching 3D visual model for any real CatalogPart.
 */
export function resolveVisualModelForPart(part: Pick<CatalogPart, 'name' | 'subType' | 'category' | 'imageKey'>): IndustrialModelId | null {
  const hay = `${part.name} ${part.subType} ${part.category}`.toLowerCase();

  if (part.category === 'Bearings') {
    if (hay.includes('tapered')) return 'tapered-roller-bearing';
    if (hay.includes('spherical')) return 'spherical-roller-bearing';
    if (hay.includes('angular')) return 'angular-contact-bearing';
    if (hay.includes('needle') || hay.includes('cylindrical roller')) return 'needle-roller-bearing';
    if (hay.includes('pillow') || hay.includes('ucp') || hay.includes('plummer')) return 'pillow-block-bearing';
    return 'deep-groove-ball-bearing';
  }
  if (part.category === 'Gearboxes') {
    if (hay.includes('helical') || hay.includes('planetary') || hay.includes('bevel')) return 'helical-gearbox';
    return 'worm-gearbox';
  }
  if (part.category === 'Couplings') return 'flexible-shaft-coupling';
  if (part.category === 'Belts & Pulleys') {
    if (hay.includes('chain') || hay.includes('sprocket')) return 'chain-sprocket-drive';
    return 'timing-belt-pulley';
  }
  if (part.category === 'Motors') {
    if (hay.includes('servo')) return 'servo-motor';
    if (hay.includes('stepper')) return 'stepper-motor';
    return 'three-phase-induction-motor';
  }
  if (part.category === 'Pumps') {
    if (hay.includes('vane')) return 'hydraulic-vane-pump';
    if (hay.includes('submersible') || hay.includes('immersion') || hay.includes('multistage')) return 'submersible-pump';
    if (hay.includes('centrifugal') || hay.includes('mechanical pump seal')) return 'centrifugal-pump';
    return 'hydraulic-gear-pump';
  }
  if (part.category === 'Pneumatic Components') {
    if (hay.includes('cylinder')) return 'hydraulic-cylinder';
    return 'pneumatic-directional-valve';
  }
  if (part.category === 'Hydraulic Components') {
    if (hay.includes('cylinder') || hay.includes('seal kit')) return 'hydraulic-cylinder';
    if (hay.includes('4we') || hay.includes('dsg') || hay.includes('directional')) return 'pneumatic-directional-valve';
    return 'hydraulic-gear-pump';
  }
  if (hay.includes('operating shaft') || (hay.includes('valve') && hay.includes('shaft'))) {
    return 'valve-operating-shaft';
  }
  if ((hay.includes('1.5"') || hay.includes('1.5 inch') || hay.includes('dn40')) && hay.includes('guide')) {
    return 'valve-guide-1-5in';
  }
  if ((hay.includes('2"') || hay.includes('2 inch') || hay.includes('dn50')) && hay.includes('guide')) {
    return 'valve-guide-2in';
  }
  if (hay.includes('valve bonnet') || hay.includes('stuffing box') || hay.includes('bonnet assembly')) {
    return 'valve-bonnet-internal';
  }
  if (hay.includes('valve body') || hay.includes('body casting')) {
    return 'valve-body-internal';
  }
  if (part.category === 'Industrial Valves') {
    return 'solenoid-valve';
  }
  if (part.category === 'Compressors') return 'air-compressor';
  if (hay.includes('fan') || hay.includes('cooling')) return 'industrial-cooling-fan';
  if (hay.includes('conveyor') || hay.includes('ballscrew')) return 'screw-conveyor';

  if (part.imageKey === 'bearing') return 'deep-groove-ball-bearing';
  if (part.imageKey === 'motor') return 'three-phase-induction-motor';
  if (part.imageKey === 'hydraulic') return 'hydraulic-gear-pump';
  if (part.imageKey === 'gearbox') return 'worm-gearbox';
  return null;
}
