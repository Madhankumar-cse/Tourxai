import assert from 'node:assert/strict';
import test from 'node:test';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import {
  buildWeatherTravelAssessment,
  decodeWmoWeatherCode,
  evaluateThresholdWeatherAlerts,
  extractTamilNaduDistrictsFromText,
  getItineraryDayWeatherGuidance,
  parseNdmaSachetCapRss,
  parseOpenMeteoSingleLocation,
} from '../../src/domain/weather-intelligence';
import {
  CurrentWeatherMetrics,
  DailyForecastPoint,
  DestinationWeatherReport,
  ItineraryDayStop,
} from '../../src/types/tourism';

function makeCurrent(
  overrides: Partial<CurrentWeatherMetrics> = {}
): CurrentWeatherMetrics {
  return {
    temperatureC: 29,
    feelsLikeC: 31,
    humidityPercent: 62,
    windSpeedKmh: 12,
    windGustsKmh: 20,
    precipitationMm: 0,
    rainMm: 0,
    cloudCoverPercent: 25,
    precipitationProbabilityPercent: 10,
    weatherCode: 1,
    conditionKind: 'partly_cloudy',
    conditionLabel: 'Mostly Clear',
    isDay: true,
    sunriseIso: '2026-11-14T06:04',
    sunsetIso: '2026-11-14T17:48',
    observedAtIso: '2026-11-14T10:00:00Z',
    ...overrides,
  };
}

function makeDaily(
  overrides: Partial<DailyForecastPoint> = {}
): DailyForecastPoint {
  return {
    date: '2026-11-14',
    weatherCode: 1,
    conditionKind: 'partly_cloudy',
    conditionLabel: 'Mostly Clear',
    tempMaxC: 31,
    tempMinC: 23,
    precipitationSumMm: 0,
    rainProbabilityMaxPercent: 15,
    windSpeedMaxKmh: 15,
    windGustsMaxKmh: 24,
    sunriseIso: '2026-11-14T06:04',
    sunsetIso: '2026-11-14T17:48',
    ...overrides,
  };
}

test('decodeWmoWeatherCode classifies thunderstorm, heavy rain, fog, extreme heat, and clear sky accurately', () => {
  const storm = decodeWmoWeatherCode(95, 25, 27, 22, 46);
  assert.equal(storm.conditionKind, 'thunderstorm');
  assert.equal(storm.isStormy, true);
  assert.equal(storm.isRainy, true);

  const rain = decodeWmoWeatherCode(65, 23, 24, 18, 30);
  assert.equal(rain.conditionKind, 'heavy_rain');
  assert.equal(rain.isRainy, true);

  const fog = decodeWmoWeatherCode(45, 14, 14, 6, 10);
  assert.equal(fog.conditionKind, 'fog');
  assert.equal(fog.isFoggy, true);

  const heat = decodeWmoWeatherCode(0, 38, 41, 10, 15);
  assert.equal(heat.conditionKind, 'extreme_heat');
  assert.equal(heat.isHot, true);

  const clear = decodeWmoWeatherCode(0, 26, 27, 9, 14);
  assert.equal(clear.conditionKind, 'clear');
});

test('parseNdmaSachetCapRss extracts Tamil Nadu district matches, authority, and timestamp accurately', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0">
    <channel>
      <item>
        <title>Light To Moderate Rain with Thunderstorm and Lightning is very likely over Chengalpattu, Kanniyakumari, The Nilgiris in next 3 hours.</title>
        <description>Issued by IMD Chennai for coastal and western ghat districts.</description>
        <author>controlroom@ndma.gov.in (IMD Chennai)</author>
        <pubDate>Sat, 14 Nov 2026 09:30:00 +0530</pubDate>
        <link>https://sachet.ndma.gov.in/cap_public_website/FetchWarning?id=123</link>
        <guid>tn-alert-001</guid>
      </item>
      <item>
        <title>Dry weather expected over Rajasthan.</title>
        <author>IMD Jaipur</author>
        <pubDate>Sat, 14 Nov 2026 09:00:00 +0530</pubDate>
      </item>
    </channel>
  </rss>`;

  const districts = extractTamilNaduDistrictsFromText(
    'Chengalpattu, Kanniyakumari, The Nilgiris'
  );
  assert.ok(districts.includes('Chengalpattu'));
  assert.ok(districts.includes('Kanyakumari'));
  assert.ok(districts.includes('The Nilgiris'));

  const alerts = parseNdmaSachetCapRss(sampleXml, TAMIL_NADU_DESTINATIONS);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].isOfficialBulletin, true);
  assert.equal(alerts[0].authority, 'IMD Chennai · NDMA SACHET');
  assert.equal(alerts[0].category, 'thunderstorm');
  assert.ok(alerts[0].affectedDestinationIds.includes('mamallapuram'));
  assert.ok(alerts[0].affectedDestinationIds.includes('kanyakumari'));
  assert.ok(alerts[0].affectedDestinationIds.includes('ooty-udhagamandalam'));
  assert.ok(!Number.isNaN(Date.parse(alerts[0].issuedAtIso)));
});

test('evaluateThresholdWeatherAlerts marks derived threshold advisories explicitly as non-official', () => {
  const ooty = TAMIL_NADU_DESTINATIONS.find((d) =>
    d.id.includes('ooty')
  )!;
  assert.ok(ooty);

  const cur = makeCurrent({
    temperatureC: 15,
    feelsLikeC: 14,
    humidityPercent: 95,
    windSpeedKmh: 28,
    windGustsKmh: 52,
    rainMm: 14,
    cloudCoverPercent: 96,
    weatherCode: 95,
    conditionKind: 'thunderstorm',
    conditionLabel: 'Thunderstorm',
  });
  const daily = [
    makeDaily({
      weatherCode: 95,
      conditionKind: 'thunderstorm',
      precipitationSumMm: 38,
      rainProbabilityMaxPercent: 90,
      windGustsMaxKmh: 56,
    }),
  ];

  const alerts = evaluateThresholdWeatherAlerts(ooty, cur, daily);
  assert.ok(alerts.length >= 3);
  for (const al of alerts) {
    assert.equal(al.isOfficialBulletin, false);
    assert.ok(al.authority.includes('Open-Meteo'));
  }
});

test('buildWeatherTravelAssessment recommends cooler or drier Tamil Nadu alternatives grounded in peer telemetry', () => {
  const madurai = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'madurai')!;
  const kodaikanal = TAMIL_NADU_DESTINATIONS.find((d) =>
    d.id.includes('kodaikanal')
  )!;
  const chettinad = TAMIL_NADU_DESTINATIONS.find((d) =>
    d.id.includes('chettinad')
  )!;

  const hotMaduraiCurrent = makeCurrent({
    temperatureC: 39,
    feelsLikeC: 42,
    weatherCode: 0,
    conditionKind: 'extreme_heat',
    conditionLabel: 'High Heat Advisory',
  });
  const hotMaduraiDaily = [makeDaily({ tempMaxC: 41 })];

  const peerMap: Record<
    string,
    { current: CurrentWeatherMetrics; dailyForecast: DailyForecastPoint[] }
  > = {
    [kodaikanal.id]: {
      current: makeCurrent({
        temperatureC: 19,
        feelsLikeC: 19,
        conditionKind: 'partly_cloudy',
        conditionLabel: 'Mostly Clear',
      }),
      dailyForecast: [makeDaily({ tempMaxC: 21, tempMinC: 13 })],
    },
    [chettinad.id]: {
      current: makeCurrent({
        temperatureC: 32,
        feelsLikeC: 34,
        conditionKind: 'partly_cloudy',
        conditionLabel: 'Mostly Clear',
      }),
      dailyForecast: [makeDaily({ tempMaxC: 34 })],
    },
  };

  const alerts = evaluateThresholdWeatherAlerts(
    madurai,
    hotMaduraiCurrent,
    hotMaduraiDaily
  );
  const assessment = buildWeatherTravelAssessment(
    madurai,
    hotMaduraiCurrent,
    hotMaduraiDaily,
    alerts,
    peerMap,
    [madurai, kodaikanal, chettinad]
  );

  assert.equal(assessment.status, 'caution');
  assert.ok(assessment.concerns.length > 0);
  assert.ok(assessment.suggestedAlternatives.length >= 1);
  assert.equal(assessment.suggestedAlternatives[0].destinationId, kodaikanal.id);
  assert.ok(assessment.fallbackActivities.length > 0);
});

test('getItineraryDayWeatherGuidance aligns forecast index with itinerary stop and returns indoor backup options on stormy days', () => {
  const thanjavur = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'thanjavur')!;
  const dayStop: ItineraryDayStop = {
    destinationId: thanjavur.id,
    destinationName: thanjavur.name,
    district: thanjavur.district,
    category: thanjavur.category,
    isHiddenGem: thanjavur.isHiddenGem,
    typicalDemandLevel: thanjavur.typicalDemandLevel,
    morningActivity: 'Brihadeeswarar courtyard walk',
    afternoonActivity: 'Bronze gallery',
    eveningAndCulinary: 'Thanjavur degree coffee',
    localArtisanHighlight: thanjavur.localCraftOrFood,
    legDistanceKm: 120,
    estimatedDayCostPerPersonINR: 2500,
  };

  const report: DestinationWeatherReport = {
    destinationId: thanjavur.id,
    destinationName: thanjavur.name,
    district: thanjavur.district,
    elevationMeters: 57,
    providerName: 'Open-Meteo Forecast API',
    providerUrl: 'https://open-meteo.com/',
    fetchedAtIso: '2026-11-14T10:00:00Z',
    isCached: false,
    current: makeCurrent(),
    dailyForecast: [
      makeDaily({ date: '2026-11-14' }),
      makeDaily({
        date: '2026-11-15',
        weatherCode: 65,
        conditionKind: 'heavy_rain',
        conditionLabel: 'Heavy Rain',
        precipitationSumMm: 32,
        rainProbabilityMaxPercent: 85,
      }),
    ],
    alerts: [],
    travelAssessment: {
      status: 'favorable',
      summary: 'Good today',
      concerns: [],
      recommendedActivities: ['Visit palace museum'],
      fallbackActivities: ['Explore Maratha Durbar Hall indoors'],
      suggestedAlternatives: [
        {
          destinationId: 'chettinad-karaikudi',
          destinationName: 'Chettinad (Karaikudi)',
          district: 'Sivaganga',
          reason: 'Dry skies nearby',
          temperatureC: 29,
          conditionLabel: 'Clear Skies',
          distanceKm: 95,
        },
      ],
    },
  };

  const day2Guidance = getItineraryDayWeatherGuidance(
    dayStop,
    thanjavur,
    report,
    1
  );
  assert.ok(day2Guidance);
  assert.equal(day2Guidance.forecastDate, '2026-11-15');
  assert.equal(day2Guidance.suitability, 'advisory');
  assert.equal(day2Guidance.rainProbabilityPercent, 85);
  assert.ok(day2Guidance.indoorFallbackSuggestion.length > 10);
  assert.equal(day2Guidance.bestAlternative?.destinationId, 'chettinad-karaikudi');
});

test('parseOpenMeteoSingleLocation sanitizes null, NaN, negative, and missing-array telemetry values', () => {
  const malformedPayload = {
    elevation: 'not-a-number',
    current: {
      time: '',
      temperature_2m: null,
      relative_humidity_2m: 145,
      apparent_temperature: Number.NaN,
      is_day: 0,
      precipitation: -12,
      rain: 'bad',
      weather_code: 999,
      cloud_cover: -5,
      wind_speed_10m: null,
      wind_gusts_10m: 5,
    },
    daily: {
      time: ['2026-11-16', 123, 'invalid-date'],
      weather_code: ['NaN'],
      temperature_2m_max: [null],
      temperature_2m_min: [40],
      precipitation_sum: [-8],
      precipitation_probability_max: [180],
      wind_speed_10m_max: [20],
      wind_gusts_10m_max: [10],
    },
  };

  const parsed = parseOpenMeteoSingleLocation(
    malformedPayload,
    '2026-11-16T08:00:00Z'
  );

  assert.equal(parsed.elevationMeters, null);
  assert.equal(parsed.current.temperatureC, 28);
  assert.equal(parsed.current.feelsLikeC, 28);
  assert.equal(parsed.current.humidityPercent, 100);
  assert.equal(parsed.current.precipitationMm, 0);
  assert.equal(parsed.current.rainMm, 0);
  assert.equal(parsed.current.cloudCoverPercent, 0);
  assert.equal(parsed.current.windSpeedKmh, 10);
  assert.equal(parsed.current.windGustsKmh, 10);
  assert.equal(parsed.current.isDay, false);
  assert.equal(parsed.current.observedAtIso, '2026-11-16T08:00:00Z');
  assert.equal(parsed.dailyForecast.length, 1);
  assert.equal(parsed.dailyForecast[0].tempMinC <= parsed.dailyForecast[0].tempMaxC, true);
  assert.equal(parsed.dailyForecast[0].precipitationSumMm, 0);
  assert.equal(parsed.dailyForecast[0].rainProbabilityMaxPercent, 100);
  assert.equal(parsed.dailyForecast[0].windGustsMaxKmh, 20);
});

test('parseNdmaSachetCapRss handles empty or non-RSS payloads cleanly without false positives', () => {
  assert.deepEqual(parseNdmaSachetCapRss('', TAMIL_NADU_DESTINATIONS), []);
  assert.deepEqual(
    parseNdmaSachetCapRss('<html><body>503 Service Unavailable</body></html>', TAMIL_NADU_DESTINATIONS),
    []
  );
});
