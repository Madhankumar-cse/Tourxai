import { TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import { HERITAGE_STORIES } from '../data/heritageStories';
import { SupportedLanguageCode } from '../i18n/translations';
import {
  Destination,
  DestinationWeatherReport,
  StartingCity,
  TripPreferences,
  VoiceCommandResponse,
  VoiceIntentKind,
  VoiceProposedItineraryMutation,
} from '../types/tourism';
import {
  calculateRoadDistanceKm,
  TRANSPORT_METADATA,
  STAY_TIER_METADATA,
} from './route-calculator';
import { getDynamicBalancingRecommendations } from './tourism-balancer';
import { buildDeterministicItinerary } from './trip-planner';

/**
 * Strips markdown bullets, asterisks, backticks, and extra whitespace
 * so TTS engines read natural fluent prose aloud.
 */
export function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/[*_`#>~]/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const DESTINATION_ALIASES: Record<string, string[]> = {
  madurai: ['madurai', 'meenakshi', 'vaigai', 'keeladi', 'மதுரை', 'மீனாட்சி'],
  'ooty-udhagamandalam': ['ooty', 'udhagamandalam', 'nilgiri', 'nilgiris', 'ஊட்டி', 'உதகை'],
  'kotagiri-catherine-falls': ['kotagiri', 'catherine', 'கோத்தகிரி'],
  kodaikanal: ['kodaikanal', 'kodai', 'கொடைக்கானல்'],
  mamallapuram: ['mamallapuram', 'mahabalipuram', 'shore temple', 'மாமல்லபுரம்'],
  thanjavur: ['thanjavur', 'tanjore', 'brihadeeswarar', 'big temple', 'தஞ்சாவூர்', 'பெரிய கோவில்'],
  'chettinad-karaikudi': ['chettinad', 'karaikudi', 'kanadukathan', 'athangudi', 'செட்டிநாடு', 'காரைக்குடி'],
  kanchipuram: ['kanchipuram', 'kanchi', 'kailasanathar', 'காஞ்சிபுரம்'],
  rameswaram: ['rameswaram', 'pamban', 'dhanushkodi', 'ramanathaswamy', 'ராமேஸ்வரம்'],
  kanyakumari: ['kanyakumari', 'kanniyakumari', 'thiruvalluvar', 'vivekananda', 'கன்னியாகுமரி'],
  'pichavaram-mangroves': ['pichavaram', 'mangrove', 'chidambaram', 'பிச்சாவரம்'],
  'gangaikonda-cholapuram': ['gangaikonda', 'cholapuram', 'rajendra', 'கங்கைகொண்ட'],
  'darasuram-kumbakonam': ['darasuram', 'kumbakonam', 'airavatesvara', 'swamimalai', 'தாராசுரம்', 'கும்பகோணம்'],
  'meghamalai-high-wavys': ['meghamalai', 'high wavys', 'மேகமலை'],
  'kolli-hills': ['kolli hills', 'kolli', 'கொல்லிமலை'],
  'pollachi-anamalai': ['pollachi', 'anamalai', 'valparai', 'பொள்ளாச்சி'],
  'yercaud-shevaroy': ['yercaud', 'shevaroy', 'salem hills', 'ஏற்காடு'],
  'gingee-fort': ['gingee', 'senji', 'செஞ்சி'],
  'pulicat-pazhaverkadu': ['pulicat', 'pazhaverkadu', 'பழவேற்காடு'],
  'jawadhu-hills': ['jawadhu', 'javadi', 'ஜவ்வாது'],
  'tharangambadi-tranquebar': ['tharangambadi', 'tranquebar', 'dansk', 'தரங்கம்பாடி'],
  'muthupet-lagoon': ['muthupet', 'lagoon', 'முத்துப்பேட்டை'],
  'chennimalai-bhavani': ['chennimalai', 'bhavani', 'erode', 'சென்னிமலை'],
  'sittanavasal-pudukottai': ['sittanavasal', 'pudukottai', 'pudukkottai', 'சித்தன்னவாசல்'],
  'srirangam-trichy': ['srirangam', 'trichy', 'tiruchirappalli', 'ஸ்ரீரங்கம்', 'திருச்சி'],
  'kalugumalai-vettuvan-koil': ['kalugumalai', 'vettuvan', 'கழுகுமலை'],
  'manapad-kulasekarapattinam': ['manapad', 'kulasekarapattinam', 'மணப்பாடு'],
  'pattamadai-kalakad-mundanthurai': ['pattamadai', 'kalakad', 'mundanthurai', 'பத்தமடை'],
};

export function findMentionedDestinations(
  utterance: string,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): Destination[] {
  const lower = utterance.toLowerCase();
  const matched: Destination[] = [];
  for (const dest of allDestinations) {
    const aliases = DESTINATION_ALIASES[dest.id] || [dest.name.toLowerCase(), dest.tamilName];
    if (
      aliases.some((alias) => lower.includes(alias.toLowerCase())) ||
      lower.includes(dest.district.toLowerCase())
    ) {
      matched.push(dest);
    }
  }
  return matched;
}

export function detectDurationDaysFromText(text: string): number | null {
  const numericMatch = text.match(/(\d{1,2})\s*[-]?\s*(day|days|naal|nal|நாள்|நாள்கள்|दिन)/i);
  if (numericMatch) {
    const n = Number(numericMatch[1]);
    if (n >= 1 && n <= 12) return n;
  }
  const lower = text.toLowerCase();
  if (/\b(three|moonu|moondru)\b|மூன்று/.test(lower)) return 3;
  if (/\b(two|rendu|irandu)\b|இரண்டு/.test(lower)) return 2;
  if (/\b(four|naalu|naangu)\b|நான்கு/.test(lower)) return 4;
  if (/\b(five|anju|aindhu)\b|ஐந்து/.test(lower)) return 5;
  return null;
}

export function detectSpeechMixedNote(utterance: string): string {
  const hasTamilScript = /[\u0B80-\u0BFF]/.test(utterance);
  const hasLatin = /[a-zA-Z]/.test(utterance);
  const tanglishMarker =
    /\b(pannu|pakkam|sollu|sollunga|iruka|iruku|kammi|kuraivu|venum|vaanga|enna|epdi|saapadu|sapadu|kovil|koil|varalaru|mazhai|koottam|naal|poganum)\b/i.test(
      utterance
    );

  if (hasTamilScript && hasLatin) {
    return 'Tamil + English mixed speech';
  }
  if (hasTamilScript) {
    return 'Tamil script detected';
  }
  if (tanglishMarker) {
    return 'Tamil-English (Tanglish) phonetic speech';
  }
  return 'Processed utterance';
}

function formatWeatherSnippet(
  dest: Destination,
  reportsByDestId?: Record<string, DestinationWeatherReport>
): string | undefined {
  const report = reportsByDestId?.[dest.id];
  if (!report) return undefined;
  const { current, travelAssessment } = report;
  return `${dest.name.split(' (')[0]} live weather: ${Math.round(current.temperatureC)}°C (${current.conditionLabel}), ${current.precipitationProbabilityPercent}% rain chance — ${travelAssessment.summary}`;
}

export function applyVoiceMutationToPreferences(
  currentPrefs: TripPreferences,
  mutation: VoiceProposedItineraryMutation,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): TripPreferences {
  const validIds = new Set(allDestinations.map((d) => d.id));
  const next: TripPreferences = {
    ...currentPrefs,
    selectedDestinationIds: [...(currentPrefs.selectedDestinationIds || [])],
  };

  if (typeof mutation.durationDays === 'number' && mutation.durationDays >= 1 && mutation.durationDays <= 14) {
    next.durationDays = Math.round(mutation.durationDays);
  }
  if (mutation.startingCity) {
    next.startingCity = mutation.startingCity;
  }
  if (mutation.setTransportMode) {
    next.transportMode = mutation.setTransportMode;
  }
  if (mutation.setStayTier) {
    next.stayTier = mutation.setStayTier;
  }
  if (typeof mutation.prioritizeHiddenGems === 'boolean') {
    next.prioritizeHiddenGems = mutation.prioritizeHiddenGems;
  }

  if (Array.isArray(mutation.setDestinationIds) && mutation.setDestinationIds.length > 0) {
    next.selectedDestinationIds = Array.from(
      new Set(mutation.setDestinationIds.filter((id) => validIds.has(id)))
    );
  } else {
    let ids = next.selectedDestinationIds || [];
    if (
      mutation.replaceStop &&
      validIds.has(mutation.replaceStop.newId)
    ) {
      if (ids.includes(mutation.replaceStop.oldId)) {
        ids = ids.map((id) =>
          id === mutation.replaceStop!.oldId ? mutation.replaceStop!.newId : id
        );
      } else {
        ids = [...ids, mutation.replaceStop.newId];
      }
    }
    if (Array.isArray(mutation.addDestinationIds)) {
      for (const addId of mutation.addDestinationIds) {
        if (validIds.has(addId) && !ids.includes(addId)) {
          ids = [...ids, addId];
        }
      }
    }
    next.selectedDestinationIds = Array.from(new Set(ids));
  }

  return next;
}

export interface MutationImpactPreview {
  beforeCostINR: number;
  afterCostINR: number;
  costDeltaINR: number;
  beforeDays: number;
  afterDays: number;
  beforeEcoScore: number;
  afterEcoScore: number;
  ecoDelta: number;
  afterStopNames: string[];
}

export function previewVoiceMutationImpact(
  currentPrefs: TripPreferences,
  mutation: VoiceProposedItineraryMutation,
  allDestinations: Destination[] = TAMIL_NADU_DESTINATIONS
): MutationImpactPreview {
  const beforeItin = buildDeterministicItinerary(currentPrefs, allDestinations);
  const nextPrefs = applyVoiceMutationToPreferences(
    currentPrefs,
    mutation,
    allDestinations
  );
  const afterItin = buildDeterministicItinerary(nextPrefs, allDestinations);

  return {
    beforeCostINR: beforeItin.budget.grandTotalINR,
    afterCostINR: afterItin.budget.grandTotalINR,
    costDeltaINR: afterItin.budget.grandTotalINR - beforeItin.budget.grandTotalINR,
    beforeDays: beforeItin.preferences.durationDays,
    afterDays: afterItin.preferences.durationDays,
    beforeEcoScore: beforeItin.sustainability.totalScore,
    afterEcoScore: afterItin.sustainability.totalScore,
    ecoDelta:
      afterItin.sustainability.totalScore - beforeItin.sustainability.totalScore,
    afterStopNames: afterItin.days.map((d) => d.destinationName.split(' (')[0]),
  };
}

function classifyIntent(utterance: string): VoiceIntentKind {
  const lower = utterance.toLowerCase();

  // 1. Chettinad food / add culinary destination
  if (
    /chettinad|karaikudi|saapadu|sapadu|food|culinary|cuisine|உணவு|செட்டிநாடு/.test(
      lower
    ) &&
    /add|include|experience|try|seir|seru|pannu|சேர்|வேணும்|venum/.test(lower)
  ) {
    return 'add_destination';
  }

  // 2. Heritage history / temple story
  if (
    /history|story|architecture|built|origin|varalaru|kathai|temple|kovil|koil|வரலாறு|கதை|கோவில்/.test(
      lower
    )
  ) {
    return 'heritage_story';
  }

  // 3. Weather inquiry
  if (
    /weather|rain|temperature|forecast|heat|storm|fog|climate|vanilai|mazhai|kulir|வானிலை|மழை|வெயில்/.test(
      lower
    )
  ) {
    return 'weather_check';
  }

  // 4. Budget reduction
  if (
    /budget|cheap|cheaper|cost|save|reduce|lower|affordable|kammi|kuraivu|kurai|selavu|பட்ஜெட்|குறை|செலவு/.test(
      lower
    )
  ) {
    return 'reduce_budget';
  }

  // 5. Hidden gems near X
  if (
    /hidden gem|hidden|quiet|offbeat|secret|maraikkapatt|maraindha|pakkam|near|அருகே|மறைந்திருக்கும்/.test(
      lower
    ) &&
    !/crowded|crowd|alternative|instead/.test(lower)
  ) {
    return 'find_hidden_gems';
  }

  // 6. Crowded destination alternatives / balancing
  if (
    /crowd|crowded|alternative|swap|replace|busy|congestion|balance|koottam|nerisal|நெரிசல்|கூட்டம்|மாற்று/.test(
      lower
    )
  ) {
    return 'balance_crowds';
  }

  // 7. Plan trip / itinerary creation
  if (
    /plan|trip|itinerary|days|day|circuit|tour|naal|பயணம்|திட்டமிடு|திட்டம்/.test(
      lower
    )
  ) {
    return 'plan_trip';
  }

  // 8. Add destination explicitly
  if (/add|include|visit|சேர்/.test(lower)) {
    return 'add_destination';
  }

  return 'general_qa';
}

function inferStartingCity(destId: string, fallback: StartingCity): StartingCity {
  if (destId === 'madurai' || destId === 'chettinad-karaikudi' || destId === 'meghamalai-high-wavys') {
    return 'Madurai';
  }
  if (destId === 'ooty-udhagamandalam' || destId === 'kotagiri-catherine-falls' || destId === 'pollachi-anamalai') {
    return 'Coimbatore';
  }
  if (destId === 'srirangam-trichy' || destId === 'thanjavur' || destId === 'gangaikonda-cholapuram') {
    return 'Tiruchirappalli';
  }
  if (destId === 'mamallapuram' || destId === 'kanchipuram' || destId === 'pulicat-pazhaverkadu') {
    return 'Chennai';
  }
  return fallback;
}

/**
 * Deterministic bilingual & Tanglish command interpreter grounded in
 * the 28-destination catalog, Balancing Engine, Heritage Stories, and live weather.
 */
export function evaluateDeterministicVoiceCommand(params: {
  utterance: string;
  currentPreferences: TripPreferences;
  languageCode?: SupportedLanguageCode | string;
  weatherReportsByDestId?: Record<string, DestinationWeatherReport>;
  allDestinations?: Destination[];
}): VoiceCommandResponse {
  const {
    utterance,
    currentPreferences,
    languageCode = 'en',
    weatherReportsByDestId,
    allDestinations = TAMIL_NADU_DESTINATIONS,
  } = params;

  const trimmed = utterance.trim();
  const isTamilSelected = languageCode === 'ta';
  const detectedLanguageNote = detectSpeechMixedNote(trimmed);
  const mentioned = findMentionedDestinations(trimmed, allDestinations);
  const intent = classifyIntent(trimmed);
  const currentItinerary = buildDeterministicItinerary(
    currentPreferences,
    allDestinations
  );

  // ===========================================================================
  // 1. HERITAGE STORY / HISTORY
  // ===========================================================================
  if (intent === 'heritage_story') {
    const target =
      mentioned[0] ||
      allDestinations.find((d) => d.id === 'madurai') ||
      allDestinations[0];
    const story = HERITAGE_STORIES[target.id];
    const summaryText = story
      ? `${story.destinationName}: ${story.historicalIntro} ${story.offlineStoriesByMode.concise}`
      : `${target.name} (${target.district} District): ${target.description} Verified fact: ${target.architecturalOrEcologicalFact}`;

    const tamilReply = story
      ? `${target.tamilName} (${target.district} மாவட்டம்) — ${story.dynastyOrEra}. ${story.offlineStoriesByMode.concise} ${story.verificationNote}`
      : `${target.tamilName} (${target.district} மாவட்டம்): ${target.architecturalOrEcologicalFact} ${target.description}`;

    const reply = isTamilSelected ? tamilReply : summaryText;
    return {
      transcriptUsed: trimmed,
      detectedLanguageNote,
      intent: 'heritage_story',
      spokenReply: stripMarkdownForSpeech(reply),
      displayAnswer: reply,
      sourceMode: 'deterministic-fallback',
      weatherNote: formatWeatherSnippet(target, weatherReportsByDestId),
      referencedDestinationIds: [target.id],
    };
  }

  // ===========================================================================
  // 2. PLAN A N-DAY TRIP (e.g., "Plan a 3-day Madurai trip")
  // ===========================================================================
  if (intent === 'plan_trip') {
    const target =
      mentioned[0] ||
      allDestinations.find((d) => d.id === 'madurai') ||
      allDestinations[0];
    const durationDays = detectDurationDaysFromText(trimmed) ?? 3;

    // Pick anchor + nearest curated regional companions (prioritizing balanced gems)
    const companions = allDestinations
      .filter((d) => d.id !== target.id)
      .map((d) => ({
        dest: d,
        dist: calculateRoadDistanceKm(
          target.coordinates.lat,
          target.coordinates.lng,
          d.coordinates.lat,
          d.coordinates.lng
        ),
      }))
      .sort((a, b) => {
        const gemBiasA = a.dest.isHiddenGem ? -35 : 0;
        const gemBiasB = b.dest.isHiddenGem ? -35 : 0;
        return a.dist + gemBiasA - (b.dist + gemBiasB);
      })
      .slice(0, Math.max(1, Math.min(4, durationDays - 1)))
      .map((item) => item.dest);

    const routeIds = [target.id, ...companions.map((c) => c.id)];
    const startingCity = inferStartingCity(target.id, currentPreferences.startingCity);
    const previewPrefs: TripPreferences = {
      ...currentPreferences,
      durationDays,
      startingCity,
      selectedDestinationIds: routeIds,
    };
    const previewItin = buildDeterministicItinerary(previewPrefs, allDestinations);
    const stopNames = [target, ...companions].map((d) => d.name.split(' (')[0]);
    const weatherNote = formatWeatherSnippet(target, weatherReportsByDestId);

    const enReply = `I prepared a ${durationDays}-day ${target.name.split(' (')[0]} itinerary starting from ${startingCity}, pairing ${stopNames.join(', ')}. Estimated total is ₹${previewItin.budget.grandTotalINR.toLocaleString('en-IN')} for ${previewPrefs.travelersCount} travelers with a Sustainability Score of ${previewItin.sustainability.totalScore}/100. Confirm below if you want me to apply this plan.`;
    const taReply = `${startingCity} நகரிலிருந்து புறப்படும் ${durationDays} நாள் ${target.tamilName} பயணத் திட்டத்தைத் தயார் செய்துள்ளேன்: ${stopNames.join(', ')}. ${previewPrefs.travelersCount} பயணிகளுக்கு மதிப்பிடப்பட்ட மொத்த செலவு ₹${previewItin.budget.grandTotalINR.toLocaleString('en-IN')} மற்றும் நிலைத்தன்மை மதிப்பெண் ${previewItin.sustainability.totalScore}/100. இந்தத் திட்டத்தைச் செயல்படுத்த கீழே உறுதிப்படுத்தவும்.`;

    const reply = isTamilSelected ? taReply : enReply;
    return {
      transcriptUsed: trimmed,
      detectedLanguageNote,
      intent: 'plan_trip',
      spokenReply: stripMarkdownForSpeech(reply),
      displayAnswer: reply,
      sourceMode: 'deterministic-fallback',
      weatherNote,
      referencedDestinationIds: routeIds,
      proposedMutation: {
        summary: `Set ${durationDays}-day ${target.name.split(' (')[0]} route (${stopNames.join(' → ')})`,
        durationDays,
        startingCity,
        setDestinationIds: routeIds,
        targetPage: 'planner',
      },
    };
  }

  // ===========================================================================
  // 3. FIND HIDDEN GEMS NEAR X (e.g., "Find hidden gems near Ooty")
  // ===========================================================================
  if (intent === 'find_hidden_gems') {
    const anchor =
      mentioned[0] ||
      allDestinations.find((d) =>
        (currentPreferences.selectedDestinationIds || []).includes(d.id)
      ) ||
      allDestinations.find((d) => d.id === 'ooty-udhagamandalam') ||
      allDestinations[0];

    const nearbyGems = allDestinations
      .filter((d) => d.isHiddenGem && d.id !== anchor.id)
      .map((d) => ({
        dest: d,
        distKm: calculateRoadDistanceKm(
          anchor.coordinates.lat,
          anchor.coordinates.lng,
          d.coordinates.lat,
          d.coordinates.lng
        ),
      }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 3);

    const topGem = nearbyGems[0]?.dest;
    const summaryList = nearbyGems
      .map(
        (g) =>
          `${g.dest.name.split(' (')[0]} (${g.distKm} km, ${g.dest.district} District)`
      )
      .join('; ');

    const enReply = `Top hidden gems near ${anchor.name.split(' (')[0]}: ${summaryList}. Adding ${topGem?.name.split(' (')[0]} gives low-crowd trails and authentic local craft access. Confirm below to include ${topGem?.name.split(' (')[0]} in your itinerary.`;
    const taReply = `${anchor.tamilName} அருகிலுள்ள சிறந்த மறைந்திருக்கும் இடங்கள்: ${nearbyGems.map((g) => `${g.dest.tamilName} (${g.distKm} கி.மீ)`).join(', ')}. கூட்ட நெரிசல் இல்லாத பயணத்திற்கு ${topGem?.tamilName} இடத்தை உங்கள் திட்டத்தில் சேர்க்க கீழே உறுதிப்படுத்தவும்.`;

    const reply = isTamilSelected ? taReply : enReply;
    return {
      transcriptUsed: trimmed,
      detectedLanguageNote,
      intent: 'find_hidden_gems',
      spokenReply: stripMarkdownForSpeech(reply),
      displayAnswer: reply,
      sourceMode: 'deterministic-fallback',
      weatherNote: topGem
        ? formatWeatherSnippet(topGem, weatherReportsByDestId)
        : undefined,
      referencedDestinationIds: [
        anchor.id,
        ...nearbyGems.map((g) => g.dest.id),
      ],
      proposedMutation: topGem
        ? {
            summary: `Add hidden gem ${topGem.name.split(' (')[0]} near ${anchor.name.split(' (')[0]}`,
            addDestinationIds: [topGem.id],
            prioritizeHiddenGems: true,
          }
        : undefined,
    };
  }

  // ===========================================================================
  // 4. REDUCE TRIP BUDGET (e.g., "Reduce my trip budget")
  // ===========================================================================
  if (intent === 'reduce_budget') {
    const targetMode =
      currentPreferences.transportMode === 'rail_bus' ? 'rail_bus' : 'rail_bus';
    const targetStay =
      currentPreferences.stayTier === 'homestay_eco'
        ? 'homestay_eco'
        : 'homestay_eco';

    const alreadyMinimal =
      currentPreferences.transportMode === 'rail_bus' &&
      currentPreferences.stayTier === 'homestay_eco';

    const proposedPrefs: TripPreferences = {
      ...currentPreferences,
      transportMode: targetMode,
      stayTier: targetStay,
      prioritizeHiddenGems: true,
    };
    const nextItin = buildDeterministicItinerary(proposedPrefs, allDestinations);
    const savedINR = Math.max(
      0,
      currentItinerary.budget.grandTotalINR - nextItin.budget.grandTotalINR
    );

    if (alreadyMinimal) {
      const highCostStop = (currentPreferences.selectedDestinationIds || [])
        .map((id) => allDestinations.find((d) => d.id === id))
        .filter((d): d is Destination => Boolean(d))
        .sort(
          (a, b) =>
            b.estimatedDailyCostINR.homestay_eco -
            a.estimatedDailyCostINR.homestay_eco
        )[0];

      const altId = highCostStop?.balancedAlternativeIds[0];
      const altDest = allDestinations.find((d) => d.id === altId);

      const enAlready = altDest
        ? `Your trip already uses ${TRANSPORT_METADATA.rail_bus.shortLabel} and ${STAY_TIER_METADATA.homestay_eco.shortLabel} (est. ₹${currentItinerary.budget.grandTotalINR.toLocaleString('en-IN')}). To lower daily stay costs further, you can swap ${highCostStop.name.split(' (')[0]} for ${altDest.name.split(' (')[0]} (est. ₹${altDest.estimatedDailyCostINR.homestay_eco}/day homestay).`
        : `Your trip is already set to our lowest-cost transit (Southern Railway & TNSTC buses) and Community Homestays at est. ₹${currentItinerary.budget.grandTotalINR.toLocaleString('en-IN')}.`;

      const taAlready = altDest
        ? `உங்கள் பயணம் ஏற்கனவே மிகக் குறைந்த கட்டண ரயில்/பேருந்து மற்றும் சூழல் தங்குமிடத்தில் உள்ளது (மதிப்பீடு ₹${currentItinerary.budget.grandTotalINR.toLocaleString('en-IN')}). மேலும் செலவைக் குறைக்க ${highCostStop.tamilName} இடத்திற்குப் பதிலாக ${altDest.tamilName} இடத்தை மாற்றலாம்.`
        : `உங்கள் பயணம் ஏற்கனவே மிகக் குறைந்த செலவு ரயில்/பேருந்து மற்றும் ஹோம்ஸ்டே அமைப்பில் உள்ளது (₹${currentItinerary.budget.grandTotalINR.toLocaleString('en-IN')}).`;

      const reply = isTamilSelected ? taAlready : enAlready;
      return {
        transcriptUsed: trimmed,
        detectedLanguageNote,
        intent: 'reduce_budget',
        spokenReply: stripMarkdownForSpeech(reply),
        displayAnswer: reply,
        sourceMode: 'deterministic-fallback',
        referencedDestinationIds: altDest ? [highCostStop.id, altDest.id] : [],
        proposedMutation: altDest
          ? {
              summary: `Swap ${highCostStop.name.split(' (')[0]} for lower-cost ${altDest.name.split(' (')[0]}`,
              replaceStop: { oldId: highCostStop.id, newId: altDest.id },
            }
          : undefined,
      };
    }

    const enReply = `Switching to Southern Railway & TNSTC Public Transit plus Community Homestays lowers your estimated trip cost by ₹${savedINR.toLocaleString('en-IN')} (from ₹${currentItinerary.budget.grandTotalINR.toLocaleString('en-IN')} to ₹${nextItin.budget.grandTotalINR.toLocaleString('en-IN')}) and lifts your Sustainability Score to ${nextItin.sustainability.totalScore}/100. Confirm below to apply.`;
    const taReply = `தெற்கு ரயில்வே / TNSTC பேருந்து மற்றும் உள்ளூர் ஹோம்ஸ்டேக்கு மாற்றுவதன் மூலம் உங்கள் பயணச் செலவு ₹${savedINR.toLocaleString('en-IN')} குறையும் (₹${currentItinerary.budget.grandTotalINR.toLocaleString('en-IN')} இலிருந்து ₹${nextItin.budget.grandTotalINR.toLocaleString('en-IN')}). கீழே உறுதிப்படுத்தவும்.`;

    const reply = isTamilSelected ? taReply : enReply;
    return {
      transcriptUsed: trimmed,
      detectedLanguageNote,
      intent: 'reduce_budget',
      spokenReply: stripMarkdownForSpeech(reply),
      displayAnswer: reply,
      sourceMode: 'deterministic-fallback',
      referencedDestinationIds: [],
      proposedMutation: {
        summary: `Save est. ₹${savedINR.toLocaleString('en-IN')} via Rail/TNSTC & Homestay Eco-Lodge`,
        setTransportMode: targetMode,
        setStayTier: targetStay,
        prioritizeHiddenGems: true,
      },
    };
  }

  // ===========================================================================
  // 5. CROWDED DESTINATION ALTERNATIVES (BALANCING ENGINE)
  // ===========================================================================
  if (intent === 'balance_crowds') {
    const activeIds = currentPreferences.selectedDestinationIds || [];
    const activeHighDemand = activeIds
      .map((id) => allDestinations.find((d) => d.id === id))
      .find(
        (d): d is Destination =>
          Boolean(d && d.typicalDemandLevel === 'High')
      );
    const preferredHub =
      mentioned.find((d) => d.typicalDemandLevel === 'High') || activeHighDemand;

    const recs = getDynamicBalancingRecommendations(
      preferredHub?.id,
      allDestinations
    ).slice(0, 3);
    const best = recs[0];

    const listText = recs
      .map(
        (r) =>
          `${r.alternativeDestination.name.split(' (')[0]} instead of ${r.highDemandDestination.name.split(' (')[0]} (${r.suitabilityScore}% match, ${r.distanceBetweenKm} km apart)`
      )
      .join('; ');

    const enReply = best
      ? `Our Dynamic Tourism Balancing Engine recommends quieter alternatives: ${listText}. ${best.decongestionBenefit} Confirm below to swap ${best.highDemandDestination.name.split(' (')[0]} with ${best.alternativeDestination.name.split(' (')[0]}.`
      : 'Your current itinerary already focuses on low- and moderate-demand corridors.';
    const taReply = best
      ? `நெரிசல் குறைந்த மாற்று இடங்கள்: ${recs.map((r) => `${r.highDemandDestination.tamilName} இடத்திற்குப் பதிலாக ${r.alternativeDestination.tamilName} (${r.suitabilityScore}% பொருத்தம்)`).join(', ')}. மாற்றத்தை உறுதிப்படுத்த கீழே தட்டவும்.`
      : 'உங்கள் தற்போதைய பயணம் ஏற்கனவே குறைந்த நெரிசல் கொண்ட இடங்களைக் கொண்டுள்ளது.';

    const reply = isTamilSelected ? taReply : enReply;
    return {
      transcriptUsed: trimmed,
      detectedLanguageNote,
      intent: 'balance_crowds',
      spokenReply: stripMarkdownForSpeech(reply),
      displayAnswer: reply,
      sourceMode: 'deterministic-fallback',
      weatherNote: best
        ? formatWeatherSnippet(best.alternativeDestination, weatherReportsByDestId)
        : undefined,
      referencedDestinationIds: best
        ? [best.highDemandDestination.id, best.alternativeDestination.id]
        : [],
      proposedMutation: best
        ? {
            summary: `Balance route: swap ${best.highDemandDestination.name.split(' (')[0]} → ${best.alternativeDestination.name.split(' (')[0]}`,
            replaceStop: {
              oldId: best.highDemandDestination.id,
              newId: best.alternativeDestination.id,
            },
          }
        : undefined,
    };
  }

  // ===========================================================================
  // 6. ADD DESTINATION / CHETTINAD FOOD EXPERIENCES
  // ===========================================================================
  if (intent === 'add_destination') {
    const isChettinadFood =
      /chettinad|karaikudi|saapadu|sapadu|food|culinary|cuisine|உணவு|செட்டிநாடு/i.test(
        trimmed
      );
    const target = isChettinadFood
      ? allDestinations.find((d) => d.id === 'chettinad-karaikudi') ||
        allDestinations[0]
      : mentioned[0] ||
        allDestinations.find((d) => d.id === 'chettinad-karaikudi') ||
        allDestinations[0];

    const enReply = `${target.name.split(' (')[0]} in ${target.district} District highlights ${target.localCraftOrFood}. ${target.shortTagline} Confirm below to add this experience to your active itinerary.`;
    const taReply = `${target.tamilName} (${target.district} மாவட்டம்) சிறப்பம்சம்: ${target.localCraftOrFood}. உங்கள் பயணத் திட்டத்தில் இதைச் சேர்க்க கீழே உறுதிப்படுத்தவும்.`;

    const reply = isTamilSelected ? taReply : enReply;
    return {
      transcriptUsed: trimmed,
      detectedLanguageNote,
      intent: 'add_destination',
      spokenReply: stripMarkdownForSpeech(reply),
      displayAnswer: reply,
      sourceMode: 'deterministic-fallback',
      weatherNote: formatWeatherSnippet(target, weatherReportsByDestId),
      referencedDestinationIds: [target.id],
      proposedMutation: {
        summary: `Add ${target.name.split(' (')[0]} (${target.district}) to active trip`,
        addDestinationIds: [target.id],
      },
    };
  }

  // ===========================================================================
  // 7. LIVE WEATHER CHECK
  // ===========================================================================
  if (intent === 'weather_check') {
    const target =
      mentioned[0] ||
      allDestinations.find((d) =>
        (currentPreferences.selectedDestinationIds || []).includes(d.id)
      ) ||
      allDestinations[0];
    const report = weatherReportsByDestId?.[target.id];

    if (!report) {
      const noLive = isTamilSelected
        ? `${target.tamilName} நேரடி வானிலை தரவு தற்போது ஏற்றப்படவில்லை. வானிலை 3D பக்கத்தில் நேரடி Open-Meteo தகவலைப் புதுப்பிக்கலாம்.`
        : `Live Open-Meteo weather telemetry for ${target.name.split(' (')[0]} is not loaded right now. Open the Weather 3D view or refresh telemetry to inspect live forecast conditions.`;
      return {
        transcriptUsed: trimmed,
        detectedLanguageNote,
        intent: 'weather_check',
        spokenReply: stripMarkdownForSpeech(noLive),
        displayAnswer: noLive,
        sourceMode: 'deterministic-fallback',
        referencedDestinationIds: [target.id],
        proposedMutation: {
          summary: `Open Weather 3D view for ${target.name.split(' (')[0]}`,
          targetPage: 'weather',
        },
      };
    }

    const { current, travelAssessment } = report;
    const alt = travelAssessment.suggestedAlternatives[0];
    const enWeather = `${target.name.split(' (')[0]} currently has ${Math.round(current.temperatureC)}°C (${current.conditionLabel}), humidity ${current.humidityPercent}%, wind ${Math.round(current.windSpeedKmh)} km/h, and ${current.precipitationProbabilityPercent}% rain probability via Open-Meteo. ${travelAssessment.summary}${alt ? ` Calmer nearby option: ${alt.destinationName.split(' (')[0]} (${Math.round(alt.temperatureC)}°C, ${alt.conditionLabel}).` : ''}`;
    const taWeather = `${target.tamilName} நேரடி வானிலை (Open-Meteo): ${Math.round(current.temperatureC)}°C, ஈரப்பதம் ${current.humidityPercent}%, காற்று ${Math.round(current.windSpeedKmh)} km/h, மழை வாய்ப்பு ${current.precipitationProbabilityPercent}%. ${travelAssessment.summary}`;

    const reply = isTamilSelected ? taWeather : enWeather;
    return {
      transcriptUsed: trimmed,
      detectedLanguageNote,
      intent: 'weather_check',
      spokenReply: stripMarkdownForSpeech(reply),
      displayAnswer: reply,
      sourceMode: 'deterministic-fallback',
      weatherNote: formatWeatherSnippet(target, weatherReportsByDestId),
      referencedDestinationIds: alt ? [target.id, alt.destinationId] : [target.id],
      proposedMutation:
        travelAssessment.status === 'advisory' && alt
          ? {
              summary: `Weather backup: swap ${target.name.split(' (')[0]} → ${alt.destinationName.split(' (')[0]}`,
              replaceStop: { oldId: target.id, newId: alt.destinationId },
            }
          : undefined,
    };
  }

  // ===========================================================================
  // 8. GENERAL / CATALOG MATCH
  // ===========================================================================
  const dest = mentioned[0];
  if (dest) {
    const enDest = `${dest.name} (${dest.district} District): ${dest.shortTagline} Best season: ${dest.bestSeason}. Nearest railhead: ${dest.nearestRailhead}. Local craft & food: ${dest.localCraftOrFood}.`;
    const taDest = `${dest.tamilName} (${dest.district} மாவட்டம்): ${dest.shortTagline} சிறந்த காலம்: ${dest.bestSeason}. அருகிலுள்ள ரயில் நிலையம்: ${dest.nearestRailhead}. உள்ளூர் சிறப்பு: ${dest.localCraftOrFood}.`;
    const reply = isTamilSelected ? taDest : enDest;
    return {
      transcriptUsed: trimmed,
      detectedLanguageNote,
      intent: 'general_qa',
      spokenReply: stripMarkdownForSpeech(reply),
      displayAnswer: reply,
      sourceMode: 'deterministic-fallback',
      weatherNote: formatWeatherSnippet(dest, weatherReportsByDestId),
      referencedDestinationIds: [dest.id],
      proposedMutation: {
        summary: `Add ${dest.name.split(' (')[0]} to itinerary`,
        addDestinationIds: [dest.id],
      },
    };
  }

  const enFallback = `I can help plan Tamil Nadu trips in Tamil, Tanglish, or any of our 11 supported languages. Try asking: "Plan a 3-day Madurai trip", "Find hidden gems near Ooty", "Reduce my trip budget", "Add Chettinad food experiences", or "Explain the history of Meenakshi Amman Temple".`;
  const taFallback = `தமிழ், ஆங்கிலம் அல்லது தமிழ்-ஆங்கிலம் கலந்த பேச்சில் உங்கள் பயணக் கேள்விகளைக் கேட்கலாம். உதாரணமாக: "மதுரை 3 நாள் பயணம் திட்டமிடு", "ஊட்டி அருகே மறைந்திருக்கும் இடங்கள்", "பட்ஜெட்டை குறை", அல்லது "மீனாட்சி அம்மன் கோவில் வரலாறு".`;

  const reply = isTamilSelected ? taFallback : enFallback;
  return {
    transcriptUsed: trimmed,
    detectedLanguageNote,
    intent: 'general_qa',
    spokenReply: stripMarkdownForSpeech(reply),
    displayAnswer: reply,
    sourceMode: 'deterministic-fallback',
    referencedDestinationIds: [],
  };
}
