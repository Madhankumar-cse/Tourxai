import { test, describe } from 'node:test';
import assert from 'node:assert';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import {
  MAP_CATEGORY_OPTIONS,
  ROUTE_FALLBACK_PROVIDER_LABEL,
  buildHaversineRouteEstimate,
  clusterDestinationsForZoom,
  computeRouteWithFallback,
  filterMapDestinations,
  formatRouteDistanceKm,
  formatRouteDurationSeconds,
  getCoordinateVerificationMeta,
  getMapBalancingAlternatives,
  isValidTamilNaduCoordinate,
  matchesMapCategory,
  parseGoogleDurationSeconds,
  resetRouteApiAvailabilityCache,
} from '../../src/domain/map-explorer';
import { getMapStrings } from '../../src/i18n/mapTranslations';
import { SUPPORTED_LANGUAGES } from '../../src/i18n/translations';
import { buildDeterministicItinerary } from '../../src/utils/calculations';
import { DestinationCategory, TripPreferences } from '../../src/types/tourism';

describe('Domain: Smart Interactive Tamil Nadu Map Explorer', () => {
  test('All 28 destinations have unique IDs, valid Tamil Nadu coordinates, image paths, and verified sources', () => {
    assert.strictEqual(
      TAMIL_NADU_DESTINATIONS.length,
      28,
      'Expected exactly 28 verified Tamil Nadu destinations'
    );

    const seenIds = new Set<string>();
    for (const dest of TAMIL_NADU_DESTINATIONS) {
      assert.ok(!seenIds.has(dest.id), `Duplicate destination ID: ${dest.id}`);
      seenIds.add(dest.id);

      assert.ok(
        isValidTamilNaduCoordinate(dest.coordinates.lat, dest.coordinates.lng),
        `Invalid Tamil Nadu coordinates for ${dest.id}: (${dest.coordinates.lat}, ${dest.coordinates.lng})`
      );
      assert.ok(
        dest.imageUrl.startsWith('/assets/destinations/'),
        `Expected bundled local photo for ${dest.id}, got ${dest.imageUrl}`
      );
      assert.ok(
        Array.isArray(dest.verifiedSources) && dest.verifiedSources.length > 0,
        `Missing verified sources for ${dest.id}`
      );
    }
  });

  test('All 9 map category filters including spiritual and adventure return accurate non-empty marker sets', () => {
    assert.strictEqual(MAP_CATEGORY_OPTIONS.length, 9);
    assert.strictEqual(
      filterMapDestinations(TAMIL_NADU_DESTINATIONS, 'all').length,
      28
    );

    for (const category of MAP_CATEGORY_OPTIONS) {
      const results = filterMapDestinations(TAMIL_NADU_DESTINATIONS, category);
      assert.ok(
        results.length > 0,
        `Category ${category} returned zero destinations`
      );
      for (const dest of results) {
        assert.ok(matchesMapCategory(dest, category));
      }
    }

    const spiritualResults = filterMapDestinations(
      TAMIL_NADU_DESTINATIONS,
      'spiritual'
    );
    assert.strictEqual(spiritualResults.length, 11);
    assert.ok(spiritualResults.some((d) => d.id === 'thanjavur'));
    assert.ok(spiritualResults.some((d) => d.id === 'rameswaram'));

    const adventureResults = filterMapDestinations(
      TAMIL_NADU_DESTINATIONS,
      'adventure'
    );
    assert.strictEqual(adventureResults.length, 12);
    assert.ok(adventureResults.some((d) => d.id === 'gingee-fort'));
    assert.ok(adventureResults.some((d) => d.id === 'kolli-hills'));

    const gemResults = filterMapDestinations(
      TAMIL_NADU_DESTINATIONS,
      'hidden_gems'
    );
    assert.ok(gemResults.every((d) => d.isHiddenGem));

    const popularResults = filterMapDestinations(
      TAMIL_NADU_DESTINATIONS,
      'popular'
    );
    assert.ok(popularResults.every((d) => d.typicalDemandLevel === 'High'));

    const searchByDistrict = filterMapDestinations(
      TAMIL_NADU_DESTINATIONS,
      'all',
      'Nilgiris'
    );
    assert.ok(searchByDistrict.length >= 2);
  });

  test('Zoom-responsive clustering groups adjacent stops when zoomed out while preserving selected & route markers', () => {
    assert.deepStrictEqual(clusterDestinationsForZoom([], 6.5), []);

    const zoomedOutClusters = clusterDestinationsForZoom(
      TAMIL_NADU_DESTINATIONS,
      6.2,
      ['thanjavur', 'madurai'],
      'ooty-udhagamandalam'
    );
    assert.ok(
      zoomedOutClusters.some((c) => c.isCluster && c.destinations.length >= 2),
      'Expected multi-stop clusters at statewide zoom 6.2'
    );

    const totalRepresented = zoomedOutClusters.reduce(
      (sum, c) => sum + c.destinations.length,
      0
    );
    assert.strictEqual(totalRepresented, TAMIL_NADU_DESTINATIONS.length);

    for (const pinnedId of ['thanjavur', 'madurai', 'ooty-udhagamandalam']) {
      const pinnedCluster = zoomedOutClusters.find(
        (c) => !c.isCluster && c.destinationIds.includes(pinnedId)
      );
      assert.ok(
        pinnedCluster,
        `Expected pinned/route destination ${pinnedId} to remain unclustered`
      );
    }

    const zoomedInMarkers = clusterDestinationsForZoom(
      TAMIL_NADU_DESTINATIONS,
      9.0,
      ['thanjavur'],
      'ooty-udhagamandalam'
    );
    assert.strictEqual(zoomedInMarkers.length, TAMIL_NADU_DESTINATIONS.length);
    assert.ok(zoomedInMarkers.every((m) => !m.isCluster));
  });

  test('getCoordinateVerificationMeta formats verified coordinates, elevation/region tags, and flags out-of-bounds points', () => {
    for (const dest of TAMIL_NADU_DESTINATIONS) {
      const meta = getCoordinateVerificationMeta(dest);
      assert.match(meta.latLabel, /^\d+\.\d{4}° N$/);
      assert.match(meta.lngLabel, /^\d+\.\d{4}° E$/);
      assert.strictEqual(meta.precisionLabel, 'Verified Site Coordinates');
      assert.ok(meta.elevationTag.trim().length > 0);
      assert.ok(meta.sourceCount > 0);
      assert.ok(meta.primarySourceTitle.trim().length > 0);
    }

    const ooty = TAMIL_NADU_DESTINATIONS.find(
      (d) => d.id === 'ooty-udhagamandalam'
    )!;
    assert.match(getCoordinateVerificationMeta(ooty).elevationTag, /2,240 m/);

    const outOfBounds = {
      ...ooty,
      coordinates: { lat: 28.6139, lng: 77.209 },
    };
    assert.strictEqual(
      getCoordinateVerificationMeta(outOfBounds).precisionLabel,
      'Outside Tamil Nadu Bounds'
    );
  });

  test('Smart Tourism Balancing connects popular destinations with data-backed alternatives', () => {
    const popularDestinations = TAMIL_NADU_DESTINATIONS.filter(
      (d) => d.typicalDemandLevel === 'High'
    );
    assert.ok(popularDestinations.length >= 6);

    for (const hub of popularDestinations) {
      const alternatives = getMapBalancingAlternatives(
        hub,
        TAMIL_NADU_DESTINATIONS
      );
      assert.ok(
        alternatives.length > 0,
        `Expected balancing alternatives for popular hub ${hub.id}`
      );
      for (const rec of alternatives) {
        assert.notStrictEqual(rec.alternativeDestination.typicalDemandLevel, 'High');
        assert.ok(rec.distanceBetweenKm > 0);
        assert.ok(rec.suitabilityScore >= 60 && rec.suitabilityScore <= 100);
        assert.ok(Number.isFinite(rec.costDifferencePercent));
      }
    }

    const hiddenGem = TAMIL_NADU_DESTINATIONS.find((d) => d.isHiddenGem);
    assert.ok(hiddenGem);
    assert.deepStrictEqual(
      getMapBalancingAlternatives(hiddenGem, TAMIL_NADU_DESTINATIONS),
      []
    );
  });

  test('Routes API duration/distance formatters handle valid payloads and never fabricate on invalid inputs', () => {
    assert.strictEqual(parseGoogleDurationSeconds('4125s'), 4125);
    assert.strictEqual(parseGoogleDurationSeconds('3600.4s'), 3600);
    assert.strictEqual(parseGoogleDurationSeconds(900000), 900);
    assert.strictEqual(parseGoogleDurationSeconds(null), null);
    assert.strictEqual(parseGoogleDurationSeconds('invalid'), null);
    assert.strictEqual(parseGoogleDurationSeconds(-500), null);

    assert.strictEqual(formatRouteDistanceKm(184500), '185 km');
    assert.strictEqual(formatRouteDistanceKm(42300), '42.3 km');
    assert.strictEqual(formatRouteDistanceKm(Number.NaN), '—');
    assert.strictEqual(formatRouteDistanceKm(-10), '—');

    assert.strictEqual(formatRouteDurationSeconds(5400), '1h 30m');
    assert.strictEqual(formatRouteDurationSeconds(2700), '45m');
    assert.strictEqual(formatRouteDurationSeconds(7200), '2h');
    assert.strictEqual(formatRouteDurationSeconds(-1), '—');
  });

  test('Map UI translations provide complete localized strings for all 11 supported languages', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const strings = getMapStrings(lang.code);
      assert.ok(strings.navMap.trim().length > 0, `Missing navMap for ${lang.code}`);
      assert.ok(strings.mapTitle.trim().length > 0, `Missing mapTitle for ${lang.code}`);
      assert.ok(strings.clusterExpandHint.trim().length > 0);
      assert.ok(strings.coordinateVerifiedLabel.trim().length > 0);
      assert.ok(strings.zoomInLabel.trim().length > 0);
      assert.ok(strings.zoomOutLabel.trim().length > 0);
      assert.ok(strings.fitStateLabel.trim().length > 0);
      for (const cat of MAP_CATEGORY_OPTIONS) {
        assert.ok(
          strings.categories[cat]?.trim().length > 0,
          `Missing category label ${cat} for ${lang.code}`
        );
      }
    }
  });

  test('Ordered map route stops integrate cleanly into deterministic Trip Planner itinerary', () => {
    const orderedIds = [
      'mamallapuram',
      'pichavaram-mangroves',
      'gangaikonda-cholapuram',
    ];
    const prefs: TripPreferences = {
      startingCity: 'Chennai',
      durationDays: 3,
      travelersCount: 2,
      totalBudgetINR: 28000,
      transportMode: 'ev_train_hybrid',
      stayTier: 'homestay_eco',
      selectedCategories: [
        DestinationCategory.HERITAGE,
        DestinationCategory.COASTAL_BACKWATER,
      ],
      prioritizeHiddenGems: true,
      enableDynamicBalancing: true,
      pacePreference: 'balanced',
      selectedDestinationIds: orderedIds,
    };

    const itinerary = buildDeterministicItinerary(prefs, TAMIL_NADU_DESTINATIONS);
    assert.strictEqual(itinerary.days.length, 3);
    const stopIds = itinerary.days.map((d) => d.destinationId);
    for (const id of orderedIds) {
      assert.ok(stopIds.includes(id), `Expected route stop ${id} in itinerary`);
    }
    assert.ok(itinerary.budget.totalRouteKm > 0);
    assert.ok(itinerary.sustainability.totalScore > 0);
  });

  test('buildHaversineRouteEstimate returns transparent 1.26x road-factor fallback labeled Planning Estimate', () => {
    const stops = [
      TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'mamallapuram')!,
      TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'thanjavur')!,
    ];

    const driveEstimate = buildHaversineRouteEstimate(stops, 'DRIVE');
    assert.strictEqual(driveEstimate.isFallbackEstimate, true);
    assert.strictEqual(driveEstimate.providerLabel, ROUTE_FALLBACK_PROVIDER_LABEL);
    assert.ok(driveEstimate.distanceMeters >= 200_000);
    assert.ok(driveEstimate.durationSeconds > 0);
    assert.strictEqual(driveEstimate.legs.length, 1);
    assert.match(
      driveEstimate.methodologyDisclaimer || '',
      /Not live traffic/i
    );

    const twoWheelerEstimate = buildHaversineRouteEstimate(stops, 'TWO_WHEELER');
    assert.strictEqual(twoWheelerEstimate.distanceMeters, driveEstimate.distanceMeters);
    assert.ok(
      twoWheelerEstimate.durationSeconds > driveEstimate.durationSeconds,
      'Two-wheeler planning speed should produce longer travel duration'
    );
  });

  test('computeRouteWithFallback supports valid Google Routes API responses and recovers cleanly on HTTP 400 without duplicate failing requests', async () => {
    resetRouteApiAvailabilityCache();
    const stops = [
      TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'mamallapuram')!,
      TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'thanjavur')!,
    ];

    // 1. Live Routes API 200 success path
    let calls = 0;
    const okResult = await computeRouteWithFallback({
      stops,
      travelMode: 'DRIVE',
      fetchImpl: (async () => {
        calls++;
        return new Response(
          JSON.stringify({
            provider: 'Google Routes API v2',
            route: {
              distanceMeters: 284500,
              duration: '19800s',
              legs: [{ distanceMeters: 284500, duration: '19800s' }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch,
    });

    assert.strictEqual(calls, 1);
    assert.strictEqual(okResult.usedFallback, false);
    assert.strictEqual(okResult.error, null);
    assert.strictEqual(okResult.summary?.providerLabel, 'Google Routes API');
    assert.strictEqual(okResult.summary?.isFallbackEstimate, false);
    assert.strictEqual(okResult.summary?.distanceMeters, 284500);

    // 2. HTTP 400 API key invalid failure -> safe deterministic fallback & no raw API error
    let failCalls = 0;
    const badKeyFetch = (async () => {
      failCalls++;
      return new Response(
        JSON.stringify({
          error: {
            code: 400,
            message: 'API key not valid. Please pass a valid API key.',
            status: 'INVALID_ARGUMENT',
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const firstFailureResult = await computeRouteWithFallback({
      stops,
      travelMode: 'DRIVE',
      fetchImpl: badKeyFetch,
    });
    assert.strictEqual(failCalls, 1);
    assert.strictEqual(firstFailureResult.error, null);
    assert.strictEqual(firstFailureResult.usedFallback, true);
    assert.strictEqual(firstFailureResult.summary?.isFallbackEstimate, true);
    assert.strictEqual(
      firstFailureResult.summary?.providerLabel,
      ROUTE_FALLBACK_PROVIDER_LABEL
    );

    // 3. Subsequent stop/mode toggle suppresses duplicate HTTP 400 spam
    const secondResult = await computeRouteWithFallback({
      stops,
      travelMode: 'TWO_WHEELER',
      fetchImpl: badKeyFetch,
    });
    assert.strictEqual(failCalls, 1, 'Should not repeat failing HTTP 400 requests automatically');
    assert.strictEqual(secondResult.skippedNetworkDueToCachedUnavailability, true);
    assert.strictEqual(secondResult.summary?.isFallbackEstimate, true);

    // 4. Explicit forceRetry recovers when live API returns 200 again
    const recoveryResult = await computeRouteWithFallback({
      stops,
      travelMode: 'DRIVE',
      forceRetry: true,
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            route: {
              distanceMeters: 280000,
              duration: '19200s',
              legs: [{ distanceMeters: 280000, duration: '19200s' }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )) as typeof fetch,
    });
    assert.strictEqual(recoveryResult.usedFallback, false);
    assert.strictEqual(recoveryResult.summary?.providerLabel, 'Google Routes API');
    resetRouteApiAvailabilityCache();
  });
});

