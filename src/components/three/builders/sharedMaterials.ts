import * as THREE from 'three';

export interface IndustrialMaterialPalette {
  chromeSteel: THREE.MeshPhysicalMaterial;
  stainlessSteel: THREE.MeshPhysicalMaterial;
  machinedAluminum: THREE.MeshStandardMaterial;
  anodizedDark: THREE.MeshStandardMaterial;
  castGraphite: THREE.MeshStandardMaterial;
  castIronSlate: THREE.MeshStandardMaterial;
  brassBronze: THREE.MeshStandardMaterial;
  copperWinding: THREE.MeshStandardMaterial;
  nbrSeal: THREE.MeshStandardMaterial;
  polyurethaneAmber: THREE.MeshStandardMaterial;
  industrialPolymer: THREE.MeshStandardMaterial;
  signalAccent: THREE.MeshStandardMaterial;
}

export function createIndustrialMaterials(): IndustrialMaterialPalette {
  return {
    chromeSteel: new THREE.MeshPhysicalMaterial({
      color: 0xd8dce2,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
    }),
    stainlessSteel: new THREE.MeshPhysicalMaterial({
      color: 0xc9d0d8,
      metalness: 0.9,
      roughness: 0.24,
      clearcoat: 0.2,
      clearcoatRoughness: 0.25,
    }),
    machinedAluminum: new THREE.MeshStandardMaterial({
      color: 0xbec5ce,
      metalness: 0.82,
      roughness: 0.32,
    }),
    anodizedDark: new THREE.MeshStandardMaterial({
      color: 0x1e222a,
      metalness: 0.68,
      roughness: 0.36,
    }),
    castGraphite: new THREE.MeshStandardMaterial({
      color: 0x242830,
      metalness: 0.42,
      roughness: 0.66,
    }),
    castIronSlate: new THREE.MeshStandardMaterial({
      color: 0x353b46,
      metalness: 0.48,
      roughness: 0.58,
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
      color: 0x15171b,
      metalness: 0.08,
      roughness: 0.82,
    }),
    polyurethaneAmber: new THREE.MeshStandardMaterial({
      color: 0xd98a2b,
      metalness: 0.05,
      roughness: 0.42,
    }),
    industrialPolymer: new THREE.MeshStandardMaterial({
      color: 0x2d323b,
      metalness: 0.12,
      roughness: 0.54,
    }),
    signalAccent: new THREE.MeshStandardMaterial({
      color: 0xb8f34a,
      metalness: 0.18,
      roughness: 0.42,
    }),
  };
}

/**
 * Tags an assembly sub-component with exploded-view offset and interactive
 * inspection metadata, propagating `partId` onto every child mesh for raycasting.
 */
export function tagAssemblyPart(
  obj: THREE.Object3D,
  partId: string,
  partLabel: string,
  partRole: string,
  partMaterial: string,
  offset: [number, number, number]
): void {
  obj.name = partId;
  obj.userData.partId = partId;
  obj.userData.partLabel = partLabel;
  obj.userData.partRole = partRole;
  obj.userData.partMaterial = partMaterial;
  obj.userData.basePosition = obj.position.clone();
  obj.userData.explodeOffset = new THREE.Vector3(offset[0], offset[1], offset[2]);

  obj.traverse((child) => {
    child.userData.partId = partId;
    child.userData.partLabel = partLabel;
    child.userData.partRole = partRole;
    child.userData.partMaterial = partMaterial;
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export function createLatheRingGeometry(
  innerR: number,
  outerR: number,
  width: number,
  bevel = 0.04,
  segments = 48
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
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.rotateX(Math.PI / 2);
  return geo;
}

export function createExtrudedGearGeometry(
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
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

/**
 * Builds a stepped helical gear stack where thin extruded gear slices rotate
 * progressively along Z to form authentic diagonal helical tooth flanks.
 */
export function createHelicalGearGroup(
  teeth: number,
  innerR: number,
  outerR: number,
  totalDepth: number,
  boreR: number,
  twistAngle: number,
  material: THREE.Material,
  slices = 7
): THREE.Group {
  const grp = new THREE.Group();
  const sliceDepth = totalDepth / slices;
  const sliceGeo = createExtrudedGearGeometry(teeth, innerR, outerR, sliceDepth * 0.96, boreR);
  for (let i = 0; i < slices; i++) {
    const t = slices > 1 ? i / (slices - 1) - 0.5 : 0;
    const mesh = new THREE.Mesh(sliceGeo, material);
    mesh.position.z = t * (totalDepth - sliceDepth);
    mesh.rotation.z = t * twistAngle;
    grp.add(mesh);
  }
  return grp;
}

/**
 * Builds a scalloped roller-chain sprocket profile with semicircular roller pockets.
 */
export function createSprocketGeometry(
  teeth: number,
  rootRadius: number,
  tipRadius: number,
  thickness: number,
  boreRadius: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const aPocketMid = a0 + step * 0.25;
    const aRise = a0 + step * 0.52;
    const aTip = a0 + step * 0.72;
    const aFall = a0 + step * 0.92;

    const sx = Math.cos(a0) * rootRadius;
    const sy = Math.sin(a0) * rootRadius;
    if (i === 0) shape.moveTo(sx, sy);
    else shape.lineTo(sx, sy);

    shape.quadraticCurveTo(
      Math.cos(aPocketMid) * (rootRadius * 0.92),
      Math.sin(aPocketMid) * (rootRadius * 0.92),
      Math.cos(aRise) * rootRadius,
      Math.sin(aRise) * rootRadius
    );
    shape.lineTo(Math.cos(aTip) * tipRadius, Math.sin(aTip) * tipRadius);
    shape.lineTo(Math.cos(aFall) * rootRadius, Math.sin(aFall) * rootRadius);
  }
  shape.closePath();

  if (boreRadius > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m && materials.add(m));
      } else if (mat) {
        materials.add(mat);
      }
      if (mesh.userData?.originalMaterial) {
        const orig = mesh.userData.originalMaterial as THREE.Material | THREE.Material[];
        if (Array.isArray(orig)) orig.forEach((m) => m && materials.add(m));
        else materials.add(orig);
      }
      if (mesh.userData?.highlightMaterial) {
        const hl = mesh.userData.highlightMaterial as THREE.Material | THREE.Material[];
        if (Array.isArray(hl)) hl.forEach((m) => m && materials.add(m));
        else materials.add(hl);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => {
    const std = m as THREE.MeshStandardMaterial;
    std.map?.dispose();
    std.normalMap?.dispose();
    std.roughnessMap?.dispose();
    std.metalnessMap?.dispose();
    m.dispose();
  });
}
