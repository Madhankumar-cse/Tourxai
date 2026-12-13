import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ChevronDown,
  ChevronUp,
  Navigation,
  RotateCcw,
  Shield,
} from 'lucide-react';
import {
  Destination,
  DestinationWeatherReport,
  SafetyHelpCategory,
  VerifiedHelpPoint,
} from '../types/tourism';
import {
  buildArchedPathPoints3D,
  detectWebGLSupport,
  latLngToWorldXZ,
  tamilNaduElevationAt,
  tamilNaduLandMask,
  worldGroundHeightAt,
  worldXZToLatLng,
} from '../domain/map-3d';
import {
  createCartographicGridTexture,
  createStudioRenderer,
  disposeObject3DTree,
  scheduleAfterDraw,
} from './webglRendererUtils';

export interface SafetyGlobe3DCanvasProps {
  destinations: Destination[];
  focusCenter: { lat: number; lng: number; label: string };
  helpPoints: VerifiedHelpPoint[];
  selectedHelpPointId: string | null;
  weatherReportsByDestId?: Record<string, DestinationWeatherReport>;
  visibleLayers: Record<SafetyHelpCategory, boolean> & { weatherAlerts: boolean };
  onToggleLayer: (layer: SafetyHelpCategory | 'weatherAlerts') => void;
  onSelectHelpPoint: (id: string) => void;
  labels: {
    hospitals: string;
    police: string;
    pharmacies: string;
    weatherZones: string;
  };
}

interface ProjectedTag {
  id: string;
  name: string;
  category: SafetyHelpCategory | 'hub';
  x: number;
  y: number;
  visible: boolean;
  isSelected: boolean;
}

// Reusable math objects (zero GC churn inside animation/render callbacks)
const _proj = new THREE.Vector3();
const _camGoal = new THREE.Vector3(0, 11.5, 13.5);
const _targetGoal = new THREE.Vector3(0, 0.4, 0.2);

function buildCompositeHelpMarker(category: SafetyHelpCategory): THREE.Group {
  const group = new THREE.Group();

  if (category === 'hospital') {
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.17, 0.06, 8),
      new THREE.MeshStandardMaterial({ color: '#2A1810', roughness: 0.45, metalness: 0.2 })
    );
    plinth.position.y = 0.03;

    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.28, 0.18),
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.28, metalness: 0.08 })
    );
    tower.position.y = 0.2;
    tower.castShadow = true;

    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.14, 0.2),
      new THREE.MeshStandardMaterial({
        color: '#10B981',
        emissive: '#047857',
        emissiveIntensity: 0.4,
        roughness: 0.25,
      })
    );
    crossV.position.y = 0.21;

    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.05, 0.2),
      new THREE.MeshStandardMaterial({
        color: '#10B981',
        emissive: '#047857',
        emissiveIntensity: 0.4,
        roughness: 0.25,
      })
    );
    crossH.position.y = 0.21;

    group.add(plinth, tower, crossV, crossH);
    return group;
  }

  if (category === 'police') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.17, 0.06, 8),
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4, metalness: 0.35 })
    );
    base.position.y = 0.03;

    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 0.26, 8),
      new THREE.MeshStandardMaterial({
        color: '#1D4ED8',
        emissive: '#1E3A8A',
        emissiveIntensity: 0.35,
        roughness: 0.3,
      })
    );
    column.position.y = 0.19;
    column.castShadow = true;

    const goldCrown = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.14, 8),
      new THREE.MeshStandardMaterial({
        color: '#D49B42',
        metalness: 0.85,
        roughness: 0.2,
      })
    );
    goldCrown.position.y = 0.39;

    group.add(base, column, goldCrown);
    return group;
  }

  if (category === 'pharmacy') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.05, 6),
      new THREE.MeshStandardMaterial({ color: '#2A1810', roughness: 0.5 })
    );
    base.position.y = 0.025;

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.2, 12),
      new THREE.MeshStandardMaterial({
        color: '#1F5E3B',
        emissive: '#14532D',
        emissiveIntensity: 0.3,
        roughness: 0.3,
      })
    );
    body.position.y = 0.15;

    const cap = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.022, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#FFFDF8', roughness: 0.2 })
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.y = 0.27;

    group.add(base, body, cap);
    return group;
  }

  // fire_rescue
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.16, 0.06, 6),
    new THREE.MeshStandardMaterial({ color: '#450A0A', roughness: 0.45 })
  );
  base.position.y = 0.03;

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.09, 0.26, 6),
    new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.3 })
  );
  mast.position.y = 0.19;

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 12),
    new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#B45309',
      emissiveIntensity: 0.65,
      roughness: 0.2,
    })
  );
  beacon.position.y = 0.35;

  group.add(base, mast, beacon);
  return group;
}

export const SafetyGlobe3DCanvas: React.FC<SafetyGlobe3DCanvasProps> = ({
  destinations,
  focusCenter,
  helpPoints,
  selectedHelpPointId,
  weatherReportsByDestId,
  visibleLayers,
  onToggleLayer,
  onSelectHelpPoint,
  labels,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglInfo] = useState(() => detectWebGLSupport());
  const [contextLost, setContextLost] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [projectedTags, setProjectedTags] = useState<ProjectedTag[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  const selectedRef = useRef(selectedHelpPointId);
  const hoveredRef = useRef(hoveredId);
  const onSelectRef = useRef(onSelectHelpPoint);
  selectedRef.current = selectedHelpPointId;
  hoveredRef.current = hoveredId;
  onSelectRef.current = onSelectHelpPoint;

  const filteredHelpPoints = useMemo(() => {
    return helpPoints.filter((p) => visibleLayers[p.category]);
  }, [helpPoints, visibleLayers]);

  const dataSignature = useMemo(() => {
    const ptsKey = filteredHelpPoints
      .map((p) => `${p.id}:${p.category}`)
      .slice(0, 45)
      .join('|');
    const warnKey = weatherReportsByDestId
      ? Object.values(weatherReportsByDestId)
          .filter((r) => r.travelAssessment.status !== 'favorable')
          .map((r) => `${r.destinationId}:${r.travelAssessment.status}`)
          .join(',')
      : '';
    return `${focusCenter.lat.toFixed(4)},${focusCenter.lng.toFixed(4)}|${selectedHelpPointId || ''}|${visibleLayers.weatherAlerts ? 'w1' : 'w0'}|${ptsKey}|${warnKey}`;
  }, [
    focusCenter,
    filteredHelpPoints,
    selectedHelpPointId,
    visibleLayers.weatherAlerts,
    weatherReportsByDestId,
  ]);

  // Set smooth camera goal around focusCenter (tighter zoom around nearby help cluster)
  useEffect(() => {
    const xz = latLngToWorldXZ(focusCenter.lat, focusCenter.lng);
    const groundY = worldGroundHeightAt(xz.x, xz.z);
    _targetGoal.set(xz.x, groundY + 0.15, xz.z);
    _camGoal.set(xz.x + 1.8, groundY + 4.4, xz.z + 4.8);
  }, [focusCenter.lat, focusCenter.lng, resetNonce]);

  useEffect(() => {
    if (!webglInfo.supported) return;
    const container = mountRef.current;
    if (!container) return;

    let studio: ReturnType<typeof createStudioRenderer>;
    try {
      studio = createStudioRenderer(container, { alpha: false });
    } catch {
      setContextLost(true);
      return;
    }
    const { renderer, isSoftwareGl, pmremTexture } = studio;

    let disposed = false;
    let contextIsLost = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      renderDirty = false;
      renderBusy = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      setContextLost(true);
    };
    const handleContextRestored = () => {
      contextIsLost = false;
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1E120C');
    scene.fog = new THREE.FogExp2('#1E120C', 0.018);
    scene.environment = pmremTexture;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 130);
    camera.position.copy(_camGoal);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.8;
    controls.maxDistance = 28;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.target.copy(_targetGoal);
    controls.update();

    let scriptedTransitionActive = true;
    const onControlStart = () => {
      scriptedTransitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    // 3-point warm/cool calibrated studio lighting
    const hemi = new THREE.HemisphereLight('#FAF4EB', '#2A1810', 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3DC', 1.65);
    keyLight.position.set(10, 18, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 45;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -14;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#E8DAC8', 0.55);
    rimLight.position.set(-12, 9, -10);
    scene.add(rimLight);

    // Terrain mesh (identical scene across hardware & software GL)
    const terrainGeo = new THREE.PlaneGeometry(20, 24, 56, 56);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const cOcean = new THREE.Color('#182B30');
    const cCoast = new THREE.Color('#1F5E3B');
    const cHigh = new THREE.Color('#8C6B43');
    const cTmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const { lat, lng } = worldXZToLatLng(vx, vz);
      const mask = tamilNaduLandMask(lat, lng);
      const elev = tamilNaduElevationAt(lat, lng);
      pos.setY(i, elev);

      if (mask <= 0.05) {
        cTmp.copy(cOcean);
      } else {
        const t = Math.min(1, Math.max(0, elev / 2.1));
        cTmp.copy(cCoast).lerp(cHigh, t);
      }
      colors[i * 3] = cTmp.r;
      colors[i * 3 + 1] = cTmp.g;
      colors[i * 3 + 2] = cTmp.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const gridTex = createCartographicGridTexture(renderer);
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: gridTex,
      roughness: 0.82,
      metalness: 0.05,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = !isSoftwareGl;
    scene.add(terrainMesh);

    // Hub / User Location 3-Part Chola Gold Compass Beacon + Search Radius Halo
    const hubXZ = latLngToWorldXZ(focusCenter.lat, focusCenter.lng);
    const hubY = worldGroundHeightAt(hubXZ.x, hubXZ.z);
    const hubGroup = new THREE.Group();
    hubGroup.position.set(hubXZ.x, hubY, hubXZ.z);

    const hubBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.06, 16),
      new THREE.MeshStandardMaterial({ color: '#2A1810', roughness: 0.35 })
    );
    hubBase.position.y = 0.03;

    const hubSpire = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({
        color: '#E5A93C',
        emissive: '#A46434',
        emissiveIntensity: 0.5,
        metalness: 0.85,
        roughness: 0.18,
      })
    );
    hubSpire.position.y = 0.28;

    const searchRing = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 0.88, 36),
      new THREE.MeshBasicMaterial({
        color: '#B88635',
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
      })
    );
    searchRing.rotation.x = -Math.PI / 2;
    searchRing.position.y = 0.05;
    hubGroup.add(hubBase, hubSpire, searchRing);
    scene.add(hubGroup);

    // Verified Weather Warning Domes (only on real non-favorable conditions)
    if (visibleLayers.weatherAlerts && weatherReportsByDestId) {
      for (const dest of destinations) {
        const rep = weatherReportsByDestId[dest.id];
        if (!rep || rep.travelAssessment.status === 'favorable') continue;
        const isAdvisory = rep.travelAssessment.status === 'advisory';
        const dxz = latLngToWorldXZ(dest.coordinates.lat, dest.coordinates.lng);
        const dy = worldGroundHeightAt(dxz.x, dxz.z);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({
            color: isAdvisory ? '#E11D48' : '#F59E0B',
            emissive: isAdvisory ? '#9F1239' : '#B45309',
            emissiveIntensity: 0.35,
            transparent: true,
            opacity: 0.32,
            depthWrite: false,
          })
        );
        dome.position.set(dxz.x, dy + 0.02, dxz.z);
        scene.add(dome);
      }
    }

    // Verified Nearby Help Composite 3D Markers + Hit Proxies
    const hitTargets: THREE.Object3D[] = [];
    const markerAnchors: Array<{
      id: string;
      name: string;
      category: SafetyHelpCategory;
      worldPos: THREE.Vector3;
    }> = [];

    const hitGeo = new THREE.SphereGeometry(0.28, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const selRingGeo = new THREE.RingGeometry(0.22, 0.29, 20);
    selRingGeo.rotateX(-Math.PI / 2);

    for (const pt of filteredHelpPoints) {
      const xz = latLngToWorldXZ(pt.coordinates.lat, pt.coordinates.lng);
      const gy = worldGroundHeightAt(xz.x, xz.z);
      const markerGroup = buildCompositeHelpMarker(pt.category);
      markerGroup.position.set(xz.x, gy, xz.z);

      if (pt.id === selectedHelpPointId) {
        markerGroup.scale.setScalar(1.3);
        const selRing = new THREE.Mesh(
          selRingGeo,
          new THREE.MeshBasicMaterial({
            color: '#FACC15',
            side: THREE.DoubleSide,
          })
        );
        selRing.position.y = 0.04;
        markerGroup.add(selRing);
      }

      const hitProxy = new THREE.Mesh(hitGeo, hitMat);
      hitProxy.position.y = 0.2;
      hitProxy.userData = { helpId: pt.id };
      markerGroup.add(hitProxy);
      hitTargets.push(hitProxy);

      scene.add(markerGroup);
      markerAnchors.push({
        id: pt.id,
        name: pt.name,
        category: pt.category,
        worldPos: new THREE.Vector3(xz.x, gy + 0.48, xz.z),
      });
    }

    // Route Arc to Selected Help Point
    if (selectedHelpPointId) {
      const selPt = filteredHelpPoints.find((p) => p.id === selectedHelpPointId);
      if (selPt) {
        const arcPts = buildArchedPathPoints3D(
          { lat: focusCenter.lat, lng: focusCenter.lng },
          selPt.coordinates,
          18,
          0.35
        ).map((p) => new THREE.Vector3(p.x, p.y, p.z));
        const curve = new THREE.CatmullRomCurve3(arcPts);
        const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.035, 8, false);
        const tubeMat = new THREE.MeshStandardMaterial({
          color: '#34D399',
          emissive: '#059669',
          emissiveIntensity: 0.65,
          roughness: 0.2,
        });
        scene.add(new THREE.Mesh(tubeGeo, tubeMat));
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Throttled Raycaster (20Hz max on pointermove) + Click selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDown = { x: 0, y: 0 };
    let lastMoveCheck = 0;

    const onPointerDown = (e: PointerEvent) => {
      pointerDown = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = Date.now();
      if (now - lastMoveCheck < 50) return;
      lastMoveCheck = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      const hitId =
        hits.length > 0 ? (hits[0].object.userData.helpId as string) : null;
      if (hitId !== hoveredRef.current) {
        setHoveredId(hitId);
        requestRender();
      }
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 6) {
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const id = hits[0].object.userData.helpId as string;
        onSelectRef.current(id);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Coalesced On-Demand Rendering Loop (respects isSoftwareGl via scheduleAfterDraw)
    const clock = new THREE.Clock();

    const updateProjectedLabels = () => {
      if (disposed || contextIsLost) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const tags: ProjectedTag[] = [];

      // Always project Hub marker
      _proj.set(hubXZ.x, hubY + 0.52, hubXZ.z).project(camera);
      if (_proj.z < 1 && Math.abs(_proj.x) <= 0.96 && Math.abs(_proj.y) <= 0.96) {
        tags.push({
          id: '__hub__',
          name: focusCenter.label,
          category: 'hub',
          x: ((_proj.x + 1) * 0.5) * cw,
          y: ((-_proj.y + 1) * 0.5) * ch,
          visible: true,
          isSelected: false,
        });
      }

      // Project top 8 closest + selected + hovered help markers cleanly
      for (let i = 0; i < markerAnchors.length; i++) {
        const m = markerAnchors[i];
        const isSel = m.id === selectedRef.current;
        const isHov = m.id === hoveredRef.current;
        if (!isSel && !isHov && i >= 6) continue;

        _proj.copy(m.worldPos).project(camera);
        if (_proj.z >= 1 || Math.abs(_proj.x) > 0.95 || Math.abs(_proj.y) > 0.95) {
          continue;
        }
        tags.push({
          id: m.id,
          name: m.name,
          category: m.category,
          x: ((_proj.x + 1) * 0.5) * cw,
          y: ((-_proj.y + 1) * 0.5) * ch,
          visible: true,
          isSelected: isSel,
        });
      }
      setProjectedTags(tags);
    };

    function requestRender() {
      if (disposed || contextIsLost) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed || contextIsLost) {
          renderBusy = false;
          return;
        }
        renderDirty = false;
        const delta = Math.min(0.1, clock.getDelta());

        let stillMoving = false;
        if (scriptedTransitionActive) {
          const factor = 1 - Math.exp(-5.5 * delta);
          camera.position.lerp(_camGoal, factor);
          controls.target.lerp(_targetGoal, factor);
          if (
            camera.position.distanceTo(_camGoal) > 0.04 ||
            controls.target.distanceTo(_targetGoal) > 0.04
          ) {
            stillMoving = true;
          } else {
            camera.position.copy(_camGoal);
            controls.target.copy(_targetGoal);
            scriptedTransitionActive = false;
          }
        }

        controls.update();
        renderer.render(scene, camera);
        updateProjectedLabels();

        const done = () => {
          renderBusy = false;
          if (!disposed && !contextIsLost && (renderDirty || stillMoving)) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          frameId = scheduleAfterDraw(renderer, done);
        } else {
          done();
        }
      });
    }

    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('change', onControlChange);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed || contextIsLost) return;
      const rw = Math.max(1, container.clientWidth);
      const rh = Math.max(1, container.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial render pass
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      disposeObject3DTree(scene);
      studio.dispose();
    };
  }, [webglInfo.supported, dataSignature, resetNonce]);

  if (!webglInfo.supported || contextLost) {
    return (
      <div className="bg-[#1E120C] text-stone-100 rounded-2xl border border-[#462A1D] p-6 space-y-3">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
          <Shield className="w-4 h-4 shrink-0" />
          <span>2D Safety Coordinate View (3D WebGL Unavailable)</span>
        </div>
        <p className="text-xs text-[#E8DAC8]">
          Focused Center: {focusCenter.label} ({focusCenter.lat.toFixed(4)}°N,{' '}
          {focusCenter.lng.toFixed(4)}°E). Verified nearby facilities appear in
          the directory beside this panel.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[430px] sm:h-[500px] rounded-2xl overflow-hidden border border-[#DFCEB8] bg-[#1E120C]">
      <div ref={mountRef} className="w-full h-full" />

      {/* Projected Marker Tags (solid surface without backdrop-blur over WebGL) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {projectedTags.map((tag) =>
          tag.visible ? (
            <div
              key={tag.id}
              style={{
                transform: `translate(${Math.round(tag.x)}px, ${Math.round(tag.y)}px) translate(-50%, -115%)`,
              }}
              className={`absolute top-0 left-0 px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap border shadow-sm ${
                tag.category === 'hub'
                  ? 'bg-[#A46434] text-white border-amber-200 font-semibold'
                  : tag.isSelected
                    ? 'bg-[#2A1810] text-amber-300 border-amber-400 font-semibold'
                    : tag.category === 'police'
                      ? 'bg-blue-950/95 text-blue-100 border-blue-400/50'
                      : tag.category === 'hospital'
                        ? 'bg-emerald-950/95 text-emerald-100 border-emerald-400/50'
                        : 'bg-stone-900/95 text-stone-100 border-stone-600'
              }`}
            >
              {tag.name}
            </div>
          ) : null
        )}
      </div>

      {/* Minimal Top-Left Hub Indicator */}
      <div className="absolute top-3 start-3 pointer-events-none">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#2A1810]/95 border border-white/15 text-xs text-stone-100">
          <Navigation className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-semibold">{focusCenter.label}</span>
          <span className="text-stone-400">·</span>
          <span className="font-mono text-[#E8DAC8] tabular-nums">
            {filteredHelpPoints.length} markers
          </span>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Mid-Screen Occlusion) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 max-w-[94%] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setControlsCollapsed((c) => !c)}
          className="px-3 py-1 rounded-t-lg bg-[#2A1810]/95 border border-b-0 border-white/20 text-[11px] font-medium text-[#E8DAC8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>Show Layers</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Hide Layers</span>
            </>
          )}
        </button>

        {!controlsCollapsed && (
          <div className="px-3 py-2 rounded-xl bg-[#2A1810]/95 border border-white/20 flex flex-wrap items-center justify-center gap-1.5 shadow-lg">
            {(
              [
                { key: 'hospital', label: labels.hospitals, swatch: 'bg-emerald-400' },
                { key: 'police', label: labels.police, swatch: 'bg-blue-400' },
                { key: 'pharmacy', label: labels.pharmacies, swatch: 'bg-stone-200' },
                { key: 'weatherAlerts', label: labels.weatherZones, swatch: 'bg-rose-400' },
              ] as const
            ).map((item) => {
              const active = visibleLayers[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleLayer(item.key)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/15 text-white border-white/30'
                      : 'bg-black/25 text-stone-400 border-white/10 hover:text-stone-200'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${item.swatch} shrink-0`} />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setResetNonce((n) => n + 1)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#A46434] text-white hover:bg-[#854E25] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset View</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
