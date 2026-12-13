import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Layers,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  BalancingRecommendation,
  Destination,
  DestinationWeatherReport,
} from '../types/tourism';
import {
  MarkerCategory3D,
  buildArchedPathPoints3D,
  computeCategoryCameraTarget3D,
  getDestinationMarkerCategory3D,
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

export interface TamilNadu3DMapCanvasProps {
  destinations: Destination[];
  visibleDestinations: Destination[];
  selectedDestination: Destination | null;
  routeStops: Destination[];
  balancingAlternatives: BalancingRecommendation[];
  showBalancingArcs: boolean;
  onToggleBalancingArcs: () => void;
  weatherLayerEnabled?: boolean;
  weatherByDestId?: Record<string, DestinationWeatherReport>;
  onToggleWeatherLayer?: () => void;
  onSelectDestination: (destId: string) => void;
  filterKey?: string;
  onSelectCategoryFocus?: (preset: 'overview' | 'nilgiris' | 'coromandel' | 'topdown') => void;
  onFallbackTo2D: () => void;
  labels: {
    playRoute: string;
    pauseRoute: string;
    resetCamera: string;
    overviewPreset: string;
    nilgirisPreset: string;
    coastPreset: string;
    topDownPreset: string;
    balancingArcsLabel: string;
    weatherLayerLabel?: string;
    switch2DFallback: string;
    webglErrorTitle: string;
    webglErrorDesc: string;
    hideControls: string;
    showControls: string;
  };
}

interface ProjectedLabel {
  id: string;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  kind: 'selected' | 'hovered' | 'route' | 'alternative';
  badge?: string;
}

interface MarkerHandle {
  dest: Destination;
  group: THREE.Group;
  haloMesh: THREE.Mesh;
  gemSpinner?: THREE.Object3D;
  category3D: MarkerCategory3D;
  baseY: number;
}

// Reusable module-level math helpers to maintain zero GC in animation frames
const _projVec = new THREE.Vector3();
const _curvePt = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3(0, 15.5, 17.5);
const _ctrlGoalTarget = new THREE.Vector3(0, 0.4, 0.4);
const _wMat = new THREE.Matrix4();
const _wPos = new THREE.Vector3();
const _wQuat = new THREE.Quaternion();
const _wScale = new THREE.Vector3();

function buildCompositeMarkerGroup(
  dest: Destination,
  category3D: MarkerCategory3D,
  materials: {
    heritageStone: THREE.MeshStandardMaterial;
    heritageCrest: THREE.MeshStandardMaterial;
    natureFoliage: THREE.MeshStandardMaterial;
    natureBark: THREE.MeshStandardMaterial;
    beachSand: THREE.MeshStandardMaterial;
    beachBeacon: THREE.MeshStandardMaterial;
    gemCrystal: THREE.MeshStandardMaterial;
    gemPlinth: THREE.MeshStandardMaterial;
    brassAccent: THREE.MeshStandardMaterial;
    hitProxy: THREE.MeshBasicMaterial;
    hitGeo: THREE.BufferGeometry;
  }
): { group: THREE.Group; haloMesh: THREE.Mesh; gemSpinner?: THREE.Object3D } {
  const group = new THREE.Group();
  const isPopular = dest.typicalDemandLevel === 'High';

  // Grounded concentric halo ring
  const haloGeo = new THREE.RingGeometry(
    isPopular ? 0.32 : 0.24,
    isPopular ? 0.44 : 0.33,
    24
  );
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = new THREE.MeshStandardMaterial({
    color: isPopular ? 0xc2410c : dest.isHiddenGem ? 0xa46434 : 0x2a1810,
    emissive: isPopular ? 0x9a3412 : dest.isHiddenGem ? 0x854e25 : 0x1e120c,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.3,
    transparent: true,
    opacity: 0.85,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.y = 0.03;
  group.add(haloMesh);

  let gemSpinner: THREE.Object3D | undefined;

  if (category3D === 'heritage') {
    // 5-part stepped Dravidian Gopuram spire grounded at bottom-center
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.1, 6),
      materials.heritageStone
    );
    plinth.position.y = 0.05;
    plinth.castShadow = true;

    const lowerTier = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.26),
      materials.heritageStone
    );
    lowerTier.position.y = 0.22;
    lowerTier.castShadow = true;

    const midTier = new THREE.Mesh(
      new THREE.BoxGeometry(0.23, 0.2, 0.19),
      materials.heritageCrest
    );
    midTier.position.y = 0.44;
    midTier.castShadow = true;

    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.15, 0.16, 4),
      materials.heritageCrest
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.62;
    roof.castShadow = true;

    const kalasam = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.065, 0),
      materials.brassAccent
    );
    kalasam.position.y = 0.76;

    group.add(plinth, lowerTier, midTier, roof, kalasam);
  } else if (category3D === 'nature') {
    // 5-part layered montane pine grove & granite survey plinth
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.3, 0.09, 8),
      materials.natureBark
    );
    base.position.y = 0.045;

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 0.18, 6),
      materials.natureBark
    );
    trunk.position.y = 0.18;

    const lowerCanopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.32, 7),
      materials.natureFoliage
    );
    lowerCanopy.position.y = 0.38;
    lowerCanopy.castShadow = true;

    const upperCanopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.28, 7),
      materials.natureFoliage
    );
    upperCanopy.position.y = 0.58;
    upperCanopy.castShadow = true;

    const crestOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      materials.brassAccent
    );
    crestOrb.position.y = 0.77;

    group.add(base, trunk, lowerCanopy, upperCanopy, crestOrb);
  } else if (category3D === 'beach') {
    // 4-part coastal lighthouse pavilion
    const duneBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.32, 0.08, 12),
      materials.beachSand
    );
    duneBase.position.y = 0.04;

    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.14, 0.42, 10),
      materials.beachSand
    );
    column.position.y = 0.29;
    column.castShadow = true;

    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10),
      materials.beachBeacon
    );
    lantern.position.y = 0.56;

    const dome = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.14, 10),
      materials.brassAccent
    );
    dome.position.y = 0.69;

    group.add(duneBase, column, lantern, dome);
  } else {
    // 4-part Hidden Gem faceted gold crystal over emerald compass pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.27, 0.1, 8),
      materials.gemPlinth
    );
    pedestal.position.y = 0.05;

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.025, 8, 20),
      materials.brassAccent
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.14;

    const spinnerGroup = new THREE.Group();
    spinnerGroup.position.y = 0.46;

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      materials.gemCrystal
    );
    crystal.scale.set(0.85, 1.35, 0.85);
    crystal.castShadow = true;

    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.018, 6, 24),
      materials.brassAccent
    );
    orbitRing.rotation.x = Math.PI / 3;
    spinnerGroup.add(crystal, orbitRing);

    gemSpinner = spinnerGroup;
    group.add(pedestal, collar, spinnerGroup);
  }

  // Simplified collision proxy on layer 1 for zero-lag raycasting (shared geometry)
  const hitMesh = new THREE.Mesh(materials.hitGeo, materials.hitProxy);
  hitMesh.position.y = 0.5;
  hitMesh.layers.set(1);
  hitMesh.userData.destId = dest.id;
  group.add(hitMesh);

  return { group, haloMesh, gemSpinner };
}

export const TamilNadu3DMapCanvas: React.FC<TamilNadu3DMapCanvasProps> = ({
  destinations,
  visibleDestinations,
  selectedDestination,
  routeStops,
  balancingAlternatives,
  showBalancingArcs,
  onToggleBalancingArcs,
  weatherLayerEnabled = false,
  weatherByDestId,
  onToggleWeatherLayer,
  onSelectDestination,
  filterKey = 'all',
  onFallbackTo2D,
  labels,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [isPlayingRoute, setIsPlayingRoute] = useState(true);
  const [routeProgress, setRouteProgress] = useState(0); // 0..1
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);

  // Mutable refs so scene animation loop never causes React tear-down
  const onSelectDestRef = useRef(onSelectDestination);
  onSelectDestRef.current = onSelectDestination;

  const isPlayingRef = useRef(isPlayingRoute);
  isPlayingRef.current = isPlayingRoute;

  const routeProgressRef = useRef(routeProgress);
  routeProgressRef.current = routeProgress;

  const hoveredDestRef = useRef<string | null>(null);
  const selectedDestIdRef = useRef<string | null>(selectedDestination?.id || null);
  selectedDestIdRef.current = selectedDestination?.id || null;

  const visibleIdsSet = useMemo(
    () => new Set(visibleDestinations.map((d) => d.id)),
    [visibleDestinations]
  );
  const visibleIdsRef = useRef(visibleIdsSet);
  visibleIdsRef.current = visibleIdsSet;

  const routeStopsRef = useRef(routeStops);
  routeStopsRef.current = routeStops;

  const balancingAltsRef = useRef(balancingAlternatives);
  balancingAltsRef.current = balancingAlternatives;

  const weatherByDestIdRef = useRef(weatherByDestId);
  weatherByDestIdRef.current = weatherByDestId;

  const weatherEnabledRef = useRef(weatherLayerEnabled);
  weatherEnabledRef.current = weatherLayerEnabled;

  // Refs holding active Three.js scene objects for dynamic updates without rebuilding terrain
  const threeStateRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    keyLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    markers: MarkerHandle[];
    routeGroup: THREE.Group;
    balancingGroup: THREE.Group;
    weatherGroup: THREE.Group;
    weatherClouds: Array<{
      x: number;
      y: number;
      z: number;
      speed: number;
      scale: number;
      isStorm: boolean;
    }>;
    weatherCloudInstanced: THREE.InstancedMesh | null;
    weatherRainPoints: THREE.Points | null;
    weatherRainAnchors: Array<{ x: number; y: number; z: number }>;
    routeCurve: THREE.CatmullRomCurve3 | null;
    travelerBeacon: THREE.Mesh;
    balancingPulses: Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; offset: number }>;
    cameraTransitionActive: boolean;
    requestRender: () => void;
    flyTo: (pos: THREE.Vector3, target: THREE.Vector3) => void;
  } | null>(null);

  const triggerCameraPreset = useCallback(
    (preset: 'overview' | 'nilgiris' | 'coromandel' | 'topdown') => {
      const st = threeStateRef.current;
      if (!st) return;
      if (preset === 'overview') {
        st.flyTo(new THREE.Vector3(0, 15.5, 17.5), new THREE.Vector3(0, 0.4, 0.4));
      } else if (preset === 'nilgiris') {
        const xz = latLngToWorldXZ(11.41, 76.69);
        const y = worldGroundHeightAt(xz.x, xz.z);
        st.flyTo(
          new THREE.Vector3(xz.x + 3.8, y + 4.8, xz.z + 5.8),
          new THREE.Vector3(xz.x + 1.2, y + 0.3, xz.z)
        );
      } else if (preset === 'coromandel') {
        const xz = latLngToWorldXZ(11.4, 79.75);
        st.flyTo(
          new THREE.Vector3(xz.x + 5.5, 6.8, xz.z + 6.4),
          new THREE.Vector3(xz.x - 1.0, 0.2, xz.z)
        );
      } else if (preset === 'topdown') {
        st.flyTo(new THREE.Vector3(0, 23.5, 2.2), new THREE.Vector3(0, 0.2, 0.2));
      }
    },
    []
  );

  // Initialize Three.js Terrain & Markers once on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let studio: ReturnType<typeof createStudioRenderer>;
    try {
      studio = createStudioRenderer(container);
    } catch {
      setContextLost(true);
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

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      frameId = 0;
      setContextLost(true);
    };
    const handleContextRestored = () => {
      if (!destroyed) setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xefe6d8);
    scene.fog = new THREE.FogExp2(0xefe6d8, 0.0155);
    scene.environment = pmremTexture;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 150);
    camera.position.copy(_camGoalPos);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl && !prefersReducedMotion;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minPolarAngle = 0.12;
    controls.minDistance = 5.5;
    controls.maxDistance = 32;
    controls.target.copy(_ctrlGoalTarget);

    // 3-Point Studio Outdoor Rig: Cool Hemisphere Sky/Earth + Warm Golden-Hour Key + Sandstone Rim
    const hemiLight = new THREE.HemisphereLight(0xe5eff2, 0x7a5e4b, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    keyLight.position.set(14, 22, 12);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 15;
      keyLight.shadow.camera.bottom = -15;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd4b896, 0.55);
    rimLight.position.set(-14, 10, -14);
    scene.add(rimLight);

    // Subtle procedural cartographic sea bed + ocean shelf
    const gridTex = createCartographicGridTexture(renderer);
    const oceanGeo = new THREE.PlaneGeometry(70, 70);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x182b30,
      roughness: 0.28,
      metalness: 0.18,
      map: gridTex,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.y = 0.0;
    oceanMesh.receiveShadow = !isSoftwareGl;
    scene.add(oceanMesh);

    // Sculpted Tamil Nadu 3D Terrain Mesh
    const segX = 112;
    const segZ = 132;
    const terrainGeo = new THREE.PlaneGeometry(23, 27, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const colSand = new THREE.Color(0xefe6d8);
    const colPlain = new THREE.Color(0xc7c2a3);
    const colForest = new THREE.Color(0x275b3f);
    const colPeak = new THREE.Color(0x5e4738);
    const colCoast = new THREE.Color(0x1b3a44);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const { lat, lng } = worldXZToLatLng(vx, vz);
      const land = tamilNaduLandMask(lat, lng);
      const elev = tamilNaduElevationAt(lat, lng);

      posAttr.setY(i, elev);

      if (land <= 0.05) {
        tmpCol.copy(colCoast);
      } else if (elev < 0.25) {
        tmpCol.copy(colSand).lerp(colPlain, elev / 0.25);
      } else if (elev < 0.95) {
        tmpCol.copy(colPlain).lerp(colForest, (elev - 0.25) / 0.7);
      } else {
        tmpCol.copy(colForest).lerp(colPeak, Math.min(1, (elev - 0.95) / 1.25));
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: false,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = !isSoftwareGl;
    terrainMesh.castShadow = !isSoftwareGl;
    scene.add(terrainMesh);

    // Shared marker PBR materials
    const sharedMaterials = {
      heritageStone: new THREE.MeshStandardMaterial({
        color: 0xd9c29c,
        roughness: 0.82,
        metalness: 0.05,
      }),
      heritageCrest: new THREE.MeshStandardMaterial({
        color: 0xa46434,
        roughness: 0.42,
        metalness: 0.48,
      }),
      natureFoliage: new THREE.MeshStandardMaterial({
        color: 0x1f5e3b,
        roughness: 0.76,
        metalness: 0.06,
      }),
      natureBark: new THREE.MeshStandardMaterial({
        color: 0x5c4632,
        roughness: 0.9,
        metalness: 0.02,
      }),
      beachSand: new THREE.MeshStandardMaterial({
        color: 0xf5efe3,
        roughness: 0.65,
        metalness: 0.08,
      }),
      beachBeacon: new THREE.MeshStandardMaterial({
        color: 0x1f5e66,
        emissive: 0x183c42,
        emissiveIntensity: 0.45,
        roughness: 0.28,
        metalness: 0.35,
      }),
      gemCrystal: new THREE.MeshStandardMaterial({
        color: 0xd49b42,
        emissive: 0x854e25,
        emissiveIntensity: 0.38,
        roughness: 0.18,
        metalness: 0.85,
      }),
      gemPlinth: new THREE.MeshStandardMaterial({
        color: 0x2a1810,
        roughness: 0.55,
        metalness: 0.25,
      }),
      brassAccent: new THREE.MeshStandardMaterial({
        color: 0xe5a93c,
        roughness: 0.2,
        metalness: 0.92,
      }),
      hitProxy: new THREE.MeshBasicMaterial({ visible: false }),
      hitGeo: new THREE.CylinderGeometry(0.42, 0.42, 1.0, 8),
    };

    // Instantiate composite procedural 3D markers for all 28 Tamil Nadu destinations
    const markersGroup = new THREE.Group();
    const markers: MarkerHandle[] = [];

    for (const dest of destinations) {
      const xz = latLngToWorldXZ(dest.coordinates.lat, dest.coordinates.lng);
      const groundY = Math.max(0.05, worldGroundHeightAt(xz.x, xz.z));
      const cat3D = getDestinationMarkerCategory3D(dest);
      const { group, haloMesh, gemSpinner } = buildCompositeMarkerGroup(
        dest,
        cat3D,
        sharedMaterials
      );
      group.position.set(xz.x, groundY, xz.z);
      markersGroup.add(group);
      markers.push({
        dest,
        group,
        haloMesh,
        gemSpinner,
        category3D: cat3D,
        baseY: groundY,
      });
    }
    scene.add(markersGroup);

    // Dynamic Groups for 3D Route Progression, Tourism Balancing Arcs & Weather Layer
    const routeGroup = new THREE.Group();
    const balancingGroup = new THREE.Group();
    const weatherGroup = new THREE.Group();
    scene.add(routeGroup);
    scene.add(balancingGroup);
    scene.add(weatherGroup);

    const travelerGeo = new THREE.SphereGeometry(0.18, 16, 16);
    const travelerMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.8,
    });
    const travelerBeacon = new THREE.Mesh(travelerGeo, travelerMat);
    travelerBeacon.visible = false;
    scene.add(travelerBeacon);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // State & animation loop orchestration
    let cameraTransitionActive = false;
    let renderBusy = false;
    let renderDirty = false;
    const clock = new THREE.Clock();

    const stateObj = {
      scene,
      camera,
      controls,
      keyLight,
      hemiLight,
      markers,
      routeGroup,
      balancingGroup,
      weatherGroup,
      weatherClouds: [] as Array<{
        x: number;
        y: number;
        z: number;
        speed: number;
        scale: number;
        isStorm: boolean;
      }>,
      weatherCloudInstanced: null as THREE.InstancedMesh | null,
      weatherRainPoints: null as THREE.Points | null,
      weatherRainAnchors: [] as Array<{ x: number; y: number; z: number }>,
      routeCurve: null as THREE.CatmullRomCurve3 | null,
      travelerBeacon,
      balancingPulses: [] as Array<{
        mesh: THREE.Mesh;
        curve: THREE.CatmullRomCurve3;
        offset: number;
      }>,
      cameraTransitionActive: false,
      requestRender: () => {},
      flyTo: (pos: THREE.Vector3, target: THREE.Vector3) => {
        _camGoalPos.copy(pos);
        _ctrlGoalTarget.copy(target);
        cameraTransitionActive = true;
        stateObj.cameraTransitionActive = true;
        stateObj.requestRender();
      },
    };
    threeStateRef.current = stateObj;

    // Update floating semantic DOM overlay coordinates cleanly from camera matrix
    let lastLabelSync = 0;
    const syncProjectedLabels = (force = false) => {
      const now = performance.now();
      if (!force && now - lastLabelSync < 65) return;
      lastLabelSync = now;

      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const nextLabels: ProjectedLabel[] = [];
      for (const mh of markers) {
        if (!mh.group.visible) continue;
        const isSelected = selectedDestIdRef.current === mh.dest.id;
        const isHovered = hoveredDestRef.current === mh.dest.id;
        const routeIdx = routeStopsRef.current.findIndex(
          (s) => s.id === mh.dest.id
        );
        const isAlt = balancingAltsRef.current.some(
          (b) => b.alternativeDestination.id === mh.dest.id
        );

        // Keep viewport legible: always label selected, hovered, route stops, or balancing alternatives
        if (!isSelected && !isHovered && routeIdx === -1 && !isAlt) {
          continue;
        }

        _projVec.set(
          mh.group.position.x,
          mh.group.position.y + 0.98,
          mh.group.position.z
        );
        _projVec.project(camera);

        if (_projVec.z > 1 || _projVec.z < -1) continue;
        const sx = ((_projVec.x + 1) / 2) * w;
        const sy = ((-_projVec.y + 1) / 2) * h;

        if (sx < -40 || sx > w + 40 || sy < -30 || sy > h + 30) continue;

        const liveW = weatherByDestIdRef.current?.[mh.dest.id];
        const tempTag = liveW ? `${Math.round(liveW.current.temperatureC)}°C` : undefined;

        nextLabels.push({
          id: mh.dest.id,
          name: tempTag
            ? `${mh.dest.name.split(' (')[0]} · ${tempTag}`
            : mh.dest.name.split(' (')[0],
          x: sx,
          y: sy,
          visible: true,
          kind: isSelected
            ? 'selected'
            : routeIdx !== -1
            ? 'route'
            : isAlt
            ? 'alternative'
            : 'hovered',
          badge:
            routeIdx !== -1
              ? `#${routeIdx + 1}`
              : isAlt
              ? 'Alt'
              : mh.dest.isHiddenGem
              ? '★'
              : undefined,
        });
      }
      setProjectedLabels(nextLabels);
    };

    const advanceScene = (delta: number, elapsed: number) => {
      // Smooth camera transition with exponential damping (cancels on manual drag)
      if (cameraTransitionActive) {
        const lambda = prefersReducedMotion ? 18 : 4.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _ctrlGoalTarget.x, lambda, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _ctrlGoalTarget.y, lambda, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _ctrlGoalTarget.z, lambda, delta);

        if (
          camera.position.distanceToSquared(_camGoalPos) < 0.01 &&
          controls.target.distanceToSquared(_ctrlGoalTarget) < 0.01
        ) {
          cameraTransitionActive = false;
          stateObj.cameraTransitionActive = false;
        }
      }

      controls.update();

      // Subtle floating crystal rotation & active pulse scale
      for (const mh of markers) {
        if (!mh.group.visible) continue;
        const isSel = selectedDestIdRef.current === mh.dest.id;
        const isHov = hoveredDestRef.current === mh.dest.id;
        const targetScale = isSel ? 1.38 : isHov ? 1.2 : 1.0;
        mh.group.scale.x = THREE.MathUtils.damp(mh.group.scale.x, targetScale, 8, delta);
        mh.group.scale.y = THREE.MathUtils.damp(mh.group.scale.y, targetScale, 8, delta);
        mh.group.scale.z = THREE.MathUtils.damp(mh.group.scale.z, targetScale, 8, delta);

        if (mh.gemSpinner && !prefersReducedMotion) {
          mh.gemSpinner.rotation.y += delta * 1.1;
          mh.gemSpinner.position.y = 0.46 + Math.sin(elapsed * 2.2 + mh.baseY) * 0.04;
        }
      }

      // Advance animated golden explorer orb along active 3D route
      if (stateObj.routeCurve && stateObj.travelerBeacon.visible) {
        let p = routeProgressRef.current;
        if (isPlayingRef.current && !prefersReducedMotion) {
          p = (p + delta * 0.16) % 1;
          routeProgressRef.current = p;
        }
        stateObj.routeCurve.getPointAt(p, _curvePt);
        stateObj.travelerBeacon.position.copy(_curvePt);
      }

      // Advance balancing arc pulses (popular hub -> low-demand alternative)
      if (!prefersReducedMotion && stateObj.balancingPulses.length > 0) {
        for (const bp of stateObj.balancingPulses) {
          const t = (elapsed * 0.35 + bp.offset) % 1;
          bp.curve.getPointAt(t, _curvePt);
          bp.mesh.position.copy(_curvePt);
        }
      }

      // Advance 3D Weather Layer (regional instanced clouds + rain showers)
      if (
        weatherEnabledRef.current &&
        stateObj.weatherCloudInstanced &&
        stateObj.weatherClouds.length > 0
      ) {
        const clouds = stateObj.weatherClouds;
        for (let i = 0; i < clouds.length; i++) {
          const c = clouds[i];
          const driftX = prefersReducedMotion
            ? c.x
            : c.x + Math.sin(elapsed * c.speed + i) * 0.45;
          for (let lobe = 0; lobe < 2; lobe++) {
            const idx = i * 2 + lobe;
            _wPos.set(
              driftX + (lobe === 0 ? -0.18 : 0.2),
              c.y + (lobe === 1 ? 0.08 : 0),
              c.z
            );
            _wScale.set(c.scale * 1.15, c.scale * 0.65, c.scale * 0.9);
            _wMat.compose(_wPos, _wQuat, _wScale);
            stateObj.weatherCloudInstanced.setMatrixAt(idx, _wMat);
          }
        }
        stateObj.weatherCloudInstanced.instanceMatrix.needsUpdate = true;

        if (
          !prefersReducedMotion &&
          stateObj.weatherRainPoints &&
          stateObj.weatherRainAnchors.length > 0
        ) {
          const posAttr = stateObj.weatherRainPoints.geometry.attributes
            .position as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const total = posAttr.count;
          const anchors = stateObj.weatherRainAnchors;
          const dropStep = Math.min(0.18, delta * 3.2);
          for (let i = 0; i < total; i++) {
            arr[i * 3 + 1] -= dropStep;
            const anchor = anchors[i % anchors.length];
            if (arr[i * 3 + 1] < anchor.y - 1.35) {
              arr[i * 3 + 1] = anchor.y;
            }
          }
          posAttr.needsUpdate = true;
        }
      }
    };

    const requestRender = () => {
      if (destroyed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (destroyed) return;
        renderDirty = false;
        const delta = Math.min(0.1, clock.getDelta());
        const elapsed = clock.elapsedTime;
        advanceScene(delta, elapsed);
        renderer.render(scene, camera);
        syncProjectedLabels();
        const done = () => {
          renderBusy = false;
          if (renderDirty || cameraTransitionActive) {
            requestRender();
          }
        };
        if (isSoftwareGl) scheduleAfterDraw(renderer, done);
        else done();
      });
    };
    stateObj.requestRender = requestRender;

    // Continuous subtle loop when route playback / balancing arcs / gem spin active; paces safely on Software GL
    const tick = () => {
      if (destroyed) return;
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.elapsedTime;
      advanceScene(delta, elapsed);
      renderer.render(scene, camera);
      syncProjectedLabels();

      if (prefersReducedMotion && !cameraTransitionActive) {
        // On reduced motion, stay on-demand after initial frame
        return;
      }

      if (isSoftwareGl) {
        frameId = scheduleAfterDraw(renderer, tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    // Stop camera glide immediately if user starts dragging
    controls.addEventListener('start', () => {
      cameraTransitionActive = false;
      stateObj.cameraTransitionActive = false;
    });
    controls.addEventListener('change', () => {
      if (prefersReducedMotion) requestRender();
    });

    // Throttled Raycasting on layer 1 collision cylinders
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownXY = { x: 0, y: 0 };
    let lastMoveRaycast = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownXY = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveRaycast < 45) return;
      lastMoveRaycast = now;

      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(markersGroup.children, true);
      const hitId =
        hits.length > 0 ? (hits[0].object.userData.destId as string | undefined) : undefined;
      const visibleHit =
        hitId && visibleIdsRef.current.has(hitId) ? hitId : null;
      if (hoveredDestRef.current !== visibleHit) {
        hoveredDestRef.current = visibleHit;
        canvas.style.cursor = visibleHit ? 'pointer' : 'grab';
        syncProjectedLabels(true);
        if (prefersReducedMotion) requestRender();
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(
        ev.clientX - pointerDownXY.x,
        ev.clientY - pointerDownXY.y
      );
      if (dist > 6) return; // Ignore orbit drag releases
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(markersGroup.children, true);
      const hitId =
        hits.length > 0 ? (hits[0].object.userData.destId as string | undefined) : undefined;
      if (hitId) {
        onSelectDestRef.current(hitId);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container || destroyed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => onResize())
        : null;
    resizeObserver?.observe(container);

    // Start initial frame
    if (prefersReducedMotion) {
      requestRender();
    } else {
      tick();
    }

    return () => {
      destroyed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      sharedMaterials.hitGeo.dispose();
      disposeObject3DTree(scene);
      studio.dispose();
      threeStateRef.current = null;
    };
  }, [destinations]);

  // Synchronize visible category markers without re-creating the terrain mesh
  useEffect(() => {
    const st = threeStateRef.current;
    if (!st) return;
    for (const mh of st.markers) {
      mh.group.visible = visibleIdsSet.has(mh.dest.id);
    }
    st.requestRender();
  }, [visibleIdsSet]);

  // Frame visible cluster when category filter changes
  const prevFilterKeyRef = useRef(filterKey);
  useEffect(() => {
    const st = threeStateRef.current;
    if (!st) return;
    if (prevFilterKeyRef.current === filterKey) return;
    prevFilterKeyRef.current = filterKey;
    if (filterKey === 'all') {
      st.flyTo(new THREE.Vector3(0, 15.5, 17.5), new THREE.Vector3(0, 0.4, 0.4));
    } else if (visibleDestinations.length > 0) {
      const framing = computeCategoryCameraTarget3D(visibleDestinations);
      st.flyTo(
        new THREE.Vector3(framing.position.x, framing.position.y, framing.position.z),
        new THREE.Vector3(framing.target.x, framing.target.y, framing.target.z)
      );
    }
  }, [filterKey, visibleDestinations]);

  // Smoothly pan camera when selectedDestination changes (e.g., Ooty or a Heritage Hub)
  useEffect(() => {
    const st = threeStateRef.current;
    if (!st || !selectedDestination) return;
    const xz = latLngToWorldXZ(
      selectedDestination.coordinates.lat,
      selectedDestination.coordinates.lng
    );
    const y = worldGroundHeightAt(xz.x, xz.z);
    st.flyTo(
      new THREE.Vector3(xz.x + 3.2, y + 6.4, xz.z + 7.2),
      new THREE.Vector3(xz.x, y + 0.25, xz.z)
    );
  }, [selectedDestination]);

  // Rebuild 3D Route Tube whenever routeStops change
  useEffect(() => {
    const st = threeStateRef.current;
    if (!st) return;

    disposeObject3DTree(st.routeGroup);
    st.routeGroup.clear();
    st.routeCurve = null;
    st.travelerBeacon.visible = false;

    if (routeStops.length >= 2) {
      const curvePts: THREE.Vector3[] = [];
      for (let i = 0; i < routeStops.length - 1; i++) {
        const segPts = buildArchedPathPoints3D(
          routeStops[i].coordinates,
          routeStops[i + 1].coordinates,
          18,
          0.55
        );
        segPts.forEach((p, idx) => {
          if (i > 0 && idx === 0) return;
          curvePts.push(new THREE.Vector3(p.x, p.y, p.z));
        });
      }

      if (curvePts.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(curvePts);
        st.routeCurve = curve;

        const tubeGeo = new THREE.TubeGeometry(curve, Math.min(180, curvePts.length * 4), 0.085, 8, false);
        const tubeMat = new THREE.MeshStandardMaterial({
          color: 0x2a1810,
          emissive: 0xa46434,
          emissiveIntensity: 0.4,
          roughness: 0.3,
          metalness: 0.45,
        });
        const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
        st.routeGroup.add(tubeMesh);

        // Elevated gold spine filament for legibility over dark forests
        const coreGeo = new THREE.TubeGeometry(curve, Math.min(160, curvePts.length * 3), 0.032, 6, false);
        const coreMat = new THREE.MeshStandardMaterial({
          color: 0xe5a93c,
          emissive: 0xb88635,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.8,
        });
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);
        coreMesh.position.y = 0.04;
        st.routeGroup.add(coreMesh);

        st.travelerBeacon.visible = true;
      }
    }

    st.requestRender();
  }, [routeStops]);

  // Rebuild 3D Tourism Balancing Arcs when a Popular Hub (e.g. Ooty) & alternatives are active
  useEffect(() => {
    const st = threeStateRef.current;
    if (!st) return;

    disposeObject3DTree(st.balancingGroup);
    st.balancingGroup.clear();
    st.balancingPulses = [];

    if (showBalancingArcs && selectedDestination && balancingAlternatives.length > 0) {
      const arcMat = new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        emissive: 0x14532d,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.5,
        transparent: true,
        opacity: 0.88,
      });

      const pulseGeo = new THREE.SphereGeometry(0.11, 10, 10);
      const pulseMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.6,
      });

      balancingAlternatives.forEach((rec, idx) => {
        const pts = buildArchedPathPoints3D(
          selectedDestination.coordinates,
          rec.alternativeDestination.coordinates,
          24,
          1.15 + idx * 0.18
        ).map((p) => new THREE.Vector3(p.x, p.y, p.z));

        const arcCurve = new THREE.CatmullRomCurve3(pts);
        const arcGeo = new THREE.TubeGeometry(arcCurve, 36, 0.045, 7, false);
        const arcMesh = new THREE.Mesh(arcGeo, arcMat);
        st.balancingGroup.add(arcMesh);

        const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
        st.balancingGroup.add(pulseMesh);
        st.balancingPulses.push({
          mesh: pulseMesh,
          curve: arcCurve,
          offset: idx * 0.27,
        });
      });
    }

    st.requestRender();
  }, [showBalancingArcs, selectedDestination, balancingAlternatives]);

  // Rebuild 3D Regional Weather Layer (Instanced clouds, rain particles, mist & atmospheric lighting)
  useEffect(() => {
    const st = threeStateRef.current;
    if (!st) return;

    disposeObject3DTree(st.weatherGroup);
    st.weatherGroup.clear();
    st.weatherClouds = [];
    st.weatherCloudInstanced = null;
    st.weatherRainPoints = null;
    st.weatherRainAnchors = [];

    if (!weatherLayerEnabled || !weatherByDestId) {
      // Restore default golden-hour terrain lighting
      st.keyLight.color.setHex(0xfff1d6);
      st.keyLight.intensity = 1.55;
      if (st.scene.fog instanceof THREE.FogExp2) {
        st.scene.fog.density = 0.0155;
      }
      st.requestRender();
      return;
    }

    const cloudEntries: typeof st.weatherClouds = [];
    const rainAnchors: Array<{ x: number; y: number; z: number }> = [];
    let stormyCount = 0;
    let totalReports = 0;

    for (const dest of visibleDestinations) {
      const report = weatherByDestId[dest.id];
      if (!report) continue;
      totalReports++;
      const cond = report.current.conditionKind;
      const xz = latLngToWorldXZ(dest.coordinates.lat, dest.coordinates.lng);
      const groundY = Math.max(0.05, worldGroundHeightAt(xz.x, xz.z));

      const isRainy =
        cond === 'rain' ||
        cond === 'heavy_rain' ||
        cond === 'drizzle' ||
        cond === 'thunderstorm';
      const isCloudy = isRainy || cond === 'cloudy' || cond === 'partly_cloudy' || cond === 'fog';
      if (isRainy) stormyCount++;

      if (isCloudy && cloudEntries.length < 22) {
        cloudEntries.push({
          x: xz.x,
          y: groundY + 1.85,
          z: xz.z,
          speed: 0.35 + (report.current.windSpeedKmh / 40) * 0.4,
          scale: isRainy ? 0.56 : 0.42,
          isStorm: cond === 'thunderstorm' || cond === 'heavy_rain',
        });
      }

      if (isRainy && rainAnchors.length < 12) {
        rainAnchors.push({ x: xz.x, y: groundY + 1.65, z: xz.z });
      }

      // Orographic fog halo over foggy highlands or humid peaks
      if (cond === 'fog' || (groundY > 1.0 && report.current.humidityPercent >= 88)) {
        const mistRing = new THREE.Mesh(
          new THREE.RingGeometry(0.42, 0.92, 18),
          new THREE.MeshBasicMaterial({
            color: 0xe2e8f0,
            transparent: true,
            opacity: 0.42,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        mistRing.rotation.x = -Math.PI / 2;
        mistRing.position.set(xz.x, groundY + 0.38, xz.z);
        st.weatherGroup.add(mistRing);
      }
    }

    if (cloudEntries.length > 0) {
      const puffGeo = new THREE.IcosahedronGeometry(0.45, 1);
      const puffMat = new THREE.MeshStandardMaterial({
        color: stormyCount > 3 ? 0x94a3b8 : 0xf8fafc,
        roughness: 0.9,
        transparent: true,
        opacity: 0.88,
      });
      const inst = new THREE.InstancedMesh(
        puffGeo,
        puffMat,
        cloudEntries.length * 2
      );
      st.weatherGroup.add(inst);
      st.weatherClouds = cloudEntries;
      st.weatherCloudInstanced = inst;
    }

    if (rainAnchors.length > 0) {
      const dropletsPerZone = 26;
      const count = rainAnchors.length * dropletsPerZone;
      const arr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const anchor = rainAnchors[i % rainAnchors.length];
        arr[i * 3] = anchor.x + (Math.random() - 0.5) * 0.85;
        arr[i * 3 + 1] = anchor.y - Math.random() * 1.3;
        arr[i * 3 + 2] = anchor.z + (Math.random() - 0.5) * 0.85;
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const rainMat = new THREE.PointsMaterial({
        color: 0x93c5fd,
        size: 0.1,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      const pts = new THREE.Points(rainGeo, rainMat);
      st.weatherGroup.add(pts);
      st.weatherRainPoints = pts;
      st.weatherRainAnchors = rainAnchors;
    }

    // Dynamic ambient modulation based on statewide Tamil Nadu weather condition ratio
    const stormyRatio = totalReports > 0 ? stormyCount / totalReports : 0;
    if (stormyRatio > 0.35) {
      st.keyLight.color.setHex(0xd8e4f0);
      st.keyLight.intensity = 1.2;
      if (st.scene.fog instanceof THREE.FogExp2) {
        st.scene.fog.density = 0.022;
      }
    } else {
      st.keyLight.color.setHex(0xfff1d6);
      st.keyLight.intensity = 1.62;
      if (st.scene.fog instanceof THREE.FogExp2) {
        st.scene.fog.density = 0.0155;
      }
    }

    st.requestRender();
  }, [weatherLayerEnabled, weatherByDestId, visibleDestinations]);

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#FAF4EB]">
        <Mountain className="w-10 h-10 text-[#A46434] mb-3" />
        <h3 className="font-display text-lg font-semibold text-[#2A1810]">
          {labels.webglErrorTitle}
        </h3>
        <p className="text-xs text-[#6B4E3D] mt-1.5 max-w-md leading-relaxed">
          {labels.webglErrorDesc}
        </p>
        <button
          type="button"
          onClick={onFallbackTo2D}
          className="mt-4 px-4 py-2 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] cursor-pointer"
        >
          {labels.switch2DFallback}
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#EFE6D8]">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="Interactive 3D Tamil Nadu topography and destination terrain map"
      />

      {/* Minimal Top-Left Orientation Tag (Static typography, zero backdrop-blur over WebGL) */}
      <div className="absolute top-3 start-3 z-10 pointer-events-none flex flex-col gap-1">
        <div className="px-3 py-1.5 rounded-lg bg-[#FFFDF8]/95 border border-[#DFCEB8] shadow-sm text-[11px] text-[#2A1810] font-medium inline-flex items-center gap-2">
          <Mountain className="w-3.5 h-3.5 text-[#A46434] shrink-0" />
          <span>Tamil Nadu 3D Relief Terrain · Drag to Orbit · Scroll to Zoom</span>
        </div>
      </div>

      {/* Top-Right 2D Fallback Shortcut */}
      <div className="absolute top-3 end-3 z-10">
        <button
          type="button"
          onClick={onFallbackTo2D}
          className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF8]/95 border border-[#DFCEB8] text-[11px] font-semibold text-[#2A1810] hover:bg-[#FAF4EB] shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-[#A46434] shrink-0" />
          <span>{labels.switch2DFallback}</span>
        </button>
      </div>

      {/* Projected Semantic DOM Floating Pin Labels */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
        {projectedLabels.map((lbl) => (
          <button
            key={`lbl3d-${lbl.id}`}
            type="button"
            onClick={() => onSelectDestination(lbl.id)}
            style={{
              transform: `translate(${Math.round(lbl.x)}px, ${Math.round(lbl.y)}px) translate(-50%, -100%)`,
            }}
            className={`absolute top-0 start-0 pointer-events-auto px-2 py-0.5 rounded shadow-sm text-[11px] font-semibold whitespace-nowrap transition-transform cursor-pointer border inline-flex items-center gap-1 ${
              lbl.kind === 'selected'
                ? 'bg-[#2A1810] text-white border-[#E5A93C] z-20'
                : lbl.kind === 'alternative'
                ? 'bg-[#1F5E3B] text-white border-emerald-300'
                : lbl.kind === 'route'
                ? 'bg-[#A46434] text-white border-[#FFFDF8]'
                : 'bg-[#FFFDF8] text-[#2A1810] border-[#DFCEB8]'
            }`}
          >
            {lbl.badge && (
              <span className="font-mono text-[10px] opacity-90">{lbl.badge}</span>
            )}
            <span>{lbl.name}</span>
          </button>
        ))}
      </div>

      {/* Collapsible Bottom Control Dock (Zero Side Cards Covering 3D Viewport) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[95%] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="px-3 py-1 rounded-t-lg bg-[#FFFDF8]/95 border border-b-0 border-[#DFCEB8] text-[10px] font-semibold text-[#6B4E3D] hover:text-[#2A1810] inline-flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>{labels.showControls}</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>{labels.hideControls}</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="px-3 py-2 rounded-xl bg-[#FFFDF8]/95 border border-[#DFCEB8] shadow-md flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => triggerCameraPreset('overview')}
              className="px-2.5 py-1 rounded-md bg-[#FAF4EB] hover:bg-[#E8DAC8] text-[#2A1810] font-semibold whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
            >
              <Compass className="w-3 h-3 text-[#A46434]" />
              <span>{labels.overviewPreset}</span>
            </button>
            <button
              type="button"
              onClick={() => triggerCameraPreset('nilgiris')}
              className="px-2.5 py-1 rounded-md bg-[#FAF4EB] hover:bg-[#E8DAC8] text-[#2A1810] font-semibold whitespace-nowrap cursor-pointer"
            >
              {labels.nilgirisPreset}
            </button>
            <button
              type="button"
              onClick={() => triggerCameraPreset('coromandel')}
              className="px-2.5 py-1 rounded-md bg-[#FAF4EB] hover:bg-[#E8DAC8] text-[#2A1810] font-semibold whitespace-nowrap cursor-pointer"
            >
              {labels.coastPreset}
            </button>
            <button
              type="button"
              onClick={() => triggerCameraPreset('topdown')}
              className="px-2.5 py-1 rounded-md bg-[#FAF4EB] hover:bg-[#E8DAC8] text-[#2A1810] font-semibold whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 inline me-1" />
              {labels.topDownPreset}
            </button>

            <span className="h-4 w-px bg-[#DFCEB8] mx-0.5 hidden sm:inline-block" />

            <button
              type="button"
              onClick={onToggleBalancingArcs}
              className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap cursor-pointer inline-flex items-center gap-1 border ${
                showBalancingArcs
                  ? 'bg-[#1F5E3B] text-white border-[#1F5E3B]'
                  : 'bg-[#FFFDF8] text-[#6B4E3D] border-[#DFCEB8] hover:bg-[#FAF4EB]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{labels.balancingArcsLabel}</span>
            </button>

            {onToggleWeatherLayer && (
              <button
                type="button"
                onClick={onToggleWeatherLayer}
                className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap cursor-pointer inline-flex items-center gap-1 border ${
                  weatherLayerEnabled
                    ? 'bg-[#2A1810] text-white border-[#2A1810]'
                    : 'bg-[#FFFDF8] text-[#6B4E3D] border-[#DFCEB8] hover:bg-[#FAF4EB]'
                }`}
              >
                <CloudRain className="w-3 h-3" />
                <span>{labels.weatherLayerLabel || 'Weather Layer'}</span>
              </button>
            )}

            {routeStops.length >= 2 && (
              <div className="flex items-center gap-1.5 ps-1">
                <button
                  type="button"
                  onClick={() => setIsPlayingRoute((p) => !p)}
                  className="px-2.5 py-1 rounded-md bg-[#2A1810] hover:bg-[#462A1D] text-white font-semibold whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                >
                  {isPlayingRoute ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                  <span>
                    {isPlayingRoute ? labels.pauseRoute : labels.playRoute}
                  </span>
                </button>
                <input
                  type="range"
                  aria-label="Route progression scrubber"
                  min={0}
                  max={1}
                  step={0.01}
                  value={routeProgress}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setIsPlayingRoute(false);
                    setRouteProgress(val);
                    routeProgressRef.current = val;
                  }}
                  className="w-20 accent-[#A46434] cursor-pointer"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
