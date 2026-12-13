import { TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import { Destination, DestinationCategory } from '../types/tourism';
import { isUnescoDestination, matchesMapCategory } from './map-explorer';

export type MarkerCategory3D = 'heritage' | 'nature' | 'beach' | 'hidden_gem';

export type MapEngineMode = '3d-terrain' | '3d-maplibre' | '2d-google';

export interface WebGLCapabilityReport {
  supported: boolean;
  isSoftwareGl: boolean;
  rendererName: string;
}

// Bounding box calibrated to Tamil Nadu + gateway hubs
export const TN_BOUNDS = {
  minLat: 7.85,
  maxLat: 13.75,
  minLng: 76.1,
  maxLng: 80.55,
  worldWidth: 20, // X axis (-10 .. +10)
  worldDepth: 24, // Z axis (-12 .. +12)
} as const;

/**
 * Probes browser WebGL2/WebGL support and detects software renderers (SwiftShader, llvmpipe, etc.).
 * Immediately releases the temporary context so GPU resources are not leaked.
 */
export function detectWebGLSupport(): WebGLCapabilityReport {
  if (typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: true, rendererName: 'ssr' };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return { supported: false, isSoftwareGl: true, rendererName: 'none' };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || 'unknown');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl, rendererName: gpu };
  } catch {
    return { supported: false, isSoftwareGl: true, rendererName: 'error' };
  }
}

/**
 * Converts geographic coordinates (lat, lng) into Three.js XZ plane coordinates.
 * +X = East (Coast), -Z = North (Chennai), +Z = South (Kanyakumari).
 */
export function latLngToWorldXZ(
  lat: number,
  lng: number
): { x: number; z: number } {
  const xRatio =
    (lng - TN_BOUNDS.minLng) / (TN_BOUNDS.maxLng - TN_BOUNDS.minLng);
  const zRatio =
    (TN_BOUNDS.maxLat - lat) / (TN_BOUNDS.maxLat - TN_BOUNDS.minLat);

  const clampedX = Math.max(-0.15, Math.min(1.15, xRatio));
  const clampedZ = Math.max(-0.15, Math.min(1.15, zRatio));

  return {
    x: (clampedX - 0.5) * TN_BOUNDS.worldWidth,
    z: (clampedZ - 0.5) * TN_BOUNDS.worldDepth,
  };
}

/**
 * Inverse mapping from Three.js XZ plane back to approximate (lat, lng) for elevation relief calculation.
 */
export function worldXZToLatLng(
  x: number,
  z: number
): { lat: number; lng: number } {
  const xRatio = x / TN_BOUNDS.worldWidth + 0.5;
  const zRatio = z / TN_BOUNDS.worldDepth + 0.5;
  return {
    lng: TN_BOUNDS.minLng + xRatio * (TN_BOUNDS.maxLng - TN_BOUNDS.minLng),
    lat: TN_BOUNDS.maxLat - zRatio * (TN_BOUNDS.maxLat - TN_BOUNDS.minLat),
  };
}

function gaussianPeak(
  lat: number,
  lng: number,
  centerLat: number,
  centerLng: number,
  sigmaLat: number,
  sigmaLng: number,
  amplitude: number
): number {
  const dLat = (lat - centerLat) / sigmaLat;
  const dLng = (lng - centerLng) / sigmaLng;
  return amplitude * Math.exp(-0.5 * (dLat * dLat + dLng * dLng));
}

/**
 * Computes stylized, geographically faithful Tamil Nadu landmass mask (0 = Bay of Bengal/Indian Ocean, 1 = Interior).
 */
export function tamilNaduLandMask(lat: number, lng: number): number {
  if (lat < 8.0 || lat > 13.6) return 0;

  // Approximate east coast longitude as function of latitude
  let eastCoastLng = 80.35;
  if (lat >= 12.0) {
    // Pulicat/Chennai (13.08, 80.30) through Mamallapuram (12.62, 80.19) to Puducherry (11.94, 79.85)
    eastCoastLng = 79.95 + Math.min(1, (lat - 12.0) / 1.0) * 0.4;
  } else if (lat >= 10.25) {
    // Puducherry / Pichavaram / Point Calimere bulge (10.30, 79.88)
    eastCoastLng = 79.87;
  } else if (lat >= 9.12) {
    // Palk Bay indentation & Rameswaram spit (9.28, 79.35)
    const rameswaramSpit = Math.exp(-Math.pow((lat - 9.28) / 0.16, 2)) * 0.52;
    eastCoastLng = 78.92 + rameswaramSpit;
  } else {
    // Gulf of Mannar / Manapad headland down to Kanyakumari (8.08, 77.56)
    const tCoast = Math.max(0, Math.min(1, (lat - 8.08) / 1.04));
    eastCoastLng = 77.56 + Math.pow(tCoast, 0.58) * 1.38;
  }

  // Approximate western boundary along Karnataka / Kerala border (including Mudumalai/Nilgiris bulge)
  let westBorderLng = 76.25;
  if (lat > 11.75) {
    westBorderLng = 76.45 + ((lat - 11.75) / 1.75) * 1.45;
  } else if (lat > 10.9) {
    // Nilgiris / Mudumalai / Moyar western bulge down to Palakkad Gap
    westBorderLng = 76.22;
  } else if (lat > 9.5) {
    // Anamalai / Valparai / Kodaikanal / Megamalai
    westBorderLng = 76.78;
  } else {
    westBorderLng = 77.15 + ((9.5 - lat) / 1.45) * 0.25;
  }

  const eastDist = eastCoastLng - lng;
  const westDist = lng - westBorderLng;
  const northDist = 13.52 - lat;
  const southDist = lat - 8.04;

  const minEdge = Math.min(eastDist, westDist, northDist, southDist);
  if (minEdge <= -0.05) return 0;
  return Math.max(0.18, Math.min(1, (minEdge + 0.05) / 0.28));
}

/**
 * Returns calibrated 3D world elevation Y (in scene units, 0 = sea level, max ~2.35 for Nilgiris/Palani peaks).
 */
export function tamilNaduElevationAt(lat: number, lng: number): number {
  const land = tamilNaduLandMask(lat, lng);
  if (land <= 0.001) return -0.08;

  // Base plateau slope rising westward from Coromandel coast toward Kongu uplands
  const coastBlend = Math.min(1, Math.max(0, (80.1 - lng) / 3.2));
  const basePlateau = 0.08 + coastBlend * 0.42;

  // Major authentic Tamil Nadu mountain massifs
  const nilgiris = gaussianPeak(lat, lng, 11.42, 76.75, 0.28, 0.34, 1.85); // Ooty, Kotagiri, Doddabetta
  const anamalaiValparai = gaussianPeak(lat, lng, 10.35, 77.0, 0.25, 0.26, 1.35);
  const palaniKodaikanal = gaussianPeak(lat, lng, 10.24, 77.49, 0.24, 0.28, 1.55); // Kodaikanal
  const meghamalai = gaussianPeak(lat, lng, 9.68, 77.4, 0.22, 0.22, 1.05);
  const agasthyamalai = gaussianPeak(lat, lng, 8.62, 77.38, 0.24, 0.2, 1.0); // Kalakad-Mundanthurai
  const kolliHills = gaussianPeak(lat, lng, 11.28, 78.34, 0.16, 0.16, 0.85);
  const shevaroyYercaud = gaussianPeak(lat, lng, 11.79, 78.21, 0.16, 0.17, 0.92);
  const javadiYelagiri = gaussianPeak(lat, lng, 12.56, 78.65, 0.18, 0.18, 0.72);
  const gingeeOutcrop = gaussianPeak(lat, lng, 12.25, 79.41, 0.12, 0.12, 0.34);

  // Micro-undulation for natural geological shading
  const ridgeHarmonic =
    0.045 * Math.sin(lat * 18.0 + lng * 11.0) * Math.cos(lng * 14.0) * coastBlend;

  const rawHeight =
    basePlateau +
    nilgiris +
    anamalaiValparai +
    palaniKodaikanal +
    meghamalai +
    agasthyamalai +
    kolliHills +
    shevaroyYercaud +
    javadiYelagiri +
    gingeeOutcrop +
    ridgeHarmonic;

  return Math.max(0.03, rawHeight * land);
}

export function worldGroundHeightAt(x: number, z: number): number {
  const { lat, lng } = worldXZToLatLng(x, z);
  return tamilNaduElevationAt(lat, lng);
}

/**
 * Categorizes any of the 28 destinations into one of the 4 distinct 3D procedural marker designs.
 */
export function getDestinationMarkerCategory3D(
  dest: Destination
): MarkerCategory3D {
  if (matchesMapCategory(dest, 'beaches')) {
    return 'beach';
  }
  if (
    dest.isHiddenGem &&
    dest.category !== DestinationCategory.HILL_FOREST &&
    !isUnescoDestination(dest)
  ) {
    return 'hidden_gem';
  }
  if (
    dest.category === DestinationCategory.HILL_FOREST ||
    matchesMapCategory(dest, 'nature_wildlife')
  ) {
    return 'nature';
  }
  return 'heritage';
}

/**
 * Generates an elevated 3D vector curve coordinate list between two destinations
 * so route & balancing connection tubes gracefully clear mountains without terrain clipping.
 */
export function buildArchedPathPoints3D(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  segments = 24,
  arcLift = 0.65
): Array<{ x: number; y: number; z: number }> {
  const startXZ = latLngToWorldXZ(from.lat, from.lng);
  const endXZ = latLngToWorldXZ(to.lat, to.lng);
  const pts: Array<{ x: number; y: number; z: number }> = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = startXZ.x + (endXZ.x - startXZ.x) * t;
    const z = startXZ.z + (endXZ.z - startXZ.z) * t;
    const ground = worldGroundHeightAt(x, z);
    const lift = Math.sin(Math.PI * t) * arcLift + 0.16;
    pts.push({ x, y: ground + lift, z });
  }
  return pts;
}

/**
 * Computes approximate human-readable terrain elevation tier (m ASL) from verified highland geography
 * for displaying terrain context cleanly alongside authentic destination data.
 */
export function getApproximateElevationLabel(dest: Destination): string {
  const highlandMeters: Record<string, string> = {
    'ooty-udhagamandalam': '~2,240 m Nilgiri Plateau',
    'kotagiri-catherine-falls': '~1,793 m Nilgiri Montane',
    kodaikanal: '~2,133 m Palani Hills',
    'yercaud-shevaroy': '~1,515 m Shevaroy Range',
    valparai: '~1,067 m Anamalai Hills',
    'kolli-hills': '~1,190 m Eastern Ghats',
    meghamalai: '~1,500 m High Wavy Mts',
    yelagiri: '~1,110 m Javadi Spur',
  };
  if (highlandMeters[dest.id]) return highlandMeters[dest.id];
  if (matchesMapCategory(dest, 'beaches')) return 'Coastal Shoreline';
  return `${dest.region}`;
}

export function findOotyHub(
  destinations: Destination[] = TAMIL_NADU_DESTINATIONS
): Destination | undefined {
  return destinations.find((d) => d.id === 'ooty-udhagamandalam');
}

export interface CameraFraming3D {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
}

/**
 * Computes an optimal 3D camera position and target center framing any visible destination cluster.
 */
export function computeCategoryCameraTarget3D(
  visibleDestinations: Destination[]
): CameraFraming3D {
  if (!visibleDestinations || visibleDestinations.length === 0) {
    return {
      position: { x: 0, y: 15.5, z: 17.5 },
      target: { x: 0, y: 0.4, z: 0.4 },
    };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumY = 0;

  for (const dest of visibleDestinations) {
    const xz = latLngToWorldXZ(dest.coordinates.lat, dest.coordinates.lng);
    const y = Math.max(0.05, worldGroundHeightAt(xz.x, xz.z));
    if (xz.x < minX) minX = xz.x;
    if (xz.x > maxX) maxX = xz.x;
    if (xz.z < minZ) minZ = xz.z;
    if (xz.z > maxZ) maxZ = xz.z;
    sumY += y;
  }

  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const avgY = sumY / visibleDestinations.length;
  const span = Math.max(maxX - minX, maxZ - minZ, 2.5);

  const camHeight = Math.min(18.5, Math.max(6.8, span * 0.85 + 4.2));
  const camBackZ = Math.min(19.0, Math.max(7.2, span * 0.92 + 4.6));

  return {
    position: {
      x: Number((centerX + span * 0.14).toFixed(3)),
      y: Number((avgY + camHeight).toFixed(3)),
      z: Number((centerZ + camBackZ).toFixed(3)),
    },
    target: {
      x: Number(centerX.toFixed(3)),
      y: Number((avgY + 0.3).toFixed(3)),
      z: Number(centerZ.toFixed(3)),
    },
  };
}

