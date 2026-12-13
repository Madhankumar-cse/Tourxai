import { TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import {
  BudgetBreakdown,
  Destination,
  TripPreferences,
} from '../types/tourism';
import {
  TRANSPORT_METADATA,
} from './route-calculator';

/**
 * Smart Budget Optimizer — deterministic, auditable estimation engine.
 */
export function calculateSmartBudget(
  prefs: TripPreferences,
  stops: Destination[],
  totalRouteKm: number
): BudgetBreakdown {
  const transportInfo = TRANSPORT_METADATA[prefs.transportMode];
  const roomsCount = Math.max(1, Math.ceil(prefs.travelersCount / 2));

  // 1. Transport Total
  const rawTransitINR = transportInfo.isPerPersonCost
    ? totalRouteKm * transportInfo.costPerKmPerGroupOrPersonINR * prefs.travelersCount
    : totalRouteKm * transportInfo.costPerKmPerGroupOrPersonINR * Math.ceil(prefs.travelersCount / 4);
  const driverAndTollBufferINR = transportInfo.isPerPersonCost
    ? prefs.durationDays * 180 * prefs.travelersCount
    : prefs.durationDays * 650;
  const transportTotalINR = Math.round(rawTransitINR + driverAndTollBufferINR);

  // 2. Accommodation Total
  let accommodationTotalINR = 0;
  let foodAndCulinaryTotalINR = 0;
  let monumentsAndGuidesTotalINR = 0;

  const mealRatePerPersonPerDayINR =
    prefs.stayTier === 'homestay_eco'
      ? 580
      : prefs.stayTier === 'comfort_hotel'
      ? 950
      : 1650;

  for (let dayIdx = 0; dayIdx < prefs.durationDays; dayIdx++) {
    const dest = stops[dayIdx % stops.length] || TAMIL_NADU_DESTINATIONS[0];
    const baseStayCost = dest.estimatedDailyCostINR[prefs.stayTier];
    // Room rate scales by roomsCount with realistic multi-occupancy discount
    accommodationTotalINR += Math.round(baseStayCost * roomsCount * 0.72);
    foodAndCulinaryTotalINR += mealRatePerPersonPerDayINR * prefs.travelersCount;
    monumentsAndGuidesTotalINR +=
      (dest.entryFeeEstimateINR + 280) * prefs.travelersCount;
  }

  const subTotal =
    transportTotalINR +
    accommodationTotalINR +
    foodAndCulinaryTotalINR +
    monumentsAndGuidesTotalINR;
  const contingencyBufferINR = Math.round(subTotal * 0.06);
  const grandTotalINR = subTotal + contingencyBufferINR;
  const perPersonTotalINR = Math.round(grandTotalINR / Math.max(1, prefs.travelersCount));
  const budgetVarianceINR = prefs.totalBudgetINR - grandTotalINR;
  const isWithinBudget = budgetVarianceINR >= 0;

  // Compute real actionable optimization suggestions
  const optimizationSuggestions: BudgetBreakdown['optimizationSuggestions'] = [];

  if (prefs.transportMode === 'suv_self_drive' || prefs.transportMode === 'private_sedan') {
    const hybridCost = Math.round(
      totalRouteKm *
        TRANSPORT_METADATA.ev_train_hybrid.costPerKmPerGroupOrPersonINR *
        prefs.travelersCount +
        prefs.durationDays * 180 * prefs.travelersCount
    );
    const savings = transportTotalINR - hybridCost;
    if (savings > 800) {
      optimizationSuggestions.push({
        id: 'opt-hybrid-transit',
        label: 'Switch to Express Rail + Shared EV Hybrid Transit',
        estimatedSavingsINR: savings,
        actionType: 'switch_transport',
        newTransportMode: 'ev_train_hybrid',
      });
    }

    const railBusCost = Math.round(
      totalRouteKm *
        TRANSPORT_METADATA.rail_bus.costPerKmPerGroupOrPersonINR *
        prefs.travelersCount +
        prefs.durationDays * 180 * prefs.travelersCount
    );
    const railSavings = transportTotalINR - railBusCost;
    if (railSavings > 1200) {
      optimizationSuggestions.push({
        id: 'opt-rail-bus',
        label: 'Use Southern Railway & TNSTC Intercity Transit',
        estimatedSavingsINR: railSavings,
        actionType: 'switch_transport',
        newTransportMode: 'rail_bus',
      });
    }
  }

  if (prefs.stayTier === 'heritage_boutique' || prefs.stayTier === 'comfort_hotel') {
    let homestayTotal = 0;
    for (let dayIdx = 0; dayIdx < prefs.durationDays; dayIdx++) {
      const dest = stops[dayIdx % stops.length] || TAMIL_NADU_DESTINATIONS[0];
      homestayTotal += Math.round(
        dest.estimatedDailyCostINR.homestay_eco * roomsCount * 0.72
      );
    }
    const staySavings = accommodationTotalINR - homestayTotal;
    if (staySavings > 1000) {
      optimizationSuggestions.push({
        id: 'opt-homestay',
        label: 'Stay in Verified Community Homestays & TTDC Eco-Lodges',
        estimatedSavingsINR: staySavings,
        actionType: 'switch_stay',
        newStayTier: 'homestay_eco',
      });
    }
  }

  return {
    isEstimate: true,
    methodologyNote:
      'Planning Estimate calculated from Haversine-adjusted highway distance (1.26x road factor), curated destination stay tiers, and group room occupancy. Not a live booking quote.',
    travelersCount: prefs.travelersCount,
    durationDays: prefs.durationDays,
    totalRouteKm,
    transportTotalINR,
    accommodationTotalINR,
    foodAndCulinaryTotalINR,
    monumentsAndGuidesTotalINR,
    contingencyBufferINR,
    grandTotalINR,
    perPersonTotalINR,
    userTargetBudgetINR: prefs.totalBudgetINR,
    budgetVarianceINR,
    isWithinBudget,
    optimizationSuggestions,
  };
}
