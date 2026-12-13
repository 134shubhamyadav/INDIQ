import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Info,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  disposeObject3D,
  getIndustrialModelMeta,
  INDUSTRIAL_MODEL_SPECS,
  loadIndustrialModel,
  resolveIndustrialModelId,
  type IndustrialModelId,
  type IndustrialModelKind,
} from './industrialModels';

export interface Industrial3DCanvasProps {
  model: IndustrialModelKind;
  onChangeModel?: (model: IndustrialModelKind) => void;
  allowModelSwitch?: boolean;
  darkMode?: boolean;
  heightClass?: string;
  compact?: boolean;
  autoRotate?: boolean;
  heroShowcase?: boolean;
  selectedPartId?: string | null;
  onSelectPart?: (partId: string | null) => void;
}

interface ProjectedLabel {
  id: string;
  label: string;
  x: number;
  y: number;
  visible: boolean;
}

const QUICK_SWITCH_MODELS: Array<{ id: IndustrialModelId; short: string }> = [
  { id: 'deep-groove-ball-bearing', short: 'Bearing' },
  { id: 'three-phase-induction-motor', short: 'Motor' },
  { id: 'hydraulic-gear-pump', short: 'Pump' },
  { id: 'worm-gearbox', short: 'Gearbox' },
];

function detectWebGLSupport(): { ok: boolean; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { ok: false, isSoftwareGl: false };
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererStr);
    // Immediately release the probe context so browser WebGL context slots are never leaked
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { ok: true, isSoftwareGl };
  } catch {
    return { ok: false, isSoftwareGl: false };
  }
}

function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export default function Industrial3DCanvas({
  model,
  onChangeModel,
  allowModelSwitch = true,
  darkMode = true,
  heightClass = 'h-[420px] sm:h-[480px]',
  compact = false,
  autoRotate = false,
  heroShowcase = false,
  selectedPartId: controlledPartId,
  onSelectPart,
}: Industrial3DCanvasProps) {
  const canonicalId = resolveIndustrialModelId(model);
  const meta = useMemo(() => getIndustrialModelMeta(canonicalId), [canonicalId]);
  const spec = INDUSTRIAL_MODEL_SPECS[canonicalId];

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglState] = useState(() => detectWebGLSupport());
  const [webglFailed, setWebglFailed] = useState(!webglState.ok);
  const [loadingModel, setLoadingModel] = useState(true);
  const [explodeTarget, setExplodeTarget] = useState(0);
  const [dockOpen, setDockOpen] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [internalSelectedPartId, setInternalSelectedPartId] = useState<string | null>(null);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === wrapperRef.current));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'h') {
        setHudHidden((prev) => !prev);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && wrapperRef.current?.requestFullscreen) {
        await wrapperRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside some sandboxed iframes
    }
  };

  const selectedPartId =
    controlledPartId !== undefined ? controlledPartId : internalSelectedPartId;

  const setSelectedPart = (next: string | null) => {
    if (onSelectPart) onSelectPart(next);
    if (controlledPartId === undefined) setInternalSelectedPartId(next);
  };

  const explodeTargetRef = useRef(0);
  const canonicalIdRef = useRef<IndustrialModelId>(canonicalId);
  const selectedPartRef = useRef<string | null>(selectedPartId);
  const showLabelsRef = useRef(showLabels);
  const darkModeRef = useRef(darkMode);
  const heroShowcaseRef = useRef(heroShowcase);
  const autoRotateActiveRef = useRef(autoRotate && !webglState.isSoftwareGl);

  const requestRenderRef = useRef<() => void>(() => {});
  const resetViewRef = useRef<() => void>(() => {});
  const zoomFnRef = useRef<(factor: number) => void>(() => {});
  const swapModelFnRef = useRef<((next: IndustrialModelId) => void) | null>(null);
  const highlightPartFnRef = useRef<((partId: string | null) => void) | null>(null);
  const updateThemeFnRef = useRef<((isDark: boolean, isHero: boolean) => void) | null>(null);

  useEffect(() => {
    explodeTargetRef.current = explodeTarget;
    requestRenderRef.current();
  }, [explodeTarget]);

  useEffect(() => {
    selectedPartRef.current = selectedPartId;
    highlightPartFnRef.current?.(selectedPartId);
    requestRenderRef.current();
  }, [selectedPartId]);

  useEffect(() => {
    showLabelsRef.current = showLabels;
    requestRenderRef.current();
  }, [showLabels]);

  useEffect(() => {
    darkModeRef.current = darkMode;
    heroShowcaseRef.current = heroShowcase;
    updateThemeFnRef.current?.(darkMode, heroShowcase);
    requestRenderRef.current();
  }, [darkMode, heroShowcase]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    autoRotateActiveRef.current = autoRotate && !webglState.isSoftwareGl && !prefersReduced;
    requestRenderRef.current();
  }, [autoRotate, webglState.isSoftwareGl]);

  useEffect(() => {
    canonicalIdRef.current = canonicalId;
    setExplodeTarget(0);
    explodeTargetRef.current = 0;
    setSelectedPart(null);
    swapModelFnRef.current?.(canonicalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canonicalId]);

  useEffect(() => {
    if (webglFailed) return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !webglState.isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dpr = webglState.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !webglState.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const initialDark = darkModeRef.current || heroShowcaseRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(heroShowcaseRef.current ? 0x0c0c0c : initialDark ? 0x09090b : 0xf0f0ec);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    const defaultCamPos = new THREE.Vector3(3.15, 2.05, 4.35);
    camera.position.copy(defaultCamPos);

    // Subtle procedural studio IBL via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = initialDark ? 0.68 : 0.9;

    // 3-point industrial studio lighting
    const hemi = new THREE.HemisphereLight(0xf4f4f2, 0x18181b, initialDark ? 0.48 : 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(5, 7, 5);
    if (!webglState.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xb8f34a, initialDark ? 0.55 : 0.25);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xa1a1aa, 0.62);
    fillLight.position.set(0, -4, 4);
    scene.add(fillLight);

    // Calibrated drafting floor + dynamic grounded contact shadow
    const floorGroup = new THREE.Group();
    floorGroup.position.y = -1.42;
    scene.add(floorGroup);

    const makeFloorGrid = (isDark: boolean, isHero: boolean) =>
      new THREE.GridHelper(
        8,
        16,
        isHero ? 0x262932 : isDark ? 0x27272a : 0xd4d4d8,
        isHero ? 0x15171c : isDark ? 0x18181b : 0xe4e4e7
      );

    let grid = makeFloorGrid(initialDark, heroShowcaseRef.current);
    floorGroup.add(grid);

    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(3.4, 3.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined,
      color: 0x000000,
      transparent: true,
      opacity: initialDark ? 0.62 : 0.34,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.008;
    if (shadowTex) {
      floorGroup.add(contactShadow);
    }

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !webglState.isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 9.0;
    controls.target.set(0, 0, 0);

    let activeGroup: THREE.Group | null = null;
    let loadSeq = 0;
    let currentExplode = 0;
    let rafId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    updateThemeFnRef.current = (isDark: boolean, isHero: boolean) => {
      const effectiveDark = isDark || isHero;
      scene.background = new THREE.Color(isHero ? 0x0c0c0c : effectiveDark ? 0x09090b : 0xf0f0ec);
      scene.environmentIntensity = effectiveDark ? 0.68 : 0.9;
      hemi.intensity = effectiveDark ? 0.48 : 0.72;
      rimLight.intensity = effectiveDark ? 0.55 : 0.25;
      shadowMat.opacity = effectiveDark ? 0.62 : 0.34;

      // Swap lightweight grid colors without tearing down the WebGL context
      floorGroup.remove(grid);
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) {
        grid.material.forEach((m) => m.dispose());
      } else {
        grid.material.dispose();
      }
      grid = makeFloorGrid(effectiveDark, isHero);
      floorGroup.add(grid);
    };

    const applyPartHighlight = (targetPartId: string | null) => {
      if (!activeGroup) return;
      activeGroup.traverse((node) => {
        if (!(node as THREE.Mesh).isMesh) return;
        const mesh = node as THREE.Mesh;
        if (!mesh.userData.originalMaterial) {
          mesh.userData.originalMaterial = mesh.material;
        }
        const orig = mesh.userData.originalMaterial as THREE.Material;
        const isMatch = Boolean(targetPartId && mesh.userData.partId === targetPartId);

        if (isMatch) {
          if (!mesh.userData.highlightMaterial) {
            const cloned = orig.clone();
            if ('emissive' in cloned) {
              (cloned as THREE.MeshStandardMaterial).emissive = new THREE.Color(0xb8f34a);
              (cloned as THREE.MeshStandardMaterial).emissiveIntensity = 0.28;
            }
            mesh.userData.highlightMaterial = cloned;
          }
          mesh.material = mesh.userData.highlightMaterial;
        } else {
          mesh.material = orig;
        }
      });
    };
    highlightPartFnRef.current = applyPartHighlight;

    const fitCameraToGroup = (group: THREE.Group) => {
      // Scale FIRST, then center in world space so asymmetric models never drift off-axis or clip the floor
      stageGroup.rotation.set(0, 0, 0);
      group.position.set(0, 0, 0);
      group.scale.setScalar(1);
      group.updateMatrixWorld(true);

      const rawBox = new THREE.Box3().setFromObject(group);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 1.8);
      const scale = 2.65 / maxDim;
      group.scale.setScalar(scale);
      group.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(group);
      const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
      group.position.sub(scaledCenter);
      group.updateMatrixWorld(true);

      const groundedBox = new THREE.Box3().setFromObject(group);
      const groundedSize = groundedBox.getSize(new THREE.Vector3());
      floorGroup.position.y = groundedBox.min.y - 0.08;
      const footprint = Math.max(groundedSize.x, groundedSize.z, 1.4) * 1.18;
      contactShadow.scale.set(footprint / 3.4, footprint / 3.4, 1);

      camera.position.copy(defaultCamPos);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    const projectPartLabels = () => {
      if (!activeGroup || (!showLabelsRef.current && !selectedPartRef.current)) {
        setProjectedLabels((prev) => (prev.length > 0 ? [] : prev));
        return;
      }

      const w = renderer.domElement.clientWidth || 1;
      const h = renderer.domElement.clientHeight || 1;
      const nextLabels: ProjectedLabel[] = [];
      const tempVec = new THREE.Vector3();
      const box = new THREE.Box3();

      for (const child of activeGroup.children) {
        const partId = child.userData?.partId as string | undefined;
        const partLabel = child.userData?.partLabel as string | undefined;
        if (!partId || !partLabel) continue;

        if (!showLabelsRef.current && selectedPartRef.current !== partId) continue;

        box.setFromObject(child);
        if (box.isEmpty()) continue;
        box.getCenter(tempVec);
        tempVec.project(camera);

        const visible = tempVec.z >= -1 && tempVec.z <= 1;
        const x = (tempVec.x * 0.5 + 0.5) * w;
        const y = (-tempVec.y * 0.5 + 0.5) * h;

        nextLabels.push({
          id: partId,
          label: partLabel,
          x: Math.max(44, Math.min(w - 44, x)),
          y: Math.max(40, Math.min(h - 54, y)),
          visible,
        });
      }

      setProjectedLabels(nextLabels);
    };

    const loadAndMountModel = async (nextId: IndustrialModelId) => {
      const token = ++loadSeq;
      setLoadingModel(true);
      try {
        const built = await loadIndustrialModel(nextId);
        if (disposed || token !== loadSeq) {
          disposeObject3D(built);
          return;
        }
        if (activeGroup) {
          stageGroup.remove(activeGroup);
          disposeObject3D(activeGroup);
        }
        activeGroup = built;
        currentExplode = 0;
        stageGroup.add(activeGroup);
        fitCameraToGroup(activeGroup);
        applyPartHighlight(selectedPartRef.current);
        setLoadingModel(false);
        requestRender();
      } catch {
        if (!disposed && token === loadSeq) {
          setLoadingModel(false);
        }
      }
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const nextExplode = THREE.MathUtils.damp(currentExplode, explodeTargetRef.current, 6.5, dt);
      const explodeDelta = Math.abs(nextExplode - currentExplode);
      currentExplode = nextExplode;

      if (activeGroup) {
        activeGroup.children.forEach((child) => {
          const base = child.userData.basePosition as THREE.Vector3 | undefined;
          const offset = child.userData.explodeOffset as THREE.Vector3 | undefined;
          if (base && offset) {
            child.position.copy(base).addScaledVector(offset, currentExplode);
          }
        });
      }

      const shouldAutoRotate = autoRotateActiveRef.current && Boolean(activeGroup);
      if (shouldAutoRotate) {
        stageGroup.rotation.y += dt * 0.28;
      }

      const controlsChanged = controls.update();
      renderer.render(scene, camera);
      projectPartLabels();

      const stillSettling =
        shouldAutoRotate ||
        explodeDelta > 0.0005 ||
        Math.abs(currentExplode - explodeTargetRef.current) > 0.002 ||
        controlsChanged;

      if (stillSettling) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const requestRender = () => {
      if (disposed || rafId !== 0) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };
    requestRenderRef.current = requestRender;

    resetViewRef.current = () => {
      stageGroup.rotation.set(0, 0, 0);
      camera.position.copy(defaultCamPos);
      controls.target.set(0, 0, 0);
      controls.update();
      requestRender();
    };

    zoomFnRef.current = (factor: number) => {
      autoRotateActiveRef.current = false;
      const offset = camera.position.clone().sub(controls.target);
      const nextDist = THREE.MathUtils.clamp(
        offset.length() * factor,
        controls.minDistance,
        controls.maxDistance
      );
      offset.setLength(nextDist);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      requestRender();
    };

    swapModelFnRef.current = (nextId: IndustrialModelId) => {
      void loadAndMountModel(nextId);
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!activeGroup) return;
      const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moveDist > 6) return; // Dragged orbit, not a click

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(activeGroup.children, true);
      if (hits.length > 0) {
        const hitPartId = hits[0].object.userData?.partId as string | undefined;
        if (hitPartId) {
          autoRotateActiveRef.current = false;
          setSelectedPart(selectedPartRef.current === hitPartId ? null : hitPartId);
          return;
        }
      }
      setSelectedPart(null);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onControlStart = () => {
      // Never fight user drag — pause auto-rotate immediately upon first interaction
      autoRotateActiveRef.current = false;
    };
    const onControlChange = () => requestRender();
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    let resizeRafId = 0;
    let lastObservedW = Math.max(1, Math.floor(container.clientWidth));
    let lastObservedH = Math.max(1, Math.floor(container.clientHeight));

    const resizeObserver = new ResizeObserver((entries) => {
      const lastEntry = entries[entries.length - 1];
      if (!lastEntry) return;
      const w = Math.max(1, Math.floor(lastEntry.contentRect.width));
      const h = Math.max(1, Math.floor(lastEntry.contentRect.height));
      if (w === lastObservedW && h === lastObservedH) return;
      lastObservedW = w;
      lastObservedH = h;

      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = 0;
        if (disposed) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      });
    });
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    void loadAndMountModel(canonicalIdRef.current);

    return () => {
      disposed = true;
      loadSeq += 1;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (activeGroup) disposeObject3D(activeGroup);
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) grid.material.forEach((m) => m.dispose());
      else grid.material.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex?.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      swapModelFnRef.current = null;
      highlightPartFnRef.current = null;
      updateThemeFnRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglFailed, webglState.isSoftwareGl]);

  const activePartMeta = useMemo(
    () => meta.parts.find((p) => p.id === selectedPartId) ?? null,
    [meta.parts, selectedPartId]
  );

  // Static fallback if WebGL is unavailable or context was lost
  if (webglFailed) {
    return (
      <div
        className={`relative w-full ${heightClass} rounded-lg overflow-hidden border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-[#09090B] text-[#F4F4F2] flex flex-col justify-between p-5`}
      >
        <img
          src={spec.fallbackImage}
          alt={meta.name}
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] text-[#B8F34A]">
              {meta.visualModelCode} · {meta.familyLabel.toUpperCase()}
            </div>
            <div className="text-base font-semibold mt-0.5">{meta.name}</div>
          </div>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-[#F4F4F2]/20 bg-[#09090B]/80">
            STATIC FALLBACK
          </span>
        </div>

        <div className="relative z-10 space-y-2 bg-[#09090B]/85 border border-[#F4F4F2]/12 rounded-md p-3">
          <div className="font-mono text-[10px] text-[#A1A1AA]">
            ASSEMBLY SUB-COMPONENTS ({meta.parts.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {meta.parts.map((p) => (
              <span
                key={p.id}
                className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#18181B] border border-[#F4F4F2]/12 text-[#F4F4F2]"
              >
                {p.label}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-[#A1A1AA] leading-snug">{meta.proceduralDisclaimer}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full ${isFullscreen ? 'h-screen rounded-none' : `${heightClass} rounded-lg`} overflow-hidden border ${
        heroShowcase
          ? 'border-[#F4F4F2]/12 bg-[#0C0C0C]'
          : darkMode
            ? 'border-[#F4F4F2]/14 bg-[#09090B]'
            : 'border-[#09090B]/15 bg-[#F0F0EC]'
      }`}
    >
      {/* 3D Canvas Mount */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 3D procedural model of ${meta.name}. Click any component to inspect or drag to orbit.`}
      />

      {/* Lazy chunk loading indicator */}
      {loadingModel && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#09090B]/60">
          <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-[#111114] border border-[#F4F4F2]/15 text-[#F4F4F2] font-mono text-xs">
            <Loader2 className="w-3.5 h-3.5 text-[#B8F34A] animate-spin" />
            <span>Loading {meta.visualModelCode} geometry...</span>
          </div>
        </div>
      )}

      {/* Projected 3D Callout Labels (no backdrop-filter over WebGL) */}
      {!hudHidden && projectedLabels.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {projectedLabels.map((lbl) => {
            if (!lbl.visible) return null;
            const isSel = selectedPartId === lbl.id;
            return (
              <button
                key={lbl.id}
                type="button"
                onClick={() => setSelectedPart(isSel ? null : lbl.id)}
                style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
                className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded font-mono text-[10px] whitespace-nowrap border transition-colors cursor-pointer ${
                  isSel
                    ? 'bg-[#B8F34A] text-[#09090B] border-[#09090B] font-semibold z-20'
                    : 'bg-[#09090B]/92 text-[#F4F4F2] border-[#F4F4F2]/25 hover:border-[#B8F34A]'
                }`}
              >
                {lbl.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal Show HUD button when HUD is hidden via H shortcut */}
      {hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#09090B]/90 border border-[#F4F4F2]/20 text-[#F4F4F2] hover:border-[#B8F34A] font-mono text-[10px] cursor-pointer"
          title="Show 3D HUD controls (H)"
        >
          <Eye className="w-3.5 h-3.5 text-[#B8F34A]" />
          <span>Show HUD (H)</span>
        </button>
      )}

      {/* Minimal Top-Left Model Metadata */}
      {!hudHidden && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-[60%]">
          <div className="inline-flex flex-col gap-0.5 px-3 py-2 rounded-md bg-[#09090B]/90 border border-[#F4F4F2]/14 text-[#F4F4F2]">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-wider text-[#B8F34A]">
              <span>{meta.visualModelCode}</span>
              <span className="text-[#A1A1AA]">· {meta.parts.length} PARTS</span>
            </div>
            <div className="text-xs sm:text-sm font-semibold leading-tight truncate">{meta.name}</div>
            {!compact && (
              <div className="font-mono text-[10px] text-[#A1A1AA] truncate">
                Drag to orbit · Click any component · Press H to hide HUD
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top-Right Compact Zoom, Label, HUD, Fullscreen & Reset Controls */}
      {!hudHidden && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md border font-mono text-[10px] transition-colors cursor-pointer ${
              showLabels
                ? 'bg-[#B8F34A] text-[#09090B] border-[#B8F34A] font-semibold'
                : 'bg-[#09090B]/90 border-[#F4F4F2]/16 text-[#F4F4F2] hover:border-[#B8F34A]'
            }`}
            title="Toggle 3D component labels"
          >
            <Tag className="w-3 h-3" />
            {!compact && <span>Labels</span>}
          </button>
          <button
            type="button"
            onClick={() => zoomFnRef.current(0.84)}
            className="p-1.5 rounded-md bg-[#09090B]/90 border border-[#F4F4F2]/16 text-[#F4F4F2] hover:border-[#B8F34A] transition-colors cursor-pointer"
            title="Zoom in"
            aria-label="Zoom in 3D view"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomFnRef.current(1.2)}
            className="p-1.5 rounded-md bg-[#09090B]/90 border border-[#F4F4F2]/16 text-[#F4F4F2] hover:border-[#B8F34A] transition-colors cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out 3D view"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setHudHidden(true)}
            className="p-1.5 rounded-md bg-[#09090B]/90 border border-[#F4F4F2]/16 text-[#F4F4F2] hover:border-[#B8F34A] transition-colors cursor-pointer"
            title="Hide HUD overlays (H)"
            aria-label="Hide 3D HUD overlays"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="p-1.5 rounded-md bg-[#09090B]/90 border border-[#F4F4F2]/16 text-[#F4F4F2] hover:border-[#B8F34A] transition-colors cursor-pointer"
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen 3D inspection'}
            aria-label={isFullscreen ? 'Exit fullscreen 3D view' : 'Enter fullscreen 3D view'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setExplodeTarget(0);
              setSelectedPart(null);
              resetViewRef.current();
            }}
            className="p-1.5 rounded-md bg-[#09090B]/90 border border-[#F4F4F2]/16 text-[#F4F4F2] hover:border-[#B8F34A] transition-colors cursor-pointer"
            title="Reset camera and reassemble"
            aria-label="Reset 3D camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Selected Component Inspection Readout Banner */}
      {!hudHidden && activePartMeta && (
        <div className="absolute bottom-14 left-3 right-3 z-10 flex items-center justify-between gap-3 px-3 py-2 rounded-md bg-[#09090B]/95 border border-[#B8F34A]/60 text-[#F4F4F2]">
          <div className="min-w-0">
            <div className="font-mono text-[10px] text-[#B8F34A] uppercase tracking-wider">
              INSPECTING SUB-COMPONENT · {activePartMeta.material}
            </div>
            <div className="text-xs font-semibold truncate">{activePartMeta.label}</div>
            <div className="text-[11px] text-[#A1A1AA] truncate">{activePartMeta.role}</div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedPart(null)}
            className="shrink-0 font-mono text-[10px] px-2 py-1 rounded border border-[#F4F4F2]/20 text-[#A1A1AA] hover:text-[#F4F4F2] cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {/* Collapsible Bottom Inspection Controls Dock */}
      {!hudHidden && (
        <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col items-end gap-2 pointer-events-none">
          {dockOpen && (
            <div className="pointer-events-auto w-full rounded-md bg-[#09090B]/96 border border-[#F4F4F2]/18 p-3 text-[#F4F4F2] space-y-2.5">
              {allowModelSwitch && onChangeModel && (
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_SWITCH_MODELS.map((item) => {
                    const active = canonicalId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangeModel(item.id)}
                        className={`px-2.5 py-1 rounded font-mono text-[11px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#B8F34A] text-[#09090B] font-semibold'
                            : 'bg-[#18181B] text-[#A1A1AA] hover:text-[#F4F4F2] border border-[#F4F4F2]/10'
                        }`}
                      >
                        {item.short}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Exploded assembly slider */}
              <div className="flex items-center gap-3">
                <label
                  htmlFor={`explode-${canonicalId}`}
                  className="font-mono text-[11px] text-[#A1A1AA] shrink-0"
                >
                  EXPLODE
                </label>
                <input
                  id={`explode-${canonicalId}`}
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={explodeTarget}
                  onChange={(e) => setExplodeTarget(Number(e.target.value))}
                  className="flex-1 accent-[#B8F34A] cursor-pointer"
                />
                <span className="font-mono text-[11px] tabular-nums text-[#F4F4F2] w-9 text-right">
                  {Math.round(explodeTarget * 100)}%
                </span>
              </div>

              {/* Interactive sub-component picker pills */}
              <div className="flex flex-wrap gap-1">
                {meta.parts.map((part) => {
                  const isSel = selectedPartId === part.id;
                  return (
                    <button
                      key={part.id}
                      type="button"
                      onClick={() => setSelectedPart(isSel ? null : part.id)}
                      className={`px-2 py-0.5 rounded font-mono text-[10px] border transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-[#B8F34A] text-[#09090B] border-[#B8F34A] font-semibold'
                          : 'bg-[#18181B] text-[#A1A1AA] border-[#F4F4F2]/12 hover:text-[#F4F4F2]'
                      }`}
                    >
                      {part.label}
                    </button>
                  );
                })}
              </div>

              {/* Honest non-OEM visual disclaimer */}
              <div className="flex items-start gap-1.5 pt-1 border-t border-[#F4F4F2]/10 text-[10px] text-[#A1A1AA]">
                <Info className="w-3 h-3 shrink-0 mt-0.5 text-[#B8F34A]" />
                <span>{meta.proceduralDisclaimer}</span>
              </div>
            </div>
          )}

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setExplodeTarget((prev) => (prev > 0.2 ? 0 : 0.85))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-mono text-[11px] border transition-colors cursor-pointer ${
                explodeTarget > 0.2
                  ? 'bg-[#B8F34A] text-[#09090B] border-[#B8F34A] font-semibold'
                  : 'bg-[#09090B]/92 text-[#F4F4F2] border-[#F4F4F2]/16 hover:border-[#B8F34A]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{explodeTarget > 0.2 ? 'Assemble' : 'Explode'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#09090B]/92 border border-[#F4F4F2]/16 text-[#F4F4F2] hover:border-[#B8F34A] font-mono text-[11px] transition-colors cursor-pointer"
            >
              <span>Inspect ({meta.parts.length})</span>
              {dockOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
