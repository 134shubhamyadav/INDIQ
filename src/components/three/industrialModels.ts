import * as THREE from 'three';

export type IndustrialModelKind = 'bearing' | 'motor' | 'pump' | 'gearbox';

export interface IndustrialModelSpec {
  id: IndustrialModelKind;
  name: string;
  code: string;
  category: string;
  specLine: string;
  partsCount: number;
  fallbackImage: string;
}

export const INDUSTRIAL_MODEL_SPECS: Record<IndustrialModelKind, IndustrialModelSpec> = {
  bearing: {
    id: 'bearing',
    name: 'Deep-Groove Ball Bearing',
    code: 'ISO 6205-2RSH',
    category: 'Bearings',
    specLine: '25 × 52 × 15 mm · Chrome Steel · Contact NBR Seals',
    partsCount: 6,
    fallbackImage: '/src/assets/images/part_precision_bearing_1797065645329.jpg',
  },
  motor: {
    id: 'motor',
    name: '3-Phase IE3 Induction Motor',
    code: 'IEC 132M · 7.5 kW',
    category: 'Electric Motors',
    specLine: '415 V · 50 Hz · 4-Pole · B3 Foot · IP55 Cast Iron',
    partsCount: 8,
    fallbackImage: '/src/assets/images/part_industrial_motor_1797065642969.jpg',
  },
  pump: {
    id: 'pump',
    name: 'External Hydraulic Gear Pump',
    code: 'SAE-A · 16 cc/rev',
    category: 'Hydraulic Pumps',
    specLine: '250 bar max · Twin Machined Gears · Viton Shaft Seal',
    partsCount: 7,
    fallbackImage: '/src/assets/images/part_hydraulic_pump_1797065643516.jpg',
  },
  gearbox: {
    id: 'gearbox',
    name: 'Worm Gear Reducer Unit',
    code: 'NMRV050 · i=30:1',
    category: 'Gearboxes',
    specLine: 'IEC 71B5 Input · 25 mm Hollow Bore · Bronze Wheel',
    partsCount: 7,
    fallbackImage: '/src/assets/images/part_industrial_gearbox_1797065646450.jpg',
  },
};

interface MaterialPalette {
  chromeSteel: THREE.MeshPhysicalMaterial;
  machinedAluminum: THREE.MeshStandardMaterial;
  castGraphite: THREE.MeshStandardMaterial;
  brassBronze: THREE.MeshStandardMaterial;
  copperWinding: THREE.MeshStandardMaterial;
  nbrSeal: THREE.MeshStandardMaterial;
  signalAccent: THREE.MeshStandardMaterial;
}

export function createIndustrialMaterials(): MaterialPalette {
  return {
    chromeSteel: new THREE.MeshPhysicalMaterial({
      color: 0xd8dce2,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
    }),
    machinedAluminum: new THREE.MeshStandardMaterial({
      color: 0xbec5ce,
      metalness: 0.82,
      roughness: 0.32,
    }),
    castGraphite: new THREE.MeshStandardMaterial({
      color: 0x22252b,
      metalness: 0.42,
      roughness: 0.66,
    }),
    brassBronze: new THREE.MeshStandardMaterial({
      color: 0xc99a45,
      metalness: 0.88,
      roughness: 0.28,
    }),
    copperWinding: new THREE.MeshStandardMaterial({
      color: 0xb86234,
      metalness: 0.86,
      roughness: 0.3,
    }),
    nbrSeal: new THREE.MeshStandardMaterial({
      color: 0x16171a,
      metalness: 0.08,
      roughness: 0.78,
    }),
    signalAccent: new THREE.MeshStandardMaterial({
      color: 0xb8f34a,
      metalness: 0.18,
      roughness: 0.42,
    }),
  };
}

function tagExplode(obj: THREE.Object3D, offset: [number, number, number]) {
  obj.userData.basePosition = obj.position.clone();
  obj.userData.explodeOffset = new THREE.Vector3(offset[0], offset[1], offset[2]);
}

function createExtrudedGearGeometry(
  teeth: number,
  innerRadius: number,
  outerRadius: number,
  depth: number,
  boreRadius: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.78;

    const p0x = Math.cos(a0) * innerRadius;
    const p0y = Math.sin(a0) * innerRadius;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * innerRadius, Math.sin(a1) * innerRadius);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    shape.lineTo(Math.cos(a4) * innerRadius, Math.sin(a4) * innerRadius);
  }
  shape.closePath();

  if (boreRadius > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

function createLatheRingGeometry(
  innerR: number,
  outerR: number,
  width: number,
  bevel = 0.04
): THREE.LatheGeometry {
  const hw = width / 2;
  const pts = [
    new THREE.Vector2(innerR, -hw + bevel),
    new THREE.Vector2(innerR + bevel, -hw),
    new THREE.Vector2(outerR - bevel, -hw),
    new THREE.Vector2(outerR, -hw + bevel),
    new THREE.Vector2(outerR, hw - bevel),
    new THREE.Vector2(outerR - bevel, hw),
    new THREE.Vector2(innerR + bevel, hw),
    new THREE.Vector2(innerR, hw - bevel),
    new THREE.Vector2(innerR, -hw + bevel),
  ];
  const geo = new THREE.LatheGeometry(pts, 56);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * 1. Deep-Groove Ball Bearing (6205-2RS): Outer race, inner race, 10 steel balls,
 * brass retainer cage, and dual NBR contact seals with signal laser ring.
 */
function buildBearingAssembly(mats: MaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Outer race
  const outerRace = new THREE.Mesh(createLatheRingGeometry(1.14, 1.5, 0.72, 0.05), mats.chromeSteel);
  outerRace.castShadow = true;
  outerRace.receiveShadow = true;
  tagExplode(outerRace, [0, 0, -0.55]);
  root.add(outerRace);

  // Inner race
  const innerRace = new THREE.Mesh(createLatheRingGeometry(0.58, 0.84, 0.72, 0.045), mats.chromeSteel);
  innerRace.castShadow = true;
  innerRace.receiveShadow = true;
  tagExplode(innerRace, [0, 0, 0.72]);
  root.add(innerRace);

  // 10 chrome steel bearing balls
  const ballsGroup = new THREE.Group();
  const ballGeo = new THREE.SphereGeometry(0.195, 24, 24);
  const ballCount = 10;
  for (let i = 0; i < ballCount; i++) {
    const angle = (i / ballCount) * Math.PI * 2;
    const ball = new THREE.Mesh(ballGeo, mats.chromeSteel);
    ball.position.set(Math.cos(angle) * 0.99, Math.sin(angle) * 0.99, 0);
    ball.castShadow = true;
    ballsGroup.add(ball);
  }
  tagExplode(ballsGroup, [0, 0, 0.05]);
  root.add(ballsGroup);

  // Brass retainer cage
  const cageGroup = new THREE.Group();
  const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.055, 16, 48), mats.brassBronze);
  cageRing.position.z = -0.14;
  cageGroup.add(cageRing);
  const cageRingBack = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.055, 16, 48), mats.brassBronze);
  cageRingBack.position.z = 0.14;
  cageGroup.add(cageRingBack);
  tagExplode(cageGroup, [0, 0, -0.18]);
  root.add(cageGroup);

  // Front NBR Contact Seal + Signal Lime laser ring
  const frontSeal = new THREE.Group();
  const sealDiskF = new THREE.Mesh(createLatheRingGeometry(0.85, 1.15, 0.07, 0.015), mats.nbrSeal);
  frontSeal.add(sealDiskF);
  const accentRingF = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.016, 12, 48), mats.signalAccent);
  accentRingF.position.z = 0.04;
  frontSeal.add(accentRingF);
  frontSeal.position.z = 0.31;
  tagExplode(frontSeal, [0, 0, 1.25]);
  root.add(frontSeal);

  // Rear NBR Contact Seal
  const rearSeal = new THREE.Mesh(createLatheRingGeometry(0.85, 1.15, 0.07, 0.015), mats.nbrSeal);
  rearSeal.position.z = -0.31;
  tagExplode(rearSeal, [0, 0, -1.2]);
  root.add(rearSeal);

  root.rotation.set(0.18, -0.45, 0);
  return root;
}

/**
 * 2. 3-Phase IE3 Induction Motor: Finned stator housing, copper winding core,
 * rotor + keyed shaft, front/rear end-shields, cooling fan cowl, terminal box, mounting feet.
 */
function buildMotorAssembly(mats: MaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Stator finned housing
  const housingGroup = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.65, 36), mats.castGraphite);
  barrel.rotation.z = Math.PI / 2;
  barrel.castShadow = true;
  housingGroup.add(barrel);

  // 16 radial cooling fins
  const finGeo = new THREE.BoxGeometry(1.52, 0.055, 0.16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, mats.castGraphite);
    fin.position.set(0, Math.cos(a) * 0.95, Math.sin(a) * 0.95);
    fin.rotation.x = a;
    housingGroup.add(fin);
  }

  // B3 Mounting feet
  const footGeo = new THREE.BoxGeometry(1.45, 0.14, 0.32);
  const footL = new THREE.Mesh(footGeo, mats.castGraphite);
  footL.position.set(0, -1.02, 0.62);
  const footR = new THREE.Mesh(footGeo, mats.castGraphite);
  footR.position.set(0, -1.02, -0.62);
  housingGroup.add(footL, footR);
  tagExplode(housingGroup, [0, 0, 0]);
  root.add(housingGroup);

  // Top Terminal Junction Box
  const terminalBox = new THREE.Group();
  const boxBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.56), mats.castGraphite);
  const boxLid = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), mats.machinedAluminum);
  boxLid.position.y = 0.19;
  const specStrip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.08), mats.signalAccent);
  specStrip.position.set(0, 0.23, 0.18);
  terminalBox.add(boxBody, boxLid, specStrip);
  terminalBox.position.set(0.05, 1.12, 0);
  tagExplode(terminalBox, [0, 0.72, 0]);
  root.add(terminalBox);

  // Copper Stator Winding Core
  const statorCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.76, 1.15, 32, 1, true),
    mats.copperWinding
  );
  statorCore.rotation.z = Math.PI / 2;
  tagExplode(statorCore, [0, 0.52, 0.65]);
  root.add(statorCore);

  // Rotor + Keyed Drive Shaft
  const rotorGroup = new THREE.Group();
  const rotorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.05, 28), mats.machinedAluminum);
  rotorCore.rotation.z = Math.PI / 2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.85, 24), mats.chromeSteel);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.32;
  const keyway = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.06), mats.signalAccent);
  keyway.position.set(1.42, 0.16, 0);
  rotorGroup.add(rotorCore, shaft, keyway);
  tagExplode(rotorGroup, [0.95, 0, 0]);
  root.add(rotorGroup);

  // Drive-End Front Shield Flange
  const frontFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.92, 0.24, 36), mats.machinedAluminum);
  frontFlange.rotation.z = Math.PI / 2;
  frontFlange.position.x = 0.94;
  tagExplode(frontFlange, [1.35, 0, 0]);
  root.add(frontFlange);

  // Rear Fan Impeller
  const impeller = new THREE.Mesh(createExtrudedGearGeometry(10, 0.32, 0.72, 0.16, 0.16), mats.brassBronze);
  impeller.rotation.y = Math.PI / 2;
  impeller.position.x = -1.02;
  tagExplode(impeller, [-0.95, 0, 0]);
  root.add(impeller);

  // Rear Fan Cowl
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.94, 0.48, 36), mats.castGraphite);
  cowl.rotation.z = Math.PI / 2;
  cowl.position.x = -1.12;
  tagExplode(cowl, [-1.55, 0, 0]);
  root.add(cowl);

  root.rotation.set(0.16, -0.58, 0);
  return root;
}

/**
 * 3. External Hydraulic Gear Pump: Machined aluminum center block, twin meshing gears,
 * SAE-A 2-bolt front flange + shaft + Viton seal, rear cover, port bosses & tie bolts.
 */
function buildPumpAssembly(mats: MaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Center figure-8 style aluminum pump body
  const bodyGroup = new THREE.Group();
  const upperCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.96, 32), mats.machinedAluminum);
  upperCyl.rotation.x = Math.PI / 2;
  upperCyl.position.y = 0.36;
  const lowerCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.96, 32), mats.machinedAluminum);
  lowerCyl.rotation.x = Math.PI / 2;
  lowerCyl.position.y = -0.36;
  const portIn = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 20), mats.castGraphite);
  portIn.rotation.z = Math.PI / 2;
  portIn.position.set(-0.74, 0, 0);
  const portOut = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 20), mats.castGraphite);
  portOut.rotation.z = Math.PI / 2;
  portOut.position.set(0.74, 0, 0);
  bodyGroup.add(upperCyl, lowerCyl, portIn, portOut);
  tagExplode(bodyGroup, [0, 0, 0]);
  root.add(bodyGroup);

  // Drive Gear (Upper) + Input Shaft
  const driveGearGroup = new THREE.Group();
  const driveGear = new THREE.Mesh(createExtrudedGearGeometry(12, 0.36, 0.48, 0.58, 0.16), mats.chromeSteel);
  const driveShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.8, 24), mats.chromeSteel);
  driveShaft.rotation.x = Math.PI / 2;
  driveShaft.position.z = 0.42;
  driveGearGroup.add(driveGear, driveShaft);
  driveGearGroup.position.set(0, 0.36, 0);
  tagExplode(driveGearGroup, [0, 0.28, 0.85]);
  root.add(driveGearGroup);

  // Driven Idler Gear (Lower)
  const idlerGear = new THREE.Mesh(createExtrudedGearGeometry(12, 0.36, 0.48, 0.58, 0.15), mats.brassBronze);
  idlerGear.position.set(0, -0.36, 0);
  idlerGear.rotation.z = Math.PI / 12;
  tagExplode(idlerGear, [0, -0.28, -0.78]);
  root.add(idlerGear);

  // Viton Shaft Lip Seal
  const vitonSeal = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 14, 32), mats.signalAccent);
  vitonSeal.position.set(0, 0.36, 0.62);
  tagExplode(vitonSeal, [0, 0.36, 1.15]);
  root.add(vitonSeal);

  // Front SAE-A 2-Bolt Mounting Flange
  const frontFlange = new THREE.Group();
  const flangePlate = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.38, 0.2), mats.castGraphite);
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 28), mats.castGraphite);
  boss.rotation.x = Math.PI / 2;
  boss.position.set(0, 0.36, 0.12);
  frontFlange.add(flangePlate, boss);
  frontFlange.position.z = 0.58;
  tagExplode(frontFlange, [0, 0, 1.48]);
  root.add(frontFlange);

  // Rear Cover Plate + 4 Tie Bolts
  const rearCover = new THREE.Group();
  const coverPlate = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.88, 0.22), mats.castGraphite);
  rearCover.add(coverPlate);
  const boltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.26, 6);
  boltGeo.rotateX(Math.PI / 2);
  for (const [bx, by] of [
    [-0.5, 0.72],
    [0.5, 0.72],
    [-0.5, -0.72],
    [0.5, -0.72],
  ]) {
    const bolt = new THREE.Mesh(boltGeo, mats.chromeSteel);
    bolt.position.set(bx, by, -0.12);
    rearCover.add(bolt);
  }
  rearCover.position.z = -0.58;
  tagExplode(rearCover, [0, 0, -1.38]);
  root.add(rearCover);

  root.rotation.set(0.2, -0.55, 0);
  return root;
}

/**
 * 4. Worm Gearbox Reducer (NMRV050): Cubic ribbed aluminum housing, bronze worm wheel,
 * hardened steel worm shaft, IEC B5 input flange, and output hollow-bore end caps.
 */
function buildGearboxAssembly(mats: MaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Ribbed Cubic Aluminum Housing
  const housing = new THREE.Group();
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.48, 1.18), mats.machinedAluminum);
  cube.castShadow = true;
  housing.add(cube);
  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 1.24), mats.machinedAluminum);
    rib.position.y = i * 0.26;
    housing.add(rib);
  }
  tagExplode(housing, [0, 0, 0]);
  root.add(housing);

  // Bronze Worm Wheel + Hollow Output Bore
  const wormWheelGroup = new THREE.Group();
  const wheel = new THREE.Mesh(createExtrudedGearGeometry(20, 0.56, 0.68, 0.34, 0.32), mats.brassBronze);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.46, 28), mats.chromeSteel);
  sleeve.rotation.x = Math.PI / 2;
  wormWheelGroup.add(wheel, sleeve);
  wormWheelGroup.position.set(0, 0.16, 0);
  tagExplode(wormWheelGroup, [0, 0.2, 1.15]);
  root.add(wormWheelGroup);

  // Steel Worm Input Shaft (perpendicular below worm wheel)
  const wormShaftGroup = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.0, 20), mats.chromeSteel);
  shaft.rotation.z = Math.PI / 2;
  wormShaftGroup.add(shaft);
  for (let i = -3; i <= 3; i++) {
    const thread = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 12, 24), mats.chromeSteel);
    thread.rotation.y = Math.PI / 2;
    thread.position.x = i * 0.13;
    wormShaftGroup.add(thread);
  }
  wormShaftGroup.position.set(-0.2, -0.58, 0);
  tagExplode(wormShaftGroup, [-1.15, -0.25, 0]);
  root.add(wormShaftGroup);

  // IEC 71B5 Input Flange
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
  tagExplode(inputFlange, [-1.72, -0.25, 0]);
  root.add(inputFlange);

  // Front & Rear Output Caps
  const frontCap = new THREE.Mesh(createLatheRingGeometry(0.32, 0.62, 0.14, 0.03), mats.castGraphite);
  frontCap.position.set(0, 0.16, 0.66);
  tagExplode(frontCap, [0, 0.2, 1.72]);
  root.add(frontCap);

  const rearCap = new THREE.Mesh(createLatheRingGeometry(0.32, 0.62, 0.14, 0.03), mats.castGraphite);
  rearCap.position.set(0, 0.16, -0.66);
  tagExplode(rearCap, [0, 0.2, -1.25]);
  root.add(rearCap);

  root.rotation.set(0.22, -0.62, 0);
  return root;
}

export function buildIndustrialModel(kind: IndustrialModelKind): THREE.Group {
  const mats = createIndustrialMaterials();
  switch (kind) {
    case 'motor':
      return buildMotorAssembly(mats);
    case 'pump':
      return buildPumpAssembly(mats);
    case 'gearbox':
      return buildGearboxAssembly(mats);
    case 'bearing':
    default:
      return buildBearingAssembly(mats);
  }
}

export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    }
  });
}
