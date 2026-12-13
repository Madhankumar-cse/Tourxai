import React, {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  CloudRain,
  Compass,
  Globe,
  HardDriveDownload,
  Info,
  Leaf,
  MapPin,
  Menu,
  MessageSquare,
  Mic,
  Pause,
  Play,
  Shield,
  Store,
  X,
} from 'lucide-react';
import {
  Button,
  FeedbackBanner,
  ModalShell,
  SkeletonBlock,
  SurfaceCard,
} from './components/ui/DesignSystem';
import { TAMIL_NADU_DESTINATIONS } from './data/destinations';
import {
  Destination,
  DestinationCategory,
  GeneratedItinerary,
  OfflineItineraryRecord,
  StayTier,
  TransportMode,
  TripPreferences,
  VoiceProposedItineraryMutation,
  WeatherBatchResponse,
} from './types/tourism';
import {
  getTranslation,
  LANGUAGE_META_MAP,
  localizeDemandLevel,
  SUPPORTED_LANGUAGES,
  SupportedLanguageCode,
} from './i18n/translations';
import { getMapStrings } from './i18n/mapTranslations';
import { getWeatherStrings } from './i18n/weatherTranslations';
import { getVoiceStrings } from './i18n/voiceTranslations';
import { getOfflineStrings } from './i18n/offlineTranslations';
import { getSafetyStrings } from './i18n/safetyTranslations';
import { getMarketplaceStrings } from './i18n/marketplaceTranslations';
import {
  applyBalancingSwapToPreferences,
  buildDeterministicItinerary,
  getDynamicBalancingRecommendations,
} from './utils/calculations';
import { applyVoiceMutationToPreferences } from './domain/voice-intelligence';
import { fetchLiveWeatherOverview } from './utils/weatherClient';
import { ResilientImage } from './components/ResilientImage';
import { OfflineStatusBanner } from './components/PWAInstallButton';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { itineraryRepository } from './data/itineraryRepository';

const LazyDestinationExplorer = lazy(() =>
  import('./components/DestinationExplorer').then((m) => ({
    default: m.DestinationExplorer,
  }))
);
const LazyTripPlannerAndResults = lazy(() =>
  import('./components/TripPlannerAndResults').then((m) => ({
    default: m.TripPlannerAndResults,
  }))
);
const LazySustainabilityDashboard = lazy(() =>
  import('./components/SustainabilityDashboard').then((m) => ({
    default: m.SustainabilityDashboard,
  }))
);
const LazyCopilotDrawer = lazy(() =>
  import('./components/CopilotDrawer').then((m) => ({
    default: m.CopilotDrawer,
  }))
);
const LazyAboutMethodology = lazy(() =>
  import('./components/AboutMethodology').then((m) => ({
    default: m.AboutMethodology,
  }))
);
const LazyHeritageStoryExperience = lazy(() =>
  import('./components/HeritageStoryExperience').then((m) => ({
    default: m.HeritageStoryExperience,
  }))
);
const LazySmartTourismMap = lazy(() =>
  import('./components/SmartTourismMap').then((m) => ({
    default: m.SmartTourismMap,
  }))
);
const LazyWeatherIntelligenceHub = lazy(() =>
  import('./components/WeatherIntelligenceHub').then((m) => ({
    default: m.WeatherIntelligenceHub,
  }))
);
const LazyVoiceAssistantHub = lazy(() =>
  import('./components/VoiceAssistantHub').then((m) => ({
    default: m.VoiceAssistantHub,
  }))
);
const LazyOfflineTravelHub = lazy(() =>
  import('./components/OfflineTravelHub').then((m) => ({
    default: m.OfflineTravelHub,
  }))
);
const LazySafetyIntelligenceHub = lazy(() =>
  import('./components/SafetyIntelligenceHub').then((m) => ({
    default: m.SafetyIntelligenceHub,
  }))
);
const LazyMarketplaceDiscoveryHub = lazy(() =>
  import('./components/MarketplaceDiscoveryHub').then((m) => ({
    default: m.MarketplaceDiscoveryHub,
  }))
);

const SectionSuspenseFallback: React.FC = () => (
  <div
    className="max-w-[1280px] mx-auto px-4 sm:px-8 py-12 space-y-8"
    role="status"
    aria-live="polite"
    aria-label="Loading experience module"
  >
    <div className="space-y-3 pb-6 border-b border-[#DFCEB8]">
      <SkeletonBlock className="h-3.5 w-36 rounded" />
      <SkeletonBlock className="h-9 w-72 max-w-full rounded-lg" />
      <SkeletonBlock className="h-4 w-96 max-w-full rounded" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-5 space-y-4"
        >
          <SkeletonBlock className="h-36 w-full rounded-lg" />
          <SkeletonBlock className="h-5 w-3/4 rounded" />
          <SkeletonBlock className="h-3.5 w-full rounded" />
          <SkeletonBlock className="h-3.5 w-2/3 rounded" />
        </div>
      ))}
    </div>
  </div>
);

type NavPage =
  | 'home'
  | 'destinations'
  | 'map'
  | 'marketplace'
  | 'weather'
  | 'voice'
  | 'offline'
  | 'safety'
  | 'heritage'
  | 'planner'
  | 'sustainability'
  | 'about';

const HERO_SLIDE_CONFIG = [
  {
    id: 'mamallapuram',
    fallbackImage: '/assets/destinations/mamallapuram.jpg',
    caption: 'Shore Temple at Mamallapuram · 8th-Century Pallava Coastal Sanctuary (UNESCO Ref. 249)',
    region: 'Northern Coromandel Coast',
  },
  {
    id: 'kotagiri-catherine-falls',
    fallbackImage: '/assets/destinations/kotagiri-catherine-falls.jpg',
    caption: 'Kotagiri & Nilgiri Biosphere · Montane Shola Forests & High-Elevation Tea Trails',
    region: 'Kongu & Nilgiri Biosphere',
  },
  {
    id: 'chettinad-karaikudi',
    fallbackImage: '/assets/destinations/chettinad-karaikudi.jpg',
    caption: 'Karaikudi & Kanadukathan · Nagarathar Courtyard Mansions & GI Athangudi Tiles',
    region: 'Pandya Heartland & Chettinad',
  },
  {
    id: 'pichavaram-mangroves',
    fallbackImage: '/assets/destinations/pichavaram-mangroves.jpg',
    caption: 'Pichavaram Mangrove Estuary · Ramsar Wetland Canals (Site No. 2482)',
    region: 'Cauvery Delta & Chola Heartland',
  },
  {
    id: 'kanchipuram',
    fallbackImage: '/assets/destinations/kanchipuram.jpg',
    caption: 'Kailasanathar Sanctuary & Living Silk Looms · 8th-Century Pallava Architecture',
    region: 'Northern Coromandel & Craft Heartland',
  },
];

const HERO_SLIDES = HERO_SLIDE_CONFIG.map((slide) => {
  const dest = TAMIL_NADU_DESTINATIONS.find((d) => d.id === slide.id);
  return {
    id: slide.id,
    image: dest?.imageUrl || slide.fallbackImage,
    alt: dest?.imageAlt || slide.caption,
    caption: slide.caption,
    region: slide.region,
    attribution: dest?.photoAttribution,
    credit: dest?.photoAttribution
      ? `Photo: ${dest.photoAttribution.author} (${dest.photoAttribution.license})`
      : 'Verified Wikimedia Commons Photograph',
  };
});

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('home');
  const [explorerSubTab, setExplorerSubTab] = useState<
    'all' | 'hidden-gems' | 'balancing-engine'
  >('all');
  const [selectedStoryDestId, setSelectedStoryDestId] =
    useState<string>('thanjavur');
  const [mapFocusDestId, setMapFocusDestId] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [destinations] = useState<Destination[]>(TAMIL_NADU_DESTINATIONS);
  const isBrowserOnline = useOnlineStatus();
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [hubsMenuOpen, setHubsMenuOpen] = useState(false);
  const [actionToast, setActionToast] = useState<{
    tone: 'success' | 'info' | 'warning';
    message: string;
  } | null>(null);
  const hubsMenuRef = useRef<HTMLDivElement>(null);

  const showToast = (
    message: string,
    tone: 'success' | 'info' | 'warning' = 'success'
  ) => {
    setActionToast({ message, tone });
  };

  useEffect(() => {
    if (!actionToast) return;
    const timer = window.setTimeout(() => setActionToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [actionToast]);

  useEffect(() => {
    if (!hubsMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        hubsMenuRef.current &&
        !hubsMenuRef.current.contains(e.target as Node)
      ) {
        setHubsMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHubsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [hubsMenuOpen]);

  const navigateTo = (
    page: NavPage,
    options?: { explorerTab?: 'all' | 'hidden-gems' | 'balancing-engine' }
  ) => {
    if (options?.explorerTab) {
      setExplorerSubTab(options.explorerTab);
    }
    setActivePage(page);
    setHubsMenuOpen(false);
    setMobileNavOpen(false);
  };

  // Live Weather Intelligence State (Open-Meteo + NDMA SACHET/IMD CAP)
  const [weatherData, setWeatherData] = useState<WeatherBatchResponse | null>(
    null
  );
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const loadWeather = (forceRefresh = false) => {
    setWeatherLoading(true);
    setWeatherError(null);
    fetchLiveWeatherOverview(forceRefresh)
      .then((batch) => {
        setWeatherData(batch);
      })
      .catch((err) => {
        setWeatherError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch live weather telemetry.'
        );
      })
      .finally(() => {
        setWeatherLoading(false);
      });
  };

  useEffect(() => {
    loadWeather(false);
  }, []);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  // 10-Indian-Language + English Localization State (persisted in localStorage; Tamil default)
  const [selectedLanguage, setSelectedLanguage] =
    useState<SupportedLanguageCode>(() => {
      try {
        const saved = localStorage.getItem('tourx_lang');
        if (saved && saved in LANGUAGE_META_MAP) {
          return saved as SupportedLanguageCode;
        }
      } catch {
        // ignore storage error
      }
      return 'ta';
    });

  const handleLanguageChange = (code: SupportedLanguageCode) => {
    setSelectedLanguage(code);
    try {
      localStorage.setItem('tourx_lang', code);
    } catch {
      // ignore storage error
    }
  };

  const currentLangMeta = LANGUAGE_META_MAP[selectedLanguage] || LANGUAGE_META_MAP.en;
  const t = getTranslation(selectedLanguage);
  const mapStrings = getMapStrings(selectedLanguage);
  const weatherStrings = getWeatherStrings(selectedLanguage);
  const voiceStrings = getVoiceStrings(selectedLanguage);
  const offlineStrings = getOfflineStrings(selectedLanguage);
  const safetyStrings = getSafetyStrings(selectedLanguage);
  const marketplaceStrings = getMarketplaceStrings(selectedLanguage);

  // Animated Hero Crossfade Carousel State
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);

  useEffect(() => {
    if (isHeroPaused || activePage !== 'home') return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setHeroSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [isHeroPaused, activePage]);

  const [preferences, setPreferences] = useState<TripPreferences>({
    startingCity: 'Chennai',
    durationDays: 4,
    travelersCount: 2,
    totalBudgetINR: 32000,
    transportMode: 'ev_train_hybrid',
    stayTier: 'homestay_eco',
    selectedCategories: [
      DestinationCategory.HERITAGE,
      DestinationCategory.RURAL_CRAFT,
      DestinationCategory.COASTAL_BACKWATER,
    ],
    prioritizeHiddenGems: true,
    enableDynamicBalancing: true,
    pacePreference: 'balanced',
    selectedDestinationIds: [
      'kanchipuram',
      'pichavaram-mangroves',
      'gangaikonda-cholapuram',
      'darasuram-kumbakonam',
    ],
    customNotes: '',
  });

  const [aiEnrichedItinerary, setAiEnrichedItinerary] =
    useState<GeneratedItinerary | null>(null);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [savedItineraries, setSavedItineraries] = useState<OfflineItineraryRecord[]>(
    []
  );

  // Copilot Drawer State
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [copilotInitialPrompt, setCopilotInitialPrompt] = useState<
    string | null
  >(null);

  // Live deterministic calculation whenever preferences change
  const liveDeterministicItinerary = useMemo(
    () => buildDeterministicItinerary(preferences, destinations),
    [preferences, destinations]
  );

  const currentItinerary = aiEnrichedItinerary || liveDeterministicItinerary;

  // Fetch saved itineraries via offline-first repository on mount
  useEffect(() => {
    itineraryRepository
      .getAll({ simulateOffline: simulatedOffline })
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setSavedItineraries(list);
        }
      })
      .catch(() => {
        // Fallback silent
      });
  }, [simulatedOffline]);

  const handleUpdatePreferences = (next: TripPreferences) => {
    setPreferences(next);
    setAiEnrichedItinerary(null);
  };

  const handleToggleDestinationInTrip = (id: string) => {
    const currentIds = preferences.selectedDestinationIds || [];
    const exists = currentIds.includes(id);
    const nextIds = exists
      ? currentIds.filter((item) => item !== id)
      : [...currentIds, id];
    handleUpdatePreferences({
      ...preferences,
      selectedDestinationIds: nextIds,
    });
  };

  const handleReplaceDestinationInTrip = (oldId: string, newId: string) => {
    const nextPrefs = applyBalancingSwapToPreferences(
      preferences,
      currentItinerary,
      oldId,
      newId,
      destinations
    );
    handleUpdatePreferences(nextPrefs);
  };

  const handleOpenDestinationIn3DMap = (destId: string) => {
    setMapFocusDestId(destId);
    setActivePage('map');
  };

  const handleApplyRouteToTrip = (orderedIds: string[]) => {
    const validIds = orderedIds.filter((id) =>
      destinations.some((d) => d.id === id)
    );
    if (validIds.length === 0) return;
    handleUpdatePreferences({
      ...preferences,
      selectedDestinationIds: validIds,
      preserveManualStopOrder: true,
      durationDays: Math.max(
        preferences.durationDays,
        Math.min(10, validIds.length)
      ),
    });
    setActivePage('planner');
  };

  const handleSaveSyncedRouteItinerary = async (orderedIds: string[]) => {
    const validIds = orderedIds.filter((id) =>
      destinations.some((d) => d.id === id)
    );
    if (validIds.length === 0) return;
    const nextPrefs: TripPreferences = {
      ...preferences,
      selectedDestinationIds: validIds,
      preserveManualStopOrder: true,
      durationDays: Math.max(
        preferences.durationDays,
        Math.min(10, validIds.length)
      ),
    };
    handleUpdatePreferences(nextPrefs);
    const synced = buildDeterministicItinerary(nextPrefs, destinations);
    const updated = await itineraryRepository.save(synced, {
      simulateOffline: simulatedOffline,
    });
    setSavedItineraries(updated);
  };

  const handleGenerateAIItinerary = async (prefsToUse: TripPreferences) => {
    setIsGeneratingAI(true);
    setAiError(null);
    try {
      const response = await fetch('/api/ai/plan-trip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preferences: prefsToUse,
          languageCode: selectedLanguage,
          languageName: currentLangMeta.englishName,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate AI itinerary.');
      }
      if (data.itinerary) {
        setAiEnrichedItinerary(data.itinerary);
      }
      if (data.warning) {
        setAiError(data.warning);
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Using deterministic route and budget calculations.'
      );
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleSaveCurrentItinerary = async () => {
    const updated = await itineraryRepository.save(currentItinerary, {
      simulateOffline: simulatedOffline,
    });
    setSavedItineraries(updated);
    showToast(`${t.ctaSavedSuccess}: ${currentItinerary.title}`, 'success');
  };

  const handleDeleteSavedItinerary = async (id: string) => {
    const updated = await itineraryRepository.delete(id, {
      simulateOffline: simulatedOffline,
    });
    setSavedItineraries(updated);
    showToast('Saved itinerary removed from device library.', 'info');
  };

  const handleSelectSavedItinerary = (itinerary: GeneratedItinerary) => {
    setPreferences(itinerary.preferences);
    setAiEnrichedItinerary(itinerary);
    showToast(`Loaded itinerary: ${itinerary.title}`, 'info');
  };

  const handleApplyCopilotAction = (action: {
    swapDestinationId?: string;
    setTransportMode?: TransportMode;
    setStayTier?: StayTier;
  }) => {
    const nextPrefs = { ...preferences };
    if (action.setTransportMode) {
      nextPrefs.transportMode = action.setTransportMode;
    }
    if (action.setStayTier) {
      nextPrefs.stayTier = action.setStayTier;
    }
    if (action.swapDestinationId) {
      const existing = nextPrefs.selectedDestinationIds || [];
      if (!existing.includes(action.swapDestinationId)) {
        nextPrefs.selectedDestinationIds = [
          ...existing,
          action.swapDestinationId,
        ];
      }
    }
    handleUpdatePreferences(nextPrefs);
  };

  const handleConfirmVoiceMutation = (
    mutation: VoiceProposedItineraryMutation
  ) => {
    const nextPrefs = applyVoiceMutationToPreferences(
      preferences,
      mutation,
      destinations
    );
    handleUpdatePreferences(nextPrefs);
    if (mutation.targetPage === 'weather') {
      setActivePage('weather');
    } else if (mutation.targetPage === 'map') {
      setActivePage('map');
    } else if (mutation.targetPage === 'heritage') {
      setActivePage('heritage');
    }
  };

  const topBalancingPreviews = useMemo(
    () => getDynamicBalancingRecommendations(undefined, destinations).slice(0, 3),
    [destinations]
  );

  const activeSlide = HERO_SLIDES[heroSlideIndex] || HERO_SLIDES[0];

  return (
    <div
      dir={currentLangMeta.dir}
      lang={selectedLanguage}
      className="min-h-screen flex flex-col bg-[#FAF4EB] text-[#2A1810]"
    >
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* =====================================================================
          STRICT 3-ZONE TOP BAR CONTRACT
          Zone 1: Single text element wordmark
          Zone 2: Concise single-line primary links + accessible Hubs dropdown
          Zone 3: 1 primary CTA + mobile/tablet drawer trigger
      ===================================================================== */}
      <header className="sticky top-0 z-40 bg-[#FAF4EB]/95 backdrop-blur-xs border-b border-[#DFCEB8]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="font-display text-xl font-bold tracking-tight text-[#2A1810] whitespace-nowrap shrink-0 min-h-[40px] flex items-center"
          >
            TourX AI
          </a>

          {/* Zone 2: Concise single-line desktop navigation + Hubs menu */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-5 xl:gap-6 text-[13px] font-medium text-[#6B4E3D]"
          >
            {(
              [
                { id: 'home', href: '#overview', label: t.navOverview },
                {
                  id: 'destinations',
                  href: '#destinations',
                  label: t.navDestinations,
                  explorerTab: 'all' as const,
                },
                { id: 'map', href: '#map', label: mapStrings.navMap },
                {
                  id: 'planner',
                  href: '#trip-planner',
                  label: t.navPlanner,
                },
                {
                  id: 'heritage',
                  href: '#heritage',
                  label: t.navHeritage,
                },
                {
                  id: 'sustainability',
                  href: '#sustainability',
                  label: t.navSustainability,
                },
              ] as const
            ).map((item) => {
              const isActive = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo(
                      item.id,
                      'explorerTab' in item
                        ? { explorerTab: item.explorerTab }
                        : undefined
                    );
                  }}
                  className={`py-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#2A1810] font-semibold underline underline-offset-8 decoration-2 decoration-[#A46434]'
                      : 'hover:text-[#2A1810]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}

            {/* Hubs Dropdown for Field & AI Modules (prevents 11-link crowding) */}
            <div ref={hubsMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={hubsMenuOpen}
                onClick={() => setHubsMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  [
                    'marketplace',
                    'weather',
                    'voice',
                    'offline',
                    'safety',
                    'about',
                  ].includes(activePage)
                    ? 'text-[#2A1810] font-semibold underline underline-offset-8 decoration-2 decoration-[#A46434]'
                    : 'hover:text-[#2A1810]'
                }`}
              >
                <span>Hubs</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    hubsMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {hubsMenuOpen && (
                <div
                  role="menu"
                  aria-label="Intelligence and field hubs"
                  className="absolute end-0 mt-2 w-64 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl shadow-xl p-1.5 z-50"
                >
                  {(
                    [
                      {
                        id: 'marketplace' as NavPage,
                        label: marketplaceStrings.navMarketplace,
                        desc: 'Verified local crafts & GI products',
                        icon: Store,
                      },
                      {
                        id: 'weather' as NavPage,
                        label: weatherStrings.navWeather,
                        desc: 'Live Open-Meteo & NDMA alerts',
                        icon: CloudRain,
                      },
                      {
                        id: 'voice' as NavPage,
                        label: voiceStrings.navVoice,
                        desc: 'Multilingual hands-free assistant',
                        icon: Mic,
                      },
                      {
                        id: 'offline' as NavPage,
                        label: offlineStrings.navOffline,
                        desc: 'Cached destination packs & trips',
                        icon: HardDriveDownload,
                      },
                      {
                        id: 'safety' as NavPage,
                        label: safetyStrings.navSafety,
                        desc: 'Emergency help points & SOS guard',
                        icon: Shield,
                      },
                      {
                        id: 'about' as NavPage,
                        label: t.navAbout,
                        desc: 'Data sources, languages & AI model',
                        icon: Info,
                      },
                    ] as const
                  ).map((hub) => {
                    const Icon = hub.icon;
                    const isHubActive = activePage === hub.id;
                    return (
                      <button
                        key={hub.id}
                        type="button"
                        role="menuitem"
                        onClick={() => navigateTo(hub.id)}
                        className={`w-full text-start px-3 py-2.5 rounded-lg flex items-start gap-2.5 transition-colors cursor-pointer ${
                          isHubActive
                            ? 'bg-[#2A1810] text-white'
                            : 'text-[#2A1810] hover:bg-[#FAF4EB]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            isHubActive ? 'text-[#E5A93C]' : 'text-[#A46434]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold leading-tight">
                            {hub.label}
                          </div>
                          <div
                            className={`text-[11px] leading-snug mt-0.5 ${
                              isHubActive ? 'text-[#E8DAC8]' : 'text-[#7A5E4B]'
                            }`}
                          >
                            {hub.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Zone 3: 1 primary action + accessible mobile drawer toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              variant="primary"
              size="md"
              onClick={() => navigateTo('planner')}
              className="hidden sm:inline-flex"
            >
              {t.ctaPlanJourney}
            </Button>

            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DFCEB8] bg-[#FFFDF8] text-[#2A1810] text-xs font-semibold hover:bg-[#E8DAC8]/60 transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Accessible Mobile & Tablet Navigation Drawer */}
      <ModalShell
        isOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        labelledBy="mobile-nav-title"
        position="right"
        backdropClassName="bg-black/50 lg:hidden"
      >
        <div
          id="mobile-nav-drawer"
          className="w-full max-w-xs bg-[#FAF4EB] h-full flex flex-col border-s border-[#DFCEB8] shadow-2xl overflow-y-auto"
        >
          <div className="px-5 py-4 bg-[#FFFDF8] border-b border-[#DFCEB8] flex items-center justify-between gap-3">
            <div>
              <span
                id="mobile-nav-title"
                className="font-display text-lg font-bold text-[#2A1810]"
              >
                TourX AI
              </span>
              <p className="text-[11px] text-[#6B4E3D]">
                {currentLangMeta.nativeName} · Tamil Nadu Guide
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label={t.ctaClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#6B4E3D] hover:bg-[#E8DAC8]/60 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 space-y-5 flex-1">
            <div>
              <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#7A5E4B] mb-2">
                Core Workspace
              </p>
              <div className="space-y-1">
                {(
                  [
                    {
                      id: 'home' as NavPage,
                      label: t.navOverview,
                      icon: Compass,
                    },
                    {
                      id: 'destinations' as NavPage,
                      label: t.navDestinations,
                      icon: Compass,
                      explorerTab: 'all' as const,
                    },
                    {
                      id: 'map' as NavPage,
                      label: mapStrings.navMap,
                      icon: MapPin,
                    },
                    {
                      id: 'planner' as NavPage,
                      label: t.navPlanner,
                      icon: ArrowRight,
                    },
                    {
                      id: 'heritage' as NavPage,
                      label: t.navHeritage,
                      icon: BookOpen,
                    },
                    {
                      id: 'sustainability' as NavPage,
                      label: t.navSustainability,
                      icon: Leaf,
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        navigateTo(
                          item.id,
                          'explorerTab' in item
                            ? { explorerTab: item.explorerTab }
                            : undefined
                        )
                      }
                      className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#2A1810] text-white font-semibold'
                          : 'text-[#2A1810] hover:bg-[#FFFDF8]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#E5A93C]' : 'text-[#A46434]'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[#DFCEB8]">
              <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#7A5E4B] mb-2">
                Intelligence &amp; Field Hubs
              </p>
              <div className="space-y-1">
                {(
                  [
                    {
                      id: 'marketplace' as NavPage,
                      label: marketplaceStrings.navMarketplace,
                      icon: Store,
                    },
                    {
                      id: 'weather' as NavPage,
                      label: weatherStrings.navWeather,
                      icon: CloudRain,
                    },
                    {
                      id: 'voice' as NavPage,
                      label: voiceStrings.navVoice,
                      icon: Mic,
                    },
                    {
                      id: 'offline' as NavPage,
                      label: offlineStrings.navOffline,
                      icon: HardDriveDownload,
                    },
                    {
                      id: 'safety' as NavPage,
                      label: safetyStrings.navSafety,
                      icon: Shield,
                    },
                    {
                      id: 'about' as NavPage,
                      label: t.navAbout,
                      icon: Info,
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#2A1810] text-white font-semibold'
                          : 'text-[#2A1810] hover:bg-[#FFFDF8]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#E5A93C]' : 'text-[#A46434]'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-4 border-t border-[#DFCEB8] bg-[#FFFDF8]">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => navigateTo('planner')}
            >
              {t.ctaPlanJourney}
            </Button>
          </div>
        </div>
      </ModalShell>

      <OfflineStatusBanner
        simulatedOffline={simulatedOffline}
        onOpenOfflineHub={() => navigateTo('offline')}
      />

      {/* =====================================================================
          MULTILINGUAL HERITAGE BAR (10 Indian Languages + English + Urdu RTL)
          Placed below <header> in the workspace canvas to honor Top Bar Contract
      ===================================================================== */}
      <div className="bg-[#FFFDF8] border-b border-[#DFCEB8]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-2 flex items-center justify-between gap-3">
          {/* Active module breadcrumb indicator on mobile/tablet */}
          <div className="lg:hidden text-xs font-semibold text-[#2A1810] truncate shrink-0 max-w-[40%]">
            {activePage === 'home'
              ? t.navOverview
              : activePage === 'destinations'
              ? t.navDestinations
              : activePage === 'map'
              ? mapStrings.navMap
              : activePage === 'marketplace'
              ? marketplaceStrings.navMarketplace
              : activePage === 'weather'
              ? weatherStrings.navWeather
              : activePage === 'voice'
              ? voiceStrings.navVoice
              : activePage === 'offline'
              ? offlineStrings.navOffline
              : activePage === 'safety'
              ? safetyStrings.navSafety
              : activePage === 'heritage'
              ? t.navHeritage
              : activePage === 'planner'
              ? t.navPlanner
              : activePage === 'sustainability'
              ? t.navSustainability
              : t.navAbout}
          </div>

          {/* 10 Indian Languages + English Selector */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none ms-auto max-w-full">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B4E3D] shrink-0">
              <Globe className="w-3.5 h-3.5 text-[#A46434] shrink-0" />
              <span className="hidden sm:inline">{t.languageSelectorLabel}:</span>
            </span>
            <div
              className="inline-flex items-center gap-1"
              role="group"
              aria-label="Select application language"
            >
              {SUPPORTED_LANGUAGES.map((lang) => {
                const isSelected = selectedLanguage === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleLanguageChange(lang.code)}
                    title={`${lang.englishName} (${lang.nativeName})`}
                    className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#2A1810] text-white font-semibold'
                        : 'text-[#6B4E3D] hover:bg-[#E8DAC8]/60 hover:text-[#2A1810]'
                    }`}
                  >
                    {lang.nativeName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Action Feedback Toast */}
      <AnimatePresence>
        {actionToast && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 pt-3"
          >
            <FeedbackBanner
              tone={actionToast.tone}
              message={actionToast.message}
              onDismiss={() => setActionToast(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          MAIN VIEWPORT ROUTER
      ===================================================================== */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
        {activePage === 'home' && (
          <div>
            {/* 1. ANIMATED HOME HERO (Focused CTA Hierarchy + Crossfade Showcase) */}
            <section className="max-w-[1280px] mx-auto px-4 sm:px-8 pt-8 pb-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                {/* Left Column: Editorial Value Proposition with Focused CTA Discipline */}
                <motion.div
                  key={`hero-text-${selectedLanguage}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-6 flex flex-col justify-between py-2"
                >
                  <div>
                    {/* Subtle Architectural Gopuram Line-Art Kicker */}
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-[#854E25] mb-3">
                      <svg
                        viewBox="0 0 24 24"
                        className="w-4 h-4 text-[#A46434] shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        aria-hidden="true"
                      >
                        <path d="M12 2L9 7h6l-3-5zM7 11l2-4h6l2 4H7zM5 16l2-5h10l2 5H5zM3 21l2-5h14l2 5H3z" />
                      </svg>
                      <span>{t.heroKicker}</span>
                    </div>

                    <h1
                      className="font-display text-[#2A1810] font-semibold tracking-tight leading-[1.12]"
                      style={{
                        fontSize: 'clamp(2.2rem, 3.8vw, 3.55rem)',
                        textWrap: 'balance',
                      }}
                    >
                      {t.heroHeadline}
                    </h1>

                    <p className="mt-5 text-base text-[#6B4E3D] leading-relaxed max-w-xl">
                      {t.heroSubheadline}
                    </p>
                  </div>

                  {/* Focused 1 Primary + 2 Secondary CTAs */}
                  <div className="mt-8 pt-6 border-t border-[#DFCEB8] space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        variant="primary"
                        size="lg"
                        onClick={() =>
                          navigateTo('destinations', { explorerTab: 'all' })
                        }
                      >
                        <span>{t.ctaExploreTamilNadu}</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </Button>

                      <Button
                        variant="secondary"
                        size="lg"
                        onClick={() => navigateTo('planner')}
                      >
                        <span>{t.navPlanner}</span>
                      </Button>

                      <Button
                        variant="secondary"
                        size="lg"
                        onClick={() => navigateTo('map')}
                      >
                        <MapPin className="w-4 h-4 text-[#A46434] shrink-0" />
                        <span>{mapStrings.navMap}</span>
                      </Button>
                    </div>

                    {/* Live Active Route Summary Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FFFDF8] border border-[#DFCEB8] px-3.5 py-2.5 text-xs text-[#6B4E3D]">
                      <div className="min-w-0">
                        <span className="text-[#7A5E4B]">
                          {t.activeRoutePreviewLabel}:{' '}
                        </span>
                        <strong className="text-[#2A1810]">
                          {currentItinerary.title}
                        </strong>
                        <span className="hidden sm:inline">
                          {' '}
                          · ₹
                          {currentItinerary.budget.perPersonTotalINR.toLocaleString(
                            'en-IN'
                          )}
                          /{t.perPersonLabel} · {t.navSustainability}{' '}
                          <span className="font-mono tabular-nums font-semibold text-[#1F5E3B]">
                            {currentItinerary.sustainability.totalScore}/100
                          </span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('planner')}
                        className="text-xs font-semibold text-[#854E25] hover:text-[#2A1810] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Open Plan →
                      </button>
                    </div>
                  </div>
                </motion.div>

                {/* Right Column: Animated Crossfade Hero Showcase with Architectural Overlay */}
                <div className="lg:col-span-6">
                  <div className="relative h-80 sm:h-96 lg:h-[440px] min-h-[370px] rounded-2xl overflow-hidden border border-[#DFCEB8] bg-[#1E120C]">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeSlide.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.32 }}
                        className="absolute inset-0"
                      >
                        <ResilientImage
                          src={activeSlide.image}
                          alt={activeSlide.alt}
                          fallbackLabel={activeSlide.caption}
                          attribution={activeSlide.attribution}
                          showAttributionBadge={true}
                          badgePosition="top-right"
                          priority={true}
                          className="w-full h-full object-cover"
                        />
                      </motion.div>
                    </AnimatePresence>

                    <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                    {/* Slide Caption & Accessible Carousel Controls */}
                    <div className="absolute bottom-5 start-6 end-6 text-white space-y-3">
                      <div>
                        <p className="text-xs text-[#E5A93C] font-medium">
                          {activeSlide.region}
                        </p>
                        <p className="font-display text-lg sm:text-xl font-medium mt-0.5 leading-snug">
                          {activeSlide.caption}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/15">
                        <div
                          className="flex items-center gap-1"
                          role="tablist"
                          aria-label="Hero destination slides"
                        >
                          {HERO_SLIDES.map((slide, idx) => (
                            <button
                              key={slide.id}
                              type="button"
                              role="tab"
                              aria-selected={heroSlideIndex === idx}
                              aria-label={`Show ${slide.caption}`}
                              onClick={() => setHeroSlideIndex(idx)}
                              className="py-2 px-0.5 flex items-center cursor-pointer"
                            >
                              <span
                                className={`block h-2 rounded-full transition-all ${
                                  heroSlideIndex === idx
                                    ? 'w-7 bg-[#E5A93C]'
                                    : 'w-2 bg-white/50 hover:bg-white/80'
                                }`}
                              />
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStoryDestId(activeSlide.id);
                              setActivePage('heritage');
                            }}
                            className="min-h-[32px] px-2.5 py-1 text-xs font-semibold bg-white/15 hover:bg-white/25 text-white rounded backdrop-blur-xs transition-colors cursor-pointer"
                          >
                            {t.ctaDiscoverStory}
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsHeroPaused((prev) => !prev)}
                            aria-label={
                              isHeroPaused
                                ? 'Play hero slideshow'
                                : 'Pause hero slideshow'
                            }
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center p-1.5 bg-white/15 hover:bg-white/25 text-white rounded backdrop-blur-xs transition-colors cursor-pointer"
                          >
                            {isHeroPaused ? (
                              <Play className="w-3.5 h-3.5" />
                            ) : (
                              <Pause className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Full-Width Equal-Sized 4-Column Quick-Launch & Quantitative Proof Strip */}
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-8 border-t border-[#DFCEB8] items-stretch">
                <SurfaceCard
                  interactive
                  padding="md"
                  className="h-full flex flex-col justify-between"
                >
                  <div>
                    <span className="font-mono tabular-nums text-2xl font-bold text-[#2A1810]">
                      {destinations.length} {t.statVerifiedStops}
                    </span>
                    <p className="text-xs text-[#6B4E3D] mt-1.5 leading-relaxed">
                      {t.statVerifiedStopsDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo('destinations', { explorerTab: 'all' })
                    }
                    className="mt-4 text-xs font-semibold text-[#854E25] hover:text-[#2A1810] inline-flex items-center gap-1 self-start cursor-pointer"
                  >
                    <span>{t.navDestinations}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </SurfaceCard>

                <SurfaceCard
                  interactive
                  padding="md"
                  className="h-full flex flex-col justify-between"
                >
                  <div>
                    <span className="font-mono tabular-nums text-2xl font-bold text-[#1F5E3B]">
                      {destinations.filter((d) => d.isHiddenGem).length}{' '}
                      {t.statHiddenGems}
                    </span>
                    <p className="text-xs text-[#6B4E3D] mt-1.5 leading-relaxed">
                      {t.statHiddenGemsDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo('destinations', {
                        explorerTab: 'hidden-gems',
                      })
                    }
                    className="mt-4 text-xs font-semibold text-[#1F5E3B] hover:text-[#2A1810] inline-flex items-center gap-1 self-start cursor-pointer"
                  >
                    <span>{t.tabHiddenGems}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </SurfaceCard>

                <SurfaceCard
                  interactive
                  padding="md"
                  className="h-full flex flex-col justify-between"
                >
                  <div>
                    <span className="font-mono tabular-nums text-2xl font-bold text-[#A46434]">
                      7 {t.statHeritageChronicles}
                    </span>
                    <p className="text-xs text-[#6B4E3D] mt-1.5 leading-relaxed">
                      {t.statHeritageChroniclesDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('heritage')}
                    className="mt-4 text-xs font-semibold text-[#854E25] hover:text-[#2A1810] inline-flex items-center gap-1 self-start cursor-pointer"
                  >
                    <span>{t.ctaDiscoverStory}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </SurfaceCard>

                <SurfaceCard
                  interactive
                  padding="md"
                  className="h-full flex flex-col justify-between"
                >
                  <div>
                    <span className="font-mono tabular-nums text-2xl font-bold text-[#2A1810]">
                      {t.statPublicTransitBenchmark}
                    </span>
                    <p className="text-xs text-[#6B4E3D] mt-1.5 leading-relaxed">
                      {t.statPublicTransitBenchmarkDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('sustainability')}
                    className="mt-4 text-xs font-semibold text-[#854E25] hover:text-[#2A1810] inline-flex items-center gap-1 self-start cursor-pointer"
                  >
                    <span>{t.navSustainability}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </SurfaceCard>
              </div>

              {/* Structured Intelligence & Field Readiness Directory */}
              <div className="mt-10 pt-8 border-t border-[#DFCEB8] space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#854E25]">
                      Intelligent Field Modules
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-[#2A1810] mt-0.5">
                      Specialized Tamil Nadu Travel Systems
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('about')}
                    className="text-xs font-semibold text-[#854E25] hover:text-[#2A1810] underline underline-offset-4 self-start sm:self-auto cursor-pointer"
                  >
                    {t.navAbout} →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                  {(
                    [
                      {
                        page: 'marketplace' as NavPage,
                        title: marketplaceStrings.navMarketplace,
                        desc: 'Discover verified GI artisans, Kanchipuram looms, Chettinad tiles, and culinary trails.',
                        icon: Store,
                        accent: 'text-[#A46434]',
                      },
                      {
                        page: 'weather' as NavPage,
                        title: weatherStrings.navWeather,
                        desc: 'Real-time Open-Meteo forecasts, NDMA advisories, and indoor swaps across districts.',
                        icon: CloudRain,
                        accent: 'text-[#462A1D]',
                      },
                      {
                        page: 'voice' as NavPage,
                        title: voiceStrings.navVoice,
                        desc: 'Speak in Tamil or 10 Indian languages to plan routes or inspect monuments hands-free.',
                        icon: Mic,
                        accent: 'text-[#A46434]',
                      },
                      {
                        page: 'offline' as NavPage,
                        title: offlineStrings.navOffline,
                        desc: 'Download regional photo packs, coordinates, and itineraries for zero-signal highways.',
                        icon: HardDriveDownload,
                        accent: 'text-[#462A1D]',
                      },
                      {
                        page: 'safety' as NavPage,
                        title: safetyStrings.navSafety,
                        desc: 'Locate nearby verified hospitals and police hubs with explicit confirmation SOS tools.',
                        icon: Shield,
                        accent: 'text-rose-700',
                      },
                      {
                        page: 'heritage' as NavPage,
                        title: t.ctaDiscoverStory,
                        desc: 'Explore historical timelines, Pallava/Chola chronicles, and AI monument analysis.',
                        icon: BookOpen,
                        accent: 'text-[#1F5E3B]',
                      },
                    ] as const
                  ).map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <button
                        key={mod.page}
                        type="button"
                        onClick={() => navigateTo(mod.page)}
                        className="text-start bg-[#FFFDF8] border border-[#DFCEB8] hover:border-[#A46434] rounded-xl p-5 flex items-start gap-3.5 transition-colors cursor-pointer group"
                      >
                        <div className="p-2.5 rounded-lg bg-[#FAF4EB] border border-[#E8DAC8] shrink-0">
                          <Icon className={`w-4 h-4 ${mod.accent}`} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-base font-semibold text-[#2A1810] group-hover:text-[#854E25] transition-colors">
                              {mod.title}
                            </h3>
                            <ArrowRight className="w-3.5 h-3.5 text-[#8E6F5B] group-hover:text-[#854E25] shrink-0 transition-transform group-hover:translate-x-0.5" />
                          </div>
                          <p className="text-xs text-[#6B4E3D] leading-relaxed mt-1">
                            {mod.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Saved Itineraries Quick-Resume Shelf */}
              {savedItineraries.length > 0 && (
                <div className="mt-10 pt-8 border-t border-[#DFCEB8] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#1F5E3B]">
                        {t.savedItinerariesHeading} ({savedItineraries.length})
                      </p>
                      <h2 className="font-display text-xl font-semibold text-[#2A1810] mt-0.5">
                        Resume a Saved Tamil Nadu Journey
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('planner')}
                      className="text-xs font-semibold text-[#854E25] hover:text-[#2A1810] underline underline-offset-4 cursor-pointer"
                    >
                      {t.navPlanner} →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {savedItineraries.slice(0, 3).map((saved) => (
                      <SurfaceCard
                        key={saved.id}
                        interactive
                        selected={saved.id === currentItinerary.id}
                        padding="sm"
                        className="flex flex-col justify-between gap-3"
                      >
                        <div>
                          <h3 className="font-display text-base font-semibold text-[#2A1810] truncate">
                            {saved.title}
                          </h3>
                          <p className="text-xs text-[#6B4E3D] font-mono tabular-nums mt-1">
                            {saved.preferences.startingCity} ·{' '}
                            {saved.preferences.durationDays}d · ₹
                            {saved.budget.grandTotalINR.toLocaleString('en-IN')}{' '}
                            · Eco {saved.sustainability.totalScore}/100
                          </p>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          fullWidth
                          onClick={() => {
                            handleSelectSavedItinerary(saved);
                            navigateTo('planner');
                          }}
                        >
                          Resume Journey
                        </Button>
                      </SurfaceCard>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* 2. INTERACTIVE HERITAGE STORYTELLING & ANIMATED TIMELINE SECTION */}
            <div className="bg-[#FFFDF8] border-y border-[#DFCEB8]">
              <Suspense fallback={<SectionSuspenseFallback />}>
                <LazyHeritageStoryExperience
                  destinations={destinations}
                  selectedLanguage={selectedLanguage}
                  initialDestinationId={selectedStoryDestId}
                  isOfflineEffective={!isBrowserOnline || simulatedOffline}
                  onExploreDestinationInAtlas={(destId) => {
                    setExplorerSubTab('all');
                    setActivePage('destinations');
                  }}
                  onAddDestinationToTrip={(destId) => {
                    handleToggleDestinationInTrip(destId);
                  }}
                  selectedTripDestinationIds={
                    preferences.selectedDestinationIds || []
                  }
                />
              </Suspense>
            </div>

            {/* 3. DYNAMIC TOURISM BALANCING SPOTLIGHT */}
            <section className="max-w-[1280px] mx-auto px-4 sm:px-8 py-14 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DFCEB8] pb-6">
                <div>
                  <p className="text-xs font-semibold text-[#1F5E3B] mb-1">
                    {t.tabBalancingEngine}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2A1810]">
                    {t.balancingMatrixTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExplorerSubTab('balancing-engine');
                    setActivePage('destinations');
                  }}
                  className="text-xs font-semibold text-[#854E25] underline underline-offset-4 hover:text-[#2A1810] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.tabBalancingEngine} →
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {topBalancingPreviews.map((pair) => (
                  <div
                    key={`${pair.highDemandDestination.id}-${pair.alternativeDestination.id}`}
                    className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 h-full flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="text-xs text-[#7A5E4B]">
                        {t.insteadOfHighDemandLabel}{' '}
                        <strong className="text-rose-800">
                          {pair.highDemandDestination.name.split(' (')[0]}
                        </strong>
                        :
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[#2A1810]">
                        {pair.alternativeDestination.name}
                      </h3>
                      <p className="text-xs text-[#7A5E4B] font-mono tabular-nums">
                        {pair.suitabilityScore}% {t.matchScoreLabel} ·{' '}
                        {pair.distanceBetweenKm} {t.kmApartLabel} ·{' '}
                        {localizeDemandLevel(
                          pair.alternativeDestination.typicalDemandLevel,
                          selectedLanguage
                        )}
                      </p>
                      <p className="text-xs text-[#6B4E3D] leading-relaxed">
                        {pair.decongestionBenefit}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#E8DAC8] flex items-center justify-between gap-2">
                      <span className="text-xs font-mono tabular-nums text-[#6B4E3D]">
                        ₹
                        {pair.alternativeDestination.estimatedDailyCostINR.homestay_eco.toLocaleString(
                          'en-IN'
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          handleReplaceDestinationInTrip(
                            pair.highDemandDestination.id,
                            pair.alternativeDestination.id
                          );
                          setActivePage('planner');
                        }}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] transition-colors cursor-pointer"
                      >
                        {t.ctaSwapIn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activePage === 'destinations' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazyDestinationExplorer
              destinations={destinations}
              selectedIds={preferences.selectedDestinationIds || []}
              selectedLanguage={selectedLanguage}
              weatherData={weatherData}
              onToggleDestinationInTrip={handleToggleDestinationInTrip}
              onReplaceDestinationInTrip={handleReplaceDestinationInTrip}
              onNavigateToPlanner={() => setActivePage('planner')}
              onOpenHeritageStory={(destId) => {
                setSelectedStoryDestId(destId);
                setActivePage('heritage');
              }}
              onOpenDestinationIn3DMap={handleOpenDestinationIn3DMap}
              initialSubTab={explorerSubTab}
            />
          </Suspense>
        )}

        {activePage === 'map' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazySmartTourismMap
              destinations={destinations}
              preferences={preferences}
              selectedLanguage={selectedLanguage}
              initialFocusDestinationId={mapFocusDestId}
              weatherData={weatherData}
              onToggleDestinationInTrip={handleToggleDestinationInTrip}
              onReplaceDestinationInTrip={handleReplaceDestinationInTrip}
              onApplyRouteToTrip={handleApplyRouteToTrip}
              onSaveSyncedRouteItinerary={handleSaveSyncedRouteItinerary}
              onOpenHeritageStory={(destId) => {
                setSelectedStoryDestId(destId);
                setActivePage('heritage');
              }}
              onOpenInExplorer={() => {
                setExplorerSubTab('all');
                setActivePage('destinations');
              }}
            />
          </Suspense>
        )}

        {activePage === 'weather' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazyWeatherIntelligenceHub
              destinations={destinations}
              weatherData={weatherData}
              weatherLoading={weatherLoading}
              weatherError={weatherError}
              onRefreshWeather={() => loadWeather(true)}
              selectedLanguage={selectedLanguage}
              selectedTripIds={preferences.selectedDestinationIds || []}
              onToggleDestinationInTrip={handleToggleDestinationInTrip}
              onReplaceDestinationInTrip={handleReplaceDestinationInTrip}
              onOpenDestinationIn3DMap={handleOpenDestinationIn3DMap}
            />
          </Suspense>
        )}

        {activePage === 'voice' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazyVoiceAssistantHub
              destinations={destinations}
              preferences={preferences}
              selectedLanguage={selectedLanguage}
              onSelectLanguage={handleLanguageChange}
              weatherData={weatherData}
              onConfirmVoiceMutation={handleConfirmVoiceMutation}
              onOpenDestinationIn3DMap={handleOpenDestinationIn3DMap}
              onOpenHeritageStory={(destId) => {
                setSelectedStoryDestId(destId);
                setActivePage('heritage');
              }}
              onNavigateToPlanner={() => setActivePage('planner')}
            />
          </Suspense>
        )}

        {activePage === 'offline' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazyOfflineTravelHub
              destinations={destinations}
              preferences={preferences}
              selectedLanguage={selectedLanguage}
              isBrowserOnline={isBrowserOnline}
              isSimulatedOffline={simulatedOffline}
              onToggleSimulatedOffline={setSimulatedOffline}
              savedItineraries={savedItineraries}
              onRefreshSavedItineraries={setSavedItineraries}
              onSelectSavedItinerary={handleSelectSavedItinerary}
              onNavigateToPlanner={() => setActivePage('planner')}
            />
          </Suspense>
        )}

        {activePage === 'safety' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazySafetyIntelligenceHub
              destinations={destinations}
              activeItinerary={currentItinerary}
              weatherData={weatherData}
              weatherError={weatherError}
              selectedLanguage={selectedLanguage}
              isOfflineEffective={!isBrowserOnline || simulatedOffline}
              onOpenWeatherHub={() => setActivePage('weather')}
              onOpenOfflineHub={() => setActivePage('offline')}
            />
          </Suspense>
        )}

        {activePage === 'marketplace' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazyMarketplaceDiscoveryHub
              destinations={destinations}
              preferences={preferences}
              activeItinerary={currentItinerary}
              selectedLanguage={selectedLanguage}
              isOfflineEffective={!isBrowserOnline || simulatedOffline}
              onOpenDestinationIn3DMap={handleOpenDestinationIn3DMap}
            />
          </Suspense>
        )}

        {activePage === 'heritage' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazyHeritageStoryExperience
              destinations={destinations}
              selectedLanguage={selectedLanguage}
              initialDestinationId={selectedStoryDestId}
              isOfflineEffective={!isBrowserOnline || simulatedOffline}
              onExploreDestinationInAtlas={() => {
                setExplorerSubTab('all');
                setActivePage('destinations');
              }}
              onAddDestinationToTrip={handleToggleDestinationInTrip}
              selectedTripDestinationIds={
                preferences.selectedDestinationIds || []
              }
            />
          </Suspense>
        )}

        {activePage === 'planner' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazyTripPlannerAndResults
              destinations={destinations}
              preferences={preferences}
              selectedLanguage={selectedLanguage}
              weatherData={weatherData}
              onUpdatePreferences={handleUpdatePreferences}
              onReplaceDestinationInTrip={handleReplaceDestinationInTrip}
              currentItinerary={currentItinerary}
              onGenerateAIItinerary={handleGenerateAIItinerary}
              isGeneratingAI={isGeneratingAI}
              aiError={aiError}
              savedItineraries={savedItineraries}
              onSaveCurrentItinerary={handleSaveCurrentItinerary}
              onSelectSavedItinerary={handleSelectSavedItinerary}
              onDeleteSavedItinerary={handleDeleteSavedItinerary}
              onOpenCopilotWithPrompt={(prompt) => {
                setCopilotInitialPrompt(prompt);
                setIsCopilotOpen(true);
              }}
              onNavigateToSustainability={() => setActivePage('sustainability')}
            />
          </Suspense>
        )}

        {activePage === 'sustainability' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazySustainabilityDashboard
              currentItinerary={currentItinerary}
              destinations={destinations}
              selectedLanguage={selectedLanguage}
              onUpdatePreferences={handleUpdatePreferences}
              onNavigateToPlanner={() => setActivePage('planner')}
            />
          </Suspense>
        )}

        {activePage === 'about' && (
          <Suspense fallback={<SectionSuspenseFallback />}>
            <LazyAboutMethodology
              destinationsCount={destinations.length}
              selectedLanguage={selectedLanguage}
              onSelectLanguage={handleLanguageChange}
              onNavigateToPlanner={() => setActivePage('planner')}
              onNavigateToExplorer={() => {
                setExplorerSubTab('all');
                setActivePage('destinations');
              }}
            />
          </Suspense>
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Floating 3D Voice AI & Text Copilot Quick-Launch Dock */}
      <div className="fixed bottom-5 end-5 z-30 flex items-center gap-2">
        {activePage !== 'voice' && (
          <button
            type="button"
            onClick={() => setActivePage('voice')}
            className="px-3.5 py-2.5 bg-[#FFFDF8] text-[#2A1810] text-xs font-semibold rounded-xl shadow-lg hover:bg-[#E8DAC8]/60 transition-colors inline-flex items-center justify-center gap-1.5 border border-[#DFCEB8] cursor-pointer"
          >
            <Mic className="w-4 h-4 text-[#A46434] shrink-0" />
            <span>{voiceStrings.navVoice}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setIsCopilotOpen(true)}
          className="px-4 py-2.5 bg-[#2A1810] text-white text-xs font-semibold rounded-xl shadow-lg hover:bg-[#462A1D] transition-colors inline-flex items-center justify-center gap-2 border border-white/15 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 text-[#E5A93C] shrink-0" />
          <span>{t.copilotButtonLabel}</span>
        </button>
      </div>

      {/* AI Tourism Copilot Drawer (lazy-loaded on open) */}
      {isCopilotOpen && (
        <Suspense fallback={null}>
          <LazyCopilotDrawer
            isOpen={isCopilotOpen}
            onClose={() => setIsCopilotOpen(false)}
            currentItinerary={currentItinerary}
            selectedLanguage={selectedLanguage}
            initialPrompt={copilotInitialPrompt}
            onClearInitialPrompt={() => setCopilotInitialPrompt(null)}
            onApplyCopilotAction={handleApplyCopilotAction}
          />
        </Suspense>
      )}

      {/* Quiet Editorial Footer */}
      <footer className="bg-[#FFFDF8] border-t border-[#DFCEB8] py-8 mt-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 text-xs text-[#6B4E3D]">
          <div>
            <span className="font-display font-bold text-[#2A1810]">
              TourX AI
            </span>{' '}
            · Experience Tamil Nadu Like Never Before · Built for the Tamil Nadu Tourism Innovation Challenge 2026
          </div>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            <button
              type="button"
              onClick={() => navigateTo('destinations', { explorerTab: 'all' })}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {t.navDestinations} ({destinations.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setMapFocusDestId(null);
                navigateTo('map');
              }}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {mapStrings.navMap} ({destinations.length})
            </button>
            <button
              type="button"
              onClick={() => navigateTo('marketplace')}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {marketplaceStrings.navMarketplace}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('weather')}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {weatherStrings.navWeather}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('voice')}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {voiceStrings.navVoice}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('offline')}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {offlineStrings.navOffline}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('safety')}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {safetyStrings.navSafety}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('heritage')}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {t.navHeritage} (7)
            </button>
            <button
              type="button"
              onClick={() => navigateTo('planner')}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {t.navPlanner}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('sustainability')}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {t.navSustainability}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('about')}
              className="py-1 hover:text-[#2A1810] transition-colors cursor-pointer"
            >
              {t.navAbout}
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
