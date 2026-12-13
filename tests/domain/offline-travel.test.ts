import test from 'node:test';
import assert from 'node:assert/strict';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import {
  BinaryCacheBackend,
  PackMetadataBackend,
  clearAllOfflineData,
  computeOfflineStorageSummary,
  deleteDestinationPack,
  downloadDestinationPack,
  isAreaMapAvailableOffline,
  reconcileOfflinePacksWithCache,
} from '../../src/domain/offline-storage';
import {
  VERIFIED_TN_EMERGENCY_DOSSIER,
  answerOfflineKnowledgeQuestion,
} from '../../src/domain/offline-knowledge';
import { ItineraryRepository } from '../../src/data/itineraryRepository';
import { buildDeterministicItinerary } from '../../src/utils/calculations';
import {
  DestinationCategory,
  OfflineDestinationPack,
  OfflineEmergencyDossier,
  TripPreferences,
} from '../../src/types/tourism';

function createMemoryBackends(): {
  binaryCache: BinaryCacheBackend;
  metadataStore: PackMetadataBackend;
  blobs: Map<string, Blob>;
  packs: Record<string, OfflineDestinationPack>;
} {
  const blobs = new Map<string, Blob>();
  let packs: Record<string, OfflineDestinationPack> = {};
  let emergency: OfflineEmergencyDossier | null = null;

  const binaryCache: BinaryCacheBackend = {
    async putBlob(url, blob) {
      blobs.set(url, blob);
    },
    async getBlob(url) {
      return blobs.get(url) || null;
    },
    async deleteBlob(url) {
      blobs.delete(url);
    },
    async clearAllBlobs() {
      blobs.clear();
    },
  };

  const metadataStore: PackMetadataBackend = {
    async getAllPacks() {
      return { ...packs };
    },
    async putPack(pack) {
      packs[pack.destinationId] = pack;
    },
    async deletePack(id) {
      delete packs[id];
    },
    async clearAllPacks() {
      packs = {};
    },
    async getEmergencyDossier() {
      return emergency;
    },
    async putEmergencyDossier(d) {
      emergency = d;
    },
    async estimateQuota() {
      return { quotaBytes: 500_000_000, usageBytes: 2_000_000 };
    },
  };

  return { binaryCache, metadataStore, blobs, packs };
}

function createFakeJpegBytes(size = 4096): Uint8Array {
  const arr = new Uint8Array(size);
  arr[0] = 0xff;
  arr[1] = 0xd8;
  arr[2] = 0xff;
  for (let i = 3; i < size; i++) {
    arr[i] = (i * 31) & 0xff;
  }
  return arr;
}

test('Offline Destination Library: downloads pack, verifies SHA-256, caches 17x17 terrain & photo', async () => {
  const { binaryCache, metadataStore, blobs } = createMemoryBackends();
  const mamallapuram = TAMIL_NADU_DESTINATIONS.find(
    (d) => d.id === 'mamallapuram'
  )!;
  const bytes = createFakeJpegBytes(8192);
  const progressEvents: number[] = [];

  const mockFetch: typeof fetch = async () =>
    new Response(bytes.buffer as ArrayBuffer, {
      status: 200,
      headers: { 'Content-Type': 'image/jpeg' },
    });

  const pack = await downloadDestinationPack({
    destination: mamallapuram,
    fetcher: mockFetch,
    binaryCache,
    metadataStore,
    onProgress: (p) => progressEvents.push(p),
  });

  assert.equal(pack.status, 'downloaded');
  assert.equal(pack.photoCached, true);
  assert.equal(pack.photoBytes, 8192);
  assert.equal(pack.photoChecksumSha256?.length, 64);
  assert.equal(pack.mapTerrainCached, true);
  assert.equal(pack.terrainPatchGrid.length, 17);
  assert.equal(pack.terrainPatchGrid[0].length, 17);
  assert.ok(pack.heritageStorySummary && pack.heritageStorySummary.length > 50);
  assert.equal(isAreaMapAvailableOffline(pack), true);
  assert.ok(blobs.has(mamallapuram.imageUrl));
  assert.equal(progressEvents[progressEvents.length - 1], 100);

  const allPacks = await metadataStore.getAllPacks();
  const summary = computeOfflineStorageSummary(
    allPacks,
    TAMIL_NADU_DESTINATIONS.length,
    { quotaBytes: 500_000_000, usageBytes: 8192 }
  );
  assert.equal(summary.downloadedCount, 1);
  assert.ok(summary.totalOfflineBytes > 8192);
});

test('Offline Download Safety: interrupted download rolls back partial blob and marks area unavailable', async () => {
  const { binaryCache, metadataStore, blobs } = createMemoryBackends();
  const madurai = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'madurai')!;
  const controller = new AbortController();

  const abortingFetch: typeof fetch = async (_input, init) => {
    controller.abort();
    if (init?.signal?.aborted) {
      throw new DOMException('Aborted by user', 'AbortError');
    }
    return new Response(new Uint8Array(256), { status: 200 });
  };

  await assert.rejects(
    downloadDestinationPack({
      destination: madurai,
      signal: controller.signal,
      fetcher: abortingFetch,
      binaryCache,
      metadataStore,
    })
  );

  const allPacks = await metadataStore.getAllPacks();
  assert.equal(allPacks[madurai.id]?.status, 'paused_interrupted');
  assert.equal(isAreaMapAvailableOffline(allPacks[madurai.id]), false);
  assert.equal(blobs.has(madurai.imageUrl), false);
});

test('Offline Download Concurrency: duplicate concurrent downloads share one fetch lock', async () => {
  const { binaryCache, metadataStore } = createMemoryBackends();
  const ooty = TAMIL_NADU_DESTINATIONS.find(
    (d) => d.id === 'ooty-udhagamandalam'
  )!;
  let fetchCalls = 0;

  const delayedFetch: typeof fetch = async () => {
    fetchCalls++;
    await new Promise((r) => setTimeout(r, 20));
    return new Response(createFakeJpegBytes(2048).buffer as ArrayBuffer, {
      status: 200,
      headers: { 'Content-Type': 'image/jpeg' },
    });
  };

  const [p1, p2] = await Promise.all([
    downloadDestinationPack({
      destination: ooty,
      fetcher: delayedFetch,
      binaryCache,
      metadataStore,
    }),
    downloadDestinationPack({
      destination: ooty,
      fetcher: delayedFetch,
      binaryCache,
      metadataStore,
    }),
  ]);

  assert.equal(fetchCalls, 1);
  assert.equal(p1.destinationId, p2.destinationId);
  assert.equal(isAreaMapAvailableOffline(p1), true);
});

test('Offline Map Gate & Storage Cleanup: corrupted pack rejected and deletion zeroes storage', async () => {
  const { binaryCache, metadataStore, blobs } = createMemoryBackends();
  const kodaikanal = TAMIL_NADU_DESTINATIONS.find(
    (d) => d.id === 'kodaikanal'
  )!;

  const mockFetch: typeof fetch = async () =>
    new Response(createFakeJpegBytes(4096).buffer as ArrayBuffer, {
      status: 200,
      headers: { 'Content-Type': 'image/jpeg' },
    });

  const downloaded = await downloadDestinationPack({
    destination: kodaikanal,
    fetcher: mockFetch,
    binaryCache,
    metadataStore,
  });

  // Corrupted pack without terrain grid must NEVER pass offline map verification
  const corrupted: OfflineDestinationPack = {
    ...downloaded,
    terrainPatchGrid: [],
    mapTerrainCached: false,
  };
  assert.equal(isAreaMapAvailableOffline(corrupted), false);

  await deleteDestinationPack(kodaikanal, binaryCache, metadataStore);
  assert.equal(blobs.size, 0);

  let packsAfterDelete = await metadataStore.getAllPacks();
  assert.equal(packsAfterDelete[kodaikanal.id], undefined);

  await clearAllOfflineData(binaryCache, metadataStore);
  packsAfterDelete = await metadataStore.getAllPacks();
  const summary = computeOfflineStorageSummary(packsAfterDelete, 28, {
    quotaBytes: null,
    usageBytes: null,
  });
  assert.equal(summary.downloadedCount, 0);
  assert.equal(summary.totalOfflineBytes, 0);
});

test('Offline Knowledge & Emergency Dossier: grounded local answers only, refuses undownloaded stops', async () => {
  const { binaryCache, metadataStore } = createMemoryBackends();
  const mamallapuram = TAMIL_NADU_DESTINATIONS.find(
    (d) => d.id === 'mamallapuram'
  )!;

  const pack = await downloadDestinationPack({
    destination: mamallapuram,
    fetcher: async () =>
      new Response(createFakeJpegBytes(2048).buffer as ArrayBuffer, {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg' },
      }),
    binaryCache,
    metadataStore,
  });

  const downloadedMap = { [mamallapuram.id]: pack };

  // Downloaded stop query works offline
  const ansDownloaded = answerOfflineKnowledgeQuestion({
    question: 'Tell me the temple history of Mamallapuram Shore Temple',
    downloadedPacks: downloadedMap,
    allDestinations: TAMIL_NADU_DESTINATIONS,
  });
  assert.equal(ansDownloaded.found, true);
  assert.equal(ansDownloaded.isOfflineLocalOnly, true);
  assert.equal(ansDownloaded.matchedDestinationId, 'mamallapuram');

  // Undownloaded stop strictly denied with missingDownloadId
  const ansMissing = answerOfflineKnowledgeQuestion({
    question: 'What is the history of Thanjavur Brihadisvara temple?',
    downloadedPacks: downloadedMap,
    allDestinations: TAMIL_NADU_DESTINATIONS,
  });
  assert.equal(ansMissing.found, false);
  assert.equal(ansMissing.missingDownloadId, 'thanjavur');

  // Live weather query honestly reports offline limitation
  const ansWeather = answerOfflineKnowledgeQuestion({
    question: 'What is the live weather today in Mamallapuram?',
    downloadedPacks: downloadedMap,
    allDestinations: TAMIL_NADU_DESTINATIONS,
  });
  assert.ok(ansWeather.answerText.includes('internet connectivity'));

  // Emergency numbers & connectivity disclaimer verified
  const numbers = VERIFIED_TN_EMERGENCY_DOSSIER.contacts.map((c) => c.number);
  assert.ok(numbers.includes('112'));
  assert.ok(numbers.includes('108'));
  assert.ok(numbers.includes('100'));
  assert.ok(numbers.includes('1070'));
  assert.ok(
    VERIFIED_TN_EMERGENCY_DOSSIER.connectivityDisclaimer.includes('cellular')
  );
});

test('Offline Trip Planner & Conflict-Safe Reconnect Sync: queues offline edits and detects server conflicts', async () => {
  const store: Record<string, string> = {};
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      Object.keys(store).forEach((k) => delete store[k]);
    },
    key: (i: number) => Object.keys(store)[i] ?? null,
    length: 0,
  };

  const repo = new ItineraryRepository();
  const prefs: TripPreferences = {
    startingCity: 'Chennai',
    durationDays: 3,
    travelersCount: 2,
    totalBudgetINR: 24000,
    transportMode: 'ev_train_hybrid',
    stayTier: 'homestay_eco',
    selectedCategories: [DestinationCategory.HERITAGE],
    prioritizeHiddenGems: false,
    enableDynamicBalancing: true,
    pacePreference: 'balanced',
    selectedDestinationIds: ['mamallapuram', 'thanjavur'],
  };

  const baseTrip = buildDeterministicItinerary(prefs, TAMIL_NADU_DESTINATIONS);
  baseTrip.id = 'trip-conflict-test';
  baseTrip.createdAt = '2026-11-15T06:00:00.000Z';
  baseTrip.title = 'Initial Synced Trip';

  // Seed synced server record in local repository mirror
  store['tourx_saved_itineraries_v2'] = JSON.stringify([
    {
      ...baseTrip,
      syncStatus: 'synced',
      serverUpdatedAtIso: '2026-11-15T06:00:00.000Z',
    },
  ]);

  // User edits trip while offline
  const editedOffline = { ...baseTrip, title: 'Offline Custom Title' };
  const afterOfflineSave = await repo.save(editedOffline, {
    simulateOffline: true,
  });
  assert.equal(afterOfflineSave[0].syncStatus, 'pending_upload');
  const queue = await repo.getSyncQueue();
  assert.equal(queue.length, 1);

  // Server concurrently updated the same trip title & timestamp before reconnect
  const mockConflictFetch: typeof fetch = async (url, init) => {
    if (String(url).includes('/api/saved-itineraries') && !init?.method) {
      return new Response(
        JSON.stringify({
          itineraries: [
            {
              ...baseTrip,
              createdAt: '2026-11-15T07:30:00.000Z',
              title: 'Server Updated Title',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({
        itineraries: [editedOffline],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const syncRes = await repo.syncPendingChanges({
    fetcher: mockConflictFetch,
    simulateOffline: false,
  });
  assert.deepEqual(syncRes.conflictIds, ['trip-conflict-test']);
  assert.equal(syncRes.itineraries[0].syncStatus, 'conflict');

  // Resolve explicitly keeping local edit
  const resolved = await repo.resolveSyncConflict(
    'trip-conflict-test',
    'keep_local',
    { fetcher: mockConflictFetch }
  );
  assert.equal(resolved[0].syncStatus, 'synced');
  assert.equal(resolved[0].title, 'Offline Custom Title');
  const queueAfter = await repo.getSyncQueue();
  assert.equal(queueAfter.length, 0);
});

test('Offline Cache Eviction Reconciliation: detects missing photo blobs and downgrades availability honestly', async () => {
  const { binaryCache, metadataStore, blobs } = createMemoryBackends();
  const thanjavur = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'thanjavur')!;

  const pack = await downloadDestinationPack({
    destination: thanjavur,
    fetcher: async () =>
      new Response(createFakeJpegBytes(2048).buffer as ArrayBuffer, {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg' },
      }),
    binaryCache,
    metadataStore,
  });
  assert.equal(isAreaMapAvailableOffline(pack), true);

  // Simulate OS/browser evicting binary Cache Storage entry
  blobs.delete(thanjavur.imageUrl);

  const reconciled = await reconcileOfflinePacksWithCache(
    await metadataStore.getAllPacks(),
    binaryCache,
    metadataStore
  );
  assert.equal(reconciled[thanjavur.id].status, 'error');
  assert.equal(isAreaMapAvailableOffline(reconciled[thanjavur.id]), false);
});
