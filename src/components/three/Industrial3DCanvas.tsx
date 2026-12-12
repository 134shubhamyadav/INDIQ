import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  buildIndustrialModel,
  disposeObject3D,
  INDUSTRIAL_MODEL_SPECS,
  type IndustrialModelKind,
} from './industrialModels';

interface Industrial3DCanvasProps {
  model: IndustrialModelKind;
  onChangeModel?: (model: IndustrialModelKind) => void;
  allowModelSwitch?: boolean;
  darkMode?: boolean;
  heightClass?: string;
  compact?: boolean;
}

const _tmpVec = new THREE.Vector3();

function detectSoftwareWebGL(): { supported: boolean; isSoftware: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftware: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      supported: true,
      isSoftware: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
    };
  } catch {
    return { supported: false, isSoftware: true };
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(9, 9, 11, 0.42)');
    grad.addColorStop(0.55, 'rgba(9, 9, 11, 0.14)');
    grad.addColorStop(1, 'rgba(9, 9, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function Industrial3DCanvas({
  model,
  onChangeModel,
  allowModelSwitch = true,
  darkMode = true,
  heightClass = 'h-[420px] sm:h-[480px]',
  compact = false,
}: Industrial3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [explodeTarget, setExplodeTarget] = useState(0);
  const [dockOpen, setDockOpen] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);

  const explodeTargetRef = useRef(explodeTarget);
  explodeTargetRef.current = explodeTarget;

  const modelRef = useRef(model);
  modelRef.current = model;

  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const triggerRenderRef = useRef<(() => void) | null>(null);
  const swapModelFnRef = useRef<((next: IndustrialModelKind) => void) | null>(null);

  // Trigger smooth damped transition when explodeTarget changes
  useEffect(() => {
    triggerRenderRef.current?.();
  }, [explodeTarget]);

  // Swap 3D assembly without tearing down WebGL context
  useEffect(() => {
    swapModelFnRef.current?.(model);
  }, [model]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftware } = detectSoftwareWebGL();
    if (!supported) {
      setWebglFailed(true);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftware,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftware;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 300);
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Procedural Studio RoomEnvironment reflection map (mandatory for metallic chrome/aluminum PBR)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    const initialCamPos = new THREE.Vector3(3.15, 2.05, 4.15);
    camera.position.copy(initialCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftware && !prefersReduced;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 8.2;
    controls.autoRotate = !isSoftware && !prefersReduced;
    controls.autoRotateSpeed = 0.65;
    controls.target.set(0, 0, 0);

    // 3-Point Warm/Cool Studio Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x18181b, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.15);
    keyLight.position.set(4.5, 6.2, 4.2);
    if (!isSoftware) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xb8f34a, 0.72);
    rimLight.position.set(-4.2, 2.5, -4.4);
    scene.add(rimLight);

    // Soft radial contact shadow plane beneath assembly
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.62;
    scene.add(shadowPlane);

    let activeGroup = buildIndustrialModel(modelRef.current);
    scene.add(activeGroup);

    if (!isSoftware) {
      renderer.compile(scene, camera);
    }

    let currentExplode = explodeTargetRef.current;
    let lastTime = performance.now();
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const applyExplode = (factor: number) => {
      for (const child of activeGroup.children) {
        const base = child.userData.basePosition as THREE.Vector3 | undefined;
        const off = child.userData.explodeOffset as THREE.Vector3 | undefined;
        if (base && off) {
          _tmpVec.copy(off).multiplyScalar(factor).add(base);
          child.position.copy(_tmpVec);
        }
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        const delta = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        const target = explodeTargetRef.current;
        const diff = Math.abs(target - currentExplode);
        if (diff > 0.001) {
          currentExplode = prefersReduced
            ? target
            : THREE.MathUtils.damp(currentExplode, target, 8.5, delta);
          applyExplode(currentExplode);
          renderDirty = true;
        } else if (currentExplode !== target) {
          currentExplode = target;
          applyExplode(currentExplode);
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || controls.autoRotate)) {
            requestRender();
          }
        };

        if (isSoftware) afterDraw(done);
        else done();
      });
    };

    triggerRenderRef.current = requestRender;

    swapModelFnRef.current = (nextKind: IndustrialModelKind) => {
      if (disposed) return;
      scene.remove(activeGroup);
      disposeObject3D(activeGroup);
      activeGroup = buildIndustrialModel(nextKind);
      applyExplode(currentExplode);
      scene.add(activeGroup);
      requestRender();
    };

    resetCameraFnRef.current = () => {
      camera.position.copy(initialCamPos);
      controls.target.set(0, 0, 0);
      controls.update();
      setExplodeTarget(0);
      requestRender();
    };

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      controls.autoRotate = false;
    });

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposeObject3D(activeGroup);
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      triggerRenderRef.current = null;
      swapModelFnRef.current = null;
      resetCameraFnRef.current = null;
    };
  }, []);

  const spec = INDUSTRIAL_MODEL_SPECS[model];

  if (webglFailed) {
    return (
      <div
        className={`relative w-full ${heightClass} rounded-lg overflow-hidden bg-[#09090B] border border-[#F4F4F2]/12 flex flex-col justify-end`}
      >
        <img
          src={spec.fallbackImage}
          alt={`${spec.name} (${spec.code})`}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/40 to-transparent"
        />
        <div className="relative z-10 p-5 text-[#F4F4F2] space-y-1">
          <div className="font-mono text-xs text-[#B8F34A]">{spec.code}</div>
          <div className="font-editorial text-lg font-medium">{spec.name}</div>
          <div className="font-mono text-xs text-[#A1A1AA]">{spec.specLine}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClass} rounded-lg overflow-hidden border transition-colors ${
        darkMode
          ? 'bg-[#09090B] border-[#F4F4F2]/12 text-[#F4F4F2]'
          : 'bg-[#111114] border-[#09090B]/15 text-[#F4F4F2]'
      }`}
    >
      {/* Subtle architectural corner registration marks */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-3 z-10">
        <span className="absolute top-0 left-0 w-3 h-3 border-t border-l border-[#F4F4F2]/25" />
        <span className="absolute top-0 right-0 w-3 h-3 border-t border-r border-[#F4F4F2]/25" />
        <span className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-[#F4F4F2]/25" />
        <span className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-[#F4F4F2]/25" />
      </div>

      {/* Minimal Top-Left Technical Metadata Overlay (zero viewport occlusion) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-10 flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="font-mono text-[11px] text-[#B8F34A] tracking-wide">
            {spec.code} · {spec.partsCount}-PART ASSEMBLY
          </div>
          <div className="text-sm font-semibold text-[#F4F4F2]">{spec.name}</div>
          {!compact && (
            <div className="font-mono text-[11px] text-[#A1A1AA] hidden sm:block">
              {spec.specLine}
            </div>
          )}
        </div>
        <div className="font-mono text-[10px] text-[#A1A1AA] text-right hidden sm:block">
          Drag to orbit · Scroll to zoom
        </div>
      </div>

      {/* Dedicated Isolated WebGL Canvas Mount */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 3D inspection model of ${spec.name}`}
      />

      {/* Collapsible Bottom Control Dock (solid rgba, NO backdrop-filter over WebGL!) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-24px)] max-w-[540px] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-t-md bg-[#18181B]/95 border border-b-0 border-[#F4F4F2]/14 font-mono text-[10px] text-[#A1A1AA] hover:text-[#F4F4F2] cursor-pointer"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3 h-3" />
              Hide controls
            </>
          ) : (
            <>
              <ChevronUp className="w-3 h-3" />
              Inspect controls
            </>
          )}
        </button>

        {dockOpen && (
          <div className="w-full rounded-md bg-[#111114]/95 border border-[#F4F4F2]/14 px-3 py-2.5 space-y-2.5">
            {allowModelSwitch && onChangeModel && (
              <div className="grid grid-cols-4 gap-1">
                {(['bearing', 'motor', 'pump', 'gearbox'] as IndustrialModelKind[]).map((k) => {
                  const active = k === model;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => onChangeModel(k)}
                      className={`py-1 px-2 rounded text-[11px] font-mono capitalize transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#B8F34A] text-[#09090B] font-semibold'
                          : 'bg-[#18181B] text-[#A1A1AA] hover:text-[#F4F4F2]'
                      }`}
                    >
                      {k}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-3">
              <label
                htmlFor={`explode-slider-${model}`}
                className="font-mono text-[11px] text-[#A1A1AA] whitespace-nowrap shrink-0"
              >
                Explode
              </label>
              <input
                id={`explode-slider-${model}`}
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={explodeTarget}
                onChange={(e) => setExplodeTarget(Number(e.target.value))}
                className="flex-1 accent-[#B8F34A] cursor-pointer h-1.5"
              />
              <span className="font-mono text-[11px] text-[#F4F4F2] tabular-nums w-9 text-right shrink-0">
                {Math.round(explodeTarget * 100)}%
              </span>
              <button
                type="button"
                onClick={() => resetCameraFnRef.current?.()}
                aria-label="Reset 3D camera and assembly"
                title="Reset view"
                className="p-1.5 rounded bg-[#18181B] hover:bg-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F2] transition-colors shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
