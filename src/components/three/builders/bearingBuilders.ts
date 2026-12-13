import * as THREE from 'three';
import {
  createIndustrialMaterials,
  createLatheRingGeometry,
  tagAssemblyPart,
  type IndustrialMaterialPalette,
} from './sharedMaterials';

/**
 * 1. Deep-Groove Ball Bearing
 */
function buildDeepGrooveBallBearing(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  const outerRace = new THREE.Mesh(createLatheRingGeometry(1.14, 1.5, 0.72, 0.05), mats.chromeSteel);
  tagAssemblyPart(outerRace, 'outer-race', 'Outer Raceway Ring', 'Housing-fit radial load carrier', 'Chrome Alloy Steel', [0, 0, -0.58]);
  root.add(outerRace);

  const innerRace = new THREE.Mesh(createLatheRingGeometry(0.58, 0.84, 0.72, 0.045), mats.chromeSteel);
  tagAssemblyPart(innerRace, 'inner-race', 'Inner Raceway Ring', 'Shaft-fit rotating track', 'Chrome Alloy Steel', [0, 0, 0.72]);
  root.add(innerRace);

  const ballsGroup = new THREE.Group();
  const ballGeo = new THREE.SphereGeometry(0.195, 22, 22);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const ball = new THREE.Mesh(ballGeo, mats.chromeSteel);
    ball.position.set(Math.cos(a) * 0.99, Math.sin(a) * 0.99, 0);
    ballsGroup.add(ball);
  }
  tagAssemblyPart(ballsGroup, 'ball-complement', 'Steel Ball Complement', 'Low-friction rolling elements (10x)', 'Hardened Bearing Steel', [0, 0, 0.08]);
  root.add(ballsGroup);

  const cageGroup = new THREE.Group();
  const c1 = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.052, 14, 44), mats.brassBronze);
  c1.position.z = -0.14;
  const c2 = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.052, 14, 44), mats.brassBronze);
  c2.position.z = 0.14;
  cageGroup.add(c1, c2);
  tagAssemblyPart(cageGroup, 'retainer-cage', 'Pressed Retainer Cage', 'Maintains uniform ball pitch', 'Brass / Stamped Steel', [0, 0, -0.22]);
  root.add(cageGroup);

  const frontSeal = new THREE.Group();
  frontSeal.add(new THREE.Mesh(createLatheRingGeometry(0.85, 1.15, 0.07, 0.015), mats.nbrSeal));
  const accentRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.016, 10, 44), mats.signalAccent);
  accentRing.position.z = 0.042;
  frontSeal.add(accentRing);
  frontSeal.position.z = 0.31;
  tagAssemblyPart(frontSeal, 'front-seal', 'Front Contact Lip Seal', 'Excludes dust and retains grease', 'NBR Elastomer', [0, 0, 1.25]);
  root.add(frontSeal);

  const rearSeal = new THREE.Mesh(createLatheRingGeometry(0.85, 1.15, 0.07, 0.015), mats.nbrSeal);
  rearSeal.position.z = -0.31;
  tagAssemblyPart(rearSeal, 'rear-seal', 'Rear Contact Lip Seal', 'Secondary contamination barrier', 'NBR Elastomer', [0, 0, -1.2]);
  root.add(rearSeal);

  root.rotation.set(0.2, -0.46, 0);
  return root;
}

/**
 * 2. Tapered Roller Bearing: Separable conical cup, flanged cone, 14 tilted frustum rollers, conical window cage.
 */
function buildTaperedRollerBearing(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Conical outer cup (sloped interior profile via LatheGeometry)
  const cupPts = [
    new THREE.Vector2(1.08, -0.38),
    new THREE.Vector2(1.48, -0.38),
    new THREE.Vector2(1.48, 0.38),
    new THREE.Vector2(1.3, 0.38),
    new THREE.Vector2(1.08, -0.38),
  ];
  const cupGeo = new THREE.LatheGeometry(cupPts, 52);
  cupGeo.rotateX(Math.PI / 2);
  const outerCup = new THREE.Mesh(cupGeo, mats.chromeSteel);
  tagAssemblyPart(outerCup, 'outer-cup', 'Outer Tapered Cup', 'Separable conical outer race', 'Case-Hardened Steel', [0, 0, -0.95]);
  root.add(outerCup);

  // Ribbed inner cone
  const conePts = [
    new THREE.Vector2(0.56, -0.42),
    new THREE.Vector2(0.88, -0.42),
    new THREE.Vector2(0.88, -0.3),
    new THREE.Vector2(0.76, -0.28),
    new THREE.Vector2(0.95, 0.34),
    new THREE.Vector2(1.04, 0.34),
    new THREE.Vector2(1.04, 0.44),
    new THREE.Vector2(0.56, 0.44),
    new THREE.Vector2(0.56, -0.42),
  ];
  const coneGeo = new THREE.LatheGeometry(conePts, 52);
  coneGeo.rotateX(Math.PI / 2);
  const innerCone = new THREE.Mesh(coneGeo, mats.stainlessSteel);
  tagAssemblyPart(innerCone, 'inner-cone', 'Inner Ribbed Cone', 'Flanged shaft raceway with thrust rib', 'Case-Hardened Steel', [0, 0, 0.72]);
  root.add(innerCone);

  // 14 tilted tapered frustum rollers (wide end at +Z matching cup/cone taper)
  const rollersGroup = new THREE.Group();
  const rollerGeo = new THREE.CylinderGeometry(0.148, 0.105, 0.56, 20);
  rollerGeo.rotateX(Math.PI / 2);
  const rollerCount = 14;
  for (let i = 0; i < rollerCount; i++) {
    const a = (i / rollerCount) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.z = a;
    const rMesh = new THREE.Mesh(rollerGeo, mats.chromeSteel);
    rMesh.position.set(1.02, 0, 0);
    rMesh.rotation.y = 0.24; // 14-degree cone taper angle
    holder.add(rMesh);
    rollersGroup.add(holder);
  }
  tagAssemblyPart(rollersGroup, 'tapered-rollers', 'Conical Roller Set', 'Angled frustum line-contact rollers (14x)', 'Through-Hardened Steel', [0, 0, 0.16]);
  root.add(rollersGroup);

  // Stamped conical window cage (DoubleSide open shell aligned with front/back lips)
  const cageGroup = new THREE.Group();
  const cageMat = mats.brassBronze.clone();
  cageMat.side = THREE.DoubleSide;
  const cageCone = new THREE.Mesh(
    new THREE.CylinderGeometry(1.16, 0.94, 0.64, 36, 1, true),
    cageMat
  );
  cageCone.rotation.x = Math.PI / 2;
  const frontLip = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.032, 10, 40), mats.brassBronze);
  frontLip.position.z = 0.32;
  const backLip = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.028, 10, 40), mats.brassBronze);
  backLip.position.z = -0.32;
  cageGroup.add(cageCone, frontLip, backLip);
  tagAssemblyPart(cageGroup, 'conical-cage', 'Conical Window Cage', 'Retains roller alignment on cone', 'Stamped Brass / Steel', [0, 0, -0.3]);
  root.add(cageGroup);

  // Thrust retaining rib ring with signal indicator
  const thrustRing = new THREE.Group();
  thrustRing.add(new THREE.Mesh(createLatheRingGeometry(0.56, 1.05, 0.09, 0.02), mats.castGraphite));
  const mark = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.018, 10, 40), mats.signalAccent);
  mark.position.z = 0.05;
  thrustRing.add(mark);
  thrustRing.position.z = 0.46;
  tagAssemblyPart(thrustRing, 'thrust-washer', 'Thrust Retaining Rib Ring', 'Guides large roller ends under axial load', 'Hardened Alloy Steel', [0, 0, 1.25]);
  root.add(thrustRing);

  root.rotation.set(0.24, -0.52, 0);
  return root;
}

/**
 * 3. Spherical Roller Bearing: Double-row barrel rollers, concave outer ring with W33 lube groove & holes, central guide ring.
 */
function buildSphericalRollerBearing(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Outer ring with central circumferential lubrication groove & 4 oil holes
  const outerGroup = new THREE.Group();
  const outerBody = new THREE.Mesh(createLatheRingGeometry(1.22, 1.54, 0.96, 0.05), mats.chromeSteel);
  outerGroup.add(outerBody);
  const lubeGroove = new THREE.Mesh(new THREE.TorusGeometry(1.535, 0.035, 10, 48), mats.castGraphite);
  outerGroup.add(lubeGroove);
  const oilHoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.14, 12);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const hole = new THREE.Mesh(oilHoleGeo, mats.signalAccent);
    hole.position.set(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0);
    hole.rotation.z = a - Math.PI / 2;
    outerGroup.add(hole);
  }
  tagAssemblyPart(outerGroup, 'spherical-outer', 'Spherical Outer Ring (W33)', 'Concave spherical track with lube groove', 'Bearing Alloy Steel', [0, 0, -0.7]);
  root.add(outerGroup);

  // Double-race inner ring
  const innerRing = new THREE.Mesh(createLatheRingGeometry(0.54, 0.84, 0.96, 0.045), mats.stainlessSteel);
  tagAssemblyPart(innerRing, 'dual-inner', 'Double-Race Inner Ring', 'Twin raceways for barrel roller rows', 'Bearing Alloy Steel', [0, 0, 0.88]);
  root.add(innerRing);

  // Barrel roller profile via LatheGeometry (bulged in the middle)
  const barrelPts = [
    new THREE.Vector2(0.0, -0.17),
    new THREE.Vector2(0.105, -0.17),
    new THREE.Vector2(0.14, -0.07),
    new THREE.Vector2(0.15, 0),
    new THREE.Vector2(0.14, 0.07),
    new THREE.Vector2(0.105, 0.17),
    new THREE.Vector2(0.0, 0.17),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 18);
  barrelGeo.rotateX(Math.PI / 2);

  const rowA = new THREE.Group();
  const rowB = new THREE.Group();
  const count = 13;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const hA = new THREE.Group();
    hA.rotation.z = a;
    const mA = new THREE.Mesh(barrelGeo, mats.chromeSteel);
    mA.position.set(1.03, 0, 0.23);
    mA.rotation.y = -0.18;
    hA.add(mA);
    rowA.add(hA);

    const hB = new THREE.Group();
    hB.rotation.z = a + Math.PI / count;
    const mB = new THREE.Mesh(barrelGeo, mats.chromeSteel);
    mB.position.set(1.03, 0, -0.23);
    mB.rotation.y = 0.18;
    hB.add(mB);
    rowB.add(hB);
  }
  tagAssemblyPart(rowA, 'roller-row-a', 'Barrel Roller Row A', 'Symmetric crowned rollers (Row 1)', 'Hardened Chrome Steel', [0, 0, 0.42]);
  tagAssemblyPart(rowB, 'roller-row-b', 'Barrel Roller Row B', 'Symmetric crowned rollers (Row 2)', 'Hardened Chrome Steel', [0, 0, -0.35]);
  root.add(rowA, rowB);

  // Central floating guide ring
  const guideRing = new THREE.Mesh(createLatheRingGeometry(0.86, 1.15, 0.1, 0.015), mats.brassBronze);
  tagAssemblyPart(guideRing, 'guide-ring', 'Central Floating Guide Ring', 'Separates and centers twin roller banks', 'Machined Brass', [0, 0, 0.05]);
  root.add(guideRing);

  // Twin brass window cages
  const cages = new THREE.Group();
  const cageF = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.045, 12, 42), mats.brassBronze);
  cageF.position.z = 0.42;
  const cageR = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.045, 12, 42), mats.brassBronze);
  cageR.position.z = -0.42;
  cages.add(cageF, cageR);
  tagAssemblyPart(cages, 'dual-cages', 'Twin Window Cages', 'Guides rollers under angular misalignment', 'Machined Bronze', [0, 0, 1.18]);
  root.add(cages);

  root.rotation.set(0.2, -0.48, 0);
  return root;
}

/**
 * 4. Angular Contact Bearing: Asymmetric high/low shoulder races, 40-deg ball contact, stepped cage, thrust index ring.
 */
function buildAngularContactBearing(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Asymmetric outer race (high shoulder on +Z, relieved step on -Z; outward-facing CCW winding)
  const outerPts = [
    new THREE.Vector2(1.26, -0.38),
    new THREE.Vector2(1.48, -0.38),
    new THREE.Vector2(1.48, 0.38),
    new THREE.Vector2(1.12, 0.38),
    new THREE.Vector2(1.12, 0.12),
    new THREE.Vector2(1.26, -0.05),
    new THREE.Vector2(1.26, -0.38),
  ];
  const outerGeo = new THREE.LatheGeometry(outerPts, 52);
  outerGeo.rotateX(Math.PI / 2);
  const asymOuter = new THREE.Mesh(outerGeo, mats.chromeSteel);
  tagAssemblyPart(asymOuter, 'asym-outer', 'Asymmetric Outer Ring', 'High thrust shoulder on one side, relieved opposite', 'Precision Chrome Steel', [0, 0, -0.68]);
  root.add(asymOuter);

  // Stepped inner race (high shoulder on -Z, relieved step on +Z)
  const innerPts = [
    new THREE.Vector2(0.58, -0.38),
    new THREE.Vector2(0.92, -0.38),
    new THREE.Vector2(0.92, -0.1),
    new THREE.Vector2(0.8, 0.08),
    new THREE.Vector2(0.8, 0.38),
    new THREE.Vector2(0.58, 0.38),
    new THREE.Vector2(0.58, -0.38),
  ];
  const innerGeo = new THREE.LatheGeometry(innerPts, 52);
  innerGeo.rotateX(Math.PI / 2);
  const asymInner = new THREE.Mesh(innerGeo, mats.stainlessSteel);
  tagAssemblyPart(asymInner, 'asym-inner', 'Stepped Inner Ring', 'Opposing axial thrust shoulder', 'Precision Chrome Steel', [0, 0, 0.78]);
  root.add(asymInner);

  // 12 precision balls
  const balls = new THREE.Group();
  const ballGeo = new THREE.SphereGeometry(0.18, 22, 22);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const b = new THREE.Mesh(ballGeo, mats.chromeSteel);
    b.position.set(Math.cos(a) * 1.03, Math.sin(a) * 1.03, 0);
    balls.add(b);
  }
  tagAssemblyPart(balls, 'precision-balls', 'High-Speed Ball Complement', '40° contact-angle ball train (12x)', 'Grade 5 Bearing Steel', [0, 0, 0.12]);
  root.add(balls);

  // Stepped pocket cage (darker polyamide / brass stepped ring)
  const cageGroup = new THREE.Group();
  const mainBand = new THREE.Mesh(createLatheRingGeometry(0.96, 1.13, 0.24, 0.02), mats.polyurethaneAmber);
  mainBand.position.z = 0.2;
  const fingerGeo = new THREE.BoxGeometry(0.08, 0.08, 0.26);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    const f = new THREE.Mesh(fingerGeo, mats.polyurethaneAmber);
    f.position.set(Math.cos(a) * 1.03, Math.sin(a) * 1.03, 0.02);
    f.rotation.z = a;
    cageGroup.add(f);
  }
  tagAssemblyPart(cageGroup, 'stepped-cage', 'One-Piece Pocket Cage', 'Outer-land guided high-RPM retainer', 'Machined Brass / PA66', [0, 0, 1.15]);
  root.add(cageGroup);

  // Thrust direction laser index ring on high-shoulder face
  const marker = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.022, 10, 48), mats.signalAccent);
  marker.position.z = 0.39;
  tagAssemblyPart(marker, 'contact-marker', 'Thrust Direction Index Ring', 'Indicates primary axial load orientation', 'Laser-Marked Steel', [0, 0, -1.12]);
  root.add(marker);

  root.rotation.set(0.22, -0.5, 0);
  return root;
}

/**
 * 5. Needle Roller Bearing: Ultra-low radial section, 24 slender elongated needles, thin drawn cup, inner sleeve.
 */
function buildNeedleRollerBearing(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Thin-wall drawn outer cup
  const outerCup = new THREE.Group();
  outerCup.add(new THREE.Mesh(createLatheRingGeometry(1.18, 1.34, 1.38, 0.03), mats.castIronSlate));
  const oilSlot = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.018, 10, 48), mats.signalAccent);
  outerCup.add(oilSlot);
  tagAssemblyPart(outerCup, 'drawn-cup', 'Thin-Wall Machined Outer Ring', 'Compact housing shell with oil hole', 'Case-Hardened Steel', [0, 0, -0.82]);
  root.add(outerCup);

  // 24 slender high-aspect-ratio needle rollers
  const needles = new THREE.Group();
  const needleGeo = new THREE.CylinderGeometry(0.068, 0.068, 1.08, 14);
  needleGeo.rotateX(Math.PI / 2);
  const needleCount = 24;
  for (let i = 0; i < needleCount; i++) {
    const a = (i / needleCount) * Math.PI * 2;
    const n = new THREE.Mesh(needleGeo, mats.chromeSteel);
    n.position.set(Math.cos(a) * 1.09, Math.sin(a) * 1.09, 0);
    needles.add(n);
  }
  tagAssemblyPart(needles, 'needle-pack', 'Slender Needle Roller Array', '24 elongated cylindrical rollers', 'Hardened Bearing Steel', [0, 0, 0.14]);
  root.add(needles);

  // Slotted needle cage
  const cageGroup = new THREE.Group();
  const endA = new THREE.Mesh(createLatheRingGeometry(1.03, 1.15, 0.1, 0.012), mats.brassBronze);
  endA.position.z = 0.56;
  const endB = new THREE.Mesh(createLatheRingGeometry(1.03, 1.15, 0.1, 0.012), mats.brassBronze);
  endB.position.z = -0.56;
  const barGeo = new THREE.BoxGeometry(0.045, 0.055, 1.12);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.25) / 12) * Math.PI * 2;
    const bar = new THREE.Mesh(barGeo, mats.brassBronze);
    bar.position.set(Math.cos(a) * 1.09, Math.sin(a) * 1.09, 0);
    bar.rotation.z = a;
    cageGroup.add(bar);
  }
  cageGroup.add(endA, endB);
  tagAssemblyPart(cageGroup, 'needle-cage', 'Slotted Needle Retainer', 'Prevents needle skewing at speed', 'Spring Steel / Brass', [0, 0, 0.65]);
  root.add(cageGroup);

  // Ground inner shaft sleeve
  const sleeve = new THREE.Mesh(createLatheRingGeometry(0.76, 1.01, 1.44, 0.03), mats.chromeSteel);
  tagAssemblyPart(sleeve, 'inner-sleeve', 'Hardened Inner Shaft Sleeve', 'Optional ground raceway for unhardened shafts', 'Ground Alloy Steel', [0, 0, 1.25]);
  root.add(sleeve);

  // Compact end wipers
  const wipers = new THREE.Group();
  const w1 = new THREE.Mesh(createLatheRingGeometry(1.02, 1.2, 0.06, 0.01), mats.nbrSeal);
  w1.position.z = 0.66;
  const w2 = new THREE.Mesh(createLatheRingGeometry(1.02, 1.2, 0.06, 0.01), mats.nbrSeal);
  w2.position.z = -0.66;
  wipers.add(w1, w2);
  tagAssemblyPart(wipers, 'end-wipers', 'Compact Lip Wiper Rings', 'Retains lubricant inside thin profile', 'NBR Elastomer', [0, 0, -1.25]);
  root.add(wipers);

  root.rotation.set(0.24, -0.56, 0);
  return root;
}

/**
 * 6. Pillow Block Bearing (UCP): Cast-iron bolted pedestal, spherical insert, extended locking collar, grease nipple.
 */
function buildPillowBlockBearing(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Cast-iron pedestal housing
  const housing = new THREE.Group();
  const ringBody = new THREE.Mesh(createLatheRingGeometry(0.84, 1.18, 0.68, 0.05), mats.castGraphite);
  ringBody.position.y = 0.25;
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.34, 0.88), mats.castGraphite);
  basePlate.position.y = -0.82;
  const gussetL = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.84, 0.56), mats.castGraphite);
  gussetL.position.set(-0.92, -0.28, 0);
  gussetL.rotation.z = -0.35;
  const gussetR = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.84, 0.56), mats.castGraphite);
  gussetR.position.set(0.92, -0.28, 0);
  gussetR.rotation.z = 0.35;
  housing.add(ringBody, basePlate, gussetL, gussetR);
  tagAssemblyPart(housing, 'cast-housing', 'Cast-Iron Pedestal Housing', 'Two-bolt slotted mounting base with spherical bore', 'GG25 Cast Iron', [0, -0.3, 0]);
  root.add(housing);

  // Self-aligning sealed insert bearing
  const insert = new THREE.Group();
  insert.add(new THREE.Mesh(createLatheRingGeometry(0.64, 0.84, 0.52, 0.03), mats.chromeSteel));
  const sealF = new THREE.Mesh(createLatheRingGeometry(0.48, 0.68, 0.05, 0.01), mats.nbrSeal);
  sealF.position.z = 0.24;
  const sealR = new THREE.Mesh(createLatheRingGeometry(0.48, 0.68, 0.05, 0.01), mats.nbrSeal);
  sealR.position.z = -0.24;
  const accent = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.016, 10, 40), mats.signalAccent);
  accent.position.z = 0.27;
  insert.add(sealF, sealR, accent);
  insert.position.y = 0.25;
  tagAssemblyPart(insert, 'insert-bearing', 'Self-Aligning Insert Bearing', 'Spherical OD outer ring + sealed ball set', 'Chrome Steel', [0, 0.15, 0.92]);
  root.add(insert);

  // Extended inner locking collar with 2 grub set screws
  const collar = new THREE.Group();
  collar.add(new THREE.Mesh(createLatheRingGeometry(0.38, 0.54, 0.94, 0.025), mats.anodizedDark));
  const screwGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.18, 6);
  const s1 = new THREE.Mesh(screwGeo, mats.chromeSteel);
  s1.position.set(0, 0.55, 0.32);
  const s2 = new THREE.Mesh(screwGeo, mats.chromeSteel);
  s2.position.set(0.48, 0.28, 0.32);
  s2.rotation.z = -Math.PI / 3;
  collar.add(s1, s2);
  collar.position.set(0, 0.25, 0.12);
  tagAssemblyPart(collar, 'locking-collar', 'Extended Inner Ring & Set Screws', 'Locks insert directly onto shaft', 'Black-Oxide Steel', [0, 0.15, 1.55]);
  root.add(collar);

  // Top brass grease zerk nipple
  const zerk = new THREE.Group();
  const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 6), mats.brassBronze);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.18, 14), mats.brassBronze);
  tip.position.y = 0.15;
  zerk.add(hex, tip);
  zerk.position.set(0, 1.48, 0);
  tagAssemblyPart(zerk, 'grease-nipple', 'Relubrication Grease Nipple', 'Top hydraulic zerk fitting', 'Plated Brass', [0, 0.72, 0]);
  root.add(zerk);

  // Base mounting hex bolts
  const bolts = new THREE.Group();
  const boltHeadGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.14, 6);
  const shankGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.44, 14);
  for (const bx of [-1.25, 1.25]) {
    const head = new THREE.Mesh(boltHeadGeo, mats.chromeSteel);
    head.position.set(bx, -0.58, 0);
    const shank = new THREE.Mesh(shankGeo, mats.stainlessSteel);
    shank.position.set(bx, -0.84, 0);
    bolts.add(head, shank);
  }
  tagAssemblyPart(bolts, 'base-bolts', 'Base Mounting Bolts', 'Secures pedestal to frame bedplate', 'Grade 8.8 Steel', [0, -0.92, 0]);
  root.add(bolts);

  root.rotation.set(0.18, -0.48, 0);
  return root;
}

export function buildBearingModel(id: string): THREE.Group {
  const mats = createIndustrialMaterials();
  switch (id) {
    case 'tapered-roller-bearing':
      return buildTaperedRollerBearing(mats);
    case 'spherical-roller-bearing':
      return buildSphericalRollerBearing(mats);
    case 'angular-contact-bearing':
      return buildAngularContactBearing(mats);
    case 'needle-roller-bearing':
      return buildNeedleRollerBearing(mats);
    case 'pillow-block-bearing':
      return buildPillowBlockBearing(mats);
    case 'deep-groove-ball-bearing':
    default:
      return buildDeepGrooveBallBearing(mats);
  }
}
