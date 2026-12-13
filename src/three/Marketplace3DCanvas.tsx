import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Layers,
  RotateCcw,
} from 'lucide-react';
import {
  Destination,
  LocalBusinessListing,
  MarketplaceGroup,
} from '../types/tourism';
import {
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

export interface Marketplace3DCanvasProps {
  destinations: Destination[];
  listings: LocalBusinessListing[];
  selectedListingId: string | null;
  focusDestinationId: string;
  visibleGroups: Record<MarketplaceGroup, boolean>;
  onToggleGroupLayer: (group: MarketplaceGroup) => void;
  onSelectListing: (id: string) => void;
  groupLabels: Record<MarketplaceGroup, string>;
}

interface ProjectedPin {
  id: string;
  name: string;
  group: MarketplaceGroup;
  isUnverified: boolean;
  x: number;
  y: number;
  visible: boolean;
  isSelected: boolean;
}

// Reusable math objects (zero allocations per render frame)
const _proj = new THREE.Vector3();
const _targetGoal = new THREE.Vector3(0, 0.4, 0.2);
const _camGoal = new THREE.Vector3(0, 12.2, 14.2);

function buildCompositeBusinessMarker(
  groupType: MarketplaceGroup,
  isUnverified: boolean
): THREE.Group {
  const group = new THREE.Group();

  if (isUnverified) {
    // Distinct muted slate marker for unverified community submissions
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.05, 8),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 })
    );
    base.position.y = 0.025;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.55 })
    );
    post.position.y = 0.16;
    const cap = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.075, 0),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.4 })
    );
    cap.position.y = 0.31;
    group.add(base, post, cap);
    return group;
  }

  if (groupType === 'artisan') {
    // Chola Gold & Terracotta Craft Spire (3 parts)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.06, 8),
      new THREE.MeshStandardMaterial({ color: '#7C2D12', roughness: 0.5, metalness: 0.15 })
    );
    plinth.position.y = 0.03;

    const vessel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.07, 0.24, 10),
      new THREE.MeshStandardMaterial({
        color: '#D49B42',
        emissive: '#A46434',
        emissiveIntensity: 0.28,
        metalness: 0.78,
        roughness: 0.22,
      })
    );
    vessel.position.y = 0.18;
    vessel.castShadow = true;

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.02, 8, 18),
      new THREE.MeshStandardMaterial({
        color: '#FDE68A',
        metalness: 0.85,
        roughness: 0.15,
      })
    );
    halo.position.y = 0.31;
    halo.rotation.x = Math.PI / 2;

    group.add(plinth, vessel, halo);
    return group;
  }

  if (groupType === 'food') {
    // Copper-Brass Culinary Kumbha Pin (3 parts)
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.17, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: '#2A1810', roughness: 0.45 })
    );
    tray.position.y = 0.025;

    const pot = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 10),
      new THREE.MeshStandardMaterial({
        color: '#EA580C',
        emissive: '#C2410C',
        emissiveIntensity: 0.3,
        roughness: 0.32,
        metalness: 0.25,
      })
    );
    pot.position.y = 0.16;
    pot.scale.set(1, 0.88, 1);
    pot.castShadow = true;

    const finial = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.75, roughness: 0.2 })
    );
    finial.position.y = 0.29;

    group.add(tray, pot, finial);
    return group;
  }

  if (groupType === 'homestay') {
    // Heritage Timber & Terracotta Pitched Cottage Marker (3 parts)
    const foundation = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.05, 0.22),
      new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.65 })
    );
    foundation.position.y = 0.025;

    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.18),
      new THREE.MeshStandardMaterial({ color: '#FFFDF8', roughness: 0.42 })
    );
    walls.position.y = 0.13;
    walls.castShadow = true;

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.13, 4),
      new THREE.MeshStandardMaterial({
        color: '#A46434',
        emissive: '#854E25',
        emissiveIntensity: 0.25,
        roughness: 0.38,
      })
    );
    roof.position.y = 0.275;
    roof.rotation.y = Math.PI / 4;

    group.add(foundation, walls, roof);
    return group;
  }

  // Village / Heritage Experience Mandapam Beacon (3 parts)
  const step = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.05, 0.2),
    new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.55 })
  );
  step.position.y = 0.025;

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.095, 0.24, 6),
    new THREE.MeshStandardMaterial({
      color: '#14532D',
      emissive: '#166534',
      emissiveIntensity: 0.32,
      roughness: 0.35,
    })
  );
  pillar.position.y = 0.17;
  pillar.castShadow = true;

  const kalasam = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.08, 0),
    new THREE.MeshStandardMaterial({ color: '#D49B42', metalness: 0.8, roughness: 0.2 })
  );
  kalasam.position.y = 0.34;

  group.add(step, pillar, kalasam);
  return group;
}

export const Marketplace3DCanvas: React.FC<Marketplace3DCanvasProps> = ({
  destinations,
  listings,
  selectedListingId,
  focusDestinationId,
  visibleGroups,
  onToggleGroupLayer,
  onSelectListing,
  groupLabels,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [projectedPins, setProjectedPins] = useState<ProjectedPin[]>([]);

  const capability = useMemo(() => detectWebGLSupport(), []);

  const visibleListings = useMemo(
    () => listings.filter((item) => visibleGroups[item.group]).slice(0, 65),
    [listings, visibleGroups]
  );

  const listingsRef = useRef(visibleListings);
  listingsRef.current = visibleListings;
  const selectedIdRef = useRef(selectedListingId);
  selectedIdRef.current = selectedListingId;
  const onSelectRef = useRef(onSelectListing);
  onSelectRef.current = onSelectListing;

  const requestRenderRef = useRef<() => void>(() => {});
  const syncMarkersRef = useRef<() => void>(() => {});
  const flyToCoordRef = useRef<(lat: number, lng: number, height?: number) => void>(
    () => {}
  );
  const resetViewRef = useRef<() => void>(() => {});

  // Mount Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !capability.supported) return;

    const width = container.clientWidth || 880;
    const height = container.clientHeight || 470;
    let studio: ReturnType<typeof createStudioRenderer>;
    try {
      studio = createStudioRenderer(container);
    } catch {
      setContextLost(true);
      return;
    }
    const {
      renderer,
      isSoftwareGl,
      pmremTexture,
      dispose: disposeStudio,
    } = studio;
    renderer.domElement.className = 'w-full h-full block outline-none cursor-grab active:cursor-grabbing';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.environment = pmremTexture;
    const skyBg = new THREE.Color('#1E120C');
    scene.background = skyBg;
    scene.fog = new THREE.FogExp2('#1E120C', 0.0155);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 12.2, 14.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.2;
    controls.maxDistance = 30;
    controls.minPolarAngle = 0.24;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.target.set(0, 0.4, 0.2);

    // 3-point warm/cool studio rig
    const hemiLight = new THREE.HemisphereLight('#FAF4EB', '#2A1810', 0.9);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFF3D6', 1.85);
    sunLight.position.set(11, 16, 8);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.left = -13;
      sunLight.shadow.camera.right = 13;
      sunLight.shadow.camera.top = 14;
      sunLight.shadow.camera.bottom = -14;
      sunLight.shadow.bias = -0.0005;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#E8DAC8', 0.55);
    rimLight.position.set(-10, 6, -9);
    scene.add(rimLight);

    // Bay of Bengal / Indian Ocean Plane
    const gridTex = createCartographicGridTexture(renderer);
    const oceanGeo = new THREE.PlaneGeometry(54, 54);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#182B30',
      map: gridTex,
      roughness: 0.42,
      metalness: 0.25,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.y = -0.11;
    oceanMesh.receiveShadow = !isSoftwareGl;
    scene.add(oceanMesh);

    // Sculpted Tamil Nadu Relief Mesh
    const segX = isSoftwareGl ? 64 : 96;
    const segZ = isSoftwareGl ? 76 : 112;
    const terrainGeo = new THREE.PlaneGeometry(20, 24, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors: number[] = [];
    const cSea = new THREE.Color('#1B3138');
    const cCoast = new THREE.Color('#D5C2A3');
    const cPlains = new THREE.Color('#53724C');
    const cHills = new THREE.Color('#1F5E3B');
    const cPeak = new THREE.Color('#8C6B43');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const { lat, lng } = worldXZToLatLng(vx, vz);
      const mask = tamilNaduLandMask(lat, lng);
      const elev = tamilNaduElevationAt(lat, lng);
      pos.setY(i, elev);

      if (mask <= 0.02) {
        tmp.copy(cSea);
      } else if (elev < 0.16) {
        tmp.copy(cCoast).lerp(cPlains, elev / 0.16);
      } else if (elev < 0.75) {
        tmp.copy(cPlains).lerp(cHills, (elev - 0.16) / 0.59);
      } else {
        tmp.copy(cHills).lerp(cPeak, Math.min(1, (elev - 0.75) / 1.4));
      }
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.06,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = !isSoftwareGl;
    terrainMesh.castShadow = !isSoftwareGl;
    scene.add(terrainMesh);

    // Subtle destination reference plinths for geographic orientation
    const hubGroup = new THREE.Group();
    const hubMat = new THREE.MeshStandardMaterial({
      color: '#B88635',
      roughness: 0.35,
      metalness: 0.55,
    });
    const hubGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.05, 8);
    destinations.forEach((d) => {
      const { x, z } = latLngToWorldXZ(d.coordinates.lat, d.coordinates.lng);
      const y = worldGroundHeightAt(d.coordinates.lat, d.coordinates.lng);
      const dot = new THREE.Mesh(hubGeo, hubMat);
      dot.position.set(x, y + 0.025, z);
      hubGroup.add(dot);
    });
    scene.add(hubGroup);

    // Dynamic marker container + Selection glow halo
    const markersGroup = new THREE.Group();
    scene.add(markersGroup);

    const selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.32, 24),
      new THREE.MeshBasicMaterial({
        color: '#FBBF24',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.visible = false;
    scene.add(selectionRing);

    const hitMeshes: THREE.Object3D[] = [];
    const markerById = new Map<string, THREE.Object3D>();

    let cameraTransitionActive = false;
    let rafId = 0;
    let timerId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let contextIsLost = false;
    let lastClockMs = performance.now();

    const updateProjectedLabels = () => {
      if (disposed || contextIsLost) return;
      const w = renderer.domElement.clientWidth || width;
      const h = renderer.domElement.clientHeight || height;
      const pins: ProjectedPin[] = [];

      markerById.forEach((markerObj, id) => {
        const listing = listingsRef.current.find((l) => l.id === id);
        if (!listing) return;
        _proj.copy(markerObj.position);
        _proj.y += 0.45;
        _proj.project(camera);

        const visible =
          _proj.z > -1 && _proj.z < 1 && _proj.x >= -1.05 && _proj.x <= 1.05 && _proj.y >= -1.05 && _proj.y <= 1.05;
        pins.push({
          id: listing.id,
          name: listing.name,
          group: listing.group,
          isUnverified: listing.verificationStatus === 'unverified_community',
          x: ((_proj.x + 1) / 2) * w,
          y: ((-_proj.y + 1) / 2) * h,
          visible,
          isSelected: selectedIdRef.current === listing.id,
        });
      });

      setProjectedPins(pins);
    };

    const requestRender = () => {
      if (disposed || contextIsLost) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      rafId = requestAnimationFrame(() => {
        if (disposed || contextIsLost) {
          renderBusy = false;
          return;
        }
        renderDirty = false;

        const now = performance.now();
        const delta = Math.min(0.1, (now - lastClockMs) / 1000);
        lastClockMs = now;

        if (cameraTransitionActive) {
          if (isSoftwareGl) {
            camera.position.copy(_camGoal);
            controls.target.copy(_targetGoal);
            cameraTransitionActive = false;
          } else {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 5.5, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 5.5, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 5.5, delta);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetGoal.x, 6, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetGoal.y, 6, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetGoal.z, 6, delta);

            if (
              camera.position.distanceTo(_camGoal) < 0.04 &&
              controls.target.distanceTo(_targetGoal) < 0.03
            ) {
              cameraTransitionActive = false;
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);
        updateProjectedLabels();

        const finish = () => {
          renderBusy = false;
          if (!disposed && !contextIsLost && (renderDirty || cameraTransitionActive)) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          timerId = scheduleAfterDraw(renderer, finish);
        } else {
          finish();
        }
      });
    };

    requestRenderRef.current = requestRender;

    const syncMarkers = () => {
      disposeObject3DTree(markersGroup);
      markersGroup.clear();
      hitMeshes.length = 0;
      markerById.clear();
      selectionRing.visible = false;

      listingsRef.current.forEach((listing, index) => {
        const { x, z } = latLngToWorldXZ(
          listing.coordinates.lat,
          listing.coordinates.lng
        );
        // Deterministic micro-spiral jitter when multiple listings share the same town coordinate
        const angle = (index % 8) * (Math.PI / 4);
        const offsetR = index > 0 && listing.verificationStatus === 'verified_official_registry' ? 0.16 : 0.08;
        const px = x + Math.cos(angle) * offsetR;
        const pz = z + Math.sin(angle) * offsetR;
        const py = worldGroundHeightAt(listing.coordinates.lat, listing.coordinates.lng);

        const composite = buildCompositeBusinessMarker(
          listing.group,
          listing.verificationStatus === 'unverified_community'
        );
        composite.position.set(px, py, pz);
        composite.userData.listingId = listing.id;
        composite.scale.setScalar(selectedIdRef.current === listing.id ? 1.38 : 1.0);
        markersGroup.add(composite);
        markerById.set(listing.id, composite);

        // Invisible simplified hit cylinder for fast raycasting
        const hitBox = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.52, 8),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBox.position.set(px, py + 0.22, pz);
        hitBox.userData.listingId = listing.id;
        markersGroup.add(hitBox);
        hitMeshes.push(hitBox);

        if (selectedIdRef.current === listing.id) {
          selectionRing.position.set(px, py + 0.03, pz);
          selectionRing.visible = true;
        }
      });

      requestRender();
    };

    syncMarkersRef.current = syncMarkers;

    flyToCoordRef.current = (lat: number, lng: number, heightVal = 6.2) => {
      const { x, z } = latLngToWorldXZ(lat, lng);
      const y = worldGroundHeightAt(lat, lng);
      _targetGoal.set(x, y + 0.2, z);
      _camGoal.set(x + 1.8, y + heightVal, z + heightVal * 0.85);
      cameraTransitionActive = true;
      requestRender();
    };

    resetViewRef.current = () => {
      _targetGoal.set(0, 0.4, 0.2);
      _camGoal.set(0, 12.2, 14.2);
      cameraTransitionActive = true;
      requestRender();
    };

    const handleControlStart = () => {
      cameraTransitionActive = false;
    };
    const handleControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    // Raycasting (click + throttled pointermove)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let lastHoverTime = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 60) return;
      lastHoverTime = now;
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const handlePointerUp = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const lid = hits[0].object.userData.listingId as string | undefined;
        if (lid) onSelectRef.current(lid);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      renderBusy = false;
      renderDirty = false;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      setContextLost(true);
    };
    const handleContextRestored = () => {
      if (disposed) return;
      contextIsLost = false;
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed || contextIsLost) return;
      const nw = container.clientWidth || width;
      const nh = container.clientHeight || height;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    syncMarkers();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      disposeObject3DTree(scene);
      disposeStudio();
    };
  }, [capability.isSoftwareGl, capability.supported, destinations]);

  useEffect(() => {
    syncMarkersRef.current();
  }, [visibleListings, selectedListingId]);

  useEffect(() => {
    const selected = visibleListings.find((l) => l.id === selectedListingId);
    if (selected) {
      flyToCoordRef.current(selected.coordinates.lat, selected.coordinates.lng, 5.4);
      return;
    }
    if (focusDestinationId && focusDestinationId !== 'all') {
      const dest = destinations.find((d) => d.id === focusDestinationId);
      if (dest) {
        flyToCoordRef.current(dest.coordinates.lat, dest.coordinates.lng, 6.8);
      }
    }
  }, [selectedListingId, focusDestinationId, visibleListings, destinations]);

  // Keep projected labels uncluttered: show selected + top 8 verified items
  const displayedPins = useMemo(() => {
    const selected = projectedPins.filter((p) => p.isSelected && p.visible);
    const others = projectedPins.filter((p) => !p.isSelected && p.visible).slice(0, 7);
    return [...selected, ...others];
  }, [projectedPins]);

  if (!capability.supported || contextLost) {
    return (
      <div className="relative w-full h-[460px] rounded-2xl border border-[#DFCEB8] bg-[#2A1810] text-white p-6 flex flex-col justify-between overflow-hidden">
        <div>
          <p className="text-xs font-medium text-amber-300">
            2D Coordinate Fallback · WebGL Context Unavailable
          </p>
          <h3 className="font-display text-xl font-semibold mt-1">
            Tamil Nadu Verified Artisans & Local Businesses
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 overflow-y-auto max-h-[300px] pe-1">
          {visibleListings.slice(0, 12).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectListing(item.id)}
              className={`text-start p-3 rounded-xl border transition-colors cursor-pointer ${
                selectedListingId === item.id
                  ? 'bg-white text-[#2A1810] border-[#B88635]'
                  : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
              }`}
            >
              <p className="text-xs font-semibold truncate">{item.name}</p>
              <p className="text-[11px] opacity-80 mt-0.5 font-mono tabular-nums">
                {item.coordinates.lat.toFixed(4)}°N, {item.coordinates.lng.toFixed(4)}°E
              </p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[470px] sm:h-[510px] rounded-2xl overflow-hidden border border-[#DFCEB8] bg-[#1E120C]">
      <div ref={containerRef} className="w-full h-full" />

      {/* Minimal Top-Left Viewport Title */}
      <div className="pointer-events-none absolute top-4 start-4 max-w-[300px] bg-[#1E120C]/90 border border-white/15 rounded-xl px-3.5 py-2.5 text-white">
        <p className="text-[11px] text-amber-300 font-medium flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span>3D Tamil Nadu Craft & Local Relief</span>
        </p>
        <p className="text-xs text-[#E8DAC8] mt-0.5 font-mono tabular-nums">
          {visibleListings.length} active markers · Drag to orbit · Scroll to zoom
        </p>
      </div>

      {/* Projected Screen Labels (Clean & Unboxed / Minimal Pointer Tag) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {displayedPins.map((pin) => (
          <button
            key={pin.id}
            type="button"
            onClick={() => onSelectListing(pin.id)}
            style={{
              transform: `translate(${Math.round(pin.x)}px, ${Math.round(pin.y)}px) translate(-50%, -100%)`,
            }}
            className={`pointer-events-auto absolute top-0 left-0 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer border ${
              pin.isSelected
                ? 'bg-[#B88635] text-[#1E120C] border-amber-200 font-semibold shadow-md z-20'
                : pin.isUnverified
                  ? 'bg-stone-800/90 text-stone-200 border-stone-500/50 z-10'
                  : 'bg-[#2A1810]/90 text-white border-white/20 hover:bg-[#462A1D] z-10'
            }`}
          >
            {pin.name.length > 32 ? `${pin.name.slice(0, 30)}…` : pin.name}
          </button>
        ))}
      </div>

      {/* Single Collapsible Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(94%,880px)] z-20 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockExpanded((prev) => !prev)}
          className="px-3.5 py-1.5 rounded-t-lg bg-[#1E120C]/95 border border-b-0 border-white/20 text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#462A1D]"
        >
          <Layers className="w-3.5 h-3.5 text-amber-300" />
          <span>{dockExpanded ? 'Hide 3D Layers' : 'Show 3D Layers'}</span>
          {dockExpanded ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>

        {dockExpanded && (
          <div className="w-full bg-[#1E120C]/95 border border-white/20 rounded-xl px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'artisan', swatch: 'bg-[#D49B42]', label: groupLabels.artisan },
                  { id: 'food', swatch: 'bg-[#EA580C]', label: groupLabels.food },
                  { id: 'homestay', swatch: 'bg-[#A46434]', label: groupLabels.homestay },
                  { id: 'experience', swatch: 'bg-[#1F5E3B]', label: groupLabels.experience },
                ] as const
              ).map((layer) => {
                const active = visibleGroups[layer.id];
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => onToggleGroupLayer(layer.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-white/15 border-amber-300/70 text-white'
                        : 'bg-black/20 border-white/10 text-stone-400 hover:text-white'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-sm ${layer.swatch}`} />
                    <span>{layer.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => resetViewRef.current()}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Camera</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
