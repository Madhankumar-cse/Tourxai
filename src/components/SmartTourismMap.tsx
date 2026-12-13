/// <reference types="@types/google.maps" />
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Box,
  Check,
  CloudRain,
  Compass,
  ExternalLink,
  Layers,
  LocateFixed,
  MapPin,
  Minus,
  Mountain,
  Navigation,
  Plus,
  RefreshCw,
  RotateCcw,
  Route as RouteIcon,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BalancingRecommendation,
  Destination,
  TripPreferences,
  WeatherBatchResponse,
} from '../types/tourism';
import { getWeatherStrings } from '../i18n/weatherTranslations';
import { formatObservedTimeIST } from '../utils/weatherClient';
import {
  SupportedLanguageCode,
  localizeCategory,
  localizeDemandLevel,
} from '../i18n/translations';
import { getMapStrings } from '../i18n/mapTranslations';
import {
  ComputedRouteSummary,
  MAP_CATEGORY_OPTIONS,
  MapCategoryFilter,
  RouteTravelMode,
  TAMIL_NADU_CENTER,
  TAMIL_NADU_DEFAULT_ZOOM,
  clusterDestinationsForZoom,
  computeRouteWithFallback,
  filterMapDestinations,
  formatRouteDistanceKm,
  formatRouteDurationSeconds,
  getCoordinateVerificationMeta,
  getMapBalancingAlternatives,
  matchesMapCategory,
  parseGoogleDurationSeconds,
} from '../domain/map-explorer';
import {
  detectWebGLSupport,
  findOotyHub,
  getApproximateElevationLabel,
} from '../domain/map-3d';
import { ResilientImage } from './ResilientImage';
import { DestinationExperience3DModal } from './DestinationExperience3DModal';

const LazyTamilNadu3DMapCanvas = lazy(() =>
  import('../three/TamilNadu3DMapCanvas').then((m) => ({
    default: m.TamilNadu3DMapCanvas,
  }))
);

const LazyMapLibre3DTerrainCanvas = lazy(() =>
  import('../three/MapLibre3DTerrainCanvas').then((m) => ({
    default: m.MapLibre3DTerrainCanvas,
  }))
);

interface SmartTourismMapProps {
  destinations: Destination[];
  preferences: TripPreferences;
  selectedLanguage: SupportedLanguageCode;
  initialFocusDestinationId?: string | null;
  weatherData?: WeatherBatchResponse | null;
  onToggleDestinationInTrip: (id: string) => void;
  onReplaceDestinationInTrip: (oldId: string, newId: string) => void;
  onApplyRouteToTrip: (orderedIds: string[]) => void;
  onSaveSyncedRouteItinerary: (orderedIds: string[]) => Promise<void>;
  onOpenHeritageStory?: (destId: string) => void;
  onOpenInExplorer?: (destId: string) => void;
}

type MapEngineMode = '3d-terrain' | '3d-maplibre' | '2d-google';

interface ZoomRequestCommand {
  nonce: number;
  delta?: number;
  zoom?: number;
  center?: { lat: number; lng: number };
}

const ENV_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '') as string;

function dispatchQuotaWarningIfMatched(errOrStatus: unknown): void {
  const text = String(errOrStatus || '');
  if (
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceededError') ||
    text.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

const MapViewportController: React.FC<{
  focusDestination: Destination | null;
  fitTrigger: number;
  resetTrigger: number;
  zoomRequest: ZoomRequestCommand | null;
  visibleDestinations: Destination[];
}> = ({
  focusDestination,
  fitTrigger,
  resetTrigger,
  zoomRequest,
  visibleDestinations,
}) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !focusDestination) return;
    map.panTo(focusDestination.coordinates);
    const currentZoom = map.getZoom();
    if (typeof currentZoom === 'number' && currentZoom < 9) {
      map.setZoom(9);
    }
  }, [map, focusDestination]);

  useEffect(() => {
    if (!map || fitTrigger === 0 || visibleDestinations.length === 0) return;
    if (typeof google === 'undefined' || !google.maps?.LatLngBounds) return;
    const bounds = new google.maps.LatLngBounds();
    visibleDestinations.forEach((d) => bounds.extend(d.coordinates));
    map.fitBounds(bounds, 48);
  }, [map, fitTrigger, visibleDestinations]);

  useEffect(() => {
    if (!map || resetTrigger === 0) return;
    map.panTo(TAMIL_NADU_CENTER);
    map.setZoom(TAMIL_NADU_DEFAULT_ZOOM);
  }, [map, resetTrigger]);

  useEffect(() => {
    if (!map || !zoomRequest) return;
    if (zoomRequest.center) {
      map.panTo(zoomRequest.center);
    }
    const currentZoom = map.getZoom() ?? TAMIL_NADU_DEFAULT_ZOOM;
    const nextZoom =
      typeof zoomRequest.zoom === 'number'
        ? zoomRequest.zoom
        : currentZoom + (zoomRequest.delta ?? 0);
    map.setZoom(Math.max(5, Math.min(16, nextZoom)));
  }, [map, zoomRequest]);

  return null;
};

const MapRouteController: React.FC<{
  stops: Destination[];
  travelMode: RouteTravelMode;
  recomputeNonce: number;
  consumeForceRetry: () => boolean;
  onRouteStateChange: (state: {
    loading: boolean;
    error: string | null;
    summary: ComputedRouteSummary | null;
  }) => void;
}> = ({
  stops,
  travelMode,
  recomputeNonce,
  consumeForceRetry,
  onRouteStateChange,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  const clearPolylines = useCallback(() => {
    polylinesRef.current.forEach((line) => line.setMap(null));
    polylinesRef.current = [];
  }, []);

  useEffect(() => {
    clearPolylines();

    if (stops.length < 2) {
      onRouteStateChange({ loading: false, error: null, summary: null });
      return;
    }

    if (!map) return;

    let cancelled = false;
    const shouldForceRetry = consumeForceRetry();
    onRouteStateChange({ loading: true, error: null, summary: null });

    const run = async () => {
      const result = await computeRouteWithFallback({
        stops,
        travelMode,
        forceRetry: shouldForceRetry,
        onQuotaExceeded: () => dispatchQuotaWarningIfMatched('RESOURCE_EXHAUSTED'),
        tryJsSdkRoute: async () => {
          const routeClass = (
            routesLib as unknown as {
              Route?: {
                computeRoutes?: (req: unknown) => Promise<{ routes?: any[] }>;
              };
            }
          )?.Route;

          if (!routeClass || typeof routeClass.computeRoutes !== 'function') {
            return null;
          }

          const sdkMode =
            travelMode === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'DRIVING';
          const request: Record<string, unknown> = {
            origin: stops[0].coordinates,
            destination: stops[stops.length - 1].coordinates,
            travelMode: sdkMode,
            fields: [
              'path',
              'distanceMeters',
              'durationMillis',
              'viewport',
              'legs',
            ],
          };

          if (stops.length > 2) {
            request.intermediates = stops.slice(1, -1).map((stop) => ({
              location: stop.coordinates,
            }));
          }

          const sdkResult = await routeClass.computeRoutes(request);
          if (cancelled) return null;

          const primaryRoute = sdkResult?.routes?.[0];
          if (!primaryRoute) {
            throw new Error('No drivable route found between selected stops.');
          }

          if (typeof primaryRoute.createPolylines === 'function') {
            const newPolylines: google.maps.Polyline[] =
              primaryRoute.createPolylines();
            newPolylines.forEach((poly) => {
              poly.setOptions({
                strokeColor: '#A46434',
                strokeOpacity: 0.94,
                strokeWeight: 5,
              });
              poly.setMap(map);
            });
            polylinesRef.current = newPolylines;
          }

          if (primaryRoute.viewport) {
            map.fitBounds(primaryRoute.viewport, 56);
          }

          const totalSecs =
            parseGoogleDurationSeconds(primaryRoute.durationMillis) ?? 0;
          const legs = stops.slice(0, -1).map((stop, idx) => {
            const leg = primaryRoute.legs?.[idx];
            return {
              fromName: stop.name.split(' (')[0],
              toName: stops[idx + 1].name.split(' (')[0],
              distanceMeters: leg?.distanceMeters ?? 0,
              durationSeconds:
                parseGoogleDurationSeconds(leg?.durationMillis) ?? 0,
            };
          });

          return {
            providerLabel: 'Google Routes API',
            isFallbackEstimate: false,
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationSeconds: totalSecs,
            legs,
          } satisfies ComputedRouteSummary;
        },
      });

      if (cancelled) return;

      if (result.usedFallback) {
        clearPolylines();
      } else if (
        result.summary?.encodedPolyline &&
        geometryLib?.encoding?.decodePath
      ) {
        const path = geometryLib.encoding.decodePath(
          result.summary.encodedPolyline
        );
        const line = new google.maps.Polyline({
          path,
          geodesic: true,
          strokeColor: '#A46434',
          strokeOpacity: 0.94,
          strokeWeight: 5,
          map,
        });
        polylinesRef.current = [line];

        const bounds = new google.maps.LatLngBounds();
        path.forEach((pt: google.maps.LatLng) => bounds.extend(pt));
        map.fitBounds(bounds, 56);
      }

      onRouteStateChange({
        loading: false,
        error: result.error,
        summary: result.summary,
      });
    };

    run();

    return () => {
      cancelled = true;
      clearPolylines();
    };
  }, [
    stops,
    travelMode,
    recomputeNonce,
    consumeForceRetry,
    map,
    routesLib,
    geometryLib,
    clearPolylines,
    onRouteStateChange,
  ]);

  return null;
};

const ApiStatusOverlay: React.FC<{
  loadingLabel: string;
  errorTitle: string;
  errorDesc: string;
  retryLabel: string;
  switchTo3DLabel: string;
  onRetry: () => void;
  onSwitchTo3D: () => void;
}> = ({
  loadingLabel,
  errorTitle,
  errorDesc,
  retryLabel,
  switchTo3DLabel,
  onRetry,
  onSwitchTo3D,
}) => {
  const status = useApiLoadingStatus();

  if (
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#FAF4EB]/95 p-6 text-center">
        <AlertTriangle className="w-8 h-8 text-[#A46434] mb-2" />
        <p className="font-display text-base font-semibold text-[#2A1810]">
          {errorTitle}
        </p>
        <p className="text-xs text-[#6B4E3D] mt-1 max-w-md">{errorDesc}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onSwitchTo3D}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#A46434] text-white rounded-lg hover:bg-[#854E25] cursor-pointer"
          >
            <Mountain className="w-3.5 h-3.5" />
            <span>{switchTo3DLabel}</span>
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{retryLabel}</span>
          </button>
        </div>
      </div>
    );
  }

  if (status === APILoadingStatus.LOADING || status === APILoadingStatus.NOT_LOADED) {
    return (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#FAF4EB]/85 backdrop-blur-[1px] text-[#6B4E3D] pointer-events-none">
        <Compass className="w-7 h-7 text-[#A46434] animate-spin mb-2" />
        <p className="text-xs font-medium">{loadingLabel}</p>
      </div>
    );
  }

  return null;
};

export const SmartTourismMap: React.FC<SmartTourismMapProps> = ({
  destinations,
  preferences,
  selectedLanguage,
  initialFocusDestinationId,
  weatherData,
  onToggleDestinationInTrip,
  onReplaceDestinationInTrip,
  onApplyRouteToTrip,
  onSaveSyncedRouteItinerary,
  onOpenHeritageStory,
  onOpenInExplorer,
}) => {
  const m = getMapStrings(selectedLanguage);
  const w = getWeatherStrings(selectedLanguage);

  const [mapsApiKey, setMapsApiKey] = useState<string>(ENV_MAPS_KEY);
  const [mapId, setMapId] = useState<string>('DEMO_MAP_ID');
  const [configLoaded, setConfigLoaded] = useState<boolean>(
    Boolean(ENV_MAPS_KEY)
  );
  const [configError, setConfigError] = useState<string | null>(null);
  const [providerKeyNonce, setProviderKeyNonce] = useState(0);

  const [categoryFilter, setCategoryFilter] = useState<MapCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectorTab, setInspectorTab] = useState<'inspector' | 'route'>(
    'inspector'
  );

  const [selectedDestId, setSelectedDestId] = useState<string>(
    () => initialFocusDestinationId || destinations[0]?.id || 'mamallapuram'
  );
  const [openInfoWindowId, setOpenInfoWindowId] = useState<string | null>(
    () => initialFocusDestinationId || null
  );

  const [selectedRouteIds, setSelectedRouteIds] = useState<string[]>(() => {
    const initial = preferences.selectedDestinationIds || [];
    return initial.length >= 2 ? initial.slice(0, 8) : ['mamallapuram', 'thanjavur'];
  });
  const [routeTravelMode, setRouteTravelMode] =
    useState<RouteTravelMode>('DRIVE');
  const [routeRecomputeNonce, setRouteRecomputeNonce] = useState(0);
  const forceRetryRef = useRef(false);
  const consumeForceRetry = useCallback(() => {
    const shouldRetry = forceRetryRef.current;
    forceRetryRef.current = false;
    return shouldRetry;
  }, []);
  const handleRetryLiveRoute = useCallback(() => {
    forceRetryRef.current = true;
    setRouteRecomputeNonce((n) => n + 1);
  }, []);
  const [routeState, setRouteState] = useState<{
    loading: boolean;
    error: string | null;
    summary: ComputedRouteSummary | null;
  }>({ loading: false, error: null, summary: null });

  const webglSupport = useMemo(() => detectWebGLSupport(), []);
  const [engineMode, setEngineMode] = useState<MapEngineMode>(() =>
    webglSupport.supported ? '3d-terrain' : '2d-google'
  );
  const [showBalancingArcs, setShowBalancingArcs] = useState<boolean>(true);
  const [weatherLayerEnabled, setWeatherLayerEnabled] = useState<boolean>(true);
  const [isExperienceModalOpen, setIsExperienceModalOpen] =
    useState<boolean>(false);

  const [fitTrigger, setFitTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [mapZoom, setMapZoom] = useState<number>(TAMIL_NADU_DEFAULT_ZOOM);
  const [zoomRequest, setZoomRequest] = useState<ZoomRequestCommand | null>(
    null
  );
  const [saveToast, setSaveToast] = useState(false);

  // Plain object ref dictionary (avoids shadowing JS Map)
  const markerInstancesRef = useRef<
    Record<string, google.maps.marker.AdvancedMarkerElement | null>
  >({});

  const loadMapsConfig = useCallback(async () => {
    if (ENV_MAPS_KEY) {
      setMapsApiKey(ENV_MAPS_KEY);
      setConfigLoaded(true);
      setConfigError(null);
      return;
    }
    setConfigError(null);
    try {
      const res = await fetch('/api/maps/config');
      if (!res.ok) {
        throw new Error('Failed to load map provider configuration.');
      }
      const data = (await res.json()) as {
        configured?: boolean;
        apiKey?: string | null;
        mapId?: string;
      };
      if (data.mapId) setMapId(data.mapId);
      if (data.configured && data.apiKey) {
        setMapsApiKey(data.apiKey);
      } else {
        setConfigError(m.mapConfigErrorDesc);
      }
    } catch (err) {
      setConfigError(
        err instanceof Error ? err.message : m.mapConfigErrorDesc
      );
    } finally {
      setConfigLoaded(true);
    }
  }, [m.mapConfigErrorDesc]);

  useEffect(() => {
    loadMapsConfig();
  }, [loadMapsConfig]);

  useEffect(() => {
    if (initialFocusDestinationId) {
      setSelectedDestId(initialFocusDestinationId);
      setOpenInfoWindowId(initialFocusDestinationId);
    }
  }, [initialFocusDestinationId]);

  const categoryCounts = useMemo(() => {
    const counts: Record<MapCategoryFilter, number> = {
      all: destinations.length,
      unesco_heritage: 0,
      historical_places: 0,
      spiritual: 0,
      nature_wildlife: 0,
      beaches: 0,
      adventure: 0,
      hidden_gems: 0,
      popular: 0,
    };
    for (const dest of destinations) {
      for (const cat of MAP_CATEGORY_OPTIONS) {
        if (cat !== 'all' && matchesMapCategory(dest, cat)) {
          counts[cat]++;
        }
      }
    }
    return counts;
  }, [destinations]);

  const filteredDestinations = useMemo(
    () => filterMapDestinations(destinations, categoryFilter, searchQuery),
    [destinations, categoryFilter, searchQuery]
  );

  const clusteredMarkers = useMemo(
    () =>
      clusterDestinationsForZoom(
        filteredDestinations,
        mapZoom,
        selectedRouteIds,
        selectedDestId
      ),
    [filteredDestinations, mapZoom, selectedRouteIds, selectedDestId]
  );

  // If filtering hides the previously active pin, cleanly focus the first matching pin
  useEffect(() => {
    if (filteredDestinations.length === 0) return;
    if (!filteredDestinations.some((d) => d.id === selectedDestId)) {
      setSelectedDestId(filteredDestinations[0].id);
      setOpenInfoWindowId(null);
    }
  }, [filteredDestinations, selectedDestId]);

  const selectedDestination = useMemo(
    () =>
      filteredDestinations.find((d) => d.id === selectedDestId) ||
      filteredDestinations[0] ||
      destinations.find((d) => d.id === selectedDestId) ||
      destinations[0],
    [destinations, filteredDestinations, selectedDestId]
  );

  const selectedDestWeather = useMemo(
    () =>
      selectedDestination && weatherData
        ? weatherData.reportsByDestId[selectedDestination.id] || null
        : null,
    [selectedDestination, weatherData]
  );

  const balancingAlternatives: BalancingRecommendation[] = useMemo(() => {
    if (!selectedDestination) return [];
    return getMapBalancingAlternatives(selectedDestination, destinations);
  }, [selectedDestination, destinations]);

  const routeStops = useMemo(
    () =>
      selectedRouteIds
        .map((id) => destinations.find((d) => d.id === id))
        .filter((d): d is Destination => Boolean(d)),
    [selectedRouteIds, destinations]
  );

  const routeOrderLookup = useMemo(() => {
    const record: Record<string, number> = {};
    selectedRouteIds.forEach((id, idx) => {
      record[id] = idx + 1;
    });
    return record;
  }, [selectedRouteIds]);

  const ootyHub = useMemo(() => findOotyHub(destinations), [destinations]);

  // Route calculations in 3D modes use Google Routes API with deterministic Haversine fallback
  useEffect(() => {
    if (engineMode === '2d-google') return;

    if (routeStops.length < 2) {
      setRouteState({ loading: false, error: null, summary: null });
      return;
    }

    let cancelled = false;
    const shouldForceRetry = consumeForceRetry();
    setRouteState({ loading: true, error: null, summary: null });

    const compute3DRoute = async () => {
      const result = await computeRouteWithFallback({
        stops: routeStops,
        travelMode: routeTravelMode,
        forceRetry: shouldForceRetry,
        onQuotaExceeded: () => dispatchQuotaWarningIfMatched('RESOURCE_EXHAUSTED'),
      });

      if (cancelled) return;
      setRouteState({
        loading: false,
        error: result.error,
        summary: result.summary,
      });
    };

    compute3DRoute();

    return () => {
      cancelled = true;
    };
  }, [
    engineMode,
    routeStops,
    routeTravelMode,
    routeRecomputeNonce,
    consumeForceRetry,
  ]);

  const handleToggleRouteStop = (id: string) => {
    setSelectedRouteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 10)
    );
  };

  const handleMoveRouteStop = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= selectedRouteIds.length) return;
    setSelectedRouteIds((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSaveRoute = async () => {
    if (selectedRouteIds.length === 0) return;
    setSaveError(null);
    try {
      await onSaveSyncedRouteItinerary(selectedRouteIds);
      setSaveToast(true);
      setTimeout(() => setSaveToast(false), 3500);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Unable to save route itinerary.'
      );
    }
  };

  const handleSelectMarker = (destId: string) => {
    setSelectedDestId(destId);
    setOpenInfoWindowId(destId);
    const chosen = destinations.find((d) => d.id === destId);
    if (chosen?.typicalDemandLevel === 'High') {
      setShowBalancingArcs(true);
    }
  };

  const isSelectedInItinerary = Boolean(
    selectedDestination &&
      (preferences.selectedDestinationIds || []).includes(selectedDestination.id)
  );
  const isSelectedInRoute = Boolean(
    selectedDestination && selectedRouteIds.includes(selectedDestination.id)
  );

  const selectedCoordMeta = useMemo(
    () =>
      selectedDestination
        ? getCoordinateVerificationMeta(selectedDestination)
        : null,
    [selectedDestination]
  );

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#DFCEB8]">
        <div>
          <p className="text-xs font-semibold text-[#854E25] mb-1.5">
            {m.mapKicker}
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1810] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {m.mapTitle}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#6B4E3D] max-w-3xl leading-relaxed">
            {m.mapSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* 3D / 2D Map Engine Switcher */}
          <div
            className="inline-flex items-center p-1 bg-[#E8DAC8]/70 rounded-lg border border-[#DFCEB8]"
            role="tablist"
            aria-label="Map rendering engine"
          >
            <button
              type="button"
              role="tab"
              aria-selected={engineMode === '3d-terrain'}
              disabled={!webglSupport.supported}
              onClick={() => setEngineMode('3d-terrain')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-45 ${
                engineMode === '3d-terrain'
                  ? 'bg-[#2A1810] text-white shadow-xs'
                  : 'text-[#6B4E3D] hover:text-[#2A1810]'
              }`}
            >
              <Mountain className="w-3.5 h-3.5 shrink-0" />
              <span>3D Relief</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={engineMode === '3d-maplibre'}
              disabled={!webglSupport.supported}
              onClick={() => setEngineMode('3d-maplibre')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-45 ${
                engineMode === '3d-maplibre'
                  ? 'bg-[#2A1810] text-white shadow-xs'
                  : 'text-[#6B4E3D] hover:text-[#2A1810]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>3D Vector</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={engineMode === '2d-google'}
              onClick={() => setEngineMode('2d-google')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                engineMode === '2d-google'
                  ? 'bg-[#2A1810] text-white shadow-xs'
                  : 'text-[#6B4E3D] hover:text-[#2A1810]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>2D Google</span>
            </button>
          </div>

          {engineMode === '2d-google' && (
            <>
              <button
                type="button"
                onClick={() => setFitTrigger((c) => c + 1)}
                disabled={filteredDestinations.length === 0}
                className="px-3 py-2 text-xs font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] rounded-lg hover:bg-[#FAF4EB] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5 text-[#A46434]" />
                <span>{m.fitAllPinsBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setResetTrigger((c) => c + 1)}
                className="px-3 py-2 text-xs font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] rounded-lg hover:bg-[#FAF4EB] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#A46434]" />
                <span>{m.resetViewBtn}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!webglSupport.supported && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#A46434] shrink-0" />
          <span>
            WebGL 3D acceleration is unavailable in this browser context. TourX
            AI has automatically enabled the 2D Google Maps fallback mode.
          </span>
        </div>
      )}

      {/* Category Filter Buttons & Search */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Destination map categories"
          >
            {MAP_CATEGORY_OPTIONS.map((cat) => {
              const isActive = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#2A1810] text-white border-[#2A1810]'
                      : 'bg-[#FFFDF8] text-[#6B4E3D] border-[#DFCEB8] hover:bg-[#FAF4EB] hover:text-[#2A1810]'
                  }`}
                >
                  {m.categories[cat]}{' '}
                  <span
                    className={`font-mono tabular-nums ${
                      isActive ? 'text-[#E5A93C]' : 'text-[#8E6F5B]'
                    }`}
                  >
                    ({categoryCounts[cat]})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 shrink-0 flex items-center">
            <label htmlFor="map-dest-search" className="sr-only">
              {m.searchPlaceholder}
            </label>
            <Search className="w-4 h-4 text-[#8E6F5B] absolute start-3 pointer-events-none" />
            <input
              id="map-dest-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={m.searchPlaceholder}
              className="w-full ps-9 pe-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810] placeholder:text-[#8E6F5B] focus:outline-none focus:ring-2 focus:ring-[#A46434]"
            />
          </div>
        </div>

        {/* Accessible Non-Hue-Only Map Legend & Ooty Balancing Spotlight */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B4E3D]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-[#A46434] text-white text-[9px] font-bold inline-flex items-center justify-center">
                ★
              </span>
              <span>Hidden Gem ({categoryCounts.hidden_gems})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-rose-700 text-white text-[9px] font-bold inline-flex items-center justify-center">
                H
              </span>
              <span>Popular Hub ({categoryCounts.popular})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-[#2A1810] text-white text-[9px] font-bold inline-flex items-center justify-center">
                1
              </span>
              <span>Active Route Stop</span>
            </span>
            <span className="text-[#8E6F5B]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums text-[#7A5E4B]">
              Showing {filteredDestinations.length} / {destinations.length} verified pins
            </span>
          </div>

          {ootyHub && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setSearchQuery('');
                handleSelectMarker(ootyHub.id);
                setShowBalancingArcs(true);
                setInspectorTab('inspector');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#FAF4EB] border border-[#A46434]/50 text-[#2A1810] rounded-lg hover:bg-[#E8DAC8]/60 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#A46434] shrink-0" />
              <span>Spotlight Ooty Balancing</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 12-Column Responsive Geospatial Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT (7 cols): Interactive 3D / 2D Geospatial Viewport */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative w-full h-[440px] sm:h-[520px] lg:h-[640px] rounded-2xl overflow-hidden border border-[#DFCEB8] bg-[#EFE6D8]">
            {engineMode === '3d-terrain' ? (
              <Suspense
                fallback={
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[#6B4E3D] bg-[#FAF4EB]">
                    <Compass className="w-8 h-8 text-[#A46434] animate-spin mb-2" />
                    <p className="text-sm font-medium">
                      Loading 3D Tamil Nadu Terrain Relief...
                    </p>
                  </div>
                }
              >
                <LazyTamilNadu3DMapCanvas
                  destinations={destinations}
                  visibleDestinations={filteredDestinations}
                  selectedDestination={selectedDestination || null}
                  routeStops={routeStops}
                  balancingAlternatives={balancingAlternatives}
                  showBalancingArcs={showBalancingArcs}
                  onToggleBalancingArcs={() =>
                    setShowBalancingArcs((prev) => !prev)
                  }
                  weatherLayerEnabled={weatherLayerEnabled}
                  weatherByDestId={weatherData?.reportsByDestId}
                  onToggleWeatherLayer={() =>
                    setWeatherLayerEnabled((prev) => !prev)
                  }
                  filterKey={categoryFilter}
                  onSelectDestination={handleSelectMarker}
                  onFallbackTo2D={() => setEngineMode('2d-google')}
                  labels={{
                    playRoute: 'Animate Route',
                    pauseRoute: 'Pause',
                    resetCamera: 'Reset View',
                    overviewPreset: 'Overview',
                    nilgirisPreset: 'Nilgiris',
                    coastPreset: 'Coast',
                    topDownPreset: 'Top-Down',
                    balancingArcsLabel: 'Balancing Arcs',
                    weatherLayerLabel: w.weatherLayerToggleLabel,
                    switch2DFallback: '2D Google Fallback',
                    webglErrorTitle: '3D WebGL Unavailable',
                    webglErrorDesc:
                      'Your browser context could not initialize 3D relief rendering. Switch cleanly to 2D Google Maps.',
                    hideControls: 'Controls',
                    showControls: 'Controls',
                  }}
                />
              </Suspense>
            ) : engineMode === '3d-maplibre' ? (
              <Suspense
                fallback={
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[#6B4E3D] bg-[#FAF4EB]">
                    <Compass className="w-8 h-8 text-[#A46434] animate-spin mb-2" />
                    <p className="text-sm font-medium">
                      Loading 3D Vector Extrusion Engine...
                    </p>
                  </div>
                }
              >
                <LazyMapLibre3DTerrainCanvas
                  visibleDestinations={filteredDestinations}
                  selectedDestination={selectedDestination || null}
                  routeStops={routeStops}
                  balancingAlternatives={balancingAlternatives}
                  showBalancingArcs={showBalancingArcs}
                  onSelectDestination={handleSelectMarker}
                  onSwitchToThreeRelief={() => setEngineMode('3d-terrain')}
                  onFallbackTo2D={() => setEngineMode('2d-google')}
                />
              </Suspense>
            ) : !configLoaded ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[#6B4E3D] bg-[#FAF4EB]">
                <Compass className="w-8 h-8 text-[#A46434] animate-spin mb-2" />
                <p className="text-sm font-medium">{m.loadingMapText}</p>
              </div>
            ) : !mapsApiKey || configError ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#FFFDF8]">
                <AlertTriangle className="w-9 h-9 text-[#A46434] mb-3" />
                <h2 className="font-display text-lg font-semibold text-[#2A1810]">
                  {m.mapConfigErrorTitle}
                </h2>
                <p className="text-xs text-[#6B4E3D] mt-2 max-w-md leading-relaxed">
                  {configError || m.mapConfigErrorDesc}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEngineMode('3d-terrain')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#A46434] text-white rounded-lg hover:bg-[#854E25] cursor-pointer"
                  >
                    <Mountain className="w-3.5 h-3.5" />
                    <span>{m.switchTo3DReliefBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfigLoaded(false);
                      loadMapsConfig();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{m.retryBtn}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <APIProvider
                  key={`maps-provider-${providerKeyNonce}`}
                  apiKey={mapsApiKey}
                  libraries={['marker', 'routes', 'geometry']}
                  language={selectedLanguage}
                  region="IN"
                >
                  <GoogleMap
                    defaultCenter={TAMIL_NADU_CENTER}
                    defaultZoom={TAMIL_NADU_DEFAULT_ZOOM}
                    mapId={mapId}
                    gestureHandling="greedy"
                    mapTypeControl={true}
                    fullscreenControl={true}
                    streetViewControl={false}
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    style={{ width: '100%', height: '100%' }}
                    onZoomChanged={(e) => {
                      const z = e.map.getZoom();
                      if (typeof z === 'number') setMapZoom(z);
                    }}
                    onClick={() => setOpenInfoWindowId(null)}
                  >
                    <ApiStatusOverlay
                      loadingLabel={m.loadingMapText}
                      errorTitle={m.mapConfigErrorTitle}
                      errorDesc={m.mapConfigErrorDesc}
                      retryLabel={m.retryBtn}
                      switchTo3DLabel={m.switchTo3DReliefBtn}
                      onRetry={() => setProviderKeyNonce((n) => n + 1)}
                      onSwitchTo3D={() => setEngineMode('3d-terrain')}
                    />

                    <MapViewportController
                      focusDestination={
                        openInfoWindowId
                          ? destinations.find((d) => d.id === openInfoWindowId) ||
                            null
                          : null
                      }
                      fitTrigger={fitTrigger}
                      resetTrigger={resetTrigger}
                      zoomRequest={zoomRequest}
                      visibleDestinations={filteredDestinations}
                    />

                    <MapRouteController
                      stops={routeStops}
                      travelMode={routeTravelMode}
                      recomputeNonce={routeRecomputeNonce}
                      consumeForceRetry={consumeForceRetry}
                      onRouteStateChange={setRouteState}
                    />

                    {clusteredMarkers.map((cluster) => {
                      if (cluster.isCluster) {
                        return (
                          <AdvancedMarker
                            key={cluster.id}
                            position={cluster.center}
                            title={`${cluster.destinations.length} destinations: ${cluster.destinations
                              .map((d) => d.name.split(' (')[0])
                              .join(', ')}`}
                            zIndex={20}
                            onClick={() => {
                              setOpenInfoWindowId(null);
                              setZoomRequest({
                                nonce: Date.now(),
                                center: cluster.center,
                                zoom: Math.min(12, Math.max(9, Math.round(mapZoom) + 2)),
                              });
                            }}
                          >
                            <div
                              aria-label={`${cluster.destinations.length} nearby destinations. ${m.clusterExpandHint}`}
                              className="w-9 h-9 rounded-full bg-[#2A1810] text-[#FFFDF8] border-2 border-[#E5A93C] shadow-lg flex items-center justify-center font-mono text-xs font-bold cursor-pointer hover:scale-110 transition-transform"
                            >
                              {cluster.destinations.length}
                            </div>
                          </AdvancedMarker>
                        );
                      }

                      const dest = cluster.primaryDestination;
                      const isSelected = selectedDestination?.id === dest.id;
                      const routeOrder = routeOrderLookup[dest.id];
                      const isPopular = dest.typicalDemandLevel === 'High';
                      const badgeBg = routeOrder
                        ? 'bg-[#2A1810] text-white border-[#E5A93C]'
                        : dest.isHiddenGem
                        ? 'bg-[#A46434] text-white border-white'
                        : isPopular
                        ? 'bg-rose-700 text-white border-white'
                        : 'bg-[#6B4E3D] text-white border-white';
                      const glyphText = routeOrder
                        ? String(routeOrder)
                        : dest.isHiddenGem
                        ? '★'
                        : isPopular
                        ? 'H'
                        : '•';

                      return (
                        <AdvancedMarker
                          key={dest.id}
                          ref={(el) => {
                            if (el) {
                              markerInstancesRef.current[dest.id] = el;
                            } else {
                              delete markerInstancesRef.current[dest.id];
                            }
                          }}
                          position={dest.coordinates}
                          title={dest.name}
                          zIndex={routeOrder ? 30 : isSelected ? 25 : 10}
                          onClick={() => handleSelectMarker(dest.id)}
                        >
                          <div className="flex flex-col items-center cursor-pointer group">
                            <div
                              className={`w-7 h-7 rounded-full border-2 shadow-md flex items-center justify-center text-[11px] font-mono font-bold transition-transform ${badgeBg} ${
                                isSelected
                                  ? 'scale-125 ring-2 ring-[#E5A93C]'
                                  : 'group-hover:scale-110'
                              }`}
                            >
                              {glyphText}
                            </div>
                            {isSelected && (
                              <span className="mt-1 px-2 py-0.5 bg-[#2A1810]/95 text-[#FFFDF8] text-[10px] font-medium rounded shadow-sm whitespace-nowrap max-w-[160px] truncate">
                                {dest.name.split(' (')[0]}
                              </span>
                            )}
                          </div>
                        </AdvancedMarker>
                      );
                    })}

                    {openInfoWindowId &&
                      (() => {
                        const infoDest = filteredDestinations.find(
                          (d) => d.id === openInfoWindowId
                        );
                        const markerAnchor =
                          markerInstancesRef.current[openInfoWindowId];
                        if (!infoDest || !markerAnchor) return null;
                        const inRoute = selectedRouteIds.includes(infoDest.id);
                        const inTrip = (
                          preferences.selectedDestinationIds || []
                        ).includes(infoDest.id);
                        const coordMeta = getCoordinateVerificationMeta(infoDest);

                        return (
                          <InfoWindow
                            anchor={markerAnchor}
                            maxWidth={285}
                            onCloseClick={() => setOpenInfoWindowId(null)}
                          >
                            <div className="text-[#2A1810] space-y-2 p-0.5">
                              <div className="h-24 w-full rounded overflow-hidden bg-[#E8DAC8]">
                                <ResilientImage
                                  src={infoDest.imageUrl}
                                  alt={infoDest.imageAlt}
                                  fallbackLabel={infoDest.name}
                                  priority={true}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div>
                                <p className="text-[11px] text-[#7A5E4B]">
                                  {infoDest.district} ·{' '}
                                  {localizeDemandLevel(
                                    infoDest.typicalDemandLevel,
                                    selectedLanguage
                                  )}
                                </p>
                                <h3 className="font-display text-sm font-semibold text-[#2A1810] leading-snug">
                                  {infoDest.name}
                                </h3>
                                <p className="text-[10px] font-mono tabular-nums text-[#854E25] mt-0.5">
                                  {coordMeta.latLabel}, {coordMeta.lngLabel} ·{' '}
                                  {coordMeta.precisionLabel}
                                </p>
                                {weatherData?.reportsByDestId[infoDest.id] && (
                                  <p className="text-[11px] font-mono tabular-nums text-[#2A1810] font-semibold mt-0.5">
                                    {Math.round(
                                      weatherData.reportsByDestId[infoDest.id]
                                        .current.temperatureC
                                    )}
                                    °C ·{' '}
                                    {
                                      weatherData.reportsByDestId[infoDest.id]
                                        .current.conditionLabel
                                    }
                                  </p>
                                )}
                                <p className="text-[11px] text-[#6B4E3D] mt-0.5 line-clamp-2">
                                  {infoDest.shortTagline}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleToggleRouteStop(infoDest.id);
                                    setInspectorTab('route');
                                  }}
                                  className={`flex-1 px-2 py-1.5 text-[11px] font-semibold rounded cursor-pointer ${
                                    inRoute
                                      ? 'bg-[#FAF4EB] text-[#854E25] border border-[#A46434]/40'
                                      : 'bg-[#2A1810] text-white'
                                  }`}
                                >
                                  {inRoute ? m.inRouteBtn : m.addToRouteBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onToggleDestinationInTrip(infoDest.id)
                                  }
                                  aria-label={inTrip ? m.inItineraryBtn : m.addToItineraryBtn}
                                  className="px-2 py-1.5 text-[11px] font-semibold border border-[#DFCEB8] rounded text-[#2A1810] hover:bg-[#FAF4EB] cursor-pointer"
                                >
                                  {inTrip ? '✓' : '+'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedDestId(infoDest.id);
                                    setIsExperienceModalOpen(true);
                                  }}
                                  className="px-2 py-1.5 text-[11px] font-semibold border border-[#DFCEB8] rounded text-[#854E25] hover:bg-[#FAF4EB] cursor-pointer"
                                >
                                  3D
                                </button>
                              </div>
                            </div>
                          </InfoWindow>
                        );
                      })()}
                  </GoogleMap>
                </APIProvider>

                {/* Explicit Zoom & Statewide Bounds Controls for 2D Google Map */}
                <div
                  className="absolute top-16 end-2.5 z-10 flex flex-col bg-[#FFFDF8]/95 border border-[#DFCEB8] rounded-xl shadow-md overflow-hidden"
                  role="group"
                  aria-label="Map zoom controls"
                >
                  <button
                    type="button"
                    aria-label={m.zoomInLabel}
                    title={m.zoomInLabel}
                    onClick={() =>
                      setZoomRequest({ nonce: Date.now(), delta: 1 })
                    }
                    className="w-8 h-8 flex items-center justify-center text-[#2A1810] hover:bg-[#FAF4EB] border-b border-[#E8DAC8] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={m.zoomOutLabel}
                    title={m.zoomOutLabel}
                    onClick={() =>
                      setZoomRequest({ nonce: Date.now(), delta: -1 })
                    }
                    className="w-8 h-8 flex items-center justify-center text-[#2A1810] hover:bg-[#FAF4EB] border-b border-[#E8DAC8] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={m.fitStateLabel}
                    title={m.fitStateLabel}
                    onClick={() => setFitTrigger((c) => c + 1)}
                    className="w-8 h-8 flex items-center justify-center text-[#A46434] hover:bg-[#FAF4EB] cursor-pointer"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}

            {/* Empty Filter State Overlay */}
            {filteredDestinations.length === 0 && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#FFFDF8]/95 p-6 text-center">
                <MapPin className="w-7 h-7 text-[#8E6F5B] mb-2" />
                <p className="font-display text-base font-semibold text-[#2A1810]">
                  {m.emptyFilterTitle}
                </p>
                <p className="text-xs text-[#6B4E3D] mt-1">
                  {m.emptyFilterDesc}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('all');
                    setSearchQuery('');
                  }}
                  className="mt-4 px-4 py-2 text-xs font-semibold bg-[#2A1810] hover:bg-[#462A1D] text-white rounded-lg cursor-pointer"
                >
                  {m.clearFiltersBtn}
                </button>
              </div>
            )}
          </div>

          {/* Quick Horizontal Pin Selector Strip for Accessibility */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {filteredDestinations.map((dest) => {
                const isSelected = selectedDestination?.id === dest.id;
                const routeIdx = routeOrderLookup[dest.id];
                return (
                  <button
                    key={`chip-${dest.id}`}
                    type="button"
                    onClick={() => handleSelectMarker(dest.id)}
                    className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#2A1810] text-white border-[#2A1810] font-semibold'
                        : 'bg-[#FAF4EB] text-[#6B4E3D] border-[#DFCEB8] hover:bg-[#E8DAC8]/60 hover:text-[#2A1810]'
                    }`}
                  >
                    {routeIdx && (
                      <span className="font-mono text-[10px] text-[#E5A93C]">
                        #{routeIdx}
                      </span>
                    )}
                    <span>{dest.name.split(' (')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT (5 cols): Destination Balancing Inspector & Smart Route Planner */}
        <aside className="lg:col-span-5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl overflow-hidden">
          {/* Inspector Mode Switcher */}
          <div className="grid grid-cols-2 border-b border-[#DFCEB8] bg-[#FAF4EB] p-1 gap-1">
            <button
              type="button"
              onClick={() => setInspectorTab('inspector')}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                inspectorTab === 'inspector'
                  ? 'bg-[#FFFDF8] text-[#2A1810] shadow-xs'
                  : 'text-[#6B4E3D] hover:text-[#2A1810]'
              }`}
            >
              {m.tabInspector}
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('route')}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                inspectorTab === 'route'
                  ? 'bg-[#FFFDF8] text-[#2A1810] shadow-xs'
                  : 'text-[#6B4E3D] hover:text-[#2A1810]'
              }`}
            >
              <RouteIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                {m.tabRoutePlanner} ({routeStops.length})
              </span>
            </button>
          </div>

          {inspectorTab === 'inspector' && selectedDestination && (
            <div className="p-5 space-y-5 max-h-[660px] overflow-y-auto">
              {/* Destination Hero Photo */}
              <div className="relative h-44 rounded-xl overflow-hidden bg-[#1E120C]">
                <ResilientImage
                  src={selectedDestination.imageUrl}
                  alt={selectedDestination.imageAlt}
                  fallbackLabel={selectedDestination.name}
                  attribution={selectedDestination.photoAttribution}
                  showAttributionBadge={true}
                  badgePosition="top-right"
                  priority={true}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute bottom-3 start-4 end-4 text-white">
                  <p className="text-[11px] text-[#E5A93C] font-medium">
                    {selectedDestination.district} ·{' '}
                    {selectedDestination.tamilName}
                  </p>
                  <h2 className="font-display text-lg font-semibold leading-snug">
                    {selectedDestination.name}
                  </h2>
                </div>
              </div>

              {/* Clean Unboxed Metadata */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B4E3D]">
                <span>
                  {localizeCategory(
                    selectedDestination.category,
                    selectedLanguage
                  )}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    selectedDestination.typicalDemandLevel === 'High'
                      ? 'text-rose-800 font-semibold'
                      : selectedDestination.typicalDemandLevel === 'Moderate'
                      ? 'text-[#854E25] font-medium'
                      : 'text-[#1F5E3B] font-semibold'
                  }
                >
                  {localizeDemandLevel(
                    selectedDestination.typicalDemandLevel,
                    selectedLanguage
                  )}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-[#7A5E4B]">
                  {getApproximateElevationLabel(selectedDestination)}
                </span>
                {selectedDestination.isHiddenGem && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#854E25] font-semibold">
                      ★ Hidden Gem
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#6B4E3D] leading-relaxed">
                  {selectedDestination.description}
                </p>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setIsExperienceModalOpen(true)}
                  className="w-full py-2.5 px-3 text-xs font-semibold bg-[#FAF4EB] border border-[#A46434]/50 text-[#2A1810] rounded-lg hover:bg-[#E8DAC8]/60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Box className="w-3.5 h-3.5 text-[#A46434]" />
                  <span>Open 3D Destination Experience & Heritage Story</span>
                </button>

                {(onOpenHeritageStory || onOpenInExplorer) && (
                  <div className="grid grid-cols-2 gap-2">
                    {onOpenHeritageStory && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenHeritageStory(selectedDestination.id)
                        }
                        className="py-2 px-3 text-[11px] font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] rounded-lg hover:bg-[#FAF4EB] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#A46434]" />
                        <span>Heritage Story</span>
                      </button>
                    )}
                    {onOpenInExplorer && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenInExplorer(selectedDestination.id)
                        }
                        className="py-2 px-3 text-[11px] font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] rounded-lg hover:bg-[#FAF4EB] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#A46434]" />
                        <span>Atlas Explorer</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Live Weather Readout & Smart Travel Alert inside Inspector */}
              {selectedDestWeather && (
                <div className="p-3.5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#2A1810] inline-flex items-center gap-1.5">
                      <CloudRain className="w-3.5 h-3.5 text-[#A46434]" />
                      <span>
                        {Math.round(selectedDestWeather.current.temperatureC)}°C ·{' '}
                        {selectedDestWeather.current.conditionLabel}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-[10px] text-[#7A5E4B]">
                      {formatObservedTimeIST(selectedDestWeather.fetchedAtIso)}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-[#6B4E3D]">
                    Feels {Math.round(selectedDestWeather.current.feelsLikeC)}°C · Hum{' '}
                    {Math.round(selectedDestWeather.current.humidityPercent)}% · Wind{' '}
                    {Math.round(selectedDestWeather.current.windSpeedKmh)} km/h · Rain{' '}
                    {selectedDestWeather.current.precipitationProbabilityPercent}%
                  </p>
                  {selectedDestWeather.alerts.length > 0 && (
                    <div className="p-2 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-950">
                      <strong>
                        [{selectedDestWeather.alerts[0].isOfficialBulletin ? 'Official' : 'Advisory'}]
                      </strong>{' '}
                      {selectedDestWeather.alerts[0].title}
                    </div>
                  )}
                </div>
              )}

              {/* Verified Information vs Planning Estimates */}
              <div className="space-y-2.5 text-xs">
                <div className="p-3.5 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1F5E3B]">
                      {m.verifiedRecordTag} · {selectedCoordMeta?.sourceCount || selectedDestination.verifiedSources.length} sources
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[#6B4E3D]">
                      {selectedCoordMeta
                        ? `${selectedCoordMeta.latLabel}, ${selectedCoordMeta.lngLabel}`
                        : `${selectedDestination.coordinates.lat.toFixed(4)}°N, ${selectedDestination.coordinates.lng.toFixed(4)}°E`}
                    </span>
                  </div>
                  <p className="text-[#6B4E3D] leading-relaxed">
                    {selectedDestination.architecturalOrEcologicalFact}
                  </p>
                  <div className="pt-1 flex flex-wrap gap-3">
                    {selectedDestination.verifiedSources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-[#854E25] underline underline-offset-2 inline-flex items-center gap-1 hover:text-[#2A1810]"
                      >
                        <span>{src.type}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 bg-[#FAF4EB]/60 border border-[#DFCEB8] rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#854E25]">
                      {m.planningEstimateTag}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[#6B4E3D]">
                      ₹
                      {selectedDestination.estimatedDailyCostINR.homestay_eco.toLocaleString(
                        'en-IN'
                      )}
                      –₹
                      {selectedDestination.estimatedDailyCostINR.comfort_hotel.toLocaleString(
                        'en-IN'
                      )}
                      /day
                    </span>
                  </div>
                  <p className="text-[#6B4E3D] leading-relaxed">
                    {selectedDestination.demandContextNote}
                  </p>
                  <p className="text-[11px] text-[#7A5E4B]">
                    {m.nearestRailheadLabel}:{' '}
                    <strong className="text-[#2A1810]">
                      {selectedDestination.nearestRailhead}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleToggleRouteStop(selectedDestination.id)}
                  className={`px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    isSelectedInRoute
                      ? 'bg-[#FAF4EB] border-[#A46434] text-[#854E25]'
                      : 'bg-[#2A1810] border-[#2A1810] text-white hover:bg-[#462A1D]'
                  }`}
                >
                  {isSelectedInRoute ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {isSelectedInRoute ? m.inRouteBtn : m.addToRouteBtn}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onToggleDestinationInTrip(selectedDestination.id)
                  }
                  className={`px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    isSelectedInItinerary
                      ? 'bg-emerald-50 border-emerald-300 text-[#1F5E3B]'
                      : 'bg-[#FFFDF8] border-[#DFCEB8] text-[#2A1810] hover:bg-[#FAF4EB]'
                  }`}
                >
                  {isSelectedInItinerary ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {isSelectedInItinerary
                      ? m.inItineraryBtn
                      : m.addToItineraryBtn}
                  </span>
                </button>
              </div>

              {/* Smart Tourism Balancing Engine Panel */}
              <div className="pt-4 border-t border-[#DFCEB8] space-y-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#2A1810] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#A46434] shrink-0" />
                    <span>{m.balancingSectionTitle}</span>
                  </h3>
                  <p className="text-[11px] text-[#7A5E4B] mt-0.5">
                    {m.balancingSectionHint}
                  </p>
                </div>

                {balancingAlternatives.length === 0 ? (
                  <p className="text-xs text-[#1F5E3B] p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg">
                    {m.nonPeakNote}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {balancingAlternatives.map((rec) => {
                      const alt = rec.alternativeDestination;
                      const costDiffStr =
                        rec.costDifferencePercent <= 0
                          ? `${Math.abs(rec.costDifferencePercent)}% lower est. cost`
                          : `${rec.costDifferencePercent}% diff. est. cost`;
                      return (
                        <div
                          key={alt.id}
                          className="p-3.5 border border-[#DFCEB8] rounded-xl bg-[#FFFDF8] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-display text-sm font-semibold text-[#2A1810]">
                                {alt.name}
                              </h4>
                              <p className="text-[11px] font-mono tabular-nums text-[#7A5E4B] mt-0.5">
                                {rec.suitabilityScore}% match ·{' '}
                                {rec.distanceBetweenKm} km apart (est.) ·{' '}
                                {costDiffStr}
                              </p>
                            </div>
                            <span className="text-[11px] font-mono tabular-nums text-[#1F5E3B] font-semibold shrink-0">
                              ₹
                              {alt.estimatedDailyCostINR.homestay_eco.toLocaleString(
                                'en-IN'
                              )}
                              /d
                            </span>
                          </div>

                          <p className="text-[11px] text-[#6B4E3D] leading-relaxed">
                            {rec.decongestionBenefit}
                          </p>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleSelectMarker(alt.id)}
                              className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#FAF4EB] hover:bg-[#E8DAC8] text-[#2A1810] border border-[#DFCEB8] rounded cursor-pointer"
                            >
                              {m.focusOnMapBtn}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onReplaceDestinationInTrip(
                                  selectedDestination.id,
                                  alt.id
                                );
                                setSelectedRouteIds((prev) =>
                                  prev.includes(selectedDestination.id)
                                    ? prev.map((id) =>
                                        id === selectedDestination.id
                                          ? alt.id
                                          : id
                                      )
                                    : [...prev, alt.id]
                                );
                              }}
                              className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#2A1810] hover:bg-[#462A1D] text-white rounded cursor-pointer"
                            >
                              {m.swapOnMapBtn}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {inspectorTab === 'route' && (
            <div className="p-5 space-y-4 max-h-[660px] overflow-y-auto">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-[#2A1810]">
                  {m.routeStopsTitle}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedRouteIds(
                        (preferences.selectedDestinationIds || []).slice(0, 10)
                      )
                    }
                    className="text-[11px] font-semibold text-[#854E25] hover:underline cursor-pointer"
                  >
                    {m.importTripStopsBtn}
                  </button>
                  {selectedRouteIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedRouteIds([])}
                      className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                    >
                      {m.clearRouteBtn}
                    </button>
                  )}
                </div>
              </div>

              {/* Add Stop Accessibility Dropdown */}
              <div className="flex items-center gap-2">
                <label htmlFor="add-route-stop-select" className="sr-only">
                  Add destination stop to route
                </label>
                <select
                  id="add-route-stop-select"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handleToggleRouteStop(e.target.value);
                    }
                  }}
                  className="flex-1 px-3 py-2 text-xs bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810]"
                >
                  <option value="">+ Add Tamil Nadu destination to route...</option>
                  {destinations
                    .filter((d) => !selectedRouteIds.includes(d.id))
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.district})
                      </option>
                    ))}
                </select>
              </div>

              {/* Travel Mode Segmented Control */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#6B4E3D] font-medium">
                  {m.travelModeLabel}:
                </span>
                <div className="inline-flex bg-[#FAF4EB] p-1 rounded-lg border border-[#DFCEB8]">
                  <button
                    type="button"
                    onClick={() => setRouteTravelMode('DRIVE')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                      routeTravelMode === 'DRIVE'
                        ? 'bg-[#FFFDF8] text-[#2A1810] shadow-xs'
                        : 'text-[#6B4E3D]'
                    }`}
                  >
                    {m.modeDriving}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRouteTravelMode('TWO_WHEELER')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                      routeTravelMode === 'TWO_WHEELER'
                        ? 'bg-[#FFFDF8] text-[#2A1810] shadow-xs'
                        : 'text-[#6B4E3D]'
                    }`}
                  >
                    {m.modeTwoWheeler}
                  </button>
                </div>
              </div>

              {/* Ordered Waypoints List */}
              {routeStops.length === 0 ? (
                <div className="p-4 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-xs text-[#6B4E3D] text-center">
                  {m.routeEmptyDesc}
                </div>
              ) : (
                <div className="space-y-2">
                  {routeStops.map((stop, idx) => (
                    <div
                      key={`stop-${stop.id}`}
                      className="flex items-center justify-between gap-2 p-2.5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectMarker(stop.id)}
                        className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
                      >
                        <span className="w-5 h-5 rounded-full bg-[#2A1810] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#2A1810] truncate">
                            {stop.name.split(' (')[0]}
                          </p>
                          <p className="text-[11px] text-[#7A5E4B] truncate">
                            {stop.district} · {stop.nearestRailhead.split('(')[0]}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveRouteStop(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Move ${stop.name} up`}
                          className="p-1 text-[#7A5E4B] hover:text-[#2A1810] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveRouteStop(idx, 1)}
                          disabled={idx === routeStops.length - 1}
                          aria-label={`Move ${stop.name} down`}
                          className="p-1 text-[#7A5E4B] hover:text-[#2A1810] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleRouteStop(stop.id)}
                          aria-label={`Remove ${stop.name}`}
                          className="p-1 text-[#8E6F5B] hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Google Routes API State (Loading / Error / Verified Summary) */}
              {routeStops.length === 1 && (
                <p className="text-xs text-[#854E25] bg-amber-50 border border-amber-200 rounded-lg p-3">
                  {m.routeEmptyDesc}
                </p>
              )}

              {routeStops.length >= 2 && routeState.loading && (
                <div className="p-4 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl flex items-center gap-2.5 text-xs text-[#6B4E3D]">
                  <Navigation className="w-4 h-4 text-[#A46434] animate-pulse shrink-0" />
                  <span>{m.calculatingRouteText}</span>
                </div>
              )}

              {routeStops.length >= 2 && routeState.error && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs text-amber-950">
                  <p className="font-semibold">
                    {m.routeErrorPrefix}
                  </p>
                  <button
                    type="button"
                    onClick={handleRetryLiveRoute}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 text-amber-950 font-semibold rounded cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{m.retryLiveRouteBtn}</span>
                  </button>
                </div>
              )}

              {routeStops.length >= 2 && routeState.summary && (
                <div
                  className={`p-4 border rounded-xl space-y-3 ${
                    routeState.summary.isFallbackEstimate
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-[#FAF4EB] border-[#DFCEB8]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7A5E4B]">
                    <span className="font-semibold text-[#854E25]">
                      {routeState.summary.isFallbackEstimate
                        ? m.routeFallbackProviderTag
                        : routeState.summary.providerLabel}
                    </span>
                    <span>
                      {routeState.summary.isFallbackEstimate
                        ? m.planningEstimateTag
                        : m.verifiedRecordTag}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-2.5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg">
                      <p className="text-[11px] text-[#7A5E4B]">
                        {m.totalDistanceLabel}
                      </p>
                      <p className="font-mono tabular-nums text-lg font-bold text-[#2A1810]">
                        {formatRouteDistanceKm(routeState.summary.distanceMeters)}
                      </p>
                    </div>
                    <div className="p-2.5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg">
                      <p className="text-[11px] text-[#7A5E4B]">
                        {m.estDriveTimeLabel}
                      </p>
                      <p className="font-mono tabular-nums text-lg font-bold text-[#854E25]">
                        {formatRouteDurationSeconds(
                          routeState.summary.durationSeconds
                        )}
                      </p>
                    </div>
                  </div>

                  {routeState.summary.isFallbackEstimate && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B4E3D] bg-[#FFFDF8] border border-amber-200/80 rounded-lg px-2.5 py-2">
                      <span>
                        {routeState.summary.methodologyDisclaimer ||
                          m.routeFallbackDisclaimer}
                      </span>
                      <button
                        type="button"
                        onClick={handleRetryLiveRoute}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAF4EB] border border-[#DFCEB8] text-[#2A1810] font-semibold rounded hover:bg-[#E8DAC8]/60 cursor-pointer shrink-0"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>{m.retryLiveRouteBtn}</span>
                      </button>
                    </div>
                  )}

                  {routeState.summary.legs.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t border-[#E8DAC8]">
                      <p className="text-[11px] font-semibold text-[#2A1810]">
                        {m.legBreakdownTitle}
                      </p>
                      {routeState.summary.legs.map((leg, idx) => (
                        <div
                          key={`leg-${idx}`}
                          className="flex items-center justify-between gap-2 text-[11px] text-[#6B4E3D]"
                        >
                          <span className="truncate">
                            {leg.fromName} → {leg.toName}
                          </span>
                          <span className="font-mono tabular-nums text-[#2A1810] shrink-0">
                            {formatRouteDistanceKm(leg.distanceMeters)} ·{' '}
                            {formatRouteDurationSeconds(leg.durationSeconds)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Trip Planner & Persistence Synchronization Actions */}
              {routeStops.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onApplyRouteToTrip(selectedRouteIds)}
                      className="px-3 py-2.5 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>{m.sendToPlannerBtn}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveRoute}
                      className="px-3 py-2.5 text-xs font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] rounded-lg hover:bg-[#FAF4EB] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-[#A46434] shrink-0" />
                      <span>{m.syncAndSaveBtn}</span>
                    </button>
                  </div>

                  {saveToast && (
                    <p className="text-[11px] font-medium text-[#1F5E3B] bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                      {m.savedToastText}
                    </p>
                  )}
                  {saveError && (
                    <p className="text-[11px] font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                      {saveError}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {isExperienceModalOpen && selectedDestination && (
        <DestinationExperience3DModal
          destination={selectedDestination}
          allDestinations={destinations}
          selectedLanguage={selectedLanguage}
          isSelectedInTrip={isSelectedInItinerary}
          weatherReport={selectedDestWeather}
          onToggleDestinationInTrip={onToggleDestinationInTrip}
          onReplaceDestinationInTrip={onReplaceDestinationInTrip}
          onClose={() => setIsExperienceModalOpen(false)}
        />
      )}
    </section>
  );
};
