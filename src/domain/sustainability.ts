import {
  BudgetBreakdown,
  Destination,
  SustainabilityBreakdown,
  TransportMode,
  TripPreferences,
} from '../types/tourism';
import {
  STAY_TIER_METADATA,
  TRANSPORT_METADATA,
} from './route-calculator';

/**
 * Transparent Sustainability Score Engine (0–100)
 * Computed from 4 documented, auditable pillars:
 * 1. Transport Carbon Intensity (max 35)
 * 2. Overtourism Decongestion & Destination Balance (max 25)
 * 3. Local Economic Retention & Artisan Benefit (max 25)
 * 4. Travel Pace & Route Efficiency (max 15)
 */
export function calculateSustainabilityScore(
  prefs: TripPreferences,
  stops: Destination[],
  totalRouteKm: number,
  budget: BudgetBreakdown
): SustainabilityBreakdown {
  const transportInfo = TRANSPORT_METADATA[prefs.transportMode];
  const stayInfo = STAY_TIER_METADATA[prefs.stayTier];

  // Pillar 1: Transport Carbon Intensity (Max 35 points)
  const modeBasePoints: Record<TransportMode, number> = {
    rail_bus: 32,
    ev_train_hybrid: 27,
    private_sedan: 15,
    suv_self_drive: 9,
  };
  const avgTransitAccessBonus =
    stops.reduce(
      (acc, s) =>
        acc +
        (s.sustainabilityFactors.publicTransitAccess === 'High'
          ? 3
          : s.sustainabilityFactors.publicTransitAccess === 'Moderate'
          ? 1.5
          : 0),
      0
    ) / Math.max(1, stops.length);
  const transportCarbonScore = Math.min(
    35,
    Math.round(modeBasePoints[prefs.transportMode] + avgTransitAccessBonus)
  );

  // Pillar 2: Overtourism Decongestion & Destination Balance (Max 25 points)
  const lowModCount = stops.filter((s) => s.typicalDemandLevel !== 'High').length;
  const hiddenGemCount = stops.filter((s) => s.isHiddenGem).length;
  const lowOrModerateDemandRatioPercent = Math.round(
    (lowModCount / Math.max(1, stops.length)) * 100
  );
  const hiddenGemsRatioPercent = Math.round(
    (hiddenGemCount / Math.max(1, stops.length)) * 100
  );
  const decongestionScore = Math.min(
    25,
    Math.round(
      (lowOrModerateDemandRatioPercent / 100) * 15 +
        (hiddenGemsRatioPercent / 100) * 10
    )
  );

  // Pillar 3: Local Economic Retention & Artisan Benefit (Max 25 points)
  const avgCommunityScore =
    stops.reduce((acc, s) => acc + s.sustainabilityFactors.communityBenefitScore, 0) /
    Math.max(1, stops.length); // 1–10 scale
  const stayRetentionPoints = Math.round(stayInfo.localRetentionMultiplier * 13);
  const communityPoints = Math.round((avgCommunityScore / 10) * 12);
  const localEconomyScore = Math.min(25, stayRetentionPoints + communityPoints);

  // Pillar 4: Travel Pace & Route Efficiency (Max 15 points)
  const averageKmPerDay = Math.round(totalRouteKm / Math.max(1, prefs.durationDays));
  let paceEfficiencyScore = 15;
  if (averageKmPerDay > 240) {
    paceEfficiencyScore = 6;
  } else if (averageKmPerDay > 175) {
    paceEfficiencyScore = 10;
  } else if (averageKmPerDay > 125) {
    paceEfficiencyScore = 13;
  }

  const totalScore = Math.min(
    100,
    transportCarbonScore +
      decongestionScore +
      localEconomyScore +
      paceEfficiencyScore
  );

  const ratingLabel: SustainabilityBreakdown['ratingLabel'] =
    totalScore >= 82
      ? 'Exemplary Low-Impact'
      : totalScore >= 65
      ? 'Responsible Balanced'
      : totalScore >= 48
      ? 'Moderate Footprint'
      : 'High Carbon Intensity';

  // Emissions in kg CO2e
  const estimatedTotalCO2Kg = Number(
    (
      (totalRouteKm *
        transportInfo.co2GramsPerPassengerKm *
        (transportInfo.isPerPersonCost ? prefs.travelersCount : 1.4)) /
      1000
    ).toFixed(1)
  );
  const baselineSUVCO2Kg = Number(
    ((totalRouteKm * TRANSPORT_METADATA.suv_self_drive.co2GramsPerPassengerKm * 1.4) / 1000).toFixed(1)
  );
  const co2SavedVsBaselineKg = Math.max(
    0,
    Number((baselineSUVCO2Kg - estimatedTotalCO2Kg).toFixed(1))
  );
  const EstimatedCO2PerPersonPerDayKg = Number(
    (
      estimatedTotalCO2Kg /
      Math.max(1, prefs.travelersCount * prefs.durationDays)
    ).toFixed(1)
  );

  const estimatedLocalArtisanSpendINR = Math.round(
    (budget.accommodationTotalINR + budget.foodAndCulinaryTotalINR) *
      stayInfo.localRetentionMultiplier
  );

  const actionableUpgrades: SustainabilityBreakdown['actionableUpgrades'] = [];
  if (prefs.transportMode !== 'rail_bus') {
    const railCO2Kg = Number(
      (
        (totalRouteKm *
          TRANSPORT_METADATA.rail_bus.co2GramsPerPassengerKm *
          prefs.travelersCount) /
        1000
      ).toFixed(1)
    );
    actionableUpgrades.push({
      label: 'Switch to Southern Railway & TNSTC Transit',
      scoreGain: 35 - transportCarbonScore,
      co2SavedKg: Math.max(0, Number((estimatedTotalCO2Kg - railCO2Kg).toFixed(1))),
      actionType: 'switch_rail_bus',
    });
  }

  if (prefs.stayTier !== 'homestay_eco') {
    actionableUpgrades.push({
      label: 'Stay in Verified Community Homestays & Eco-Camps',
      scoreGain: 4,
      co2SavedKg: 0,
      actionType: 'switch_homestay',
    });
  }

  const documentedFormulas = [
    'Pillar 1: Base Mode Score (Rail/Bus: 32, EV Hybrid: 27, Sedan: 15, SUV: 9) + Public Transit Accessibility Bonus (0-3 pts)',
    'Pillar 2: Decongestion = (Low/Mod Demand Ratio % * 0.15) + (Hidden Gems Ratio % * 0.10)',
    'Pillar 3: Local Retention = (Stay Multiplier * 13) + (Avg Community Benefit Score / 10 * 12)',
    'Pillar 4: Pace Efficiency = 15 pts if <=125 km/day, 13 pts if <=175 km/day, 10 pts if <=240 km/day, 6 pts if >240 km/day',
  ];

  return {
    totalScore,
    ratingLabel,
    pillars: {
      transportCarbonScore,
      transportMax: 35,
      decongestionScore,
      decongestionMax: 25,
      localEconomyScore,
      localEconomyMax: 25,
      paceEfficiencyScore,
      paceEfficiencyMax: 15,
    },
    metrics: {
      estimatedTotalCO2Kg,
      EstimatedCO2PerPersonPerDayKg,
      baselineSUVCO2Kg,
      co2SavedVsBaselineKg,
      hiddenGemsRatioPercent,
      lowOrModerateDemandRatioPercent,
      estimatedLocalArtisanSpendINR,
      averageKmPerDay,
    },
    documentedFormulas,
    actionableUpgrades,
  };
}
