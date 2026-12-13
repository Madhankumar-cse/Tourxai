import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { VoiceAssistantState } from '../types/tourism';
import {
  createStudioRenderer,
  disposeObject3DTree,
  scheduleAfterDraw,
} from './webglRendererUtils';

export interface VoiceOrb3DCanvasProps {
  assistantState: VoiceAssistantState;
  stateLabel: string;
  /** Mutable ref carrying normalized audio amplitude [0..1] for zero-re-render 60fps updates */
  amplitudeRef: React.MutableRefObject<number>;
  heightClassName?: string;
}

// Module-level preallocated helpers (Zero GC per frame)
const _m4 = new THREE.Matrix4();
const _vPos = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _qRot = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _radialDir = new THREE.Vector3();
const _targetCoreColor = new THREE.Color();
const _targetEmissive = new THREE.Color();
const _targetWaveColor = new THREE.Color();

const STATE_PALETTES: Record<
  VoiceAssistantState,
  {
    coreHex: number;
    emissiveHex: number;
    waveHex: number;
    bgHex: number;
    ringSpeed: number;
    waveScale: number;
  }
> = {
  idle: {
    coreHex: 0x462a1d,
    emissiveHex: 0x2a1810,
    waveHex: 0xb88635,
    bgHex: 0xfaf4eb,
    ringSpeed: 0.28,
    waveScale: 0.28,
  },
  listening: {
    coreHex: 0x1f5e3b,
    emissiveHex: 0x14532d,
    waveHex: 0x2f855a,
    bgHex: 0xf2f6f0,
    ringSpeed: 0.82,
    waveScale: 1.0,
  },
  thinking: {
    coreHex: 0x854e25,
    emissiveHex: 0xa46434,
    waveHex: 0xb88635,
    bgHex: 0xf9f1e4,
    ringSpeed: 1.85,
    waveScale: 0.55,
  },
  speaking: {
    coreHex: 0x2a1810,
    emissiveHex: 0xa46434,
    waveHex: 0xd49b42,
    bgHex: 0xfaf4eb,
    ringSpeed: 1.05,
    waveScale: 0.92,
  },
  error: {
    coreHex: 0x7f1d1d,
    emissiveHex: 0xdc2626,
    waveHex: 0xb91c1c,
    bgHex: 0xfaf0f0,
    ringSpeed: 0.16,
    waveScale: 0.15,
  },
};

export const VoiceOrb3DCanvas: React.FC<VoiceOrb3DCanvasProps> = ({
  assistantState,
  stateLabel,
  amplitudeRef,
  heightClassName = 'h-[300px] sm:h-[340px]',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<VoiceAssistantState>(assistantState);
  stateRef.current = assistantState;

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let contextIsLost = false;
    let rafId = 0;
    let initTimerId = 0;

    let setup: ReturnType<typeof createStudioRenderer>;
    try {
      setup = createStudioRenderer(container, { alpha: false });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const { renderer, isSoftwareGl, pmremTexture } = setup;
    const domEl = renderer.domElement;
    domEl.style.display = 'block';
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    container.appendChild(domEl);

    const scene = new THREE.Scene();
    const initialPalette = STATE_PALETTES[stateRef.current];
    scene.background = new THREE.Color(initialPalette.bgHex);
    scene.environment = pmremTexture;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 0.35, 6.2);
    camera.lookAt(0, 0, 0);

    // Calibrated Lighting
    const hemiLight = new THREE.HemisphereLight(0xfff9ee, 0xcab99d, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.55);
    keyLight.position.set(4.5, 5.5, 5.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe8dac8, 0.75);
    rimLight.position.set(-4.5, -2.5, -3.5);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(initialPalette.emissiveHex, 1.4, 9);
    coreLight.position.set(0, 0, 0.6);
    scene.add(coreLight);

    // Composite Celestial Chola-Brass & Turquoise Core Group
    const orbGroup = new THREE.Group();
    scene.add(orbGroup);

    // 1. Primary Sculpted Faceted Core
    const coreGeom = new THREE.IcosahedronGeometry(1.02, isSoftwareGl ? 2 : 3);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: initialPalette.coreHex,
      emissive: initialPalette.emissiveHex,
      emissiveIntensity: 0.36,
      roughness: 0.22,
      metalness: 0.18,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeom, coreMat);
    orbGroup.add(coreMesh);

    // 2. Inner Lattice Wire Shell (Geometric Sacred Astrolabe Cage)
    const cageGeom = new THREE.IcosahedronGeometry(1.16, 1);
    const cageMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84e,
      metalness: 0.82,
      roughness: 0.28,
      wireframe: true,
      transparent: true,
      opacity: 0.38,
    });
    const cageMesh = new THREE.Mesh(cageGeom, cageMat);
    orbGroup.add(cageMesh);

    // 3. Three Concentric Brushed-Brass Gimbal Rings
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb88635,
      metalness: 0.88,
      roughness: 0.24,
    });

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.44, 0.028, 14, isSoftwareGl ? 48 : 80),
      brassMat
    );
    ring1.rotation.x = Math.PI * 0.34;
    orbGroup.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.66, 0.022, 14, isSoftwareGl ? 48 : 80),
      brassMat
    );
    ring2.rotation.y = Math.PI * 0.28;
    ring2.rotation.x = -Math.PI * 0.22;
    orbGroup.add(ring2);

    const ring3 = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.016, 12, isSoftwareGl ? 48 : 72),
      brassMat
    );
    ring3.rotation.x = Math.PI * 0.5;
    orbGroup.add(ring3);

    // 4. Radial Equator Sound Wave Spectrum Bars (InstancedMesh - 48 bars, 1 draw call)
    const BAR_COUNT = isSoftwareGl ? 32 : 48;
    const barGeom = new THREE.BoxGeometry(0.045, 0.34, 0.045);
    const waveMat = new THREE.MeshStandardMaterial({
      color: initialPalette.waveHex,
      emissive: initialPalette.waveHex,
      emissiveIntensity: 0.28,
      roughness: 0.3,
      metalness: 0.45,
    });
    const waveBars = new THREE.InstancedMesh(barGeom, waveMat, BAR_COUNT);
    orbGroup.add(waveBars);

    // 5. Orbital Floating Nodes (InstancedMesh - 18 nodes, 1 draw call)
    const NODE_COUNT = 18;
    const nodeGeom = new THREE.SphereGeometry(0.042, 10, 10);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0xe6be70,
      emissive: 0xa46434,
      emissiveIntensity: 0.35,
      metalness: 0.75,
      roughness: 0.22,
    });
    const orbitalNodes = new THREE.InstancedMesh(nodeGeom, nodeMat, NODE_COUNT);
    orbGroup.add(orbitalNodes);

    // 6. Outer Expanding Ripple Halo Rings (2 subtle rings)
    const haloMat1 = new THREE.MeshBasicMaterial({
      color: initialPalette.waveHex,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
    });
    const haloRing1 = new THREE.Mesh(
      new THREE.RingGeometry(2.08, 2.13, isSoftwareGl ? 48 : 72),
      haloMat1
    );
    orbGroup.add(haloRing1);

    const haloMat2 = new THREE.MeshBasicMaterial({
      color: initialPalette.emissiveHex,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    });
    const haloRing2 = new THREE.Mesh(
      new THREE.RingGeometry(2.26, 2.3, isSoftwareGl ? 48 : 72),
      haloMat2
    );
    orbGroup.add(haloRing2);

    // Pointer subtle parallax without stealing scroll
    let targetTiltX = 0;
    let targetTiltY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetTiltY = nx * 0.24;
      targetTiltX = ny * 0.18;
    };
    const onPointerLeave = () => {
      targetTiltX = 0;
      targetTiltY = 0;
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);

    const onResize = () => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let smoothedAmp = 0.08;
    let smoothedSpeed = initialPalette.ringSpeed;
    let lastTime = performance.now();
    let elapsed = 0;

    const advanceScene = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const curState = stateRef.current;
      const pal = STATE_PALETTES[curState];

      // Smoothly damp audio energy & speed
      const liveAmp = Math.max(0, Math.min(1, amplitudeRef.current || 0));
      const syntheticRipple =
        curState === 'speaking'
          ? 0.38 +
            0.32 * Math.abs(Math.sin(elapsed * 6.5)) +
            0.18 * Math.abs(Math.sin(elapsed * 11.2))
          : curState === 'thinking'
          ? 0.22 + 0.12 * Math.sin(elapsed * 4.5)
          : curState === 'listening'
          ? Math.max(0.18, liveAmp)
          : 0.08 + 0.04 * Math.sin(elapsed * 1.6);

      const targetAmp = Math.max(liveAmp, syntheticRipple);
      smoothedAmp = THREE.MathUtils.damp(smoothedAmp, targetAmp, 8.5, dt);
      smoothedSpeed = THREE.MathUtils.damp(smoothedSpeed, pal.ringSpeed, 4.5, dt);

      elapsed += dt * (prefersReducedMotion ? 0.15 : 1.0);

      // Smooth color transitions
      _targetCoreColor.setHex(pal.coreHex);
      _targetEmissive.setHex(pal.emissiveHex);
      _targetWaveColor.setHex(pal.waveHex);

      coreMat.color.lerp(_targetCoreColor, Math.min(1, dt * 4));
      coreMat.emissive.lerp(_targetEmissive, Math.min(1, dt * 4));
      coreMat.emissiveIntensity = 0.3 + smoothedAmp * 0.65;

      waveMat.color.lerp(_targetWaveColor, Math.min(1, dt * 5));
      waveMat.emissive.lerp(_targetEmissive, Math.min(1, dt * 5));
      coreLight.color.lerp(_targetEmissive, Math.min(1, dt * 4));
      coreLight.intensity = 1.15 + smoothedAmp * 1.6;
      haloMat1.color.lerp(_targetWaveColor, Math.min(1, dt * 4));
      haloMat2.color.lerp(_targetEmissive, Math.min(1, dt * 4));

      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(
          _targetCoreColor.setHex(pal.bgHex),
          Math.min(1, dt * 3.5)
        );
      }

      // Core breathing scale & subtle parallax
      const coreScale = 1 + smoothedAmp * 0.14;
      coreMesh.scale.setScalar(coreScale);
      coreMesh.rotation.y += dt * 0.38 * smoothedSpeed;
      coreMesh.rotation.x += dt * 0.16 * smoothedSpeed;

      cageMesh.scale.setScalar(1 + smoothedAmp * 0.19);
      cageMesh.rotation.y -= dt * 0.52 * smoothedSpeed;
      cageMesh.rotation.z += dt * 0.24 * smoothedSpeed;

      ring1.rotation.z += dt * 0.65 * smoothedSpeed;
      ring1.rotation.y += dt * 0.28 * smoothedSpeed;
      ring2.rotation.x += dt * 0.55 * smoothedSpeed;
      ring2.rotation.z -= dt * 0.35 * smoothedSpeed;
      ring3.rotation.y += dt * 0.42 * smoothedSpeed;

      orbGroup.rotation.x = THREE.MathUtils.damp(
        orbGroup.rotation.x,
        targetTiltX,
        4.5,
        dt
      );
      orbGroup.rotation.y = THREE.MathUtils.damp(
        orbGroup.rotation.y,
        targetTiltY,
        4.5,
        dt
      );

      // Update 48 Radial Sound-Wave Spectrum Bars
      const ringRadius = 1.98;
      for (let i = 0; i < BAR_COUNT; i++) {
        const angle = (i / BAR_COUNT) * Math.PI * 2 + elapsed * 0.35;
        const harmonic =
          Math.sin(angle * 4 + elapsed * 5.2) * 0.5 +
          Math.cos(angle * 7 - elapsed * 3.8) * 0.3 +
          0.2;
        const ampBoost =
          0.28 + Math.max(0, smoothedAmp * pal.waveScale * (0.75 + harmonic * 0.95));

        _radialDir.set(Math.cos(angle), Math.sin(angle), 0);
        _vPos.copy(_radialDir).multiplyScalar(ringRadius + ampBoost * 0.22);
        _qRot.setFromUnitVectors(_upAxis, _radialDir);
        _vScale.set(1, ampBoost * 2.1, 1);

        _m4.compose(_vPos, _qRot, _vScale);
        waveBars.setMatrixAt(i, _m4);
      }
      waveBars.instanceMatrix.needsUpdate = true;

      // Update 18 Orbital Resonance Nodes
      for (let i = 0; i < NODE_COUNT; i++) {
        const phi = (i / NODE_COUNT) * Math.PI * 2 + elapsed * 0.45;
        const theta = Math.sin(elapsed * 0.9 + i * 0.8) * 0.65;
        const r = 1.56 + 0.14 * Math.sin(elapsed * 2 + i);
        _vPos.set(
          Math.cos(phi) * Math.cos(theta) * r,
          Math.sin(theta) * r,
          Math.sin(phi) * Math.cos(theta) * r
        );
        _euler.set(0, phi, 0);
        _qRot.setFromEuler(_euler);
        const s = 0.85 + smoothedAmp * 0.55;
        _vScale.set(s, s, s);
        _m4.compose(_vPos, _qRot, _vScale);
        orbitalNodes.setMatrixAt(i, _m4);
      }
      orbitalNodes.instanceMatrix.needsUpdate = true;

      // Outer Ripple Halo breathing
      const h1 = 1 + ((elapsed * 0.55) % 0.36) * (0.6 + smoothedAmp);
      haloRing1.scale.setScalar(h1);
      haloMat1.opacity =
        (curState === 'listening' || curState === 'speaking' ? 0.35 : 0.14) *
        (1 - ((elapsed * 0.55) % 0.36) / 0.36);

      const h2 = 1 + (((elapsed + 0.35) * 0.45) % 0.34) * (0.5 + smoothedAmp);
      haloRing2.scale.setScalar(h2);
      haloMat2.opacity =
        (curState === 'listening' || curState === 'speaking' ? 0.26 : 0.1) *
        (1 - (((elapsed + 0.35) * 0.45) % 0.34) / 0.34);

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (disposed || contextIsLost || prefersReducedMotion || rafId) return;
      const tick = (now: number) => {
        if (disposed || contextIsLost) {
          rafId = 0;
          return;
        }
        advanceScene(now);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      if (initTimerId) {
        window.clearTimeout(initTimerId);
        initTimerId = 0;
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      setContextLost(true);
    };

    const onContextRestored = () => {
      if (disposed) return;
      contextIsLost = false;
      setContextLost(false);
      advanceScene(performance.now());
      startLoop();
    };

    domEl.addEventListener('webglcontextlost', onContextLost);
    domEl.addEventListener('webglcontextrestored', onContextRestored);

    // Initial synchronous draw + GPU fence check before starting loop
    advanceScene(performance.now());
    initTimerId = scheduleAfterDraw(renderer, () => {
      startLoop();
    });

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (initTimerId) window.clearTimeout(initTimerId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);
      disposeObject3DTree(scene);
      setup.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [amplitudeRef]);

  const render2DFallbackOrb = (notice?: string) => (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#FAF4EB]">
      <div
        className={`w-32 h-32 rounded-full border-4 flex items-center justify-center transition-all ${
          assistantState === 'listening'
            ? 'border-[#1F5E3B] bg-emerald-50'
            : assistantState === 'thinking'
            ? 'border-[#A46434] bg-[#E8DAC8]'
            : assistantState === 'speaking'
            ? 'border-[#B88635] bg-[#FAF4EB]'
            : 'border-[#2A1810] bg-[#FFFDF8]'
        }`}
      >
        <div className="w-16 h-16 rounded-full bg-[#2A1810]" />
      </div>
      <p className="mt-4 text-xs font-semibold text-[#2A1810]">{stateLabel}</p>
      {notice && <p className="mt-1 text-[11px] text-stone-600">{notice}</p>}
    </div>
  );

  if (webglUnavailable) {
    return (
      <div
        className={`relative w-full ${heightClassName} rounded-2xl border border-[#DFCEB8] overflow-hidden bg-[#FAF4EB]`}
      >
        {render2DFallbackOrb('Static 2D orb active (WebGL unavailable)')}
      </div>
    );
  }

  return (
    <div className={`relative w-full ${heightClassName} rounded-2xl overflow-hidden border border-[#DFCEB8] bg-[#FAF4EB]`}>
      <div
        ref={containerRef}
        className={`w-full h-full ${contextLost ? 'hidden' : ''}`}
        role="img"
        aria-label={`3D Voice Assistant Orb in ${assistantState} state`}
      />
      {contextLost && (
        <div className="absolute inset-0 z-10">
          {render2DFallbackOrb('3D orb paused (graphics context interrupted)')}
        </div>
      )}
    </div>
  );
};
