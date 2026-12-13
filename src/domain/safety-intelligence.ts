import {
  Destination,
  DestinationWeatherReport,
  GeneratedItinerary,
  LocationPermissionStatus,
  LocationShareSession,
  NearbyHelpApiResponse,
  SafetyHelpCategory,
  TransparentSafetyIndicator,
  TrustedContact,
  VerifiedHelpPoint,
  VerifiedUserLocation,
} from '../types/tourism';
import { VERIFIED_TN_EMERGENCY_DOSSIER } from './offline-knowledge';

const TRUSTED_CONTACTS_STORAGE_KEY = 'tourx_trusted_contacts_v1';
const SHARE_SESSION_STORAGE_KEY = 'tourx_location_share_session_v1';
const CACHED_HELP_PREFIX = 'tourx_cached_nearby_help_v1_';

export interface OverpassRawElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/**
 * Pure Haversine spherical distance in kilometers (rounded to 1 decimal).
 */
export function computeStraightLineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Attaches calculated distanceKm ONLY when a genuine reference coordinate is available.
 * Never fabricates distance when coordinates are absent.
 */
export function attachVerifiedDistances(
  points: VerifiedHelpPoint[],
  referenceCoord: { lat: number; lng: number } | null
): VerifiedHelpPoint[] {
  if (!referenceCoord) {
    return points.map((p) => ({ ...p, distanceKm: undefined }));
  }
  return points
    .map((p) => ({
      ...p,
      distanceKm: computeStraightLineDistanceKm(
        referenceCoord.lat,
        referenceCoord.lng,
        p.coordinates.lat,
        p.coordinates.lng
      ),
    }))
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
}

/**
 * Parses OpenStreetMap Overpass API response elements into verified help points.
 * Strictly extracts real OSM tags only; never fabricates addresses or phone numbers.
 */
export function parseOverpassHelpElements(
  elements: OverpassRawElement[],
  verifiedAtIso: string
): VerifiedHelpPoint[] {
  const seen = new Set<string>();
  const results: VerifiedHelpPoint[] = [];

  for (const el of elements) {
    const tags = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      continue;
    }

    const amenity = tags.amenity || '';
    let category: SafetyHelpCategory | null = null;
    if (amenity === 'hospital' || amenity === 'clinic' || amenity === 'doctors') {
      category = 'hospital';
    } else if (amenity === 'police') {
      category = 'police';
    } else if (amenity === 'pharmacy') {
      category = 'pharmacy';
    } else if (amenity === 'fire_station') {
      category = 'fire_rescue';
    }
    if (!category) continue;

    const rawName = (tags.name || tags['name:en'] || tags.operator || '').trim();
    if (!rawName) continue; // Skip anonymous unnamed nodes to prevent low-quality clutter

    const osmId = `osm-${el.type}-${el.id}`;
    if (seen.has(osmId)) continue;
    seen.add(osmId);

    const addressParts = [
      tags['addr:housenumber'],
      tags['addr:street'],
      tags['addr:suburb'] || tags['addr:neighbourhood'],
      tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
      tags['addr:district'],
      tags['addr:postcode'],
    ].filter((part): part is string => Boolean(part && part.trim()));

    const fullAddress =
      tags['addr:full']?.trim() ||
      (addressParts.length > 0 ? addressParts.join(', ') : undefined);

    const rawPhone = (
      tags.phone ||
      tags['contact:phone'] ||
      tags['contact:mobile'] ||
      ''
    ).trim();

    results.push({
      id: osmId,
      name: rawName,
      category,
      coordinates: { lat, lng },
      address: fullAddress,
      phone: rawPhone || undefined,
      openingHours: tags.opening_hours?.trim() || undefined,
      emergencyCapable:
        tags.emergency === 'yes' || category === 'police' || category === 'fire_rescue',
      sourceName: 'OpenStreetMap (Overpass API)',
      sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      lastVerifiedIso: verifiedAtIso,
    });
  }

  return results;
}

/**
 * Builds transparent, source-cited safety indicators without inventing arbitrary crime indices or safety scores.
 */
export function evaluateTransparentSafetyIndicators(params: {
  destination: Destination | null;
  weatherReport?: DestinationWeatherReport;
  alertsFeedStatus?: 'live' | 'unavailable';
  nearbyHelp: NearbyHelpApiResponse | null;
  locationPermission: LocationPermissionStatus;
  userLocation: VerifiedUserLocation | null;
  isOffline: boolean;
}): TransparentSafetyIndicator[] {
  const {
    destination,
    weatherReport,
    alertsFeedStatus,
    nearbyHelp,
    locationPermission,
    userLocation,
    isOffline,
  } = params;

  const indicators: TransparentSafetyIndicator[] = [];

  // 1. Official IMD Chennai / NDMA SACHET CAP Bulletins
  const officialBulletins =
    weatherReport?.alerts.filter((a) => a.isOfficialBulletin) || [];
  if (isOffline || alertsFeedStatus === 'unavailable' || !weatherReport) {
    indicators.push({
      id: 'official-cap-bulletins',
      label: 'Official Government Weather / Disaster Alerts',
      status: 'unavailable',
      valueDisplay: isOffline ? 'Offline — Feed Unreachable' : 'Feed Unavailable',
      calculationExplanation:
        'Checked against NDMA SACHET / IMD Chennai CAP RSS bulletins matched to district names. Live feed unreachable right now.',
      sourceName: 'NDMA SACHET / IMD Chennai CAP RSS',
      lastUpdatedIso: weatherReport?.fetchedAtIso,
    });
  } else {
    const severeOfficial = officialBulletins.some((a) => a.severity === 'severe');
    indicators.push({
      id: 'official-cap-bulletins',
      label: 'Official Government Weather / Disaster Alerts',
      status: severeOfficial
        ? 'advisory'
        : officialBulletins.length > 0
          ? 'caution'
          : 'verified_clear',
      valueDisplay:
        officialBulletins.length > 0
          ? `${officialBulletins.length} Active Official Bulletin(s)`
          : '0 Active District Bulletins',
      calculationExplanation:
        'Directly parsed from official CAP RSS district advisories (never estimated or extrapolated).',
      sourceName: 'NDMA SACHET / IMD Chennai CAP RSS',
      lastUpdatedIso: weatherReport.fetchedAtIso,
    });
  }

  // 2. Live Meteorological Thresholds (Open-Meteo)
  if (isOffline || !weatherReport) {
    indicators.push({
      id: 'open-meteo-conditions',
      label: 'Live Meteorological Conditions',
      status: 'unavailable',
      valueDisplay: 'Live Telemetry Unavailable',
      calculationExplanation:
        'Requires live Open-Meteo API response for temperature, rain, wind gusts, and WMO weather code.',
      sourceName: 'Open-Meteo Forecast API',
    });
  } else {
    const derivedAlerts = weatherReport.alerts.filter((a) => !a.isOfficialBulletin);
    const cur = weatherReport.current;
    indicators.push({
      id: 'open-meteo-conditions',
      label: 'Live Meteorological Conditions',
      status:
        weatherReport.travelAssessment.status === 'advisory'
          ? 'advisory'
          : weatherReport.travelAssessment.status === 'caution'
            ? 'caution'
            : 'verified_clear',
      valueDisplay: `${Math.round(cur.temperatureC)}°C · ${cur.conditionLabel} (${derivedAlerts.length} threshold advisory)`,
      calculationExplanation: `Derived transparently from live Open-Meteo WMO code (${cur.weatherCode}), feels-like ${Math.round(
        cur.feelsLikeC
      )}°C, and gusts ${Math.round(cur.windGustsKmh)} km/h. Clearly separated from official IMD alerts.`,
      sourceName: 'Open-Meteo Forecast API',
      lastUpdatedIso: weatherReport.fetchedAtIso,
    });
  }

  // 3. Verified Medical & Police Infrastructure (OpenStreetMap Overpass)
  const helpPoints = nearbyHelp?.helpPoints || [];
  const medicalCount = helpPoints.filter((p) => p.category === 'hospital').length;
  const policeCount = helpPoints.filter((p) => p.category === 'police').length;
  const pharmacyCount = helpPoints.filter((p) => p.category === 'pharmacy').length;

  if (!nearbyHelp || nearbyHelp.status === 'unavailable') {
    indicators.push({
      id: 'nearby-help-coverage',
      label: 'Nearby Emergency & Medical Facilities',
      status: 'unavailable',
      valueDisplay: 'OSM Overpass Query Unavailable',
      calculationExplanation:
        'Queries OpenStreetMap Overpass API within search radius around selected hub or GPS position. Unavailable right now.',
      sourceName: 'OpenStreetMap Overpass API',
    });
  } else {
    const statusText =
      nearbyHelp.status === 'cached_offline'
        ? `Cached Snapshot: ${medicalCount} Hospitals/Clinics · ${policeCount} Police · ${pharmacyCount} Pharmacies`
        : `${medicalCount} Hospitals/Clinics · ${policeCount} Police · ${pharmacyCount} Pharmacies`;
    indicators.push({
      id: 'nearby-help-coverage',
      label: `Mapped Emergency Services (${Math.round(nearbyHelp.radiusMeters / 1000)} km radius)`,
      status: medicalCount + policeCount > 0 ? 'verified_clear' : 'caution',
      valueDisplay: statusText,
      calculationExplanation: `Exact count of OpenStreetMap amenity=hospital|clinic|police|pharmacy entities within ${Math.round(
        nearbyHelp.radiusMeters / 1000
      )} km of ${nearbyHelp.queryCenter.label}. Unlisted clinics may exist outside OSM coverage.`,
      sourceName: nearbyHelp.providerName,
      lastUpdatedIso: nearbyHelp.fetchedAtIso,
    });
  }

  // 4. Device GPS Precision & Permission
  indicators.push({
    id: 'device-gps-state',
    label: 'Device GPS Location Permission',
    status:
      locationPermission === 'granted' && userLocation
        ? 'verified_clear'
        : locationPermission === 'denied'
          ? 'caution'
          : 'unavailable',
    valueDisplay:
      locationPermission === 'granted' && userLocation
        ? `Granted (±${Math.round(userLocation.accuracyMeters ?? 50)} m)`
        : locationPermission === 'denied'
          ? 'Denied by User / Browser'
          : 'Not Enabled (Using Hub Coordinates)',
    calculationExplanation:
      'Obtained strictly via explicit user request to browser navigator.geolocation. Distance calculations use Haversine geometry from this coordinate or chosen destination.',
    sourceName: 'Device Geolocation API',
    lastUpdatedIso: userLocation?.capturedAtIso,
  });

  // 5. Offline Emergency Guide Readiness
  indicators.push({
    id: 'offline-emergency-guide',
    label: 'Offline Emergency Contacts & Guides',
    status: 'verified_clear',
    valueDisplay: `${VERIFIED_TN_EMERGENCY_DOSSIER.contacts.length} State Dispatch Numbers Cached`,
    calculationExplanation:
      'Official Tamil Nadu emergency numbers (112, 108, 100, 1070, 1800-425-31111, 139, 1091) cached locally. Viewing cached guides does not guarantee cellular voice signal.',
    sourceName: 'Govt. of Tamil Nadu / ERSS Official Directory',
    lastUpdatedIso: VERIFIED_TN_EMERGENCY_DOSSIER.lastUpdatedIso,
  });

  // 6. Explicit Non-Fabrication Disclosure for Crime Statistics
  indicators.push({
    id: 'crime-stats-disclosure',
    label: `District Crime & Safety Index${destination ? ` (${destination.district})` : ''}`,
    status: 'unavailable',
    valueDisplay: 'Unavailable — Not Fabricated',
    calculationExplanation:
      'TourX AI has no live NCRB/District Police real-time incident feed and intentionally refuses to invent percentage safety scores or unverified crime statistics.',
    sourceName: 'Transparency Policy',
  });

  return indicators;
}

/**
 * Formats an explicit user-authorized SOS / trip check-in message containing only approved fields.
 */
export function buildUserAuthorizedSharePayload(params: {
  reason: 'sos_alert' | 'trip_checkin';
  userLocation: VerifiedUserLocation | null;
  fallbackDestination: Destination | null;
  includeCoordinates: boolean;
  includeItinerary: boolean;
  activeItinerary?: GeneratedItinerary | null;
  customMessage?: string;
}): {
  title: string;
  bodyText: string;
  mapsLink?: string;
} {
  const {
    reason,
    userLocation,
    fallbackDestination,
    includeCoordinates,
    includeItinerary,
    activeItinerary,
    customMessage,
  } = params;

  const coord =
    includeCoordinates && userLocation
      ? { lat: userLocation.lat, lng: userLocation.lng, isGps: true }
      : includeCoordinates && fallbackDestination
        ? {
            lat: fallbackDestination.coordinates.lat,
            lng: fallbackDestination.coordinates.lng,
            isGps: false,
          }
        : null;

  const mapsLink = coord
    ? `https://www.google.com/maps?q=${coord.lat.toFixed(5)},${coord.lng.toFixed(5)}`
    : undefined;

  const lines: string[] = [];
  lines.push(
    reason === 'sos_alert'
      ? 'URGENT TOURIST ASSISTANCE CHECK-IN (User-Authorized via TourX AI)'
      : 'TourX AI Trip Safety Check-In'
  );

  if (customMessage?.trim()) {
    lines.push(`Note: ${customMessage.trim()}`);
  }

  if (coord) {
    lines.push(
      coord.isGps
        ? `Live GPS Coordinates: ${coord.lat.toFixed(5)}°N, ${coord.lng.toFixed(5)}°E`
        : `Selected Destination Hub (${fallbackDestination?.name}): ${coord.lat.toFixed(5)}°N, ${coord.lng.toFixed(5)}°E`
    );
    lines.push(`Map Pin: ${mapsLink}`);
  } else {
    lines.push('Location: Coordinates omitted or unavailable.');
  }

  if (includeItinerary && activeItinerary) {
    lines.push(
      `Active Itinerary: ${activeItinerary.title} (${activeItinerary.days
        .slice(0, 4)
        .map((d) => d.destinationName.split(' (')[0])
        .join(' -> ')})`
    );
  }

  lines.push(`Timestamp: ${new Date().toLocaleString('en-IN')}`);

  return {
    title:
      reason === 'sos_alert'
        ? 'Emergency Location & Safety Check-In'
        : 'TourX AI Trip Check-In',
    bodyText: lines.join('\n'),
    mapsLink,
  };
}

export function buildNavigationUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

export function sanitizeDialNumber(phone: string): string {
  return String(phone || '').replace(/[^0-9+*#]/g, '');
}

// =============================================================================
// Device-Local Storage Helpers (Trusted Contacts, Share State, Cached Help POIs)
// =============================================================================

export function loadTrustedContacts(): TrustedContact[] {
  try {
    const raw = localStorage.getItem(TRUSTED_CONTACTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (c) =>
            c &&
            typeof c.id === 'string' &&
            typeof c.name === 'string' &&
            typeof c.phone === 'string'
        )
      : [];
  } catch {
    return [];
  }
}

export function saveTrustedContacts(contacts: TrustedContact[]): void {
  try {
    localStorage.setItem(TRUSTED_CONTACTS_STORAGE_KEY, JSON.stringify(contacts.slice(0, 15)));
  } catch {
    // ignore quota error
  }
}

export function loadLocationShareSession(): LocationShareSession {
  try {
    const raw = localStorage.getItem(SHARE_SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocationShareSession;
      if (parsed && typeof parsed.active === 'boolean') {
        if (
          parsed.active &&
          parsed.expiresAtIso &&
          Date.now() > Date.parse(parsed.expiresAtIso)
        ) {
          return {
            active: false,
            sharedWithContactIds: [],
            includeLiveCoordinates: false,
            includeActiveItinerary: false,
          };
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return {
    active: false,
    sharedWithContactIds: [],
    includeLiveCoordinates: false,
    includeActiveItinerary: false,
  };
}

export function saveLocationShareSession(session: LocationShareSession): void {
  try {
    localStorage.setItem(SHARE_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function saveCachedNearbyHelpForDest(
  destId: string,
  payload: NearbyHelpApiResponse
): void {
  try {
    localStorage.setItem(`${CACHED_HELP_PREFIX}${destId}`, JSON.stringify(payload));
  } catch {
    // ignore quota
  }
}

export function loadCachedNearbyHelpForDest(
  destId: string
): NearbyHelpApiResponse | null {
  try {
    const raw = localStorage.getItem(`${CACHED_HELP_PREFIX}${destId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NearbyHelpApiResponse;
    if (!parsed || !Array.isArray(parsed.helpPoints)) return null;
    const validHelpPoints = parsed.helpPoints.filter(
      (p) =>
        p &&
        typeof p.id === 'string' &&
        typeof p.name === 'string' &&
        p.coordinates &&
        Number.isFinite(p.coordinates.lat) &&
        Number.isFinite(p.coordinates.lng)
    );
    return {
      ...parsed,
      helpPoints: validHelpPoints,
      status: 'cached_offline',
      isCached: true,
    };
  } catch {
    return null;
  }
}
