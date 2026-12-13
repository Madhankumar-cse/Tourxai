import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  calculateRoadDistanceKm,
  selectAndSequenceDestinations,
  TRANSPORT_METADATA,
  STAY_TIER_METADATA,
} from '../../src/domain/route-calculator';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import { TripPreferences, DestinationCategory } from '../../src/types/tourism';

describe('Domain: Route Calculator & Distance Engine', () => {
  test('calculateRoadDistanceKm computes accurate Haversine distance with 1.26 road tortuosity', () => {
    // Chennai (13.0827, 80.2707) to Mamallapuram (12.6208, 80.1945)
    // Straight line ~54 km * 1.26 ~ 68 km
    const dist = calculateRoadDistanceKm(13.0827, 80.2707, 12.6208, 80.1945);
    assert.ok(dist >= 60 && dist <= 75, `Expected Chennai-Mamallapuram distance between 60 and 75 km, got ${dist}`);
  });

  test('calculateRoadDistanceKm enforces a minimum 12 km local transit floor', () => {
    const dist = calculateRoadDistanceKm(13.0827, 80.2707, 13.0828, 80.2708);
    assert.strictEqual(dist, 12, 'Identical or adjacent coordinates should return minimum 12 km floor');
  });

  test('TRANSPORT_METADATA defines verified cost and CO2 factors for all 4 transport modes', () => {
    assert.strictEqual(TRANSPORT_METADATA.rail_bus.co2GramsPerPassengerKm, 28);
    assert.strictEqual(TRANSPORT_METADATA.ev_train_hybrid.co2GramsPerPassengerKm, 44);
    assert.strictEqual(TRANSPORT_METADATA.private_sedan.co2GramsPerPassengerKm, 132);
    assert.strictEqual(TRANSPORT_METADATA.suv_self_drive.co2GramsPerPassengerKm, 178);

    assert.strictEqual(TRANSPORT_METADATA.rail_bus.isPerPersonCost, true);
    assert.strictEqual(TRANSPORT_METADATA.suv_self_drive.isPerPersonCost, false);
  });

  test('STAY_TIER_METADATA contains documented local retention multipliers', () => {
    assert.strictEqual(STAY_TIER_METADATA.homestay_eco.localRetentionMultiplier, 0.88);
    assert.strictEqual(STAY_TIER_METADATA.comfort_hotel.localRetentionMultiplier, 0.62);
    assert.strictEqual(STAY_TIER_METADATA.heritage_boutique.localRetentionMultiplier, 0.78);
  });

  test('selectAndSequenceDestinations sequences stops logically from starting hub', () => {
    const prefs: TripPreferences = {
      startingCity: 'Chennai',
      durationDays: 3,
      travelersCount: 2,
      totalBudgetINR: 25000,
      transportMode: 'rail_bus',
      stayTier: 'homestay_eco',
      selectedCategories: [DestinationCategory.HERITAGE],
      prioritizeHiddenGems: true,
      enableDynamicBalancing: true,
      pacePreference: 'balanced',
      selectedDestinationIds: ['mamallapuram', 'kanchipuram'],
    };

    const result = selectAndSequenceDestinations(prefs, TAMIL_NADU_DESTINATIONS);
    assert.ok(result.orderedDestinations.length >= 2, 'Should sequence at least 2 selected stops');
    assert.ok(result.totalRouteKm > 50, `Expected total route km > 50, got ${result.totalRouteKm}`);
    assert.strictEqual(result.legDistancesKm.length, result.orderedDestinations.length);
  });

  test('selectAndSequenceDestinations preserves explicit stop order when preserveManualStopOrder is true', () => {
    const prefs: TripPreferences = {
      startingCity: 'Chennai',
      durationDays: 2,
      travelersCount: 2,
      totalBudgetINR: 22000,
      transportMode: 'rail_bus',
      stayTier: 'homestay_eco',
      selectedCategories: [DestinationCategory.HERITAGE],
      prioritizeHiddenGems: false,
      enableDynamicBalancing: false,
      pacePreference: 'immersive',
      preserveManualStopOrder: true,
      selectedDestinationIds: ['madurai', 'mamallapuram'],
    };
    const result = selectAndSequenceDestinations(prefs, TAMIL_NADU_DESTINATIONS);
    assert.strictEqual(result.orderedDestinations[0].id, 'madurai');
    assert.strictEqual(result.orderedDestinations[1].id, 'mamallapuram');
  });

  test('normalizeTripPreferences sanitizes malformed enum fields and unknown destination IDs', async () => {
    const { normalizeTripPreferences, buildDeterministicItinerary, formatItineraryShareText } =
      await import('../../src/domain/trip-planner');
    const clean = normalizeTripPreferences({
      startingCity: 'UnknownCity' as never,
      transportMode: 'spaceship' as never,
      stayTier: 'gold_palace' as never,
      durationDays: 99,
      travelersCount: -5,
      accessibilityPreference: 'step_free_priority',
      selectedDestinationIds: ['thanjavur', 'nonexistent-id-123'],
    });
    assert.strictEqual(clean.startingCity, 'Chennai');
    assert.strictEqual(clean.transportMode, 'ev_train_hybrid');
    assert.strictEqual(clean.stayTier, 'homestay_eco');
    assert.strictEqual(clean.durationDays, 14);
    assert.strictEqual(clean.travelersCount, 1);
    assert.deepStrictEqual(clean.selectedDestinationIds, ['thanjavur']);

    const itinerary = buildDeterministicItinerary(clean, TAMIL_NADU_DESTINATIONS);
    assert.strictEqual(itinerary.days.length, 14);
    assert.ok(itinerary.days[0].selectionReason && itinerary.days[0].selectionReason.length > 0);
    assert.ok(itinerary.culturalEtiquetteTips.some((tip) => tip.includes('Accessibility Note')));

    const shareText = formatItineraryShareText(itinerary);
    assert.ok(shareText.includes('Day 01:'));
    assert.ok(shareText.includes('Day 14:'));
    assert.ok(shareText.includes('not live booking quotes'));
  });
});

