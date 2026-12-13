import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Globe,
  HardDrive,
  Home,
  IndianRupee,
  MapPin,
  Navigation,
  Palette,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trash2,
  Utensils,
  WifiOff,
  X,
} from 'lucide-react';
import {
  Destination,
  GeneratedItinerary,
  LocalBusinessListing,
  MarketplaceCategory,
  MarketplaceDiscoverResponse,
  MarketplaceGroup,
  StayTier,
  TripPreferences,
} from '../types/tourism';
import { SupportedLanguageCode } from '../i18n/translations';
import { getMarketplaceStrings } from '../i18n/marketplaceTranslations';
import { ModalShell } from './ui/DesignSystem';
import {
  attachBusinessDistances,
  computeLocalEconomyReport,
  filterMarketplaceListings,
} from '../domain/local-marketplace';
import { buildNavigationUrl, sanitizeDialNumber } from '../domain/safety-intelligence';
import { marketplaceRepository } from '../data/marketplaceRepository';
import { STAY_TIER_METADATA } from '../domain/route-calculator';
import { ResilientImage } from './ResilientImage';

const LazyMarketplace3DCanvas = lazy(() =>
  import('../three/Marketplace3DCanvas').then((m) => ({
    default: m.Marketplace3DCanvas,
  }))
);

export interface MarketplaceDiscoveryHubProps {
  destinations: Destination[];
  preferences: TripPreferences;
  activeItinerary: GeneratedItinerary;
  selectedLanguage: SupportedLanguageCode;
  isOfflineEffective: boolean;
  onOpenDestinationIn3DMap: (destId: string) => void;
}

type MarketplaceTab = 'map_directory' | 'food_homestays' | 'local_economy' | 'saved_submit';

const SUB_CATEGORY_LABELS: { id: 'all' | MarketplaceCategory; label: string }[] = [
  { id: 'all', label: 'All Specialties' },
  { id: 'artisan_paintings', label: 'Thanjavur Paintings & Veena' },
  { id: 'silk_weaving', label: 'Kanchipuram & Bhavani Weaves' },
  { id: 'textile_jasmine', label: 'Madurai Sungudi & Jasmine' },
  { id: 'chettinad_handicrafts', label: 'Chettinad Tiles & Kottan' },
  { id: 'pottery_crafts', label: 'Pottery, Korai Mats & Stone' },
  { id: 'gi_products', label: 'GI-Tagged Specialties' },
  { id: 'regional_food', label: 'Regional Culinary Trails' },
  { id: 'homestay', label: 'Heritage & Eco Homestays' },
  { id: 'cultural_experience', label: 'Village & Heritage Walks' },
];

export const MarketplaceDiscoveryHub: React.FC<MarketplaceDiscoveryHubProps> = ({
  destinations,
  preferences,
  activeItinerary,
  selectedLanguage,
  isOfflineEffective,
  onOpenDestinationIn3DMap,
}) => {
  const strings = getMarketplaceStrings(selectedLanguage);
  const [activeTab, setActiveTab] = useState<MarketplaceTab>('map_directory');

  // Filtering & Selection State
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | MarketplaceGroup | 'gi_tagged'>('all');
  const [subCategoryFilter, setSubCategoryFilter] = useState<'all' | MarketplaceCategory>('all');
  const [hubDestId, setHubDestId] = useState<string>('all');
  const [includeUnverified, setIncludeUnverified] = useState<boolean>(false);
  const [selectedListingId, setSelectedListingId] = useState<string | null>(
    'reg-thanjavur-paintings-veena'
  );
  const [profileModalListing, setProfileModalListing] = useState<LocalBusinessListing | null>(
    null
  );

  // 3D Map Layer Toggles
  const [visibleGroups, setVisibleGroups] = useState<Record<MarketplaceGroup, boolean>>({
    artisan: true,
    food: true,
    homestay: true,
    experience: true,
  });

  // Live OpenStreetMap Directory State
  const [osmHubDestId, setOsmHubDestId] = useState<string>(
    preferences.selectedDestinationIds?.[0] || 'thanjavur'
  );
  const [osmResponse, setOsmResponse] = useState<MarketplaceDiscoverResponse | null>(null);
  const [osmLoading, setOsmLoading] = useState(false);

  // Repository-backed Offline Saved & Device-Local Unverified Tips
  const officialListings = useMemo(
    () => marketplaceRepository.getVerifiedOfficialListings(),
    []
  );
  const [savedListings, setSavedListings] = useState<LocalBusinessListing[]>(() =>
    marketplaceRepository.loadSavedListings()
  );
  const [communityTips, setCommunityTips] = useState<LocalBusinessListing[]>(() =>
    marketplaceRepository.loadCommunitySubmissions()
  );

  // Community Submission Form State
  const [tipName, setTipName] = useState('');
  const [tipGroup, setTipGroup] = useState<MarketplaceGroup>('artisan');
  const [tipCategory, setTipCategory] = useState<MarketplaceCategory>('pottery_crafts');
  const [tipDestId, setTipDestId] = useState('thanjavur');
  const [tipSpecialty, setTipSpecialty] = useState('');
  const [tipHours, setTipHours] = useState('');
  const [tipDesc, setTipDesc] = useState('');
  const [tipSuccessMsg, setTipSuccessMsg] = useState<string | null>(null);

  // Transparent Local Economy Calculator State (Initialized from real itinerary inputs)
  const [econTravelers, setEconTravelers] = useState<number>(preferences.travelersCount || 2);
  const [econDays, setEconDays] = useState<number>(preferences.durationDays || 4);
  const [econDailyBudget, setEconDailyBudget] = useState<number>(() =>
    Math.max(
      1200,
      Math.round(
        (activeItinerary.budget.perPersonTotalINR || 12000) /
          Math.max(1, preferences.durationDays || 4)
      )
    )
  );
  const [econStayTier, setEconStayTier] = useState<StayTier>(preferences.stayTier);
  const [econArtisanSharePct, setEconArtisanSharePct] = useState<number>(30);

  const activeOsmHub = useMemo(
    () => destinations.find((d) => d.id === osmHubDestId) || destinations[0],
    [destinations, osmHubDestId]
  );

  const fetchLiveOsmBusinesses = useCallback(
    async (hub: Destination) => {
      if (isOfflineEffective) {
        const cached = marketplaceRepository.loadOsmCacheForHub(hub.id);
        setOsmResponse(cached);
        return;
      }

      setOsmLoading(true);
      try {
        const qs = new URLSearchParams({
          lat: String(hub.coordinates.lat),
          lng: String(hub.coordinates.lng),
          radiusMeters: '10000',
          destinationId: hub.id,
          label: hub.name,
        });
        const resp = await fetch(`/api/marketplace/discover?${qs.toString()}`);
        const data = (await resp.json()) as MarketplaceDiscoverResponse;
        if (resp.ok && data.status === 'verified_live') {
          marketplaceRepository.saveOsmCacheForHub(hub.id, data);
          setOsmResponse(data);
        } else {
          const cached = marketplaceRepository.loadOsmCacheForHub(hub.id);
          setOsmResponse(cached || data);
        }
      } catch {
        const cached = marketplaceRepository.loadOsmCacheForHub(hub.id);
        setOsmResponse(
          cached || {
            status: 'unavailable',
            providerName: 'OpenStreetMap (Overpass API)',
            providerUrl: 'https://www.openstreetmap.org/',
            queryCenter: {
              lat: hub.coordinates.lat,
              lng: hub.coordinates.lng,
              label: hub.name,
            },
            radiusMeters: 10000,
            fetchedAtIso: new Date().toISOString(),
            isCached: false,
            note: 'Unable to reach Overpass discovery endpoint. Showing verified GI registry listings.',
            osmListings: [],
          }
        );
      } finally {
        setOsmLoading(false);
      }
    },
    [isOfflineEffective]
  );

  useEffect(() => {
    const cached = marketplaceRepository.loadOsmCacheForHub(activeOsmHub.id);
    if (cached) {
      setOsmResponse(cached);
    } else {
      setOsmResponse(null);
    }
  }, [activeOsmHub.id]);

  // Combined Listings with Haversine distance computed relative to focused hub
  const referenceHub = useMemo(() => {
    if (hubDestId !== 'all') {
      return destinations.find((d) => d.id === hubDestId) || activeOsmHub;
    }
    return activeOsmHub;
  }, [hubDestId, destinations, activeOsmHub]);

  const combinedListings = useMemo(() => {
    const merged = [
      ...officialListings,
      ...(osmResponse?.osmListings || []),
      ...communityTips,
    ];
    return attachBusinessDistances(merged, referenceHub?.coordinates || null);
  }, [officialListings, osmResponse, communityTips, referenceHub]);

  const filteredListings = useMemo(
    () =>
      filterMarketplaceListings(combinedListings, {
        query: searchQuery,
        group: groupFilter,
        subCategory: subCategoryFilter,
        destinationId: hubDestId,
        includeUnverified,
      }),
    [combinedListings, searchQuery, groupFilter, subCategoryFilter, hubDestId, includeUnverified]
  );

  const foodHomestayListings = useMemo(
    () =>
      combinedListings.filter(
        (item) =>
          (item.group === 'food' || item.group === 'homestay' || item.group === 'experience') &&
          (includeUnverified || item.verificationStatus !== 'unverified_community')
      ),
    [combinedListings, includeUnverified]
  );

  const selectedListing = useMemo(
    () =>
      combinedListings.find((item) => item.id === selectedListingId) ||
      filteredListings[0] ||
      null,
    [combinedListings, selectedListingId, filteredListings]
  );

  const economyReport = useMemo(
    () =>
      computeLocalEconomyReport({
        officialListings,
        osmListings: osmResponse?.osmListings || [],
        communityListings: communityTips,
        spendingInput: {
          dailyPerPersonINR: econDailyBudget,
          travelersCount: econTravelers,
          durationDays: econDays,
          stayTier: econStayTier,
          artisanSpendSharePercent: econArtisanSharePct,
        },
      }),
    [
      officialListings,
      osmResponse,
      communityTips,
      econDailyBudget,
      econTravelers,
      econDays,
      econStayTier,
      econArtisanSharePct,
    ]
  );

  const savedIdSet = useMemo(
    () => new Set(savedListings.map((s) => s.id)),
    [savedListings]
  );

  const handleToggleSave = (listing: LocalBusinessListing) => {
    const next = marketplaceRepository.toggleSavedListing(listing);
    setSavedListings(next);
  };

  const handleSubmitTip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipName.trim() || !tipDesc.trim()) return;
    const next = marketplaceRepository.addCommunitySubmission({
      name: tipName,
      group: tipGroup,
      category: tipCategory,
      destinationId: tipDestId,
      specialtyNote: tipSpecialty,
      description: tipDesc,
      openingHours: tipHours,
    });
    setCommunityTips(next);
    setIncludeUnverified(true);
    setTipName('');
    setTipSpecialty('');
    setTipHours('');
    setTipDesc('');
    setTipSuccessMsg(
      'Saved locally on your device and clearly flagged as Unverified Community Tip.'
    );
  };

  const getVerificationBadgeText = (status: LocalBusinessListing['verificationStatus']) => {
    if (status === 'verified_official_registry') return strings.verifiedOfficialBadge;
    if (status === 'verified_osm_live') return strings.verifiedOsmBadge;
    return strings.unverifiedBadge;
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#DFCEB8]">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#854E25]">{strings.pageKicker}</p>
          <h1
            className="font-display text-2xl sm:text-3xl font-bold text-[#2A1810] mt-1 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {strings.pageTitle}
          </h1>
          <p className="text-sm text-[#6B4E3D] mt-2 leading-relaxed">
            {strings.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl px-3 py-2 text-xs">
            <span className="text-[#7A5E4B]">OSM Discovery Hub:</span>
            <select
              aria-label="Select hub for OpenStreetMap discovery"
              value={osmHubDestId}
              onChange={(e) => setOsmHubDestId(e.target.value)}
              className="bg-transparent font-semibold text-[#2A1810] focus:outline-none cursor-pointer"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name.split(' (')[0]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => fetchLiveOsmBusinesses(activeOsmHub)}
            disabled={osmLoading}
            className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] rounded-xl hover:bg-[#462A1D] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${osmLoading ? 'animate-spin' : ''}`} />
            <span>{strings.fetchLiveOsmBtn}</span>
          </button>
        </div>
      </section>

      {/* OSM / Offline Feed Status Line */}
      {(isOfflineEffective || osmResponse) && (
        <div
          className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
            isOfflineEffective || osmResponse?.status === 'cached_offline'
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : osmResponse?.status === 'unavailable'
                ? 'bg-[#FAF4EB] border-[#DFCEB8] text-[#462A1D]'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="flex items-center gap-2">
            {isOfflineEffective ? (
              <WifiOff className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            )}
            <span>
              {osmResponse
                ? `${osmResponse.providerName} · ${osmResponse.note}`
                : 'Offline Mode Active · Showing Official GI-Registry Catalog & Saved Bookmarks.'}
            </span>
          </div>
          {osmResponse && (
            <span className="font-mono tabular-nums text-[11px] opacity-80">
              {osmResponse.isCached ? 'Cached Snapshot · ' : 'Updated · '}
              {new Date(osmResponse.fetchedAtIso).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
        </div>
      )}

      {/* Primary Workspace Sub-Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Local Business & Artisan Discovery sections"
        className="flex flex-wrap items-center gap-2 border-b border-[#DFCEB8] pb-3"
      >
        {(
          [
            { id: 'map_directory', label: strings.tabMapDirectory, icon: Compass },
            { id: 'food_homestays', label: strings.tabFoodHomestays, icon: Utensils },
            { id: 'local_economy', label: strings.tabLocalEconomy, icon: IndianRupee },
            {
              id: 'saved_submit',
              label: `${strings.tabSavedAndSubmit} (${savedListings.length})`,
              icon: Bookmark,
            },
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
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2A1810] text-[#FFFDF8]'
                  : 'bg-[#FFFDF8] border border-[#DFCEB8] text-[#462A1D] hover:bg-[#FAF4EB]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ====================================================================
          TAB 1: 3D DISCOVERY MAP & ARTISAN DIRECTORY
      ==================================================================== */}
      {activeTab === 'map_directory' && (
        <div className="space-y-6">
          {/* Interactive 3D Map + Active Selected Business Spotlight */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            <div className="xl:col-span-8">
              <Suspense
                fallback={
                  <div className="h-[420px] sm:h-[470px] rounded-2xl border border-[#DFCEB8] bg-[#1E120C] text-[#FAF4EB] flex flex-col items-center justify-center">
                    <Compass className="w-7 h-7 text-[#D49B42] animate-spin mb-2" />
                    <p className="text-xs font-medium">
                      Loading 3D Artisan Discovery Map…
                    </p>
                  </div>
                }
              >
                <LazyMarketplace3DCanvas
                  destinations={destinations}
                  listings={filteredListings}
                  selectedListingId={selectedListing?.id || null}
                  focusDestinationId={hubDestId === 'all' ? osmHubDestId : hubDestId}
                  visibleGroups={visibleGroups}
                  onToggleGroupLayer={(g) =>
                    setVisibleGroups((prev) => ({ ...prev, [g]: !prev[g] }))
                  }
                  onSelectListing={(id) => setSelectedListingId(id)}
                  groupLabels={{
                    artisan: strings.filterArtisan,
                    food: strings.filterFood,
                    homestay: strings.filterHomestay,
                    experience: strings.filterExperience,
                  }}
                />
              </Suspense>
            </div>

            {/* Selected Listing Floating Summary Card */}
            <div className="xl:col-span-4 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl overflow-hidden flex flex-col justify-between">
              {selectedListing ? (
                <>
                  <div>
                    <div className="relative h-48 bg-stone-900">
                      <ResilientImage
                        src={selectedListing.imageUrl}
                        alt={selectedListing.imageAlt}
                        fallbackLabel={selectedListing.name}
                        attribution={selectedListing.photoAttribution}
                        showAttributionBadge={true}
                        badgePosition="top-right"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
                      <p className="absolute bottom-3 start-4 end-4 text-xs text-amber-300 font-medium">
                        {selectedListing.district} · {getVerificationBadgeText(selectedListing.verificationStatus)}
                      </p>
                    </div>

                    <div className="p-5 space-y-3">
                      <div>
                        <h2 className="font-display text-lg font-bold text-[#2A1810] leading-snug">
                          {selectedListing.name}
                        </h2>
                        {selectedListing.tamilName && (
                          <p className="text-xs text-[#854E25] font-medium mt-0.5">
                            {selectedListing.tamilName}
                          </p>
                        )}
                      </div>

                      {selectedListing.giRegistrationTag && (
                        <p className="text-xs font-semibold text-[#1F5E3B]">
                          {selectedListing.giRegistrationTag}
                        </p>
                      )}

                      <p className="text-xs text-[#6B4E3D] leading-relaxed line-clamp-3">
                        {selectedListing.description}
                      </p>

                      <div className="pt-2 border-t border-[#E8DAC8] text-[11px] text-[#7A5E4B] space-y-1 font-mono tabular-nums">
                        <p>
                          Coords: {selectedListing.coordinates.lat.toFixed(4)}°N,{' '}
                          {selectedListing.coordinates.lng.toFixed(4)}°E
                          {typeof selectedListing.distanceKm === 'number'
                            ? ` · ${selectedListing.distanceKm} km from hub`
                            : ''}
                        </p>
                        <p className="font-sans">
                          Source: {selectedListing.sourceName}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 pt-0 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setProfileModalListing(selectedListing)}
                      className="flex-1 min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] rounded-xl hover:bg-[#462A1D] transition-colors cursor-pointer"
                    >
                      {strings.viewProfileBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSave(selectedListing)}
                      className="min-h-[44px] px-3.5 py-2 text-xs font-semibold bg-[#FAF4EB] border border-[#DFCEB8] hover:bg-[#EFE4D4] text-[#2A1810] rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {savedIdSet.has(selectedListing.id) ? (
                        <>
                          <BookmarkCheck className="w-4 h-4 text-[#1F5E3B]" />
                          <span>{strings.savedOfflineBtn}</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-4 h-4" />
                          <span>{strings.saveOfflineBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="p-6 text-sm text-[#6B4E3D]">
                  Select a 3D marker on the map or choose a listing below to inspect its verified profile.
                </div>
              )}
            </div>
          </div>

          {/* Search, Category & Verification Filters */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-[#8E6F5B] absolute start-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={strings.searchPlaceholder}
                  className="w-full min-h-[44px] ps-10 pe-4 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-xs text-[#2A1810] focus:outline-none focus:border-[#A46434]"
                />
              </div>

              <div className="md:col-span-4">
                <select
                  aria-label="Filter by craft or business specialty"
                  value={subCategoryFilter}
                  onChange={(e) =>
                    setSubCategoryFilter(e.target.value as 'all' | MarketplaceCategory)
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-xs text-[#2A1810] font-medium focus:outline-none focus:border-[#A46434] cursor-pointer"
                >
                  {SUB_CATEGORY_LABELS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  aria-label="Filter by Tamil Nadu destination hub"
                  value={hubDestId}
                  onChange={(e) => setHubDestId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-xs text-[#2A1810] font-medium focus:outline-none focus:border-[#A46434] cursor-pointer"
                >
                  <option value="all">All 28 Tamil Nadu Regions</option>
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name.split(' (')[0]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Group Buttons & Verified vs Unverified Switch */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8DAC8]">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: strings.filterAll },
                    { id: 'artisan', label: strings.filterArtisan },
                    { id: 'gi_tagged', label: strings.filterGiTagged },
                    { id: 'food', label: strings.filterFood },
                    { id: 'homestay', label: strings.filterHomestay },
                    { id: 'experience', label: strings.filterExperience },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setGroupFilter(cat.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      groupFilter === cat.id
                        ? 'bg-[#2A1810] text-[#FFFDF8]'
                        : 'bg-[#FAF4EB] text-[#462A1D] border border-[#DFCEB8] hover:bg-[#EFE4D4]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setIncludeUnverified((prev) => !prev)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                  includeUnverified
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-emerald-50 border-emerald-200 text-[#1F5E3B]'
                }`}
              >
                {includeUnverified ? (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
                    <span>{strings.includeUnverifiedToggle} ({communityTips.length})</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1F5E3B]" />
                    <span>{strings.verifiedOnlyToggle}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Animated Directory Card Grid */}
          <AnimatePresence mode="popLayout">
            {filteredListings.length === 0 ? (
              <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-8 text-center text-sm text-[#6B4E3D]">
                No verified listings matched your current search or filters. Clear filters or click &ldquo;{strings.fetchLiveOsmBtn}&rdquo; to query nearby OpenStreetMap amenities.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredListings.map((item) => {
                  const isSaved = savedIdSet.has(item.id);
                  const isSelected = selectedListing?.id === item.id;
                  const isUnverified = item.verificationStatus === 'unverified_community';

                  return (
                    <motion.article
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className={`bg-[#FFFDF8] border rounded-2xl overflow-hidden flex flex-col justify-between transition-transform hover:-translate-y-0.5 ${
                        isSelected
                          ? 'border-[#A46434] ring-1 ring-[#A46434]'
                          : 'border-[#DFCEB8]'
                      }`}
                    >
                      <div>
                        <div className="relative h-44 bg-[#1E120C]">
                          <ResilientImage
                            src={item.imageUrl}
                            alt={item.imageAlt}
                            fallbackLabel={item.name}
                            attribution={item.photoAttribution}
                            showAttributionBadge={false}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />
                          <p className="absolute bottom-2.5 start-3.5 end-3.5 text-[11px] font-medium text-amber-200">
                            {item.district} · {item.group.toUpperCase()}
                          </p>
                        </div>

                        <div className="p-5 space-y-2.5">
                          <div className="flex items-center gap-2 text-[11px] font-medium">
                            <span
                              className={
                                isUnverified
                                  ? 'text-amber-800'
                                  : item.verificationStatus === 'verified_official_registry'
                                    ? 'text-[#1F5E3B]'
                                    : 'text-[#854E25]'
                              }
                            >
                              {getVerificationBadgeText(item.verificationStatus)}
                            </span>
                            {item.giRegistrationTag && (
                              <>
                                <span className="text-[#DFCEB8]" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-[#854E25] font-semibold truncate">
                                  {item.giRegistrationTag}
                                </span>
                              </>
                            )}
                          </div>

                          <h3 className="font-display text-base font-bold text-[#2A1810] leading-snug">
                            {item.name}
                          </h3>

                          <p className="text-xs text-[#6B4E3D] leading-relaxed line-clamp-2">
                            {item.description}
                          </p>

                          <p className="text-[11px] text-[#7A5E4B]">
                            {item.specialties.slice(0, 3).join(' · ')}
                          </p>
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-3 border-t border-[#E8DAC8] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedListingId(item.id);
                            setProfileModalListing(item);
                          }}
                          className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] rounded-lg hover:bg-[#462A1D] transition-colors cursor-pointer"
                        >
                          {strings.viewProfileBtn}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedListingId(item.id)}
                            title="Focus 3D Map Marker"
                            className="min-h-[40px] px-2.5 py-1.5 text-xs font-medium bg-[#FAF4EB] border border-[#DFCEB8] hover:bg-[#EFE4D4] text-[#462A1D] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#A46434]" />
                            <span>3D Pin</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleSave(item)}
                            title={isSaved ? strings.savedOfflineBtn : strings.saveOfflineBtn}
                            className={`min-h-[40px] px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer inline-flex items-center gap-1 ${
                              isSaved
                                ? 'bg-emerald-50 border-emerald-200 text-[#1F5E3B]'
                                : 'bg-[#FFFDF8] border-[#DFCEB8] text-[#462A1D] hover:bg-[#FAF4EB]'
                            }`}
                          >
                            {isSaved ? (
                              <BookmarkCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Bookmark className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ====================================================================
          TAB 2: REGIONAL FOOD, HOMESTAYS & VILLAGE EXPERIENCES
      ==================================================================== */}
      {activeTab === 'food_homestays' && (
        <div className="space-y-6">
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#2A1810]">
                Regional Food Intelligence, Verified Homestays & Village Trails
              </h2>
              <p className="text-xs text-[#6B4E3D] mt-1">
                Combines audited Tamil Nadu culinary precincts, heritage homestay circuits, and live OpenStreetMap listings when fetched. Unverified tips remain separated unless enabled.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIncludeUnverified((prev) => !prev)}
              className="min-h-[40px] px-3.5 py-2 text-xs font-medium border border-[#DFCEB8] rounded-xl bg-[#FAF4EB] text-[#462A1D] hover:bg-[#EFE4D4] cursor-pointer shrink-0"
            >
              {includeUnverified ? 'Hide Unverified Tips' : 'Show Unverified Tips Too'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {foodHomestayListings.map((item) => (
              <div
                key={item.id}
                className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="h-44 relative bg-[#1E120C]">
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      fallbackLabel={item.name}
                      attribution={item.photoAttribution}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
                    <span className="absolute bottom-2.5 start-3.5 text-xs text-amber-200 font-medium inline-flex items-center gap-1.5">
                      {item.group === 'food' && <Utensils className="w-3.5 h-3.5" />}
                      {item.group === 'homestay' && <Home className="w-3.5 h-3.5" />}
                      {item.group === 'experience' && <Compass className="w-3.5 h-3.5" />}
                      <span>
                        {item.district} · {item.group}
                      </span>
                    </span>
                  </div>

                  <div className="p-5 space-y-2">
                    <p
                      className={`text-[11px] font-semibold ${
                        item.verificationStatus === 'unverified_community'
                          ? 'text-amber-800'
                          : 'text-[#1F5E3B]'
                      }`}
                    >
                      {getVerificationBadgeText(item.verificationStatus)}
                    </p>
                    <h3 className="font-display text-base font-bold text-[#2A1810]">
                      {item.name}
                    </h3>
                    <p className="text-xs text-[#6B4E3D] leading-relaxed">
                      {item.description}
                    </p>
                    {item.openingHours && (
                      <p className="text-[11px] text-[#462A1D] flex items-center gap-1.5 pt-1">
                        <Clock className="w-3.5 h-3.5 text-[#A46434] shrink-0" />
                        <span>{item.openingHours}</span>
                      </p>
                    )}
                    {item.contactPhone && (
                      <p className="text-[11px] text-[#854E25] font-mono tabular-nums flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>{item.contactPhone}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-[#E8DAC8] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setProfileModalListing(item)}
                    className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] rounded-lg hover:bg-[#462A1D] cursor-pointer"
                  >
                    {strings.viewProfileBtn}
                  </button>
                  <a
                    href={buildNavigationUrl(item.coordinates.lat, item.coordinates.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3 py-1.5 text-xs font-medium border border-[#DFCEB8] rounded-lg text-[#462A1D] hover:bg-[#FAF4EB] inline-flex items-center gap-1.5"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#A46434]" />
                    <span>{strings.navigateBtn}</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 3: TRANSPARENT LOCAL ECONOMY INTELLIGENCE
      ==================================================================== */}
      {activeTab === 'local_economy' && (
        <div className="space-y-6">
          {/* Verified Discovery Counts */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5">
              <p className="text-xs text-[#7A5E4B]">Verified Official Registry</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#2A1810] mt-1">
                {economyReport.verifiedOfficialCount}
              </p>
              <p className="text-[11px] text-[#7A5E4B] mt-1">
                Audited GI clusters, crafts, food & circuits
              </p>
            </div>
            <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5">
              <p className="text-xs text-[#7A5E4B]">Live OpenStreetMap Loaded</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#1F5E3B] mt-1">
                {economyReport.verifiedOsmLiveCount}
              </p>
              <p className="text-[11px] text-[#7A5E4B] mt-1">
                From active Overpass discovery hub query
              </p>
            </div>
            <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5">
              <p className="text-xs text-[#7A5E4B]">GI-Tagged Traditions</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#854E25] mt-1">
                {economyReport.giTaggedCount}
              </p>
              <p className="text-[11px] text-[#7A5E4B] mt-1">
                Documented Geographical Indications
              </p>
            </div>
            <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5">
              <p className="text-xs text-[#7A5E4B]">Unverified Community Tips</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#462A1D] mt-1">
                {economyReport.unverifiedCount}
              </p>
              <p className="text-[11px] text-[#7A5E4B] mt-1">
                Kept strictly separate from verified total
              </p>
            </div>
          </div>

          {/* Category Breakdown Table */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#2A1810]">
              Verified Ecosystem Breakdown (Zero Synthetic Revenue Telemetry)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-[#E8DAC8] text-xs">
              <div>
                <p className="text-[#7A5E4B] flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#A46434]" />
                  <span>Artisans & Craft Guilds</span>
                </p>
                <p className="font-mono tabular-nums text-lg font-bold text-[#2A1810] mt-1">
                  {economyReport.artisanCount}
                </p>
              </div>
              <div>
                <p className="text-[#7A5E4B] flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5 text-[#A46434]" />
                  <span>Food & Culinary Heritage</span>
                </p>
                <p className="font-mono tabular-nums text-lg font-bold text-[#2A1810] mt-1">
                  {economyReport.foodCount}
                </p>
              </div>
              <div>
                <p className="text-[#7A5E4B] flex items-center gap-1.5">
                  <Home className="w-3.5 h-3.5 text-[#854E25]" />
                  <span>Homestays & Eco-Lodges</span>
                </p>
                <p className="font-mono tabular-nums text-lg font-bold text-[#2A1810] mt-1">
                  {economyReport.homestayCount}
                </p>
              </div>
              <div>
                <p className="text-[#7A5E4B] flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-[#1F5E3B]" />
                  <span>Village & Heritage Trails</span>
                </p>
                <p className="font-mono tabular-nums text-lg font-bold text-[#2A1810] mt-1">
                  {economyReport.experienceCount}
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Formula-Based Local Spending Contribution Estimator */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[#2A1810]">
                Transparent Local Spending Contribution Calculator
              </h3>
              <p className="text-xs text-[#6B4E3D] mt-1">
                Estimates direct community spending strictly from your active trip parameters and TourX AI&apos;s documented Stay Tier local retention coefficients. No private merchant sales telemetry is fabricated.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
              <label className="space-y-1">
                <span className="text-[#462A1D] font-medium">Travelers</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={econTravelers}
                  onChange={(e) =>
                    setEconTravelers(Math.min(20, Math.max(1, Math.round(Number(e.target.value) || 1))))
                  }
                  className="w-full min-h-[42px] px-3 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl font-mono tabular-nums text-[#2A1810]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#462A1D] font-medium">Duration (Days)</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={econDays}
                  onChange={(e) =>
                    setEconDays(Math.min(30, Math.max(1, Math.round(Number(e.target.value) || 1))))
                  }
                  className="w-full min-h-[42px] px-3 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl font-mono tabular-nums text-[#2A1810]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#462A1D] font-medium">Daily Spend / Person (₹)</span>
                <input
                  type="number"
                  min={500}
                  max={250000}
                  step={250}
                  value={econDailyBudget}
                  onChange={(e) =>
                    setEconDailyBudget(
                      Math.min(250000, Math.max(500, Math.round(Number(e.target.value) || 1000)))
                    )
                  }
                  className="w-full min-h-[42px] px-3 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl font-mono tabular-nums text-[#2A1810]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#462A1D] font-medium">Accommodation Tier</span>
                <select
                  value={econStayTier}
                  onChange={(e) => setEconStayTier(e.target.value as StayTier)}
                  className="w-full min-h-[42px] px-3 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-[#2A1810] cursor-pointer"
                >
                  {(Object.keys(STAY_TIER_METADATA) as StayTier[]).map((tier) => (
                    <option key={tier} value={tier}>
                      {STAY_TIER_METADATA[tier].shortLabel} (×
                      {STAY_TIER_METADATA[tier].localRetentionMultiplier})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#462A1D] font-medium">
                  Craft &amp; Food Share ({econArtisanSharePct}%)
                </span>
                <input
                  type="range"
                  min={5}
                  max={70}
                  step={5}
                  value={econArtisanSharePct}
                  onChange={(e) => setEconArtisanSharePct(Number(e.target.value))}
                  className="w-full mt-3 accent-[#A46434] cursor-pointer"
                />
              </label>
            </div>

            {economyReport.estimatedContribution && (
              <div className="bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-[11px] text-[#7A5E4B]">Total Planned Trip Spend</p>
                    <p className="font-mono tabular-nums text-xl font-bold text-[#2A1810]">
                      ₹
                      {economyReport.estimatedContribution.grossTripSpendINR.toLocaleString(
                        'en-IN'
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#7A5E4B]">
                      Estimated District-Retained Spend (×
                      {economyReport.estimatedContribution.stayRetentionMultiplier})
                    </p>
                    <p className="font-mono tabular-nums text-xl font-bold text-[#1F5E3B]">
                      ₹
                      {economyReport.estimatedContribution.retainedLocalEconomyINR.toLocaleString(
                        'en-IN'
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#7A5E4B]">
                      Estimated Artisan &amp; Culinary Allocation ({econArtisanSharePct}%)
                    </p>
                    <p className="font-mono tabular-nums text-xl font-bold text-[#854E25]">
                      ₹
                      {economyReport.estimatedContribution.estimatedArtisanAndFoodINR.toLocaleString(
                        'en-IN'
                      )}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[#6B4E3D] leading-relaxed pt-2 border-t border-[#E8DAC8]">
                  {economyReport.estimatedContribution.methodologyNote}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 4: SAVED OFFLINE & COMMUNITY TIP SUBMISSION
      ==================================================================== */}
      {activeTab === 'saved_submit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Offline Bookmarked Businesses */}
          <div className="lg:col-span-7 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#2A1810] flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#A46434]" />
                <span>Saved for Offline Access ({savedListings.length})</span>
              </h2>
              <span className="text-xs text-[#7A5E4B]">Device-local Indexed/Storage</span>
            </div>

            {savedListings.length === 0 ? (
              <p className="text-sm text-[#6B4E3D] py-6">
                No listings saved offline yet. Click &ldquo;{strings.saveOfflineBtn}&rdquo; on any artisan cluster, homestay, or OSM business card to keep its coordinates and verification details offline.
              </p>
            ) : (
              <div className="space-y-3">
                {savedListings.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-[#DFCEB8] bg-[#FAF4EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-[11px] font-medium text-[#1F5E3B]">
                        {item.district} · {getVerificationBadgeText(item.verificationStatus)}
                      </p>
                      <p className="font-display text-sm font-bold text-[#2A1810]">
                        {item.name}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#7A5E4B]">
                        {item.coordinates.lat.toFixed(4)}°N, {item.coordinates.lng.toFixed(4)}°E
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setProfileModalListing(item)}
                        className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#2A1810] hover:bg-[#462A1D] text-[#FFFDF8] rounded-lg cursor-pointer"
                      >
                        {strings.viewProfileBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSave(item)}
                        className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium border border-[#DFCEB8] bg-[#FFFDF8] text-[#462A1D] rounded-lg hover:bg-[#EFE4D4] cursor-pointer"
                        title="Remove from offline bookmarks"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Device-Local Unverified Community Tip Submission */}
          <div className="lg:col-span-5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#2A1810]">
                {strings.submitTipHeading}
              </h2>
              <p className="text-xs text-[#6B4E3D] mt-1">
                Submissions are stored privately on your device and permanently labeled{' '}
                <strong>Unverified Community Tip</strong> so travelers never mistake them for official GI or OpenStreetMap records.
              </p>
            </div>

            <form onSubmit={handleSubmitTip} className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-[#462A1D]">Shop / Artisan / Homestay Name</span>
                <input
                  type="text"
                  required
                  value={tipName}
                  onChange={(e) => setTipName(e.target.value)}
                  placeholder="e.g., Family Bamboo Basket Loom near Kumbakonam"
                  className="w-full min-h-[42px] px-3 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-[#2A1810]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-[#462A1D]">Group</span>
                  <select
                    value={tipGroup}
                    onChange={(e) => {
                      const nextGroup = e.target.value as MarketplaceGroup;
                      setTipGroup(nextGroup);
                      setTipCategory(
                        nextGroup === 'food'
                          ? 'regional_food'
                          : nextGroup === 'homestay'
                            ? 'homestay'
                            : nextGroup === 'experience'
                              ? 'cultural_experience'
                              : 'pottery_crafts'
                      );
                    }}
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-[#2A1810]"
                  >
                    <option value="artisan">Artisan / Craft</option>
                    <option value="food">Regional Food</option>
                    <option value="homestay">Homestay</option>
                    <option value="experience">Village Experience</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-[#462A1D]">Nearest Hub</span>
                  <select
                    value={tipDestId}
                    onChange={(e) => setTipDestId(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-[#2A1810]"
                  >
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name.split(' (')[0]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-[#462A1D]">Specialty</span>
                  <input
                    type="text"
                    value={tipSpecialty}
                    onChange={(e) => setTipSpecialty(e.target.value)}
                    placeholder="e.g., Wood-pressed gingelly oil"
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-[#2A1810]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-[#462A1D]">Observed Hours (Optional)</span>
                  <input
                    type="text"
                    value={tipHours}
                    onChange={(e) => setTipHours(e.target.value)}
                    placeholder="e.g., 09:00–18:00"
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-[#2A1810]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-[#462A1D]">Context / Craft Notes</span>
                <textarea
                  rows={3}
                  required
                  value={tipDesc}
                  onChange={(e) => setTipDesc(e.target.value)}
                  placeholder="Describe what you observed and why travelers should visit respectfully..."
                  className="w-full p-3 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-[#2A1810]"
                />
              </label>

              <button
                type="submit"
                className="w-full min-h-[44px] px-4 py-2.5 bg-[#2A1810] text-[#FFFDF8] font-semibold rounded-xl hover:bg-[#462A1D] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Save Unverified Local Tip</span>
              </button>

              {tipSuccessMsg && (
                <p className="text-xs text-[#1F5E3B] flex items-center gap-1.5 pt-1">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{tipSuccessMsg}</span>
                </p>
              )}
            </form>

            {communityTips.length > 0 && (
              <div className="pt-4 border-t border-[#DFCEB8] space-y-2">
                <p className="text-xs font-semibold text-[#462A1D]">
                  Your Local Unverified Tips ({communityTips.length})
                </p>
                {communityTips.map((tip) => (
                  <div
                    key={tip.id}
                    className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#2A1810]">{tip.name}</p>
                      <p className="text-[11px] text-amber-900">{tip.verificationLabel}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCommunityTips(marketplaceRepository.deleteCommunitySubmission(tip.id))
                      }
                      className="p-2 text-[#6B4E3D] hover:text-red-700 cursor-pointer"
                      aria-label={`Delete ${tip.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          VERIFIED BUSINESS / ARTISAN PROFILE MODAL
      ==================================================================== */}
      {profileModalListing && (
        <ModalShell
          onClose={() => setProfileModalListing(null)}
          labelledBy="business-profile-title"
          backdropClassName="bg-[#1E120C]/75"
        >
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            <div className="relative h-56 sm:h-64 bg-[#1E120C]">
              <ResilientImage
                src={profileModalListing.imageUrl}
                alt={profileModalListing.imageAlt}
                fallbackLabel={profileModalListing.name}
                attribution={profileModalListing.photoAttribution}
                showAttributionBadge={true}
                badgePosition="top-right"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setProfileModalListing(null)}
                aria-label="Close business profile"
                className="absolute top-3 start-3 w-10 h-10 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 start-5 end-5 text-white">
                <p className="text-xs text-amber-300 font-medium">
                  {profileModalListing.district} ·{' '}
                  {getVerificationBadgeText(profileModalListing.verificationStatus)}
                </p>
                <h2
                  id="business-profile-title"
                  className="font-display text-xl sm:text-2xl font-bold mt-0.5"
                >
                  {profileModalListing.name}
                </h2>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {profileModalListing.giRegistrationTag && (
                <p className="text-xs font-semibold text-[#1F5E3B]">
                  {profileModalListing.giRegistrationTag}
                </p>
              )}

              <p className="text-sm text-[#462A1D] leading-relaxed">
                {profileModalListing.description}
              </p>

              <div>
                <p className="text-xs font-semibold text-[#2A1810] mb-1">
                  Regional Specialties &amp; Crafts
                </p>
                <p className="text-xs text-[#6B4E3D]">
                  {profileModalListing.specialties.join(' · ')}
                </p>
              </div>

              <div className="bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl p-4 space-y-2 text-xs text-[#462A1D]">
                <p className="font-mono tabular-nums">
                  <strong>Coordinates:</strong>{' '}
                  {profileModalListing.coordinates.lat.toFixed(5)}°N,{' '}
                  {profileModalListing.coordinates.lng.toFixed(5)}°E
                  {typeof profileModalListing.distanceKm === 'number'
                    ? ` (${profileModalListing.distanceKm} km from hub)`
                    : ''}
                </p>
                {profileModalListing.address && (
                  <p>
                    <strong>Location:</strong> {profileModalListing.address}
                  </p>
                )}
                {profileModalListing.openingHours && (
                  <p>
                    <strong>Opening Hours:</strong> {profileModalListing.openingHours}
                  </p>
                )}
                {profileModalListing.contactPhone ? (
                  <p className="font-mono tabular-nums">
                    <strong>Verified Phone:</strong>{' '}
                    <a
                      href={`tel:${sanitizeDialNumber(profileModalListing.contactPhone)}`}
                      className="text-[#854E25] underline font-semibold"
                    >
                      {profileModalListing.contactPhone}
                    </a>
                  </p>
                ) : (
                  <p className="text-[#7A5E4B] italic">{strings.noContactNote}</p>
                )}
                <p>
                  <strong>Data Source:</strong> {profileModalListing.sourceName} ·{' '}
                  <strong>Last Updated:</strong>{' '}
                  <span className="font-mono tabular-nums">
                    {new Date(profileModalListing.lastUpdatedIso).toLocaleDateString('en-IN')}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={buildNavigationUrl(
                      profileModalListing.coordinates.lat,
                      profileModalListing.coordinates.lng
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 py-2 bg-[#2A1810] text-[#FFFDF8] text-xs font-semibold rounded-xl hover:bg-[#462A1D] inline-flex items-center gap-1.5"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>{strings.navigateBtn}</span>
                  </a>

                  {profileModalListing.websiteUrl && (
                    <a
                      href={profileModalListing.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-4 py-2 border border-[#DFCEB8] bg-[#FFFDF8] text-[#2A1810] text-xs font-semibold rounded-xl hover:bg-[#FAF4EB] inline-flex items-center gap-1.5"
                    >
                      <Globe className="w-4 h-4 text-[#A46434]" />
                      <span>Official Portal</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {profileModalListing.sourceUrl &&
                    profileModalListing.sourceUrl !== profileModalListing.websiteUrl && (
                      <a
                        href={profileModalListing.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-3.5 py-2 border border-[#DFCEB8] text-[#462A1D] text-xs font-medium rounded-xl hover:bg-[#FAF4EB] inline-flex items-center gap-1.5"
                      >
                        <Store className="w-3.5 h-3.5 text-[#A46434]" />
                        <span>Verify Source</span>
                      </a>
                    )}
                </div>

                <div className="flex items-center gap-2">
                  {profileModalListing.destinationId && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetDest = profileModalListing.destinationId!;
                        setProfileModalListing(null);
                        onOpenDestinationIn3DMap(targetDest);
                      }}
                      className="min-h-[44px] px-3.5 py-2 border border-[#DFCEB8] text-[#2A1810] text-xs font-medium rounded-xl hover:bg-[#FAF4EB] cursor-pointer"
                    >
                      Open in Atlas 3D
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleSave(profileModalListing)}
                    className="min-h-[44px] px-4 py-2 bg-[#FAF4EB] border border-[#DFCEB8] hover:bg-[#EFE4D4] text-[#2A1810] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {savedIdSet.has(profileModalListing.id) ? (
                      <>
                        <BookmarkCheck className="w-4 h-4 text-[#1F5E3B]" />
                        <span>{strings.savedOfflineBtn}</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-4 h-4" />
                        <span>{strings.saveOfflineBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
};
