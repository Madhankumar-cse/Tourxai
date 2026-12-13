import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  PEAK_HUB_DEMO_PRESET_IDS,
  analyzeItineraryBalancingOpportunities,
  applyBalancingSwapToPreferences,
  getDynamicBalancingRecommendations,
} from '../../src/domain/tourism-balancer';
import { buildDeterministicItinerary } from '../../src/domain/trip-planner';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import { DestinationCategory, TripPreferences } from '../../src/types/tourism';

describe('Domain: Dynamic Tourism Balancing Engine', () => {
  const basePrefs: TripPreferences = {
    startingCity: 'Chennai',
    durationDays: 4,
    travelersCount: 2,
    totalBudgetINR: 32000,
    transportMode: 'ev_train_hybrid',
    stayTier: 'homestay_eco',
    selectedCategories: [
      DestinationCategory.HERITAGE,
      DestinationCategory.HILL_FOREST,
    ],
    prioritizeHiddenGems: true,
    enableDynamicBalancing: true,
    pacePreference: 'balanced',
  };

  test('getDynamicBalancingRecommendations produces recommendations for high-demand hubs', () => {
    const recs = getDynamicBalancingRecommendations(undefined, TAMIL_NADU_DESTINATIONS);
    assert.ok(recs.length > 0, 'Should generate balancing recommendations');

    for (const r of recs) {
      assert.strictEqual(r.highDemandDestination.typicalDemandLevel, 'High');
      assert.notStrictEqual(r.alternativeDestination.typicalDemandLevel, 'High');
      assert.ok(r.suitabilityScore >= 60 && r.suitabilityScore <= 100, `Suitability score ${r.suitabilityScore} out of bounds`);
      assert.ok(r.distanceBetweenKm > 0, 'Distance must be positive');
      assert.ok(r.decongestionBenefit.length > 10, 'Must have detailed decongestion benefit');
    }
  });

  test('Filtering by hub returns recommendations specific to that hub', () => {
    const mamallapuramRecs = getDynamicBalancingRecommendations('mamallapuram', TAMIL_NADU_DESTINATIONS);
    assert.ok(mamallapuramRecs.length > 0, 'Should find alternatives for Mamallapuram');
    for (const r of mamallapuramRecs) {
      assert.strictEqual(r.highDemandDestination.id, 'mamallapuram');
    }
  });

  test('analyzeItineraryBalancingOpportunities detects high-demand hubs and matches exact post-swap projections', () => {
    const peakPrefs: TripPreferences = {
      ...basePrefs,
      durationDays: 4,
      selectedDestinationIds: [...PEAK_HUB_DEMO_PRESET_IDS],
    };
    const itinerary = buildDeterministicItinerary(peakPrefs, TAMIL_NADU_DESTINATIONS);
    const analysis = analyzeItineraryBalancingOpportunities(itinerary, TAMIL_NADU_DESTINATIONS);

    assert.strictEqual(analysis.isAlreadyBalanced, false);
    assert.strictEqual(analysis.detectedHighDemandStops.length, 4);
    assert.ok(analysis.opportunities.length >= 4);

    const ootyOpp = analysis.opportunities.find(
      (o) => o.highDemandStop.id === 'ooty-udhagamandalam'
    );
    assert.ok(ootyOpp, 'Expected balancing opportunity for Ooty');
    assert.notStrictEqual(ootyOpp.recommendedAlternative.typicalDemandLevel, 'High');

    const swappedPrefs = applyBalancingSwapToPreferences(
      peakPrefs,
      itinerary,
      ootyOpp.highDemandStop.id,
      ootyOpp.recommendedAlternative.id,
      TAMIL_NADU_DESTINATIONS
    );
    const swappedItinerary = buildDeterministicItinerary(swappedPrefs, TAMIL_NADU_DESTINATIONS);

    assert.strictEqual(swappedItinerary.budget.totalRouteKm, ootyOpp.projectedRouteKm);
    assert.strictEqual(swappedItinerary.budget.grandTotalINR, ootyOpp.projectedGroupBudgetINR);
    assert.strictEqual(swappedItinerary.sustainability.totalScore, ootyOpp.projectedSustainabilityScore);
    assert.strictEqual(
      swappedItinerary.sustainability.pillars.decongestionScore,
      ootyOpp.projectedDecongestionScore
    );
    assert.ok(
      swappedItinerary.balancingSwapsApplied.some(
        (s) =>
          s.originalHighDemandName === ootyOpp.highDemandStop.name &&
          s.selectedAlternativeName === ootyOpp.recommendedAlternative.name
      ),
      'Expected applied swap notice in balancingSwapsApplied'
    );
    assert.strictEqual(
      swappedItinerary.days.some((d) => d.destinationId === 'ooty-udhagamandalam'),
      false,
      'Original high-demand stop should be removed after swap'
    );
  });

  test('analyzeItineraryBalancingOpportunities reports balanced state when 0 high-demand hubs exist', () => {
    const balancedPrefs: TripPreferences = {
      ...basePrefs,
      selectedDestinationIds: [
        'kanchipuram',
        'pichavaram-mangroves',
        'gangaikonda-cholapuram',
        'darasuram-kumbakonam',
      ],
    };
    const itinerary = buildDeterministicItinerary(balancedPrefs, TAMIL_NADU_DESTINATIONS);
    const analysis = analyzeItineraryBalancingOpportunities(itinerary, TAMIL_NADU_DESTINATIONS);

    assert.strictEqual(analysis.isAlreadyBalanced, true);
    assert.strictEqual(analysis.detectedHighDemandStops.length, 0);
    assert.deepStrictEqual(analysis.opportunities, []);
  });
});

