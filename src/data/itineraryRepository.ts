import {
  GeneratedItinerary,
  OfflineItineraryRecord,
  OfflineSyncQueueItem,
} from '../types/tourism';
import { openOfflineDatabase } from '../domain/offline-storage';

export interface IItineraryRepository {
  getAll(opts?: { simulateOffline?: boolean }): Promise<OfflineItineraryRecord[]>;
  save(
    itinerary: GeneratedItinerary,
    opts?: { simulateOffline?: boolean }
  ): Promise<OfflineItineraryRecord[]>;
  delete(
    id: string,
    opts?: { simulateOffline?: boolean }
  ): Promise<OfflineItineraryRecord[]>;
}

const STORAGE_KEY = 'tourx_saved_itineraries_v2';
const SYNC_QUEUE_KEY = 'tourx_sync_queue_v1';
const STORE_ITINERARIES = 'itineraries';
const STORE_SYNC_QUEUE = 'sync_queue';

export interface SyncExecutionResult {
  syncedCount: number;
  conflictIds: string[];
  failedCount: number;
  itineraries: OfflineItineraryRecord[];
  queue: OfflineSyncQueueItem[];
}

/**
 * Offline-First Itinerary Repository
 * Stores itineraries & pending sync operations in IndexedDB (+ localStorage mirror)
 * and safely detects/resolves edit conflicts upon reconnection.
 */
export class ItineraryRepository implements IItineraryRepository {
  private getLocalItineraries(): OfflineItineraryRecord[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item && typeof item.id === 'string');
      }
    } catch {
      // LocalStorage read fallback
    }
    return [];
  }

  private async setLocalItineraries(list: OfflineItineraryRecord[]): Promise<void> {
    const trimmed = list.slice(0, 30);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // LocalStorage quota fallback
    }
    const db = await openOfflineDatabase();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_ITINERARIES, 'readwrite');
        const store = tx.objectStore(STORE_ITINERARIES);
        store.clear();
        for (const item of trimmed) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async getSyncQueue(): Promise<OfflineSyncQueueItem[]> {
    try {
      const db = await openOfflineDatabase();
      if (db) {
        const idbQueue = await new Promise<OfflineSyncQueueItem[]>((resolve) => {
          const tx = db.transaction(STORE_SYNC_QUEUE, 'readonly');
          const req = tx.objectStore(STORE_SYNC_QUEUE).getAll();
          req.onsuccess = () => resolve((req.result || []) as OfflineSyncQueueItem[]);
          req.onerror = () => resolve([]);
        });
        if (idbQueue.length > 0) return idbQueue;
      }
      const raw = localStorage.getItem(SYNC_QUEUE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private async setSyncQueue(queue: OfflineSyncQueueItem[]): Promise<void> {
    try {
      localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
    } catch {
      // ignore
    }
    const db = await openOfflineDatabase();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_SYNC_QUEUE, 'readwrite');
        const store = tx.objectStore(STORE_SYNC_QUEUE);
        store.clear();
        for (const q of queue) {
          store.put(q);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private isBrowserOffline(simulateOffline?: boolean): boolean {
    if (simulateOffline) return true;
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  }

  async getAll(opts?: { simulateOffline?: boolean }): Promise<OfflineItineraryRecord[]> {
    let local = this.getLocalItineraries();
    const db = await openOfflineDatabase();
    if (db && local.length === 0) {
      local = await new Promise<OfflineItineraryRecord[]>((resolve) => {
        try {
          const tx = db.transaction(STORE_ITINERARIES, 'readonly');
          const req = tx.objectStore(STORE_ITINERARIES).getAll();
          req.onsuccess = () => resolve((req.result || []) as OfflineItineraryRecord[]);
          req.onerror = () => resolve(local);
        } catch {
          resolve(local);
        }
      });
    }

    if (this.isBrowserOffline(opts?.simulateOffline)) {
      return local;
    }

    try {
      const res = await fetch('/api/saved-itineraries');
      if (!res.ok) throw new Error('Remote fetch failed');
      const data = await res.json();
      if (Array.isArray(data?.itineraries)) {
        const queue = await this.getSyncQueue();
        const queuedIds = new Set(queue.map((q) => q.itineraryId));

        const combinedMap = new Map<string, OfflineItineraryRecord>();
        for (const it of data.itineraries as GeneratedItinerary[]) {
          combinedMap.set(it.id, {
            ...it,
            syncStatus: queuedIds.has(it.id) ? 'pending_upload' : 'synced',
            serverUpdatedAtIso: it.createdAt,
          });
        }
        // Preserve pending offline edits or local-only trips without overwriting them
        for (const localIt of local) {
          const isPending =
            localIt.syncStatus === 'pending_upload' ||
            localIt.syncStatus === 'local_only' ||
            localIt.syncStatus === 'conflict' ||
            queuedIds.has(localIt.id);
          if (!combinedMap.has(localIt.id) || isPending) {
            combinedMap.set(localIt.id, localIt);
          }
        }
        const merged = Array.from(combinedMap.values());
        await this.setLocalItineraries(merged);
        return merged;
      }
    } catch {
      // Offline fallback returns cached local itineraries
    }
    return local;
  }

  async save(
    itinerary: GeneratedItinerary,
    opts?: { simulateOffline?: boolean }
  ): Promise<OfflineItineraryRecord[]> {
    const local = this.getLocalItineraries();
    const prevRecord = local.find((i) => i.id === itinerary.id);
    const nowIso = new Date().toISOString();

    const offlineRecord: OfflineItineraryRecord = {
      ...itinerary,
      localUpdatedAtIso: nowIso,
      serverUpdatedAtIso: prevRecord?.serverUpdatedAtIso,
      syncStatus: this.isBrowserOffline(opts?.simulateOffline)
        ? 'pending_upload'
        : 'synced',
    };

    const updatedLocal = [
      offlineRecord,
      ...local.filter((i) => i.id !== itinerary.id),
    ].slice(0, 30);
    await this.setLocalItineraries(updatedLocal);

    const queueSaveOffline = async () => {
      const existingQueue = await this.getSyncQueue();
      const nextQueue: OfflineSyncQueueItem[] = [
        ...existingQueue.filter((q) => q.itineraryId !== itinerary.id),
        {
          id: `sync-${itinerary.id}`,
          entityType: 'itinerary_save',
          itineraryId: itinerary.id,
          payload: offlineRecord,
          baseServerUpdatedAt: prevRecord?.serverUpdatedAtIso,
          queuedAtIso: nowIso,
          retryCount: 0,
          syncState: 'pending',
        },
      ];
      await this.setSyncQueue(nextQueue);
    };

    if (this.isBrowserOffline(opts?.simulateOffline)) {
      await queueSaveOffline();
      return updatedLocal;
    }

    try {
      const res = await fetch('/api/saved-itineraries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itinerary }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.itineraries)) {
          const syncedList: OfflineItineraryRecord[] = data.itineraries.map(
            (it: GeneratedItinerary) => ({
              ...it,
              syncStatus: 'synced',
              serverUpdatedAtIso: it.createdAt,
            })
          );
          await this.setLocalItineraries(syncedList);
          const q = await this.getSyncQueue();
          await this.setSyncQueue(q.filter((x) => x.itineraryId !== itinerary.id));
          return syncedList;
        }
      }
      throw new Error(`HTTP ${res.status}`);
    } catch {
      offlineRecord.syncStatus = 'pending_upload';
      await this.setLocalItineraries(updatedLocal);
      await queueSaveOffline();
    }
    return updatedLocal;
  }

  async delete(
    id: string,
    opts?: { simulateOffline?: boolean }
  ): Promise<OfflineItineraryRecord[]> {
    const local = this.getLocalItineraries().filter((i) => i.id !== id);
    await this.setLocalItineraries(local);

    const queueDeleteOffline = async () => {
      const existingQueue = await this.getSyncQueue();
      const nextQueue: OfflineSyncQueueItem[] = [
        ...existingQueue.filter((q) => q.itineraryId !== id),
        {
          id: `sync-del-${id}`,
          entityType: 'itinerary_delete',
          itineraryId: id,
          queuedAtIso: new Date().toISOString(),
          retryCount: 0,
          syncState: 'pending',
        },
      ];
      await this.setSyncQueue(nextQueue);
    };

    if (this.isBrowserOffline(opts?.simulateOffline)) {
      await queueDeleteOffline();
      return local;
    }

    try {
      const res = await fetch(`/api/saved-itineraries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.itineraries)) {
          const syncedList: OfflineItineraryRecord[] = data.itineraries.map(
            (it: GeneratedItinerary) => ({
              ...it,
              syncStatus: 'synced',
              serverUpdatedAtIso: it.createdAt,
            })
          );
          await this.setLocalItineraries(syncedList);
          const q = await this.getSyncQueue();
          await this.setSyncQueue(q.filter((x) => x.itineraryId !== id));
          return syncedList;
        }
      }
      throw new Error(`HTTP ${res.status}`);
    } catch {
      await queueDeleteOffline();
    }
    return local;
  }

  /**
   * Replays queued offline itinerary mutations safely when connectivity returns,
   * detecting conflicts instead of blindly overwriting changed server records.
   */
  async syncPendingChanges(opts?: {
    fetcher?: typeof fetch;
    simulateOffline?: boolean;
  }): Promise<SyncExecutionResult> {
    const fetcher = opts?.fetcher || fetch;
    const queue = await this.getSyncQueue();
    let local = this.getLocalItineraries();

    if (this.isBrowserOffline(opts?.simulateOffline) || queue.length === 0) {
      return {
        syncedCount: 0,
        conflictIds: local
          .filter((i) => i.syncStatus === 'conflict')
          .map((i) => i.id),
        failedCount: 0,
        itineraries: local,
        queue,
      };
    }

    let remoteList: GeneratedItinerary[] = [];
    try {
      const remoteRes = await fetcher('/api/saved-itineraries');
      if (!remoteRes.ok) throw new Error(`HTTP ${remoteRes.status}`);
      const remoteData = await remoteRes.json();
      remoteList = Array.isArray(remoteData?.itineraries)
        ? remoteData.itineraries
        : [];
    } catch {
      return {
        syncedCount: 0,
        conflictIds: [],
        failedCount: queue.length,
        itineraries: local,
        queue,
      };
    }

    const remoteMap = new Map(remoteList.map((r) => [r.id, r]));
    const remainingQueue: OfflineSyncQueueItem[] = [];
    const conflictIds: string[] = [];
    let syncedCount = 0;
    let failedCount = 0;

    for (const item of queue) {
      if (item.entityType === 'itinerary_save' && item.payload) {
        const remoteMatch = remoteMap.get(item.itineraryId);
        // Conflict check: server record changed independently after offline edit base
        const hasConflict = Boolean(
          remoteMatch &&
            item.baseServerUpdatedAt &&
            remoteMatch.createdAt !== item.baseServerUpdatedAt &&
            (remoteMatch.title !== item.payload.title ||
              remoteMatch.days.length !== item.payload.days.length ||
              remoteMatch.preferences.transportMode !==
                item.payload.preferences.transportMode)
        );

        if (hasConflict) {
          conflictIds.push(item.itineraryId);
          remainingQueue.push({
            ...item,
            syncState: 'conflict',
            lastError:
              'Server version differs from offline edit base. Choose Keep Local or Use Server.',
          });
          local = local.map((l) =>
            l.id === item.itineraryId ? { ...l, syncStatus: 'conflict' } : l
          );
          continue;
        }

        try {
          const postRes = await fetcher('/api/saved-itineraries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ itinerary: item.payload }),
          });
          if (!postRes.ok) throw new Error(`HTTP ${postRes.status}`);
          syncedCount++;
          local = local.map((l) =>
            l.id === item.itineraryId
              ? {
                  ...l,
                  syncStatus: 'synced',
                  serverUpdatedAtIso: item.payload!.createdAt,
                }
              : l
          );
        } catch (err) {
          failedCount++;
          remainingQueue.push({
            ...item,
            retryCount: item.retryCount + 1,
            syncState: 'pending',
            lastError: err instanceof Error ? err.message : 'Sync retry failed',
          });
        }
      } else if (item.entityType === 'itinerary_delete') {
        try {
          const delRes = await fetcher(
            `/api/saved-itineraries/${encodeURIComponent(item.itineraryId)}`,
            {
              method: 'DELETE',
            }
          );
          if (!delRes.ok) throw new Error(`HTTP ${delRes.status}`);
          syncedCount++;
        } catch (err) {
          failedCount++;
          remainingQueue.push({
            ...item,
            retryCount: item.retryCount + 1,
            syncState: 'pending',
            lastError: err instanceof Error ? err.message : 'Delete sync failed',
          });
        }
      }
    }

    await this.setSyncQueue(remainingQueue);
    await this.setLocalItineraries(local);

    return {
      syncedCount,
      conflictIds,
      failedCount,
      itineraries: local,
      queue: remainingQueue,
    };
  }

  /**
   * Explicit user-controlled conflict resolution so offline edits are never silently lost.
   */
  async resolveSyncConflict(
    itineraryId: string,
    strategy: 'keep_local' | 'use_server' | 'duplicate_copy',
    opts?: { fetcher?: typeof fetch }
  ): Promise<OfflineItineraryRecord[]> {
    const fetcher = opts?.fetcher || fetch;
    let local = this.getLocalItineraries();
    const queue = await this.getSyncQueue();
    const localItem = local.find((i) => i.id === itineraryId);

    if (strategy === 'use_server') {
      const res = await fetcher('/api/saved-itineraries');
      if (!res.ok) throw new Error(`HTTP ${res.status} fetching server version`);
      const data = await res.json();
      const remoteList = (data?.itineraries || []) as GeneratedItinerary[];
      const remoteMatch = remoteList.find((r) => r.id === itineraryId);
      if (remoteMatch) {
        local = [
          { ...remoteMatch, syncStatus: 'synced', serverUpdatedAtIso: remoteMatch.createdAt },
          ...local.filter((i) => i.id !== itineraryId),
        ];
      }
      await this.setSyncQueue(queue.filter((q) => q.itineraryId !== itineraryId));
      await this.setLocalItineraries(local);
      return local;
    }

    if (strategy === 'duplicate_copy' && localItem) {
      const copy: OfflineItineraryRecord = {
        ...localItem,
        id: `${localItem.id}-offline-${Date.now()}`,
        title: `${localItem.title} (Offline Copy)`,
        syncStatus: 'synced',
      };
      await this.save(copy);
      return this.resolveSyncConflict(itineraryId, 'use_server', opts);
    }

    // strategy === 'keep_local'
    if (localItem) {
      const res = await fetcher('/api/saved-itineraries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itinerary: localItem }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} saving local conflict resolution`);
      local = local.map((l) =>
        l.id === itineraryId ? { ...l, syncStatus: 'synced' } : l
      );
      await this.setSyncQueue(queue.filter((q) => q.itineraryId !== itineraryId));
      await this.setLocalItineraries(local);
    }
    return local;
  }
}

export const itineraryRepository = new ItineraryRepository();
