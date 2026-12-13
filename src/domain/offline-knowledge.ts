import {
  Destination,
  OfflineDestinationPack,
  OfflineEmergencyDossier,
  OfflineKnowledgeAnswer,
} from '../types/tourism';
import { findMentionedDestinations } from './voice-intelligence';

export const VERIFIED_TN_EMERGENCY_DOSSIER: OfflineEmergencyDossier = {
  version: 1,
  lastUpdatedIso: '2026-11-15T08:00:00Z',
  connectivityDisclaimer:
    'Offline Emergency Dossier notice: Contact numbers and safety instructions are cached locally on your device, but Offline Mode cannot guarantee cellular signal, emergency call routing, or live disaster telemetry without an active mobile carrier or internet connection.',
  contacts: [
    {
      id: 'erss-112',
      serviceName: 'ERSS All-in-One Emergency (Police / Fire / Rescue)',
      number: '112',
      scope: 'Pan-India & Tamil Nadu unified emergency dispatch',
      category: 'emergency',
      verifiedSource: 'Ministry of Home Affairs / Tamil Nadu Police ERSS',
    },
    {
      id: 'tn-108',
      serviceName: 'Tamil Nadu 108 EMRI Ambulance & Trauma',
      number: '108',
      scope: '24/7 free emergency medical & accident ambulance across all TN districts',
      category: 'medical',
      verifiedSource: 'Govt. of Tamil Nadu Health & Family Welfare Dept.',
    },
    {
      id: 'tn-police-100',
      serviceName: 'Tamil Nadu State Police Control Room',
      number: '100',
      scope: 'Law & order and highway police dispatch',
      category: 'police',
      verifiedSource: 'Tamil Nadu Police Official Directory',
    },
    {
      id: 'tn-sdma-1070',
      serviceName: 'TN State Disaster Management / Cyclone & Flood Control',
      number: '1070',
      scope: 'State emergency operation centre (District control room: 1077)',
      category: 'disaster',
      verifiedSource: 'Tamil Nadu State Disaster Management Authority (TNSDMA)',
    },
    {
      id: 'tn-tourism-helpline',
      serviceName: 'Tamil Nadu Tourism / TTDC 24x7 Assistance',
      number: '1800-425-31111',
      scope: 'Toll-free tourist assistance & TTDC guest support',
      category: 'tourism',
      verifiedSource: 'Department of Tourism, Government of Tamil Nadu',
    },
    {
      id: 'rail-madad-139',
      serviceName: 'Indian Railways RailMadad & RPF Security',
      number: '139',
      scope: 'Southern Railway emergency medical, security & train assistance',
      category: 'rail',
      verifiedSource: 'Ministry of Railways / Southern Railway',
    },
    {
      id: 'women-safety-1091',
      serviceName: 'Women Safety Helpline (Kavalan SOS)',
      number: '1091',
      scope: '24/7 women helpline (alternate: 181)',
      category: 'police',
      verifiedSource: 'Tamil Nadu Police / Social Welfare Dept.',
    },
  ],
  playbooks: [
    {
      id: 'coastal-monsoon',
      title: 'Coastal, Island & Monsoon Advisories (Coromandel & Gulf of Mannar)',
      applicableRegions: ['Mamallapuram', 'Pichavaram', 'Rameswaram', 'Kanyakumari', 'Manapad'],
      instructions: [
        'Observe local Coast Guard and district red-flag warnings during the Northeast Monsoon (October–December); avoid entering rough surf at Marina, Dhanushkodi, or Manapad beaches.',
        'Before boarding ferries (Vivekananda Rock / Kurusadai / Pichavaram), confirm local harbour clearance and keep life jackets fastened.',
        'Store electronic documents and medicines in waterproof sleeves when traveling through coastal lagoon belts.',
      ],
    },
    {
      id: 'ghat-wildlife',
      title: 'Western & Eastern Ghats Hairpin Roads & Biosphere Safety',
      applicableRegions: ['Ooty', 'Kotagiri', 'Kodaikanal', 'Meghamalai', 'Kolli Hills', 'Pollachi'],
      instructions: [
        'Avoid driving steep ghat hairpin bends (such as Kalhatti or Kolli Hills 70 bends) in dense evening fog or after dark; check brakes before descending.',
        'On forest corridor roads (Mudumalai, Anamalai, Kalakad), maintain a 30 km/h speed limit, never feed wildlife, and yield right-of-way to elephants and gaur.',
        'Carry warm windproof layers at elevations above 1,800 m where temperatures drop quickly after sunset.',
      ],
    },
    {
      id: 'temple-heat',
      title: 'Heritage Sanctuary Etiquette & Heat Hydration',
      applicableRegions: ['Madurai', 'Thanjavur', 'Kanchipuram', 'Gangaikonda Cholapuram', 'Srirangam'],
      instructions: [
        'Stone temple courtyards absorb intense midday heat between 11:30 and 15:30; carry thick socks where footwear is left outside and drink oral rehydration fluids.',
        'Verify photography rules at inner mandapams with ASI / HR&CE notices and dress modestly covering shoulders and knees.',
      ],
    },
  ],
};

/**
 * Lightweight deterministic local knowledge engine operating strictly over
 * the user's actually downloaded OfflineDestinationPack records.
 * Explicitly separates local verified snapshots from cloud AI or live telemetry.
 */
export function answerOfflineKnowledgeQuestion(params: {
  question: string;
  downloadedPacks: Record<string, OfflineDestinationPack>;
  allDestinations: Destination[];
}): OfflineKnowledgeAnswer {
  const { question, downloadedPacks, allDestinations } = params;
  const trimmed = question.trim();
  const lower = trimmed.toLowerCase();

  const readyPacks = Object.values(downloadedPacks).filter(
    (p) => p.status === 'downloaded' || p.status === 'update_available'
  );

  // Check if question asks about live weather or cloud Gemini features offline
  if (
    /\b(live weather|forecast|rain today|temperature right now|gemini|online ai|current traffic)\b/i.test(
      lower
    )
  ) {
    return {
      found: true,
      isOfflineLocalOnly: true,
      sourceBadge: 'Offline Local Knowledge Pack (No Cloud AI)',
      answerText:
        'Live Open-Meteo forecasts, NDMA SACHET CAP alerts, and cloud Gemini generation require active internet connectivity and cannot be fetched in Offline Mode. Based on your locally downloaded packs, I can still answer historical facts, best visiting seasons, nearest railheads, GI crafts, and estimated daily budgets.',
    };
  }

  // Emergency query answered directly from verified local dossier
  if (
    /\b(emergency|ambulance|police|hospital|help|108|112|accident|safety)\b/i.test(
      lower
    )
  ) {
    return {
      found: true,
      isOfflineLocalOnly: true,
      sourceBadge: 'Verified Offline Emergency Dossier',
      answerText: `Verified Tamil Nadu Emergency Numbers (stored locally): 112 (Unified Emergency), 108 (EMRI Ambulance), 100 (Police), 1070 (Disaster Control), 1800-425-31111 (TN Tourism Helpline), and 139 (RailMadad). ${VERIFIED_TN_EMERGENCY_DOSSIER.connectivityDisclaimer}`,
    };
  }

  // Match destination names in English, Tamil, or Tanglish
  const mentioned = findMentionedDestinations(trimmed, allDestinations);
  if (mentioned.length > 0) {
    const dest = mentioned[0];
    const pack = downloadedPacks[dest.id];

    if (
      !pack ||
      (pack.status !== 'downloaded' && pack.status !== 'update_available')
    ) {
      return {
        found: false,
        isOfflineLocalOnly: true,
        sourceBadge: 'Offline Pack Not Downloaded',
        matchedDestinationId: dest.id,
        matchedDestinationName: dest.name,
        missingDownloadId: dest.id,
        answerText: `${dest.name} (${dest.district} District) is not downloaded in your Offline Destination Library yet. Download "${dest.name.split(' (')[0]}" while connected to access its full description, verified history, coordinates, photo, and offline terrain pack without internet.`,
      };
    }

    const snap = pack.destinationSnapshot;
    const isHistoryQuery =
      /\b(history|temple|dynasty|built|story|architecture|unesco|varalaru|கோவில்|வரலாறு)\b/i.test(
        lower
      );
    const isBudgetOrTransitQuery =
      /\b(cost|budget|price|hotel|homestay|train|rail|bus|reach|distance|season|when)\b/i.test(
        lower
      );
    const isFoodOrCraftQuery =
      /\b(food|eat|craft|gi|silk|spice|art|buy|உணவு)\b/i.test(lower);

    let detail = '';
    if (isHistoryQuery) {
      detail = `${snap.architecturalOrEcologicalFact} ${pack.heritageStorySummary || snap.description}`;
    } else if (isBudgetOrTransitQuery) {
      detail = `Planning estimates (non-live): Homestay/Eco ~₹${snap.estimatedDailyCostINR.homestay_eco}/day, Comfort Hotel ~₹${snap.estimatedDailyCostINR.comfort_hotel}/day, Entry estimate ~₹${snap.entryFeeEstimateINR}. Nearest railhead: ${snap.nearestRailhead}. Best season: ${snap.bestSeason}.`;
    } else if (isFoodOrCraftQuery) {
      detail = `Local craft & culinary heritage: ${snap.localCraftOrFood}. Green travel tip: ${snap.sustainabilityFactors.greenTravelTip}`;
    } else {
      detail = `${snap.description} Verified note: ${snap.architecturalOrEcologicalFact} Nearest railhead: ${snap.nearestRailhead}. Local craft & food: ${snap.localCraftOrFood}.`;
    }

    return {
      found: true,
      isOfflineLocalOnly: true,
      sourceBadge: `Offline Pack v${pack.packVersion} (${dest.district}) · Local Only`,
      matchedDestinationId: dest.id,
      matchedDestinationName: snap.name,
      answerText: `${snap.name} (${snap.tamilName}) · Coordinates ${snap.coordinates.lat.toFixed(4)}°N, ${snap.coordinates.lng.toFixed(4)}°E — ${detail}`,
    };
  }

  // Fallback: summarize currently downloaded packs
  if (readyPacks.length === 0) {
    return {
      found: false,
      isOfflineLocalOnly: true,
      sourceBadge: 'Offline Knowledge Library (Empty)',
      answerText:
        'No destination packs are currently downloaded to your device. Download one or more Tamil Nadu destinations in the Offline Destination Library above to ask questions about their history, routes, railheads, or local crafts without internet.',
    };
  }

  const namesList = readyPacks
    .slice(0, 6)
    .map((p) => p.destinationSnapshot.name.split(' (')[0])
    .join(', ');

  return {
    found: true,
    isOfflineLocalOnly: true,
    sourceBadge: `Offline Local Knowledge (${readyPacks.length} packs cached)`,
    answerText: `You currently have ${readyPacks.length} destination pack${readyPacks.length === 1 ? '' : 's'} cached locally (${namesList}${readyPacks.length > 6 ? ', ...' : ''}). Ask about history, best season, nearest railhead, local crafts/food, or estimated daily budgets for any downloaded stop.`,
  };
}
