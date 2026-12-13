import { TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import {
  BalancingRecommendation,
  Destination,
  DestinationCategory,
} from '../types/tourism';
import { calculateRoadDistanceKm } from './route-calculator';
import { getDynamicBalancingRecommendations } from './tourism-balancer';

export type MapCategoryFilter =
  | 'all'
  | 'unesco_heritage'
  | 'historical_places'
  | 'spiritual'
  | 'nature_wildlife'
  | 'beaches'
  | 'adventure'
  | 'hidden_gems'
  | 'popular';

export const TAMIL_NADU_CENTER = { lat: 10.95, lng: 78.45 };
export const TAMIL_NADU_DEFAULT_ZOOM = 7;

export const MAP_CATEGORY_OPTIONS: MapCategoryFilter[] = [
  'all',
  'unesco_heritage',
  'historical_places',
  'spiritual',
  'nature_wildlife',
  'beaches',
  'adventure',
  'hidden_gems',
  'popular',
];

const HISTORICAL_EXTRA_IDS = new Set([
  'kanchipuram',
  'madurai',
  'tharangambadi-tranquebar',
  'kanyakumari',
]);

const SPIRITUAL_DESTINATION_IDS = new Set([
  'kanchipuram',
  'thanjavur',
  'gangaikonda-cholapuram',
  'darasuram-kumbakonam',
  'madurai',
  'srirangam-trichy',
  'rameswaram',
  'kalugumalai-vettuvan-koil',
  'sittanavasal-pudukottai',
  'kolli-hills',
  'chennimalai-bhavani',
]);

const NATURE_WILDLIFE_EXTRA_IDS = new Set([
  'pulicat-pazhaverkadu',
  'pichavaram-mangroves',
  'muthupet-lagoon',
  'pattamadai-kalakad-mundanthurai',
  'rameswaram',
]);

const BEACH_DESTINATION_IDS = new Set([
  'mamallapuram',
  'pulicat-pazhaverkadu',
  'tharangambadi-tranquebar',
  'rameswaram',
  'manapad-kulasekarapattinam',
  'kanyakumari',
]);

const ADVENTURE_DESTINATION_IDS = new Set([
  'gingee-fort',
  'jawadhu-hills',
  'pichavaram-mangroves',
  'kotagiri-catherine-falls',
  'kolli-hills',
  'pollachi-anamalai',
  'meghamalai-high-wavys',
  'manapad-kulasekarapattinam',
  'pattamadai-kalakad-mundanthurai',
  'ooty-udhagamandalam',
  'kodaikanal',
  'yercaud-shevaroy',
]);

export function isValidTamilNaduCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 7.8 &&
    lat <= 14.0 &&
    lng >= 76.0 &&
    lng <= 81.0
  );
}

export function isUnescoDestination(dest: Destination): boolean {
  const combinedText = [
    dest.architecturalOrEcologicalFact,
    dest.description,
    ...dest.verifiedSources.map((s) => s.title),
  ]
    .join(' ')
    .toLowerCase();
  return combinedText.includes('unesco');
}

export function matchesMapCategory(
  dest: Destination,
  category: MapCategoryFilter
): boolean {
  switch (category) {
    case 'all':
      return true;
    case 'unesco_heritage':
      return isUnescoDestination(dest);
    case 'historical_places':
      return (
        dest.category === DestinationCategory.HERITAGE ||
        HISTORICAL_EXTRA_IDS.has(dest.id)
      );
    case 'spiritual':
      return SPIRITUAL_DESTINATION_IDS.has(dest.id);
    case 'nature_wildlife':
      return (
        dest.category === DestinationCategory.HILL_FOREST ||
        NATURE_WILDLIFE_EXTRA_IDS.has(dest.id)
      );
    case 'beaches':
      return BEACH_DESTINATION_IDS.has(dest.id);
    case 'adventure':
      return ADVENTURE_DESTINATION_IDS.has(dest.id);
    case 'hidden_gems':
      return dest.isHiddenGem;
    case 'popular':
      return dest.typicalDemandLevel === 'High';
    default:
      return true;
  }
}

export function filterMapDestinations(
  destinations: Destination[] = TAMIL_NADU_DESTINATIONS,
  category: MapCategoryFilter = 'all',
  searchQuery: string = ''
): Destination[] {
  const q = searchQuery.trim().toLowerCase();
  return destinations.filter((dest) => {
    if (!matchesMapCategory(dest, category)) return false;
    if (!q) return true;
    return (
      dest.name.toLowerCase().includes(q) ||
      dest.tamilName.toLowerCase().includes(q) ||
      dest.district.toLowerCase().includes(q) ||
      dest.localCraftOrFood.toLowerCase().includes(q) ||
      dest.shortTagline.toLowerCase().includes(q)
    );
  });
}

export interface MapMarkerCluster {
  id: string;
  isCluster: boolean;
  center: { lat: number; lng: number };
  destinationIds: string[];
  destinations: Destination[];
  primaryDestination: Destination;
}

/**
 * Zoom-responsive spatial marker clustering for 2D Tamil Nadu map views.
 * Keeps selected pins and active route stops unclustered for direct route interaction,
 * while grouping adjacent destinations when zoomed out (< 8.2).
 */
export function clusterDestinationsForZoom(
  destinations: Destination[],
  zoom: number,
  routeStopIds: string[] = [],
  selectedId: string | null = null
): MapMarkerCluster[] {
  if (!destinations || destinations.length === 0) return [];

  if (zoom >= 8.2) {
    return destinations.map((dest) => ({
      id: dest.id,
      isCluster: false,
      center: dest.coordinates,
      destinationIds: [dest.id],
      destinations: [dest],
      primaryDestination: dest,
    }));
  }

  const pinnedSet = new Set(routeStopIds);
  if (selectedId) pinnedSet.add(selectedId);

  const cellDeg = zoom <= 6.5 ? 0.85 : zoom <= 7.4 ? 0.55 : 0.34;
  const cells: Record<string, Destination[]> = {};
  const result: MapMarkerCluster[] = [];

  for (const dest of destinations) {
    if (pinnedSet.has(dest.id)) {
      result.push({
        id: dest.id,
        isCluster: false,
        center: dest.coordinates,
        destinationIds: [dest.id],
        destinations: [dest],
        primaryDestination: dest,
      });
      continue;
    }

    const row = Math.floor(dest.coordinates.lat / cellDeg);
    const col = Math.floor(dest.coordinates.lng / cellDeg);
    const key = `${row}:${col}`;
    if (!cells[key]) cells[key] = [];
    cells[key].push(dest);
  }

  for (const [key, group] of Object.entries(cells)) {
    if (group.length === 1) {
      const only = group[0];
      result.push({
        id: only.id,
        isCluster: false,
        center: only.coordinates,
        destinationIds: [only.id],
        destinations: [only],
        primaryDestination: only,
      });
    } else {
      const avgLat =
        group.reduce((sum, d) => sum + d.coordinates.lat, 0) / group.length;
      const avgLng =
        group.reduce((sum, d) => sum + d.coordinates.lng, 0) / group.length;
      result.push({
        id: `cluster-${key}`,
        isCluster: true,
        center: {
          lat: Number(avgLat.toFixed(4)),
          lng: Number(avgLng.toFixed(4)),
        },
        destinationIds: group.map((d) => d.id),
        destinations: group,
        primaryDestination: group[0],
      });
    }
  }

  return result;
}

export interface CoordinateVerificationMeta {
  latLabel: string;
  lngLabel: string;
  precisionLabel: string;
  elevationTag: string;
  sourceCount: number;
  primarySourceTitle: string;
}

const HIGHLAND_ELEVATION_TAGS: Record<string, string> = {
  'ooty-udhagamandalam': '~2,240 m Nilgiri Plateau',
  'kotagiri-catherine-falls': '~1,793 m Nilgiri Montane',
  kodaikanal: '~2,133 m Palani Hills',
  'yercaud-shevaroy': '~1,515 m Shevaroy Range',
  'kolli-hills': '~1,190 m Eastern Ghats',
  'meghamalai-high-wavys': '~1,500 m High Wavy Mts',
  'pollachi-anamalai': '~650 m Anamalai Foothills',
  'jawadhu-hills': '~850 m Eastern Ghats',
};

export function getCoordinateVerificationMeta(
  dest: Destination
): CoordinateVerificationMeta {
  const valid = isValidTamilNaduCoordinate(
    dest.coordinates.lat,
    dest.coordinates.lng
  );
  const elevationTag =
    HIGHLAND_ELEVATION_TAGS[dest.id] ||
    (BEACH_DESTINATION_IDS.has(dest.id) ? 'Coastal Shoreline' : dest.region);

  return {
    latLabel: `${dest.coordinates.lat.toFixed(4)}° N`,
    lngLabel: `${dest.coordinates.lng.toFixed(4)}° E`,
    precisionLabel: valid
      ? 'Verified Site Coordinates'
      : 'Outside Tamil Nadu Bounds',
    elevationTag,
    sourceCount: dest.verifiedSources.length,
    primarySourceTitle:
      dest.verifiedSources[0]?.title || 'TourX AI Verified Atlas',
  };
}

export function getMapBalancingAlternatives(
  destination: Destination,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): BalancingRecommendation[] {
  if (destination.typicalDemandLevel === 'High') {
    return getDynamicBalancingRecommendations(destination.id, allDestinations);
  }
  return [];
}

export function parseGoogleDurationSeconds(
  durationValue?: string | number | null
): number | null {
  if (typeof durationValue === 'number') {
    return Number.isFinite(durationValue) && durationValue >= 0
      ? Math.round(durationValue / 1000)
      : null;
  }
  if (typeof durationValue === 'string') {
    const match = durationValue.trim().match(/^(\d+(?:\.\d+)?)s$/i);
    if (match) {
      const secs = Number(match[1]);
      return Number.isFinite(secs) && secs >= 0 ? Math.round(secs) : null;
    }
  }
  return null;
}

export function formatRouteDistanceKm(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) {
    return '—';
  }
  const km = distanceMeters / 1000;
  return km >= 100 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}

export function formatRouteDurationSeconds(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '—';
  }
  const totalMinutes = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export type RouteTravelMode = 'DRIVE' | 'TWO_WHEELER';

export interface ComputedRouteLeg {
  fromName: string;
  toName: string;
  distanceMeters: number;
  durationSeconds: number;
}

export interface ComputedRouteSummary {
  providerLabel: string;
  isFallbackEstimate: boolean;
  methodologyDisclaimer?: string;
  distanceMeters: number;
  durationSeconds: number;
  legs: ComputedRouteLeg[];
  encodedPolyline?: string;
}

export interface ComputeRouteWithFallbackOptions {
  stops: Destination[];
  travelMode: RouteTravelMode;
  fetchImpl?: typeof fetch;
  endpoint?: string;
  forceRetry?: boolean;
  onQuotaExceeded?: () => void;
  tryJsSdkRoute?: () => Promise<ComputedRouteSummary | null>;
}

export interface ComputeRouteResult {
  summary: ComputedRouteSummary | null;
  error: string | null;
  usedFallback: boolean;
  skippedNetworkDueToCachedUnavailability: boolean;
}

export const ROUTE_FALLBACK_PROVIDER_LABEL =
  'Planning Estimate — Routes API unavailable';
export const ROUTE_FALLBACK_DISCLAIMER =
  'Calculated via Haversine 1.26x highway road factor. Not live traffic or turn-by-turn road navigation.';

let cachedRouteApiUnavailableReason: string | null = null;

export function resetRouteApiAvailabilityCache(): void {
  cachedRouteApiUnavailableReason = null;
}

/**
 * Deterministic planning fallback when Google Routes API is unconfigured,
 * rejected (HTTP 400/403), or unreachable. Explicitly labeled as a Planning Estimate.
 */
export function buildHaversineRouteEstimate(
  stops: Destination[],
  travelMode: RouteTravelMode = 'DRIVE'
): ComputedRouteSummary {
  if (!stops || stops.length < 2) {
    return {
      providerLabel: ROUTE_FALLBACK_PROVIDER_LABEL,
      isFallbackEstimate: true,
      methodologyDisclaimer: ROUTE_FALLBACK_DISCLAIMER,
      distanceMeters: 0,
      durationSeconds: 0,
      legs: [],
    };
  }

  const avgSpeedKmh = travelMode === 'TWO_WHEELER' ? 42 : 52;
  const legs: ComputedRouteLeg[] = [];
  let distanceMeters = 0;
  let durationSeconds = 0;

  for (let i = 0; i < stops.length - 1; i++) {
    const from = stops[i];
    const to = stops[i + 1];
    const legKm = calculateRoadDistanceKm(
      from.coordinates.lat,
      from.coordinates.lng,
      to.coordinates.lat,
      to.coordinates.lng
    );
    const legMeters = legKm * 1000;
    const legSecs = Math.round((legKm / avgSpeedKmh) * 3600);
    distanceMeters += legMeters;
    durationSeconds += legSecs;
    legs.push({
      fromName: from.name.split(' (')[0],
      toName: to.name.split(' (')[0],
      distanceMeters: legMeters,
      durationSeconds: legSecs,
    });
  }

  return {
    providerLabel: ROUTE_FALLBACK_PROVIDER_LABEL,
    isFallbackEstimate: true,
    methodologyDisclaimer: ROUTE_FALLBACK_DISCLAIMER,
    distanceMeters,
    durationSeconds,
    legs,
  };
}

/**
 * Attempts live Google Routes computation and safely degrades to a deterministic
 * Haversine Planning Estimate on HTTP 400/401/403/429/503 or network failure,
 * suppressing repeated failing requests after a non-transient config/key failure.
 */
export async function computeRouteWithFallback({
  stops,
  travelMode,
  fetchImpl = fetch,
  endpoint = '/api/maps/compute-route',
  forceRetry = false,
  onQuotaExceeded,
  tryJsSdkRoute,
}: ComputeRouteWithFallbackOptions): Promise<ComputeRouteResult> {
  if (!stops || stops.length < 2) {
    return {
      summary: null,
      error: null,
      usedFallback: false,
      skippedNetworkDueToCachedUnavailability: false,
    };
  }

  if (forceRetry) {
    cachedRouteApiUnavailableReason = null;
  }

  if (cachedRouteApiUnavailableReason !== null) {
    return {
      summary: buildHaversineRouteEstimate(stops, travelMode),
      error: null,
      usedFallback: true,
      skippedNetworkDueToCachedUnavailability: true,
    };
  }

  if (tryJsSdkRoute) {
    try {
      const sdkSummary = await tryJsSdkRoute();
      if (sdkSummary) {
        cachedRouteApiUnavailableReason = null;
        return {
          summary: {
            ...sdkSummary,
            isFallbackEstimate: false,
          },
          error: null,
          usedFallback: false,
          skippedNetworkDueToCachedUnavailability: false,
        };
      }
    } catch (sdkErr) {
      const msg = sdkErr instanceof Error ? sdkErr.message : String(sdkErr || '');
      if (
        msg.includes('OVER_QUERY_LIMIT') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('429')
      ) {
        onQuotaExceeded?.();
        return {
          summary: buildHaversineRouteEstimate(stops, travelMode),
          error: null,
          usedFallback: true,
          skippedNetworkDueToCachedUnavailability: false,
        };
      }
      // Continue to server-side proxy attempt once
    }
  }

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        waypoints: stops.map((s) => ({
          lat: s.coordinates.lat,
          lng: s.coordinates.lng,
        })),
        travelMode,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      route?: {
        distanceMeters?: number;
        duration?: string;
        polyline?: { encodedPolyline?: string };
        legs?: Array<{ distanceMeters?: number; duration?: string }>;
      };
      error?: string | { status?: string; message?: string };
    };

    if (
      response.status === 429 ||
      (typeof data.error === 'object' &&
        data.error?.status === 'RESOURCE_EXHAUSTED')
    ) {
      onQuotaExceeded?.();
      return {
        summary: buildHaversineRouteEstimate(stops, travelMode),
        error: null,
        usedFallback: true,
        skippedNetworkDueToCachedUnavailability: false,
      };
    }

    if (!response.ok || !data.route) {
      if (
        response.status === 400 ||
        response.status === 401 ||
        response.status === 403 ||
        response.status === 503
      ) {
        cachedRouteApiUnavailableReason = `http_${response.status}`;
      }
      return {
        summary: buildHaversineRouteEstimate(stops, travelMode),
        error: null,
        usedFallback: true,
        skippedNetworkDueToCachedUnavailability: false,
      };
    }

    const route = data.route;
    const durationSeconds = parseGoogleDurationSeconds(route.duration) ?? 0;
    const distanceMeters = route.distanceMeters ?? 0;
    const legs: ComputedRouteLeg[] = stops.slice(0, -1).map((stop, idx) => {
      const leg = route.legs?.[idx];
      return {
        fromName: stop.name.split(' (')[0],
        toName: stops[idx + 1].name.split(' (')[0],
        distanceMeters: leg?.distanceMeters ?? 0,
        durationSeconds: parseGoogleDurationSeconds(leg?.duration) ?? 0,
      };
    });

    cachedRouteApiUnavailableReason = null;
    return {
      summary: {
        providerLabel: 'Google Routes API',
        isFallbackEstimate: false,
        distanceMeters,
        durationSeconds,
        legs,
        encodedPolyline: route.polyline?.encodedPolyline,
      },
      error: null,
      usedFallback: false,
      skippedNetworkDueToCachedUnavailability: false,
    };
  } catch {
    return {
      summary: buildHaversineRouteEstimate(stops, travelMode),
      error: null,
      usedFallback: true,
      skippedNetworkDueToCachedUnavailability: false,
    };
  }
}
