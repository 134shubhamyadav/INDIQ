import * as THREE from 'three';
import {
  createIndustrialMaterials,
  createLatheRingGeometry,
  tagAssemblyPart,
  type IndustrialMaterialPalette,
} from './sharedMaterials';

/**
 * 19. Hydraulic Cylinder: Honed barrel, 4 external tie-rods, chrome piston rod & clevis eye, internal piston/PU seals, front gland, rear clevis cap.
 */
function buildHydraulicCylinder(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Honed cylinder barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 1.85, 32), mats.castIronSlate);
  barrel.rotation.z = Math.PI / 2;
  tagAssemblyPart(barrel, 'honed-barrel', 'Honed Seamless Cylinder Barrel', 'High-pressure fluid containment tube', 'ST52 Honed Steel', [0, 0, 0]);
  root.add(barrel);

  // Hard-chrome piston rod & front clevis eye
  const rodGrp = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.3, 24), mats.chromeSteel);
  rod.rotation.z = Math.PI / 2;
  rod.position.x = 0.85;
  const eyeRing = new THREE.Mesh(createLatheRingGeometry(0.16, 0.34, 0.28, 0.025), mats.castGraphite);
  eyeRing.position.x = 2.08;
  rodGrp.add(rod, eyeRing);
  tagAssemblyPart(rodGrp, 'piston-rod', 'Hard-Chrome Piston Rod & Eye', 'Transfers linear thrust to machine load', 'Hard-Chrome Alloy Steel', [1.15, 0, 0]);
  root.add(rodGrp);

  // Internal piston head & polyurethane seal rings
  const piston = new THREE.Group();
  const pHead = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.38, 28), mats.machinedAluminum);
  pHead.rotation.z = Math.PI / 2;
  const sealA = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 12, 32), mats.polyurethaneAmber);
  sealA.rotation.y = Math.PI / 2;
  sealA.position.x = 0.11;
  const sealB = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 12, 32), mats.signalAccent);
  sealB.rotation.y = Math.PI / 2;
  sealB.position.x = -0.11;
  piston.add(pHead, sealA, sealB);
  piston.position.x = -0.15;
  tagAssemblyPart(piston, 'piston-seals', 'Piston Head & Seal Cartridge', 'Separates extend/retract pressure chambers', 'Steel + PU/NBR Seals', [0.25, 0.85, 0]);
  root.add(piston);

  // Front square rod gland & wiper cap
  const gland = new THREE.Group();
  gland.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.24, 1.24), mats.castGraphite));
  const bronzeBush = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 24), mats.brassBronze);
  bronzeBush.rotation.z = Math.PI / 2;
  bronzeBush.position.x = 0.22;
  const portF = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 14), mats.brassBronze);
  portF.position.set(0, 0.72, 0);
  gland.add(bronzeBush, portF);
  gland.position.x = 1.02;
  tagAssemblyPart(gland, 'rod-gland', 'Front Rod Gland & Wiper Cap', 'Guides rod and excludes contaminants', 'Cast Steel + Bronze Bush', [1.55, 0, 0]);
  root.add(gland);

  // Rear square clevis cap & 4 external tie rods
  const rearCap = new THREE.Group();
  rearCap.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.24, 1.24), mats.castGraphite));
  const rearClevis = new THREE.Mesh(createLatheRingGeometry(0.16, 0.34, 0.34, 0.025), mats.castGraphite);
  rearClevis.position.x = -0.34;
  const portR = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 14), mats.brassBronze);
  portR.position.set(0, 0.72, 0);
  rearCap.add(rearClevis, portR);
  const tieGeo = new THREE.CylinderGeometry(0.052, 0.052, 2.38, 12);
  tieGeo.rotateZ(Math.PI / 2);
  for (const [ty, tz] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]]) {
    const tie = new THREE.Mesh(tieGeo, mats.chromeSteel);
    tie.position.set(1.02, ty, tz);
    rearCap.add(tie);
  }
  rearCap.position.x = -1.02;
  tagAssemblyPart(rearCap, 'rear-clevis', 'Rear Cap, Ports & Tie-Rods', 'Clamps barrel with 4 high-tensile tie-rods', 'Forged Steel', [-1.25, 0, 0]);
  root.add(rearCap);

  root.rotation.set(0.18, -0.52, 0);
  return root;
}

/**
 * 20. Pneumatic Directional Valve (5/2-Way Spool Valve): Anodized 5-port body, internal stepped spool, pilot solenoid + DIN plug, spring cap, bronze silencers.
 */
function buildPneumaticDirectionalValve(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Anodized 5-port rectangular manifold valve body
  const body = new THREE.Group();
  body.add(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 0.56), mats.machinedAluminum));
  // 2 top actuator ports (A, B)
  for (const px of [-0.36, 0.36]) {
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 16), mats.brassBronze);
    boss.position.set(px, 0.42, 0);
    body.add(boss);
  }
  tagAssemblyPart(body, 'valve-body', 'Anodized 5-Port Valve Body', 'Routes P, A, B, R, S compressed air ports', 'Anodized Aluminum', [0, 0, 0]);
  root.add(body);

  // Precision stepped sliding air spool with NBR O-rings
  const spool = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.48, 20), mats.chromeSteel);
  stem.rotation.z = Math.PI / 2;
  spool.add(stem);
  for (const sx of [-0.52, -0.18, 0.18, 0.52]) {
    const land = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 20), mats.stainlessSteel);
    land.rotation.z = Math.PI / 2;
    land.position.x = sx;
    const oRing = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.025, 10, 24), mats.nbrSeal);
    oRing.rotation.y = Math.PI / 2;
    oRing.position.x = sx;
    spool.add(land, oRing);
  }
  tagAssemblyPart(spool, 'sliding-spool', 'Precision Balanced Air Spool', 'Shifts air flow paths between actuator ports', 'Hard-Anodized Aluminum + NBR', [0, 0.88, 0]);
  root.add(spool);

  // Pilot solenoid operator block + DIN connector + lime manual override button
  const pilot = new THREE.Group();
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.54), mats.anodizedDark);
  const dinPlug = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.44), mats.castGraphite);
  dinPlug.position.set(-0.12, 0.5, 0);
  const overrideBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 14), mats.signalAccent);
  overrideBtn.position.set(0.24, 0.36, 0);
  pilot.add(block, dinPlug, overrideBtn);
  pilot.position.set(-1.12, 0.06, 0);
  tagAssemblyPart(pilot, 'pilot-solenoid', 'Pilot Solenoid Operator & DIN Plug', '24V DC pilot actuator with manual override', 'Encapsulated Coil + Polymer', [-1.2, 0.15, 0]);
  root.add(pilot);

  // Spring return end cap
  const springCap = new THREE.Group();
  springCap.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.56), mats.castGraphite));
  for (let i = 0; i < 4; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 22), mats.chromeSteel);
    coil.rotation.y = Math.PI / 2;
    coil.position.x = -0.22 - i * 0.06;
    springCap.add(coil);
  }
  springCap.position.x = 0.94;
  tagAssemblyPart(springCap, 'return-spring', 'Spring Return End Cap', 'Resets spool to home position on de-energize', 'Anodized Aluminum + Spring', [1.15, 0, 0]);
  root.add(springCap);

  // Sintered porous bronze exhaust silencers & center supply port
  const silencers = new THREE.Group();
  for (const ex of [-0.46, 0.46]) {
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 6), mats.brassBronze);
    hex.position.set(ex, -0.42, 0);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.3, 18), mats.copperWinding);
    cone.position.set(ex, -0.62, 0);
    silencers.add(hex, cone);
  }
  const supplyPort = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 16), mats.stainlessSteel);
  supplyPort.position.set(0, -0.45, 0);
  silencers.add(supplyPort);
  tagAssemblyPart(silencers, 'exhaust-silencers', 'Sintered Exhaust Silencers', 'Damps compressed air exhaust noise', 'Sintered Porous Bronze', [0, -0.78, 0]);
  root.add(silencers);

  root.rotation.set(0.22, -0.52, 0);
  return root;
}

/**
 * 21. Solenoid Valve (2/2-Way Process Brass Valve): Hex-port brass body, bolted diaphragm bonnet, vertical core tube, square epoxy coil, DIN 43650 plug.
 */
function buildSolenoidValve(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Forged brass 2-way inline hex-port valve body
  const brassBody = new THREE.Group();
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.56, 26, 22), mats.brassBronze);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.65, 24), mats.brassBronze);
  pipe.rotation.z = Math.PI / 2;
  const hexL = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 6), mats.brassBronze);
  hexL.rotation.z = Math.PI / 2;
  hexL.position.x = -0.78;
  const hexR = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 6), mats.brassBronze);
  hexR.rotation.z = Math.PI / 2;
  hexR.position.x = 0.78;
  brassBody.add(globe, pipe, hexL, hexR);
  brassBody.position.y = -0.68;
  tagAssemblyPart(brassBody, 'brass-body', 'Forged Brass Inline Body', 'Hex-threaded 2-way process flow passage', 'Forged CW617N Brass', [0, -0.72, 0]);
  root.add(brassBody);

  // Elastomer diaphragm & bolted bonnet plate
  const bonnet = new THREE.Group();
  const diaph = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 28), mats.nbrSeal);
  diaph.position.y = -0.18;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 1.06), mats.brassBronze);
  const boltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.24, 6);
  for (const [bx, bz] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
    const b = new THREE.Mesh(boltGeo, mats.chromeSteel);
    b.position.set(bx, 0.05, bz);
    bonnet.add(b);
  }
  bonnet.add(diaph, plate);
  bonnet.position.y = -0.14;
  tagAssemblyPart(bonnet, 'diaphragm-seat', 'Elastomer Diaphragm & Bonnet', 'Seals main orifice against line pressure', 'NBR / EPDM + Brass', [0, -0.15, 0]);
  root.add(bonnet);

  // Stainless armature core tube & magnetic plunger
  const plunger = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.96, 22), mats.stainlessSteel);
  const lockNut = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 6), mats.chromeSteel);
  lockNut.position.y = 0.54;
  plunger.add(tube, lockNut);
  plunger.position.y = 0.45;
  tagAssemblyPart(plunger, 'plunger-tube', 'Core Tube & Magnetic Plunger', 'Lifts pilot orifice when energized', 'SS304 + Ferritic Core', [0, 0.35, 0]);
  root.add(plunger);

  // IP65 Encapsulated square solenoid coil block
  const coil = new THREE.Group();
  coil.add(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.78, 0.84), mats.anodizedDark));
  const ratingBand = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.86), mats.signalAccent);
  ratingBand.position.y = 0.16;
  coil.add(ratingBand);
  coil.position.y = 0.48;
  tagAssemblyPart(coil, 'solenoid-coil', 'IP65 Encapsulated Coil Block', 'Generates electromagnetic actuation field', 'Copper Winding + Epoxy', [0, 0.98, 0]);
  root.add(coil);

  // DIN 43650A electrical connector plug on side of coil
  const din = new THREE.Group();
  const plugBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.46), mats.industrialPolymer);
  const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.28, 14), mats.castGraphite);
  gland.position.set(0.08, -0.34, 0);
  din.add(plugBody, gland);
  din.position.set(0.62, 0.48, 0);
  tagAssemblyPart(din, 'din-connector', 'DIN 43650A Electrical Plug', 'Sealed field-wiring connector with gasket', 'Glass-Filled Nylon', [1.05, 0.98, 0]);
  root.add(din);

  root.rotation.set(0.18, -0.5, 0);
  return root;
}

/**
 * 22. Air Compressor: Horizontal receiver tank, V-twin finned pump head, spoked cooling flywheel, drive motor, pressure manifold & gauge.
 */
function buildAirCompressor(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Horizontal air receiver tank with hemispherical end domes & saddle legs
  const tank = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 2.05, 32), mats.castIronSlate);
  cyl.rotation.z = Math.PI / 2;
  const domeL = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 20), mats.castIronSlate);
  domeL.position.x = -1.02;
  const domeR = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 20), mats.castIronSlate);
  domeR.position.x = 1.02;
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.1, 0.68), mats.castGraphite);
  saddle.position.y = 0.58;
  const footGeo = new THREE.BoxGeometry(0.22, 0.34, 0.72);
  const legL = new THREE.Mesh(footGeo, mats.castGraphite);
  legL.position.set(-0.76, -0.58, 0);
  const legR = new THREE.Mesh(footGeo, mats.castGraphite);
  legR.position.set(0.76, -0.58, 0);
  tank.add(cyl, domeL, domeR, saddle, legL, legR);
  tank.position.y = -0.58;
  tagAssemblyPart(tank, 'receiver-tank', 'Horizontal Air Receiver Tank', 'Stores compressed air and damps pulsations', 'Welded Carbon Steel', [0, -0.68, 0]);
  root.add(tank);

  // V-Twin finned compression pump head
  const vtwin = new THREE.Group();
  const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.52), mats.castGraphite);
  vtwin.add(crankcase);
  for (const tilt of [-0.46, 0.46]) {
    const cylBank = new THREE.Group();
    cylBank.rotation.z = tilt;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.62, 20), mats.anodizedDark);
    barrel.position.y = 0.36;
    cylBank.add(barrel);
    for (let f = 0; f < 5; f++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.028, 20), mats.machinedAluminum);
      fin.position.y = 0.16 + f * 0.1;
      cylBank.add(fin);
    }
    const headCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), mats.machinedAluminum);
    headCap.position.y = 0.72;
    cylBank.add(headCap);
    vtwin.add(cylBank);
  }
  vtwin.position.set(-0.42, 0.25, 0);
  tagAssemblyPart(vtwin, 'vtwin-head', 'V-Twin Finned Compression Head', 'Two-stage air compression with cooling fins', 'Cast Iron + Aluminum', [-0.45, 0.85, 0]);
  root.add(vtwin);

  // Spoked cooling flywheel & V-belt
  const flywheel = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 12, 36), mats.castGraphite);
  flywheel.add(rim);
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.04), mats.machinedAluminum);
    spoke.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
    spoke.rotation.z = a;
    flywheel.add(spoke);
  }
  flywheel.position.set(-0.42, 0.28, 0.38);
  tagAssemblyPart(flywheel, 'flywheel-drive', 'Spoked Cooling Flywheel & Belt', 'Transfers motor power and blows cooling air', 'Cast Iron', [-0.45, 0.32, 0.98]);
  root.add(flywheel);

  // Electric drive motor on right side of tank saddle
  const driveMotor = new THREE.Group();
  const mBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.68, 24), mats.anodizedDark);
  mBody.rotation.x = Math.PI / 2;
  const mBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.26), mats.castGraphite);
  mBox.position.y = 0.36;
  const mPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 20), mats.chromeSteel);
  mPulley.rotation.x = Math.PI / 2;
  mPulley.position.z = 0.38;
  driveMotor.add(mBody, mBox, mPulley);
  driveMotor.position.set(0.48, 0.35, 0);
  tagAssemblyPart(driveMotor, 'drive-motor', 'Electric Drive Motor', 'Powers compressor head via V-belt drive', 'Cast Graphite Frame', [0.85, 0.55, 0]);
  root.add(driveMotor);

  // Pressure switch box, dial gauge & brass discharge line
  const manifold = new THREE.Group();
  const swBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.26), mats.castGraphite);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 22), mats.chromeSteel);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, 0.02, 0.18);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 10, 24), mats.signalAccent);
  bezel.position.set(0, 0.02, 0.22);
  const drainValve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 10), mats.brassBronze);
  drainValve.position.set(-0.98, -1.16, 0);
  manifold.add(swBox, dial, bezel, drainValve);
  manifold.position.set(0.98, 0.05, 0.22);
  tagAssemblyPart(manifold, 'pressure-manifold', 'Pressure Switch, Gauge & Drain', 'Regulates cut-in/cut-out and safety relief', 'Brass + Steel', [0.95, 0.22, 0.72]);
  root.add(manifold);

  root.rotation.set(0.18, -0.5, 0);
  return root;
}

/**
 * 23. Industrial Cooling Fan: Flanged venturi duct shroud, 7 pitched airfoil blades, hub motor & struts, concentric wire safety grille.
 */
function buildIndustrialCoolingFan(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Deep cylindrical duct shroud with front/rear mounting flanges
  const shroud = new THREE.Group();
  const duct = new THREE.Mesh(createLatheRingGeometry(1.16, 1.24, 0.96, 0.02), mats.castGraphite);
  const flF = new THREE.Mesh(createLatheRingGeometry(1.18, 1.44, 0.09, 0.015), mats.castIronSlate);
  flF.position.z = 0.44;
  const flR = new THREE.Mesh(createLatheRingGeometry(1.18, 1.44, 0.09, 0.015), mats.castIronSlate);
  flR.position.z = -0.44;
  const accentRing = new THREE.Mesh(new THREE.TorusGeometry(1.44, 0.018, 10, 48), mats.signalAccent);
  accentRing.position.z = 0.48;
  shroud.add(duct, flF, flR, accentRing);
  tagAssemblyPart(shroud, 'duct-shroud', 'Flanged Venturi Duct Shroud', 'Channels axial airflow with minimal tip loss', 'Powder-Coated Steel', [0, 0, -0.45]);
  root.add(shroud);

  // 7-blade pitched axial impeller
  const impeller = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.34, 28), mats.machinedAluminum);
  hub.rotation.x = Math.PI / 2;
  impeller.add(hub);
  const bladeGeo = new THREE.BoxGeometry(0.74, 0.28, 0.036);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.z = a;
    const blade = new THREE.Mesh(bladeGeo, mats.stainlessSteel);
    blade.position.set(0.72, 0, 0);
    blade.rotation.x = 0.56; // airfoil pitch angle
    holder.add(blade);
    impeller.add(holder);
  }
  tagAssemblyPart(impeller, 'pitched-impeller', '7-Blade Pitched Axial Impeller', 'Generates high-volume cooling airflow', 'Cast Aluminum / Glass-PA', [0, 0, 0.65]);
  root.add(impeller);

  // Rear external-rotor hub motor & 4 stator support struts
  const hubMotor = new THREE.Group();
  const motorCan = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.52, 26), mats.anodizedDark);
  motorCan.rotation.x = Math.PI / 2;
  motorCan.position.z = -0.22;
  hubMotor.add(motorCan);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.14), mats.castIronSlate);
    strut.position.set(Math.cos(a) * 0.74, Math.sin(a) * 0.74, -0.34);
    strut.rotation.z = a;
    hubMotor.add(strut);
  }
  tagAssemblyPart(hubMotor, 'hub-motor', 'External-Rotor Hub Motor', 'Direct-drive compact fan motor & struts', 'Die-Cast Aluminum', [0, 0, -1.18]);
  root.add(hubMotor);

  // Concentric wire safety grille
  const grille = new THREE.Group();
  for (const r of [0.32, 0.56, 0.8, 1.04]) {
    grille.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 40), mats.chromeSteel));
  }
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.28, 8), mats.chromeSteel);
    bar.rotation.z = (i / 4) * Math.PI;
    grille.add(bar);
  }
  grille.position.z = 0.5;
  tagAssemblyPart(grille, 'wire-grille', 'Concentric Safety Wire Guard', 'Protects operators from rotating blades', 'Chrome-Plated Steel Wire', [0, 0, 1.48]);
  root.add(grille);

  // Side capacitor & terminal pod
  const pod = new THREE.Group();
  pod.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.46), mats.castGraphite));
  const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 12), mats.brassBronze);
  gland.position.y = -0.28;
  pod.add(gland);
  pod.position.set(1.38, 0.15, 0);
  tagAssemblyPart(pod, 'junction-gland', 'Side Capacitor & Terminal Pod', 'Houses thermal protector and power leads', 'Industrial Graphite Polymer', [0.85, 0.25, 0]);
  root.add(pod);

  root.rotation.set(0.18, -0.55, 0);
  return root;
}

/**
 * 24. Screw Conveyor: U-shaped flanged trough, continuous helical auger flighting around center tube, feed hopper, end pedestal bearings, geared drive.
 */
function buildScrewConveyor(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // U-shaped open-top stainless trough with top flange lips & discharge chute
  const trough = new THREE.Group();
  const troughMat = mats.stainlessSteel.clone();
  troughMat.side = THREE.DoubleSide;
  const halfCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 2.7, 28, 1, true, Math.PI, Math.PI),
    troughMat
  );
  halfCyl.rotation.z = Math.PI / 2;
  const sideWallF = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.32, 0.05), mats.stainlessSteel);
  sideWallF.position.set(0, 0.16, 0.56);
  const sideWallR = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.32, 0.05), mats.stainlessSteel);
  sideWallR.position.set(0, 0.16, -0.56);
  const lipF = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.05, 0.14), mats.machinedAluminum);
  lipF.position.set(0, 0.33, 0.62);
  const lipR = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.05, 0.14), mats.machinedAluminum);
  lipR.position.set(0, 0.33, -0.62);
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.45, 0.54), mats.castIronSlate);
  chute.position.set(1.02, -0.68, 0);
  trough.add(halfCyl, sideWallF, sideWallR, lipF, lipR, chute);
  tagAssemblyPart(trough, 'u-trough', 'Flanged U-Trough Casing', 'Guides bulk solids along conveying axis', 'SS304 / Mild Steel', [0, -0.65, 0]);
  root.add(trough);

  // Continuous helical auger screw (center pipe + ribbon helix built with TubeGeometry + radial pitched discs)
  const auger = new THREE.Group();
  const centerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.85, 22), mats.chromeSteel);
  centerPipe.rotation.z = Math.PI / 2;
  auger.add(centerPipe);

  // Helical spiral flights along X (-1.22 to +1.22, 5.5 turns)
  const turns = 5.5;
  const samples = 96;
  const helixPts: THREE.Vector3[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = -1.22 + t * 2.44;
    const angle = t * turns * Math.PI * 2;
    helixPts.push(new THREE.Vector3(x, Math.cos(angle) * 0.44, Math.sin(angle) * 0.44));
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts);
  const outerSpiral = new THREE.Mesh(new THREE.TubeGeometry(helixCurve, 120, 0.042, 8, false), mats.machinedAluminum);
  auger.add(outerSpiral);

  // Inner web discs connecting pipe to helix perimeter
  const webPts: THREE.Vector3[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = -1.22 + t * 2.44;
    const angle = t * turns * Math.PI * 2;
    webPts.push(new THREE.Vector3(x, Math.cos(angle) * 0.29, Math.sin(angle) * 0.29));
  }
  const innerSpiral = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(webPts), 120, 0.11, 8, false),
    mats.stainlessSteel
  );
  auger.add(innerSpiral);
  tagAssemblyPart(auger, 'helical-auger', 'Continuous Helical Auger Screw', 'Advances granular/powder media axially', 'Hardened SS304 Flighting', [0, 0.85, 0]);
  root.add(auger);

  // Inlet feed hopper on left end
  const hopper = new THREE.Group();
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.34, 0.56, 4), mats.castIronSlate);
  funnel.rotation.y = Math.PI / 4;
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 0.94), mats.signalAccent);
  topRim.position.y = 0.29;
  hopper.add(funnel, topRim);
  hopper.position.set(-0.92, 0.62, 0);
  tagAssemblyPart(hopper, 'feed-hopper', 'Inlet Feed Hopper & Chute', 'Receives metered bulk material into trough', 'Fabricated Sheet Steel', [-0.6, 1.15, 0]);
  root.add(hopper);

  // End plates & pedestal bearings
  const endBearings = new THREE.Group();
  const endL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.96, 1.24), mats.castGraphite);
  endL.position.set(-1.38, -0.14, 0);
  const endR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.96, 1.24), mats.castGraphite);
  endR.position.set(1.38, -0.14, 0);
  const brgR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.26, 20), mats.brassBronze);
  brgR.rotation.z = Math.PI / 2;
  brgR.position.set(1.52, 0, 0);
  endBearings.add(endL, endR, brgR);
  tagAssemblyPart(endBearings, 'end-bearings', 'End Pedestal Bearings & Seals', 'Supports auger shaft with dust packing', 'Cast Iron + PTFE Packing', [0.85, 0, 0]);
  root.add(endBearings);

  // End geared motor drive unit on left shaft extension
  const drive = new THREE.Group();
  const gearBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.48), mats.machinedAluminum);
  const motorCan = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.64, 22), mats.castGraphite);
  motorCan.rotation.z = Math.PI / 2;
  motorCan.position.set(-0.5, 0.1, 0);
  drive.add(gearBox, motorCan);
  drive.position.set(-1.68, 0, 0);
  tagAssemblyPart(drive, 'geared-drive', 'End Geared Motor Drive Unit', 'Provides low-speed high-torque rotation', 'Cast Graphite + Aluminum', [-1.25, 0, 0]);
  root.add(drive);

  root.rotation.set(0.22, -0.52, 0);
  return root;
}

export function buildEquipmentModel(id: string): THREE.Group {
  const mats = createIndustrialMaterials();
  switch (id) {
    case 'pneumatic-directional-valve':
      return buildPneumaticDirectionalValve(mats);
    case 'solenoid-valve':
      return buildSolenoidValve(mats);
    case 'air-compressor':
      return buildAirCompressor(mats);
    case 'industrial-cooling-fan':
      return buildIndustrialCoolingFan(mats);
    case 'screw-conveyor':
      return buildScrewConveyor(mats);
    case 'hydraulic-cylinder':
    default:
      return buildHydraulicCylinder(mats);
  }
}
