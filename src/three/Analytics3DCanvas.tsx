import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BarChart3, Box } from 'lucide-react';
import {
  Destination,
  GeneratedItinerary,
} from '../types/tourism';
import { detectWebGLSupport, tamilNaduElevationAt } from '../domain/map-3d';
import {
  createStudioRenderer,
  disposeObject3DTree,
  scheduleAfterDraw,
} from './webglRendererUtils';

export type Analytics3DMode = 'sustainability' | 'budget' | 'distance';

interface Analytics3DCanvasProps {
  mode: Analytics3DMode;
  itinerary: GeneratedItinerary;
  destinations: Destination[];
  heightClassName?: string;
}

export const Analytics3DCanvas: React.FC<Analytics3DCanvasProps> = ({
  mode,
  itinerary,
  destinations,
  heightClassName = 'h-[260px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglSupported] = useState(() => detectWebGLSupport().supported);
  const [contextLost, setContextLost] = useState(false);
  const [show2DFallback, setShow2DFallback] = useState(
    () => !webglSupported
  );

  // Prepare normalized numeric data series for both 3D geometry & accessible 2D view
  const series = React.useMemo(() => {
    if (mode === 'sustainability') {
      const p = itinerary.sustainability.pillars;
      return [
        {
          label: 'Transport CO₂',
          valueText: `${p.transportCarbonScore}/${p.transportMax}`,
          ratio: p.transportCarbonScore / p.transportMax,
          colorHex: 0x2a1810,
        },
        {
          label: 'Decongestion',
          valueText: `${p.decongestionScore}/${p.decongestionMax}`,
          ratio: p.decongestionScore / p.decongestionMax,
          colorHex: 0x1f5e3b,
        },
        {
          label: 'Local Economy',
          valueText: `${p.localEconomyScore}/${p.localEconomyMax}`,
          ratio: p.localEconomyScore / p.localEconomyMax,
          colorHex: 0xb88635,
        },
        {
          label: 'Pace Efficiency',
          valueText: `${p.paceEfficiencyScore}/${p.paceEfficiencyMax}`,
          ratio: p.paceEfficiencyScore / p.paceEfficiencyMax,
          colorHex: 0x462a1d,
        },
      ];
    }

    if (mode === 'budget') {
      const b = itinerary.budget;
      const total = Math.max(1, b.grandTotalINR);
      return [
        {
          label: 'Stay',
          valueText: `₹${b.accommodationTotalINR.toLocaleString('en-IN')}`,
          ratio: b.accommodationTotalINR / total,
          colorHex: 0x2a1810,
        },
        {
          label: 'Transit',
          valueText: `₹${b.transportTotalINR.toLocaleString('en-IN')}`,
          ratio: b.transportTotalINR / total,
          colorHex: 0xa46434,
        },
        {
          label: 'Food',
          valueText: `₹${b.foodAndCulinaryTotalINR.toLocaleString('en-IN')}`,
          ratio: b.foodAndCulinaryTotalINR / total,
          colorHex: 0xb88635,
        },
        {
          label: 'Sites',
          valueText: `₹${b.monumentsAndGuidesTotalINR.toLocaleString('en-IN')}`,
          ratio: b.monumentsAndGuidesTotalINR / total,
          colorHex: 0x1f5e3b,
        },
        {
          label: 'Buffer',
          valueText: `₹${b.contingencyBufferINR.toLocaleString('en-IN')}`,
          ratio: b.contingencyBufferINR / total,
          colorHex: 0x78716c,
        },
      ];
    }

    // distance elevation profile across stops
    const maxKm = Math.max(
      1,
      ...itinerary.days.map((d) => d.legDistanceKm || 0)
    );
    return itinerary.days.map((day, idx) => {
      const destObj = destinations.find((d) => d.id === day.destinationId);
      const elev = destObj
        ? tamilNaduElevationAt(destObj.coordinates.lat, destObj.coordinates.lng)
        : 0.4;
      return {
        label: `D${idx + 1}: ${day.destinationName.split(' (')[0]}`,
        valueText: `${day.legDistanceKm} km`,
        ratio: Math.max(0.2, (day.legDistanceKm / maxKm) * 0.6 + elev * 0.28),
        colorHex: day.isHiddenGem ? 0x1f5e3b : 0x2a1810,
      };
    });
  }, [mode, itinerary, destinations]);

  useEffect(() => {
    if (show2DFallback) return;
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let studio: ReturnType<typeof createStudioRenderer>;
    try {
      studio = createStudioRenderer(container);
    } catch {
      setShow2DFallback(true);
      return;
    }

    const { renderer, isSoftwareGl, pmremTexture } = studio;
    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    let frameId = 0;
    let destroyed = false;
    let contextIsLost = false;
    let busy = false;
    let dirty = false;

    const onLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      frameId = 0;
      setContextLost(true);
    };
    const onRestored = () => {
      if (destroyed) return;
      contextIsLost = false;
      setContextLost(false);
      requestRender();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfaf4eb);
    scene.fog = new THREE.FogExp2(0xfaf4eb, 0.035);
    scene.environment = pmremTexture;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 80);
    camera.position.set(0, 4.4, 7.6);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl && !prefersReducedMotion;
    controls.enablePan = false;
    controls.minDistance = 4.5;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI / 2 - 0.12;
    controls.minPolarAngle = 0.25;
    controls.target.set(0, 0.9, 0);

    scene.add(new THREE.HemisphereLight(0xfef9f0, 0x9b8c74, 0.9));
    const key = new THREE.DirectionalLight(0xfff0d4, 1.5);
    key.position.set(6, 10, 6);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(512, 512);
    }
    scene.add(key);

    // Sculpted sandstone courtyard disc
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.5, 0.24, 36),
      new THREE.MeshStandardMaterial({
        color: 0xe8dac8,
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    baseDisc.position.y = -0.12;
    baseDisc.receiveShadow = !isSoftwareGl;
    scene.add(baseDisc);

    const dataGroup = new THREE.Group();
    const count = Math.max(1, series.length);
    const span = Math.min(5.6, count * 1.15);
    const goldCapMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.22,
      metalness: 0.88,
    });
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xd6cbba,
      roughness: 0.72,
      metalness: 0.1,
    });

    const routePts: THREE.Vector3[] = [];
    series.forEach((item, idx) => {
      const x =
        count === 1 ? 0 : -span / 2 + (idx / (count - 1)) * span;
      const colHeight = 0.45 + Math.min(1, Math.max(0.08, item.ratio)) * 2.55;

      // Composite 3-part architectural column: plinth collar + shaft + brass finial
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.42, 0.14, 12),
        collarMat
      );
      pedestal.position.set(x, 0.07, 0);

      const shaftMat = new THREE.MeshStandardMaterial({
        color: item.colorHex,
        roughness: 0.45,
        metalness: 0.22,
      });
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.32, colHeight, 12),
        shaftMat
      );
      shaft.position.set(x, 0.14 + colHeight / 2, 0);
      shaft.castShadow = !isSoftwareGl;

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.28, 0.09, 12),
        goldCapMat
      );
      cap.position.set(x, 0.14 + colHeight + 0.045, 0);

      dataGroup.add(pedestal, shaft, cap);
      routePts.push(new THREE.Vector3(x, 0.24 + colHeight + 0.12, 0));
    });

    // For distance profile mode, span an arched brass route ribbon linking every day's peak
    if (mode === 'distance' && routePts.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(routePts);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 48, 0.055, 8, false),
        goldCapMat
      );
      dataGroup.add(tube);
    }

    scene.add(dataGroup);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();

    const requestRender = () => {
      if (destroyed || contextIsLost) return;
      if (busy) {
        dirty = true;
        return;
      }
      busy = true;
      frameId = requestAnimationFrame(() => {
        if (destroyed || contextIsLost) {
          busy = false;
          return;
        }
        dirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          busy = false;
          if (!destroyed && !contextIsLost && dirty) requestRender();
        };
        if (isSoftwareGl) frameId = scheduleAfterDraw(renderer, done);
        else done();
      });
    };

    const tick = () => {
      if (destroyed || contextIsLost) return;
      const dt = Math.min(0.1, clock.getDelta());
      if (!prefersReducedMotion) {
        dataGroup.rotation.y += dt * 0.18;
      }
      controls.update();
      renderer.render(scene, camera);
      if (prefersReducedMotion) return;
      if (isSoftwareGl) frameId = scheduleAfterDraw(renderer, tick);
      else frameId = requestAnimationFrame(tick);
    };

    controls.addEventListener('change', requestRender);
    const onResize = () => {
      if (!container || destroyed) return;
      const rw = Math.max(1, container.clientWidth);
      const rh = Math.max(1, container.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    if (prefersReducedMotion) requestRender();
    else tick();

    return () => {
      destroyed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      disposeObject3DTree(scene);
      studio.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [series, mode, show2DFallback]);

  return (
    <div className="border border-[#DFCEB8] rounded-xl bg-[#FAF4EB] overflow-hidden">
      <div className="px-4 py-2.5 bg-[#FFFDF8] border-b border-[#DFCEB8] flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#2A1810] inline-flex items-center gap-1.5">
          <Box className="w-3.5 h-3.5 text-[#A46434]" />
          <span>
            {mode === 'sustainability'
              ? '3D Sustainability Pillars Monument'
              : mode === 'budget'
              ? '3D Budget Allocation Towers'
              : '3D Route Distance & Elevation Ribbon'}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setShow2DFallback((v) => !v)}
          className="px-2.5 py-1 text-[11px] font-semibold border border-[#DFCEB8] bg-white rounded text-[#2A1810] hover:bg-[#E8DAC8]/50 inline-flex items-center gap-1 cursor-pointer"
        >
          <BarChart3 className="w-3 h-3" />
          <span>{show2DFallback ? 'Show 3D View' : '2D Chart View'}</span>
        </button>
      </div>

      {show2DFallback || !webglSupported ? (
        <div className="p-4 space-y-2.5">
          {series.map((item, idx) => (
            <div key={idx} className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-stone-800">{item.label}</span>
                <span className="font-mono tabular-nums font-semibold text-stone-900">
                  {item.valueText}
                </span>
              </div>
              <div className="w-full h-2 bg-[#E8DAC8] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2A1810] rounded-full"
                  style={{ width: `${Math.min(100, Math.round(item.ratio * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative">
          <div ref={mountRef} className={`w-full ${heightClassName}`} />
          {contextLost && (
            <div className="absolute inset-0 bg-[#FAF4EB]/95 p-4 flex flex-col justify-center space-y-2">
              <p className="text-xs font-semibold text-[#2A1810]">
                WebGL context paused — displaying 2D metrics while restoring…
              </p>
              {series.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs">
                  <span className="text-stone-700">{item.label}</span>
                  <span className="font-mono font-semibold text-stone-900">
                    {item.valueText}
                  </span>
                </div>
              ))}
            </div>
          )}
          {/* Accessible Numeric Legend Strip */}
          <div className="px-3 py-2 bg-[#FFFDF8] border-t border-[#DFCEB8] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px]">
            {series.map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-1 text-stone-700">
                <span className="font-semibold text-[#2A1810]">{item.label}:</span>
                <span className="font-mono tabular-nums text-[#854E25]">
                  {item.valueText}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
