import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyVoiceMutationToPreferences,
  detectSpeechMixedNote,
  evaluateDeterministicVoiceCommand,
  previewVoiceMutationImpact,
  stripMarkdownForSpeech,
} from '../../src/domain/voice-intelligence';
import { getVoiceStrings } from '../../src/i18n/voiceTranslations';
import { SUPPORTED_LANGUAGES } from '../../src/i18n/translations';
import {
  DestinationCategory,
  DestinationWeatherReport,
  TripPreferences,
} from '../../src/types/tourism';

function makeBasePreferences(
  overrides: Partial<TripPreferences> = {}
): TripPreferences {
  return {
    startingCity: 'Chennai',
    durationDays: 4,
    travelersCount: 2,
    totalBudgetINR: 36000,
    transportMode: 'private_sedan',
    stayTier: 'comfort_hotel',
    selectedCategories: [
      DestinationCategory.HERITAGE,
      DestinationCategory.HILL_FOREST,
    ],
    prioritizeHiddenGems: false,
    enableDynamicBalancing: true,
    pacePreference: 'balanced',
    selectedDestinationIds: ['ooty-udhagamandalam', 'mamallapuram'],
    ...overrides,
  };
}

test('English command: Plan a 3-day Madurai trip creates structured non-mutating proposal', () => {
  const prefs = makeBasePreferences();
  const snapshot = JSON.stringify(prefs);

  const res = evaluateDeterministicVoiceCommand({
    utterance: 'Plan a 3-day Madurai trip.',
    currentPreferences: prefs,
    languageCode: 'en',
  });

  // Confirmation safety: original preferences object is never mutated
  assert.equal(JSON.stringify(prefs), snapshot);
  assert.equal(res.intent, 'plan_trip');
  assert.ok(res.referencedDestinationIds.includes('madurai'));
  assert.ok(res.proposedMutation);
  assert.equal(res.proposedMutation.durationDays, 3);
  assert.equal(res.proposedMutation.startingCity, 'Madurai');
  assert.ok(res.proposedMutation.setDestinationIds?.includes('madurai'));
});

test('English & Tanglish commands: Find hidden gems near Ooty locates closest Nilgiri/Kongu gems', () => {
  const prefs = makeBasePreferences();

  const enRes = evaluateDeterministicVoiceCommand({
    utterance: 'Find hidden gems near Ooty.',
    currentPreferences: prefs,
    languageCode: 'en',
  });

  assert.equal(enRes.intent, 'find_hidden_gems');
  assert.ok(enRes.referencedDestinationIds.includes('kotagiri-catherine-falls'));
  assert.ok(
    enRes.proposedMutation?.addDestinationIds?.includes(
      'kotagiri-catherine-falls'
    )
  );

  const tanglishRes = evaluateDeterministicVoiceCommand({
    utterance: 'Ooty pakkam hidden gems sollunga',
    currentPreferences: prefs,
    languageCode: 'ta',
  });

  assert.equal(tanglishRes.intent, 'find_hidden_gems');
  assert.match(tanglishRes.detectedLanguageNote, /Tanglish/i);
  assert.ok(
    tanglishRes.referencedDestinationIds.includes('kotagiri-catherine-falls')
  );
});

test('Budget optimization command proposes Rail/TNSTC + Homestay with verified positive savings', () => {
  const prefs = makeBasePreferences({
    transportMode: 'suv_self_drive',
    stayTier: 'heritage_boutique',
  });

  const res = evaluateDeterministicVoiceCommand({
    utterance: 'Reduce my trip budget.',
    currentPreferences: prefs,
    languageCode: 'en',
  });

  assert.equal(res.intent, 'reduce_budget');
  assert.ok(res.proposedMutation);
  assert.equal(res.proposedMutation.setTransportMode, 'rail_bus');
  assert.equal(res.proposedMutation.setStayTier, 'homestay_eco');

  const impact = previewVoiceMutationImpact(prefs, res.proposedMutation);
  assert.ok(impact.costDeltaINR < 0);
  assert.ok(impact.ecoDelta > 0);
});

test('Crowded destination balancing command suggests verified low-demand swaps', () => {
  const prefs = makeBasePreferences({
    selectedDestinationIds: ['ooty-udhagamandalam', 'thanjavur'],
  });

  const res = evaluateDeterministicVoiceCommand({
    utterance: 'Suggest alternatives to crowded destinations.',
    currentPreferences: prefs,
    languageCode: 'en',
  });

  assert.equal(res.intent, 'balance_crowds');
  assert.ok(res.proposedMutation?.replaceStop);
  assert.equal(res.proposedMutation.replaceStop.oldId, 'ooty-udhagamandalam');
});

test('Add Chettinad food experiences targets chettinad-karaikudi cleanly', () => {
  const prefs = makeBasePreferences();
  const res = evaluateDeterministicVoiceCommand({
    utterance: 'Add Chettinad food experiences.',
    currentPreferences: prefs,
    languageCode: 'en',
  });

  assert.equal(res.intent, 'add_destination');
  assert.ok(res.proposedMutation?.addDestinationIds?.includes('chettinad-karaikudi'));

  const applied = applyVoiceMutationToPreferences(prefs, res.proposedMutation!);
  assert.ok(applied.selectedDestinationIds?.includes('chettinad-karaikudi'));
  assert.ok(!prefs.selectedDestinationIds?.includes('chettinad-karaikudi'));
});

test('Explain the history of Meenakshi Amman Temple cites verified Madurai & Keeladi records', () => {
  const prefs = makeBasePreferences();
  const res = evaluateDeterministicVoiceCommand({
    utterance: 'Explain the history of Meenakshi Amman Temple.',
    currentPreferences: prefs,
    languageCode: 'en',
  });

  assert.equal(res.intent, 'heritage_story');
  assert.ok(res.referencedDestinationIds.includes('madurai'));
  assert.match(res.displayAnswer, /580 BCE|Vaigai|Meenakshi/i);
  assert.equal(res.proposedMutation, undefined);
});

test('Tamil Unicode commands are accurately understood and answered in Tamil', () => {
  const prefs = makeBasePreferences();

  const maduraiTa = evaluateDeterministicVoiceCommand({
    utterance: 'மதுரை 3 நாள் பயணம் திட்டமிடு',
    currentPreferences: prefs,
    languageCode: 'ta',
  });
  assert.equal(maduraiTa.intent, 'plan_trip');
  assert.ok(maduraiTa.proposedMutation?.durationDays === 3);
  assert.match(maduraiTa.displayAnswer, /[\u0B80-\u0BFF]/);

  const budgetTa = evaluateDeterministicVoiceCommand({
    utterance: 'பட்ஜெட்டை குறைக்கவும்',
    currentPreferences: prefs,
    languageCode: 'ta',
  });
  assert.equal(budgetTa.intent, 'reduce_budget');
  assert.match(budgetTa.displayAnswer, /[\u0B80-\u0BFF]/);

  const historyTa = evaluateDeterministicVoiceCommand({
    utterance: 'மீனாட்சி அம்மன் கோவில் வரலாறு',
    currentPreferences: prefs,
    languageCode: 'ta',
  });
  assert.equal(historyTa.intent, 'heritage_story');
  assert.ok(historyTa.referencedDestinationIds.includes('madurai'));
});

test('Weather check never fabricates live data when telemetry is missing and uses real metrics when present', () => {
  const prefs = makeBasePreferences();

  const offlineRes = evaluateDeterministicVoiceCommand({
    utterance: 'What is the weather in Ooty?',
    currentPreferences: prefs,
    languageCode: 'en',
  });
  assert.equal(offlineRes.intent, 'weather_check');
  assert.match(offlineRes.displayAnswer, /not loaded|refresh/i);

  const liveWeatherStub: Record<string, DestinationWeatherReport> = {
    'ooty-udhagamandalam': {
      destinationId: 'ooty-udhagamandalam',
      destinationName: 'Ooty (Udhagamandalam)',
      district: 'The Nilgiris',
      elevationMeters: 2240,
      providerName: 'Open-Meteo Forecast API',
      providerUrl: 'https://open-meteo.com/',
      fetchedAtIso: '2026-11-14T10:00:00Z',
      isCached: false,
      current: {
        temperatureC: 16,
        feelsLikeC: 15,
        humidityPercent: 84,
        windSpeedKmh: 11,
        windGustsKmh: 19,
        precipitationMm: 0.4,
        rainMm: 0.4,
        cloudCoverPercent: 75,
        precipitationProbabilityPercent: 45,
        weatherCode: 61,
        conditionKind: 'rain',
        conditionLabel: 'Light Rain',
        isDay: true,
        sunriseIso: '2026-11-14T06:15',
        sunsetIso: '2026-11-14T18:02',
        observedAtIso: '2026-11-14T10:00:00Z',
      },
      dailyForecast: [],
      alerts: [],
      travelAssessment: {
        status: 'caution',
        summary: 'Cool misty drizzle in the Nilgiris; pack rain gear.',
        concerns: [],
        recommendedActivities: [],
        fallbackActivities: [],
        suggestedAlternatives: [],
      },
    },
  };

  const liveRes = evaluateDeterministicVoiceCommand({
    utterance: 'What is the weather in Ooty?',
    currentPreferences: prefs,
    languageCode: 'en',
    weatherReportsByDestId: liveWeatherStub,
  });
  assert.match(liveRes.displayAnswer, /16°C/);
  assert.match(liveRes.displayAnswer, /45%/);
});

test('Speech hygiene & 11-language voice translation support', () => {
  assert.equal(
    stripMarkdownForSpeech('**Madurai** is *historic* with [Keeladi](https://example.com).'),
    'Madurai is historic with Keeladi.'
  );
  assert.match(
    detectSpeechMixedNote('Madurai 3 days trip plan pannu'),
    /Tanglish/i
  );

  for (const lang of SUPPORTED_LANGUAGES) {
    const strings = getVoiceStrings(lang.code);
    assert.ok(strings.navVoice.length > 0);
    assert.ok(strings.micReadyButton.length > 0);
    assert.ok(strings.sampleCommands.length >= 6);
  }
});

test('Tanglish spoken day phrasing and invalid mutation destination IDs are handled safely', () => {
  const prefs = makeBasePreferences();
  const tanglishTrip = evaluateDeterministicVoiceCommand({
    utterance: 'Madurai 4 naal trip plan pannu',
    currentPreferences: prefs,
    languageCode: 'ta',
  });
  assert.equal(tanglishTrip.intent, 'plan_trip');
  assert.equal(tanglishTrip.proposedMutation?.durationDays, 4);
  assert.ok(tanglishTrip.referencedDestinationIds.includes('madurai'));

  const mutated = applyVoiceMutationToPreferences(prefs, {
    summary: 'Attempt invalid ID injection',
    addDestinationIds: ['non-existent-stop', 'thanjavur'],
  });
  assert.equal(mutated.selectedDestinationIds?.includes('non-existent-stop'), false);
  assert.equal(mutated.selectedDestinationIds?.includes('thanjavur'), true);
});
