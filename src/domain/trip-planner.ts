import { STARTING_CITY_COORDINATES, TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import {
  AccessibilityPreference,
  BalancingSwapRecord,
  Destination,
  DestinationCategory,
  GeneratedItinerary,
  ItineraryDayStop,
  StartingCity,
  StayTier,
  TransportMode,
  TripPreferences,
} from '../types/tourism';
import { calculateSmartBudget } from './budget-optimizer';
import { selectAndSequenceDestinations } from './route-calculator';
import { calculateSustainabilityScore } from './sustainability';

const VALID_STARTING_CITIES = new Set<StartingCity>(
  Object.keys(STARTING_CITY_COORDINATES) as StartingCity[]
);
const VALID_TRANSPORT_MODES = new Set<TransportMode>([
  'rail_bus',
  'ev_train_hybrid',
  'private_sedan',
  'suv_self_drive',
]);
const VALID_STAY_TIERS = new Set<StayTier>([
  'homestay_eco',
  'comfort_hotel',
  'heritage_boutique',
]);
const VALID_CATEGORIES = new Set<DestinationCategory>(
  Object.values(DestinationCategory)
);
const VALID_PACES = new Set<TripPreferences['pacePreference']>([
  'relaxed',
  'balanced',
  'immersive',
]);
const VALID_ACCESSIBILITY = new Set<AccessibilityPreference>([
  'standard',
  'low_walking',
  'step_free_priority',
]);

/**
 * Normalizes and strictly validates partial/untrusted TripPreferences payloads against verified catalogs.
 */
export function normalizeTripPreferences(
  raw: Partial<TripPreferences> | undefined | null,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): TripPreferences {
  const input = raw && typeof raw === 'object' ? raw : {};
  const startingCity: StartingCity = VALID_STARTING_CITIES.has(
    input.startingCity as StartingCity
  )
    ? (input.startingCity as StartingCity)
    : 'Chennai';

  const durationDays =
    typeof input.durationDays === 'number' && Number.isFinite(input.durationDays)
      ? Math.min(14, Math.max(1, Math.round(input.durationDays)))
      : 4;

  const travelersCount =
    typeof input.travelersCount === 'number' && Number.isFinite(input.travelersCount)
      ? Math.min(20, Math.max(1, Math.round(input.travelersCount)))
      : 2;

  const totalBudgetINR =
    typeof input.totalBudgetINR === 'number' && Number.isFinite(input.totalBudgetINR)
      ? Math.min(10_000_000, Math.max(1000, Math.round(input.totalBudgetINR)))
      : 30000;

  const transportMode: TransportMode = VALID_TRANSPORT_MODES.has(
    input.transportMode as TransportMode
  )
    ? (input.transportMode as TransportMode)
    : 'ev_train_hybrid';

  const stayTier: StayTier = VALID_STAY_TIERS.has(input.stayTier as StayTier)
    ? (input.stayTier as StayTier)
    : 'homestay_eco';

  const selectedCategoriesRaw = Array.isArray(input.selectedCategories)
    ? input.selectedCategories.filter((c): c is DestinationCategory =>
        VALID_CATEGORIES.has(c)
      )
    : [];
  const selectedCategories =
    selectedCategoriesRaw.length > 0
      ? selectedCategoriesRaw
      : [DestinationCategory.HERITAGE, DestinationCategory.RURAL_CRAFT];

  const pacePreference: TripPreferences['pacePreference'] = VALID_PACES.has(
    input.pacePreference as TripPreferences['pacePreference']
  )
    ? (input.pacePreference as TripPreferences['pacePreference'])
    : 'balanced';

  const accessibilityPreference: AccessibilityPreference = VALID_ACCESSIBILITY.has(
    input.accessibilityPreference as AccessibilityPreference
  )
    ? (input.accessibilityPreference as AccessibilityPreference)
    : 'standard';

  const validDestIds = new Set(allDestinations.map((d) => d.id));
  const selectedDestinationIds = Array.isArray(input.selectedDestinationIds)
    ? Array.from(
        new Set(
          input.selectedDestinationIds.filter(
            (id): id is string => typeof id === 'string' && validDestIds.has(id)
          )
        )
      ).slice(0, 14)
    : undefined;

  const appliedBalancingRecords: BalancingSwapRecord[] | undefined = Array.isArray(
    input.appliedBalancingRecords
  )
    ? input.appliedBalancingRecords
        .filter(
          (rec): rec is BalancingSwapRecord =>
            Boolean(rec) &&
            typeof rec === 'object' &&
            typeof rec.originalHighDemandId === 'string' &&
            typeof rec.selectedAlternativeId === 'string' &&
            validDestIds.has(rec.originalHighDemandId) &&
            validDestIds.has(rec.selectedAlternativeId)
        )
        .map((rec) => {
          const orig = allDestinations.find((d) => d.id === rec.originalHighDemandId);
          const alt = allDestinations.find((d) => d.id === rec.selectedAlternativeId);
          return {
            originalHighDemandId: rec.originalHighDemandId,
            originalHighDemandName: orig?.name || rec.originalHighDemandName,
            selectedAlternativeId: rec.selectedAlternativeId,
            selectedAlternativeName: alt?.name || rec.selectedAlternativeName,
            rationale:
              typeof rec.rationale === 'string' && rec.rationale.trim().length > 0
                ? rec.rationale.trim().slice(0, 400)
                : alt?.balancingRationale || alt?.demandContextNote || '',
          };
        })
    : undefined;

  return {
    startingCity,
    durationDays,
    travelersCount,
    totalBudgetINR,
    transportMode,
    stayTier,
    selectedCategories,
    prioritizeHiddenGems:
      typeof input.prioritizeHiddenGems === 'boolean'
        ? input.prioritizeHiddenGems
        : true,
    enableDynamicBalancing:
      typeof input.enableDynamicBalancing === 'boolean'
        ? input.enableDynamicBalancing
        : true,
    pacePreference,
    accessibilityPreference,
    preserveManualStopOrder: Boolean(input.preserveManualStopOrder),
    selectedDestinationIds,
    appliedBalancingRecords:
      appliedBalancingRecords && appliedBalancingRecords.length > 0
        ? appliedBalancingRecords
        : undefined,
    customNotes:
      typeof input.customNotes === 'string'
        ? input.customNotes.trim().slice(0, 600)
        : undefined,
  };
}

/**
 * Deterministic Fallback & Grounding Engine for AI Trip Planner
 */
export function buildDeterministicItinerary(
  rawPrefs: TripPreferences,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): GeneratedItinerary {
  const prefs = normalizeTripPreferences(rawPrefs, allDestinations);
  const {
    orderedDestinations,
    legDistancesKm,
    totalRouteKm,
    balancingSwapsApplied,
  } = selectAndSequenceDestinations(prefs, allDestinations);

  const budget = calculateSmartBudget(prefs, orderedDestinations, totalRouteKm);
  const sustainability = calculateSustainabilityScore(
    prefs,
    orderedDestinations,
    totalRouteKm,
    budget
  );

  const accessibilityMode = prefs.accessibilityPreference || 'standard';
  const days: ItineraryDayStop[] = [];

  for (let dayIdx = 0; dayIdx < prefs.durationDays; dayIdx++) {
    const dest =
      orderedDestinations[dayIdx % orderedDestinations.length] ||
      allDestinations[0];
    const legDistanceKm =
      legDistancesKm[dayIdx] !== undefined ? legDistancesKm[dayIdx] : 28;

    const estimatedDayCostPerPersonINR = Math.round(
      budget.grandTotalINR / (prefs.durationDays * Math.max(1, prefs.travelersCount))
    );

    const isLowWalking = accessibilityMode !== 'standard';
    const morningActivity = isLowWalking
      ? `Gentle-pace morning exploration at ${dest.name}: prioritize ground-level courtyards, shaded corridors, and direct ${dest.nearestRailhead.split('(')[0].trim()} transit drop-off. ${dest.shortTagline}`
      : `Early exploration of ${dest.name}: ${dest.shortTagline}`;

    const reasons: string[] = [];
    if (dest.isHiddenGem) reasons.push('low-impact hidden gem');
    if (prefs.selectedCategories.includes(dest.category)) reasons.push(`matches ${dest.category}`);
    if (dest.sustainabilityFactors.publicTransitAccess === 'High') {
      reasons.push(`strong rail/transit access via ${dest.nearestRailhead.split('(')[0].trim()}`);
    }
    if (isLowWalking) reasons.push('paced for reduced walking strain');

    const matchingSwapRecord = (prefs.appliedBalancingRecords || []).find(
      (rec) => rec.selectedAlternativeId === dest.id
    );

    days.push({
      destinationId: dest.id,
      destinationName: dest.name,
      district: dest.district,
      category: dest.category,
      isHiddenGem: dest.isHiddenGem,
      typicalDemandLevel: dest.typicalDemandLevel,
      morningActivity,
      afternoonActivity: `Heritage immersion: ${dest.architecturalOrEcologicalFact}`,
      eveningAndCulinary: `Sunset discovery, local dining, and artisanal sampling: ${dest.localCraftOrFood}`,
      localArtisanHighlight: dest.sustainabilityFactors.greenTravelTip,
      legDistanceKm,
      estimatedDayCostPerPersonINR,
      replacedHighDemandId: matchingSwapRecord?.originalHighDemandId,
      replacedHighDemandName: matchingSwapRecord?.originalHighDemandName,
      selectionReason:
        matchingSwapRecord
          ? `Balanced alternative for ${matchingSwapRecord.originalHighDemandName.split(' (')[0]} (${reasons.join(', ') || 'seasonal decongestion'}).`
          : reasons.length > 0
          ? `Selected as a ${reasons.join(', ')}.`
          : `Sequenced ${legDistanceKm} km along your ${prefs.startingCity} circuit.`,
    });
  }

  const hiddenGemCount = orderedDestinations.filter((d) => d.isHiddenGem).length;
  const subtitle = `${prefs.durationDays}-Day ${prefs.startingCity} Circuit · ${orderedDestinations.length} Key Tamil Nadu Sanctuaries`;

  const accessibilityClause =
    accessibilityMode === 'step_free_priority'
      ? ' Paced with step-free courtyard priority and shorter ground transfers.'
      : accessibilityMode === 'low_walking'
      ? ' Tailored for reduced daily walking strain with railhead proximity.'
      : '';

  const aiNarrativeSummary = `A curated, balanced ${prefs.durationDays}-day journey originating from ${prefs.startingCity}. This route integrates ${orderedDestinations.length} handpicked destinations (${hiddenGemCount} hidden gems), prioritizing sustainable transport via ${prefs.transportMode.replace(/_/g, ' ')} and regional community homestays. Estimated route covers ${totalRouteKm} km with a sustainability score of ${sustainability.totalScore}/100.${accessibilityClause}`;

  const culturalEtiquetteTips = [
    'Traditional Dress Code: At major temples, maintain respectful attire (dhoti/kurta or saree/churidar). Remove footwear outside temple rajagopurams.',
    'Photography Etiquette: Respect designated non-photography zones inside sanctum sanctorum (garbhagriha) and cave fresco shrines.',
    'Direct Artisan Patronage: Purchase GI-tagged textiles, bronzes, and terracotta directly from registered weaver cooperatives and hereditary sthapathi guilds.',
    'Eco-Sensitivity: Carry refillable copper/steel flasks; single-use plastics are strictly prohibited across Tamil Nadu biosphere reserves and ASI protected sites.',
  ];
  if (accessibilityMode !== 'standard') {
    culturalEtiquetteTips.push(
      'Accessibility Note: Verify temple battery-car availability and ASI monument ramp access locally at entry counters prior to peak morning darshan hours.'
    );
  }

  return {
    id: `itinerary-${Date.now()}`,
    title: `${prefs.durationDays}-Day Heritage & Living Craft Circuit`,
    subtitle,
    createdAt: new Date().toISOString(),
    preferences: prefs,
    days,
    budget,
    sustainability,
    balancingSwapsApplied,
    aiNarrativeSummary,
    culturalEtiquetteTips,
    generationSource: 'deterministic-engine',
  };
}

/**
 * Formats a shareable plain-text summary of an itinerary with clear Planning Estimate disclaimers.
 */
export function formatItineraryShareText(itinerary: GeneratedItinerary): string {
  const lines: string[] = [
    `TOURX AI — ${itinerary.title}`,
    `${itinerary.subtitle}`,
    `Gateway: ${itinerary.preferences.startingCity} | Travelers: ${itinerary.preferences.travelersCount} | Duration: ${itinerary.preferences.durationDays} days`,
    `Planning Estimate: INR ${itinerary.budget.grandTotalINR.toLocaleString('en-IN')} (~INR ${itinerary.budget.perPersonTotalINR.toLocaleString('en-IN')}/person) | Route: ${itinerary.budget.totalRouteKm} km | Eco Score: ${itinerary.sustainability.totalScore}/100`,
    '',
    'Day-by-Day Stops:',
    ...itinerary.days.map(
      (d, idx) =>
        `Day ${String(idx + 1).padStart(2, '0')}: ${d.destinationName} (${d.district}) — Leg ${d.legDistanceKm} km`
    ),
    '',
    'Note: Distances are Haversine road-factor planning estimates and costs are indicative planning figures, not live booking quotes.',
  ];
  return lines.join('\n');
}

