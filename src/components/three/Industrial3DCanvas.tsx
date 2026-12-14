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

// Reusable module-scope math helpers (zero GC inside render loop)
const _projVec = new THREE.Vector3();
const _projBox = new THREE.Box3();
const _fitBox = new THREE.Box3();
const _fitSize = new THREE.Vector3();
const _fitCenter = new THREE.Vector3();
const _fitSphere = new THREE.Sphere();
const _zoomOffset = new THREE.Vector3();

function detectWebGLSupport(): { ok: boolean; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { ok: false, isSoftwareGl: false };
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa/i.test(rendererStr);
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
  grad.addColorStop(0, 'rgba(9, 9, 11, 0.42)');
  grad.addColorStop(0.55, 'rgba(9, 9, 11, 0.14)');
  grad.addColorStop(1, 'rgba(9, 9, 11, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function labelsMateriallyChanged(prev: ProjectedLabel[], next: ProjectedLabel[]): boolean {
  if (prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i++) {
    const a = prev[i];
    const b = next[i];
    if (
      a.id !== b.id ||
      a.visible !== b.visible ||
      Math.abs(a.x - b.x) >= 2 ||
      Math.abs(a.y - b.y) >= 2
    ) {
      return true;
    }
  }
  return false;
}

export default function Industrial3DCanvas({
  model,
  onChangeModel,
  allowModelSwitch = true,
  darkMode = false,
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
  const [contextRestoring, setContextRestoring] = useState(false);
  const [loadingModel, setLoadingModel] = useState(true);
  const [explodeTarget, setExplodeTarget] = useState(0);
  const [dockOpen, setDockOpen] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [internalSelectedPartId, setInternalSelectedPartId] = useState<string | null>(null);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  const lastProjectedRef = useRef<ProjectedLabel[]>([]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === wrapperRef.current));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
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
  const cameraPresetRef = useRef<(preset: 'iso' | 'front' | 'top') => void>(() => {});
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
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    // Cap DPR to 1.5 (1 on software GL) and disable real-time shadow maps to keep laptops cool and responsive.
    const dpr = webglState.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false;

    const width = Math.max(1, container.clientWidth || 520);
    const height = Math.max(1, container.clientHeight || 420);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const isDarkTheme = darkModeRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDarkTheme ? 0x09090b : 0xf4f4f2);

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    const defaultCamPos = new THREE.Vector3(3.2, 2.05, 4.45);
    camera.position.copy(defaultCamPos);

    // Procedural studio IBL via RoomEnvironment (keeps metals crisp on both light and dark canvases)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = isDarkTheme ? 0.72 : 0.95;

    // Warm/cool 3-point studio lighting rig
    const hemi = new THREE.HemisphereLight(0xffffff, isDarkTheme ? 0x18181b : 0xd4d4d8, isDarkTheme ? 0.55 : 0.88);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffcf5, isDarkTheme ? 1.85 : 2.0);
    keyLight.position.set(5, 7, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(isDarkTheme ? 0xb8f34a : 0xdbeafe, isDarkTheme ? 0.5 : 0.45);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xa1a1aa, isDarkTheme ? 0.6 : 0.55);
    fillLight.position.set(0, -3.5, 4);
    scene.add(fillLight);

    // Pre-allocated single reusable highlight material (avoids synchronous shader recompile stalls on click)
    const sharedHighlightMaterial = new THREE.MeshStandardMaterial({
      color: 0x263315,
      emissive: 0xb8f34a,
      emissiveIntensity: 0.42,
      metalness: 0.55,
      roughness: 0.32,
    });

    // Calibrated drafting floor + soft radial contact shadow (zero shadow-map GPU overhead)
    const floorGroup = new THREE.Group();
    floorGroup.position.y = -1.42;
    scene.add(floorGroup);

    const makeFloorGrid = (isDark: boolean) => {
      const gridHelper = new THREE.GridHelper(
        8,
        16,
        isDark ? 0x27272a : 0xd4d4d8,
        isDark ? 0x18181b : 0xe4e4e7
      );
      if (!Array.isArray(gridHelper.material)) {
        gridHelper.material.transparent = true;
        gridHelper.material.opacity = isDark ? 0.65 : 0.72;
      }
      return gridHelper;
    };

    let grid = makeFloorGrid(isDarkTheme);
    floorGroup.add(grid);

    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(3.4, 3.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined,
      color: 0x09090b,
      transparent: true,
      opacity: isDarkTheme ? 0.58 : 0.34,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.015;
    if (shadowTex) {
      floorGroup.add(contactShadow);
    }

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !webglState.isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.1;
    controls.maxDistance = 8.8;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI - 0.22;
    controls.target.set(0, 0, 0);

    let activeGroup: THREE.Group | null = null;
    let loadSeq = 0;
    let currentExplode = 0;
    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();
    let lastAutoRotateDraw = 0;
    let disposed = false;
    let isInViewport = true;
    let isContextLost = false;
    let renderBusy = false;
    let renderDirty = false;
    let cameraAnimTargetPos: THREE.Vector3 | null = null;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    // Paced software-WebGL completion helper (prevents main-thread stalls on SwiftShader/llvmpipe)
    const afterSoftwareDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        timeoutId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          timeoutId = window.setTimeout(cb, 70);
        }
      };
      timeoutId = window.setTimeout(poll, 8);
    };

    updateThemeFnRef.current = (isDark: boolean) => {
      scene.background = new THREE.Color(isDark ? 0x09090b : 0xf4f4f2);
      scene.environmentIntensity = isDark ? 0.72 : 0.95;
      hemi.intensity = isDark ? 0.55 : 0.88;
      hemi.groundColor.setHex(isDark ? 0x18181b : 0xd4d4d8);
      keyLight.intensity = isDark ? 1.85 : 2.0;
      rimLight.color.setHex(isDark ? 0xb8f34a : 0xdbeafe);
      rimLight.intensity = isDark ? 0.5 : 0.45;
      shadowMat.opacity = isDark ? 0.58 : 0.34;

      floorGroup.remove(grid);
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) {
        grid.material.forEach((m) => m.dispose());
      } else {
        grid.material.dispose();
      }
      grid = makeFloorGrid(isDark);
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
        mesh.material = isMatch ? sharedHighlightMaterial : orig;
      });
    };
    highlightPartFnRef.current = applyPartHighlight;

    const fitCameraToGroup = (group: THREE.Group) => {
      stageGroup.rotation.set(0, 0, 0);
      group.position.set(0, 0, 0);
      group.scale.setScalar(1);
      group.updateMatrixWorld(true);

      _fitBox.setFromObject(group);
      _fitBox.getSize(_fitSize);
      const maxDim = Math.max(_fitSize.x, _fitSize.y, _fitSize.z, 1.6);
      const scale = 2.6 / maxDim;
      group.scale.setScalar(scale);
      group.updateMatrixWorld(true);

      _fitBox.setFromObject(group);
      _fitBox.getCenter(_fitCenter);
      group.position.sub(_fitCenter);
      group.updateMatrixWorld(true);

      _fitBox.setFromObject(group);
      _fitBox.getSize(_fitSize);
      _fitBox.getBoundingSphere(_fitSphere);

      floorGroup.position.y = _fitBox.min.y - 0.1;
      const footprint = Math.max(_fitSize.x, _fitSize.z, 1.4) * 1.2;
      contactShadow.scale.set(footprint / 3.4, footprint / 3.4, 1);

      // Compute safe camera framing distance from bounding sphere & FOV so the model never vanishes or clips
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const radius = Math.max(_fitSphere.radius, 1.15);
      const idealDist = (radius / Math.sin(fovRad / 2)) * 1.38;
      defaultCamPos.set(0.56, 0.36, 0.78).normalize().multiplyScalar(THREE.MathUtils.clamp(idealDist, 3.9, 6.2));

      camera.position.copy(defaultCamPos);
      controls.minDistance = Math.max(1.85, radius * 1.25);
      controls.maxDistance = Math.max(7.5, idealDist * 1.9);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    const projectPartLabels = () => {
      if (!activeGroup || (!showLabelsRef.current && !selectedPartRef.current)) {
        if (lastProjectedRef.current.length > 0) {
          lastProjectedRef.current = [];
          setProjectedLabels([]);
        }
        return;
      }

      const w = renderer.domElement.clientWidth || 1;
      const h = renderer.domElement.clientHeight || 1;
      const nextLabels: ProjectedLabel[] = [];

      for (const child of activeGroup.children) {
        const partId = child.userData?.partId as string | undefined;
        const partLabel = child.userData?.partLabel as string | undefined;
        if (!partId || !partLabel) continue;
        if (!showLabelsRef.current && selectedPartRef.current !== partId) continue;

        _projBox.setFromObject(child);
        if (_projBox.isEmpty()) continue;
        _projBox.getCenter(_projVec);
        _projVec.project(camera);

        const visible = _projVec.z >= -1 && _projVec.z <= 1;
        const x = Math.round(Math.max(48, Math.min(w - 48, (_projVec.x * 0.5 + 0.5) * w)));
        const y = Math.round(Math.max(42, Math.min(h - 56, (-_projVec.y * 0.5 + 0.5) * h)));

        nextLabels.push({
          id: partId,
          label: partLabel,
          x,
          y,
          visible,
        });
      }

      if (labelsMateriallyChanged(lastProjectedRef.current, nextLabels)) {
        lastProjectedRef.current = nextLabels;
        setProjectedLabels(nextLabels);
      }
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
        // Keep frustumCulled false on sub-parts during explode animations so parts never blink out at edges
        built.traverse((node) => {
          if ((node as THREE.Mesh).isMesh) {
            node.frustumCulled = false;
          }
        });
        activeGroup = built;
        currentExplode = 0;
        stageGroup.add(activeGroup);
        fitCameraToGroup(activeGroup);
        applyPartHighlight(selectedPartRef.current);
        if (!webglState.isSoftwareGl && !isContextLost) {
          renderer.compile(scene, camera);
        }
        setLoadingModel(false);
        requestRender();
      } catch {
        if (!disposed && token === loadSeq) {
          setLoadingModel(false);
        }
      }
    };

    const drawFrame = (now: number) => {
      rafId = 0;
      if (disposed || isContextLost || document.hidden || !isInViewport) {
        renderBusy = false;
        return;
      }

      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;

      const nextExplode = THREE.MathUtils.damp(currentExplode, explodeTargetRef.current, 7.0, dt);
      const explodeDelta = Math.abs(nextExplode - currentExplode);
      currentExplode = nextExplode;

      if (activeGroup) {
        for (const child of activeGroup.children) {
          const base = child.userData.basePosition as THREE.Vector3 | undefined;
          const offset = child.userData.explodeOffset as THREE.Vector3 | undefined;
          if (base && offset) {
            child.position.copy(base).addScaledVector(offset, currentExplode);
          }
        }
      }

      if (cameraAnimTargetPos) {
        const alpha = 1 - Math.exp(-7 * dt);
        camera.position.lerp(cameraAnimTargetPos, alpha);
        if (camera.position.distanceTo(cameraAnimTargetPos) < 0.025) {
          camera.position.copy(cameraAnimTargetPos);
          cameraAnimTargetPos = null;
        }
      }

      const shouldAutoRotate =
        autoRotateActiveRef.current &&
        Boolean(activeGroup) &&
        !cameraAnimTargetPos &&
        explodeTargetRef.current === 0;

      if (shouldAutoRotate) {
        stageGroup.rotation.y += dt * 0.22;
      }

      const controlsChanged = controls.update();

      // Guard against NaN camera/target drift from aggressive touch pinch gestures
      if (!Number.isFinite(camera.position.x) || !Number.isFinite(camera.position.y) || !Number.isFinite(camera.position.z)) {
        camera.position.copy(defaultCamPos);
        controls.target.set(0, 0, 0);
        controls.update();
      }

      renderer.render(scene, camera);
      projectPartLabels();

      const activelyAnimating =
        Boolean(cameraAnimTargetPos) ||
        explodeDelta > 0.0005 ||
        Math.abs(currentExplode - explodeTargetRef.current) > 0.002 ||
        controlsChanged;

      const scheduleNext = () => {
        renderBusy = false;
        if (disposed || isContextLost || document.hidden || !isInViewport) return;

        if (renderDirty || activelyAnimating) {
          renderDirty = false;
          requestRender();
          return;
        }

        // Throttle idle hero auto-rotation to ~30fps so laptops stay quiet and cool
        if (shouldAutoRotate) {
          const elapsed = performance.now() - lastAutoRotateDraw;
          const wait = Math.max(16, 33 - elapsed);
          lastAutoRotateDraw = performance.now();
          timeoutId = window.setTimeout(() => {
            timeoutId = 0;
            requestRender();
          }, wait);
        }
      };

      if (webglState.isSoftwareGl) {
        afterSoftwareDraw(scheduleNext);
      } else {
        scheduleNext();
      }
    };

    const requestRender = () => {
      if (disposed || isContextLost || document.hidden || !isInViewport) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(drawFrame);
    };
    requestRenderRef.current = requestRender;

    resetViewRef.current = () => {
      autoRotateActiveRef.current = false;
      stageGroup.rotation.set(0, 0, 0);
      cameraAnimTargetPos = defaultCamPos.clone();
      controls.target.set(0, 0, 0);
      requestRender();
    };

    cameraPresetRef.current = (preset: 'iso' | 'front' | 'top') => {
      autoRotateActiveRef.current = false;
      const dist = defaultCamPos.length();
      if (preset === 'iso') {
        cameraAnimTargetPos = defaultCamPos.clone();
      } else if (preset === 'front') {
        cameraAnimTargetPos = new THREE.Vector3(0, 0.35, dist);
      } else {
        cameraAnimTargetPos = new THREE.Vector3(0.01, dist * 0.96, 0.85);
      }
      requestRender();
    };

    zoomFnRef.current = (factor: number) => {
      autoRotateActiveRef.current = false;
      cameraAnimTargetPos = null;
      _zoomOffset.copy(camera.position).sub(controls.target);
      const nextDist = THREE.MathUtils.clamp(
        _zoomOffset.length() * factor,
        controls.minDistance,
        controls.maxDistance
      );
      _zoomOffset.setLength(nextDist);
      camera.position.copy(controls.target).add(_zoomOffset);
      controls.update();
      requestRender();
    };

    swapModelFnRef.current = (nextId: IndustrialModelId) => {
      cameraAnimTargetPos = null;
      void loadAndMountModel(nextId);
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      autoRotateActiveRef.current = false;
      cameraAnimTargetPos = null;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!activeGroup) return;
      const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moveDist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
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
      autoRotateActiveRef.current = false;
      cameraAnimTargetPos = null;
    };
    const onControlChange = () => requestRender();
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Pause WebGL completely when scrolled offscreen or browser tab hidden
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        const nextVisible = Boolean(entry?.isIntersecting);
        if (nextVisible !== isInViewport) {
          isInViewport = nextVisible;
          if (isInViewport) {
            requestRender();
          } else if (timeoutId) {
            window.clearTimeout(timeoutId);
            timeoutId = 0;
          }
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

    const onVisibilityChange = () => {
      if (!document.hidden && isInViewport) {
        requestRender();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let resizeRafId = 0;
    let lastObservedW = width;
    let lastObservedH = height;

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
        if (disposed || isContextLost) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      });
    });
    resizeObserver.observe(container);

    // Graceful WebGL context loss AND automatic restoration (prevents shapes vanishing permanently!)
    const onContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
      renderBusy = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (timeoutId) {
        window.clearTimeout(timeoutId);
        timeoutId = 0;
      }
      setContextRestoring(true);
    };

    const onContextRestored = () => {
      isContextLost = false;
      setContextRestoring(false);
      requestRender();
    };

    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    void loadAndMountModel(canonicalIdRef.current);

    return () => {
      disposed = true;
      loadSeq += 1;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timeoutId) window.clearTimeout(timeoutId);
      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (activeGroup) disposeObject3D(activeGroup);
      sharedHighlightMaterial.dispose();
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

  // Clean surface tones for light vs dark viewport
  const hudCardCls = darkMode
    ? 'bg-[#09090B]/92 border-[#F4F4F2]/16 text-[#F4F4F2]'
    : 'bg-white/95 border-[#09090B]/12 text-[#09090B] shadow-xs';
  const hudBtnCls = darkMode
    ? 'bg-[#09090B]/92 border-[#F4F4F2]/16 text-[#F4F4F2] hover:border-[#B8F34A]'
    : 'bg-white/95 border-[#09090B]/14 text-[#09090B] hover:border-[#09090B] shadow-xs';
  const hudMutedCls = darkMode ? 'text-[#A1A1AA]' : 'text-zinc-500';
  const hudCodeCls = darkMode ? 'text-[#B8F34A]' : 'text-[#09090B]';

  // Static fallback only if WebGL is completely unsupported on the device
  if (webglFailed) {
    return (
      <div
        className={`relative w-full ${heightClass} rounded-xl overflow-hidden border ${
          darkMode
            ? 'border-[#F4F4F2]/15 bg-[#09090B] text-[#F4F4F2]'
            : 'border-[#09090B]/12 bg-[#F4F4F2] text-[#09090B]'
        } flex flex-col justify-between p-5`}
      >
        <img
          src={spec.fallbackImage}
          alt={meta.name}
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div>
            <div className={`font-mono text-[11px] ${hudCodeCls}`}>
              {meta.visualModelCode} · {meta.familyLabel.toUpperCase()}
            </div>
            <div className="text-base font-semibold mt-0.5">{meta.name}</div>
          </div>
          <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${hudCardCls}`}>
            STATIC PREVIEW
          </span>
        </div>

        <div className={`relative z-10 space-y-2 border rounded-lg p-3 ${hudCardCls}`}>
          <div className={`font-mono text-[10px] ${hudMutedCls}`}>
            ASSEMBLY SUB-COMPONENTS ({meta.parts.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {meta.parts.map((p) => (
              <span
                key={p.id}
                className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                  darkMode
                    ? 'bg-[#18181B] border-[#F4F4F2]/12 text-[#F4F4F2]'
                    : 'bg-zinc-100 border-zinc-200 text-zinc-800'
                }`}
              >
                {p.label}
              </span>
            ))}
          </div>
          <p className={`text-[11px] leading-snug ${hudMutedCls}`}>{meta.proceduralDisclaimer}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full ${isFullscreen ? 'h-screen rounded-none' : `${heightClass} rounded-xl`} overflow-hidden border ${
        darkMode
          ? 'border-[#F4F4F2]/14 bg-[#09090B]'
          : 'border-[#09090B]/12 bg-[#F4F4F2]'
      }`}
    >
      {/* Isolated 3D Canvas Mount */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing select-none"
        aria-label={`Interactive 3D procedural model of ${meta.name}. Click any component to inspect or drag to orbit.`}
      />

      {/* Lazy loading or brief WebGL context restore indicator */}
      {(loadingModel || contextRestoring) && (
        <div
          className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center ${
            darkMode ? 'bg-[#09090B]/65' : 'bg-[#F4F4F2]/75'
          }`}
        >
          <div className={`flex items-center gap-2 px-3 py-2 rounded-md border font-mono text-xs ${hudCardCls}`}>
            <Loader2 className="w-3.5 h-3.5 text-[#5C8608] dark:text-[#B8F34A] animate-spin" />
            <span>
              {contextRestoring
                ? 'Restoring 3D viewport...'
                : `Loading ${meta.visualModelCode} assembly...`}
            </span>
          </div>
        </div>
      )}

      {/* Projected 3D Callout Labels (solid surface, zero backdrop-filter over WebGL) */}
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
                    : hudBtnCls
                }`}
              >
                {lbl.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal Show HUD button when hidden via H shortcut */}
      {hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className={`absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-mono text-[10px] cursor-pointer ${hudBtnCls}`}
          title="Show 3D HUD controls (H)"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Show HUD (H)</span>
        </button>
      )}

      {/* Minimal Top-Left Model Title */}
      {!hudHidden && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-[60%]">
          <div className={`inline-flex flex-col gap-0.5 px-3 py-2 rounded-md border ${hudCardCls}`}>
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-wider">
              <span className={darkMode ? 'text-[#B8F34A]' : 'text-[#09090B] font-semibold'}>
                {meta.visualModelCode}
              </span>
              <span className={hudMutedCls}>· {meta.parts.length} parts</span>
            </div>
            <div className="text-xs sm:text-sm font-semibold leading-tight truncate">{meta.name}</div>
            {!compact && (
              <div className={`font-mono text-[10px] truncate ${hudMutedCls}`}>
                Drag to orbit · Click part to inspect
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top-Right Compact Controls */}
      {!hudHidden && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md border font-mono text-[10px] transition-colors cursor-pointer ${
              showLabels
                ? 'bg-[#09090B] text-[#B8F34A] border-[#09090B] font-semibold'
                : hudBtnCls
            }`}
            title="Toggle 3D component labels"
          >
            <Tag className="w-3 h-3" />
            {!compact && <span>Labels</span>}
          </button>
          <button
            type="button"
            onClick={() => zoomFnRef.current(0.85)}
            className={`p-1.5 rounded-md border transition-colors cursor-pointer ${hudBtnCls}`}
            title="Zoom in"
            aria-label="Zoom in 3D view"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomFnRef.current(1.18)}
            className={`p-1.5 rounded-md border transition-colors cursor-pointer ${hudBtnCls}`}
            title="Zoom out"
            aria-label="Zoom out 3D view"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setHudHidden(true)}
            className={`p-1.5 rounded-md border transition-colors cursor-pointer ${hudBtnCls}`}
            title="Hide HUD overlays (H)"
            aria-label="Hide 3D HUD overlays"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className={`p-1.5 rounded-md border transition-colors cursor-pointer ${hudBtnCls}`}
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
            className={`p-1.5 rounded-md border transition-colors cursor-pointer ${hudBtnCls}`}
            title="Reset camera and reassemble"
            aria-label="Reset 3D camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Selected Component Readout Banner */}
      {!hudHidden && activePartMeta && (
        <div
          className={`absolute bottom-14 left-3 right-3 z-10 flex items-center justify-between gap-3 px-3 py-2 rounded-md border ${
            darkMode
              ? 'bg-[#09090B]/95 border-[#B8F34A]/60 text-[#F4F4F2]'
              : 'bg-white/98 border-[#09090B]/25 text-[#09090B] shadow-sm'
          }`}
        >
          <div className="min-w-0">
            <div className={`font-mono text-[10px] uppercase tracking-wider ${darkMode ? 'text-[#B8F34A]' : 'text-[#4D7307] font-semibold'}`}>
              Sub-Component · {activePartMeta.material}
            </div>
            <div className="text-xs font-semibold truncate">{activePartMeta.label}</div>
            <div className={`text-[11px] truncate ${hudMutedCls}`}>{activePartMeta.role}</div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedPart(null)}
            className={`shrink-0 font-mono text-[10px] px-2 py-1 rounded border cursor-pointer ${hudBtnCls}`}
          >
            Clear
          </button>
        </div>
      )}

      {/* Collapsible Bottom Inspection Dock */}
      {!hudHidden && (
        <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col items-end gap-2 pointer-events-none">
          {dockOpen && (
            <div className={`pointer-events-auto w-full rounded-lg border p-3 space-y-2.5 ${hudCardCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                              ? 'bg-[#09090B] text-[#B8F34A] dark:bg-[#B8F34A] dark:text-[#09090B] font-semibold'
                              : darkMode
                                ? 'bg-[#18181B] text-[#A1A1AA] hover:text-[#F4F4F2] border border-[#F4F4F2]/10'
                                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 border border-zinc-200'
                          }`}
                        >
                          {item.short}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center gap-1">
                  {(['iso', 'front', 'top'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => cameraPresetRef.current(preset)}
                      className={`px-2 py-1 rounded font-mono text-[10px] uppercase border cursor-pointer ${
                        darkMode
                          ? 'bg-[#18181B] text-[#A1A1AA] border-[#F4F4F2]/12 hover:text-[#F4F4F2]'
                          : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Exploded assembly slider */}
              <div className="flex items-center gap-3">
                <label
                  htmlFor={`explode-${canonicalId}`}
                  className={`font-mono text-[11px] shrink-0 ${hudMutedCls}`}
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
                  className="flex-1 accent-[#09090B] dark:accent-[#B8F34A] cursor-pointer"
                />
                <span className="font-mono text-[11px] tabular-nums w-9 text-right">
                  {Math.round(explodeTarget * 100)}%
                </span>
              </div>

              {/* Interactive sub-component picker */}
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
                          ? 'bg-[#B8F34A] text-[#09090B] border-[#09090B] font-semibold'
                          : darkMode
                            ? 'bg-[#18181B] text-[#A1A1AA] border-[#F4F4F2]/12 hover:text-[#F4F4F2]'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      {part.label}
                    </button>
                  );
                })}
              </div>

              <div className={`flex items-start gap-1.5 pt-1.5 border-t text-[10px] ${darkMode ? 'border-[#F4F4F2]/10 text-[#A1A1AA]' : 'border-zinc-200 text-zinc-500'}`}>
                <Info className="w-3 h-3 shrink-0 mt-0.5 text-[#5C8608] dark:text-[#B8F34A]" />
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
                  ? 'bg-[#09090B] text-[#B8F34A] border-[#09090B] font-semibold'
                  : hudBtnCls
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{explodeTarget > 0.2 ? 'Assemble' : 'Explode'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-mono text-[11px] transition-colors cursor-pointer ${hudBtnCls}`}
            >
              <span>Inspect ({meta.parts.length})</span>
              {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
