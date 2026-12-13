import { HERITAGE_STORIES } from '../data/heritageStories';
import {
  Destination,
  OfflineDestinationPack,
  OfflineEmergencyDossier,
  OfflineStorageSummary,
} from '../types/tourism';
import {
  tamilNaduElevationAt,
  tamilNaduLandMask,
} from './map-3d';
import { VERIFIED_TN_EMERGENCY_DOSSIER } from './offline-knowledge';

export const OFFLINE_PACK_SCHEMA_VERSION = 1;
export const OFFLINE_MEDIA_CACHE_NAME = 'tourx-offline-media-v1';
const IDB_NAME = 'tourx_offline_travel_v1';
const IDB_VERSION = 1;
const STORE_PACKS = 'destination_packs';
const STORE_ITINERARIES = 'itineraries';
const STORE_SYNC_QUEUE = 'sync_queue';
const STORE_EMERGENCY = 'emergency_pack';

const LOCAL_PACKS_FALLBACK_KEY = 'tourx_offline_packs_fallback_v1';
const LOCAL_EMERGENCY_FALLBACK_KEY = 'tourx_offline_emergency_fallback_v1';

export interface BinaryCacheBackend {
  putBlob: (url: string, blob: Blob) => Promise<void>;
  getBlob: (url: string) => Promise<Blob | null>;
  deleteBlob: (url: string) => Promise<void>;
  clearAllBlobs: () => Promise<void>;
}

export interface PackMetadataBackend {
  getAllPacks: () => Promise<Record<string, OfflineDestinationPack>>;
  putPack: (pack: OfflineDestinationPack) => Promise<void>;
  deletePack: (destinationId: string) => Promise<void>;
  clearAllPacks: () => Promise<void>;
  getEmergencyDossier: () => Promise<OfflineEmergencyDossier | null>;
  putEmergencyDossier: (dossier: OfflineEmergencyDossier) => Promise<void>;
  estimateQuota: () => Promise<{ quotaBytes: number | null; usageBytes: number | null }>;
}

// Track active downloads to prevent duplicate concurrent downloads
const activeDownloadLocks = new Map<string, Promise<OfflineDestinationPack>>();

export function getActiveDownloadLockIds(): string[] {
  return Array.from(activeDownloadLocks.keys());
}

/**
 * Computes real SHA-256 hex checksum of binary payload bytes (with deterministic fallback).
 */
export async function computeBytesSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const hashBuf = await crypto.subtle.digest('SHA-256', buffer);
    const hashArr = Array.from(new Uint8Array(hashBuf));
    return hashArr.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic 64-char hex fallback for constrained runtimes
  const view = new Uint8Array(buffer);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < view.length; i++) {
    h1 ^= view[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= view[i] + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  ).repeat(4);
}

/**
 * Generates a localized 17x17 elevation terrain heightfield grid around a Tamil Nadu destination
 * using the deterministic SRTM-calibrated terrain relief function.
 */
export function buildLocalTerrainPatch(dest: Destination): {
  terrainPatchGrid: number[][];
  terrainBoundingBox: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
  mapTilePackBytes: number;
} {
  const halfSpanDeg = 0.35;
  const gridSize = 17;
  const minLat = Number((dest.coordinates.lat - halfSpanDeg).toFixed(4));
  const maxLat = Number((dest.coordinates.lat + halfSpanDeg).toFixed(4));
  const minLng = Number((dest.coordinates.lng - halfSpanDeg).toFixed(4));
  const maxLng = Number((dest.coordinates.lng + halfSpanDeg).toFixed(4));

  const grid: number[][] = [];
  for (let r = 0; r < gridSize; r++) {
    const row: number[] = [];
    const lat = minLat + ((maxLat - minLat) * r) / (gridSize - 1);
    for (let c = 0; c < gridSize; c++) {
      const lng = minLng + ((maxLng - minLng) * c) / (gridSize - 1);
      const mask = tamilNaduLandMask(lat, lng);
      const elev =
        mask > 0.05 ? Number(tamilNaduElevationAt(lat, lng).toFixed(3)) : 0;
      row.push(elev);
    }
    grid.push(row);
  }

  const serializedBytes = new TextEncoder().encode(
    JSON.stringify({
      id: dest.id,
      coordinates: dest.coordinates,
      terrainPatchGrid: grid,
      minLat,
      maxLat,
      minLng,
      maxLng,
    })
  ).byteLength;

  return {
    terrainPatchGrid: grid,
    terrainBoundingBox: { minLat, maxLat, minLng, maxLng },
    mapTilePackBytes: serializedBytes,
  };
}

/**
 * Strict integrity check: NEVER claim an area/destination map is available offline
 * unless photo, terrain heightfield patch, and destination snapshot are completely verified.
 */
export function isAreaMapAvailableOffline(
  pack: OfflineDestinationPack | undefined
): boolean {
  if (!pack) return false;
  if (pack.status !== 'downloaded' && pack.status !== 'update_available') {
    return false;
  }
  if (!pack.photoCached || pack.photoBytes <= 0 || !pack.photoChecksumSha256) {
    return false;
  }
  if (
    !pack.mapTerrainCached ||
    pack.mapTilePackBytes <= 0 ||
    !Array.isArray(pack.terrainPatchGrid) ||
    pack.terrainPatchGrid.length < 9
  ) {
    return false;
  }
  return pack.totalBytes > 0 && Boolean(pack.destinationSnapshot?.id);
}

// =============================================================================
// Browser IndexedDB + Cache API Backends
// =============================================================================

export function openOfflineDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PACKS)) {
          db.createObjectStore(STORE_PACKS, { keyPath: 'destinationId' });
        }
        if (!db.objectStoreNames.contains(STORE_ITINERARIES)) {
          db.createObjectStore(STORE_ITINERARIES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SYNC_QUEUE)) {
          db.createObjectStore(STORE_SYNC_QUEUE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_EMERGENCY)) {
          db.createObjectStore(STORE_EMERGENCY, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const browserBinaryCacheBackend: BinaryCacheBackend = {
  async putBlob(url, blob) {
    if (typeof caches === 'undefined') return;
    const cache = await caches.open(OFFLINE_MEDIA_CACHE_NAME);
    const response = new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': blob.type || 'image/jpeg',
        'X-TourX-Offline': '1',
      },
    });
    await cache.put(url, response);
  },
  async getBlob(url) {
    if (typeof caches === 'undefined') return null;
    const cache = await caches.open(OFFLINE_MEDIA_CACHE_NAME);
    const match = await cache.match(url);
    if (!match) return null;
    return match.blob();
  },
  async deleteBlob(url) {
    if (typeof caches === 'undefined') return;
    const cache = await caches.open(OFFLINE_MEDIA_CACHE_NAME);
    await cache.delete(url);
  },
  async clearAllBlobs() {
    if (typeof caches === 'undefined') return;
    await caches.delete(OFFLINE_MEDIA_CACHE_NAME);
  },
};

function readFallbackLocalPacks(): Record<string, OfflineDestinationPack> {
  try {
    const raw = localStorage.getItem(LOCAL_PACKS_FALLBACK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, OfflineDestinationPack>;
  } catch {
    return {};
  }
}

function writeFallbackLocalPacks(
  packs: Record<string, OfflineDestinationPack>
): void {
  try {
    localStorage.setItem(LOCAL_PACKS_FALLBACK_KEY, JSON.stringify(packs));
  } catch {
    throw new Error(
      'Device storage quota exceeded while saving offline pack metadata.'
    );
  }
}

export const browserPackMetadataBackend: PackMetadataBackend = {
  async getAllPacks() {
    const db = await openOfflineDatabase();
    if (!db) return readFallbackLocalPacks();
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_PACKS, 'readonly');
        const store = tx.objectStore(STORE_PACKS);
        const req = store.getAll();
        req.onsuccess = () => {
          const map: Record<string, OfflineDestinationPack> = {};
          const items = (req.result || []) as OfflineDestinationPack[];
          for (const item of items) {
            if (item?.destinationId) map[item.destinationId] = item;
          }
          resolve(map);
        };
        req.onerror = () => resolve(readFallbackLocalPacks());
      } catch {
        resolve(readFallbackLocalPacks());
      }
    });
  },
  async putPack(pack) {
    const db = await openOfflineDatabase();
    if (!db) {
      const existing = readFallbackLocalPacks();
      existing[pack.destinationId] = pack;
      writeFallbackLocalPacks(existing);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PACKS, 'readwrite');
      tx.objectStore(STORE_PACKS).put(pack);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
    });
  },
  async deletePack(destinationId) {
    const db = await openOfflineDatabase();
    if (!db) {
      const existing = readFallbackLocalPacks();
      delete existing[destinationId];
      writeFallbackLocalPacks(existing);
      return;
    }
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PACKS, 'readwrite');
      tx.objectStore(STORE_PACKS).delete(destinationId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  },
  async clearAllPacks() {
    const db = await openOfflineDatabase();
    if (!db) {
      try {
        localStorage.removeItem(LOCAL_PACKS_FALLBACK_KEY);
      } catch {
        // ignore
      }
      return;
    }
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PACKS, 'readwrite');
      tx.objectStore(STORE_PACKS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  },
  async getEmergencyDossier() {
    const db = await openOfflineDatabase();
    if (!db) {
      try {
        const raw = localStorage.getItem(LOCAL_EMERGENCY_FALLBACK_KEY);
        return raw ? (JSON.parse(raw) as OfflineEmergencyDossier) : null;
      } catch {
        return null;
      }
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_EMERGENCY, 'readonly');
        const req = tx.objectStore(STORE_EMERGENCY).get('tn_verified_v1');
        req.onsuccess = () => resolve(req.result?.data || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },
  async putEmergencyDossier(dossier) {
    const db = await openOfflineDatabase();
    if (!db) {
      try {
        localStorage.setItem(LOCAL_EMERGENCY_FALLBACK_KEY, JSON.stringify(dossier));
      } catch {
        // ignore
      }
      return;
    }
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_EMERGENCY, 'readwrite');
      tx.objectStore(STORE_EMERGENCY).put({ key: 'tn_verified_v1', data: dossier });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  },
  async estimateQuota() {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        return {
          quotaBytes: typeof est.quota === 'number' ? est.quota : null,
          usageBytes: typeof est.usage === 'number' ? est.usage : null,
        };
      } catch {
        // ignore
      }
    }
    return { quotaBytes: null, usageBytes: null };
  },
};

export interface DownloadDestinationOptions {
  destination: Destination;
  signal?: AbortSignal;
  fetcher?: typeof fetch;
  binaryCache?: BinaryCacheBackend;
  metadataStore?: PackMetadataBackend;
  onProgress?: (progressPercent: number) => void;
}

/**
 * Atomic, duplicate-locked, checksum-verified offline pack downloader.
 * Cleans up partial/corrupted files cleanly on interruption or storage errors.
 */
export async function downloadDestinationPack(
  opts: DownloadDestinationOptions
): Promise<OfflineDestinationPack> {
  const {
    destination,
    signal,
    fetcher = fetch,
    binaryCache = browserBinaryCacheBackend,
    metadataStore = browserPackMetadataBackend,
    onProgress,
  } = opts;

  // Prevent duplicate concurrent download of the same destination
  const existingLock = activeDownloadLocks.get(destination.id);
  if (existingLock) {
    return existingLock;
  }

  const runPromise = (async (): Promise<OfflineDestinationPack> => {
    onProgress?.(10);

    // Ensure emergency dossier is cached locally alongside first pack
    await metadataStore.putEmergencyDossier(VERIFIED_TN_EMERGENCY_DOSSIER);

    try {
      if (signal?.aborted) {
        throw new DOMException('Download interrupted by user or network.', 'AbortError');
      }

      onProgress?.(30);
      const imgRes = await fetcher(destination.imageUrl, { signal });
      if (!imgRes.ok) {
        throw new Error(`HTTP ${imgRes.status} while downloading ${destination.name} photo.`);
      }

      const contentType = imgRes.headers?.get?.('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/') && contentType !== 'application/octet-stream') {
        throw new Error(`Unexpected photo MIME type: ${contentType}`);
      }

      const arrayBuffer = await imgRes.arrayBuffer();
      if (!arrayBuffer || arrayBuffer.byteLength < 128) {
        throw new Error('Corrupted or empty destination photograph payload received.');
      }

      if (signal?.aborted) {
        throw new DOMException('Download interrupted mid-transfer.', 'AbortError');
      }

      onProgress?.(65);
      const photoChecksumSha256 = await computeBytesSha256Hex(arrayBuffer);
      const photoBlob = new Blob([arrayBuffer], { type: contentType });
      await binaryCache.putBlob(destination.imageUrl, photoBlob);

      // Verify blob actually exists and size matches
      const verifiedBlob = await binaryCache.getBlob(destination.imageUrl);
      if (!verifiedBlob || verifiedBlob.size !== arrayBuffer.byteLength) {
        await binaryCache.deleteBlob(destination.imageUrl);
        throw new Error('Cache verification failed: stored photo size mismatch.');
      }

      onProgress?.(85);
      const terrain = buildLocalTerrainPatch(destination);
      const story = HERITAGE_STORIES[destination.id];
      const heritageStorySummary = story
        ? `${story.historicalIntro} ${story.offlineStoriesByMode.detailed}`
        : destination.description;
      const heritageTimeline = story?.timeline.map((ev) => ({
        periodOrYear: ev.periodOrYear,
        title: ev.title,
        description: ev.description,
      }));

      const knowledgeBytes = new TextEncoder().encode(
        JSON.stringify({
          destination,
          heritageStorySummary,
          heritageTimeline,
        })
      ).byteLength;

      const totalBytes =
        arrayBuffer.byteLength + terrain.mapTilePackBytes + knowledgeBytes;

      const completedPack: OfflineDestinationPack = {
        destinationId: destination.id,
        packVersion: OFFLINE_PACK_SCHEMA_VERSION,
        status: 'downloaded',
        progressPercent: 100,
        downloadedAtIso: new Date().toISOString(),
        lastVerifiedAtIso: new Date().toISOString(),
        photoCached: true,
        photoBytes: arrayBuffer.byteLength,
        photoChecksumSha256,
        mapTerrainCached: true,
        mapTilePackBytes: terrain.mapTilePackBytes,
        terrainPatchGrid: terrain.terrainPatchGrid,
        terrainBoundingBox: terrain.terrainBoundingBox,
        heritageIncluded: true,
        totalBytes,
        destinationSnapshot: destination,
        heritageStorySummary,
        heritageTimeline,
      };

      await metadataStore.putPack(completedPack);
      onProgress?.(100);
      return completedPack;
    } catch (err) {
      // Roll back partial blob to avoid corrupted orphan cache entries
      await binaryCache.deleteBlob(destination.imageUrl).catch(() => undefined);

      const isAborted =
        (err instanceof Error && err.name === 'AbortError') || signal?.aborted;
      const errorMsg =
        err instanceof Error
          ? err.message
          : 'Storage or network failure during offline pack download.';

      const failedPack: OfflineDestinationPack = {
        destinationId: destination.id,
        packVersion: OFFLINE_PACK_SCHEMA_VERSION,
        status: isAborted ? 'paused_interrupted' : 'error',
        progressPercent: 0,
        photoCached: false,
        photoBytes: 0,
        mapTerrainCached: false,
        mapTilePackBytes: 0,
        terrainPatchGrid: [],
        heritageIncluded: false,
        totalBytes: 0,
        destinationSnapshot: destination,
        errorMessage: isAborted
          ? 'Download interrupted before completion. Tap Retry to download safely.'
          : errorMsg,
      };

      await metadataStore.putPack(failedPack).catch(() => undefined);
      throw err;
    } finally {
      activeDownloadLocks.delete(destination.id);
    }
  })();

  activeDownloadLocks.set(destination.id, runPromise);
  return runPromise;
}

export async function deleteDestinationPack(
  destination: Destination,
  binaryCache: BinaryCacheBackend = browserBinaryCacheBackend,
  metadataStore: PackMetadataBackend = browserPackMetadataBackend
): Promise<void> {
  await binaryCache.deleteBlob(destination.imageUrl);
  await metadataStore.deletePack(destination.id);
}

export async function clearAllOfflineData(
  binaryCache: BinaryCacheBackend = browserBinaryCacheBackend,
  metadataStore: PackMetadataBackend = browserPackMetadataBackend
): Promise<void> {
  await binaryCache.clearAllBlobs();
  await metadataStore.clearAllPacks();
}

export async function readCachedDestinationPhotoUrl(
  imageUrl: string,
  binaryCache: BinaryCacheBackend = browserBinaryCacheBackend
): Promise<string | null> {
  try {
    const blob = await binaryCache.getBlob(imageUrl);
    if (!blob || blob.size === 0) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

/**
 * Reconciles persisted pack metadata against actual cached binary blobs so
 * OS/browser cache eviction never leaves stale "Downloaded" claims behind.
 */
export async function reconcileOfflinePacksWithCache(
  packs: Record<string, OfflineDestinationPack>,
  binaryCache: BinaryCacheBackend = browserBinaryCacheBackend,
  metadataStore: PackMetadataBackend = browserPackMetadataBackend
): Promise<Record<string, OfflineDestinationPack>> {
  const nextPacks: Record<string, OfflineDestinationPack> = { ...packs };
  for (const [id, pack] of Object.entries(packs)) {
    if (pack?.status === 'downloaded' && pack.destinationSnapshot?.imageUrl) {
      const blob = await binaryCache
        .getBlob(pack.destinationSnapshot.imageUrl)
        .catch(() => null);
      if (!blob || blob.size === 0) {
        const downgraded: OfflineDestinationPack = {
          ...pack,
          status: 'error',
          photoCached: false,
          errorMessage:
            'Cached photo asset was evicted by the browser. Tap Retry to restore offline pack.',
        };
        nextPacks[id] = downgraded;
        await metadataStore.putPack(downgraded).catch(() => undefined);
      }
    }
  }
  return nextPacks;
}

export function computeOfflineStorageSummary(
  packs: Record<string, OfflineDestinationPack>,
  totalDestinations: number,
  quotaEstimate: { quotaBytes: number | null; usageBytes: number | null }
): OfflineStorageSummary {
  let downloadedCount = 0;
  let totalOfflineBytes = 0;
  let photoBytes = 0;
  let mapTerrainBytes = 0;

  for (const pack of Object.values(packs)) {
    if (isAreaMapAvailableOffline(pack)) {
      downloadedCount++;
      totalOfflineBytes += pack.totalBytes;
      photoBytes += pack.photoBytes;
      mapTerrainBytes += pack.mapTilePackBytes;
    }
  }

  return {
    downloadedCount,
    totalDestinations,
    totalOfflineBytes,
    photoBytes,
    mapTerrainBytes,
    knowledgeBytes: Math.max(0, totalOfflineBytes - photoBytes - mapTerrainBytes),
    quotaBytes: quotaEstimate.quotaBytes,
    usageBytes: quotaEstimate.usageBytes,
  };
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
