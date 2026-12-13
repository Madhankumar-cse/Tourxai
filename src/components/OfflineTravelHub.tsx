import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  Edit3,
  HardDrive,
  Layers,
  MapPin,
  PhoneCall,
  Plane,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  UploadCloud,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  Destination,
  OfflineDestinationPack,
  OfflineItineraryRecord,
  OfflineKnowledgeAnswer,
  OfflineSyncQueueItem,
  StayTier,
  TransportMode,
  TripPreferences,
} from '../types/tourism';
import { SupportedLanguageCode } from '../i18n/translations';
import { getOfflineStrings } from '../i18n/offlineTranslations';
import {
  browserPackMetadataBackend,
  clearAllOfflineData,
  computeOfflineStorageSummary,
  deleteDestinationPack,
  downloadDestinationPack,
  formatStorageBytes,
  isAreaMapAvailableOffline,
  reconcileOfflinePacksWithCache,
} from '../domain/offline-storage';
import {
  answerOfflineKnowledgeQuestion,
  VERIFIED_TN_EMERGENCY_DOSSIER,
} from '../domain/offline-knowledge';
import { itineraryRepository } from '../data/itineraryRepository';
import { buildDeterministicItinerary } from '../utils/calculations';
import { ResilientImage } from './ResilientImage';
import { PWAInstallButton } from './PWAInstallButton';

const LazyOfflineGlobe3DCanvas = lazy(() =>
  import('../three/OfflineGlobe3DCanvas').then((m) => ({
    default: m.OfflineGlobe3DCanvas,
  }))
);

export interface OfflineTravelHubProps {
  destinations: Destination[];
  preferences: TripPreferences;
  selectedLanguage: SupportedLanguageCode;
  isBrowserOnline: boolean;
  isSimulatedOffline: boolean;
  onToggleSimulatedOffline: (next: boolean) => void;
  savedItineraries: OfflineItineraryRecord[];
  onRefreshSavedItineraries: (list: OfflineItineraryRecord[]) => void;
  onSelectSavedItinerary: (it: OfflineItineraryRecord) => void;
  onNavigateToPlanner: () => void;
}

type OfflineTab = 'library' | 'map3d' | 'trips' | 'knowledge' | 'emergency';
type LibraryFilter = 'all' | 'downloaded' | 'uncached' | 'issues';

const STARTER_PACK_IDS = [
  'mamallapuram',
  'thanjavur',
  'madurai',
  'ooty-udhagamandalam',
  'kodaikanal',
  'pichavaram-mangroves',
];

export const OfflineTravelHub: React.FC<OfflineTravelHubProps> = ({
  destinations,
  preferences,
  selectedLanguage,
  isBrowserOnline,
  isSimulatedOffline,
  onToggleSimulatedOffline,
  savedItineraries,
  onRefreshSavedItineraries,
  onSelectSavedItinerary,
  onNavigateToPlanner,
}) => {
  const strings = getOfflineStrings(selectedLanguage);
  const isOfflineEffective = !isBrowserOnline || isSimulatedOffline;

  const [activeTab, setActiveTab] = useState<OfflineTab>('library');
  const [packs, setPacks] = useState<Record<string, OfflineDestinationPack>>({});
  const [quotaEstimate, setQuotaEstimate] = useState<{
    quotaBytes: number | null;
    usageBytes: number | null;
  }>({ quotaBytes: null, usageBytes: null });
  const [downloadingProgressMap, setDownloadingProgressMap] = useState<
    Record<string, number>
  >({});
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  const [searchQuery, setSearchQuery] = useState('');
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('all');
  const [selectedMapDestId, setSelectedMapDestId] = useState<string | null>(null);
  const [undownloadedNoticeId, setUndownloadedNoticeId] = useState<string | null>(
    null
  );
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isBatchDownloading, setIsBatchDownloading] = useState(false);

  // Offline Trip Planner & Sync Queue state
  const [syncQueue, setSyncQueue] = useState<OfflineSyncQueueItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDays, setEditDays] = useState(3);
  const [editTransport, setEditTransport] =
    useState<TransportMode>('ev_train_hybrid');
  const [editStay, setEditStay] = useState<StayTier>('homestay_eco');
  const [editNotes, setEditNotes] = useState('');

  // New quick offline trip creator
  const [newTripTitle, setNewTripTitle] = useState('');
  const [newTripDestIds, setNewTripDestIds] = useState<string[]>([
    'mamallapuram',
    'thanjavur',
  ]);

  // Offline AI Knowledge Q&A state
  const [knowledgeInput, setKnowledgeInput] = useState('');
  const [knowledgeAnswer, setKnowledgeAnswer] =
    useState<OfflineKnowledgeAnswer | null>(null);

  const loadStorageState = useCallback(async () => {
    const [rawPacks, quota, queue] = await Promise.all([
      browserPackMetadataBackend.getAllPacks(),
      browserPackMetadataBackend.estimateQuota(),
      itineraryRepository.getSyncQueue(),
    ]);
    const loadedPacks = await reconcileOfflinePacksWithCache(rawPacks);
    setPacks(loadedPacks);
    setQuotaEstimate(quota);
    setSyncQueue(queue);

    // Ensure selected map focus points to a genuinely downloaded pack
    setSelectedMapDestId((prev) => {
      if (prev && isAreaMapAvailableOffline(loadedPacks[prev])) return prev;
      const firstReady = destinations.find((d) =>
        isAreaMapAvailableOffline(loadedPacks[d.id])
      );
      return firstReady ? firstReady.id : null;
    });
  }, [destinations]);

  useEffect(() => {
    loadStorageState();
  }, [loadStorageState]);

  const storageSummary = useMemo(
    () => computeOfflineStorageSummary(packs, destinations.length, quotaEstimate),
    [packs, destinations.length, quotaEstimate]
  );

  // Cleanup active AbortControllers on unmount
  useEffect(() => {
    return () => {
      abortControllersRef.current.forEach((ctrl) => ctrl.abort());
      abortControllersRef.current.clear();
    };
  }, []);

  const handleDownloadPack = async (dest: Destination) => {
    if (isOfflineEffective) {
      setStatusNotice(
        `Cannot download "${dest.name.split(' (')[0]}" while offline. Disable Airplane Mode or reconnect first.`
      );
      return;
    }
    if (abortControllersRef.current.has(dest.id)) return;

    const controller = new AbortController();
    abortControllersRef.current.set(dest.id, controller);
    setDownloadingProgressMap((prev) => ({ ...prev, [dest.id]: 5 }));
    setStatusNotice(null);

    try {
      await downloadDestinationPack({
        destination: dest,
        signal: controller.signal,
        onProgress: (pct) => {
          setDownloadingProgressMap((prev) => ({ ...prev, [dest.id]: pct }));
        },
      });
      await loadStorageState();
      setStatusNotice(
        `Verified offline pack ready: ${dest.name.split(' (')[0]} (Photo SHA-256 + 17×17 Terrain + Heritage).`
      );
    } catch (err) {
      await loadStorageState();
      const msg =
        err instanceof Error ? err.message : 'Offline download interrupted.';
      setStatusNotice(msg);
    } finally {
      abortControllersRef.current.delete(dest.id);
      setDownloadingProgressMap((prev) => {
        const next = { ...prev };
        delete next[dest.id];
        return next;
      });
    }
  };

  const handleInterruptDownload = (destId: string) => {
    const controller = abortControllersRef.current.get(destId);
    if (controller) {
      controller.abort();
    }
  };

  const handleDeletePack = async (dest: Destination) => {
    await deleteDestinationPack(dest);
    await loadStorageState();
    setStatusNotice(`Removed "${dest.name.split(' (')[0]}" from local storage.`);
  };

  const handleDownloadStarterPack = async () => {
    if (isOfflineEffective) {
      setStatusNotice(
        'Cannot download starter pack while Airplane Mode or offline mode is active.'
      );
      return;
    }
    setIsBatchDownloading(true);
    setStatusNotice(null);
    for (const id of STARTER_PACK_IDS) {
      const dest = destinations.find((d) => d.id === id);
      if (dest && !isAreaMapAvailableOffline(packs[id])) {
        await handleDownloadPack(dest);
      }
    }
    setIsBatchDownloading(false);
  };

  const handleClearAll = async () => {
    await clearAllOfflineData();
    setConfirmClearAll(false);
    await loadStorageState();
    setStatusNotice('Cleared all locally cached destination packs & photos.');
  };

  const filteredDestinations = useMemo(() => {
    return destinations.filter((d) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.district.toLowerCase().includes(q) ||
        d.tamilName.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      const pack = packs[d.id];
      const ready = isAreaMapAvailableOffline(pack);
      if (libraryFilter === 'downloaded') return ready;
      if (libraryFilter === 'uncached') return !ready;
      if (libraryFilter === 'issues') {
        return (
          pack?.status === 'paused_interrupted' || pack?.status === 'error'
        );
      }
      return true;
    });
  }, [destinations, searchQuery, libraryFilter, packs]);

  // Offline Trip Editing & Conflict-Safe Sync handlers
  const beginEditingTrip = (it: OfflineItineraryRecord) => {
    setEditingTripId(it.id);
    setEditTitle(it.title);
    setEditDays(it.preferences.durationDays);
    setEditTransport(it.preferences.transportMode);
    setEditStay(it.preferences.stayTier);
    setEditNotes(it.preferences.customNotes || '');
  };

  const handleSaveEditedTrip = async (it: OfflineItineraryRecord) => {
    const nextPrefs: TripPreferences = {
      ...it.preferences,
      durationDays: editDays,
      transportMode: editTransport,
      stayTier: editStay,
      customNotes: editNotes,
    };
    const rebuilt = buildDeterministicItinerary(nextPrefs, destinations);
    const updatedItinerary: OfflineItineraryRecord = {
      ...rebuilt,
      id: it.id,
      createdAt: it.createdAt,
      title: editTitle.trim() || rebuilt.title,
      serverUpdatedAtIso: it.serverUpdatedAtIso,
    };
    const list = await itineraryRepository.save(updatedItinerary, {
      simulateOffline: isOfflineEffective,
    });
    onRefreshSavedItineraries(list);
    setSyncQueue(await itineraryRepository.getSyncQueue());
    setEditingTripId(null);
    setStatusNotice(
      isOfflineEffective
        ? 'Trip edited locally in IndexedDB and queued for reconnect sync.'
        : 'Trip saved and synced.'
    );
  };

  const handleCreateOfflineTrip = async () => {
    const validIds = newTripDestIds.filter((id) =>
      destinations.some((d) => d.id === id)
    );
    if (validIds.length === 0) return;

    const nextPrefs: TripPreferences = {
      ...preferences,
      selectedDestinationIds: validIds,
      durationDays: Math.max(2, Math.min(7, validIds.length)),
    };
    const built = buildDeterministicItinerary(nextPrefs, destinations);
    if (newTripTitle.trim()) {
      built.title = newTripTitle.trim();
    }
    const list = await itineraryRepository.save(built, {
      simulateOffline: isOfflineEffective,
    });
    onRefreshSavedItineraries(list);
    setSyncQueue(await itineraryRepository.getSyncQueue());
    setNewTripTitle('');
    setStatusNotice(
      isOfflineEffective
        ? 'Created new itinerary offline. Queued cleanly in IndexedDB sync queue.'
        : 'Created & saved itinerary.'
    );
  };

  const handleSyncPending = async () => {
    if (isOfflineEffective) {
      setStatusNotice('Reconnect (or disable Airplane Mode) to sync pending edits.');
      return;
    }
    setIsSyncing(true);
    try {
      const res = await itineraryRepository.syncPendingChanges({
        simulateOffline: false,
      });
      onRefreshSavedItineraries(res.itineraries);
      setSyncQueue(res.queue);
      if (res.conflictIds.length > 0) {
        setStatusNotice(
          `Sync paused on ${res.conflictIds.length} conflict(s). Choose Keep Local or Use Server below.`
        );
      } else {
        setStatusNotice(
          `Sync completed cleanly: ${res.syncedCount} queued change(s) synchronized.`
        );
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResolveConflict = async (
    itineraryId: string,
    strategy: 'keep_local' | 'use_server' | 'duplicate_copy'
  ) => {
    try {
      const list = await itineraryRepository.resolveSyncConflict(
        itineraryId,
        strategy
      );
      onRefreshSavedItineraries(list);
      setSyncQueue(await itineraryRepository.getSyncQueue());
      setStatusNotice(`Conflict resolved (${strategy.replace('_', ' ')}).`);
    } catch (err) {
      setStatusNotice(
        err instanceof Error
          ? err.message
          : 'Unable to resolve sync conflict while offline.'
      );
    }
  };

  const handleAskOfflineKnowledge = (overridePrompt?: string) => {
    const q = (overridePrompt ?? knowledgeInput).trim();
    if (!q) return;
    if (overridePrompt) setKnowledgeInput(overridePrompt);
    const ans = answerOfflineKnowledgeQuestion({
      question: q,
      downloadedPacks: packs,
      allDestinations: destinations,
    });
    setKnowledgeAnswer(ans);
  };

  const selectedMapPack = selectedMapDestId ? packs[selectedMapDestId] : undefined;
  const selectedMapDest = selectedMapDestId
    ? destinations.find((d) => d.id === selectedMapDestId) || null
    : null;

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 space-y-6">
      {/* Header & Connectivity Simulator */}
      <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-[#854E25] uppercase tracking-[0.14em]">
              {strings.pageKicker}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2A1810]">
              {strings.pageTitle}
            </h1>
            <p className="text-sm text-[#6B4E3D] leading-relaxed">
              {strings.pageSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                isOfflineEffective
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : 'bg-emerald-50 text-[#1F5E3B] border-emerald-200'
              }`}
            >
              {isOfflineEffective ? (
                <WifiOff className="w-3.5 h-3.5 text-amber-700" />
              ) : (
                <Wifi className="w-3.5 h-3.5 text-[#1F5E3B]" />
              )}
              <span>
                {isOfflineEffective ? strings.offlineBadge : strings.onlineBadge}
              </span>
            </span>

            <button
              type="button"
              onClick={() => onToggleSimulatedOffline(!isSimulatedOffline)}
              aria-pressed={isSimulatedOffline}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                isSimulatedOffline
                  ? 'bg-[#2A1810] text-[#FFFDF8] border-[#2A1810]'
                  : 'bg-[#FFFDF8] text-[#2A1810] border-[#DFCEB8] hover:bg-[#FAF4EB]'
              }`}
            >
              <Plane className="w-3.5 h-3.5" />
              <span>
                {strings.airplaneSimLabel}: {isSimulatedOffline ? 'ON' : 'OFF'}
              </span>
            </button>

            <PWAInstallButton />
          </div>
        </div>

        {/* 4 Storage & Vault Telemetry Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#E8DAC8]">
          <div className="bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl p-4">
            <div className="text-xs text-[#6B4E3D] font-medium">
              {strings.downloadedPacksLabel}
            </div>
            <div className="font-mono text-2xl font-bold text-[#2A1810] mt-1">
              {storageSummary.downloadedCount} / {storageSummary.totalDestinations}
            </div>
            <div className="text-[11px] text-[#7A5E4B] mt-1">
              SHA-256 Photo + 17×17 Terrain + Story
            </div>
          </div>

          <div className="bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl p-4">
            <div className="text-xs text-[#6B4E3D] font-medium">
              {strings.storageUsedLabel}
            </div>
            <div className="font-mono text-2xl font-bold text-[#854E25] mt-1">
              {formatStorageBytes(storageSummary.totalOfflineBytes)}
            </div>
            <div className="text-[11px] text-[#7A5E4B] mt-1 font-mono">
              Media {formatStorageBytes(storageSummary.photoBytes)} · Terrain{' '}
              {formatStorageBytes(storageSummary.mapTerrainBytes)}
            </div>
          </div>

          <div className="bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl p-4">
            <div className="text-xs text-[#6B4E3D] font-medium flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-[#A46434]" />
              <span>Device Storage Estimate</span>
            </div>
            <div className="font-mono text-lg font-bold text-[#2A1810] mt-1.5">
              {storageSummary.quotaBytes
                ? `${formatStorageBytes(storageSummary.usageBytes || 0)} / ${formatStorageBytes(storageSummary.quotaBytes)}`
                : 'IndexedDB + Cache API Ready'}
            </div>
            <div className="text-[11px] text-[#7A5E4B] mt-1">
              Sync queue: {syncQueue.length} pending item(s)
            </div>
          </div>

          <div className="bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl p-4 flex flex-col justify-between gap-2">
            <button
              type="button"
              disabled={isOfflineEffective || isBatchDownloading}
              onClick={handleDownloadStarterPack}
              className="w-full px-3 py-2 text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] rounded-lg hover:bg-[#462A1D] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isBatchDownloading
                  ? 'Downloading Starter Pack...'
                  : strings.downloadAllPackBtn}
              </span>
            </button>

            {!confirmClearAll ? (
              <button
                type="button"
                disabled={storageSummary.downloadedCount === 0}
                onClick={() => setConfirmClearAll(true)}
                className="w-full px-3 py-1.5 text-[11px] font-semibold bg-white border border-stone-300 text-stone-700 rounded-lg hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200 disabled:opacity-40 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{strings.clearStorageBtn}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="flex-1 px-2 py-1.5 text-[11px] font-semibold bg-rose-700 text-white rounded-lg hover:bg-rose-800 cursor-pointer"
                >
                  Confirm Wipe
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-2 py-1.5 text-[11px] font-semibold bg-stone-200 text-stone-800 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {statusNotice && (
          <div className="px-4 py-2.5 rounded-xl bg-stone-100 border border-stone-300 text-xs text-stone-800 flex items-center justify-between gap-3">
            <span>{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-stone-500 hover:text-stone-900 font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Sub-Tabs */}
      <div
        role="tablist"
        aria-label="Offline Travel Hub sections"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        {(
          [
            { id: 'library', label: strings.tabLibrary, icon: Download },
            { id: 'map3d', label: strings.tabOfflineMap, icon: Layers },
            { id: 'trips', label: strings.tabOfflinePlanner, icon: Edit3 },
            { id: 'knowledge', label: strings.tabOfflineKnowledge, icon: BookOpen },
            { id: 'emergency', label: strings.tabEmergency, icon: ShieldAlert },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2A1810] text-[#FFFDF8] border-[#2A1810]'
                  : 'bg-[#FFFDF8] text-[#462A1D] border-[#DFCEB8] hover:bg-[#EFE4D4]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.id === 'trips' && syncQueue.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#B88635] text-[#1E120C] font-mono text-[10px]">
                  {syncQueue.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OFFLINE DESTINATION LIBRARY */}
      {activeTab === 'library' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#8E6F5B] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 28 Tamil Nadu stops or districts..."
                className="w-full ps-9 pe-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810] focus:outline-none focus:ring-2 focus:ring-[#A46434]/30"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  { id: 'all', label: `All (${destinations.length})` },
                  {
                    id: 'downloaded',
                    label: `Downloaded (${storageSummary.downloadedCount})`,
                  },
                  {
                    id: 'uncached',
                    label: `Uncached (${destinations.length - storageSummary.downloadedCount})`,
                  },
                  { id: 'issues', label: 'Interrupted / Errors' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLibraryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                    libraryFilter === f.id
                      ? 'bg-[#2A1810] text-[#FFFDF8]'
                      : 'bg-[#FAF4EB] text-[#462A1D] border border-[#DFCEB8] hover:bg-[#EFE4D4]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDestinations.map((dest) => {
              const pack = packs[dest.id];
              const ready = isAreaMapAvailableOffline(pack);
              const downloadingPct = downloadingProgressMap[dest.id];
              const isDownloading = downloadingPct !== undefined;
              const isIssue =
                pack?.status === 'paused_interrupted' ||
                pack?.status === 'error';

              return (
                <div
                  key={dest.id}
                  className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-40 bg-[#1E120C]">
                      <ResilientImage
                        src={dest.imageUrl}
                        alt={dest.imageAlt}
                        fallbackLabel={dest.name}
                        preferOfflineCache={isOfflineEffective || ready}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2.5 start-2.5">
                        {isDownloading ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-sky-900/95 text-sky-100 border border-sky-400/50">
                            <RefreshCw className="w-3 h-3 animate-spin" />
                            <span>Downloading {Math.round(downloadingPct)}%</span>
                          </span>
                        ) : ready ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-950/90 text-emerald-200 border border-emerald-400/40">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>{strings.downloadedStatus}</span>
                          </span>
                        ) : isIssue ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-950/95 text-rose-200 border border-rose-400/50">
                            <AlertTriangle className="w-3 h-3 text-rose-400" />
                            <span>
                              {pack.status === 'paused_interrupted'
                                ? 'Interrupted'
                                : 'Download Error'}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-stone-950/85 text-stone-300 border border-white/15">
                            <span>{strings.notDownloadedStatus}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-base font-semibold text-stone-900 leading-snug">
                            {dest.name}
                          </h3>
                          <p className="text-xs text-stone-500">
                            {dest.tamilName} · {dest.district}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                        {dest.description}
                      </p>

                      {ready && pack && (
                        <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200/80 text-[11px] text-emerald-950 space-y-1 font-mono">
                          <div className="flex justify-between">
                            <span>Verified Size:</span>
                            <span className="font-semibold">
                              {formatStorageBytes(pack.totalBytes)}
                            </span>
                          </div>
                          <div className="flex justify-between text-emerald-800">
                            <span>SHA-256:</span>
                            <span>
                              {pack.photoChecksumSha256?.slice(0, 12)}...
                            </span>
                          </div>
                        </div>
                      )}

                      {isIssue && pack?.errorMessage && (
                        <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-900">
                          {pack.errorMessage}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 border-t border-[#E8DAC8] flex flex-wrap items-center gap-2">
                    {isDownloading ? (
                      <button
                        type="button"
                        onClick={() => handleInterruptDownload(dest.id)}
                        className="w-full px-3 py-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Cancel / Simulate Interrupt</span>
                      </button>
                    ) : ready ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMapDestId(dest.id);
                            setActiveTab('map3d');
                          }}
                          className="flex-1 px-3 py-2 rounded-lg text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Inspect 3D Patch</span>
                        </button>
                        <button
                          type="button"
                          disabled={isOfflineEffective}
                          title={strings.updateBtn}
                          onClick={() => handleDownloadPack(dest)}
                          className="p-2 rounded-lg text-xs bg-[#FAF4EB] border border-[#DFCEB8] hover:bg-[#EFE4D4] text-[#462A1D] disabled:opacity-40 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={strings.deleteBtn}
                          onClick={() => handleDeletePack(dest)}
                          className="p-2 rounded-lg text-xs bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isOfflineEffective}
                        onClick={() => handleDownloadPack(dest)}
                        className="w-full px-3 py-2 rounded-lg text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {isIssue ? strings.retryBtn : strings.downloadBtn}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: OFFLINE 3D MAP & TERRAIN INSPECTOR */}
      {activeTab === 'map3d' && (
        <div className="space-y-4">
          <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{strings.offlineMapFallbackNotice}</span>
          </div>

          {undownloadedNoticeId && (
            <div className="px-4 py-3 rounded-xl bg-stone-900 text-stone-100 text-xs flex flex-wrap items-center justify-between gap-3">
              <span>
                <strong>
                  {destinations.find((d) => d.id === undownloadedNoticeId)?.name}
                </strong>{' '}
                is NOT downloaded yet — its offline terrain heightfield and
                photo are locked until downloaded.
              </span>
              <div className="flex items-center gap-2">
                {!isOfflineEffective && (
                  <button
                    type="button"
                    onClick={() => {
                      const d = destinations.find(
                        (x) => x.id === undownloadedNoticeId
                      );
                      if (d) handleDownloadPack(d);
                      setUndownloadedNoticeId(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#A46434] hover:bg-[#854E25] text-[#FFFDF8] font-semibold cursor-pointer"
                  >
                    Download Now
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setUndownloadedNoticeId(null)}
                  className="text-stone-400 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-8">
              <Suspense
                fallback={
                  <div className="h-[420px] sm:h-[480px] rounded-2xl border border-[#DFCEB8] bg-[#1E120C] text-[#FAF4EB] flex flex-col items-center justify-center">
                    <Compass className="w-7 h-7 text-[#D49B42] animate-spin mb-2" />
                    <p className="text-xs font-medium">
                      Loading Offline 3D Terrain Vault…
                    </p>
                  </div>
                }
              >
                <LazyOfflineGlobe3DCanvas
                  destinations={destinations}
                  packs={packs}
                  selectedDestinationId={selectedMapDestId}
                  downloadingProgressMap={downloadingProgressMap}
                  isOffline={isOfflineEffective}
                  onSelectDestination={(destId) => {
                    setUndownloadedNoticeId(null);
                    setSelectedMapDestId(destId || null);
                  }}
                  onSelectUndownloaded={(destId) => {
                    setUndownloadedNoticeId(destId);
                  }}
                />
              </Suspense>
            </div>

            <div className="lg:col-span-4 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-4">
              {selectedMapDest && isAreaMapAvailableOffline(selectedMapPack) ? (
                <>
                  <div className="h-40 rounded-xl overflow-hidden bg-[#1E120C]">
                    <ResilientImage
                      src={selectedMapDest.imageUrl}
                      alt={selectedMapDest.imageAlt}
                      preferOfflineCache={true}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                      Verified Offline Terrain Area
                    </span>
                    <h3 className="font-display text-lg font-semibold text-stone-900 mt-0.5">
                      {selectedMapDest.name}
                    </h3>
                    <p className="text-xs text-stone-500 font-mono mt-0.5">
                      {selectedMapDest.coordinates.lat.toFixed(4)}°N,{' '}
                      {selectedMapDest.coordinates.lng.toFixed(4)}°E · Rail:{' '}
                      {selectedMapDest.nearestRailhead}
                    </p>
                  </div>

                  <p className="text-xs text-stone-700 leading-relaxed">
                    {selectedMapPack?.heritageStorySummary ||
                      selectedMapDest.description}
                  </p>

                  {/* 17x17 Cached Terrain Heightfield Preview */}
                  {selectedMapPack?.terrainPatchGrid && (
                    <div className="space-y-1.5 pt-2 border-t border-stone-200">
                      <div className="flex items-center justify-between text-[11px] text-stone-600">
                        <span className="font-semibold">
                          Cached 17×17 Elevation Patch
                        </span>
                        <span className="font-mono">
                          {formatStorageBytes(selectedMapPack.mapTilePackBytes)}
                        </span>
                      </div>
                      <div
                        className="grid gap-[1px] bg-stone-800 p-1 rounded-lg"
                        style={{
                          gridTemplateColumns: 'repeat(17, minmax(0, 1fr))',
                        }}
                        aria-label="Local 17 by 17 cached terrain elevation grid"
                      >
                        {selectedMapPack.terrainPatchGrid.flatMap((row, rIdx) =>
                          row.map((val, cIdx) => {
                            const alpha = Math.min(1, Math.max(0.15, val / 1.8));
                            return (
                              <div
                                key={`${rIdx}-${cIdx}`}
                                className="aspect-square rounded-[1px]"
                                style={{
                                  backgroundColor:
                                    val <= 0.01
                                      ? '#182B30'
                                      : `rgba(212, 155, 66, ${alpha.toFixed(2)})`,
                                }}
                                title={`Cell (${rIdx},${cIdx}) relief: ${val}`}
                              />
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-8 text-center space-y-3">
                  <MapPin className="w-8 h-8 text-[#A46434] mx-auto" />
                  <h3 className="font-display text-base font-semibold text-[#2A1810]">
                    No Offline Area Selected
                  </h3>
                  <p className="text-xs text-[#6B4E3D] leading-relaxed">
                    {storageSummary.downloadedCount === 0
                      ? 'Download at least one destination pack in the Destination Library to unlock its offline 3D terrain beacon, coordinates, and photo.'
                      : 'Click any glowing gold spire on the 3D terrain map to inspect its cached elevation patch and heritage dossier.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('library')}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] cursor-pointer"
                  >
                    Open Destination Library
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: OFFLINE TRIP PLANNER & CONFLICT-SAFE SYNC */}
      {activeTab === 'trips' && (
        <div className="space-y-5">
          {/* Sync Banner & Create Offline Trip Box */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-[#2A1810] flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-[#A46434]" />
                <span>
                  Offline Itinerary Store & Reconnect Sync ({syncQueue.length}{' '}
                  queued)
                </span>
              </div>
              <p className="text-xs text-[#6B4E3D]">
                Create or modify itineraries locally while offline. Pending
                mutations remain safely queued in IndexedDB until you reconnect
                and tap Sync.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isOfflineEffective || isSyncing || syncQueue.length === 0}
                onClick={handleSyncPending}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
                <span>{strings.syncNowBtn}</span>
              </button>
              <button
                type="button"
                onClick={onNavigateToPlanner}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#FAF4EB] border border-[#DFCEB8] text-[#462A1D] hover:bg-[#EFE4D4] cursor-pointer"
              >
                Open Full Route Planner
              </button>
            </div>
          </div>

          {/* Quick Offline Trip Builder */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-3">
            <div className="text-xs font-semibold text-[#854E25] uppercase tracking-[0.12em]">
              Create New Offline Itinerary
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newTripTitle}
                onChange={(e) => setNewTripTitle(e.target.value)}
                placeholder="Trip title (e.g., Offline Nilgiris & Chola Loop)..."
                className="flex-1 px-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810]"
              />
              <button
                type="button"
                onClick={handleCreateOfflineTrip}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#A46434] text-[#FFFDF8] hover:bg-[#854E25] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {isOfflineEffective
                    ? 'Save Offline Trip to Queue'
                    : 'Create & Save Trip'}
                </span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {destinations.slice(0, 12).map((d) => {
                const picked = newTripDestIds.includes(d.id);
                const cached = isAreaMapAvailableOffline(packs[d.id]);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      setNewTripDestIds((prev) =>
                        prev.includes(d.id)
                          ? prev.filter((x) => x !== d.id)
                          : [...prev, d.id]
                      )
                    }
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                      picked
                        ? 'bg-[#2A1810] text-[#FFFDF8] border-[#2A1810]'
                        : 'bg-[#FFFDF8] text-[#462A1D] border-[#DFCEB8] hover:bg-[#FAF4EB]'
                    }`}
                  >
                    {d.name.split(' (')[0]}
                    {cached ? ' · Offline Ready' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved Trips List with Local Edit & Conflict Resolution */}
          <div className="space-y-3">
            {savedItineraries.length === 0 ? (
              <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-8 text-center text-xs text-[#6B4E3D]">
                No saved itineraries yet. Create an offline itinerary above or
                save one in the Route Planner.
              </div>
            ) : (
              savedItineraries.map((it) => {
                const isConflict = it.syncStatus === 'conflict';
                const isPending = it.syncStatus === 'pending_upload';
                const isEditing = editingTripId === it.id;

                return (
                  <div
                    key={it.id}
                    className={`bg-[#FFFDF8] border rounded-2xl p-5 space-y-3 ${
                      isConflict ? 'border-rose-300 bg-rose-50/30' : 'border-[#DFCEB8]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-semibold text-[#2A1810]">
                            {it.title}
                          </h3>
                          {isConflict ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-800 border border-rose-300">
                              Sync Conflict Detected
                            </span>
                          ) : isPending ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                              {strings.pendingSyncLabel}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-[#1F5E3B] border border-emerald-200">
                              Synced
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#7A5E4B] mt-1 font-mono">
                          {it.preferences.durationDays} days · ₹
                          {it.budget.perPersonTotalINR.toLocaleString('en-IN')}/person
                          · {it.days.length} day plan(s)
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => beginEditingTrip(it)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FAF4EB] border border-[#DFCEB8] hover:bg-[#EFE4D4] text-[#462A1D] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit Offline</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSavedItinerary(it);
                            onNavigateToPlanner();
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2A1810] hover:bg-[#462A1D] text-[#FFFDF8] cursor-pointer"
                        >
                          Load Plan
                        </button>
                      </div>
                    </div>

                    {isConflict && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Remote server version changed since your offline edit.
                          Choose how to resolve without losing data:
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleResolveConflict(it.id, 'keep_local')
                            }
                            className="px-2.5 py-1 rounded bg-rose-700 text-white font-semibold cursor-pointer"
                          >
                            Keep Local Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleResolveConflict(it.id, 'use_server')
                            }
                            className="px-2.5 py-1 rounded bg-white border border-rose-300 text-rose-900 font-semibold cursor-pointer"
                          >
                            Use Server Version
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleResolveConflict(it.id, 'duplicate_copy')
                            }
                            className="px-2.5 py-1 rounded bg-stone-800 text-white font-semibold cursor-pointer"
                          >
                            Keep Both
                          </button>
                        </div>
                      </div>
                    )}

                    {isEditing && (
                      <div className="pt-3 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block text-xs">
                          <span className="font-semibold text-stone-700">
                            Trip Title
                          </span>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                          />
                        </label>
                        <label className="block text-xs">
                          <span className="font-semibold text-stone-700">
                            Duration (Days)
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={editDays}
                            onChange={(e) =>
                              setEditDays(Math.max(1, Number(e.target.value) || 1))
                            }
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                          />
                        </label>
                        <label className="block text-xs">
                          <span className="font-semibold text-stone-700">
                            Transport Mode
                          </span>
                          <select
                            value={editTransport}
                            onChange={(e) =>
                              setEditTransport(e.target.value as TransportMode)
                            }
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                          >
                            <option value="public_bus_rail">Public Bus & Rail</option>
                            <option value="ev_train_hybrid">EV & Train Hybrid</option>
                            <option value="shared_shuttle">Shared Shuttle</option>
                            <option value="private_cab">Private Cab</option>
                          </select>
                        </label>
                        <label className="block text-xs">
                          <span className="font-semibold text-stone-700">
                            Stay Tier
                          </span>
                          <select
                            value={editStay}
                            onChange={(e) => setEditStay(e.target.value as StayTier)}
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                          >
                            <option value="homestay_eco">Homestay & Eco Lodge</option>
                            <option value="budget_heritage">Budget Heritage</option>
                            <option value="comfort_hotel">Comfort Hotel</option>
                            <option value="boutique_eco">Boutique Eco</option>
                          </select>
                        </label>
                        <label className="block text-xs sm:col-span-2">
                          <span className="font-semibold text-stone-700">
                            Offline Field Notes
                          </span>
                          <input
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Bus bay numbers, offline contacts, temple dress notes..."
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                          />
                        </label>
                        <div className="sm:col-span-2 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingTripId(null)}
                            className="px-3 py-1.5 rounded-lg text-xs bg-stone-200 text-stone-800 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEditedTrip(it)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2A1810] hover:bg-[#462A1D] text-[#FFFDF8] cursor-pointer"
                          >
                            Save Offline Edit
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 4: OFFLINE AI KNOWLEDGE ENGINE */}
      {activeTab === 'knowledge' && (
        <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-5">
          <div className="px-4 py-3 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] text-xs text-[#462A1D] flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#A46434] shrink-0 mt-0.5" />
            <span>{strings.offlineAiHonestyNotice}</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={knowledgeInput}
              onChange={(e) => setKnowledgeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAskOfflineKnowledge();
              }}
              placeholder="Ask about downloaded places: history, railhead, food, budget estimates, emergency numbers..."
              className="flex-1 px-3.5 py-2.5 text-sm bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl text-[#2A1810] focus:outline-none focus:ring-2 focus:ring-[#A46434]/30"
            />
            <button
              type="button"
              onClick={() => handleAskOfflineKnowledge()}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] cursor-pointer shrink-0"
            >
              Query Local Vault
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              'History of Shore Temple Mamallapuram',
              'Best season & railhead for Ooty',
              'Local food & crafts in Madurai',
              'Live weather today in Kodaikanal',
              'Emergency ambulance & police numbers',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => handleAskOfflineKnowledge(sample)}
                className="px-3 py-1.5 rounded-lg text-xs bg-[#FAF4EB] hover:bg-[#EFE4D4] text-[#462A1D] border border-[#DFCEB8] cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>

          {knowledgeAnswer && (
            <div className="p-5 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#2A1810] text-[#FFFDF8]">
                  {knowledgeAnswer.sourceBadge}
                </span>
                {knowledgeAnswer.missingDownloadId && !isOfflineEffective && (
                  <button
                    type="button"
                    onClick={() => {
                      const d = destinations.find(
                        (x) => x.id === knowledgeAnswer.missingDownloadId
                      );
                      if (d) handleDownloadPack(d);
                    }}
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-[#A46434] hover:bg-[#854E25] text-[#FFFDF8] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download {knowledgeAnswer.matchedDestinationName?.split(' (')[0]}</span>
                  </button>
                )}
              </div>
              <p className="text-sm text-[#2A1810] leading-relaxed">
                {knowledgeAnswer.answerText}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: EMERGENCY INFORMATION & PLAYBOOKS */}
      {activeTab === 'emergency' && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-950 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                {VERIFIED_TN_EMERGENCY_DOSSIER.connectivityDisclaimer}
              </p>
              <p className="text-rose-800 font-mono">
                Last Verified Snapshot:{' '}
                {new Date(
                  VERIFIED_TN_EMERGENCY_DOSSIER.lastUpdatedIso
                ).toUTCString()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {VERIFIED_TN_EMERGENCY_DOSSIER.contacts.map((c) => (
              <div
                key={c.id}
                className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#854E25]">
                      {c.category}
                    </span>
                    <span className="font-mono text-xl font-bold text-rose-700">
                      {c.number}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#2A1810]">
                    {c.serviceName}
                  </h3>
                  <p className="text-xs text-[#6B4E3D] leading-relaxed">
                    {c.scope}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#E8DAC8] flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#7A5E4B]">
                    Source: {c.verifiedSource}
                  </span>
                  <a
                    href={`tel:${c.number}`}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] inline-flex items-center gap-1.5 shrink-0"
                  >
                    <PhoneCall className="w-3 h-3" />
                    <span>Dial {c.number}</span>
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {VERIFIED_TN_EMERGENCY_DOSSIER.playbooks.map((pb) => (
              <div
                key={pb.id}
                className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-3"
              >
                <h3 className="font-display text-base font-semibold text-[#2A1810]">
                  {pb.title}
                </h3>
                <p className="text-[11px] text-[#854E25] font-medium">
                  Regions: {pb.applicableRegions.join(' · ')}
                </p>
                <ul className="space-y-2 text-xs text-[#462A1D] list-disc ps-4">
                  {pb.instructions.map((step, i) => (
                    <li key={i} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
