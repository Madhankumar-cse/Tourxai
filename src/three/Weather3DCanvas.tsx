import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CloudRain,
  Compass,
  RotateCcw,
  Sun,
} from 'lucide-react';
import {
  Destination,
  DestinationCategory,
  DestinationWeatherReport,
  WeatherConditionKind,
} from '../types/tourism';
import {
  createStudioRenderer,
  disposeObject3DTree,
  scheduleAfterDraw,
} from './webglRendererUtils';
import { formatClockTimeIST } from '../utils/weatherClient';

export interface Weather3DCanvasProps {
  destination: Destination;
  report: DestinationWeatherReport | null;
  heightClassName?: string;
}

// Reusable module-level transform helpers for zero-GC animation ticks
const _cloudMatrix = new THREE.Matrix4();
const _cloudPos = new THREE.Vector3();
const _cloudQuat = new THREE.Quaternion();
const _cloudScale = new THREE.Vector3();
const _mistPos = new THREE.Vector3();

function determineSunPhase(
  isDay: boolean,
  sunriseIso?: string,
  sunsetIso?: string
): 'day' | 'sunset' | 'night' {
  if (!isDay) return 'night';
  // Check proximity to sunset window in IST if available
  const nowIstHours = (() => {
    try {
      const parts = new Date().toLocaleTimeString('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
      });
      const [h, m] = parts.split(':').map(Number);
      return h + m / 60;
    } catch {
      return 12;
    }
  })();

  const parseHour = (iso?: string, fallback = 18.25) => {
    const m = iso?.match(/T(\d{2}):(\d{2})/);
    return m ? Number(m[1]) + Number(m[2]) / 60 : fallback;
  };
  const sr = parseHour(sunriseIso, 6.0);
  const ss = parseHour(sunsetIso, 18.25);

  if (Math.abs(nowIstHours - ss) <= 1.2 || Math.abs(nowIstHours - sr) <= 1.0) {
    return 'sunset';
  }
  return 'day';
}

interface AtmosphereProfile {
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  cloudColorHex: number;
  cloudCount: number;
  rainIntensity: number; // 0 .. 1
  hasLightning: boolean;
  mistIntensity: number; // 0 .. 1
  windFactor: number;
  sunElevation: number;
}

function deriveAtmosphereProfile(
  condition: WeatherConditionKind,
  isDay: boolean,
  windSpeedKmh: number,
  humidityPercent: number,
  cloudCoverPercent: number,
  isHillRegion: boolean,
  sunriseIso?: string,
  sunsetIso?: string
): AtmosphereProfile {
  const phase = determineSunPhase(isDay, sunriseIso, sunsetIso);
  const windFactor = Math.max(0.4, Math.min(2.8, windSpeedKmh / 14));

  let skyHex = phase === 'night' ? 0x162235 : phase === 'sunset' ? 0xe5a16e : 0xcfe4ec;
  let fogHex = phase === 'night' ? 0x1d2b40 : phase === 'sunset' ? 0xdfa97c : 0xe6e0d4;
  let sunHex = phase === 'night' ? 0x9cb8df : phase === 'sunset' ? 0xff9f4d : 0xfff2d2;
  let sunIntensity = phase === 'night' ? 0.65 : phase === 'sunset' ? 1.45 : 1.7;
  let hemiSkyHex = phase === 'night' ? 0x455c82 : phase === 'sunset' ? 0xffcaa0 : 0xdcf0fa;
  let hemiGroundHex = phase === 'night' ? 0x262936 : 0x7c6a52;
  let hemiIntensity = phase === 'night' ? 0.55 : 0.92;
  let cloudColorHex = phase === 'night' ? 0x5c6f89 : phase === 'sunset' ? 0xf7cbb0 : 0xfbf9f4;
  let fogDensity = 0.014;
  let rainIntensity = 0;
  let hasLightning = false;
  let mistIntensity = isHillRegion && humidityPercent >= 78 ? 0.45 : 0.12;
  let cloudCount = Math.max(4, Math.round((cloudCoverPercent / 100) * 18));

  if (condition === 'thunderstorm') {
    skyHex = phase === 'night' ? 0x111724 : 0x495668;
    fogHex = phase === 'night' ? 0x161d2c : 0x5b6778;
    fogDensity = 0.036;
    sunHex = 0xa8bbd4;
    sunIntensity = 0.68;
    hemiSkyHex = 0x78869c;
    hemiIntensity = 0.72;
    cloudColorHex = 0x3b4452;
    cloudCount = 20;
    rainIntensity = 1.0;
    hasLightning = true;
    mistIntensity = isHillRegion ? 0.85 : 0.52;
  } else if (condition === 'heavy_rain') {
    skyHex = phase === 'night' ? 0x172030 : 0x677586;
    fogHex = 0x768392;
    fogDensity = 0.032;
    sunIntensity = 0.75;
    cloudColorHex = 0x566272;
    cloudCount = 19;
    rainIntensity = 0.88;
    mistIntensity = isHillRegion ? 0.82 : 0.45;
  } else if (condition === 'rain' || condition === 'drizzle') {
    skyHex = phase === 'night' ? 0x1b2738 : 0x8ea1b2;
    fogHex = 0x99a9b7;
    fogDensity = condition === 'rain' ? 0.026 : 0.02;
    sunIntensity = condition === 'rain' ? 0.92 : 1.1;
    cloudColorHex = condition === 'rain' ? 0x7f8e9d : 0xc0cad3;
    cloudCount = 16;
    rainIntensity = condition === 'rain' ? 0.56 : 0.28;
    mistIntensity = isHillRegion ? 0.7 : 0.3;
  } else if (condition === 'fog') {
    skyHex = phase === 'night' ? 0x263142 : 0xc8cfc9;
    fogHex = phase === 'night' ? 0x2f3b4d : 0xd3dad4;
    fogDensity = 0.056;
    sunIntensity = 0.78;
    cloudColorHex = 0xdbe1dc;
    cloudCount = 14;
    mistIntensity = 1.0;
  } else if (condition === 'extreme_heat') {
    skyHex = phase === 'night' ? 0x262238 : 0xf2d199;
    fogHex = 0xecd7b1;
    fogDensity = 0.017;
    sunHex = 0xffbd59;
    sunIntensity = 2.05;
    hemiSkyHex = 0xffe4b3;
    cloudCount = 3;
    mistIntensity = 0.04;
  } else if (condition === 'cloudy') {
    skyHex = phase === 'night' ? 0x1c2738 : 0xaebbc4;
    fogHex = 0xb8c3cb;
    fogDensity = 0.021;
    sunIntensity = 1.02;
    cloudColorHex = 0xbcc5cd;
    cloudCount = 16;
    mistIntensity = isHillRegion ? 0.55 : 0.15;
  } else if (condition === 'partly_cloudy') {
    cloudCount = Math.max(7, cloudCount);
  }

  return {
    skyHex,
    fogHex,
    fogDensity,
    sunHex,
    sunIntensity,
    hemiSkyHex,
    hemiGroundHex,
    hemiIntensity,
    cloudColorHex,
    cloudCount,
    rainIntensity,
    hasLightning,
    mistIntensity,
    windFactor,
    sunElevation: phase === 'sunset' ? 3.4 : phase === 'night' ? 9.5 : 11.2,
  };
}

export const Weather3DCanvas: React.FC<Weather3DCanvasProps> = ({
  destination,
  report,
  heightClassName = 'h-[340px] sm:h-[380px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');

  const conditionKind: WeatherConditionKind =
    report?.current.conditionKind || 'partly_cloudy';
  const isDay = report ? report.current.isDay : true;
  const windSpeedKmh = report?.current.windSpeedKmh ?? 12;
  const humidityPercent = report?.current.humidityPercent ?? 65;
  const cloudCoverPercent = report?.current.cloudCoverPercent ?? 35;

  const isHillRegion =
    destination.category === DestinationCategory.HILL_FOREST;
  const isCoastalRegion =
    destination.category === DestinationCategory.COASTAL_BACKWATER;

  const atmosphere = useMemo(
    () =>
      deriveAtmosphereProfile(
        conditionKind,
        isDay,
        windSpeedKmh,
        humidityPercent,
        cloudCoverPercent,
        isHillRegion,
        report?.current.sunriseIso,
        report?.current.sunsetIso
      ),
    [
      conditionKind,
      isDay,
      windSpeedKmh,
      humidityPercent,
      cloudCoverPercent,
      isHillRegion,
      report?.current.sunriseIso,
      report?.current.sunsetIso,
    ]
  );

  const atmosphereRef = useRef(atmosphere);
  atmosphereRef.current = atmosphere;

  const sceneSyncRef = useRef<(() => void) | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);

  // Initialize isolated 3D Weather diorama once per geography change
  useEffect(() => {
    if (viewMode !== '3d') return;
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

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(atmosphereRef.current.skyHex);
    scene.fog = new THREE.FogExp2(
      atmosphereRef.current.fogHex,
      atmosphereRef.current.fogDensity
    );
    scene.environment = pmremTexture;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 90);
    camera.position.set(8.2, 5.1, 10.2);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl && !prefersReducedMotion;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.25;
    controls.minDistance = 6.5;
    controls.maxDistance = 20;
    controls.target.set(0, 1.15, 0);

    resetCamRef.current = () => {
      camera.position.set(8.2, 5.1, 10.2);
      controls.target.set(0, 1.15, 0);
      controls.update();
    };

    const hemiLight = new THREE.HemisphereLight(
      atmosphereRef.current.hemiSkyHex,
      atmosphereRef.current.hemiGroundHex,
      atmosphereRef.current.hemiIntensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(
      atmosphereRef.current.sunHex,
      atmosphereRef.current.sunIntensity
    );
    sunLight.position.set(-10, atmosphereRef.current.sunElevation, -8);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.left = -8;
      sunLight.shadow.camera.right = 8;
      sunLight.shadow.camera.top = 8;
      sunLight.shadow.camera.bottom = -8;
    }
    scene.add(sunLight);

    const lightningLight = new THREE.PointLight(0xdbeafe, 0, 35);
    lightningLight.position.set(0, 7.5, -1);
    scene.add(lightningLight);

    // Sun / Moon Sky Orb
    const sunOrbGeo = new THREE.SphereGeometry(0.85, 20, 20);
    const sunOrbMat = new THREE.MeshBasicMaterial({
      color: atmosphereRef.current.sunHex,
    });
    const sunOrb = new THREE.Mesh(sunOrbGeo, sunOrbMat);
    sunOrb.position.set(-10, atmosphereRef.current.sunElevation + 1.4, -12);
    scene.add(sunOrb);

    // 1. Sculpted Local Geography Plinth (Mountain Peaks / Shoreline / Heritage Sanctuary)
    const stageGroup = new THREE.Group();
    const groundMat = new THREE.MeshStandardMaterial({
      color: isHillRegion ? 0x30583c : isCoastalRegion ? 0xd9cbb1 : 0xccb99b,
      roughness: 0.88,
      metalness: 0.04,
    });
    const baseCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.9, 0.45, 32),
      groundMat
    );
    baseCylinder.position.y = -0.22;
    baseCylinder.receiveShadow = !isSoftwareGl;
    stageGroup.add(baseCylinder);

    if (isHillRegion) {
      // Nilgiri / Palani / Shevaroy multi-ridge montane topography + pine trees
      const ridgeMat = new THREE.MeshStandardMaterial({
        color: 0x244933,
        roughness: 0.9,
      });
      const peakPositions = [
        [-1.6, 1.35, -1.2, 2.3, 2.9],
        [1.1, 1.65, -0.6, 2.5, 3.5],
        [-0.3, 0.95, 1.5, 2.1, 2.1],
        [2.2, 0.85, 1.4, 1.7, 1.9],
      ];
      peakPositions.forEach(([x, y, z, r, h]) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), ridgeMat);
        cone.position.set(x, y, z);
        cone.castShadow = !isSoftwareGl;
        cone.receiveShadow = !isSoftwareGl;
        stageGroup.add(cone);
      });
      // Shola pine cluster
      const pineMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.8 });
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const rad = 2.6 + (i % 3) * 0.65;
        const pine = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 7), pineMat);
        pine.position.set(Math.cos(angle) * rad, 0.45, Math.sin(angle) * rad);
        pine.castShadow = !isSoftwareGl;
        stageGroup.add(pine);
      }
    } else if (isCoastalRegion) {
      // Coastal shoreline waters + Pallava / maritime lighthouse rock
      const seaMat = new THREE.MeshStandardMaterial({
        color: 0x1b3a44,
        roughness: 0.22,
        metalness: 0.3,
      });
      const seaDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(5.55, 5.55, 0.06, 32, 1, false, 0, Math.PI * 1.15),
        seaMat
      );
      seaDisc.position.y = 0.02;
      seaDisc.rotation.y = Math.PI * 0.7;
      stageGroup.add(seaDisc);

      const graniteMat = new THREE.MeshStandardMaterial({ color: 0xc2b298, roughness: 0.85 });
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 1.5), graniteMat);
      plinth.position.set(-1.3, 0.22, -0.4);
      const shrineTower = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.56, 1.95, 4), graniteMat);
      shrineTower.rotation.y = Math.PI / 4;
      shrineTower.position.set(-1.3, 1.4, -0.4);
      shrineTower.castShadow = !isSoftwareGl;
      stageGroup.add(plinth, shrineTower);
    } else {
      // Stepped Tamil Dravidian Gopuram & sacred courtyard
      const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xd6bd95, roughness: 0.82 });
      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb88635, roughness: 0.35, metalness: 0.6 });
      const tier1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 1.8), sandstoneMat);
      tier1.position.set(0, 0.27, 0);
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.8, 1.25), sandstoneMat);
      tier2.position.set(0, 0.95, 0);
      const tier3 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.75, 0.82), sandstoneMat);
      tier3.position.set(0, 1.72, 0);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.52, 0.55, 4), bronzeMat);
      crown.rotation.y = Math.PI / 4;
      crown.position.set(0, 2.38, 0);
      [tier1, tier2, tier3, crown].forEach((m) => {
        m.castShadow = !isSoftwareGl;
        m.receiveShadow = !isSoftwareGl;
      });
      stageGroup.add(tier1, tier2, tier3, crown);
    }
    scene.add(stageGroup);

    // 2. Volumetric 3D Cloud Banks via InstancedMesh (max 20 clusters × 3 lobes = 60 puffs)
    const MAX_PUFFS = 60;
    const puffGeo = new THREE.IcosahedronGeometry(0.62, 1);
    const puffMat = new THREE.MeshStandardMaterial({
      color: atmosphereRef.current.cloudColorHex,
      roughness: 0.92,
      metalness: 0.02,
      transparent: true,
      opacity: 0.92,
    });
    const cloudInstances = new THREE.InstancedMesh(puffGeo, puffMat, MAX_PUFFS);
    cloudInstances.castShadow = false;
    scene.add(cloudInstances);

    const cloudMeta = Array.from({ length: 20 }, (_, idx) => {
      const row = idx % 4;
      return {
        x: -5.5 + ((idx * 1.93) % 11),
        y: 4.1 + (idx % 3) * 0.45,
        z: -3.8 + row * 2.35 + ((idx % 2) * 0.4),
        scale: 0.78 + (idx % 4) * 0.18,
        speed: 0.25 + (idx % 5) * 0.07,
      };
    });

    // 3. Rain Particle Field (THREE.Points — lightweight even on software GL)
    const RAIN_COUNT = isSoftwareGl ? 320 : 750;
    const rainPositions = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 11;
      rainPositions[i * 3 + 1] = Math.random() * 5.2;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 11;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.095,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    scene.add(rainPoints);

    // 4. Low-lying Fog / Mountain Mist Stratum Ribbons
    const mistGroup = new THREE.Group();
    const mistGeo = new THREE.CylinderGeometry(3.8, 4.2, 0.28, 24);
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const mistLayers = [0.65, 1.35, 2.05].map((yPos, idx) => {
      const m = new THREE.Mesh(mistGeo, mistMat);
      m.position.set(idx === 1 ? 0.5 : -0.4, yPos, idx === 2 ? -0.4 : 0.3);
      m.scale.set(1 - idx * 0.14, 1, 1 - idx * 0.14);
      mistGroup.add(m);
      return m;
    });
    scene.add(mistGroup);

    const applyLiveAtmosphere = (elapsed: number, delta: number) => {
      const prof = atmosphereRef.current;
      (scene.background as THREE.Color).setHex(prof.skyHex);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(prof.fogHex);
        scene.fog.density = prof.fogDensity;
      }
      sunLight.color.setHex(prof.sunHex);
      sunLight.intensity = prof.sunIntensity;
      sunLight.position.y = prof.sunElevation;
      sunOrb.position.y = prof.sunElevation + 1.4;
      sunOrbMat.color.setHex(prof.sunHex);
      sunOrb.visible = prof.rainIntensity < 0.7 && prof.mistIntensity < 0.85;

      hemiLight.color.setHex(prof.hemiSkyHex);
      hemiLight.groundColor.setHex(prof.hemiGroundHex);
      hemiLight.intensity = prof.hemiIntensity;
      puffMat.color.setHex(prof.cloudColorHex);

      // Update cloud instance transforms smoothly without allocations
      cloudInstances.count = Math.min(MAX_PUFFS, prof.cloudCount * 3);
      for (let c = 0; c < prof.cloudCount; c++) {
        const cm = cloudMeta[c];
        const driftX = prefersReducedMotion
          ? cm.x
          : ((cm.x + elapsed * cm.speed * prof.windFactor + 6) % 12) - 6;

        // 3 overlapping lobes per cumulus cloud cluster
        for (let l = 0; l < 3; l++) {
          const idx = c * 3 + l;
          const offX = (l - 1) * 0.65 * cm.scale;
          const offY = l === 1 ? 0.24 * cm.scale : 0;
          const lobeScale = (l === 1 ? 1.15 : 0.82) * cm.scale;
          _cloudPos.set(driftX + offX, cm.y + offY, cm.z);
          _cloudScale.set(lobeScale * 1.25, lobeScale * 0.78, lobeScale);
          _cloudMatrix.compose(_cloudPos, _cloudQuat, _cloudScale);
          cloudInstances.setMatrixAt(idx, _cloudMatrix);
        }
      }
      cloudInstances.instanceMatrix.needsUpdate = true;

      // Rain visibility & frame-rate independent fall
      rainPoints.visible = prof.rainIntensity > 0.05;
      if (rainPoints.visible) {
        rainMat.opacity = 0.45 + prof.rainIntensity * 0.4;
        const activeVerts = Math.floor(RAIN_COUNT * prof.rainIntensity);
        rainGeo.setDrawRange(0, activeVerts);
        if (!prefersReducedMotion && delta > 0) {
          const posArr = rainGeo.attributes.position.array as Float32Array;
          const fallSpeed = (9.5 + prof.rainIntensity * 7.2) * delta;
          const windSkew = prof.windFactor * 2.6 * delta;
          for (let i = 0; i < activeVerts; i++) {
            posArr[i * 3] += windSkew;
            posArr[i * 3 + 1] -= fallSpeed;
            if (posArr[i * 3 + 1] < 0.05) {
              posArr[i * 3 + 1] = 4.6 + Math.random() * 0.6;
              posArr[i * 3] = (Math.random() - 0.5) * 11;
            }
            if (posArr[i * 3] > 5.5) posArr[i * 3] = -5.5;
          }
          rainGeo.attributes.position.needsUpdate = true;
        }
      }

      // Thunderstorm occasional lightning flash pulse
      if (prof.hasLightning && !prefersReducedMotion) {
        const cycle = (elapsed * 0.85) % 4.2;
        lightningLight.intensity =
          cycle > 3.85 && cycle < 3.96
            ? 8.5
            : cycle > 4.02 && cycle < 4.11
            ? 5.0
            : 0;
      } else {
        lightningLight.intensity = 0;
      }

      // Fog & Mountain Mist ribbons
      mistGroup.visible = prof.mistIntensity > 0.12;
      mistMat.opacity = prof.mistIntensity * 0.34;
      if (!prefersReducedMotion && mistGroup.visible) {
        mistLayers.forEach((layer, i) => {
          _mistPos.set(
            Math.sin(elapsed * 0.45 + i) * 0.4,
            layer.position.y,
            Math.cos(elapsed * 0.35 + i) * 0.35
          );
          layer.position.x = _mistPos.x;
          layer.position.z = _mistPos.z;
        });
      }
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let destroyed = false;

    const renderOnce = (delta = 0) => {
      if (destroyed) return;
      controls.update();
      applyLiveAtmosphere(clock.elapsedTime, delta);
      renderer.render(scene, camera);
    };
    sceneSyncRef.current = () => renderOnce(0);

    const tick = () => {
      if (destroyed) return;
      const dt = Math.min(0.05, clock.getDelta());
      renderOnce(dt);
      if (prefersReducedMotion) return;
      if (isSoftwareGl) {
        frameId = scheduleAfterDraw(renderer, tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (prefersReducedMotion) {
      renderOnce(0);
    } else {
      tick();
    }

    const onResize = () => {
      if (destroyed || !container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderOnce(0);
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => onResize())
        : null;
    resizeObserver?.observe(container);
    controls.addEventListener('change', () => {
      if (prefersReducedMotion) renderOnce(0);
    });

    return () => {
      destroyed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      disposeObject3DTree(scene);
      studio.dispose();
      sceneSyncRef.current = null;
      resetCamRef.current = null;
    };
  }, [destination.id, isHillRegion, isCoastalRegion, viewMode]);

  // Trigger immediate scene update when live weather changes
  useEffect(() => {
    sceneSyncRef.current?.();
  }, [atmosphere]);

  if (viewMode === '2d' || contextLost) {
    return (
      <div
        className={`relative w-full ${heightClassName} rounded-2xl border border-[#DFCEB8] bg-gradient-to-br from-[#2A1810] to-[#462A1D] text-white p-6 flex flex-col justify-between`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-amber-200 font-medium">
              {destination.district} · {destination.region}
            </p>
            <h3 className="font-display text-2xl font-semibold mt-1">
              {destination.name.split(' (')[0]}
            </h3>
            <p className="text-sm text-stone-200 mt-1">
              {report ? report.current.conditionLabel : '2D Weather Summary'}
            </p>
          </div>
          {!contextLost && (
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className="px-3 py-1.5 text-xs font-semibold bg-white/15 hover:bg-white/25 text-white rounded-lg cursor-pointer"
            >
              Switch to 3D Scene
            </button>
          )}
        </div>

        {report && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 bg-white/10 rounded-xl">
              <span className="text-stone-300 block">Temperature</span>
              <span className="font-mono tabular-nums text-xl font-bold">
                {Math.round(report.current.temperatureC)}°C
              </span>
            </div>
            <div className="p-3 bg-white/10 rounded-xl">
              <span className="text-stone-300 block">Humidity</span>
              <span className="font-mono tabular-nums text-xl font-bold">
                {Math.round(report.current.humidityPercent)}%
              </span>
            </div>
            <div className="p-3 bg-white/10 rounded-xl">
              <span className="text-stone-300 block">Wind Speed</span>
              <span className="font-mono tabular-nums text-xl font-bold">
                {Math.round(report.current.windSpeedKmh)} km/h
              </span>
            </div>
            <div className="p-3 bg-white/10 rounded-xl">
              <span className="text-stone-300 block">Sun Cycle</span>
              <span className="font-mono tabular-nums text-xs font-semibold block mt-1">
                {formatClockTimeIST(report.current.sunriseIso)} ·{' '}
                {formatClockTimeIST(report.current.sunsetIso)}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClassName} rounded-2xl overflow-hidden border border-[#DFCEB8] bg-[#cfe4ec] select-none`}
    >
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label={`Interactive 3D weather simulation for ${destination.name}`}
      />

      {/* Minimal Top-Left Atmospheric Readout */}
      <div className="absolute top-3 start-3 z-10 pointer-events-none">
        <div className="px-3 py-1.5 rounded-lg bg-[#FFFDF8]/95 border border-[#DFCEB8] shadow-sm text-[11px] text-[#2A1810] font-medium inline-flex items-center gap-2">
          {atmosphere.rainIntensity > 0 ? (
            <CloudRain className="w-3.5 h-3.5 text-[#2A1810]" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-[#A46434]" />
          )}
          <span className="font-semibold">{destination.name.split(' (')[0]}</span>
          {report && (
            <span className="font-mono tabular-nums text-[#854E25]">
              · {Math.round(report.current.temperatureC)}°C ·{' '}
              {report.current.conditionLabel}
            </span>
          )}
        </div>
      </div>

      {/* Minimal Bottom Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 rounded-xl bg-[#FFFDF8]/95 border border-[#DFCEB8] shadow-md flex items-center gap-2 text-[11px]">
        <span className="text-stone-600 hidden sm:inline-flex items-center gap-1">
          <Compass className="w-3 h-3 text-[#2A1810]" />
          <span>Drag to Orbit</span>
        </span>
        <span className="h-3.5 w-px bg-[#DFCEB8] hidden sm:inline-block" />
        <button
          type="button"
          onClick={() => resetCamRef.current?.()}
          className="px-2 py-1 rounded bg-[#E8DAC8]/60 hover:bg-[#E8DAC8] text-[#2A1810] font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('2d')}
          className="px-2 py-1 rounded bg-[#2A1810] text-white font-semibold hover:bg-[#462A1D] cursor-pointer"
        >
          2D View
        </button>
      </div>
    </div>
  );
};
