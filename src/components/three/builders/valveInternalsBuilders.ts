import * as THREE from 'three';
import {
  createIndustrialMaterials,
  createLatheRingGeometry,
  tagAssemblyPart,
  type IndustrialMaterialPalette,
} from './sharedMaterials';

/**
 * Helper: builds a hex bolt head + stud along the Y axis.
 */
function createHexBolt(
  radius: number,
  shankLen: number,
  headMat: THREE.Material,
  shankMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const shank = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, shankLen, 12),
    shankMat
  );
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, radius * 0.9, 6),
    headMat
  );
  head.position.y = shankLen / 2 + radius * 0.4;
  const nut = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, radius * 0.78, 6),
    headMat
  );
  nut.position.y = -(shankLen / 2) + radius * 0.25;
  g.add(shank, head, nut);
  return g;
}

/**
 * 25. Valve Operating Shaft Assembly:
 * Stepped hard-chrome shaft (EN19/SS410), machined keyway & parallel key, drive tang/square,
 * bronze thrust collar & shoulder bush, gland seal journal sleeves, actuator crank coupling & circlip.
 */
function buildOperatingShaft(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // 1. Primary stepped hardened operating shaft core (LatheGeometry along X)
  const shaftPts = [
    new THREE.Vector2(0, -1.78),
    new THREE.Vector2(0.16, -1.78),
    new THREE.Vector2(0.2, -1.72),
    new THREE.Vector2(0.2, -1.18),
    new THREE.Vector2(0.27, -1.14),
    new THREE.Vector2(0.27, -0.35),
    new THREE.Vector2(0.34, -0.31),
    new THREE.Vector2(0.34, 0.24),
    new THREE.Vector2(0.27, 0.28),
    new THREE.Vector2(0.27, 1.05),
    new THREE.Vector2(0.22, 1.08),
    new THREE.Vector2(0.22, 1.56),
    new THREE.Vector2(0.18, 1.62),
    new THREE.Vector2(0, 1.62),
  ];
  const shaftGeo = new THREE.LatheGeometry(shaftPts, 36);
  shaftGeo.rotateZ(-Math.PI / 2);
  const shaftCore = new THREE.Mesh(shaftGeo, mats.chromeSteel);
  tagAssemblyPart(
    shaftCore,
    'stepped-shaft-core',
    'Hard-Chrome Stepped Shaft',
    'Main torque-transmitting stem with chamfered shoulders',
    'Hard-Chrome EN19 / SS410',
    [0, 0, 0]
  );
  root.add(shaftCore);

  // 2. Drive square / actuator coupling tang (left end)
  const driveTang = new THREE.Group();
  const tangBlock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.31, 0.31), mats.stainlessSteel);
  tangBlock.position.x = -1.52;
  const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 16), mats.signalAccent);
  endCap.rotation.z = Math.PI / 2;
  endCap.position.x = -1.77;
  const indexLine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.34), mats.anodizedDark);
  indexLine.position.x = -1.52;
  driveTang.add(tangBlock, endCap, indexLine);
  tagAssemblyPart(
    driveTang,
    'actuator-drive-tang',
    'Square Actuator Drive Tang',
    'Positive-lock coupling interface for pneumatic actuator',
    'Machined SS410 Steel',
    [-0.95, 0, 0]
  );
  root.add(driveTang);

  // 3. Machined DIN 6885 parallel key & keyway seat
  const keyAssembly = new THREE.Group();
  const keywayBed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.13), mats.anodizedDark);
  keywayBed.position.set(0.68, 0.25, 0);
  const parallelKey = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.11, 0.11), mats.brassBronze);
  parallelKey.position.set(0.68, 0.3, 0);
  keyAssembly.add(keywayBed, parallelKey);
  tagAssemblyPart(
    keyAssembly,
    'parallel-key-slot',
    'DIN 6885 Parallel Key & Keyway',
    'Transfers rotary torque into dome / gate arm hub',
    'Hardened C45 / Bronze Key',
    [0.25, 0.85, 0]
  );
  root.add(keyAssembly);

  // 4. Bronze thrust collar & shoulder bush (center)
  const thrustCollar = new THREE.Group();
  const collarRing = new THREE.Mesh(
    createLatheRingGeometry(0.34, 0.56, 0.22, 0.025, 40),
    mats.brassBronze
  );
  collarRing.rotation.y = Math.PI / 2;
  const thrustWasherL = new THREE.Mesh(
    createLatheRingGeometry(0.27, 0.44, 0.05, 0.008, 36),
    mats.copperWinding
  );
  thrustWasherL.rotation.y = Math.PI / 2;
  thrustWasherL.position.x = -0.34;
  const thrustWasherR = new THREE.Mesh(
    createLatheRingGeometry(0.27, 0.44, 0.05, 0.008, 36),
    mats.copperWinding
  );
  thrustWasherR.rotation.y = Math.PI / 2;
  thrustWasherR.position.x = 0.28;
  thrustCollar.add(collarRing, thrustWasherL, thrustWasherR);
  tagAssemblyPart(
    thrustCollar,
    'thrust-collar-pack',
    'Thrust Collar & Wear Washers',
    'Absorbs axial pressure blowout and locates shaft axially',
    'Phosphor Bronze PB1',
    [0, -0.78, 0]
  );
  root.add(thrustCollar);

  // 5. Gland packing journal sleeve & dual scraper O-rings
  const journalSleeve = new THREE.Group();
  const sleeve = new THREE.Mesh(
    createLatheRingGeometry(0.27, 0.33, 0.5, 0.015, 36),
    mats.stainlessSteel
  );
  sleeve.rotation.y = Math.PI / 2;
  sleeve.position.x = -0.76;
  const oRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.028, 12, 32), mats.nbrSeal);
  oRing1.rotation.y = Math.PI / 2;
  oRing1.position.x = -0.92;
  const oRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.028, 12, 32), mats.nbrSeal);
  oRing2.rotation.y = Math.PI / 2;
  oRing2.position.x = -0.6;
  journalSleeve.add(sleeve, oRing1, oRing2);
  tagAssemblyPart(
    journalSleeve,
    'gland-journal-sleeve',
    'Gland Seal Journal Sleeve & O-Rings',
    'Hard-surfaced replaceable wear sleeve for stuffing box',
    'Hard-Chrome SS316 + FKM',
    [-0.5, 0.72, 0]
  );
  root.add(journalSleeve);

  // 6. Retaining circlip, locknut & end pin (right end)
  const endRetainer = new THREE.Group();
  const lockNut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.16, 6),
    mats.castGraphite
  );
  lockNut.rotation.z = Math.PI / 2;
  lockNut.position.x = 1.24;
  const circlip = new THREE.Mesh(
    new THREE.TorusGeometry(0.225, 0.024, 10, 28, Math.PI * 1.8),
    mats.anodizedDark
  );
  circlip.rotation.y = Math.PI / 2;
  circlip.position.x = 1.44;
  const cotterPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.52, 10),
    mats.signalAccent
  );
  cotterPin.position.x = 1.54;
  endRetainer.add(lockNut, circlip, cotterPin);
  tagAssemblyPart(
    endRetainer,
    'retaining-hardware',
    'Locknut, Circlip & Index Pin',
    'Prevents axial drift inside bottom guide bearing',
    'Black-Oxide Alloy Steel',
    [1.05, 0, 0]
  );
  root.add(endRetainer);

  // 7. Actuator lever hub collar (optional slip-on mounting reference)
  const crankHub = new THREE.Group();
  const hubRing = new THREE.Mesh(
    createLatheRingGeometry(0.28, 0.44, 0.24, 0.02, 32),
    mats.castIronSlate
  );
  hubRing.rotation.y = Math.PI / 2;
  hubRing.position.x = 0.68;
  const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.22), mats.castIronSlate);
  armBar.position.set(0.68, -0.45, 0);
  const armPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.34, 16),
    mats.chromeSteel
  );
  armPin.rotation.x = Math.PI / 2;
  armPin.position.set(0.68, -0.68, 0);
  crankHub.add(hubRing, armBar, armPin);
  tagAssemblyPart(
    crankHub,
    'crank-lever-hub',
    'Drive Lever Collar & Pivot Pin',
    'Connects keyed shaft to dome crank or linkage arm',
    'SG Iron / Forged Steel',
    [0.65, -0.68, 0.55]
  );
  root.add(crankHub);

  root.rotation.set(0.22, -0.52, 0);
  return root;
}

/**
 * 26. 2" (DN50) Valve Guide Sleeve Assembly:
 * Flanged heavy-duty housing (2" bore class), pressed phosphor-bronze bushing liner with
 * recessed oil grooves, 4-bolt mounting flange, radial grease zerk port, top dust wiper seal,
 * and chamfered lower lead-in collar.
 */
function buildGuide2Inch(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // 1. Machined flanged outer guide housing (Lathe profile with stepped collar)
  const bodyPts = [
    new THREE.Vector2(0.56, -0.92),
    new THREE.Vector2(0.72, -0.84),
    new THREE.Vector2(0.78, -0.62),
    new THREE.Vector2(0.78, 0.38),
    new THREE.Vector2(1.18, 0.42),
    new THREE.Vector2(1.22, 0.48),
    new THREE.Vector2(1.22, 0.72),
    new THREE.Vector2(1.16, 0.78),
    new THREE.Vector2(0.74, 0.78),
    new THREE.Vector2(0.74, 0.96),
    new THREE.Vector2(0.56, 0.96),
    new THREE.Vector2(0.56, -0.92),
  ];
  const housing = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 48), mats.castIronSlate);
  tagAssemblyPart(
    housing,
    'guide-outer-housing',
    '2" Flanged Steel Guide Housing',
    'Rigid bolt-on guide body for 2" / DN50 valve shaft',
    'Hardened Carbon Steel EN8',
    [0, 0, 0]
  );
  root.add(housing);

  // 2. Internal phosphor-bronze bearing liner sleeve (pressed fit inside bore)
  const liner = new THREE.Group();
  const sleevePts = [
    new THREE.Vector2(0.42, -0.82),
    new THREE.Vector2(0.555, -0.82),
    new THREE.Vector2(0.555, 0.78),
    new THREE.Vector2(0.42, 0.78),
    new THREE.Vector2(0.42, -0.82),
  ];
  const sleeveMesh = new THREE.Mesh(new THREE.LatheGeometry(sleevePts, 44), mats.brassBronze);
  // 2 recessed circumferential lubrication groove bands inside bronze liner
  for (const gy of [-0.28, 0.24]) {
    const groove = new THREE.Mesh(
      new THREE.TorusGeometry(0.422, 0.025, 10, 36),
      mats.copperWinding
    );
    groove.rotation.x = Math.PI / 2;
    groove.position.y = gy;
    liner.add(groove);
  }
  liner.add(sleeveMesh);
  tagAssemblyPart(
    liner,
    'bronze-bushing-liner',
    'Phosphor-Bronze Bore Liner',
    'Low-friction replaceable 2" ID bearing sleeve with lube grooves',
    'Phosphor Bronze PB2',
    [0, 0.98, 0]
  );
  root.add(liner);

  // 3. Top elastomeric dust wiper & gland lip seal
  const wiperSeal = new THREE.Group();
  const mainLip = new THREE.Mesh(
    createLatheRingGeometry(0.4, 0.64, 0.14, 0.015, 40),
    mats.nbrSeal
  );
  mainLip.rotation.x = Math.PI / 2;
  mainLip.position.y = 0.98;
  const scraperRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.43, 0.032, 12, 36),
    mats.signalAccent
  );
  scraperRing.rotation.x = Math.PI / 2;
  scraperRing.position.y = 1.04;
  wiperSeal.add(mainLip, scraperRing);
  tagAssemblyPart(
    wiperSeal,
    'top-wiper-seal',
    'Ash Dust Wiper & Lip Seal',
    'Blocks abrasive fly-ash ingress along operating shaft',
    'Viton FKM / Polyurethane',
    [0, 1.48, 0]
  );
  root.add(wiperSeal);

  // 4. 4-Bolt mounting flange fastener set (M12 hex bolts)
  const bolts = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const b = createHexBolt(0.085, 0.44, mats.chromeSteel, mats.stainlessSteel);
    b.position.set(Math.cos(a) * 0.98, 0.62, Math.sin(a) * 0.98);
    bolts.add(b);
  }
  tagAssemblyPart(
    bolts,
    'flange-mounting-bolts',
    'Flange Bolt Circle (4 × M12)',
    'Locates guide housing concentrically on bonnet face',
    'SS304 / B7 Alloy Steel',
    [0, 0.72, 0.85]
  );
  root.add(bolts);

  // 5. Radial grease nipple & lubrication cross-feed port
  const greasePort = new THREE.Group();
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 6), mats.brassBronze);
  boss.rotation.z = Math.PI / 2;
  boss.position.set(0.86, 0.0, 0);
  const zerk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.24, 16), mats.chromeSteel);
  zerk.rotation.z = Math.PI / 2;
  zerk.position.set(1.06, 0.0, 0);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), mats.polyurethaneAmber);
  cap.position.set(1.18, 0.0, 0);
  greasePort.add(boss, zerk, cap);
  tagAssemblyPart(
    greasePort,
    'lubrication-port',
    'Hydraulic Grease Port (1/8" BSP)',
    'Feeds high-temp grease to internal bronze oil grooves',
    'Nickel-Plated Brass',
    [0.98, 0, 0]
  );
  root.add(greasePort);

  // 6. Lower chamfered seating collar & static O-ring
  const lowerSeat = new THREE.Group();
  const seatRing = new THREE.Mesh(
    createLatheRingGeometry(0.46, 0.72, 0.16, 0.02, 40),
    mats.stainlessSteel
  );
  seatRing.rotation.x = Math.PI / 2;
  seatRing.position.y = -0.96;
  const baseOring = new THREE.Mesh(
    new THREE.TorusGeometry(0.71, 0.036, 12, 40),
    mats.polyurethaneAmber
  );
  baseOring.rotation.x = Math.PI / 2;
  baseOring.position.y = -0.78;
  lowerSeat.add(seatRing, baseOring);
  tagAssemblyPart(
    lowerSeat,
    'lower-seat-collar',
    'Lower Pilot Collar & Static O-Ring',
    'Pilots 2" guide sleeve flush inside valve neck',
    'SS316 + High-Temp FKM',
    [0, -0.92, 0]
  );
  root.add(lowerSeat);

  root.rotation.set(0.28, -0.58, 0);
  return root;
}

/**
 * 27. 1.5" (DN40) Valve Guide Sleeve Assembly:
 * Distinct slimmer, longer cartridge profile relative to the 2" guide:
 * compact stainless body, twin external O-ring gland grooves, sintered bronze inner bush,
 * split retaining flange collar, radial oil port, and snap-ring lock.
 */
function buildGuide15Inch(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // 1. Slim cartridge stainless guide body (longer aspect ratio than 2" guide)
  const bodyPts = [
    new THREE.Vector2(0.4, -1.12),
    new THREE.Vector2(0.52, -1.04),
    new THREE.Vector2(0.54, -0.82),
    new THREE.Vector2(0.54, 0.56),
    new THREE.Vector2(0.82, 0.6),
    new THREE.Vector2(0.86, 0.66),
    new THREE.Vector2(0.86, 0.84),
    new THREE.Vector2(0.8, 0.88),
    new THREE.Vector2(0.52, 0.88),
    new THREE.Vector2(0.52, 1.06),
    new THREE.Vector2(0.4, 1.06),
    new THREE.Vector2(0.4, -1.12),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 48), mats.machinedAluminum);
  tagAssemblyPart(
    body,
    'cartridge-guide-body',
    '1.5" Cartridge Guide Body',
    'Compact long-stroke sleeve housing for 1.5" / DN40 stem',
    'Hardened SS316 / Alloy Steel',
    [0, 0, 0]
  );
  root.add(body);

  // 2. Sintered bronze self-lubricating inner bush
  const bushPts = [
    new THREE.Vector2(0.28, -0.96),
    new THREE.Vector2(0.395, -0.96),
    new THREE.Vector2(0.395, 0.92),
    new THREE.Vector2(0.28, 0.92),
    new THREE.Vector2(0.28, -0.96),
  ];
  const innerBush = new THREE.Mesh(new THREE.LatheGeometry(bushPts, 40), mats.copperWinding);
  tagAssemblyPart(
    innerBush,
    'sintered-bronze-bush',
    'Sintered Bronze Inner Bush',
    'Oil-impregnated 1.5" ID bearing track for low stem friction',
    'Sintered Oilite Bronze',
    [0, 1.05, 0]
  );
  root.add(innerBush);

  // 3. Twin external gland O-rings (amber FKM & black NBR for contrast)
  const oRingGroup = new THREE.Group();
  const topRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.545, 0.04, 14, 40),
    mats.polyurethaneAmber
  );
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 0.28;
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.04, 14, 40), mats.nbrSeal);
  midRing.rotation.x = Math.PI / 2;
  midRing.position.y = -0.34;
  const lowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.545, 0.04, 14, 40),
    mats.polyurethaneAmber
  );
  lowRing.rotation.x = Math.PI / 2;
  lowRing.position.y = -0.72;
  oRingGroup.add(topRing, midRing, lowRing);
  tagAssemblyPart(
    oRingGroup,
    'cartridge-orings',
    'Triple Cartridge O-Ring Seals',
    'Seals outer sleeve OD inside bonnet bore against leak bypass',
    'FKM Viton + NBR Backup',
    [-0.95, 0, 0]
  );
  root.add(oRingGroup);

  // 4. Upper scraper ring & flange retaining snap-ring
  const topCollar = new THREE.Group();
  const wiper = new THREE.Mesh(
    createLatheRingGeometry(0.28, 0.48, 0.14, 0.015, 36),
    mats.nbrSeal
  );
  wiper.rotation.x = Math.PI / 2;
  wiper.position.y = 1.08;
  const snapRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.032, 10, 32, Math.PI * 1.82),
    mats.signalAccent
  );
  snapRing.rotation.x = Math.PI / 2;
  snapRing.position.y = 1.18;
  topCollar.add(wiper, snapRing);
  tagAssemblyPart(
    topCollar,
    'wiper-snap-ring',
    'Stem Wiper & Retaining Circlip',
    'Locks 1.5" bush axially and scrapes scale off valve stem',
    'Spring Steel + PTFE Wiper',
    [0, 1.55, 0]
  );
  root.add(topCollar);

  // 5. Hex anti-rotation shoulder & compact radial grease port
  const hexPort = new THREE.Group();
  const hexFlange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.14, 6),
    mats.castGraphite
  );
  hexFlange.position.y = 0.74;
  const oilPlug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.24, 6),
    mats.brassBronze
  );
  oilPlug.rotation.z = Math.PI / 2;
  oilPlug.position.set(0.64, -0.05, 0);
  const oilCap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), mats.chromeSteel);
  oilCap.position.set(0.78, -0.05, 0);
  hexPort.add(hexFlange, oilPlug, oilCap);
  tagAssemblyPart(
    hexPort,
    'hex-collar-oil-port',
    'Hex Wrench Collar & Grease Port',
    'Allows cartridge removal with standard spanner + lube feed',
    'Hardened Steel + Brass',
    [0.95, 0.18, 0]
  );
  root.add(hexPort);

  // 6. Lower stepped pilot nose & thrust washer
  const pilotNose = new THREE.Group();
  const nose = new THREE.Mesh(
    createLatheRingGeometry(0.29, 0.48, 0.16, 0.02, 36),
    mats.castIronSlate
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.y = -1.12;
  pilotNose.add(nose);
  tagAssemblyPart(
    pilotNose,
    'lower-pilot-nose',
    'Chamfered Pilot Thrust Ring',
    'Guides assembly alignment during rapid plant turnaround',
    'Hardened Carbon Steel',
    [0, -0.95, 0]
  );
  root.add(pilotNose);

  root.rotation.set(0.26, -0.56, 0);
  return root;
}

/**
 * 28. Internal Valve Body Casting (Cutaway Pressure Shell):
 * Open front 90-degree cutaway revealing interior flow passage, replaceable SS316 seat ring,
 * raised-face inlet & outlet flanges with 8-bolt circles, top bonnet mating neck & spiral gasket,
 * and bottom drain plug boss.
 */
function buildValveBodyInternal(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // 1. Cutaway main cast-steel valve body shell (270° sphere shell so interior seat is visible)
  const bodyShell = new THREE.Group();
  const shellMat = mats.castIronSlate.clone();
  shellMat.side = THREE.DoubleSide;
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 36, 26, Math.PI * 0.48, Math.PI * 1.48),
    shellMat
  );
  // Thick inner liner band along cutaway edge for visual solidity
  const neckWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.68, 36, 1, true, Math.PI * 0.55, Math.PI * 1.4),
    shellMat
  );
  neckWall.position.y = 0.85;
  // Base cast foot lugs
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.92), mats.castGraphite);
  foot.position.y = -0.96;
  bodyShell.add(shell, neckWall, foot);
  tagAssemblyPart(
    bodyShell,
    'valve-body-shell',
    'Cast Steel Valve Body (Cutaway)',
    'Pressure-retaining WCB shell sectioned to expose internal cavity',
    'ASTM A216 WCB Cast Steel',
    [0, -0.25, -0.55]
  );
  root.add(bodyShell);

  // 2. Inlet & Outlet Raised-Face Pipe Flanges (with 8 bolt holes / studs each)
  const pipeFlanges = new THREE.Group();
  for (const side of [-1, 1]) {
    const barrel = new THREE.Mesh(
      createLatheRingGeometry(0.36, 0.5, 0.68, 0.02, 36),
      mats.castIronSlate
    );
    barrel.rotation.y = Math.PI / 2;
    barrel.position.set(side * 1.02, 0, 0);

    const flange = new THREE.Mesh(
      createLatheRingGeometry(0.36, 0.92, 0.18, 0.025, 44),
      mats.castGraphite
    );
    flange.rotation.y = Math.PI / 2;
    flange.position.set(side * 1.38, 0, 0);

    const raisedFace = new THREE.Mesh(
      createLatheRingGeometry(0.36, 0.66, 0.04, 0.008, 36),
      mats.stainlessSteel
    );
    raisedFace.rotation.y = Math.PI / 2;
    raisedFace.position.set(side * 1.48, 0, 0);

    pipeFlanges.add(barrel, flange, raisedFace);

    // 8 flange bolt studs
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stud = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.28, 6),
        mats.chromeSteel
      );
      stud.rotation.z = Math.PI / 2;
      stud.position.set(side * 1.38, Math.sin(a) * 0.78, Math.cos(a) * 0.78);
      pipeFlanges.add(stud);
    }
  }
  tagAssemblyPart(
    pipeFlanges,
    'inlet-outlet-flanges',
    'PN16 Inlet & Outlet Flanges',
    'Raised-face machined pipe ends with 8-bolt circles',
    'WCB Steel + Machined RF',
    [0, 0, 0]
  );
  root.add(pipeFlanges);

  // 3. Internal replaceable SS316 seat ring & wear bridge (clearly visible inside cutaway)
  const seatRing = new THREE.Group();
  const seatMain = new THREE.Mesh(
    createLatheRingGeometry(0.34, 0.56, 0.22, 0.02, 40),
    mats.brassBronze
  );
  seatMain.rotation.x = Math.PI / 2;
  seatMain.position.y = -0.04;
  const sealLip = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.04, 14, 40),
    mats.signalAccent
  );
  sealLip.rotation.x = Math.PI / 2;
  sealLip.position.y = 0.08;
  const flowBridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.14, 0.12),
    mats.stainlessSteel
  );
  flowBridge.position.set(0, -0.26, -0.18);
  seatRing.add(seatMain, sealLip, flowBridge);
  tagAssemblyPart(
    seatRing,
    'internal-seat-ring',
    'Replaceable Internal Seat Ring',
    'Hard-faced shutoff seat pocketed inside flow chamber',
    'SS316 / Stellite 6 Trim',
    [0, 0.35, 0.85]
  );
  root.add(seatRing);

  // 4. Top bonnet-mating flange neck & spiral-wound gasket groove
  const bonnetNeck = new THREE.Group();
  const neckFlange = new THREE.Mesh(
    createLatheRingGeometry(0.54, 0.96, 0.18, 0.025, 44),
    mats.castGraphite
  );
  neckFlange.rotation.x = Math.PI / 2;
  neckFlange.position.y = 1.15;
  const spiralGasket = new THREE.Mesh(
    createLatheRingGeometry(0.58, 0.72, 0.055, 0.008, 40),
    mats.polyurethaneAmber
  );
  spiralGasket.rotation.x = Math.PI / 2;
  spiralGasket.position.y = 1.26;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bossStud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.24, 6),
      mats.chromeSteel
    );
    bossStud.position.set(Math.cos(a) * 0.82, 1.22, Math.sin(a) * 0.82);
    bonnetNeck.add(bossStud);
  }
  bonnetNeck.add(neckFlange, spiralGasket);
  tagAssemblyPart(
    bonnetNeck,
    'bonnet-mating-flange',
    'Top Bonnet Flange & Gasket',
    'Bolted body-to-bonnet sealing ring with spiral gasket',
    'WCB Flange + SS316/Graphite',
    [0, 1.02, 0]
  );
  root.add(bonnetNeck);

  // 5. Internal lower guide spider boss
  const lowerGuide = new THREE.Group();
  const spiderHub = new THREE.Mesh(
    createLatheRingGeometry(0.16, 0.34, 0.28, 0.02, 32),
    mats.brassBronze
  );
  spiderHub.rotation.x = Math.PI / 2;
  spiderHub.position.y = -0.58;
  lowerGuide.add(spiderHub);
  tagAssemblyPart(
    lowerGuide,
    'lower-body-guide',
    'Internal Lower Shaft Guide Boss',
    'Stabilizes shaft/plug tip inside high-velocity flow zone',
    'Hardened Bronze / SS410',
    [0, -0.58, 0.72]
  );
  root.add(lowerGuide);

  // 6. Bottom drain / purge plug boss
  const drainBoss = new THREE.Group();
  const boss = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.19, 0.2, 20),
    mats.castGraphite
  );
  boss.position.y = -1.06;
  const hexPlug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.14, 6),
    mats.brassBronze
  );
  hexPlug.position.y = -1.2;
  drainBoss.add(boss, hexPlug);
  tagAssemblyPart(
    drainBoss,
    'bottom-drain-plug',
    'Bottom Purge / Drain Plug',
    'Allows ash slurry flushing and hydro-test draining',
    'Forged Steel / Brass NPT',
    [0, -1.05, 0]
  );
  root.add(drainBoss);

  root.rotation.set(0.24, -0.45, 0);
  return root;
}

/**
 * 29. Internal Valve Bonnet & Stuffing Box Assembly:
 * Bolted domed pressure-retaining bonnet cover, 8 B7/2H flange stud bolts & nuts,
 * spiral-wound body-bonnet gasket, vertical stuffing box tower, braided graphite/PTFE
 * packing rings, lantern ring spacer, twin-bolt packing gland follower, and stem backseat bush.
 */
function buildValveBonnetInternal(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // 1. Bolted bonnet pressure flange & domed cover shell (open front quarter to hint at bore)
  const bonnetShell = new THREE.Group();
  const flange = new THREE.Mesh(
    createLatheRingGeometry(0.42, 1.06, 0.2, 0.025, 48),
    mats.castIronSlate
  );
  flange.rotation.x = Math.PI / 2;
  flange.position.y = -0.78;
  const domePts = [
    new THREE.Vector2(0.42, -0.68),
    new THREE.Vector2(0.76, -0.68),
    new THREE.Vector2(0.72, -0.35),
    new THREE.Vector2(0.56, -0.08),
    new THREE.Vector2(0.46, 0.08),
    new THREE.Vector2(0.46, 0.72),
    new THREE.Vector2(0.62, 0.72),
    new THREE.Vector2(0.62, 0.88),
    new THREE.Vector2(0.32, 0.88),
    new THREE.Vector2(0.32, -0.68),
  ];
  const domeMat = mats.castIronSlate.clone();
  domeMat.side = THREE.DoubleSide;
  const domeMesh = new THREE.Mesh(
    new THREE.LatheGeometry(domePts, 44, Math.PI * 0.42, Math.PI * 1.55),
    domeMat
  );
  bonnetShell.add(flange, domeMesh);
  tagAssemblyPart(
    bonnetShell,
    'bonnet-pressure-cover',
    'Bolted Bonnet Cover & Neck',
    'Upper pressure boundary housing with vertical stuffing box',
    'ASTM A216 WCB Cast Steel',
    [0, -0.15, -0.45]
  );
  root.add(bonnetShell);

  // 2. Body-to-bonnet spiral-wound gasket ring (bottom face)
  const gasket = new THREE.Mesh(
    createLatheRingGeometry(0.54, 0.76, 0.06, 0.008, 44),
    mats.polyurethaneAmber
  );
  gasket.rotation.x = Math.PI / 2;
  gasket.position.y = -0.92;
  tagAssemblyPart(
    gasket,
    'bonnet-flange-gasket',
    'Spiral-Wound Bonnet Gasket',
    'Zero-leak pressure seal between valve body and bonnet flange',
    'SS316 Winding + Graphite',
    [0, -0.98, 0]
  );
  root.add(gasket);

  // 3. 8 × B7/2H body-bonnet stud bolts & hex nuts
  const flangeStuds = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const stud = createHexBolt(0.072, 0.42, mats.chromeSteel, mats.stainlessSteel);
    stud.position.set(Math.cos(a) * 0.89, -0.78, Math.sin(a) * 0.89);
    flangeStuds.add(stud);
  }
  tagAssemblyPart(
    flangeStuds,
    'bonnet-flange-studs',
    'Bonnet Studs & Hex Nuts (8 × B7)',
    'Clamps bonnet flange to valve body against line pressure',
    'ASTM A193 B7 / A194 2H',
    [0, -0.58, 0.85]
  );
  root.add(flangeStuds);

  // 4. Braided graphite/PTFE packing ring stack + brass lantern ring
  const packingStack = new THREE.Group();
  for (const py of [0.16, 0.28, 0.56, 0.68]) {
    const ring = new THREE.Mesh(
      createLatheRingGeometry(0.19, 0.315, 0.095, 0.01, 36),
      mats.nbrSeal
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = py;
    packingStack.add(ring);
  }
  const lantern = new THREE.Mesh(
    createLatheRingGeometry(0.19, 0.315, 0.13, 0.012, 36),
    mats.brassBronze
  );
  lantern.rotation.x = Math.PI / 2;
  lantern.position.y = 0.42;
  packingStack.add(lantern);
  tagAssemblyPart(
    packingStack,
    'stem-packing-stack',
    'Graphite Packing & Lantern Ring',
    'Stacked stem seals preventing fugitive leakage along shaft',
    'Flexible Graphite + Brass',
    [0, 0.65, 0.72]
  );
  root.add(packingStack);

  // 5. Internal stem backseat & bronze guide bushing
  const backseat = new THREE.Group();
  const seatBush = new THREE.Mesh(
    createLatheRingGeometry(0.19, 0.34, 0.46, 0.02, 36),
    mats.brassBronze
  );
  seatBush.rotation.x = Math.PI / 2;
  seatBush.position.y = -0.3;
  const sealLip = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.026, 10, 32),
    mats.signalAccent
  );
  sealLip.rotation.x = Math.PI / 2;
  sealLip.position.y = -0.54;
  backseat.add(seatBush, sealLip);
  tagAssemblyPart(
    backseat,
    'backseat-guide-bush',
    'Internal Backseat & Guide Bush',
    'Centers operating shaft and isolates packing at full-open stop',
    'SS410 / Phosphor Bronze',
    [0, -0.05, 0.9]
  );
  root.add(backseat);

  // 6. Twin-bolt gland follower flange (top compression ring)
  const glandFollower = new THREE.Group();
  const ovalPlate = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 0.56), mats.machinedAluminum);
  ovalPlate.position.y = 0.98;
  const sleeve = new THREE.Mesh(
    createLatheRingGeometry(0.19, 0.3, 0.36, 0.015, 32),
    mats.stainlessSteel
  );
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.y = 0.86;
  for (const gx of [-0.46, 0.46]) {
    const eyebolt = createHexBolt(0.068, 0.36, mats.chromeSteel, mats.stainlessSteel);
    eyebolt.position.set(gx, 0.92, 0);
    glandFollower.add(eyebolt);
  }
  glandFollower.add(ovalPlate, sleeve);
  tagAssemblyPart(
    glandFollower,
    'gland-follower-flange',
    'Packing Gland Follower & Bolts',
    'Applies uniform axial preload to stem packing ring stack',
    'SS304 / Forged Carbon Steel',
    [0, 1.38, 0]
  );
  root.add(glandFollower);

  root.rotation.set(0.24, -0.52, 0);
  return root;
}

export function buildValveInternalsModel(id: string): THREE.Group {
  const mats = createIndustrialMaterials();
  switch (id) {
    case 'valve-operating-shaft':
      return buildOperatingShaft(mats);
    case 'valve-guide-2in':
      return buildGuide2Inch(mats);
    case 'valve-guide-1-5in':
      return buildGuide15Inch(mats);
    case 'valve-body-internal':
      return buildValveBodyInternal(mats);
    case 'valve-bonnet-internal':
    default:
      return buildValveBonnetInternal(mats);
  }
}
