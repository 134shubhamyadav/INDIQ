import * as THREE from 'three';
import {
  createExtrudedGearGeometry,
  createIndustrialMaterials,
  createLatheRingGeometry,
  tagAssemblyPart,
  type IndustrialMaterialPalette,
} from './sharedMaterials';

/**
 * 12. Three-Phase Induction Motor
 */
function buildInductionMotor(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  const housing = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.65, 36), mats.castGraphite);
  barrel.rotation.z = Math.PI / 2;
  housing.add(barrel);
  const finGeo = new THREE.BoxGeometry(1.52, 0.055, 0.16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, mats.castGraphite);
    fin.position.set(0, Math.cos(a) * 0.95, Math.sin(a) * 0.95);
    fin.rotation.x = a;
    housing.add(fin);
  }
  const footGeo = new THREE.BoxGeometry(1.45, 0.14, 0.32);
  const fL = new THREE.Mesh(footGeo, mats.castGraphite);
  fL.position.set(0, -1.02, 0.62);
  const fR = new THREE.Mesh(footGeo, mats.castGraphite);
  fR.position.set(0, -1.02, -0.62);
  housing.add(fL, fR);
  tagAssemblyPart(housing, 'finned-frame', 'Finned Cast-Iron Stator Frame', 'Heat-dissipating IP55 enclosure & B3 feet', 'Cast Iron', [0, 0, 0]);
  root.add(housing);

  const terminalBox = new THREE.Group();
  terminalBox.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.56), mats.castGraphite));
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), mats.machinedAluminum);
  lid.position.y = 0.19;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.08), mats.signalAccent);
  strip.position.set(0, 0.23, 0.18);
  terminalBox.add(lid, strip);
  terminalBox.position.set(0.05, 1.12, 0);
  tagAssemblyPart(terminalBox, 'terminal-box', 'Top Terminal Junction Box', '3-phase U/V/W power wiring enclosure', 'Cast Iron / Aluminum', [0, 0.72, 0]);
  root.add(terminalBox);

  const statorMat = mats.copperWinding.clone();
  statorMat.side = THREE.DoubleSide;
  const statorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 1.15, 32, 1, true), statorMat);
  statorCore.rotation.z = Math.PI / 2;
  tagAssemblyPart(statorCore, 'copper-stator', 'Copper Stator Winding Core', 'Rotating magnetic field laminated core', 'Enameled Copper', [0, 0.52, 0.68]);
  root.add(statorCore);

  const rotor = new THREE.Group();
  const rCore = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.05, 28), mats.machinedAluminum);
  rCore.rotation.z = Math.PI / 2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.85, 24), mats.chromeSteel);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.32;
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.06), mats.signalAccent);
  key.position.set(1.42, 0.16, 0);
  rotor.add(rCore, shaft, key);
  tagAssemblyPart(rotor, 'rotor-shaft', 'Squirrel-Cage Rotor & Keyed Shaft', 'Torque-producing rotor on output shaft', 'Silicon Steel + Chrome Shaft', [0.95, 0, 0]);
  root.add(rotor);

  const frontFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.92, 0.24, 36), mats.machinedAluminum);
  frontFlange.rotation.z = Math.PI / 2;
  frontFlange.position.x = 0.94;
  tagAssemblyPart(frontFlange, 'drive-end-shield', 'Drive-End Bearing Shield', 'Centers front bearing and shaft seal', 'Cast Iron', [1.38, 0, 0]);
  root.add(frontFlange);

  const fanCowl = new THREE.Group();
  const impeller = new THREE.Mesh(createExtrudedGearGeometry(10, 0.32, 0.72, 0.16, 0.16), mats.brassBronze);
  impeller.rotation.y = Math.PI / 2;
  impeller.position.x = -0.96;
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.94, 0.48, 36), mats.castGraphite);
  cowl.rotation.z = Math.PI / 2;
  cowl.position.x = -1.14;
  fanCowl.add(impeller, cowl);
  tagAssemblyPart(fanCowl, 'cooling-fan', 'Rear Cooling Fan & Cowl', 'Forces airflow across radial stator fins', 'Aluminum / Sheet Steel', [-1.45, 0, 0]);
  root.add(fanCowl);

  root.rotation.set(0.16, -0.58, 0);
  return root;
}

/**
 * 13. Servo Motor: Square extruded anodized body, precision 4-bolt flange, PM rotor, optical encoder cap, dual circular MIL plugs.
 */
function buildServoMotor(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Square extruded anodized servo stator
  const stator = new THREE.Group();
  stator.add(new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.06, 1.06), mats.anodizedDark));
  for (const sy of [-0.46, 0.46]) {
    for (const sz of [-0.46, 0.46]) {
      const chamferRib = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 0.14), mats.castIronSlate);
      chamferRib.position.set(0, sy, sz);
      stator.add(chamferRib);
    }
  }
  const nameplate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.02, 0.44), mats.signalAccent);
  nameplate.position.set(0, 0.54, 0);
  stator.add(nameplate);
  tagAssemblyPart(stator, 'servo-stator', 'Square Extruded Servo Housing', 'Compact low-inertia laminated stator shell', 'Black Anodized Aluminum', [0, 0, 0]);
  root.add(stator);

  // Precision 4-bolt square front flange with pilot spigot
  const flange = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.24, 1.24), mats.machinedAluminum);
  const spigot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 32), mats.machinedAluminum);
  spigot.rotation.z = Math.PI / 2;
  spigot.position.x = 0.12;
  const boltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.22, 12);
  boltGeo.rotateZ(Math.PI / 2);
  for (const [by, bz] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]]) {
    const hole = new THREE.Mesh(boltGeo, mats.castGraphite);
    hole.position.set(0.02, by, bz);
    flange.add(hole);
  }
  flange.add(plate, spigot);
  flange.position.x = 0.86;
  tagAssemblyPart(flange, 'square-flange', 'Precision 4-Bolt Square Flange', 'Pilot spigot for planetary gearhead mounting', 'Machined Aluminum', [1.18, 0, 0]);
  root.add(flange);

  // Permanent-magnet rotor & keyed shaft
  const rotor = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.2, 24), mats.copperWinding);
  core.rotation.z = Math.PI / 2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.35, 22), mats.chromeSteel);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.52;
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.055), mats.signalAccent);
  key.position.set(1.42, 0.14, 0);
  rotor.add(core, shaft, key);
  tagAssemblyPart(rotor, 'pm-rotor', 'Permanent-Magnet Rotor & Shaft', 'High-torque NdFeB rotor with oil seal', 'Alloy Steel + Magnet Core', [0.75, 0.45, 0]);
  root.add(rotor);

  // Rear 17-bit optical encoder cap
  const encoder = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.98, 0.98), mats.castGraphite);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 28), mats.brassBronze);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = 0.28;
  encoder.add(cap, disc);
  encoder.position.x = -1.0;
  tagAssemblyPart(encoder, 'encoder-module', 'Rear 17-Bit Optical Encoder Cap', 'Closed-loop angular position feedback', 'Cast Aluminum Housing', [-1.2, 0, 0]);
  root.add(encoder);

  // Dual MIL circular power & feedback connectors on top rear
  const plugs = new THREE.Group();
  for (const [pz, h] of [[-0.24, 0.38], [0.24, 0.32]]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, h, 18), mats.stainlessSteel);
    base.position.set(-0.62, 0.68, pz);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 12), mats.chromeSteel);
    nut.position.set(-0.62, 0.84, pz);
    plugs.add(base, nut);
  }
  tagAssemblyPart(plugs, 'mil-connectors', 'Power & Encoder Connectors', 'IP65 shielded cable glands', 'Nickel-Plated Brass', [-0.45, 0.78, 0]);
  root.add(plugs);

  root.rotation.set(0.2, -0.56, 0);
  return root;
}

/**
 * 14. Stepper Motor: NEMA square laminated black-steel stack clamped between chamfered aluminum end-bells, 4 through-bolts, D-shaft.
 */
function buildStepperMotor(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Visible laminated black-oxide stator stack (10 stacked lamination wafers)
  const stack = new THREE.Group();
  const waferGeo = new THREE.BoxGeometry(0.08, 1.22, 1.22);
  for (let i = 0; i < 10; i++) {
    const w = new THREE.Mesh(waferGeo, i % 2 === 0 ? mats.anodizedDark : mats.castGraphite);
    w.position.x = -0.45 + i * 0.1;
    stack.add(w);
  }
  tagAssemblyPart(stack, 'laminated-stack', 'Laminated Steel Stator Stack', 'Multi-pole electromagnetic step core', 'Black-Oxide Silicon Steel', [0, 0, 0]);
  root.add(stack);

  // Front NEMA mounting end-bell
  const frontBell = new THREE.Group();
  frontBell.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.26, 1.26), mats.machinedAluminum));
  const pilot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 32), mats.machinedAluminum);
  pilot.rotation.z = Math.PI / 2;
  pilot.position.x = 0.16;
  frontBell.add(pilot);
  frontBell.position.x = 0.64;
  tagAssemblyPart(frontBell, 'front-bell', 'Front NEMA Mounting End-Bell', '4-corner threaded face with pilot boss', 'Die-Cast Aluminum', [1.15, 0, 0]);
  root.add(frontBell);

  // Rear end-bell & 4 corner through-bolts
  const rearBell = new THREE.Group();
  rearBell.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.26, 1.26), mats.machinedAluminum));
  const boltGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.56, 10);
  boltGeo.rotateZ(Math.PI / 2);
  for (const [by, bz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
    const b = new THREE.Mesh(boltGeo, mats.chromeSteel);
    b.position.set(0.68, by, bz);
    rearBell.add(b);
  }
  rearBell.position.x = -0.62;
  tagAssemblyPart(rearBell, 'rear-bell', 'Rear End-Bell & Through-Bolts', 'Clamps stator stack and rear bearing', 'Aluminum + Steel Bolts', [-1.15, 0, 0]);
  root.add(rearBell);

  // Toothed hybrid rotor & D-flat output shaft
  const rotor = new THREE.Group();
  const toothedCore = new THREE.Mesh(createExtrudedGearGeometry(24, 0.36, 0.42, 0.78, 0.12), mats.stainlessSteel);
  toothedCore.rotation.y = Math.PI / 2;
  const dShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.0, 20), mats.chromeSteel);
  dShaft.rotation.z = Math.PI / 2;
  dShaft.position.x = 0.42;
  const flatMarker = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.15), mats.signalAccent);
  flatMarker.position.set(1.18, 0.1, 0);
  rotor.add(toothedCore, dShaft, flatMarker);
  tagAssemblyPart(rotor, 'toothed-rotor', 'Toothed Hybrid Rotor & D-Shaft', '1.8° step-angle precision magnetic rotor', 'Hardened Steel', [0.55, 0.72, 0]);
  root.add(rotor);

  // Side 4-pin bipolar phase connector header
  const connector = new THREE.Group();
  connector.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.42), mats.industrialPolymer));
  for (let i = 0; i < 4; i++) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), mats.brassBronze);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(0, 0, -0.14 + i * 0.09);
    connector.add(pin);
  }
  connector.position.set(-0.46, 0.74, 0);
  tagAssemblyPart(connector, 'phase-connector', '4-Pin Bipolar Phase Header', 'A+/A-/B+/B- coil winding termination', 'Industrial Polymer + Brass', [-0.46, 0.72, 0]);
  root.add(connector);

  root.rotation.set(0.22, -0.54, 0);
  return root;
}

/**
 * 15. Hydraulic Gear Pump
 */
function buildHydraulicGearPump(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  const body = new THREE.Group();
  const uC = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.96, 32), mats.machinedAluminum);
  uC.rotation.x = Math.PI / 2;
  uC.position.y = 0.36;
  const lC = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.96, 32), mats.machinedAluminum);
  lC.rotation.x = Math.PI / 2;
  lC.position.y = -0.36;
  const pIn = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 20), mats.castGraphite);
  pIn.rotation.z = Math.PI / 2;
  pIn.position.set(-0.74, 0, 0);
  const pOut = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 20), mats.castGraphite);
  pOut.rotation.z = Math.PI / 2;
  pOut.position.set(0.74, 0, 0);
  body.add(uC, lC, pIn, pOut);
  tagAssemblyPart(body, 'figure8-body', 'Figure-8 Aluminum Center Body', 'High-pressure gear cavity with BSP ports', 'Extruded Aluminum Alloy', [0, 0, 0]);
  root.add(body);

  const driveGearGrp = new THREE.Group();
  driveGearGrp.add(new THREE.Mesh(createExtrudedGearGeometry(12, 0.36, 0.48, 0.58, 0.16), mats.chromeSteel));
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.8, 24), mats.chromeSteel);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.42;
  driveGearGrp.add(shaft);
  driveGearGrp.position.set(0, 0.36, 0);
  tagAssemblyPart(driveGearGrp, 'drive-gear', 'Drive Gear & Input Shaft', 'Primary meshing external spur gear', 'Case-Hardened Steel', [0, 0.3, 0.86]);
  root.add(driveGearGrp);

  const idlerGear = new THREE.Mesh(createExtrudedGearGeometry(12, 0.36, 0.48, 0.58, 0.15), mats.brassBronze);
  idlerGear.position.set(0, -0.36, 0);
  idlerGear.rotation.z = Math.PI / 12;
  tagAssemblyPart(idlerGear, 'idler-gear', 'Driven Idler Gear', 'Counter-rotating fluid displacement gear', 'Phosphor Bronze / Steel', [0, -0.3, -0.82]);
  root.add(idlerGear);

  const vitonSeal = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 14, 32), mats.signalAccent);
  vitonSeal.position.set(0, 0.36, 0.62);
  tagAssemblyPart(vitonSeal, 'viton-seal', 'High-Pressure Shaft Lip Seal', 'Prevents case-pressure oil blowout', 'FKM Viton', [0, 0.36, 1.18]);
  root.add(vitonSeal);

  const frontFlange = new THREE.Group();
  frontFlange.add(new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.38, 0.2), mats.castGraphite));
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 28), mats.castGraphite);
  boss.rotation.x = Math.PI / 2;
  boss.position.set(0, 0.36, 0.12);
  frontFlange.add(boss);
  frontFlange.position.z = 0.58;
  tagAssemblyPart(frontFlange, 'sae-flange', 'SAE-A 2-Bolt Front Flange', 'Bell-housing mounting interface', 'Cast Iron', [0, 0, 1.5]);
  root.add(frontFlange);

  const rearCover = new THREE.Group();
  rearCover.add(new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.88, 0.22), mats.castGraphite));
  const boltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.26, 6);
  boltGeo.rotateX(Math.PI / 2);
  for (const [bx, by] of [[-0.5, 0.72], [0.5, 0.72], [-0.5, -0.72], [0.5, -0.72]]) {
    const b = new THREE.Mesh(boltGeo, mats.chromeSteel);
    b.position.set(bx, by, -0.12);
    rearCover.add(b);
  }
  rearCover.position.z = -0.58;
  tagAssemblyPart(rearCover, 'rear-cover', 'Rear End Cover & Tie Bolts', 'Clamps pressure-balanced wear plates', 'Cast Iron + Steel Bolts', [0, 0, -1.4]);
  root.add(rearCover);

  root.rotation.set(0.2, -0.55, 0);
  return root;
}

/**
 * 16. Hydraulic Vane Pump: Cylindrical cast-iron barrel, elliptical cam ring, slotted rotor with 10 sliding radial vanes, port plates.
 */
function buildHydraulicVanePump(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Cast-iron cylindrical housing + foot bracket
  const housing = new THREE.Group();
  const barrel = new THREE.Mesh(createLatheRingGeometry(0.95, 1.15, 1.05, 0.04), mats.castIronSlate);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.2, 0.92), mats.castGraphite);
  foot.position.y = -1.12;
  const topPort = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 20), mats.castGraphite);
  topPort.position.y = 1.24;
  housing.add(barrel, foot, topPort);
  tagAssemblyPart(housing, 'vane-housing', 'Cast-Iron Pump Barrel & Foot', 'Foot-mounted pressure housing with ports', 'Ductile Cast Iron', [0, 0, -0.55]);
  root.add(housing);

  // Elliptical hardened cam ring (scaled Lathe ring)
  const camRing = new THREE.Mesh(createLatheRingGeometry(0.76, 0.94, 0.56, 0.025), mats.anodizedDark);
  camRing.scale.set(1.06, 0.88, 1);
  tagAssemblyPart(camRing, 'cam-ring', 'Elliptical Hardened Cam Ring', 'Creates dual suction/discharge chambers', 'Hardened Tool Steel', [0, 0.25, 0.35]);
  root.add(camRing);

  // Slotted rotor with 10 sliding radial steel vanes
  const rotorGrp = new THREE.Group();
  const rotorDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.52, 32), mats.chromeSteel);
  rotorDrum.rotation.x = Math.PI / 2;
  rotorGrp.add(rotorDrum);
  const vaneGeo = new THREE.BoxGeometry(0.32, 0.055, 0.5);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const vane = new THREE.Mesh(vaneGeo, i % 5 === 0 ? mats.signalAccent : mats.brassBronze);
    const rExtend = 0.58 + Math.abs(Math.cos(a)) * 0.1;
    vane.position.set(Math.cos(a) * rExtend, Math.sin(a) * rExtend, 0);
    vane.rotation.z = a;
    rotorGrp.add(vane);
  }
  tagAssemblyPart(rotorGrp, 'slotted-rotor', 'Slotted Rotor & Sliding Vanes', '10 radially sliding steel displacement vanes', 'Alloy Steel', [0, 0, 0.95]);
  root.add(rotorGrp);

  // Front & rear bronze pressure port plates
  const plates = new THREE.Group();
  const pF = new THREE.Mesh(createLatheRingGeometry(0.26, 0.88, 0.1, 0.015), mats.brassBronze);
  pF.position.z = 0.36;
  const pR = new THREE.Mesh(createLatheRingGeometry(0.26, 0.88, 0.1, 0.015), mats.brassBronze);
  pR.position.z = -0.36;
  plates.add(pF, pR);
  tagAssemblyPart(plates, 'port-plates', 'Front & Rear Side Port Plates', 'Balances axial hydraulic forces on rotor', 'Bronze-Faced Steel', [0, 0, -1.08]);
  root.add(plates);

  // Splined input shaft & front cover cap
  const frontCap = new THREE.Group();
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.22, 32), mats.castGraphite);
  cover.rotation.x = Math.PI / 2;
  cover.position.z = 0.62;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.35, 16), mats.chromeSteel);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.92;
  frontCap.add(cover, shaft);
  tagAssemblyPart(frontCap, 'input-shaft-cover', 'Splined Input Shaft & Front Cover', 'Transmits drive torque into vane cartridge', 'Chrome Steel + Cast Iron', [0, 0, 1.68]);
  root.add(frontCap);

  root.rotation.set(0.22, -0.58, 0);
  return root;
}

/**
 * 17. Centrifugal Pump: Spiral volute casing with axial suction & vertical discharge flange, curved-vane impeller, mechanical seal, bearing pedestal.
 */
function buildCentrifugalPump(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Spiral volute casing with axial suction & tangential top discharge flange
  const volute = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.34, 20, 42), mats.castIronSlate);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.56, 32), mats.castIronSlate);
  face.rotation.x = Math.PI / 2;
  const suctionNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.52, 24), mats.castIronSlate);
  suctionNozzle.rotation.x = Math.PI / 2;
  suctionNozzle.position.z = 0.45;
  const suctionFlange = new THREE.Mesh(createLatheRingGeometry(0.24, 0.54, 0.12, 0.02), mats.castGraphite);
  suctionFlange.position.z = 0.68;
  const dischargePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.76, 24), mats.castIronSlate);
  dischargePipe.position.set(0.62, 0.72, 0);
  const dischargeFlange = new THREE.Mesh(createLatheRingGeometry(0.18, 0.46, 0.12, 0.02), mats.castGraphite);
  dischargeFlange.rotation.x = Math.PI / 2;
  dischargeFlange.position.set(0.62, 1.12, 0);
  const accentCollar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.018, 10, 32), mats.signalAccent);
  accentCollar.rotation.x = Math.PI / 2;
  accentCollar.position.set(0.62, 1.14, 0);
  volute.add(shell, face, suctionNozzle, suctionFlange, dischargePipe, dischargeFlange, accentCollar);
  volute.position.z = 0.48;
  tagAssemblyPart(volute, 'volute-casing', 'Spiral Volute Casing & Flanges', 'Converts velocity head to discharge pressure', 'Cast Iron / SS304', [0, 0, 1.35]);
  root.add(volute);

  // Curved-vane closed impeller
  const impeller = new THREE.Group();
  const backShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.06, 32), mats.brassBronze);
  backShroud.rotation.x = Math.PI / 2;
  backShroud.position.z = -0.1;
  impeller.add(backShroud);
  const vaneGeo = new THREE.BoxGeometry(0.46, 0.05, 0.2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const v = new THREE.Mesh(vaneGeo, mats.brassBronze);
    v.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.02);
    v.rotation.z = a + 0.55;
    impeller.add(v);
  }
  const eyeRing = new THREE.Mesh(createLatheRingGeometry(0.24, 0.64, 0.06, 0.01), mats.stainlessSteel);
  eyeRing.position.z = 0.14;
  impeller.add(eyeRing);
  impeller.position.z = 0.35;
  tagAssemblyPart(impeller, 'radial-impeller', 'Curved-Vane Closed Impeller', 'Accelerates process fluid radially outward', 'SS304 / Bronze', [0, 0, 0.58]);
  root.add(impeller);

  // SiC / Carbon mechanical seal cartridge
  const mechSeal = new THREE.Group();
  mechSeal.add(new THREE.Mesh(createLatheRingGeometry(0.18, 0.32, 0.24, 0.02), mats.anodizedDark));
  const spring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 10, 28), mats.chromeSteel);
  spring.position.z = -0.14;
  const vitonRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 10, 28), mats.signalAccent);
  vitonRing.position.z = 0.12;
  mechSeal.add(spring, vitonRing);
  mechSeal.position.z = -0.05;
  tagAssemblyPart(mechSeal, 'mechanical-seal', 'SiC/Carbon Mechanical Seal', 'Dynamic shaft leak barrier behind impeller', 'SiC / Carbon / Viton', [0, 0.58, -0.05]);
  root.add(mechSeal);

  // Backplate & cast bearing pedestal frame
  const pedestal = new THREE.Group();
  const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.14, 32), mats.castGraphite);
  backplate.rotation.x = Math.PI / 2;
  backplate.position.z = -0.12;
  const bearingHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.15, 24), mats.castGraphite);
  bearingHousing.rotation.x = Math.PI / 2;
  bearingHousing.position.z = -0.78;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 0.96), mats.castGraphite);
  foot.position.set(0, -0.82, -0.75);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.55), mats.castGraphite);
  leg.position.set(0, -0.48, -0.75);
  pedestal.add(backplate, bearingHousing, foot, leg);
  tagAssemblyPart(pedestal, 'backplate-lantern', 'Backplate & Bearing Frame', 'Supports shaft bearings & mounting foot', 'Cast Iron', [0, -0.35, -0.9]);
  root.add(pedestal);

  // Stainless drive shaft & coupling key
  const shaftGrp = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.25, 22), mats.chromeSteel);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -0.72;
  shaftGrp.add(shaft);
  tagAssemblyPart(shaftGrp, 'pump-shaft', 'Stainless Drive Shaft & Key', 'Couples to electric motor via flexible coupling', 'SS316 / EN8 Steel', [0, 0, -1.6]);
  root.add(shaftGrp);

  root.rotation.set(0.2, -0.62, 0);
  return root;
}

/**
 * 18. Submersible Pump: Tall vertical stainless multistage column, perforated intake strainer, stacked impeller bowls, discharge head, cable guard.
 */
function buildSubmersiblePump(mats: IndustrialMaterialPalette): THREE.Group {
  const root = new THREE.Group();

  // Lower hermetic stainless motor shell
  const motorShell = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.35, 32), mats.stainlessSteel);
  const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.4, 0.16, 32), mats.castGraphite);
  bottomCap.position.y = -0.72;
  motorShell.add(body, bottomCap);
  motorShell.position.y = -0.95;
  tagAssemblyPart(motorShell, 'sub-motor-shell', 'Hermetic Stainless Motor Shell', 'Submerged water-cooled lower motor unit', 'SS304 Stainless Steel', [0, -0.95, 0]);
  root.add(motorShell);

  // Perforated intake strainer section
  const strainer = new THREE.Group();
  const coreTube = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.42, 24), mats.castGraphite);
  strainer.add(coreTube);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.04), mats.chromeSteel);
    rib.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
    rib.rotation.y = -a;
    strainer.add(rib);
  }
  strainer.position.y = -0.05;
  tagAssemblyPart(strainer, 'suction-strainer', 'Perforated Intake Strainer', 'Filters solids entering stage-1 suction', 'Perforated SS304', [0, -0.25, 0.55]);
  root.add(strainer);

  // 4-stage stacked impeller & diffuser bowls
  const bowls = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.24, 32), i % 2 === 0 ? mats.stainlessSteel : mats.machinedAluminum);
    bowl.position.y = 0.28 + i * 0.27;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.014, 8, 36), mats.castGraphite);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.4 + i * 0.27;
    bowls.add(bowl, band);
  }
  tagAssemblyPart(bowls, 'multistage-bowls', 'Stacked Impeller & Diffuser Bowls', '4-stage vertical head multiplication stack', 'SS304 / Noryl', [0, 0.42, 0]);
  root.add(bowls);

  // Top discharge head & check valve outlet
  const head = new THREE.Group();
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.46, 0.36, 28), mats.brassBronze);
  const outlet = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 20), mats.brassBronze);
  outlet.position.y = 0.28;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 10, 32), mats.signalAccent);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.16;
  head.add(neck, outlet, ring);
  head.position.y = 1.46;
  tagAssemblyPart(head, 'discharge-head', 'Top Discharge Head & Check Valve', 'Threaded outlet preventing backflow spin', 'Cast SS304 / Brass', [0, 1.15, 0]);
  root.add(head);

  // Side flat submersible cable guard channel
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.22), mats.anodizedDark);
  guard.position.set(0.51, 0.15, 0);
  tagAssemblyPart(guard, 'cable-guard', 'Flat Submersible Cable Guard', 'Protects waterproof power drop lead', 'SS304 Channel', [0.78, 0.1, 0]);
  root.add(guard);

  root.rotation.set(0.18, -0.5, 0.08);
  return root;
}

export function buildMotorPumpModel(id: string): THREE.Group {
  const mats = createIndustrialMaterials();
  switch (id) {
    case 'servo-motor':
      return buildServoMotor(mats);
    case 'stepper-motor':
      return buildStepperMotor(mats);
    case 'hydraulic-gear-pump':
      return buildHydraulicGearPump(mats);
    case 'hydraulic-vane-pump':
      return buildHydraulicVanePump(mats);
    case 'centrifugal-pump':
      return buildCentrifugalPump(mats);
    case 'submersible-pump':
      return buildSubmersiblePump(mats);
    case 'three-phase-induction-motor':
    default:
      return buildInductionMotor(mats);
  }
}
