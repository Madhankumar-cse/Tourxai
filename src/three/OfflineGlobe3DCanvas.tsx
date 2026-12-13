import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Compass, Layers, Mountain, RotateCcw } from 'lucide-react';
import { Destination, OfflineDestinationPack } from '../types/tourism';
import {
  detectWebGLSupport,
  latLngToWorldXZ,
  tamilNaduElevationAt,
  tamilNaduLandMask,
  worldGroundHeightAt,
  worldXZToLatLng,
} from '../domain/map-3d';
import { isAreaMapAvailableOffline } from '../domain/offline-storage';
import {
  createStudioRenderer,
  disposeObject3DTree,
  scheduleAfterDraw,
} from './webglRendererUtils';

export interface OfflineGlobe3DCanvasProps {
  destinations: Destination[];
  packs: Record<string, OfflineDestinationPack>;
  selectedDestinationId: string | null;
  downloadingProgressMap: Record<string, number>;
  isOffline: boolean;
  onSelectDestination: (destId: string) => void;
  onSelectUndownloaded?: (destId: string) => void;
}

interface MarkerRecord {
  destId: string;
  isOfflineReady: boolean;
  group: THREE.Group;
  ring: THREE.Mesh;
  worldPos: THREE.Vector3;
}

interface ScreenBadge {
  id: string;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  isDownloaded: boolean;
  progress?: number;
}

// Reusable module-level vectors to guarantee zero per-frame heap allocations
const _projVec = new THREE.Vector3();
const _goalCam = new THREE.Vector3(0, 14.2, 16.0);
const _goalTarget = new THREE.Vector3(0, 0.4, 0.4);

export const OfflineGlobe3DCanvas: React.FC<OfflineGlobe3DCanvasProps> = ({
  destinations,
  packs,
  selectedDestinationId,
  downloadingProgressMap,
  isOffline,
  onSelectDestination,
  onSelectUndownloaded,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglSupported] = useState(() => detectWebGLSupport().supported);
  const [contextLost, setContextLost] = useState(false);
  const [badges, setBadges] = useState<ScreenBadge[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [cameraGoalNonce, setCameraGoalNonce] = useState(0);

  const selectedRef = useRef<string | null>(selectedDestinationId);
  const hoveredRef = useRef<string | null>(hoveredId);
  const packsRef = useRef(packs);
  const progressRef = useRef(downloadingProgressMap);

  selectedRef.current = selectedDestinationId;
  hoveredRef.current = hoveredId;
  packsRef.current = packs;
  progressRef.current = downloadingProgressMap;

  const downloadedIdsKey = useMemo(() => {
    return destinations
      .filter((d) => isAreaMapAvailableOffline(packs[d.id]))
      .map((d) => d.id)
      .sort()
      .join(',');
  }, [destinations, packs]);

  const downloadingKey = useMemo(() => {
    return Object.entries(downloadingProgressMap)
      .map(([id, pct]) => `${id}:${Math.round(pct)}`)
      .sort()
      .join(',');
  }, [downloadingProgressMap]);

  // Smooth camera focus when user picks a downloaded area
  useEffect(() => {
    if (!selectedDestinationId) {
      _goalCam.set(0, 14.2, 16.0);
      _goalTarget.set(0, 0.4, 0.4);
      return;
    }
    const dest = destinations.find((d) => d.id === selectedDestinationId);
    if (!dest) return;
    const xz = latLngToWorldXZ(dest.coordinates.lat, dest.coordinates.lng);
    const groundY = worldGroundHeightAt(xz.x, xz.z);
    _goalTarget.set(xz.x, groundY + 0.3, xz.z);
    _goalCam.set(xz.x + 2.8, groundY + 5.8, xz.z + 6.4);
  }, [selectedDestinationId, destinations, cameraGoalNonce]);

  useEffect(() => {
    if (!webglSupported) return;
    const container = containerRef.current;
    if (!container) return;

    let studio: ReturnType<typeof createStudioRenderer>;
    try {
      studio = createStudioRenderer(container, { alpha: false });
    } catch {
      setContextLost(true);
      return;
    }

    const { renderer, isSoftwareGl, pmremTexture } = studio;
    const canvasEl = renderer.domElement;

    canvasEl.style.display = 'block';
    canvasEl.style.width = '100%';
    canvasEl.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvasEl);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1E120C');
    scene.fog = new THREE.FogExp2('#1E120C', 0.015);
    scene.environment = pmremTexture;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.copy(_goalCam);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4.5;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.target.copy(_goalTarget);
    controls.update();

    let isUserInteracting = false;
    const handleStart = () => {
      isUserInteracting = true;
    };
    controls.addEventListener('start', handleStart);

    // Calibrated lighting
    const hemi = new THREE.HemisphereLight('#FAF4EB', '#2A1810', 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3DC', 1.65);
    keyLight.position.set(11, 18, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 45;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -14;
      keyLight.shadow.bias = -0.001;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#E8DAC8', 0.55);
    rimLight.position.set(-12, 8, -10);
    scene.add(rimLight);

    // Low-poly mobile-optimized Tamil Nadu relief terrain mesh
    const segs = isSoftwareGl ? 32 : 48;
    const terrainGeo = new THREE.PlaneGeometry(20, 24, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const downloadedPacksList = destinations
      .map((d) => packsRef.current[d.id])
      .filter((p): p is OfflineDestinationPack => isAreaMapAvailableOffline(p));

    const cOcean = new THREE.Color('#192D32');
    const cMutedLand = new THREE.Color('#574B42'); // Uncached land clearly muted warm stone
    const cMutedPeak = new THREE.Color('#736255');
    const cActiveLow = new THREE.Color('#1F5E3B'); // Verified offline emerald terrain
    const cActiveHigh = new THREE.Color('#D49B42'); // Verified offline highland gold
    const cTmp = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const { lat, lng } = worldXZToLatLng(vx, vz);
      const mask = tamilNaduLandMask(lat, lng);
      const elev = tamilNaduElevationAt(lat, lng);
      posAttr.setY(i, elev);

      if (mask <= 0.05) {
        cTmp.copy(cOcean);
      } else {
        // Check if vertex falls inside any verified downloaded bounding box
        const isInsideDownloaded = downloadedPacksList.some((pack) => {
          const box = pack.terrainBoundingBox;
          if (!box) return false;
          return (
            lat >= box.minLat &&
            lat <= box.maxLat &&
            lng >= box.minLng &&
            lng <= box.maxLng
          );
        });

        const hNorm = Math.min(1, Math.max(0, elev / 2.1));
        if (isInsideDownloaded) {
          cTmp.copy(cActiveLow).lerp(cActiveHigh, hNorm);
        } else {
          cTmp.copy(cMutedLand).lerp(cMutedPeak, hNorm);
        }
      }
      colors[i * 3] = cTmp.r;
      colors[i * 3 + 1] = cTmp.g;
      colors[i * 3 + 2] = cTmp.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.08,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = !isSoftwareGl;
    scene.add(terrainMesh);

    // Subtle elevation wireframe contour overlay for cartographic clarity
    const wireMat = new THREE.MeshBasicMaterial({
      color: '#B88635',
      wireframe: true,
      transparent: true,
      opacity: 0.06,
    });
    const wireMesh = new THREE.Mesh(terrainGeo, wireMat);
    wireMesh.position.y = 0.015;
    scene.add(wireMesh);

    // Destination Beacons (strict separation between verified offline vs uncached)
    const markers: MarkerRecord[] = [];
    const hitMeshes: THREE.Object3D[] = [];

    const matDownloadedSpire = new THREE.MeshStandardMaterial({
      color: '#E5A93C',
      emissive: '#9A6312',
      emissiveIntensity: 0.5,
      metalness: 0.45,
      roughness: 0.25,
    });
    const matDownloadedBase = new THREE.MeshStandardMaterial({
      color: '#1F5E3B',
      emissive: '#14532D',
      emissiveIntensity: 0.4,
      roughness: 0.35,
    });
    const matUncached = new THREE.MeshStandardMaterial({
      color: '#78716C',
      roughness: 0.85,
      transparent: true,
      opacity: 0.48,
    });
    const matDownloading = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const spireGeo = new THREE.ConeGeometry(0.16, 0.56, 6);
    const plinthGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.1, 6);
    const smallPinGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const ringGeo = new THREE.RingGeometry(0.27, 0.36, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const hitGeo = new THREE.SphereGeometry(0.45, 8, 8);

    for (const dest of destinations) {
      const pack = packsRef.current[dest.id];
      const offlineReady = isAreaMapAvailableOffline(pack);
      const isDownloading = progressRef.current[dest.id] !== undefined;

      const xz = latLngToWorldXZ(dest.coordinates.lat, dest.coordinates.lng);
      const groundY = worldGroundHeightAt(xz.x, xz.z);
      const group = new THREE.Group();
      group.position.set(xz.x, groundY, xz.z);

      const ringMat = new THREE.MeshBasicMaterial({
        color: isDownloading
          ? '#38BDF8'
          : offlineReady
            ? '#34D399'
            : '#78716C',
        transparent: true,
        opacity: isDownloading ? 0.9 : offlineReady ? 0.78 : 0.22,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.04;
      group.add(ring);

      if (offlineReady) {
        const plinth = new THREE.Mesh(plinthGeo, matDownloadedBase);
        plinth.position.y = 0.05;
        const spire = new THREE.Mesh(spireGeo, matDownloadedSpire);
        spire.position.y = 0.38;
        spire.castShadow = !isSoftwareGl;
        group.add(plinth, spire);
      } else if (isDownloading) {
        const pin = new THREE.Mesh(smallPinGeo, matDownloading);
        pin.position.y = 0.22;
        group.add(pin);
      } else {
        const pin = new THREE.Mesh(smallPinGeo, matUncached);
        pin.position.y = 0.12;
        group.add(pin);
      }

      const hitProxy = new THREE.Mesh(hitGeo, hitMat);
      hitProxy.position.y = 0.25;
      hitProxy.userData = { destId: dest.id, offlineReady };
      group.add(hitProxy);
      hitMeshes.push(hitProxy);

      scene.add(group);
      markers.push({
        destId: dest.id,
        isOfflineReady: offlineReady,
        group,
        ring,
        worldPos: new THREE.Vector3(xz.x, groundY + 0.65, xz.z),
      });
    }

    // Interaction Raycaster
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      const topId =
        hits.length > 0 ? (hits[0].object.userData.destId as string) : null;
      if (topId !== hoveredRef.current) {
        setHoveredId(topId);
      }
      renderer.domElement.style.cursor = topId ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const distMoved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (distMoved > 6) return; // drag orbit, not click
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const { destId, offlineReady } = hits[0].object.userData as {
          destId: string;
          offlineReady: boolean;
        };
        isUserInteracting = false;
        if (offlineReady) {
          onSelectDestination(destId);
        } else {
          onSelectUndownloaded?.(destId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let disposed = false;
    let contextIsLost = false;
    let firstFrameNotified = false;
    let frameCounter = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      if (disposed || contextIsLost) return;
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      if (!isUserInteracting) {
        camera.position.lerp(_goalCam, 0.06);
        controls.target.lerp(_goalTarget, 0.06);
      }
      controls.update();

      // Subtle beacon animation (zero allocations)
      for (let i = 0; i < markers.length; i++) {
        const m = markers[i];
        const isSel = m.destId === selectedRef.current;
        const pct = progressRef.current[m.destId];
        if (pct !== undefined) {
          const pulse = 1 + Math.sin(elapsed * 5.0) * 0.25;
          m.ring.scale.setScalar(pulse);
        } else if (isSel) {
          const pulse = 1.25 + Math.sin(elapsed * 3.0) * 0.12;
          m.ring.scale.setScalar(pulse);
        } else if (m.isOfflineReady) {
          m.ring.scale.setScalar(1.0);
        }
      }

      renderer.render(scene, camera);

      if (!firstFrameNotified) {
        firstFrameNotified = true;
        scheduleAfterDraw(renderer, () => {
          // GPU frame ready hook
        });
      }

      // Project crisp HTML labels every 3rd frame to keep UI smooth on low-end mobile
      frameCounter++;
      if (frameCounter % 3 === 0) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const nextBadges: ScreenBadge[] = [];

        for (let i = 0; i < markers.length; i++) {
          const m = markers[i];
          const pct = progressRef.current[m.destId];
          const isImportant =
            m.destId === selectedRef.current ||
            m.destId === hoveredRef.current ||
            m.isOfflineReady ||
            pct !== undefined;

          if (!isImportant) continue;

          _projVec.copy(m.worldPos).project(camera);
          const visible =
            _projVec.z < 1 &&
            _projVec.x >= -0.95 &&
            _projVec.x <= 0.95 &&
            _projVec.y >= -0.95 &&
            _projVec.y <= 0.95;

          const dest = destinations.find((d) => d.id === m.destId);
          if (!dest) continue;

          nextBadges.push({
            id: m.destId,
            name: dest.name.split(' (')[0],
            x: ((_projVec.x + 1) * 0.5) * w,
            y: ((-_projVec.y + 1) * 0.5) * h,
            visible,
            isDownloaded: m.isOfflineReady,
            progress: pct,
          });
        }
        setBadges(nextBadges);
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      setContextLost(true);
    };

    const handleContextRestored = () => {
      if (disposed) return;
      contextIsLost = false;
      setContextLost(false);
      animate();
    };

    canvasEl.addEventListener('webglcontextlost', handleContextLost);
    canvasEl.addEventListener('webglcontextrestored', handleContextRestored);

    animate();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleStart);
      controls.dispose();
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      canvasEl.removeEventListener('pointermove', onPointerMove);
      canvasEl.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('webglcontextlost', handleContextLost);
      canvasEl.removeEventListener('webglcontextrestored', handleContextRestored);
      disposeObject3DTree(scene);
      studio.dispose();
      if (canvasEl.parentNode === container) {
        container.removeChild(canvasEl);
      }
    };
  }, [
    webglSupported,
    destinations,
    downloadedIdsKey,
    downloadingKey,
    onSelectDestination,
    onSelectUndownloaded,
  ]);

  const downloadedCount = useMemo(
    () =>
      destinations.filter((d) => isAreaMapAvailableOffline(packs[d.id])).length,
    [destinations, packs]
  );

  const downloadedList = useMemo(
    () => destinations.filter((d) => isAreaMapAvailableOffline(packs[d.id])),
    [destinations, packs]
  );

  const renderFallbackList = (title: string, subtitle: string) => (
    <div className="bg-[#1E120C] text-stone-100 rounded-2xl border border-[#462A1D] p-6 space-y-4 h-full overflow-y-auto">
      <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
        <Mountain className="w-4 h-4 shrink-0" />
        <span>{title}</span>
      </div>
      <p className="text-xs text-[#E8DAC8]">{subtitle}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {downloadedList.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => onSelectDestination(d.id)}
            className={`text-start p-3 rounded-xl border text-xs cursor-pointer ${
              selectedDestinationId === d.id
                ? 'bg-[#1F5E3B]/70 border-emerald-400 text-white'
                : 'bg-white/5 border-white/10 text-stone-200 hover:bg-white/10'
            }`}
          >
            <div className="font-semibold">{d.name}</div>
            <div className="text-stone-400 font-mono text-[11px] mt-0.5">
              {d.coordinates.lat.toFixed(3)}°N, {d.coordinates.lng.toFixed(3)}°E
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  // Honest 2D fallback if WebGL is completely unsupported on device
  if (!webglSupported) {
    return renderFallbackList(
      'WebGL 3D Unavailable — Offline Elevation List View',
      'Your device browser does not expose hardware/software WebGL. Downloaded area terrain packs and verified coordinates remain accessible below.'
    );
  }

  return (
    <div className="relative h-[420px] sm:h-[480px] rounded-2xl overflow-hidden border border-[#DFCEB8] bg-[#1E120C]">
      <div
        ref={containerRef}
        className={`w-full h-full ${contextLost ? 'hidden' : ''}`}
      />
      {contextLost && (
        <div className="absolute inset-0 z-20 p-4">
          {renderFallbackList(
            '3D Graphics Context Paused — 2D Offline List Active',
            'Your device paused WebGL rendering to preserve graphics memory. Downloaded terrain packs remain accessible below and 3D will resume automatically when graphics resources recover.'
          )}
        </div>
      )}

      {/* Projected Screen Badges (no backdrop blur over WebGL canvas) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {badges.map((b) =>
          b.visible ? (
            <div
              key={b.id}
              style={{
                transform: `translate(${Math.round(b.x)}px, ${Math.round(b.y)}px) translate(-50%, -120%)`,
              }}
              className={`absolute top-0 left-0 px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap shadow-sm border ${
                b.progress !== undefined
                  ? 'bg-sky-950/90 text-sky-200 border-sky-400/50'
                  : b.isDownloaded
                    ? b.id === selectedDestinationId
                      ? 'bg-[#A46434] text-white border-amber-200 font-semibold'
                      : 'bg-[#1F5E3B]/90 text-emerald-100 border-emerald-400/40'
                    : 'bg-stone-900/90 text-stone-300 border-stone-600'
              }`}
            >
              {b.name}
              {b.progress !== undefined
                ? ` (${Math.round(b.progress)}%)`
                : !b.isDownloaded
                  ? ' · Not Downloaded'
                  : ''}
            </div>
          ) : null
        )}
      </div>

      {/* Top-left Mode & Coverage Telemetry */}
      <div className="absolute top-3 start-3 pointer-events-none space-y-1.5">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#2A1810]/95 border border-amber-500/30 text-xs text-stone-100 shadow-sm">
          <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="font-semibold">
            {isOffline ? 'Offline 3D Terrain Vault' : '3D Offline Terrain Preview'}
          </span>
          <span className="font-mono text-emerald-300">
            {downloadedCount}/{destinations.length} Ready
          </span>
        </div>
      </div>

      {/* Top-right Camera Reset Control */}
      <div className="absolute top-3 end-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            onSelectDestination('');
            setCameraGoalNonce((n) => n + 1);
          }}
          className="px-2.5 py-1.5 rounded-lg bg-[#2A1810]/95 hover:bg-[#462A1D] text-stone-100 border border-white/20 text-xs font-medium inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset 3D View</span>
        </button>
      </div>

      {/* Bottom Legend */}
      <div className="absolute bottom-3 start-3 end-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="inline-flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-lg bg-stone-950/85 border border-white/15 text-[11px] text-stone-200">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
            <span>Downloaded 3D Area</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-stone-500 inline-block" />
            <span>Uncached (Unavailable Offline)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-stone-400">
            <Compass className="w-3 h-3" />
            <span>Drag to rotate · Scroll to zoom</span>
          </span>
        </div>
      </div>
    </div>
  );
};
