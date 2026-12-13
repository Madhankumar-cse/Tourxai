import {
  STARTING_CITY_COORDINATES,
  TAMIL_NADU_DESTINATIONS,
} from '../data/destinations';
import {
  Destination,
  DestinationCategory,
  StartingCity,
  StayTier,
  TransportMode,
  TripPreferences,
} from '../types/tourism';

/**
 * Haversine formula with a documented 1.26 road-tortuosity multiplier for
 * Tamil Nadu state and national highways.
 */
export function calculateRoadDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightLineKm = R * c;
  return Math.max(12, Math.round(straightLineKm * 1.26));
}

export const TRANSPORT_METADATA: Record<
  TransportMode,
  {
    label: string;
    shortLabel: string;
    costPerKmPerGroupOrPersonINR: number;
    isPerPersonCost: boolean;
    co2GramsPerPassengerKm: number;
    description: string;
  }
> = {
  rail_bus: {
    label: 'Southern Railway & TNSTC/SETC Public Transit',
    shortLabel: 'Rail & Public Bus',
    costPerKmPerGroupOrPersonINR: 2.4,
    isPerPersonCost: true,
    co2GramsPerPassengerKm: 28,
    description:
      'Express trains between major Tamil Nadu junctions + TNSTC town/ghat buses and local auto-rickshaws.',
  },
  ev_train_hybrid: {
    label: 'Express Rail + Shared EV / Local Cab Hybrid',
    shortLabel: 'Rail + EV Hybrid',
    costPerKmPerGroupOrPersonINR: 5.5,
    isPerPersonCost: true,
    co2GramsPerPassengerKm: 44,
    description:
      'Intercity express trains paired with pre-booked electric or shared last-mile cabs for rural craft villages.',
  },
  private_sedan: {
    label: 'Dedicated AC Sedan Cab (Outstation)',
    shortLabel: 'Private AC Sedan',
    costPerKmPerGroupOrPersonINR: 15.5,
    isPerPersonCost: false,
    co2GramsPerPassengerKm: 132,
    description:
      'Point-to-point dedicated AC sedan with driver allowance included (shared across your group).',
  },
  suv_self_drive: {
    label: 'Dedicated SUV / Multi-Utility Vehicle',
    shortLabel: 'Dedicated SUV',
    costPerKmPerGroupOrPersonINR: 21.5,
    isPerPersonCost: false,
    co2GramsPerPassengerKm: 178,
    description:
      'Larger 6-seater SUV for ghat roads and large luggage; highest carbon intensity per kilometer.',
  },
};

export const STAY_TIER_METADATA: Record<
  StayTier,
  {
    label: string;
    shortLabel: string;
    localRetentionMultiplier: number;
    description: string;
  }
> = {
  homestay_eco: {
    label: 'Community Homestays, Agrahara & Farmstays',
    shortLabel: 'Homestay & Eco-Lodge',
    localRetentionMultiplier: 0.88,
    description:
      'Family-run Chettinad/Agrahara homestays, TTDC Hotel Tamil Nadu eco-camps, and smallholder estate stays.',
  },
  comfort_hotel: {
    label: 'Verified 3-Star Comfort Hotels',
    shortLabel: '3-Star Comfort',
    localRetentionMultiplier: 0.62,
    description:
      'Mid-scale regional hotels near railway junctions and heritage districts with full amenities.',
  },
  heritage_boutique: {
    label: 'Restored Heritage Mansions & Boutique Palaces',
    shortLabel: 'Heritage Boutique',
    localRetentionMultiplier: 0.78,
    description:
      'Restored 19th-century Chettinad palaces, colonial Tranquebar bungalows, and planter estates.',
  },
};

/**
 * Selects and sequences destinations using a Nearest-Neighbor Geographic Route
 * and applies Dynamic Tourism Balancing swaps when requested.
 */
export function selectAndSequenceDestinations(
  prefs: TripPreferences,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): {
  orderedDestinations: Destination[];
  legDistancesKm: number[];
  totalRouteKm: number;
  balancingSwapsApplied: {
    originalHighDemandName: string;
    selectedAlternativeName: string;
    rationale: string;
  }[];
} {
  const startCoord =
    STARTING_CITY_COORDINATES[prefs.startingCity] ||
    STARTING_CITY_COORDINATES.Chennai;
  const targetStopCount = Math.min(
    allDestinations.length,
    Math.max(
      1,
      prefs.pacePreference === 'relaxed'
        ? Math.ceil(prefs.durationDays * 0.65)
        : prefs.pacePreference === 'immersive'
        ? prefs.durationDays
        : Math.ceil(prefs.durationDays * 0.8)
    )
  );

  let pool: Destination[] = [];

  if (prefs.selectedDestinationIds && prefs.selectedDestinationIds.length > 0) {
    pool = prefs.selectedDestinationIds
      .map((id) => allDestinations.find((d) => d.id === id))
      .filter((d): d is Destination => Boolean(d));
  }

  const accessibilityMode = prefs.accessibilityPreference || 'standard';

  // Fill remaining slots based on user preferences
  if (pool.length < targetStopCount) {
    const scoredCandidates = allDestinations
      .filter((d) => !pool.some((p) => p.id === d.id))
      .map((d) => {
        let score = 0;
        if (prefs.selectedCategories.includes(d.category)) {
          score += 35;
        }
        if (prefs.prioritizeHiddenGems && d.isHiddenGem) {
          score += 28;
        }
        if (prefs.enableDynamicBalancing && d.typicalDemandLevel !== 'High') {
          score += 20;
        }
        if (accessibilityMode !== 'standard') {
          if (d.sustainabilityFactors.publicTransitAccess === 'High') {
            score += 24;
          } else if (d.sustainabilityFactors.publicTransitAccess === 'Limited') {
            score -= accessibilityMode === 'step_free_priority' ? 28 : 15;
          }
          if (
            accessibilityMode === 'step_free_priority' &&
            d.category === DestinationCategory.HILL_FOREST &&
            !d.id.includes('ooty')
          ) {
            score -= 12;
          }
        }
        const distFromStart = calculateRoadDistanceKm(
          startCoord.lat,
          startCoord.lng,
          d.coordinates.lat,
          d.coordinates.lng
        );
        // Prefer reachable radius based on trip duration
        const idealMaxRadiusKm = Math.max(180, prefs.durationDays * 125);
        if (distFromStart <= idealMaxRadiusKm) {
          score += 22;
        } else {
          score -= Math.min(25, Math.round((distFromStart - idealMaxRadiusKm) / 25));
        }
        return { destination: d, score };
      })
      .sort((a, b) => b.score - a.score);

    for (const item of scoredCandidates) {
      if (pool.length >= targetStopCount) break;
      pool.push(item.destination);
    }
  }

  // Apply Dynamic Tourism Balancing swaps if enabled
  const balancingSwapsApplied: {
    originalHighDemandName: string;
    selectedAlternativeName: string;
    rationale: string;
  }[] = [];

  if (prefs.enableDynamicBalancing) {
    pool = pool.map((dest) => {
      if (
        dest.typicalDemandLevel === 'High' &&
        (!prefs.selectedDestinationIds || !prefs.selectedDestinationIds.includes(dest.id))
      ) {
        const alternative = dest.balancedAlternativeIds
          .map((altId) => allDestinations.find((d) => d.id === altId))
          .find(
            (alt): alt is Destination =>
              Boolean(alt) &&
              alt!.typicalDemandLevel !== 'High' &&
              !pool.some((p) => p.id === alt!.id)
          );
        if (alternative) {
          balancingSwapsApplied.push({
            originalHighDemandName: dest.name,
            selectedAlternativeName: alternative.name,
            rationale: alternative.balancingRationale,
          });
          return alternative;
        }
      }
      return dest;
    });
  }

  // Either preserve explicit user stop order or run Nearest-Neighbor geographic sequencing
  const orderedDestinations: Destination[] = [];
  const legDistancesKm: number[] = [];

  let currentLat = startCoord.lat;
  let currentLng = startCoord.lng;

  if (prefs.preserveManualStopOrder && pool.length > 0) {
    for (const chosen of pool) {
      const dist = calculateRoadDistanceKm(
        currentLat,
        currentLng,
        chosen.coordinates.lat,
        chosen.coordinates.lng
      );
      orderedDestinations.push(chosen);
      legDistancesKm.push(dist);
      currentLat = chosen.coordinates.lat;
      currentLng = chosen.coordinates.lng;
    }
  } else {
    const unvisited = [...pool];
    while (unvisited.length > 0) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < unvisited.length; i++) {
        const d = calculateRoadDistanceKm(
          currentLat,
          currentLng,
          unvisited[i].coordinates.lat,
          unvisited[i].coordinates.lng
        );
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      const chosen = unvisited.splice(bestIdx, 1)[0];
      orderedDestinations.push(chosen);
      legDistancesKm.push(bestDist);
      currentLat = chosen.coordinates.lat;
      currentLng = chosen.coordinates.lng;
    }
  }

  // Return leg buffer (~65% of final leg for return/onward junction)
  const returnLegKm =
    orderedDestinations.length > 0
      ? Math.round(
          calculateRoadDistanceKm(
            currentLat,
            currentLng,
            startCoord.lat,
            startCoord.lng
          ) * 0.65
        )
      : 0;

  const totalRouteKm =
    legDistancesKm.reduce((acc, km) => acc + km, 0) +
    returnLegKm +
    prefs.durationDays * 22; // 22 km/day local sightseeing transit

  const orderedIdSet = new Set(orderedDestinations.map((d) => d.id));
  const combinedBalancingSwaps: {
    originalHighDemandName: string;
    selectedAlternativeName: string;
    rationale: string;
  }[] = [];

  for (const record of prefs.appliedBalancingRecords || []) {
    if (
      orderedIdSet.has(record.selectedAlternativeId) &&
      !orderedIdSet.has(record.originalHighDemandId) &&
      !combinedBalancingSwaps.some(
        (s) =>
          s.originalHighDemandName === record.originalHighDemandName &&
          s.selectedAlternativeName === record.selectedAlternativeName
      )
    ) {
      combinedBalancingSwaps.push({
        originalHighDemandName: record.originalHighDemandName,
        selectedAlternativeName: record.selectedAlternativeName,
        rationale: record.rationale,
      });
    }
  }

  for (const autoSwap of balancingSwapsApplied) {
    if (
      !combinedBalancingSwaps.some(
        (s) =>
          s.originalHighDemandName === autoSwap.originalHighDemandName &&
          s.selectedAlternativeName === autoSwap.selectedAlternativeName
      )
    ) {
      combinedBalancingSwaps.push(autoSwap);
    }
  }

  return {
    orderedDestinations,
    legDistancesKm,
    totalRouteKm,
    balancingSwapsApplied: combinedBalancingSwaps,
  };
}

