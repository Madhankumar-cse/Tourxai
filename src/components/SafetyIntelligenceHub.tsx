import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  Navigation,
  PhoneCall,
  Plus,
  RefreshCw,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import {
  Destination,
  GeneratedItinerary,
  LocationPermissionStatus,
  LocationShareSession,
  NearbyHelpApiResponse,
  SafetyHelpCategory,
  TrustedContact,
  VerifiedHelpPoint,
  VerifiedUserLocation,
  WeatherBatchResponse,
} from '../types/tourism';
import { SupportedLanguageCode } from '../i18n/translations';
import { getSafetyStrings } from '../i18n/safetyTranslations';
import { VERIFIED_TN_EMERGENCY_DOSSIER } from '../domain/offline-knowledge';
import { ModalShell } from './ui/DesignSystem';
import {
  attachVerifiedDistances,
  buildNavigationUrl,
  buildUserAuthorizedSharePayload,
  evaluateTransparentSafetyIndicators,
  loadCachedNearbyHelpForDest,
  loadLocationShareSession,
  loadTrustedContacts,
  sanitizeDialNumber,
  saveCachedNearbyHelpForDest,
  saveLocationShareSession,
  saveTrustedContacts,
} from '../domain/safety-intelligence';

const LazySafetyGlobe3DCanvas = lazy(() =>
  import('../three/SafetyGlobe3DCanvas').then((m) => ({
    default: m.SafetyGlobe3DCanvas,
  }))
);

export interface SafetyIntelligenceHubProps {
  destinations: Destination[];
  activeItinerary: GeneratedItinerary;
  weatherData: WeatherBatchResponse | null;
  weatherError: string | null;
  selectedLanguage: SupportedLanguageCode;
  isOfflineEffective: boolean;
  onOpenWeatherHub: () => void;
  onOpenOfflineHub: () => void;
}

type SafetyTab = 'map_help' | 'alerts_indicators' | 'contacts_share' | 'offline_guide';

export const SafetyIntelligenceHub: React.FC<SafetyIntelligenceHubProps> = ({
  destinations,
  activeItinerary,
  weatherData,
  weatherError,
  selectedLanguage,
  isOfflineEffective,
  onOpenWeatherHub,
  onOpenOfflineHub,
}) => {
  const strings = getSafetyStrings(selectedLanguage);
  const [activeTab, setActiveTab] = useState<SafetyTab>('map_help');

  // Location & Reference Hub State
  const [selectedDestId, setSelectedDestId] = useState<string>(
    destinations[0]?.id || 'mamallapuram'
  );
  const [locationPermission, setLocationPermission] =
    useState<LocationPermissionStatus>('prompt');
  const [userLocation, setUserLocation] = useState<VerifiedUserLocation | null>(
    null
  );
  const [locationStatusMsg, setLocationStatusMsg] = useState<string | null>(
    null
  );
  const [useGpsAsCenter, setUseGpsAsCenter] = useState(false);

  // Nearby Help (OpenStreetMap Overpass) State
  const [radiusMeters, setRadiusMeters] = useState<number>(12000);
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | SafetyHelpCategory
  >('all');
  const [nearbyHelp, setNearbyHelp] = useState<NearbyHelpApiResponse | null>(
    null
  );
  const [helpLoading, setHelpLoading] = useState(false);
  const [selectedHelpPointId, setSelectedHelpPointId] = useState<string | null>(
    null
  );

  // 3D Layer Visibility
  const [visibleLayers, setVisibleLayers] = useState<
    Record<SafetyHelpCategory, boolean> & { weatherAlerts: boolean }
  >({
    hospital: true,
    police: true,
    pharmacy: true,
    fire_rescue: true,
    weatherAlerts: true,
  });

  // Trusted Contacts & User-Controlled Sharing State
  const [trustedContacts, setTrustedContacts] = useState<TrustedContact[]>(() =>
    loadTrustedContacts()
  );
  const [contactName, setContactName] = useState('');
  const [contactRelation, setContactRelation] = useState('Family');
  const [contactPhone, setContactPhone] = useState('');
  const [contactNotes, setContactNotes] = useState('');
  const [contactFormError, setContactFormError] = useState<string | null>(null);

  const [shareSession, setShareSession] = useState<LocationShareSession>(() =>
    loadLocationShareSession()
  );
  const [shareIncludeCoords, setShareIncludeCoords] = useState(true);
  const [shareIncludeTrip, setShareIncludeTrip] = useState(true);
  const [shareDurationMins, setShareDurationMins] = useState(60);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Explicit 2-Step SOS Confirmation State (Never auto-calls or auto-messages)
  const [showSosModal, setShowSosModal] = useState(false);
  const [sosStepConfirmed, setSosStepConfirmed] = useState(false);
  const [sosCustomNote, setSosCustomNote] = useState('');
  const [sosActionFeedback, setSosActionFeedback] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const selectedDestination = useMemo(
    () =>
      destinations.find((d) => d.id === selectedDestId) ||
      destinations[0] ||
      null,
    [destinations, selectedDestId]
  );

  const activeReferenceCenter = useMemo(() => {
    if (useGpsAsCenter && userLocation) {
      return {
        lat: userLocation.lat,
        lng: userLocation.lng,
        label: 'Your Verified GPS Position',
      };
    }
    return {
      lat: selectedDestination?.coordinates.lat ?? 12.6168,
      lng: selectedDestination?.coordinates.lng ?? 80.1945,
      label: selectedDestination
        ? selectedDestination.name.split(' (')[0]
        : 'Mamallapuram',
    };
  }, [useGpsAsCenter, userLocation, selectedDestination]);

  // Fetch verified OpenStreetMap nearby help points (or fallback to cached offline snapshot)
  const fetchNearbyHelp = useCallback(async () => {
    if (!selectedDestination && !userLocation) return;
    setHelpLoading(true);

    if (isOfflineEffective) {
      const cached = selectedDestination
        ? loadCachedNearbyHelpForDest(selectedDestination.id)
        : null;
      if (cached) {
        const refCoord =
          useGpsAsCenter && userLocation
            ? { lat: userLocation.lat, lng: userLocation.lng }
            : selectedDestination
              ? selectedDestination.coordinates
              : null;
        setNearbyHelp({
          ...cached,
          helpPoints: attachVerifiedDistances(cached.helpPoints, refCoord),
        });
      } else {
        setNearbyHelp({
          status: 'unavailable',
          providerName: 'OpenStreetMap (Overpass API)',
          providerUrl: 'https://www.openstreetmap.org/',
          queryCenter: activeReferenceCenter,
          radiusMeters,
          fetchedAtIso: new Date().toISOString(),
          isCached: false,
          note: 'Offline with no cached nearby facilities for this location. State emergency numbers (112/108/100) are available in the Offline Guide.',
          helpPoints: [],
        });
      }
      setHelpLoading(false);
      return;
    }

    try {
      const params = new URLSearchParams({
        lat: activeReferenceCenter.lat.toFixed(5),
        lng: activeReferenceCenter.lng.toFixed(5),
        radiusMeters: String(radiusMeters),
        label: activeReferenceCenter.label,
      });
      const res = await fetch(`/api/safety/nearby-help?${params.toString()}`);
      const data = (await res.json()) as NearbyHelpApiResponse;

      if (!res.ok || data.status === 'unavailable') {
        const cached = selectedDestination
          ? loadCachedNearbyHelpForDest(selectedDestination.id)
          : null;
        if (cached) {
          setNearbyHelp({
            ...cached,
            queryCenter: activeReferenceCenter,
            helpPoints: attachVerifiedDistances(cached.helpPoints, {
              lat: activeReferenceCenter.lat,
              lng: activeReferenceCenter.lng,
            }),
            note: `Live Overpass unavailable right now; showing cached snapshot verified earlier.`,
          });
        } else {
          setNearbyHelp({
            ...data,
            status: 'unavailable',
            helpPoints: [],
          });
        }
      } else {
        setNearbyHelp(data);
        if (selectedDestination && !useGpsAsCenter) {
          saveCachedNearbyHelpForDest(selectedDestination.id, data);
        }
        if (data.helpPoints.length > 0) {
          setSelectedHelpPointId((prev) =>
            prev && data.helpPoints.some((p) => p.id === prev)
              ? prev
              : data.helpPoints[0].id
          );
        }
      }
    } catch {
      const cached = selectedDestination
        ? loadCachedNearbyHelpForDest(selectedDestination.id)
        : null;
      if (cached) {
        setNearbyHelp({
          ...cached,
          queryCenter: activeReferenceCenter,
          helpPoints: attachVerifiedDistances(cached.helpPoints, {
            lat: activeReferenceCenter.lat,
            lng: activeReferenceCenter.lng,
          }),
        });
      } else {
        setNearbyHelp({
          status: 'unavailable',
          providerName: 'OpenStreetMap (Overpass API)',
          providerUrl: 'https://www.openstreetmap.org/',
          queryCenter: activeReferenceCenter,
          radiusMeters,
          fetchedAtIso: new Date().toISOString(),
          isCached: false,
          note: 'Network request failed while fetching verified OpenStreetMap facilities.',
          helpPoints: [],
        });
      }
    } finally {
      setHelpLoading(false);
    }
  }, [
    activeReferenceCenter,
    isOfflineEffective,
    radiusMeters,
    selectedDestination,
    useGpsAsCenter,
    userLocation,
  ]);

  useEffect(() => {
    fetchNearbyHelp();
  }, [fetchNearbyHelp]);

  const handleRequestGpsLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationPermission('unavailable');
      setLocationStatusMsg(
        'Browser geolocation is unavailable on this device. Using selected Tamil Nadu destination hub instead.'
      );
      return;
    }

    setLocationStatusMsg('Requesting device GPS permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc: VerifiedUserLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: Number.isFinite(pos.coords.accuracy)
            ? pos.coords.accuracy
            : null,
          capturedAtIso: new Date().toISOString(),
        };
        setLocationPermission('granted');
        setUserLocation(nextLoc);
        setUseGpsAsCenter(true);
        setLocationStatusMsg(
          `Verified GPS lock acquired (${nextLoc.lat.toFixed(4)}°N, ${nextLoc.lng.toFixed(4)}°E).`
        );
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setLocationPermission('denied');
          setLocationStatusMsg(
            'Location permission denied. You can still inspect any destination hub and share trips without GPS coordinates.'
          );
        } else {
          setLocationPermission('unavailable');
          setLocationStatusMsg(
            `GPS unavailable (${err.message || 'signal timeout'}). Continuing with selected hub coordinates.`
          );
        }
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 60000 }
    );
  };

  // Weather & Alert separation for selected destination
  const activeWeatherReport = selectedDestination
    ? weatherData?.reportsByDestId[selectedDestination.id]
    : undefined;

  const officialAlerts = useMemo(() => {
    if (!weatherData) return [];
    return weatherData.officialAlerts || [];
  }, [weatherData]);

  const derivedTelemetryAdvisories = useMemo(() => {
    if (!activeWeatherReport) return [];
    return activeWeatherReport.alerts.filter((a) => !a.isOfficialBulletin);
  }, [activeWeatherReport]);

  const transparentIndicators = useMemo(
    () =>
      evaluateTransparentSafetyIndicators({
        destination: selectedDestination,
        weatherReport: activeWeatherReport,
        alertsFeedStatus: weatherData?.alertsFeedStatus,
        nearbyHelp,
        locationPermission,
        userLocation,
        isOffline: isOfflineEffective,
      }),
    [
      selectedDestination,
      activeWeatherReport,
      weatherData?.alertsFeedStatus,
      nearbyHelp,
      locationPermission,
      userLocation,
      isOfflineEffective,
    ]
  );

  const visibleHelpList = useMemo(() => {
    const pts = nearbyHelp?.helpPoints || [];
    if (categoryFilter === 'all') return pts;
    return pts.filter((p) => p.category === categoryFilter);
  }, [nearbyHelp, categoryFilter]);

  const selectedHelpPoint: VerifiedHelpPoint | null = useMemo(
    () =>
      visibleHelpList.find((p) => p.id === selectedHelpPointId) ||
      visibleHelpList[0] ||
      null,
    [visibleHelpList, selectedHelpPointId]
  );

  // Trusted Contacts Handlers
  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = contactName.trim();
    const cleanedPhone = contactPhone.replace(/[^0-9+ -]/g, '').trim();
    if (!trimmedName || cleanedPhone.length < 7) {
      setContactFormError(
        'Enter a valid contact name and reachable phone number (min 7 digits).'
      );
      return;
    }
    const next: TrustedContact[] = [
      ...trustedContacts,
      {
        id: `tc-${Date.now()}`,
        name: trimmedName,
        relationship: contactRelation.trim() || 'Trusted Contact',
        phone: cleanedPhone,
        notes: contactNotes.trim() || undefined,
        addedAtIso: new Date().toISOString(),
      },
    ];
    setTrustedContacts(next);
    saveTrustedContacts(next);
    setContactName('');
    setContactPhone('');
    setContactNotes('');
    setContactFormError(null);
  };

  const handleRemoveContact = (id: string) => {
    const next = trustedContacts.filter((c) => c.id !== id);
    setTrustedContacts(next);
    saveTrustedContacts(next);
    if (shareSession.active) {
      const nextSession: LocationShareSession = {
        ...shareSession,
        sharedWithContactIds: shareSession.sharedWithContactIds.filter(
          (cid) => cid !== id
        ),
      };
      setShareSession(nextSession);
      saveLocationShareSession(nextSession);
    }
  };

  // Explicit User-Controlled Sharing (with explicit Stop Sharing control)
  const handleStartAuthorizedShare = async () => {
    if (trustedContacts.length === 0) {
      setShareFeedback(
        'Add at least one trusted contact first before initiating contact sharing.'
      );
      return;
    }
    if (shareIncludeCoords && locationPermission !== 'granted' && !selectedDestination) {
      setShareFeedback(
        'GPS is not enabled and no destination hub is selected. Enable location or uncheck coordinates.'
      );
      return;
    }

    const payload = buildUserAuthorizedSharePayload({
      reason: 'trip_checkin',
      userLocation: shareIncludeCoords ? userLocation : null,
      fallbackDestination: shareIncludeCoords ? selectedDestination : null,
      includeCoordinates: shareIncludeCoords,
      includeItinerary: shareIncludeTrip,
      activeItinerary,
    });

    const expiresAtIso = new Date(
      Date.now() + shareDurationMins * 60 * 1000
    ).toISOString();
    const nextSession: LocationShareSession = {
      active: true,
      startedAtIso: new Date().toISOString(),
      expiresAtIso,
      sharedWithContactIds: trustedContacts.map((c) => c.id),
      includeLiveCoordinates: shareIncludeCoords,
      includeActiveItinerary: shareIncludeTrip,
      lastShareMessage: payload.bodyText,
    };
    setShareSession(nextSession);
    saveLocationShareSession(nextSession);

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: payload.title,
          text: payload.bodyText,
          url: payload.mapsLink,
        });
        setShareFeedback('Shared via your system share sheet.');
        return;
      } catch {
        // User cancelled or share sheet unavailable — continue with clipboard fallback
      }
    }

    try {
      await navigator.clipboard?.writeText(payload.bodyText);
      setShareFeedback(
        'Check-in summary copied to clipboard. Use the SMS links below to message contacts directly.'
      );
    } catch {
      setShareFeedback(
        'Check-in session prepared. Use SMS or copy the message below manually.'
      );
    }
  };

  const handleStopSharing = () => {
    const cleared: LocationShareSession = {
      active: false,
      sharedWithContactIds: [],
      includeLiveCoordinates: false,
      includeActiveItinerary: false,
    };
    setShareSession(cleared);
    saveLocationShareSession(cleared);
    setShareFeedback('Sharing stopped and active share state cleared on device.');
  };

  // Explicit 2-Step SOS Confirmation Payload
  const sosPreviewPayload = useMemo(
    () =>
      buildUserAuthorizedSharePayload({
        reason: 'sos_alert',
        userLocation,
        fallbackDestination: selectedDestination,
        includeCoordinates: true,
        includeItinerary: true,
        activeItinerary,
        customMessage: sosCustomNote,
      }),
    [userLocation, selectedDestination, activeItinerary, sosCustomNote]
  );

  const handleCopySosMessage = async () => {
    try {
      await navigator.clipboard?.writeText(sosPreviewPayload.bodyText);
      setCopiedPayload(true);
      setSosActionFeedback('Emergency details copied to clipboard.');
      setTimeout(() => setCopiedPayload(false), 2500);
    } catch {
      setSosActionFeedback('Clipboard unavailable in this context.');
    }
  };

  const handleSystemShareSos = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: sosPreviewPayload.title,
          text: sosPreviewPayload.bodyText,
          url: sosPreviewPayload.mapsLink,
        });
        setSosActionFeedback('Dispatched via device share sheet.');
      } catch {
        setSosActionFeedback('System share cancelled by user.');
      }
    } else {
      await handleCopySosMessage();
    }
  };

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 space-y-6">
      {/* Header & Top SOS Control */}
      <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#854E25]">
              {strings.pageKicker}
            </p>
            <h1
              className="font-display text-2xl sm:text-3xl font-semibold text-[#2A1810]"
              style={{ textWrap: 'balance' }}
            >
              {strings.pageTitle}
            </h1>
            <p className="text-sm text-[#6B4E3D] leading-relaxed">
              {strings.pageSubtitle}
            </p>
          </div>

          {/* Primary SOS Trigger & GPS Request */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleRequestGpsLocation}
              className="px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] hover:bg-[#FAF4EB] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crosshair className="w-4 h-4 text-[#A46434]" />
              <span>{strings.enableGpsBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSosStepConfirmed(false);
                setSosActionFeedback(null);
                setShowSosModal(true);
              }}
              className="px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold bg-rose-700 text-white hover:bg-rose-800 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{strings.sosButtonLabel}</span>
            </button>
          </div>
        </div>

        {/* Location & Active Sharing Status Line (Unboxed clean metadata) */}
        <div className="pt-4 border-t border-[#E8DAC8] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B4E3D]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[#2A1810]">
              Active Reference: {activeReferenceCenter.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {activeReferenceCenter.lat.toFixed(4)}°N,{' '}
              {activeReferenceCenter.lng.toFixed(4)}°E
            </span>
            {locationStatusMsg && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#462A1D]">{locationStatusMsg}</span>
              </>
            )}
          </div>

          {shareSession.active && (
            <div className="flex items-center gap-2">
              <span className="text-[#1F5E3B] font-semibold">
                Active Share ({shareSession.sharedWithContactIds.length} contact(s))
              </span>
              <button
                type="button"
                onClick={handleStopSharing}
                className="px-3 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 text-xs font-semibold cursor-pointer"
              >
                {strings.stopSharingBtn}
              </button>
            </div>
          )}
        </div>

        {isOfflineEffective && (
          <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Offline Mode active: Live Overpass map searches and official CAP
                weather feeds are paused. Previously cached hospitals and offline
                emergency numbers remain accessible.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('offline_guide')}
              className="font-semibold underline text-amber-900 cursor-pointer"
            >
              Open Offline Guide
            </button>
          </div>
        )}
      </div>

      {/* Section Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Safety Intelligence Sections"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        {(
          [
            { id: 'map_help', label: strings.tabMapAndHelp, icon: Compass },
            {
              id: 'alerts_indicators',
              label: strings.tabAlertsAndIndicators,
              icon: AlertTriangle,
            },
            {
              id: 'contacts_share',
              label: strings.tabContactsAndShare,
              icon: UserPlus,
            },
            { id: 'offline_guide', label: strings.tabOfflineGuide, icon: Shield },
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
              className={`px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2A1810] text-[#FFFDF8] border-[#2A1810]'
                  : 'bg-[#FFFDF8] text-[#462A1D] border-[#DFCEB8] hover:bg-[#EFE4D4]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: 3D SAFETY MAP & VERIFIED NEARBY HELP */}
      {activeTab === 'map_help' && (
        <div className="space-y-5">
          {/* Hub & Search Radius Controls */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="text-xs font-semibold text-[#462A1D]">
                Inspect Area:
                <select
                  value={selectedDestId}
                  onChange={(e) => {
                    setSelectedDestId(e.target.value);
                    setUseGpsAsCenter(false);
                  }}
                  className="ms-2 px-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg font-medium text-[#2A1810]"
                >
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name.split(' (')[0]} ({d.district})
                    </option>
                  ))}
                </select>
              </label>

              {userLocation && (
                <button
                  type="button"
                  onClick={() => setUseGpsAsCenter((v) => !v)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    useGpsAsCenter
                      ? 'bg-[#A46434] text-[#FFFDF8] border-[#A46434]'
                      : 'bg-[#FFFDF8] text-[#462A1D] border-[#DFCEB8]'
                  }`}
                >
                  {useGpsAsCenter ? 'Centered on GPS' : 'Center on GPS'}
                </button>
              )}

              <select
                aria-label="Search radius"
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="px-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg font-medium text-[#2A1810]"
              >
                <option value={5000}>5 km radius</option>
                <option value={12000}>12 km radius</option>
                <option value={20000}>20 km radius</option>
              </select>
            </div>

            <button
              type="button"
              onClick={fetchNearbyHelp}
              disabled={helpLoading}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${helpLoading ? 'animate-spin' : ''}`}
              />
              <span>{strings.refreshHelpBtn}</span>
            </button>
          </div>

          {/* Main 2-Column 3D Map + Verified Nearby Directory */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-4">
              <Suspense
                fallback={
                  <div className="h-[420px] sm:h-[470px] rounded-2xl border border-[#DFCEB8] bg-[#1E120C] text-[#FAF4EB] flex flex-col items-center justify-center">
                    <Compass className="w-7 h-7 text-[#D49B42] animate-spin mb-2" />
                    <p className="text-xs font-medium">
                      Loading 3D Safety Intelligence Map…
                    </p>
                  </div>
                }
              >
                <LazySafetyGlobe3DCanvas
                  destinations={destinations}
                  focusCenter={activeReferenceCenter}
                  helpPoints={nearbyHelp?.helpPoints || []}
                  selectedHelpPointId={selectedHelpPoint?.id || null}
                  weatherReportsByDestId={weatherData?.reportsByDestId}
                  visibleLayers={visibleLayers}
                  onToggleLayer={(layer) =>
                    setVisibleLayers((prev) => ({
                      ...prev,
                      [layer]: !prev[layer],
                    }))
                  }
                  onSelectHelpPoint={(id) => setSelectedHelpPointId(id)}
                  labels={{
                    hospitals: strings.layerHospitals,
                    police: strings.layerPolice,
                    pharmacies: strings.layerPharmacies,
                    weatherZones: strings.layerWeatherZones,
                  }}
                />
              </Suspense>

              {/* Selected Facility Spotlight */}
              {selectedHelpPoint && (
                <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#7A5E4B] flex items-center gap-2">
                        <span className="font-semibold text-[#854E25] capitalize">
                          {selectedHelpPoint.category.replace('_', ' ')}
                        </span>
                        {typeof selectedHelpPoint.distanceKm === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums font-semibold text-[#2A1810]">
                              {selectedHelpPoint.distanceKm.toFixed(1)} km straight-line
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#2A1810] mt-0.5">
                        {selectedHelpPoint.name}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {selectedHelpPoint.phone && (
                        <a
                          href={`tel:${sanitizeDialNumber(selectedHelpPoint.phone)}`}
                          className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] inline-flex items-center gap-1.5"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>Call {selectedHelpPoint.phone}</span>
                        </a>
                      )}
                      {!isOfflineEffective ? (
                        <a
                          href={buildNavigationUrl(
                            selectedHelpPoint.coordinates.lat,
                            selectedHelpPoint.coordinates.lng
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#A46434] text-[#FFFDF8] hover:bg-[#854E25] inline-flex items-center gap-1.5"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>Open Turn-by-Turn Route</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-xs text-[#7A5E4B]">
                          External turn-by-turn routing unavailable offline
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#6B4E3D] pt-2 border-t border-[#E8DAC8]">
                    <div>
                      <span className="font-semibold text-[#2A1810]">Address: </span>
                      {selectedHelpPoint.address || 'Address not listed in OpenStreetMap'}
                    </div>
                    <div>
                      <span className="font-semibold text-[#2A1810]">Source: </span>
                      {selectedHelpPoint.sourceUrl ? (
                        <a
                          href={selectedHelpPoint.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline text-[#854E25]"
                        >
                          {selectedHelpPoint.sourceName}
                        </a>
                      ) : (
                        selectedHelpPoint.sourceName
                      )}
                    </div>
                    <div className="font-mono">
                      Coordinates: {selectedHelpPoint.coordinates.lat.toFixed(4)}°N,{' '}
                      {selectedHelpPoint.coordinates.lng.toFixed(4)}°E
                    </div>
                    <div>
                      Last Verified:{' '}
                      {new Date(selectedHelpPoint.lastVerifiedIso).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Verified Nearby Help Directory List */}
            <div className="lg:col-span-5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#2A1810]">
                  Nearby Verified Help Points
                </h2>
                <p className="text-xs text-[#6B4E3D] leading-relaxed">
                  {nearbyHelp?.note ||
                    'Querying OpenStreetMap Overpass medical and emergency locations...'}
                </p>
              </div>

              {/* Category Filter Buttons */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'hospital', label: 'Hospitals' },
                    { id: 'police', label: 'Police' },
                    { id: 'pharmacy', label: 'Pharmacies' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCategoryFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      categoryFilter === f.id
                        ? 'bg-[#2A1810] text-[#FFFDF8]'
                        : 'bg-[#FAF4EB] text-[#462A1D] border border-[#DFCEB8] hover:bg-[#EFE4D4]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {helpLoading ? (
                <div className="py-10 text-center text-xs text-[#7A5E4B]">
                  Querying OpenStreetMap Overpass API...
                </div>
              ) : visibleHelpList.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] text-xs text-[#462A1D] space-y-2">
                  <p className="font-semibold text-[#2A1810]">
                    No verified OSM points returned for this filter/connection.
                  </p>
                  <p>
                    Verified state emergency dispatch numbers remain active with
                    mobile carrier signal: <strong>112</strong> (All-in-One),{' '}
                    <strong>108</strong> (Ambulance), <strong>100</strong> (Police).
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[480px] overflow-y-auto pe-1">
                  {visibleHelpList.map((pt) => {
                    const isSelected = selectedHelpPoint?.id === pt.id;
                    return (
                      <div
                        key={pt.id}
                        onClick={() => setSelectedHelpPointId(pt.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            setSelectedHelpPointId(pt.id);
                          }
                        }}
                        className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                          isSelected
                            ? 'bg-[#FAF4EB] border-[#A46434] ring-1 ring-[#A46434]'
                            : 'bg-[#FFFDF8] border-[#DFCEB8] hover:bg-[#FAF4EB]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-semibold text-[#2A1810] leading-snug">
                            {pt.name}
                          </div>
                          {typeof pt.distanceKm === 'number' && (
                            <span className="font-mono text-xs font-semibold text-[#854E25] shrink-0 tabular-nums">
                              {pt.distanceKm.toFixed(1)} km
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-[#7A5E4B] flex flex-wrap items-center gap-1.5">
                          <span className="capitalize font-medium text-[#462A1D]">
                            {pt.category.replace('_', ' ')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{pt.sourceName}</span>
                          {pt.address && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[240px]">
                                {pt.address}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="text-xs flex flex-wrap items-center justify-between gap-2 pt-1">
                          {pt.phone ? (
                            <a
                              href={`tel:${sanitizeDialNumber(pt.phone)}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-[#854E25] font-semibold underline inline-flex items-center gap-1"
                            >
                              <PhoneCall className="w-3 h-3" />
                              <span>{pt.phone}</span>
                            </a>
                          ) : (
                            <span className="text-[#8E6F5B]">
                              Phone not listed in OSM
                            </span>
                          )}
                          <span className="text-[11px] text-stone-400">
                            Verified {new Date(pt.lastVerifiedIso).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OFFICIAL WEATHER ALERTS & TRANSPARENT SAFETY INDICATORS */}
      {activeTab === 'alerts_indicators' && (
        <div className="space-y-6">
          {/* Official vs General Advisories */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[#2A1810]">
                  Official Weather & Disaster Alerts
                </h2>
                <button
                  type="button"
                  onClick={onOpenWeatherHub}
                  className="text-xs font-semibold text-[#854E25] underline cursor-pointer"
                >
                  Open Live Weather 3D
                </button>
              </div>
              <p className="text-xs text-[#6B4E3D]">
                Sourced strictly from IMD Chennai / NDMA SACHET CAP RSS. TourX AI
                never generates synthetic emergency warnings.
              </p>

              {weatherError || isOfflineEffective || !weatherData ? (
                <div className="p-4 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] text-xs text-[#462A1D]">
                  Official alert feed is currently unavailable ({weatherError || 'Offline'}). Do not assume clear weather without checking official IMD channels.
                </div>
              ) : officialAlerts.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1F5E3B]" />
                    <span>No Active Tamil Nadu Official CAP Bulletins</span>
                  </div>
                  <p>{weatherData.alertsFeedNote}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {officialAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1.5"
                    >
                      <div className="text-xs font-semibold text-rose-900">
                        Official Bulletin · {alert.authority} · Severity: {alert.severity}
                      </div>
                      <h3 className="text-sm font-semibold text-[#2A1810]">
                        {alert.title}
                      </h3>
                      <p className="text-xs text-[#462A1D] leading-relaxed">
                        {alert.description}
                      </p>
                      <div className="text-[11px] text-[#7A5E4B]">
                        Issued: {new Date(alert.issuedAtIso).toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Measured Telemetry Advisories & Recommendations */}
            <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#2A1810]">
                Measured Telemetry Advisories & Recommendations
              </h2>
              <p className="text-xs text-[#6B4E3D]">
                Threshold advisories calculated from live Open-Meteo metrics for{' '}
                <strong>{selectedDestination?.name.split(' (')[0]}</strong> — clearly
                distinguished from government disaster alerts.
              </p>

              {derivedTelemetryAdvisories.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] text-xs text-[#462A1D]">
                  {activeWeatherReport
                    ? `${activeWeatherReport.travelAssessment.summary}`
                    : 'Telemetry advisories unavailable offline.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {derivedTelemetryAdvisories.map((adv) => (
                    <div
                      key={adv.id}
                      className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1"
                    >
                      <div className="text-xs font-medium text-amber-900">
                        Advisory (Non-Official) · {adv.authority}
                      </div>
                      <h3 className="text-sm font-semibold text-[#2A1810]">
                        {adv.title}
                      </h3>
                      <p className="text-xs text-[#462A1D] leading-relaxed">
                        {adv.description}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Transparent Safety Indicators Matrix */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#2A1810]">
                Transparent Safety Indicators & Calculation Disclosures
              </h2>
              <p className="text-xs text-[#6B4E3D] mt-1">
                Every safety indicator below states its exact source, formula, and
                unavailable fields transparently. TourX AI never invents crime rates
                or composite safety scores.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DFCEB8] text-[#7A5E4B] text-left">
                    <th className="py-2.5 pe-4 font-semibold">Indicator</th>
                    <th className="py-2.5 pe-4 font-semibold">Observed Value</th>
                    <th className="py-2.5 pe-4 font-semibold">How Calculated</th>
                    <th className="py-2.5 font-semibold">Verified Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DAC8]">
                  {transparentIndicators.map((ind) => (
                    <tr key={ind.id} className="align-top">
                      <td className="py-3 pe-4 font-semibold text-stone-900">
                        {ind.label}
                      </td>
                      <td className="py-3 pe-4 font-mono tabular-nums">
                        <span
                          className={
                            ind.status === 'verified_clear'
                              ? 'text-emerald-800 font-semibold'
                              : ind.status === 'advisory'
                                ? 'text-rose-800 font-semibold'
                                : ind.status === 'caution'
                                  ? 'text-amber-800 font-semibold'
                                  : 'text-stone-500'
                          }
                        >
                          {ind.valueDisplay}
                        </span>
                      </td>
                      <td className="py-3 pe-4 text-stone-600 leading-relaxed max-w-md">
                        {ind.calculationExplanation}
                      </td>
                      <td className="py-3 text-stone-500">
                        <div>{ind.sourceName}</div>
                        {ind.lastUpdatedIso && (
                          <div className="text-[11px] font-mono mt-0.5">
                            {new Date(ind.lastUpdatedIso).toLocaleTimeString('en-IN')}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TRUSTED CONTACTS & CONSENT-FIRST SHARING */}
      {activeTab === 'contacts_share' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Trusted Contacts Manager */}
          <div className="lg:col-span-6 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#2A1810]">
                Trusted Emergency Contacts (Device-Local)
              </h2>
              <p className="text-xs text-[#6B4E3D] mt-1">
                Stored privately on your device only. TourX AI never contacts anyone
                automatically without your explicit confirmation.
              </p>
            </div>

            <form onSubmit={handleAddContact} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Contact Full Name"
                  className="px-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810]"
                />
                <input
                  type="text"
                  value={contactRelation}
                  onChange={(e) => setContactRelation(e.target.value)}
                  placeholder="Relationship (e.g., Family, Guide)"
                  className="px-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810]"
                />
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Phone (e.g., +91 98400 00000)"
                  className="px-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810]"
                />
                <input
                  type="text"
                  value={contactNotes}
                  onChange={(e) => setContactNotes(e.target.value)}
                  placeholder="Optional Note (language/time zone)"
                  className="px-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810]"
                />
              </div>

              {contactFormError && (
                <p className="text-xs text-rose-700 font-medium">
                  {contactFormError}
                </p>
              )}

              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Trusted Contact</span>
              </button>
            </form>

            <div className="space-y-2.5 pt-2 border-t border-[#E8DAC8]">
              {trustedContacts.length === 0 ? (
                <p className="text-xs text-[#7A5E4B] py-4">
                  No trusted contacts configured yet.
                </p>
              ) : (
                trustedContacts.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#2A1810]">
                        {c.name}{' '}
                        <span className="text-xs font-normal text-[#7A5E4B]">
                          · {c.relationship}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-[#462A1D] mt-0.5">
                        {c.phone}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${sanitizeDialNumber(c.phone)}`}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FFFDF8] border border-[#DFCEB8] hover:bg-[#EFE4D4] text-[#2A1810]"
                      >
                        Call
                      </a>
                      <button
                        type="button"
                        aria-label={`Remove ${c.name}`}
                        onClick={() => handleRemoveContact(c.id)}
                        className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Consent-Controlled Location & Trip Sharing */}
          <div className="lg:col-span-6 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#2A1810]">
                User-Controlled Trip & Location Check-In
              </h2>
              <p className="text-xs text-[#6B4E3D] mt-1">
                Explicitly approve what information is prepared for your contacts
                and revoke or stop sharing immediately anytime.
              </p>
            </div>

            <div className="space-y-2.5 text-xs text-[#462A1D]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareIncludeCoords}
                  onChange={(e) => setShareIncludeCoords(e.target.checked)}
                />
                <span>
                  Include{' '}
                  {userLocation ? 'Verified GPS Coordinates' : 'Selected Hub Coordinates'}
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareIncludeTrip}
                  onChange={(e) => setShareIncludeTrip(e.target.checked)}
                />
                <span>Include Active Itinerary ({activeItinerary.title})</span>
              </label>

              <label className="block pt-1">
                <span className="font-semibold text-[#462A1D]">
                  Auto-Expire Session After:
                </span>
                <select
                  value={shareDurationMins}
                  onChange={(e) => setShareDurationMins(Number(e.target.value))}
                  className="ms-2 px-2.5 py-1.5 rounded-lg border border-[#DFCEB8] bg-[#FFFDF8] text-[#2A1810]"
                >
                  <option value={15}>15 minutes</option>
                  <option value={60}>1 hour</option>
                  <option value={240}>4 hours</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleStartAuthorizedShare}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] hover:bg-[#462A1D] inline-flex items-center gap-2 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{strings.startSharingBtn}</span>
              </button>

              {shareSession.active && (
                <button
                  type="button"
                  onClick={handleStopSharing}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-rose-700 text-white hover:bg-rose-800 inline-flex items-center gap-2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{strings.stopSharingBtn}</span>
                </button>
              )}
            </div>

            {shareFeedback && (
              <p className="text-xs text-[#854E25] font-medium">
                {shareFeedback}
              </p>
            )}

            {shareSession.active && shareSession.lastShareMessage && (
              <div className="p-4 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] space-y-3">
                <div className="text-xs font-semibold text-[#2A1810]">
                  Active Check-In Payload (Expires{' '}
                  {shareSession.expiresAtIso
                    ? new Date(shareSession.expiresAtIso).toLocaleTimeString('en-IN')
                    : 'on stop'}
                  )
                </div>
                <pre className="text-[11px] font-mono text-[#462A1D] whitespace-pre-wrap leading-relaxed">
                  {shareSession.lastShareMessage}
                </pre>
                <div className="flex flex-wrap gap-2">
                  {trustedContacts.map((c) => (
                    <a
                      key={c.id}
                      href={`sms:${sanitizeDialNumber(c.phone)}?body=${encodeURIComponent(shareSession.lastShareMessage || '')}`}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] hover:bg-[#EFE4D4]"
                    >
                      Open SMS to {c.name}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: OFFLINE EMERGENCY GUIDE */}
      {activeTab === 'offline_guide' && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-950 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 max-w-3xl">
              <p className="font-semibold">
                {VERIFIED_TN_EMERGENCY_DOSSIER.connectivityDisclaimer}
              </p>
              <p className="font-mono text-rose-800">
                Last Verified Snapshot:{' '}
                {new Date(VERIFIED_TN_EMERGENCY_DOSSIER.lastUpdatedIso).toUTCString()}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenOfflineHub}
              className="px-3.5 py-2 rounded-lg bg-rose-800 text-white font-semibold cursor-pointer shrink-0"
            >
              Open Full Offline Vault
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {VERIFIED_TN_EMERGENCY_DOSSIER.contacts.map((c) => (
              <div
                key={c.id}
                className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#854E25] capitalize">
                      {c.category}
                    </span>
                    <span className="font-mono text-xl font-bold text-rose-700 tabular-nums">
                      {c.number}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#2A1810]">
                    {c.serviceName}
                  </h3>
                  <p className="text-xs text-[#6B4E3D]">{c.scope}</p>
                </div>
                <div className="pt-3 border-t border-[#E8DAC8] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#7A5E4B]">
                    {c.verifiedSource}
                  </span>
                  <a
                    href={`tel:${c.number}`}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2A1810] hover:bg-[#462A1D] text-[#FFFDF8] inline-flex items-center gap-1 shrink-0"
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
                className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-2.5"
              >
                <h3 className="font-display text-base font-semibold text-[#2A1810]">
                  {pb.title}
                </h3>
                <p className="text-xs text-[#854E25] font-medium">
                  Regions: {pb.applicableRegions.join(' · ')}
                </p>
                <ul className="space-y-1.5 text-xs text-[#462A1D] list-disc ps-4">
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

      {/* MANDATORY EXPLICIT SOS CONFIRMATION DIALOG */}
      {showSosModal && (
        <ModalShell
          onClose={() => {
            setShowSosModal(false);
            setSosStepConfirmed(false);
          }}
          labelledBy="sos-confirm-title"
          backdropClassName="bg-[#1E120C]/75"
        >
          <div className="w-full max-w-lg bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-6 h-6 text-rose-700 shrink-0" />
                <h2
                  id="sos-confirm-title"
                  className="font-display text-xl font-semibold text-[#2A1810]"
                >
                  Confirm Emergency Assistance
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close SOS dialog"
                onClick={() => {
                  setShowSosModal(false);
                  setSosStepConfirmed(false);
                }}
                className="p-1.5 rounded-lg text-[#7A5E4B] hover:bg-[#FAF4EB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#462A1D] leading-relaxed">
              TourX AI never automatically dials emergency numbers or messages your
              contacts without deliberate confirmation. Review the details below and
              authorize an action.
            </p>

            {isOfflineEffective && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                Internet offline: Share links require carrier SMS/voice signal or
                data to transmit. Direct emergency dialing (`112`/`108`) uses your
                device cellular radio if signal exists.
              </div>
            )}

            {locationPermission !== 'granted' && (
              <div className="p-3 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] text-xs text-[#2A1810] flex items-center justify-between gap-2">
                <span>
                  Device GPS is not active ({locationPermission}). Using{' '}
                  {selectedDestination?.name.split(' (')[0]} hub coordinate.
                </span>
                <button
                  type="button"
                  onClick={handleRequestGpsLocation}
                  className="px-2.5 py-1 rounded bg-[#2A1810] text-[#FFFDF8] font-semibold cursor-pointer shrink-0"
                >
                  Enable GPS
                </button>
              </div>
            )}

            <label className="block text-xs">
              <span className="font-semibold text-[#462A1D]">
                Optional Note for Responder / Contact:
              </span>
              <input
                type="text"
                value={sosCustomNote}
                onChange={(e) => setSosCustomNote(e.target.value)}
                placeholder="e.g., Flat tire near highway junction, safe but need assistance..."
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#DFCEB8] bg-[#FFFDF8] text-[#2A1810]"
              />
            </label>

            <pre className="p-3 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] text-[11px] font-mono text-[#2A1810] whitespace-pre-wrap">
              {sosPreviewPayload.bodyText}
            </pre>

            {!sosStepConfirmed ? (
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E8DAC8]">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSosModal(false);
                      setSosStepConfirmed(false);
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#FAF4EB] border border-[#DFCEB8] text-[#462A1D] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => setSosStepConfirmed(true)}
                    className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-rose-700 text-white hover:bg-rose-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>I Confirm — Unlock Call & Share Controls</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pt-2 border-t border-[#E8DAC8]">
                  <div className="text-xs font-semibold text-[#1F5E3B] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirmed by user — select an action below:</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { num: '112', label: 'ERSS 112' },
                      { num: '108', label: 'Ambulance 108' },
                      { num: '100', label: 'Police 100' },
                      { num: '1091', label: 'Women 1091' },
                    ].map((item) => (
                      <a
                        key={item.num}
                        href={`tel:${item.num}`}
                        className="px-3 py-2.5 rounded-xl text-xs font-semibold bg-rose-700 text-white hover:bg-rose-800 text-center inline-flex items-center justify-center gap-1.5"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>{item.label}</span>
                      </a>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSystemShareSos}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#2A1810] hover:bg-[#462A1D] text-[#FFFDF8] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share with Trusted Contacts</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopySosMessage}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FAF4EB] border border-[#DFCEB8] text-[#2A1810] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedPayload ? (
                        <Check className="w-3.5 h-3.5 text-[#1F5E3B]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedPayload ? 'Copied' : 'Copy Details'}</span>
                    </button>
                    {trustedContacts.map((c) => (
                      <a
                        key={c.id}
                        href={`sms:${sanitizeDialNumber(c.phone)}?body=${encodeURIComponent(sosPreviewPayload.bodyText)}`}
                        className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810]"
                      >
                        SMS {c.name}
                      </a>
                    ))}
                  </div>

                {sosActionFeedback && (
                  <p className="text-xs text-[#854E25] font-medium">
                    {sosActionFeedback}
                  </p>
                )}
              </div>
            )}
          </div>
        </ModalShell>
      )}
    </section>
  );
};
