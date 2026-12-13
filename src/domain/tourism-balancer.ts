import { TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import {
  BalancingRecommendation,
  BalancingSwapRecord,
  Destination,
  GeneratedItinerary,
  TripPreferences,
} from '../types/tourism';
import { calculateRoadDistanceKm } from './route-calculator';
import { buildDeterministicItinerary } from './trip-planner';

export const PEAK_HUB_DEMO_PRESET_IDS = [
  'mamallapuram',
  'thanjavur',
  'ooty-udhagamandalam',
  'kodaikanal',
] as const;

export interface BalancingOpportunity {
  highDemandStop: Destination;
  recommendedAlternative: Destination;
  suitabilityScore: number;
  distanceBetweenKm: number;
  sharedThemes: string[];
  decongestionBenefit: string;
  currentRouteKm: number;
  projectedRouteKm: number;
  routeKmDelta: number;
  currentGroupBudgetINR: number;
  projectedGroupBudgetINR: number;
  budgetDeltaINR: number;
  currentSustainabilityScore: number;
  projectedSustainabilityScore: number;
  sustainabilityScoreDelta: number;
  currentDecongestionScore: number;
  projectedDecongestionScore: number;
  decongestionScoreDelta: number;
}

export interface ItineraryBalancingAnalysis {
  detectedHighDemandStops: Destination[];
  opportunities: BalancingOpportunity[];
  isAlreadyBalanced: boolean;
  summaryNote: string;
}

/**
 * Calculates dynamic balancing recommendations between high-demand heritage/hill hubs
 * and curated low/moderate-demand alternative sanctuaries.
 */
export function getDynamicBalancingRecommendations(
  preferredHubId?: string,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): BalancingRecommendation[] {
  const highDemandHubs = allDestinations.filter(
    (d) => d.typicalDemandLevel === 'High'
  );

  const targetHubs = preferredHubId
    ? highDemandHubs.filter((h) => h.id === preferredHubId)
    : highDemandHubs;

  const recommendations: BalancingRecommendation[] = [];

  for (const hub of targetHubs) {
    for (const altId of hub.balancedAlternativeIds) {
      const alt = allDestinations.find((d) => d.id === altId);
      if (!alt) continue;

      const distanceBetweenKm = calculateRoadDistanceKm(
        hub.coordinates.lat,
        hub.coordinates.lng,
        alt.coordinates.lat,
        alt.coordinates.lng
      );

      const hubCostAvg = Math.round(
        (hub.estimatedDailyCostINR.homestay_eco +
          hub.estimatedDailyCostINR.comfort_hotel) /
          2
      );
      const altCostAvg = Math.round(
        (alt.estimatedDailyCostINR.homestay_eco +
          alt.estimatedDailyCostINR.comfort_hotel) /
          2
      );
      const costDifferencePercent = Math.round(
        ((altCostAvg - hubCostAvg) / Math.max(1, hubCostAvg)) * 100
      );

      const categoryMatch = hub.category === alt.category;
      const demandDelta =
        alt.typicalDemandLevel === 'Low'
          ? 2
          : alt.typicalDemandLevel === 'Moderate'
          ? 1
          : 0;
      const suitabilityScore = Math.min(
        98,
        Math.max(
          65,
          Math.round(
            (categoryMatch ? 55 : 35) +
              demandDelta * 14 +
              Math.max(0, 30 - Math.round(distanceBetweenKm / 8))
          )
        )
      );

      const sharedThemes: string[] = [hub.category];
      if (alt.region === hub.region) {
        sharedThemes.push(hub.region);
      }

      recommendations.push({
        highDemandDestination: hub,
        alternativeDestination: alt,
        suitabilityScore,
        distanceBetweenKm,
        costDifferencePercent,
        sharedThemes,
        decongestionBenefit: alt.balancingRationale || alt.demandContextNote,
      });
    }
  }

  return recommendations.sort((a, b) => b.suitabilityScore - a.suitabilityScore);
}

/**
 * Produces an immutable TripPreferences update that replaces a stop from the
 * active itinerary (whether user-pinned or engine-selected) with a balanced alternative
 * and records the balancing swap for transparent UI attribution.
 */
export function applyBalancingSwapToPreferences(
  preferences: TripPreferences,
  currentItinerary: GeneratedItinerary,
  originalId: string,
  alternativeId: string,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): TripPreferences {
  const activeDayIds = Array.from(
    new Set(currentItinerary.days.map((d) => d.destinationId))
  );
  const baseIds =
    preferences.selectedDestinationIds &&
    preferences.selectedDestinationIds.includes(originalId)
      ? preferences.selectedDestinationIds
      : activeDayIds.length > 0
      ? activeDayIds
      : preferences.selectedDestinationIds || [];

  const replaced = baseIds.includes(originalId)
    ? baseIds.map((id) => (id === originalId ? alternativeId : id))
    : [...baseIds, alternativeId];

  const dedupedIds = Array.from(new Set(replaced));

  const originalDest = allDestinations.find((d) => d.id === originalId);
  const altDest = allDestinations.find((d) => d.id === alternativeId);

  const existingRecords = (preferences.appliedBalancingRecords || []).filter(
    (rec) =>
      rec.originalHighDemandId !== originalId &&
      rec.selectedAlternativeId !== alternativeId &&
      rec.selectedAlternativeId !== originalId
  );

  const nextRecords: BalancingSwapRecord[] =
    originalDest &&
    altDest &&
    originalDest.typicalDemandLevel === 'High' &&
    altDest.typicalDemandLevel !== 'High'
      ? [
          ...existingRecords,
          {
            originalHighDemandId: originalDest.id,
            originalHighDemandName: originalDest.name,
            selectedAlternativeId: altDest.id,
            selectedAlternativeName: altDest.name,
            rationale: altDest.balancingRationale || altDest.demandContextNote,
          },
        ]
      : existingRecords;

  return {
    ...preferences,
    selectedDestinationIds: dedupedIds,
    appliedBalancingRecords: nextRecords.length > 0 ? nextRecords : undefined,
  };
}

/**
 * Detects high-demand seasonal hubs inside an active itinerary and computes exact
 * before-vs-after projections using buildDeterministicItinerary (single source of truth).
 */
export function analyzeItineraryBalancingOpportunities(
  currentItinerary: GeneratedItinerary,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): ItineraryBalancingAnalysis {
  const uniqueStopIds = Array.from(
    new Set(currentItinerary.days.map((d) => d.destinationId))
  );
  const activeStops = uniqueStopIds
    .map((id) => allDestinations.find((d) => d.id === id))
    .filter((d): d is Destination => Boolean(d));

  const detectedHighDemandStops = activeStops.filter(
    (d) => d.typicalDemandLevel === 'High'
  );

  if (detectedHighDemandStops.length === 0) {
    return {
      detectedHighDemandStops: [],
      opportunities: [],
      isAlreadyBalanced: true,
      summaryNote:
        'All stops in your active itinerary are already classified as Low or Moderate seasonal demand. Load peak hubs below to demonstrate high-demand decongestion balancing.',
    };
  }

  const activeIdSet = new Set(uniqueStopIds);
  const opportunities: BalancingOpportunity[] = [];

  for (const hub of detectedHighDemandStops) {
    const recs = getDynamicBalancingRecommendations(hub.id, allDestinations);
    const preferredRec =
      recs.find((r) => !activeIdSet.has(r.alternativeDestination.id)) || recs[0];
    if (!preferredRec) continue;

    const swappedPrefs = applyBalancingSwapToPreferences(
      currentItinerary.preferences,
      currentItinerary,
      hub.id,
      preferredRec.alternativeDestination.id,
      allDestinations
    );
    const projectedItinerary = buildDeterministicItinerary(
      swappedPrefs,
      allDestinations
    );

    const currentRouteKm = currentItinerary.budget.totalRouteKm;
    const projectedRouteKm = projectedItinerary.budget.totalRouteKm;
    const currentGroupBudgetINR = currentItinerary.budget.grandTotalINR;
    const projectedGroupBudgetINR = projectedItinerary.budget.grandTotalINR;
    const currentSustainabilityScore =
      currentItinerary.sustainability.totalScore;
    const projectedSustainabilityScore =
      projectedItinerary.sustainability.totalScore;
    const currentDecongestionScore =
      currentItinerary.sustainability.pillars.decongestionScore;
    const projectedDecongestionScore =
      projectedItinerary.sustainability.pillars.decongestionScore;

    opportunities.push({
      highDemandStop: hub,
      recommendedAlternative: preferredRec.alternativeDestination,
      suitabilityScore: preferredRec.suitabilityScore,
      distanceBetweenKm: preferredRec.distanceBetweenKm,
      sharedThemes: preferredRec.sharedThemes,
      decongestionBenefit: preferredRec.decongestionBenefit,
      currentRouteKm,
      projectedRouteKm,
      routeKmDelta: projectedRouteKm - currentRouteKm,
      currentGroupBudgetINR,
      projectedGroupBudgetINR,
      budgetDeltaINR: projectedGroupBudgetINR - currentGroupBudgetINR,
      currentSustainabilityScore,
      projectedSustainabilityScore,
      sustainabilityScoreDelta:
        projectedSustainabilityScore - currentSustainabilityScore,
      currentDecongestionScore,
      projectedDecongestionScore,
      decongestionScoreDelta:
        projectedDecongestionScore - currentDecongestionScore,
    });
  }

  return {
    detectedHighDemandStops,
    opportunities,
    isAlreadyBalanced: opportunities.length === 0,
    summaryNote: `Detected ${detectedHighDemandStops.length} curated high-seasonal-demand hub${
      detectedHighDemandStops.length === 1 ? '' : 's'
    } with deterministic decongestion alternatives calculated from the same route, INR budget, and 4-pillar sustainability engines.`,
  };
}

