import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  RotateCcw,
  Sun,
} from 'lucide-react';
import {
  Heritage3DMonumentSpec,
  HeritageMonumentModelKey,
} from '../types/tourism';
import {
  createStudioRenderer,
  disposeObject3DTree,
  scheduleAfterDraw,
} from './webglRendererUtils';

export interface HeritageMonument3DCanvasProps {
  spec: Heritage3DMonumentSpec;
  transparentCameraOverlay?: boolean;
  onWebGlUnavailable?: (reason: string) => void;
}

type CameraPresetId = 'overview' | 'tower' | 'plinth';
type StudioLightingId = 'golden_hour' | 'noon_study';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [14.5, 10.5, 16.5], target: [0, 3.6, 0] },
  tower: { pos: [9.2, 13.8, 10.2], target: [0, 6.2, 0] },
  plinth: { pos: [11.5, 3.4, 12.0], target: [0, 1.5, 0] },
};

// Module-level reusable math helpers (zero per-frame GC allocation)
const _presetGoalPos = new THREE.Vector3();
const _presetGoalTarget = new THREE.Vector3();

/**
 * Generates procedural Tamil Chola/Pallava dressed granite masonry albedo texture.
 */
function createGraniteStoneTexture(
  renderer: THREE.WebGLRenderer,
  baseHex: string,
  mortarHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle stone grain speckles
    for (let i = 0; i < 2400; i++) {
      const x = (i * 73) % 512;
      const y = (i * 137) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,240,0.06)' : 'rgba(35,28,20,0.08)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Horizontal ashlar courses & staggered vertical joints
    ctx.strokeStyle = mortarHex;
    ctx.lineWidth = 2;
    const rows = 8;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();

      const offset = (r % 2) * 32;
      for (let x = offset; x < 512; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

/**
 * Procedural Athangudi tile & terracotta pattern for Chettinad courtyard ground.
 */
function createAthangudiTileTexture(
  renderer: THREE.WebGLRenderer
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F3EAD8';
    ctx.fillRect(0, 0, 256, 256);
    const step = 64;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        ctx.fillStyle = (x / step + y / step) % 2 === 0 ? '#A53F2B' : '#2A1810';
        ctx.beginPath();
        ctx.moveTo(x + step / 2, y + 6);
        ctx.lineTo(x + step - 6, y + step / 2);
        ctx.lineTo(x + step / 2, y + step - 6);
        ctx.lineTo(x + 6, y + step / 2);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

interface BuiltMonumentParts {
  root: THREE.Group;
  groundApron: THREE.Mesh;
  /** Layers tagged with userData.explodeIndex for structural exploded inspection */
  explodableLayers: THREE.Object3D[];
}

function tagExplodable(
  obj: THREE.Object3D,
  explodeIndex: number,
  list: THREE.Object3D[]
) {
  obj.userData.baseY = obj.position.y;
  obj.userData.explodeIndex = explodeIndex;
  list.push(obj);
}

function createMaterialSet(renderer: THREE.WebGLRenderer) {
  const warmSandstoneTex = createGraniteStoneTexture(
    renderer,
    '#C9B18A',
    'rgba(78, 60, 42, 0.25)'
  );
  const darkGraniteTex = createGraniteStoneTexture(
    renderer,
    '#7D7A72',
    'rgba(24, 24, 24, 0.30)'
  );
  const athangudiTex = createAthangudiTileTexture(renderer);

  return {
    warmStone: new THREE.MeshStandardMaterial({
      map: warmSandstoneTex,
      roughness: 0.86,
      metalness: 0.04,
    }),
    cholaTrimStone: new THREE.MeshStandardMaterial({
      color: 0xa68960,
      roughness: 0.72,
      metalness: 0.08,
    }),
    darkGranite: new THREE.MeshStandardMaterial({
      map: darkGraniteTex,
      roughness: 0.88,
      metalness: 0.05,
    }),
    gopuramStucco: new THREE.MeshStandardMaterial({
      color: 0xd98f5c,
      roughness: 0.76,
      metalness: 0.04,
    }),
    gopuramAccentTeal: new THREE.MeshStandardMaterial({
      color: 0x462a1d,
      roughness: 0.68,
      metalness: 0.06,
    }),
    kalasaGold: new THREE.MeshStandardMaterial({
      color: 0xd9a13b,
      roughness: 0.18,
      metalness: 0.92,
    }),
    teakWood: new THREE.MeshStandardMaterial({
      color: 0x5c3621,
      roughness: 0.52,
      metalness: 0.05,
    }),
    terracottaRoof: new THREE.MeshStandardMaterial({
      color: 0xa44932,
      roughness: 0.82,
      metalness: 0.03,
    }),
    athangudiFloor: new THREE.MeshStandardMaterial({
      map: athangudiTex,
      roughness: 0.45,
      metalness: 0.06,
    }),
    bayWater: new THREE.MeshPhysicalMaterial({
      color: 0x1b3a44,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
    }),
    foliageAccent: new THREE.MeshStandardMaterial({
      color: 0x2f5e42,
      roughness: 0.9,
      metalness: 0.0,
    }),
    groundSand: new THREE.MeshStandardMaterial({
      color: 0xd8cdb8,
      roughness: 0.95,
      metalness: 0.0,
    }),
  };
}

function buildMonumentArchitecture(
  modelKey: HeritageMonumentModelKey,
  renderer: THREE.WebGLRenderer
): BuiltMonumentParts {
  const mats = createMaterialSet(renderer);
  const root = new THREE.Group();
  const explodableLayers: THREE.Object3D[] = [];

  const groundGeo = new THREE.CylinderGeometry(16, 16.5, 0.28, 48);
  const groundApron = new THREE.Mesh(groundGeo, mats.groundSand);
  groundApron.position.y = -0.14;
  groundApron.receiveShadow = true;
  root.add(groundApron);

  const addShadowMesh = (mesh: THREE.Mesh, parent: THREE.Object3D = root) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  if (modelKey === 'thanjavur_vimana' || modelKey === 'gangaikonda_vimana') {
    const isConcave = modelKey === 'gangaikonda_vimana';

    // 1. Stepped Adhishthana Plinth
    const plinth = new THREE.Group();
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.8, 9.6), mats.darkGranite),
      plinth
    ).position.y = 0.4;
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.7, 8.2), mats.warmStone),
      plinth
    ).position.y = 1.15;
    root.add(plinth);

    // 2. Garbhagriha Sanctum Core + Ardhamandapam Entrance
    const sanctumGroup = new THREE.Group();
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.7, 6.8), mats.warmStone),
      sanctumGroup
    ).position.y = 2.85;
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.1, 4.2), mats.warmStone),
      sanctumGroup
    ).position.set(0, 2.55, 5.2);
    // Pilasters around base wall
    for (let i = -2; i <= 2; i++) {
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 2.6, 7.1),
        mats.cholaTrimStone
      );
      p.position.set(i * 1.45, 2.85, 0);
      addShadowMesh(p, sanctumGroup);
    }
    root.add(sanctumGroup);
    tagExplodable(sanctumGroup, 0.35, explodableLayers);

    // 3. 11-Tier / 9-Tier Pyramidal Srivimana Superstructure
    const tiersGroup = new THREE.Group();
    const tierCount = isConcave ? 9 : 11;
    let curY = 4.35;
    for (let i = 0; i < tierCount; i++) {
      const t = i / (tierCount - 1);
      // Gangaikonda tapers with graceful concave curve; Thanjavur straight pyramid
      const size = isConcave
        ? 6.3 * Math.pow(1 - t * 0.68, 1.35) + 0.65
        : 6.4 - t * 4.3;
      const tierH = 0.56 - t * 0.14;
      const tierMesh = new THREE.Mesh(
        new THREE.BoxGeometry(size, tierH, size),
        i % 2 === 0 ? mats.warmStone : mats.cholaTrimStone
      );
      tierMesh.position.y = curY + tierH / 2;
      addShadowMesh(tierMesh, tiersGroup);
      curY += tierH;
    }
    root.add(tiersGroup);
    tagExplodable(tiersGroup, 1.0, explodableLayers);

    // 4. Octagonal Griva, Bulbous Sikhara Dome & Copper-Gold Kalasa
    const crownGroup = new THREE.Group();
    const griva = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.28, 0.85, 8),
      mats.warmStone
    );
    griva.position.y = curY + 0.42;
    addShadowMesh(griva, crownGroup);

    const sikhara = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 1.55, 1.25, 8),
      mats.cholaTrimStone
    );
    sikhara.position.y = curY + 1.45;
    addShadowMesh(sikhara, crownGroup);

    const kalasaPoints = [
      new THREE.Vector2(0.0, 0),
      new THREE.Vector2(0.32, 0.15),
      new THREE.Vector2(0.18, 0.38),
      new THREE.Vector2(0.34, 0.62),
      new THREE.Vector2(0.07, 1.05),
      new THREE.Vector2(0.0, 1.22),
    ];
    const kalasa = new THREE.Mesh(
      new THREE.LatheGeometry(kalasaPoints, 18),
      mats.kalasaGold
    );
    kalasa.position.y = curY + 2.08;
    addShadowMesh(kalasa, crownGroup);

    root.add(crownGroup);
    tagExplodable(crownGroup, 1.85, explodableLayers);

    // 5. Detached Nandi Mandapam in Front Axis (+Z)
    const nandiPavilion = new THREE.Group();
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 2.8), mats.darkGranite),
      nandiPavilion
    ).position.set(0, 0.22, 9.6);
    const colOffsets = [
      [-1.2, -1.0],
      [1.2, -1.0],
      [-1.2, 1.0],
      [1.2, 1.0],
    ];
    for (const [cx, cz] of colOffsets) {
      addShadowMesh(
        new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.5, 8), mats.warmStone),
        nandiPavilion
      ).position.set(cx, 1.2, 9.6 + cz);
    }
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 3.0), mats.cholaTrimStone),
      nandiPavilion
    ).position.set(0, 2.05, 9.6);
    // Monolithic Granite Nandi Figure
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 1.35), mats.darkGranite),
      nandiPavilion
    ).position.set(0, 0.82, 9.6);
    root.add(nandiPavilion);
  } else if (modelKey === 'mamallapuram_shore') {
    // 1. Sea Apron + Granite Coastal Shelf
    const seaDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(15.6, 15.6, 0.14, 48),
      mats.bayWater
    );
    seaDisc.position.set(2.4, 0.04, 0);
    seaDisc.receiveShadow = true;
    root.add(seaDisc);

    const graniteBed = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 0.85, 11.4),
      mats.darkGranite
    );
    graniteBed.position.set(-1.5, 0.42, 0);
    addShadowMesh(graniteBed);

    // 2. Taller Western Shore Shrine
    const westShrine = new THREE.Group();
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.1, 3.4), mats.warmStone),
      westShrine
    ).position.set(-1.4, 1.9, -1.6);
    for (let t = 0; t < 4; t++) {
      const s = 3.0 - t * 0.58;
      addShadowMesh(
        new THREE.Mesh(new THREE.BoxGeometry(s, 0.65, s), mats.warmStone),
        westShrine
      ).position.set(-1.4, 3.25 + t * 0.62, -1.6);
    }
    addShadowMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 1.0, 8), mats.cholaTrimStone),
      westShrine
    ).position.set(-1.4, 5.9, -1.6);
    addShadowMesh(
      new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.7, 12), mats.kalasaGold),
      westShrine
    ).position.set(-1.4, 6.72, -1.6);
    root.add(westShrine);
    tagExplodable(westShrine, 1.2, explodableLayers);

    // 3. Eastern Seaward Shrine
    const eastShrine = new THREE.Group();
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.6), mats.warmStone),
      eastShrine
    ).position.set(1.5, 1.65, 1.8);
    for (let t = 0; t < 3; t++) {
      const s = 2.2 - t * 0.52;
      addShadowMesh(
        new THREE.Mesh(new THREE.BoxGeometry(s, 0.55, s), mats.warmStone),
        eastShrine
      ).position.set(1.5, 2.72 + t * 0.52, 1.8);
    }
    addShadowMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.72, 0.8, 8), mats.cholaTrimStone),
      eastShrine
    ).position.set(1.5, 4.45, 1.8);
    root.add(eastShrine);
    tagExplodable(eastShrine, 0.8, explodableLayers);

    // 4. Coastal Seawall Boulders
    const boulderCoords: [number, number, number][] = [
      [4.5, 0.55, -3.5],
      [4.9, 0.45, -1.2],
      [4.6, 0.62, 1.6],
      [4.2, 0.5, 4.1],
      [-5.2, 0.45, 4.8],
    ];
    for (const [bx, by, bz] of boulderCoords) {
      addShadowMesh(
        new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), mats.darkGranite)
      ).position.set(bx, by, bz);
    }
  } else if (modelKey === 'madurai_gopuram') {
    // 1. Granite Gateway Base with Central Passage
    const gateBase = new THREE.Group();
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.9, 5.2), mats.darkGranite),
      gateBase
    ).position.y = 0.45;
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 4.8), mats.warmStone),
      gateBase
    ).position.set(-2.5, 2.25, 0);
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 4.8), mats.warmStone),
      gateBase
    ).position.set(2.5, 2.25, 0);
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.7, 4.8), mats.cholaTrimStone),
      gateBase
    ).position.y = 3.9;
    root.add(gateBase);

    // 2. 7-Tier Polychrome Stucco Superstructure (Flared Rectangular Profile)
    const gopuramTower = new THREE.Group();
    const tiers = 7;
    let curY = 4.25;
    for (let t = 0; t < tiers; t++) {
      const k = t / (tiers - 1);
      const w = 7.4 - k * 3.8;
      const d = 4.2 - k * 2.15;
      const h = 0.82 - k * 0.14;
      const tierMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        t % 2 === 0 ? mats.gopuramStucco : mats.gopuramAccentTeal
      );
      tierMesh.position.y = curY + h / 2;
      addShadowMesh(tierMesh, gopuramTower);
      curY += h;
    }
    root.add(gopuramTower);
    tagExplodable(gopuramTower, 1.0, explodableLayers);

    // 3. Vaulted Salashikara Crest + 7 Copper-Gold Kalasams
    const crestGroup = new THREE.Group();
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 3.6, 16, 1, false, 0, Math.PI),
      mats.gopuramStucco
    );
    barrel.rotation.z = Math.PI / 2;
    barrel.rotation.y = Math.PI / 2;
    barrel.rotation.x = Math.PI / 2;
    // Simpler horizontal vault orientation
    barrel.rotation.set(0, 0, Math.PI / 2);
    barrel.position.y = curY + 0.35;
    addShadowMesh(barrel, crestGroup);

    for (let i = -3; i <= 3; i++) {
      const finial = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.72, 10),
        mats.kalasaGold
      );
      finial.position.set(i * 0.48, curY + 1.48, 0);
      addShadowMesh(finial, crestGroup);
    }
    root.add(crestGroup);
    tagExplodable(crestGroup, 1.9, explodableLayers);

    // 4. Stepped Temple Tank Apron (Potramarai Kulam Reference)
    const tankFrame = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.25, 4.6),
      mats.darkGranite
    );
    tankFrame.position.set(0, 0.12, 6.2);
    addShadowMesh(tankFrame);
    const tankWater = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 0.12, 3.8),
      mats.bayWater
    );
    tankWater.position.set(0, 0.22, 6.2);
    root.add(tankWater);
  } else if (modelKey === 'gingee_citadel') {
    // 1. Granite Hillock Masses
    const hill1 = new THREE.Mesh(
      new THREE.ConeGeometry(6.4, 5.2, 7),
      mats.darkGranite
    );
    hill1.position.set(-1.5, 2.5, -1.0);
    addShadowMesh(hill1);

    const hill2 = new THREE.Mesh(
      new THREE.ConeGeometry(4.6, 3.8, 6),
      mats.darkGranite
    );
    hill2.position.set(4.5, 1.85, 2.2);
    addShadowMesh(hill2);

    // 2. Fortification Curtain Walls
    const fortWall = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 1.2, 0.7),
      mats.warmStone
    );
    fortWall.position.set(1.2, 0.6, 4.2);
    fortWall.rotation.y = -0.22;
    addShadowMesh(fortWall);

    // 3. Summit Citadel + Multi-Storey Kalyana Mahal Tower
    const citadelTower = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.8, 3.4),
      mats.warmStone
    );
    base.position.set(-1.5, 5.1, -1.0);
    addShadowMesh(base, citadelTower);

    for (let s = 0; s < 4; s++) {
      const sw = 2.6 - s * 0.45;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(sw, 0.85, sw),
        s % 2 === 0 ? mats.cholaTrimStone : mats.warmStone
      );
      box.position.set(-1.5, 6.4 + s * 0.85, -1.0);
      addShadowMesh(box, citadelTower);
    }
    const pavilionCap = new THREE.Mesh(
      new THREE.ConeGeometry(1.05, 1.1, 4),
      mats.terracottaRoof
    );
    pavilionCap.rotation.y = Math.PI / 4;
    pavilionCap.position.set(-1.5, 9.9, -1.0);
    addShadowMesh(pavilionCap, citadelTower);
    root.add(citadelTower);
    tagExplodable(citadelTower, 1.25, explodableLayers);
  } else if (modelKey === 'kanyakumari_rock') {
    // Ocean Disc
    const sea = new THREE.Mesh(
      new THREE.CylinderGeometry(15.6, 15.6, 0.14, 48),
      mats.bayWater
    );
    sea.position.y = 0.06;
    sea.receiveShadow = true;
    root.add(sea);

    // Twin Charnockite Rock Outcrops
    const mainRock = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.7, 1.5, 9),
      mats.darkGranite
    );
    mainRock.position.set(-2.2, 0.75, 0);
    addShadowMesh(mainRock);

    const westRock = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 4.3, 1.3, 8),
      mats.darkGranite
    );
    westRock.position.set(4.5, 0.65, 1.8);
    addShadowMesh(westRock);

    // 133-ft Proportional Monument (38ft pedestal + 95ft figure ratio)
    const monument = new THREE.Group();
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.35, 2.6),
      mats.warmStone
    );
    pedestal.position.set(-2.2, 2.65, 0);
    addShadowMesh(pedestal, monument);

    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.85, 4.6, 12),
      mats.warmStone
    );
    torso.position.set(-2.2, 6.1, 0);
    addShadowMesh(torso, monument);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 14),
      mats.cholaTrimStone
    );
    head.position.set(-2.2, 8.75, 0);
    addShadowMesh(head, monument);
    root.add(monument);
    tagExplodable(monument, 1.4, explodableLayers);

    // Adjacent Rock Memorial Dome Pavilion
    const pavilion = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.35, 3.4),
      mats.gopuramStucco
    );
    pavilion.position.set(4.5, 1.95, 1.8);
    addShadowMesh(pavilion);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      mats.terracottaRoof
    );
    dome.position.set(4.5, 2.65, 1.8);
    addShadowMesh(dome);
  } else if (modelKey === 'chettinad_mansion') {
    // Athangudi Courtyard Inlay Platform
    const mansionBase = new THREE.Mesh(
      new THREE.BoxGeometry(10.8, 0.7, 9.6),
      mats.athangudiFloor
    );
    mansionBase.position.y = 0.35;
    addShadowMesh(mansionBase);

    // Perimeter Wings around Open-Sky Central Courtyard (Valavu)
    const wingsGroup = new THREE.Group();
    const wallSpecs: [number, number, number, number, number][] = [
      [0, -3.5, 9.6, 2.4, 1.6], // North hall
      [0, 3.5, 9.6, 2.4, 1.6], // South facade
      [-4.0, 0, 1.6, 2.4, 5.6], // West wing
      [4.0, 0, 1.6, 2.4, 5.6], // East wing
    ];
    for (const [wx, wz, ww, wh, wd] of wallSpecs) {
      addShadowMesh(
        new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), mats.warmStone),
        wingsGroup
      ).position.set(wx, 0.7 + wh / 2, wz);
    }

    // Carved Burma Teak Courtyard Colonnade Pillars
    for (let x = -2.4; x <= 2.4; x += 1.6) {
      for (const z of [-2.3, 2.3]) {
        addShadowMesh(
          new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.35, 10), mats.teakWood),
          wingsGroup
        ).position.set(x, 1.88, z);
      }
    }
    root.add(wingsGroup);

    // Double-Layered Terracotta Pitched Roof Frame
    const roofGroup = new THREE.Group();
    const roofSpecs: [number, number, number, number][] = [
      [0, -3.5, 10.0, 2.2],
      [0, 3.5, 10.0, 2.2],
      [-4.0, 0, 2.2, 6.0],
      [4.0, 0, 2.2, 6.0],
    ];
    for (const [rx, rz, rw, rd] of roofSpecs) {
      addShadowMesh(
        new THREE.Mesh(new THREE.BoxGeometry(rw, 0.65, rd), mats.terracottaRoof),
        roofGroup
      ).position.set(rx, 3.45, rz);
    }
    // Ornate Parapet Crest on Front Facade
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 0.45), mats.gopuramAccentTeal),
      roofGroup
    ).position.set(0, 4.15, 4.2);
    root.add(roofGroup);
    tagExplodable(roofGroup, 1.35, explodableLayers);
  } else {
    // Versatile Carved Dravidian 12-Pillar Granite Mandapam (for all other TN sites)
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.85, 7.2),
      mats.darkGranite
    );
    plinth.position.y = 0.42;
    addShadowMesh(plinth);

    const colonnade = new THREE.Group();
    for (let x = -3.0; x <= 3.0; x += 2.0) {
      for (let z = -2.2; z <= 2.2; z += 2.2) {
        const shaft = new THREE.Mesh(
          new THREE.BoxGeometry(0.38, 2.7, 0.38),
          mats.warmStone
        );
        shaft.position.set(x, 2.2, z);
        addShadowMesh(shaft, colonnade);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(0.66, 0.25, 0.66),
          mats.cholaTrimStone
        );
        cap.position.set(x, 3.65, z);
        addShadowMesh(cap, colonnade);
      }
    }
    root.add(colonnade);

    // Overhanging Kapota Cornice & Shikhara Superstructure
    const roof = new THREE.Group();
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.48, 7.0), mats.cholaTrimStone),
      roof
    ).position.y = 4.02;
    addShadowMesh(
      new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 4.4), mats.warmStone),
      roof
    ).position.y = 4.82;
    addShadowMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.5, 1.1, 8), mats.cholaTrimStone),
      roof
    ).position.y = 5.95;
    addShadowMesh(
      new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.78, 12), mats.kalasaGold),
      roof
    ).position.y = 6.88;
    root.add(roof);
    tagExplodable(roof, 1.4, explodableLayers);
  }

  return { root, groundApron, explodableLayers };
}

export const HeritageMonument3DCanvas: React.FC<HeritageMonument3DCanvasProps> = ({
  spec,
  transparentCameraOverlay = false,
  onWebGlUnavailable,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [lightingMode, setLightingMode] =
    useState<StudioLightingId>('golden_hour');
  const [explodedRatio, setExplodedRatio] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [webGlError, setWebGlError] = useState<string | null>(null);

  // Refs synced to imperative Three.js scene without tearing down renderer
  const activePresetRef = useRef<CameraPresetId>('overview');
  const presetAnimatingRef = useRef<boolean>(false);
  const lightingModeRef = useRef<StudioLightingId>('golden_hour');
  const explodedTargetRef = useRef<number>(0);
  const autoRotateRef = useRef<boolean>(false);
  const transparentModeRef = useRef<boolean>(transparentCameraOverlay);
  const requestRenderRef = useRef<() => void>(() => {});
  const rebuildMonumentRef = useRef<(key: HeritageMonumentModelKey) => void>(
    () => {}
  );
  const applyLightingRef = useRef<(mode: StudioLightingId, transparent: boolean) => void>(
    () => {}
  );

  // Sync props/state cleanly into imperative scene
  useEffect(() => {
    transparentModeRef.current = transparentCameraOverlay;
    applyLightingRef.current(lightingModeRef.current, transparentCameraOverlay);
    requestRenderRef.current();
  }, [transparentCameraOverlay]);

  useEffect(() => {
    lightingModeRef.current = lightingMode;
    applyLightingRef.current(lightingMode, transparentModeRef.current);
    requestRenderRef.current();
  }, [lightingMode]);

  useEffect(() => {
    explodedTargetRef.current = explodedRatio;
    requestRenderRef.current();
  }, [explodedRatio]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    requestRenderRef.current();
  }, [autoRotate]);

  useEffect(() => {
    rebuildMonumentRef.current(spec.modelKey);
    requestRenderRef.current();
  }, [spec.modelKey]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let setup: ReturnType<typeof createStudioRenderer> | null = null;
    try {
      setup = createStudioRenderer(container, { alpha: true });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'WebGL context unavailable in this browser.';
      setWebGlError(msg);
      onWebGlUnavailable?.(msg);
      return;
    }

    const { renderer, isSoftwareGl, pmremTexture, dispose } = setup;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let disposed = false;
    let contextIsLost = false;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      renderBusy = false;
      renderDirty = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      setWebGlError('WebGL graphics context lost. Switching to 2D dossier view.');
    };
    const handleContextRestored = () => {
      if (disposed) return;
      contextIsLost = false;
      setWebGlError(null);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    const scene = new THREE.Scene();
    scene.environment = pmremTexture;

    const aspect =
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.25, 160);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.5;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.9;

    controls.addEventListener('start', () => {
      presetAnimatingRef.current = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    // Warm/Cool Studio Rig
    const hemiLight = new THREE.HemisphereLight(0xcbe6f8, 0x8b6a48, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe1b5, 2.2);
    keyLight.position.set(16, 22, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 64;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9bd2da, 0.85);
    rimLight.position.set(-14, 10, -14);
    scene.add(rimLight);

    // Current monument hierarchy
    let activeMonument: BuiltMonumentParts | null = null;
    let currentExploded = 0;

    const applyLighting = (mode: StudioLightingId, transparent: boolean) => {
      if (transparent) {
        scene.background = null;
        scene.fog = null;
        renderer.setClearColor(0x000000, 0);
      } else if (mode === 'golden_hour') {
        const bg = 0xf4ede0;
        scene.background = new THREE.Color(bg);
        scene.fog = new THREE.FogExp2(bg, 0.011);
        renderer.setClearColor(bg, 1);
        keyLight.color.setHex(0xffdda8);
        keyLight.intensity = 2.25;
        keyLight.position.set(16, 18, 15);
        hemiLight.intensity = 0.7;
      } else {
        const bg = 0xe9eef1;
        scene.background = new THREE.Color(bg);
        scene.fog = new THREE.FogExp2(bg, 0.009);
        renderer.setClearColor(bg, 1);
        keyLight.color.setHex(0xfffaf0);
        keyLight.intensity = 2.05;
        keyLight.position.set(6, 26, 10);
        hemiLight.intensity = 0.85;
      }
      if (activeMonument) {
        activeMonument.groundApron.visible = !transparent;
      }
    };
    applyLightingRef.current = applyLighting;

    const rebuildMonument = (key: HeritageMonumentModelKey) => {
      if (activeMonument) {
        scene.remove(activeMonument.root);
        disposeObject3DTree(activeMonument.root);
        activeMonument = null;
      }
      activeMonument = buildMonumentArchitecture(key, renderer);
      activeMonument.groundApron.visible = !transparentModeRef.current;
      scene.add(activeMonument.root);
      currentExploded = explodedTargetRef.current;
      for (const layer of activeMonument.explodableLayers) {
        const baseY = Number(layer.userData.baseY || 0);
        const factor = Number(layer.userData.explodeIndex || 0);
        layer.position.y = baseY + currentExploded * factor * 2.1;
      }
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    };
    rebuildMonumentRef.current = rebuildMonument;

    rebuildMonument(spec.modelKey);
    applyLighting(lightingModeRef.current, transparentModeRef.current);

    function requestRender() {
      if (disposed || contextIsLost) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed || contextIsLost) {
          renderBusy = false;
          return;
        }
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMoreFrames = false;

        // Smooth exploded tier separation
        if (
          activeMonument &&
          Math.abs(currentExploded - explodedTargetRef.current) > 0.002
        ) {
          currentExploded = THREE.MathUtils.damp(
            currentExploded,
            explodedTargetRef.current,
            7.5,
            dt
          );
          for (const layer of activeMonument.explodableLayers) {
            const baseY = Number(layer.userData.baseY || 0);
            const factor = Number(layer.userData.explodeIndex || 0);
            layer.position.y = baseY + currentExploded * factor * 2.1;
          }
          needsMoreFrames = true;
        }

        // Smooth camera preset damping
        if (presetAnimatingRef.current) {
          const goal = CAMERA_PRESETS[activePresetRef.current];
          _presetGoalPos.set(...goal.pos);
          _presetGoalTarget.set(...goal.target);

          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            _presetGoalPos.x,
            6.5,
            dt
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            _presetGoalPos.y,
            6.5,
            dt
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            _presetGoalPos.z,
            6.5,
            dt
          );

          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            _presetGoalTarget.x,
            6.5,
            dt
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            _presetGoalTarget.y,
            6.5,
            dt
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            _presetGoalTarget.z,
            6.5,
            dt
          );

          if (
            camera.position.distanceTo(_presetGoalPos) < 0.08 &&
            controls.target.distanceTo(_presetGoalTarget) < 0.05
          ) {
            presetAnimatingRef.current = false;
          } else {
            needsMoreFrames = true;
          }
        }

        controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
        if (controls.autoRotate) {
          needsMoreFrames = true;
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (disposed || contextIsLost) return;
          if (renderDirty || needsMoreFrames) {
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

    requestRenderRef.current = requestRender;
    requestRender();

    const handleResize = () => {
      if (!container || disposed || contextIsLost) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      controls.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      if (activeMonument) {
        disposeObject3DTree(activeMonument.root);
      }
      dispose();
    };
  }, []);

  const handleSelectPreset = (preset: CameraPresetId) => {
    setActivePreset(preset);
    activePresetRef.current = preset;
    presetAnimatingRef.current = true;
    requestRenderRef.current();
  };

  if (webGlError) {
    return (
      <div className="h-[420px] rounded-xl border border-[#DFCEB8] bg-[#FAF4EB] flex flex-col items-center justify-center p-6 text-center space-y-2">
        <p className="font-display text-lg font-semibold text-[#2A1810]">
          {spec.monumentTitle}
        </p>
        <p className="text-xs text-stone-600 max-w-md">{webGlError}</p>
        <p className="text-[11px] text-[#854E25]">{spec.reconstructionNotice}</p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-[460px] sm:h-[520px] rounded-xl overflow-hidden border border-[#DFCEB8] ${
        transparentCameraOverlay ? 'bg-transparent' : 'bg-[#FAF4EB]'
      }`}
    >
      {/* Dedicated Empty WebGL Mount Container */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 3D architectural model of ${spec.monumentTitle}`}
      />

      {/* Minimal Top-Left Spec Label (Zero Viewport Occlusion, Static Indicator) */}
      <div className="absolute top-3 start-3 z-10 pointer-events-none max-w-[85%]">
        <div className="inline-block px-3 py-2 rounded-lg bg-[#FFFDF8]/95 border border-[#DFCEB8] shadow-xs">
          <p className="font-display text-sm font-semibold text-[#2A1810] leading-tight">
            {spec.monumentTitle}
          </p>
          <p className="text-[11px] text-[#854E25] font-medium mt-0.5">
            {spec.dynasty} · {spec.primaryMaterial}
          </p>
          <p className="text-[10px] text-stone-500 mt-0.5">
            {spec.reconstructionNotice}
          </p>
        </div>
      </div>

      {/* Single Collapsible Bottom Control Dock (Zero backdrop-blur over WebGL) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[94%] max-w-[840px] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setControlsCollapsed((prev) => !prev)}
          className="px-3 py-1 rounded-t-lg bg-[#2A1810] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 shadow-sm cursor-pointer hover:bg-[#462A1D]"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show 3D Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide 3D Controls</span>
            </>
          )}
        </button>

        {!controlsCollapsed && (
          <div className="w-full bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-3 shadow-md flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Camera Presets */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-semibold text-stone-600 inline-flex items-center gap-1 me-1">
                <Eye className="w-3.5 h-3.5 text-[#2A1810]" />
                View:
              </span>
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'tower', label: 'Tower Crest' },
                  { id: 'plinth', label: 'Plinth Detail' },
                ] as { id: CameraPresetId; label: string }[]
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`px-2.5 py-1.5 rounded-md font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activePreset === preset.id
                      ? 'bg-[#2A1810] text-white'
                      : 'bg-[#E8DAC8]/60 text-[#2A1810] hover:bg-[#E8DAC8]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Tier Separation Slider (Architectural Layer Study) */}
            <label className="flex items-center gap-2 text-[11px] font-semibold text-[#2A1810]">
              <Layers className="w-3.5 h-3.5 text-[#A46434] shrink-0" />
              <span>Tier Study</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(explodedRatio * 100)}
                onChange={(e) => setExplodedRatio(Number(e.target.value) / 100)}
                className="w-24 accent-[#2A1810] cursor-pointer"
                aria-label="Separate monument tiers vertically"
              />
            </label>

            {/* Studio Lighting & Auto-Orbit */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setLightingMode((m) =>
                    m === 'golden_hour' ? 'noon_study' : 'golden_hour'
                  )
                }
                className="px-2.5 py-1.5 rounded-md bg-[#E8DAC8]/60 hover:bg-[#E8DAC8] text-[#2A1810] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sun className="w-3.5 h-3.5 text-[#A46434]" />
                <span>
                  {lightingMode === 'golden_hour' ? 'Golden Sun' : 'Noon Study'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                className={`px-2.5 py-1.5 rounded-md font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  autoRotate
                    ? 'bg-[#A46434] text-white'
                    : 'bg-[#E8DAC8]/60 text-[#2A1810] hover:bg-[#E8DAC8]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Orbit</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
