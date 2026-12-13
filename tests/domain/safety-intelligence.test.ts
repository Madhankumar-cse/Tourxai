import test from 'node:test';
import assert from 'node:assert/strict';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import {
  attachVerifiedDistances,
  buildNavigationUrl,
  buildUserAuthorizedSharePayload,
  computeStraightLineDistanceKm,
  evaluateTransparentSafetyIndicators,
  loadCachedNearbyHelpForDest,
  loadLocationShareSession,
  loadTrustedContacts,
  OverpassRawElement,
  parseOverpassHelpElements,
  sanitizeDialNumber,
  saveCachedNearbyHelpForDest,
  saveLocationShareSession,
  saveTrustedContacts,
} from '../../src/domain/safety-intelligence';
import {
  DestinationWeatherReport,
  NearbyHelpApiResponse,
  SafetyHelpCategory,
  TrustedContact,
} from '../../src/types/tourism';
import { getSafetyStrings } from '../../src/i18n/safetyTranslations';
import { SUPPORTED_LANGUAGES } from '../../src/i18n/translations';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return store;
}

test('parseOverpassHelpElements extracts real OSM entities without fabricating missing phone or address fields', () => {
  const elements: OverpassRawElement[] = [
    {
      type: 'node',
      id: 1001,
      lat: 9.9196,
      lon: 78.1195,
      tags: {
        amenity: 'hospital',
        name: 'Government Rajaji Hospital',
        'addr:street': 'Panagal Road',
        'addr:city': 'Madurai',
        phone: '+91 452 253 2535',
        emergency: 'yes',
      },
    },
    {
      type: 'way',
      id: 2002,
      center: { lat: 9.9205, lon: 78.121 },
      tags: {
        amenity: 'police',
        name: 'Tallakulam Police Station',
      },
    },
    {
      type: 'node',
      id: 3003,
      lat: 9.918,
      lon: 78.117,
      tags: {
        amenity: 'pharmacy',
        // Missing name intentionally - must be skipped so unnamed clutter is not rendered
      },
    },
    {
      type: 'node',
      id: 4004,
      lat: 9.922,
      lon: 78.124,
      tags: {
        amenity: 'fire_station',
        operator: 'TN Fire and Rescue Services, Madurai',
        'addr:full': 'Periyar Bus Stand East, Madurai 625001',
      },
    },
  ];

  const parsed = parseOverpassHelpElements(elements, '2026-05-01T08:00:00.000Z');
  assert.equal(parsed.length, 3);

  const hospital = parsed[0];
  assert.equal(hospital.category, 'hospital');
  assert.equal(hospital.name, 'Government Rajaji Hospital');
  assert.equal(hospital.address, 'Panagal Road, Madurai');
  assert.equal(hospital.phone, '+91 452 253 2535');
  assert.equal(hospital.emergencyCapable, true);
  assert.equal(hospital.sourceUrl, 'https://www.openstreetmap.org/node/1001');

  const police = parsed[1];
  assert.equal(police.category, 'police');
  assert.equal(police.address, undefined);
  assert.equal(police.phone, undefined); // Never fabricated
  assert.equal(police.emergencyCapable, true);
  assert.equal(police.sourceUrl, 'https://www.openstreetmap.org/way/2002');

  const fire = parsed[2];
  assert.equal(fire.category, 'fire_rescue');
  assert.equal(fire.name, 'TN Fire and Rescue Services, Madurai');
  assert.equal(fire.address, 'Periyar Bus Stand East, Madurai 625001');
});

test('attachVerifiedDistances computes Haversine distances accurately and omits distances without reference coordinates', () => {
  const sample = parseOverpassHelpElements(
    [
      {
        type: 'node',
        id: 1,
        lat: 9.93,
        lon: 78.14,
        tags: { amenity: 'hospital', name: 'Hospital A' },
      },
      {
        type: 'node',
        id: 2,
        lat: 9.92,
        lon: 78.12,
        tags: { amenity: 'police', name: 'Police B' },
      },
    ],
    '2026-05-01T08:00:00.000Z'
  );

  // Without reference coordinates, distanceKm must strictly stay undefined
  const withoutRef = attachVerifiedDistances(sample, null);
  assert.equal(withoutRef[0].distanceKm, undefined);
  assert.equal(withoutRef[1].distanceKm, undefined);

  // With Meenakshi Temple / Madurai reference coordinate, Police B is closer and sorted first
  const withRef = attachVerifiedDistances(sample, { lat: 9.9195, lng: 78.1193 });
  assert.equal(withRef[0].name, 'Police B');
  assert.ok(typeof withRef[0].distanceKm === 'number' && withRef[0].distanceKm < 1);
  assert.ok(
    typeof withRef[1].distanceKm === 'number' &&
      withRef[1].distanceKm > (withRef[0].distanceKm ?? 0)
  );

  // Direct Haversine check: Chennai to Madurai ~420-430 km straight-line
  const chennaiToMadurai = computeStraightLineDistanceKm(13.0827, 80.2707, 9.9252, 78.1198);
  assert.ok(chennaiToMadurai > 410 && chennaiToMadurai < 440);
});

test('evaluateTransparentSafetyIndicators strictly separates official CAP alerts from telemetry and never fabricates crime scores', () => {
  const madurai =
    TAMIL_NADU_DESTINATIONS.find((d) => d.district.toLowerCase() === 'madurai') ||
    TAMIL_NADU_DESTINATIONS[0];
  const mockWeather: DestinationWeatherReport = {
    destinationId: madurai.id,
    destinationName: madurai.name,
    district: madurai.district,
    elevationMeters: 134,
    providerName: 'Open-Meteo Forecast API',
    providerUrl: 'https://open-meteo.com/',
    fetchedAtIso: '2026-05-01T08:00:00.000Z',
    isCached: false,
    current: {
      temperatureC: 37,
      feelsLikeC: 41,
      humidityPercent: 58,
      windSpeedKmh: 16,
      windGustsKmh: 28,
      precipitationMm: 0,
      rainMm: 0,
      cloudCoverPercent: 25,
      precipitationProbabilityPercent: 10,
      weatherCode: 1,
      conditionKind: 'clear',
      conditionLabel: 'Mainly clear',
      isDay: true,
      sunriseIso: '2026-05-01T05:58',
      sunsetIso: '2026-05-01T18:31',
      observedAtIso: '2026-05-01T08:00:00.000Z',
    },
    dailyForecast: [],
    alerts: [
      {
        id: 'cap-1',
        title: 'IMD Thunderstorm Warning for Madurai District',
        severity: 'severe',
        category: 'thunderstorm',
        description: 'Official CAP district bulletin.',
        authority: 'IMD Chennai CAP RSS',
        isOfficialBulletin: true,
        issuedAtIso: '2026-05-01T07:30:00.000Z',
        affectedDistricts: ['Madurai'],
        affectedDestinationIds: [madurai.id],
      },
      {
        id: 'telemetry-heat-1',
        title: 'Heat Comfort Caution (37°C)',
        severity: 'advisory',
        category: 'extreme_heat',
        description: 'Measured telemetry advisory.',
        authority: 'Open-Meteo Telemetry Threshold',
        isOfficialBulletin: false,
        issuedAtIso: '2026-05-01T08:00:00.000Z',
        affectedDistricts: ['Madurai'],
        affectedDestinationIds: [madurai.id],
      },
    ],
    travelAssessment: {
      status: 'caution',
      summary: 'High afternoon feels-like temperature.',
      concerns: ['High UV & heat'],
      recommendedActivities: ['Hydrate frequently'],
      fallbackActivities: ['Indoor heritage museum'],
      suggestedAlternatives: [],
    },
  };

  const mockHelp: NearbyHelpApiResponse = {
    status: 'verified_live',
    providerName: 'OpenStreetMap (Overpass API)',
    providerUrl: 'https://overpass-api.de/',
    fetchedAtIso: '2026-05-01T08:01:00.000Z',
    queryCenter: { lat: madurai.coordinates.lat, lng: madurai.coordinates.lng, label: madurai.name },
    radiusMeters: 12000,
    isCached: false,
    note: 'Live query ok',
    helpPoints: [
      {
        id: 'osm-node-1',
        name: 'Govt Hospital',
        category: 'hospital' as SafetyHelpCategory,
        coordinates: { lat: 9.92, lng: 78.12 },
        emergencyCapable: true,
        sourceName: 'OpenStreetMap (Overpass API)',
        sourceUrl: 'https://www.openstreetmap.org/node/1',
        lastVerifiedIso: '2026-05-01T08:01:00.000Z',
      },
    ],
  };

  const indicators = evaluateTransparentSafetyIndicators({
    destination: madurai,
    weatherReport: mockWeather,
    alertsFeedStatus: 'live',
    nearbyHelp: mockHelp,
    locationPermission: 'denied',
    userLocation: null,
    isOffline: false,
  });

  const capIndicator = indicators.find((i) => i.id === 'official-cap-bulletins');
  assert.equal(capIndicator?.status, 'advisory');
  assert.match(capIndicator?.valueDisplay || '', /1 Active Official Bulletin/);

  const gpsIndicator = indicators.find((i) => i.id === 'device-gps-state');
  assert.equal(gpsIndicator?.status, 'caution');
  assert.match(gpsIndicator?.valueDisplay || '', /Denied/);

  const crimeIndicator = indicators.find((i) => i.id === 'crime-stats-disclosure');
  assert.equal(crimeIndicator?.status, 'unavailable');
  assert.match(crimeIndicator?.valueDisplay || '', /Unavailable/);
});

test('buildUserAuthorizedSharePayload respects user privacy toggles and builds explicit navigation links', () => {
  const dest = TAMIL_NADU_DESTINATIONS[0];
  const withCoords = buildUserAuthorizedSharePayload({
    reason: 'sos_alert',
    userLocation: {
      lat: 12.6165,
      lng: 80.199,
      accuracyMeters: 18,
      capturedAtIso: '2026-05-01T09:00:00.000Z',
    },
    fallbackDestination: dest,
    includeCoordinates: true,
    includeItinerary: false,
  });
  assert.match(withCoords.bodyText, /12\.61650°N, 80\.19900°E/);
  assert.ok(withCoords.mapsLink?.includes('12.61650,80.19900'));

  const withoutCoords = buildUserAuthorizedSharePayload({
    reason: 'trip_checkin',
    userLocation: null,
    fallbackDestination: dest,
    includeCoordinates: false,
    includeItinerary: false,
    customMessage: 'Checking in safely at temple gate.',
  });
  assert.equal(withoutCoords.mapsLink, undefined);
  assert.match(withoutCoords.bodyText, /Coordinates omitted or unavailable/);
  assert.match(withoutCoords.bodyText, /Checking in safely/);

  const navUrl = buildNavigationUrl(9.9195, 78.1193);
  assert.equal(navUrl, 'https://www.google.com/maps/dir/?api=1&destination=9.91950,78.11930');
});

test('device-local trusted contacts, location share expiry/stop, and offline nearby help cache behave deterministically', () => {
  installMockLocalStorage();

  const contacts: TrustedContact[] = [
    {
      id: 'c1',
      name: 'Kavitha R.',
      relationship: 'Family',
      phone: '+91 98400 11223',
      addedAtIso: '2026-05-01T07:00:00.000Z',
    },
  ];
  saveTrustedContacts(contacts);
  assert.equal(loadTrustedContacts().length, 1);
  assert.equal(loadTrustedContacts()[0].name, 'Kavitha R.');

  // Expired share session must auto-clear to inactive
  saveLocationShareSession({
    active: true,
    startedAtIso: '2020-01-01T00:00:00.000Z',
    expiresAtIso: '2020-01-01T01:00:00.000Z',
    sharedWithContactIds: ['c1'],
    includeLiveCoordinates: true,
    includeActiveItinerary: false,
  });
  assert.equal(loadLocationShareSession().active, false);

  // Active future share session persists until explicitly stopped
  saveLocationShareSession({
    active: true,
    startedAtIso: new Date().toISOString(),
    expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
    sharedWithContactIds: ['c1'],
    includeLiveCoordinates: true,
    includeActiveItinerary: true,
  });
  assert.equal(loadLocationShareSession().active, true);

  // Cache nearby help snapshot for offline fallback
  saveCachedNearbyHelpForDest('mamallapuram', {
    status: 'verified_live',
    providerName: 'OpenStreetMap (Overpass API)',
    providerUrl: 'https://overpass-api.de/',
    fetchedAtIso: '2026-05-01T08:00:00.000Z',
    queryCenter: { lat: 12.6165, lng: 80.199, label: 'Mamallapuram' },
    radiusMeters: 12000,
    isCached: false,
    note: 'Live query ok',
    helpPoints: [
      {
        id: 'osm-node-50',
        name: 'Mamallapuram Govt Primary Health Centre',
        category: 'hospital',
        coordinates: { lat: 12.62, lng: 80.19 },
        emergencyCapable: true,
        sourceName: 'OpenStreetMap (Overpass API)',
        sourceUrl: 'https://www.openstreetmap.org/node/50',
        lastVerifiedIso: '2026-05-01T08:00:00.000Z',
      },
    ],
  });

  const offlineLoaded = loadCachedNearbyHelpForDest('mamallapuram');
  assert.ok(offlineLoaded);
  assert.equal(offlineLoaded.status, 'cached_offline');
  assert.equal(offlineLoaded.isCached, true);
  assert.equal(offlineLoaded.helpPoints.length, 1);
});

test('getSafetyStrings provides complete non-empty copy across all 11 supported application languages', () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    const s = getSafetyStrings(lang.code);
    assert.ok(s.navSafety.trim().length > 0, `Missing navSafety for ${lang.code}`);
    assert.ok(s.sosButtonLabel.trim().length > 0, `Missing sosButtonLabel for ${lang.code}`);
    assert.ok(s.stopSharingBtn.trim().length > 0, `Missing stopSharingBtn for ${lang.code}`);
    assert.ok(s.startSharingBtn.trim().length > 0, `Missing startSharingBtn for ${lang.code}`);
  }
});

test('sanitizeDialNumber strips unsafe URI characters and cached nearby help loader filters corrupted entries', () => {
  assert.equal(sanitizeDialNumber('+91 98400-11223?body=hack'), '+919840011223');
  assert.equal(sanitizeDialNumber('*112#'), '*112#');

  installMockLocalStorage();
  localStorage.setItem(
    'tourx_cached_nearby_help_v1_madurai',
    JSON.stringify({
      status: 'verified_live',
      providerName: 'OpenStreetMap (Overpass API)',
      providerUrl: 'https://www.openstreetmap.org/',
      queryCenter: { lat: 9.9195, lng: 78.1193, label: 'Madurai' },
      radiusMeters: 12000,
      fetchedAtIso: '2026-05-01T08:00:00.000Z',
      isCached: false,
      note: 'Cached snapshot',
      helpPoints: [
        {
          id: 'valid-pt',
          name: 'Rajaji Govt Hospital',
          category: 'hospital',
          coordinates: { lat: 9.928, lng: 78.135 },
          emergencyCapable: true,
          sourceName: 'OpenStreetMap (Overpass API)',
          sourceUrl: 'https://www.openstreetmap.org/node/1',
          lastVerifiedIso: '2026-05-01T08:00:00.000Z',
        },
        {
          id: 'bad-pt',
          name: 'Corrupted Missing Coords',
          category: 'hospital',
          coordinates: null,
        },
      ],
    })
  );

  const loaded = loadCachedNearbyHelpForDest('madurai');
  assert.ok(loaded);
  assert.equal(loaded.helpPoints.length, 1);
  assert.equal(loaded.helpPoints[0].id, 'valid-pt');
});
