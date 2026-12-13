import { test, describe } from 'node:test';
import assert from 'node:assert';
import { calculateSmartBudget } from '../../src/domain/budget-optimizer';
import { selectAndSequenceDestinations } from '../../src/domain/route-calculator';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import { TripPreferences, DestinationCategory } from '../../src/types/tourism';

describe('Domain: Smart Budget Optimizer', () => {
  const basePrefs: TripPreferences = {
    startingCity: 'Madurai',
    durationDays: 4,
    travelersCount: 2,
    totalBudgetINR: 30000,
    transportMode: 'ev_train_hybrid',
    stayTier: 'homestay_eco',
    selectedCategories: [DestinationCategory.HERITAGE, DestinationCategory.CULINARY_CULTURE],
    prioritizeHiddenGems: true,
    enableDynamicBalancing: true,
    pacePreference: 'balanced',
    selectedDestinationIds: ['madurai', 'chettinad-karaikudi'],
  };

  test('calculateSmartBudget returns realistic, positive line item amounts', () => {
    const { orderedDestinations, totalRouteKm } = selectAndSequenceDestinations(basePrefs, TAMIL_NADU_DESTINATIONS);
    const budget = calculateSmartBudget(basePrefs, orderedDestinations, totalRouteKm);

    assert.ok(budget.transportTotalINR > 0, 'Transport cost should be positive');
    assert.ok(budget.accommodationTotalINR > 0, 'Accommodation cost should be positive');
    assert.ok(budget.foodAndCulinaryTotalINR > 0, 'Food cost should be positive');
    assert.ok(budget.monumentsAndGuidesTotalINR > 0, 'Monument & guide fees should be positive');
    assert.ok(budget.contingencyBufferINR > 0, 'Contingency buffer should be positive');
    assert.strictEqual(
      budget.grandTotalINR,
      budget.transportTotalINR +
        budget.accommodationTotalINR +
        budget.foodAndCulinaryTotalINR +
        budget.monumentsAndGuidesTotalINR +
        budget.contingencyBufferINR,
      'Grand total should exactly equal the sum of all pillars plus contingency'
    );
  });

  test('calculateSmartBudget correctly calculates per-person total', () => {
    const { orderedDestinations, totalRouteKm } = selectAndSequenceDestinations(basePrefs, TAMIL_NADU_DESTINATIONS);
    const budget = calculateSmartBudget(basePrefs, orderedDestinations, totalRouteKm);

    assert.strictEqual(
      budget.perPersonTotalINR,
      Math.round(budget.grandTotalINR / basePrefs.travelersCount)
    );
  });

  test('calculateSmartBudget produces optimization suggestions when using high-cost SUV transport', () => {
    const suvPrefs: TripPreferences = {
      ...basePrefs,
      transportMode: 'suv_self_drive',
      stayTier: 'heritage_boutique',
    };
    const { orderedDestinations, totalRouteKm } = selectAndSequenceDestinations(suvPrefs, TAMIL_NADU_DESTINATIONS);
    const budget = calculateSmartBudget(suvPrefs, orderedDestinations, totalRouteKm);

    assert.ok(budget.optimizationSuggestions.length > 0, 'Should suggest actionable cost-saving switches');
    const hasTransportOpt = budget.optimizationSuggestions.some((opt) => opt.actionType === 'switch_transport');
    assert.ok(hasTransportOpt, 'Should include transport mode downgrade to rail or hybrid');
  });
});
