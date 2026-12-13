import * as THREE from 'three';
import {
  createExtrudedGearGeometry,
  createHelicalGearGroup,
  createIndustrialMaterials,
  createLatheRingGeometry,
  createSprocketGeometry,
  tagAssemblyPart,
  type IndustrialMaterialPalette,
} from './sharedMaterials';

/**
 * 7. Worm Gearbox (NMRV): Ribbed cubic housing, bronze worm wheel, perpendicular threaded worm shaft, IEC B5 flange, output caps.
 */
function buildWormGearbox(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  const housing = new THREE.Group();
  housing.add(new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.48, 1.18), mats.machinedAluminum));
  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 1.24), mats.machinedAluminum);
    rib.position.y = i * 0.26;
    housing.add(rib);
  }
  tagAssemblyPart(housing, 'cubic-housing', 'Ribbed Cubic Gearbox Housing', 'Heat-dissipating universal mount body', 'Die-Cast Aluminum', [0, 0, 0]);
  root.add(housing);

  const wormWheel = new THREE.Group();
  wormWheel.add(new THREE.Mesh(createExtrudedGearGeometry(20, 0.56, 0.68, 0.34, 0.32), mats.brassBronze));
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.46, 28), mats.chromeSteel);
  sleeve.rotation.x = Math.PI / 2;
  wormWheel.add(sleeve);
  wormWheel.position.set(0, 0.16, 0);
  tagAssemblyPart(wormWheel, 'bronze-wheel', 'Bronze Worm Wheel & Bore', 'High-reduction hollow output gear', 'Phosphor Bronze', [0, 0.2, 1.15]);
  root.add(wormWheel);

  const wormShaft = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.0, 20), mats.chromeSteel);
  shaft.rotation.z = Math.PI / 2;
  wormShaft.add(shaft);
  for (let i = -3; i <= 3; i++) {
    const thread = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 12, 24), mats.chromeSteel);
    thread.rotation.y = Math.PI / 2;
    thread.position.x = i * 0.13;
    wormShaft.add(thread);
  }
  wormShaft.position.set(-0.2, -0.58, 0);
  tagAssemblyPart(wormShaft, 'worm-shaft', 'Hardened Worm Input Shaft', 'Perpendicular helical screw drive', 'Case-Hardened Steel', [-1.1, -0.25, 0]);
  root.add(wormShaft);

  const inputFlange = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.16, 36), mats.castGraphite);
  ring.rotation.z = Math.PI / 2;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.36, 28), mats.castGraphite);
  collar.rotation.z = Math.PI / 2;
  collar.position.x = 0.22;
  const accentBand = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.02, 10, 40), mats.signalAccent);
  accentBand.rotation.y = Math.PI / 2;
  accentBand.position.x = -0.08;
  inputFlange.add(ring, collar, accentBand);
  inputFlange.position.set(-1.12, -0.58, 0);
  tagAssemblyPart(inputFlange, 'iec-flange', 'IEC B5 Motor Input Flange', 'Direct electric motor mounting interface', 'Cast Graphite Iron', [-1.72, -0.25, 0]);
  root.add(inputFlange);

  const caps = new THREE.Group();
  const frontCap = new THREE.Mesh(createLatheRingGeometry(0.32, 0.62, 0.14, 0.03), mats.castGraphite);
  frontCap.position.set(0, 0.16, 0.66);
  const rearCap = new THREE.Mesh(createLatheRingGeometry(0.32, 0.62, 0.14, 0.03), mats.castGraphite);
  rearCap.position.set(0, 0.16, -0.66);
  caps.add(frontCap, rearCap);
  tagAssemblyPart(caps, 'output-caps', 'Output Bearing End Covers', 'Seals hollow output shaft bearings', 'Cast Iron + Viton', [0, 0.2, 1.72]);
  root.add(caps);

  root.rotation.set(0.22, -0.62, 0);
  return root;
}

/**
 * 8. Helical Gearbox: Elongated footed cast-iron casing, 3-stage diagonal-tooth helical gear train, countershaft, keyed output shaft.
 */
function buildHelicalGearbox(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Footed inline cast-iron casing (semi-cutaway barrel to reveal angled gear stages on explode)
  const casing = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.88, 1.85, 32), mats.castIronSlate);
  body.rotation.z = Math.PI / 2;
  const lowerSump = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.68, 1.38), mats.castIronSlate);
  lowerSump.position.y = -0.58;
  const footL = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.16, 0.36), mats.castGraphite);
  footL.position.set(0, -0.96, 0.78);
  const footR = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.16, 0.36), mats.castGraphite);
  footR.position.set(0, -0.96, -0.78);
  casing.add(body, lowerSump, footL, footR);
  tagAssemblyPart(casing, 'inline-casing', 'Footed Cast-Iron Casing', 'Rigid coaxial oil-bath gear enclosure', 'EN-GJL-200 Cast Iron', [0, -0.45, 0]);
  root.add(casing);

  // Stage-1 Input Helical Pinion & Flange
  const inputStage = new THREE.Group();
  const inFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.16, 32), mats.castGraphite);
  inFlange.rotation.z = Math.PI / 2;
  inFlange.position.x = -1.1;
  const inShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 20), mats.chromeSteel);
  inShaft.rotation.z = Math.PI / 2;
  inShaft.position.x = -0.75;
  const pinion = createHelicalGearGroup(11, 0.24, 0.32, 0.36, 0.12, 0.35, mats.chromeSteel, 6);
  pinion.rotation.y = Math.PI / 2;
  pinion.position.x = -0.45;
  inputStage.add(inFlange, inShaft, pinion);
  tagAssemblyPart(inputStage, 'input-pinion', 'Stage-1 Helical Pinion & Shaft', 'High-speed motor input stage', 'Carburized Alloy Steel', [-1.25, 0.25, 0]);
  root.add(inputStage);

  // Intermediate Countershaft Cluster (offset below center axis)
  const countershaft = new THREE.Group();
  const cShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.32, 20), mats.stainlessSteel);
  cShaft.rotation.z = Math.PI / 2;
  const gearA = createHelicalGearGroup(18, 0.42, 0.52, 0.34, 0.12, -0.35, mats.brassBronze, 6);
  gearA.rotation.y = Math.PI / 2;
  gearA.position.x = -0.45;
  const gearB = createHelicalGearGroup(12, 0.26, 0.34, 0.36, 0.12, 0.38, mats.chromeSteel, 6);
  gearB.rotation.y = Math.PI / 2;
  gearB.position.x = 0.22;
  countershaft.add(cShaft, gearA, gearB);
  countershaft.position.set(0, -0.48, 0.22);
  tagAssemblyPart(countershaft, 'countershaft-cluster', 'Intermediate Countershaft Gears', 'Compound helical torque multiplication', 'Case-Hardened Steel', [0, 0.85, 0.82]);
  root.add(countershaft);

  // Output Bull Gear & Keyed Solid Output Shaft
  const outputStage = new THREE.Group();
  const bullGear = createHelicalGearGroup(22, 0.5, 0.62, 0.4, 0.18, -0.38, mats.chromeSteel, 7);
  bullGear.rotation.y = Math.PI / 2;
  bullGear.position.x = 0.22;
  const outShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.65, 24), mats.chromeSteel);
  outShaft.rotation.z = Math.PI / 2;
  outShaft.position.x = 0.92;
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.07), mats.signalAccent);
  key.position.set(1.42, 0.21, 0);
  outputStage.add(bullGear, outShaft, key);
  tagAssemblyPart(outputStage, 'output-bull-gear', 'Output Bull Gear & Keyed Shaft', 'Low-speed high-torque solid output', 'Hardened Forged Steel', [1.18, 0.28, 0]);
  root.add(outputStage);

  // Front Seal Carrier & Top Breather Plug
  const sealPlate = new THREE.Group();
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 0.28, 32), mats.machinedAluminum);
  nose.rotation.z = Math.PI / 2;
  nose.position.x = 0.98;
  const breather = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 6), mats.signalAccent);
  breather.position.set(0, 0.95, 0);
  sealPlate.add(nose, breather);
  tagAssemblyPart(sealPlate, 'front-seal-plate', 'Output Seal Carrier & Breather', 'Prevents oil leak and balances pressure', 'Machined Aluminum', [1.65, 0.35, 0]);
  root.add(sealPlate);

  root.rotation.set(0.2, -0.58, 0);
  return root;
}

/**
 * 9. Flexible Shaft Coupling (Jaw + 6-Lobe Polyurethane Spider)
 */
function buildFlexibleShaftCoupling(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  const buildJawHub = (phase: number) => {
    const hub = new THREE.Group();
    const body = new THREE.Mesh(createLatheRingGeometry(0.32, 0.88, 0.56, 0.04), mats.castGraphite);
    hub.add(body);
    const collar = new THREE.Mesh(createLatheRingGeometry(0.32, 0.62, 0.35, 0.03), mats.castIronSlate);
    collar.position.z = -0.4;
    hub.add(collar);
    // 3 curved cast jaws protruding toward the center
    const jawGeo = new THREE.BoxGeometry(0.32, 0.38, 0.44);
    for (let i = 0; i < 3; i++) {
      const a = phase + (i / 3) * Math.PI * 2;
      const jaw = new THREE.Mesh(jawGeo, mats.machinedAluminum);
      jaw.position.set(Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.46);
      jaw.rotation.z = a;
      hub.add(jaw);
    }
    return hub;
  };

  const driveHub = buildJawHub(0);
  driveHub.position.z = -0.58;
  tagAssemblyPart(driveHub, 'drive-hub', 'Drive-Side Jaw Hub', '3-jaw keyed hub for motor shaft', 'Cast Iron / Sintered Steel', [0, 0, -1.15]);
  root.add(driveHub);

  const drivenHub = buildJawHub(Math.PI / 3);
  drivenHub.rotation.y = Math.PI;
  drivenHub.position.z = 0.58;
  tagAssemblyPart(drivenHub, 'driven-hub', 'Driven-Side Jaw Hub', 'Interlocking 3-jaw hub for pump/gearbox', 'Cast Iron / Sintered Steel', [0, 0, 1.15]);
  root.add(drivenHub);

  // 6-lobe polyurethane elastomer star spider
  const spider = new THREE.Group();
  spider.add(new THREE.Mesh(createLatheRingGeometry(0.34, 0.52, 0.34, 0.02), mats.polyurethaneAmber));
  const lobeGeo = new THREE.BoxGeometry(0.34, 0.24, 0.38);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const lobe = new THREE.Mesh(lobeGeo, mats.polyurethaneAmber);
    lobe.position.set(Math.cos(a) * 0.64, Math.sin(a) * 0.64, 0);
    lobe.rotation.z = a;
    spider.add(lobe);
  }
  tagAssemblyPart(spider, 'elastomer-spider', 'Elastomer Star Spider', 'Damps shock loads and isolates vibration', 'Polyurethane 92A', [0, 0.72, 0]);
  root.add(spider);

  // Parallel shaft keys & radial set screws
  const keys = new THREE.Group();
  const keyA = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.62), mats.chromeSteel);
  keyA.position.set(0, 0.34, -0.68);
  const keyB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.62), mats.chromeSteel);
  keyB.position.set(0, 0.34, 0.68);
  const screwA = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 6), mats.signalAccent);
  screwA.position.set(0, 0.7, -0.96);
  const screwB = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 6), mats.signalAccent);
  screwB.position.set(0, 0.7, 0.96);
  keys.add(keyA, keyB, screwA, screwB);
  tagAssemblyPart(keys, 'shaft-keys', 'Parallel Shaft Keys & Set Screws', 'Positive torque lock onto shafts', 'Hardened Carbon Steel', [0, 1.05, 0]);
  root.add(keys);

  // Outer retaining shroud ring
  const shroud = new THREE.Mesh(createLatheRingGeometry(0.9, 0.98, 0.44, 0.015), mats.anodizedDark);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.016, 10, 44), mats.signalAccent);
  shroud.add(band);
  tagAssemblyPart(shroud, 'alignment-ring', 'Outer Retaining Shroud Ring', 'Visual alignment & radial containment', 'Anodized Aluminum', [0, -0.95, 0]);
  root.add(shroud);

  root.rotation.set(0.24, -0.58, 0);
  return root;
}

/**
 * 10. Timing Belt and Pulley: Driver & driven flanged toothed pulleys, tensioned cogged belt loop, taper-lock bushes, idler.
 */
function buildTimingBeltPulley(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  const xL = -1.05;
  const xR = 0.85;
  const rL = 0.46;
  const rR = 0.82;

  // Driver toothed pulley (left)
  const driver = new THREE.Group();
  driver.add(new THREE.Mesh(createExtrudedGearGeometry(18, rL - 0.05, rL + 0.03, 0.56, 0.2), mats.machinedAluminum));
  const flF = new THREE.Mesh(createLatheRingGeometry(0.2, rL + 0.12, 0.06, 0.01), mats.stainlessSteel);
  flF.position.z = 0.31;
  const flR = new THREE.Mesh(createLatheRingGeometry(0.2, rL + 0.12, 0.06, 0.01), mats.stainlessSteel);
  flR.position.z = -0.31;
  driver.add(flF, flR);
  driver.position.set(xL, 0, 0);
  tagAssemblyPart(driver, 'driver-pulley', 'Driver Toothed Pulley', 'Small flanged synchronous pinion pulley', 'Machined Aluminum', [-0.72, 0, 0.45]);
  root.add(driver);

  // Driven large toothed pulley (right)
  const driven = new THREE.Group();
  driven.add(new THREE.Mesh(createExtrudedGearGeometry(30, rR - 0.05, rR + 0.03, 0.56, 0.32), mats.castIronSlate));
  const dFlF = new THREE.Mesh(createLatheRingGeometry(0.32, rR + 0.11, 0.06, 0.01), mats.machinedAluminum);
  dFlF.position.z = 0.31;
  const dFlR = new THREE.Mesh(createLatheRingGeometry(0.32, rR + 0.11, 0.06, 0.01), mats.machinedAluminum);
  dFlR.position.z = -0.31;
  driven.add(dFlF, dFlR);
  driven.position.set(xR, 0, 0);
  tagAssemblyPart(driven, 'driven-pulley', 'Driven Toothed Pulley', 'Large reduction synchronous pulley', 'Cast Iron / Aluminum', [0.78, 0, -0.4]);
  root.add(driven);

  // Closed-loop synchronous cogged belt built with exact common-tangent perimeter
  const beltGroup = new THREE.Group();
  const outerShape = new THREE.Shape();
  const brL = rL + 0.11;
  const brR = rR + 0.11;
  const innerHole = new THREE.Path();
  const irL = rL + 0.035;
  const irR = rR + 0.035;
  const centerDist = xR - xL;
  const outerAlpha = Math.asin((brR - brL) / centerDist);
  const innerAlpha = Math.asin((irR - irL) / centerDist);

  const beltPtsOuter: THREE.Vector2[] = [];
  const beltPtsInner: THREE.Vector2[] = [];
  const arcSteps = 28;
  // Left pulley wrap: PI/2 + alpha .. 3PI/2 - alpha
  for (let i = 0; i <= arcSteps; i++) {
    const aO = Math.PI * 0.5 + outerAlpha + (i / arcSteps) * (Math.PI - 2 * outerAlpha);
    const aI = Math.PI * 0.5 + innerAlpha + (i / arcSteps) * (Math.PI - 2 * innerAlpha);
    beltPtsOuter.push(new THREE.Vector2(xL + Math.cos(aO) * brL, Math.sin(aO) * brL));
    beltPtsInner.push(new THREE.Vector2(xL + Math.cos(aI) * irL, Math.sin(aI) * irL));
  }
  // Right pulley wrap: -PI/2 - alpha .. PI/2 + alpha
  for (let i = 0; i <= arcSteps; i++) {
    const aO = -Math.PI * 0.5 - outerAlpha + (i / arcSteps) * (Math.PI + 2 * outerAlpha);
    const aI = -Math.PI * 0.5 - innerAlpha + (i / arcSteps) * (Math.PI + 2 * innerAlpha);
    beltPtsOuter.push(new THREE.Vector2(xR + Math.cos(aO) * brR, Math.sin(aO) * brR));
    beltPtsInner.push(new THREE.Vector2(xR + Math.cos(aI) * irR, Math.sin(aI) * irR));
  }
  outerShape.setFromPoints(beltPtsOuter);
  outerShape.closePath();
  innerHole.setFromPoints(beltPtsInner.reverse());
  innerHole.closePath();
  outerShape.holes.push(innerHole);

  const beltDepth = 0.48;
  const beltGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: beltDepth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  // Keep X/Y locked to true pulley centers; center only along Z
  beltGeo.translate(0, 0, -beltDepth / 2);
  const beltMesh = new THREE.Mesh(beltGeo, mats.nbrSeal);
  beltGroup.add(beltMesh);

  // Accent fiberglass tensile cord stripe flush along upper belt tangent span
  const p1x = xL - Math.sin(outerAlpha) * (brL + 0.014);
  const p1y = Math.cos(outerAlpha) * (brL + 0.014);
  const p2x = xR - Math.sin(outerAlpha) * (brR + 0.014);
  const p2y = Math.cos(outerAlpha) * (brR + 0.014);
  const spanLen = Math.hypot(p2x - p1x, p2y - p1y);
  const cordLine = new THREE.Mesh(new THREE.BoxGeometry(spanLen * 0.94, 0.022, 0.09), mats.signalAccent);
  cordLine.position.set((p1x + p2x) * 0.5, (p1y + p2y) * 0.5, 0);
  cordLine.rotation.z = outerAlpha;
  beltGroup.add(cordLine);
  tagAssemblyPart(beltGroup, 'timing-belt', 'Cogged Synchronous Belt', 'Glass-cord reinforced toothed belt loop', 'Neoprene + Fiberglass', [0, 0, 1.05]);
  root.add(beltGroup);

  // Taper-lock bushes
  const bushes = new THREE.Group();
  const bL = new THREE.Mesh(createLatheRingGeometry(0.11, 0.22, 0.68, 0.02), mats.brassBronze);
  bL.position.set(xL, 0, 0);
  const bR = new THREE.Mesh(createLatheRingGeometry(0.16, 0.34, 0.72, 0.02), mats.brassBronze);
  bR.position.set(xR, 0, 0);
  bushes.add(bL, bR);
  tagAssemblyPart(bushes, 'taper-bushes', 'Taper-Lock Shaft Bushes', 'Concentric keyless/keyed shaft clamping', 'Machined Cast Iron', [0, 0, -1.15]);
  root.add(bushes);

  // Spring Idler Tensioner pressing underside of belt
  const idler = new THREE.Group();
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.52, 24), mats.chromeSteel);
  wheel.rotation.x = Math.PI / 2;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.12), mats.castGraphite);
  arm.position.set(-0.22, -0.26, -0.32);
  arm.rotation.z = 0.7;
  idler.add(wheel, arm);
  idler.position.set(-0.18, -0.82, 0);
  tagAssemblyPart(idler, 'tensioner-idler', 'Spring Idler Tensioner', 'Maintains belt tooth engagement tension', 'Chrome Steel', [0, -0.85, 0]);
  root.add(idler);

  root.rotation.set(0.18, -0.42, 0);
  return root;
}

/**
 * 11. Chain and Sprocket Drive: Scalloped drive/driven sprockets, articulated roller chain plates & pins, hub bosses, wear rail.
 */
function buildChainSprocketDrive(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  const xL = -1.02;
  const xR = 0.88;
  const rL = 0.44;
  const rR = 0.86;

  // Drive pinion sprocket
  const driveSpr = new THREE.Mesh(createSprocketGeometry(13, rL - 0.06, rL + 0.09, 0.16, 0.18), mats.chromeSteel);
  driveSpr.position.set(xL, 0, 0);
  tagAssemblyPart(driveSpr, 'drive-sprocket', 'Drive Pinion Sprocket', 'Hardened-tooth small input sprocket', 'C45 Hardened Steel', [-0.75, 0, 0.55]);
  root.add(driveSpr);

  // Driven wheel sprocket
  const drivenSpr = new THREE.Mesh(createSprocketGeometry(24, rR - 0.06, rR + 0.09, 0.16, 0.26), mats.stainlessSteel);
  drivenSpr.position.set(xR, 0, 0);
  tagAssemblyPart(drivenSpr, 'driven-sprocket', 'Driven Wheel Sprocket', 'Large hubbed torque output sprocket', 'C45 Hardened Steel', [0.75, 0, -0.45]);
  root.add(drivenSpr);

  // Articulated roller chain links positioned around the closed pitch loop
  const chainGroup = new THREE.Group();
  const loopPts: THREE.Vector3[] = [];
  const stepL = 10;
  for (let i = 0; i <= stepL; i++) {
    const a = Math.PI * 0.56 + (i / stepL) * (Math.PI * 0.88);
    loopPts.push(new THREE.Vector3(xL + Math.cos(a) * (rL + 0.05), Math.sin(a) * (rL + 0.05), 0));
  }
  const stepR = 16;
  for (let i = 0; i <= stepR; i++) {
    const a = -Math.PI * 0.44 + (i / stepR) * (Math.PI * 0.88);
    loopPts.push(new THREE.Vector3(xR + Math.cos(a) * (rR + 0.05), Math.sin(a) * (rR + 0.05), 0));
  }

  const curve = new THREE.CatmullRomCurve3(loopPts, true);
  const linkCount = 34;
  const rollerGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.24, 12);
  rollerGeo.rotateX(Math.PI / 2);
  const plateGeo = new THREE.BoxGeometry(0.19, 0.11, 0.032);

  for (let i = 0; i < linkCount; i++) {
    const t = i / linkCount;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const angle = Math.atan2(tangent.y, tangent.x);

    const roller = new THREE.Mesh(rollerGeo, mats.brassBronze);
    roller.position.copy(p);
    chainGroup.add(roller);

    const offsetZ = i % 2 === 0 ? 0.135 : 0.105;
    const plateMat = i === 0 ? mats.signalAccent : mats.castGraphite;
    const pF = new THREE.Mesh(plateGeo, plateMat);
    pF.position.set(p.x, p.y, offsetZ);
    pF.rotation.z = angle;
    const pB = new THREE.Mesh(plateGeo, plateMat);
    pB.position.set(p.x, p.y, -offsetZ);
    pB.rotation.z = angle;
    chainGroup.add(pF, pB);
  }
  tagAssemblyPart(chainGroup, 'roller-chain', 'Articulated Roller Chain Loop', 'Inner/outer link plates, pins & bushings', 'Alloy Steel', [0, 0, 1.05]);
  root.add(chainGroup);

  // Keyed hub bosses
  const hubs = new THREE.Group();
  const hL = new THREE.Mesh(createLatheRingGeometry(0.16, 0.3, 0.56, 0.02), mats.castGraphite);
  hL.position.set(xL, 0, -0.18);
  const hR = new THREE.Mesh(createLatheRingGeometry(0.24, 0.44, 0.62, 0.02), mats.castGraphite);
  hR.position.set(xR, 0, -0.2);
  hubs.add(hL, hR);
  tagAssemblyPart(hubs, 'hub-collars', 'Keyed Hub Bosses', 'Locks sprockets onto parallel shafts', 'Machined Steel', [0, 0, -1.15]);
  root.add(hubs);

  // UHMWPE wear guide rail on lower span
  const guide = new THREE.Group();
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.34), mats.signalAccent);
  const backing = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 0.4), mats.castIronSlate);
  backing.position.y = -0.11;
  guide.add(rail, backing);
  guide.position.set(-0.08, -0.82, 0);
  guide.rotation.z = -0.19;
  tagAssemblyPart(guide, 'chain-guide', 'UHMWPE Wear Guide Rail', 'Controls slack-side chain whip', 'Low-Friction Polymer', [0, -0.85, 0]);
  root.add(guide);

  root.rotation.set(0.2, -0.45, 0);
  return root;
}

export function buildTransmissionModel(id: string): THREE.Group {
  const mats = createIndustrialMaterials();
  switch (id) {
    case 'helical-gearbox':
      return buildHelicalGearbox(mats);
    case 'flexible-shaft-coupling':
      return buildFlexibleShaftCoupling(mats);
    case 'timing-belt-pulley':
      return buildTimingBeltPulley(mats);
    case 'chain-sprocket-drive':
      return buildChainSprocketDrive(mats);
    case 'worm-gearbox':
    default:
      return buildWormGearbox(mats);
  }
}
