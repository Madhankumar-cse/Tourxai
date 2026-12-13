import { test, describe } from 'node:test';
import assert from 'node:assert';
import { calculateSustainabilityScore } from '../../src/domain/sustainability';
import { calculateSmartBudget } from '../../src/domain/budget-optimizer';
import { selectAndSequenceDestinations } from '../../src/domain/route-calculator';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import { TripPreferences, DestinationCategory } from '../../src/types/tourism';

describe('Domain: Sustainability Scoring Engine', () => {
  const ecoPrefs: TripPreferences = {
    startingCity: 'Chennai',
    durationDays: 3,
    travelersCount: 2,
    totalBudgetINR: 25000,
    transportMode: 'rail_bus',
    stayTier: 'homestay_eco',
    selectedCategories: [DestinationCategory.RURAL_CRAFT, DestinationCategory.COASTAL_BACKWATER],
    prioritizeHiddenGems: true,
    enableDynamicBalancing: true,
    pacePreference: 'balanced',
    selectedDestinationIds: ['pichavaram-mangroves', 'darasuram-kumbakonam'],
  };

  test('calculateSustainabilityScore calculates transparent score within 0–100 rubric', () => {
    const { orderedDestinations, totalRouteKm } = selectAndSequenceDestinations(ecoPrefs, TAMIL_NADU_DESTINATIONS);
    const budget = calculateSmartBudget(ecoPrefs, orderedDestinations, totalRouteKm);
    const score = calculateSustainabilityScore(ecoPrefs, orderedDestinations, totalRouteKm, budget);

    assert.ok(score.totalScore >= 0 && score.totalScore <= 100, `Score must be 0-100, got ${score.totalScore}`);
    assert.ok(score.pillars.transportCarbonScore <= 35, 'Transport max 35');
    assert.ok(score.pillars.decongestionScore <= 25, 'Decongestion max 25');
    assert.ok(score.pillars.localEconomyScore <= 25, 'Local economy max 25');
    assert.ok(score.pillars.paceEfficiencyScore <= 15, 'Pace efficiency max 15');
    assert.strictEqual(
      score.totalScore,
      score.pillars.transportCarbonScore +
        score.pillars.decongestionScore +
        score.pillars.localEconomyScore +
        score.pillars.paceEfficiencyScore,
      'Total score must equal sum of 4 pillars'
    );
  });

  test('Public rail_bus transport yields higher sustainability score than private SUV', () => {
    const { orderedDestinations, totalRouteKm } = selectAndSequenceDestinations(ecoPrefs, TAMIL_NADU_DESTINATIONS);
    const budgetRail = calculateSmartBudget(ecoPrefs, orderedDestinations, totalRouteKm);
    const scoreRail = calculateSustainabilityScore(ecoPrefs, orderedDestinations, totalRouteKm, budgetRail);

    const suvPrefs = { ...ecoPrefs, transportMode: 'suv_self_drive' as const };
    const budgetSUV = calculateSmartBudget(suvPrefs, orderedDestinations, totalRouteKm);
    const scoreSUV = calculateSustainabilityScore(suvPrefs, orderedDestinations, totalRouteKm, budgetSUV);

    assert.ok(
      scoreRail.pillars.transportCarbonScore > scoreSUV.pillars.transportCarbonScore,
      `Rail carbon score (${scoreRail.pillars.transportCarbonScore}) should exceed SUV (${scoreSUV.pillars.transportCarbonScore})`
    );
    assert.ok(
      scoreRail.totalScore > scoreSUV.totalScore,
      `Rail total score (${scoreRail.totalScore}) should exceed SUV (${scoreSUV.totalScore})`
    );
  });
});
