import { calculateRoadDistanceKm } from './route-calculator';
import {
  CurrentWeatherMetrics,
  DailyForecastPoint,
  Destination,
  DestinationCategory,
  DestinationWeatherReport,
  ItineraryDayStop,
  WeatherAlertItem,
  WeatherAlternativeSuggestion,
  WeatherConditionKind,
  WeatherTravelAssessment,
} from '../types/tourism';

export interface DecodedWeatherCode {
  conditionKind: WeatherConditionKind;
  conditionLabel: string;
  isRainy: boolean;
  isStormy: boolean;
  isFoggy: boolean;
  isHot: boolean;
}

/**
 * Decodes WMO 4677 meteorological weather codes returned by Open-Meteo,
 * combining measured heat index and wind gusts for accurate travel condition labels.
 */
export function decodeWmoWeatherCode(
  code: number,
  temperatureC = 28,
  apparentTemperatureC = temperatureC,
  windSpeedKmh = 10,
  windGustsKmh = 18
): DecodedWeatherCode {
  const isHot = apparentTemperatureC >= 38 || temperatureC >= 37.5;

  if (code === 95 || code === 96 || code === 99) {
    return {
      conditionKind: 'thunderstorm',
      conditionLabel:
        code >= 96 ? 'Thunderstorm with Hail Risk' : 'Thunderstorm',
      isRainy: true,
      isStormy: true,
      isFoggy: false,
      isHot: false,
    };
  }

  if (code === 65 || code === 82 || code === 67) {
    return {
      conditionKind: 'heavy_rain',
      conditionLabel: code === 82 ? 'Violent Rain Showers' : 'Heavy Rain',
      isRainy: true,
      isStormy: false,
      isFoggy: false,
      isHot: false,
    };
  }

  if (
    code === 61 ||
    code === 63 ||
    code === 80 ||
    code === 81 ||
    code === 66
  ) {
    return {
      conditionKind: 'rain',
      conditionLabel:
        code === 63 ? 'Moderate Rain' : code >= 80 ? 'Rain Showers' : 'Light Rain',
      isRainy: true,
      isStormy: false,
      isFoggy: false,
      isHot: false,
    };
  }

  if (code === 51 || code === 53 || code === 55 || code === 56 || code === 57) {
    return {
      conditionKind: 'drizzle',
      conditionLabel: code === 55 ? 'Dense Drizzle' : 'Drizzle',
      isRainy: true,
      isStormy: false,
      isFoggy: false,
      isHot: false,
    };
  }

  if (code === 45 || code === 48) {
    return {
      conditionKind: 'fog',
      conditionLabel: code === 48 ? 'Dense Mist & Fog' : 'Fog & Mist',
      isRainy: false,
      isStormy: false,
      isFoggy: true,
      isHot: false,
    };
  }

  if (windGustsKmh >= 48 || windSpeedKmh >= 36) {
    return {
      conditionKind: 'high_wind',
      conditionLabel: 'Strong Breezes & Gusts',
      isRainy: false,
      isStormy: false,
      isFoggy: false,
      isHot,
    };
  }

  if (isHot && (code === 0 || code === 1 || code === 2)) {
    return {
      conditionKind: 'extreme_heat',
      conditionLabel: 'High Heat Advisory',
      isRainy: false,
      isStormy: false,
      isFoggy: false,
      isHot: true,
    };
  }

  if (code === 3) {
    return {
      conditionKind: 'cloudy',
      conditionLabel: 'Overcast Skies',
      isRainy: false,
      isStormy: false,
      isFoggy: false,
      isHot: false,
    };
  }

  if (code === 1 || code === 2) {
    return {
      conditionKind: 'partly_cloudy',
      conditionLabel: code === 1 ? 'Mostly Clear' : 'Partly Cloudy',
      isRainy: false,
      isStormy: false,
      isFoggy: false,
      isHot: false,
    };
  }

  return {
    conditionKind: 'clear',
    conditionLabel: 'Clear Skies',
    isRainy: false,
    isStormy: false,
    isFoggy: false,
    isHot: false,
  };
}

export interface OpenMeteoRawLocationPayload {
  elevation?: unknown;
  current?: {
    time?: unknown;
    temperature_2m?: unknown;
    relative_humidity_2m?: unknown;
    apparent_temperature?: unknown;
    is_day?: unknown;
    precipitation?: unknown;
    rain?: unknown;
    weather_code?: unknown;
    cloud_cover?: unknown;
    wind_speed_10m?: unknown;
    wind_gusts_10m?: unknown;
  };
  daily?: {
    time?: unknown;
    weather_code?: unknown;
    temperature_2m_max?: unknown;
    temperature_2m_min?: unknown;
    sunrise?: unknown;
    sunset?: unknown;
    precipitation_sum?: unknown;
    precipitation_probability_max?: unknown;
    wind_speed_10m_max?: unknown;
    wind_gusts_10m_max?: unknown;
  };
}

function sanitizeWeatherNumber(
  raw: unknown,
  fallback: number,
  min = -40,
  max = 200
): number {
  if (typeof raw !== 'number' && typeof raw !== 'string') return fallback;
  if (typeof raw === 'string' && !raw.trim()) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeWeatherInt(
  raw: unknown,
  fallback: number,
  min = 0,
  max = 99
): number {
  return Math.round(sanitizeWeatherNumber(raw, fallback, min, max));
}

/**
 * Parses and bounds-validates a single Open-Meteo location payload,
 * guarding against null, NaN, missing arrays, or out-of-range telemetry values.
 */
export function parseOpenMeteoSingleLocation(
  raw: OpenMeteoRawLocationPayload | null | undefined,
  fetchedAtIso: string
): {
  elevationMeters: number | null;
  current: CurrentWeatherMetrics;
  dailyForecast: DailyForecastPoint[];
} {
  const safeRaw = raw && typeof raw === 'object' ? raw : {};
  const cur = safeRaw.current && typeof safeRaw.current === 'object' ? safeRaw.current : {};
  const daily = safeRaw.daily && typeof safeRaw.daily === 'object' ? safeRaw.daily : {};

  const dailyTimes = Array.isArray(daily.time)
    ? daily.time.filter((t): t is string => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}/.test(t))
    : [];

  const getDailyItem = (arr: unknown, idx: number): unknown =>
    Array.isArray(arr) ? arr[idx] : undefined;

  const dailyForecast: DailyForecastPoint[] = dailyTimes.map((dateStr, i) => {
    const dCode = sanitizeWeatherInt(getDailyItem(daily.weather_code, i), 0, 0, 99);
    const tMax = sanitizeWeatherNumber(getDailyItem(daily.temperature_2m_max, i), 30, -10, 55);
    const tMinRaw = sanitizeWeatherNumber(getDailyItem(daily.temperature_2m_min, i), 22, -15, 50);
    const tMin = Math.min(tMax, tMinRaw);
    const wMax = sanitizeWeatherNumber(getDailyItem(daily.wind_speed_10m_max, i), 12, 0, 260);
    const gMax = Math.max(
      wMax,
      sanitizeWeatherNumber(getDailyItem(daily.wind_gusts_10m_max, i), wMax, 0, 320)
    );
    const decoded = decodeWmoWeatherCode(dCode, tMax, tMax, wMax, gMax);
    const sr = getDailyItem(daily.sunrise, i);
    const ss = getDailyItem(daily.sunset, i);
    return {
      date: dateStr,
      weatherCode: dCode,
      conditionKind: decoded.conditionKind,
      conditionLabel: decoded.conditionLabel,
      tempMaxC: tMax,
      tempMinC: tMin,
      precipitationSumMm: sanitizeWeatherNumber(
        getDailyItem(daily.precipitation_sum, i),
        0,
        0,
        1500
      ),
      rainProbabilityMaxPercent: sanitizeWeatherInt(
        getDailyItem(daily.precipitation_probability_max, i),
        0,
        0,
        100
      ),
      windSpeedMaxKmh: wMax,
      windGustsMaxKmh: gMax,
      sunriseIso: typeof sr === 'string' && sr.trim() ? sr : `${dateStr}T06:00`,
      sunsetIso: typeof ss === 'string' && ss.trim() ? ss : `${dateStr}T18:15`,
    };
  });

  const tempC = sanitizeWeatherNumber(cur.temperature_2m, 28, -10, 55);
  const feelsC = sanitizeWeatherNumber(cur.apparent_temperature, tempC, -15, 62);
  const windSpeed = sanitizeWeatherNumber(cur.wind_speed_10m, 10, 0, 260);
  const windGusts = Math.max(
    windSpeed,
    sanitizeWeatherNumber(cur.wind_gusts_10m, windSpeed, 0, 320)
  );
  const code = sanitizeWeatherInt(cur.weather_code, 0, 0, 99);
  const decodedCur = decodeWmoWeatherCode(code, tempC, feelsC, windSpeed, windGusts);

  const observedAtIso =
    typeof cur.time === 'string' && cur.time.trim() ? cur.time : fetchedAtIso;

  const current: CurrentWeatherMetrics = {
    temperatureC: tempC,
    feelsLikeC: feelsC,
    humidityPercent: sanitizeWeatherInt(cur.relative_humidity_2m, 60, 0, 100),
    windSpeedKmh: windSpeed,
    windGustsKmh: windGusts,
    precipitationMm: sanitizeWeatherNumber(cur.precipitation, 0, 0, 500),
    rainMm: sanitizeWeatherNumber(cur.rain, 0, 0, 500),
    cloudCoverPercent: sanitizeWeatherInt(cur.cloud_cover, 20, 0, 100),
    precipitationProbabilityPercent:
      dailyForecast[0]?.rainProbabilityMaxPercent ?? 0,
    weatherCode: code,
    conditionKind: decodedCur.conditionKind,
    conditionLabel: decodedCur.conditionLabel,
    isDay: cur.is_day !== 0,
    sunriseIso:
      dailyForecast[0]?.sunriseIso || `${fetchedAtIso.slice(0, 10)}T06:00`,
    sunsetIso:
      dailyForecast[0]?.sunsetIso || `${fetchedAtIso.slice(0, 10)}T18:15`,
    observedAtIso,
  };

  const rawElev = safeRaw.elevation;
  const elevationMeters =
    typeof rawElev === 'number' && Number.isFinite(rawElev)
      ? Math.round(rawElev)
      : null;

  return {
    elevationMeters,
    current,
    dailyForecast,
  };
}

/**
 * District alias dictionary mapping IMD Chennai / NDMA SACHET spelling variants
 * to canonical TourX AI destination district labels.
 */
const DISTRICT_ALIAS_MAP: Record<string, string[]> = {
  Chengalpattu: ['chengalpattu', 'chengalpet', 'mamallapuram', 'mahabalipuram'],
  Kanchipuram: ['kanchipuram', 'kancheepuram'],
  Viluppuram: ['viluppuram', 'villupuram', 'gingee'],
  Tiruvallur: ['tiruvallur', 'thiruvallur', 'pulicat'],
  Tirupattur: ['tirupattur', 'thirupattur'],
  Tiruvannamalai: ['tiruvannamalai', 'thiruvannamalai', 'jawadhu'],
  Thanjavur: ['thanjavur', 'tanjore', 'kumbakonam', 'darasuram'],
  Ariyalur: ['ariyalur', 'gangaikonda'],
  Cuddalore: ['cuddalore', 'pichavaram', 'chidambaram'],
  Mayiladuthurai: ['mayiladuthurai', 'tharangambadi', 'tranquebar'],
  Tiruvarur: ['tiruvarur', 'thiruvarur', 'muthupet'],
  Nagapattinam: ['nagapattinam', 'nagai'],
  'The Nilgiris': [
    'nilgiris',
    'the nilgiris',
    'ooty',
    'udhagamandalam',
    'kotagiri',
    'coonoor',
  ],
  Namakkal: ['namakkal', 'kolli hills'],
  Coimbatore: ['coimbatore', 'pollachi', 'valparai', 'anamalai'],
  Salem: ['salem', 'yercaud', 'shevaroy'],
  Erode: ['erode', 'bhavani', 'chennimalai'],
  Madurai: ['madurai'],
  Sivaganga: ['sivaganga', 'sivagangai', 'karaikudi', 'chettinad'],
  Dindigul: ['dindigul', 'kodaikanal', 'palani'],
  Theni: ['theni', 'meghamalai', 'high wavys'],
  Pudukkottai: ['pudukkottai', 'pudukottai', 'sittanavasal'],
  Tiruchirappalli: ['tiruchirappalli', 'trichy', 'tiruchy', 'srirangam'],
  Ramanathapuram: ['ramanathapuram', 'ramnad', 'rameswaram', 'dhanushkodi'],
  Thoothukudi: ['thoothukudi', 'tuticorin', 'manapad', 'kalugumalai'],
  Tirunelveli: ['tirunelveli', 'nellai', 'kalakad', 'pattamadai'],
  Tenkasi: ['tenkasi', 'courtallam'],
  Kanyakumari: ['kanyakumari', 'kanniyakumari', 'nagercoil'],
  Chennai: ['chennai', 'madras'],
};

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractXmlTag(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`, 'i');
  const m = block.match(regex);
  return m ? decodeXmlEntities(m[1]) : '';
}

export function extractTamilNaduDistrictsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const matched = new Set<string>();
  for (const [canonical, aliases] of Object.entries(DISTRICT_ALIAS_MAP)) {
    for (const alias of aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`, 'i');
      if (pattern.test(lower)) {
        matched.add(canonical);
        break;
      }
    }
  }
  return Array.from(matched);
}

function destinationMatchesDistricts(
  dest: Destination,
  matchedDistricts: string[]
): boolean {
  const destDistrictLower = dest.district.toLowerCase();
  return matchedDistricts.some((canon) => {
    const aliases = DISTRICT_ALIAS_MAP[canon] || [canon.toLowerCase()];
    return aliases.some(
      (a) =>
        destDistrictLower.includes(a) ||
        dest.name.toLowerCase().includes(a) ||
        dest.id.toLowerCase().includes(a)
    );
  });
}

function classifyBulletinSeverityAndCategory(
  headline: string
): {
  severity: WeatherAlertItem['severity'];
  category: WeatherAlertItem['category'];
} {
  const lower = headline.toLowerCase();
  const isSevere =
    lower.includes('red') ||
    lower.includes('severe') ||
    lower.includes('extremely heavy') ||
    lower.includes('very heavy rain') ||
    lower.includes('cyclone') ||
    lower.includes('orange');

  let category: WeatherAlertItem['category'] = 'disruption';
  if (lower.includes('thunder') || lower.includes('lightning')) {
    category = 'thunderstorm';
  } else if (lower.includes('heavy rain') || lower.includes('rainfall') || lower.includes('rain')) {
    category = 'heavy_rain';
  } else if (lower.includes('wind') || lower.includes('squall') || lower.includes('gale')) {
    category = 'strong_wind';
  } else if (lower.includes('heat wave') || lower.includes('heatwave') || lower.includes('hot')) {
    category = 'extreme_heat';
  } else if (lower.includes('fog') || lower.includes('mist')) {
    category = 'fog';
  }

  return {
    severity: isSevere
      ? 'severe'
      : lower.includes('moderate') ||
        lower.includes('heavy') ||
        lower.includes('thunder') ||
        lower.includes('warning')
      ? 'warning'
      : 'advisory',
    category,
  };
}

/**
 * Parses NDMA SACHET / IMD India CAP RSS XML feed into structured Tamil Nadu official bulletins,
 * preserving exact issuing authority and publication timestamps.
 */
export function parseNdmaSachetCapRss(
  xmlText: string,
  destinations: Destination[]
): WeatherAlertItem[] {
  if (!xmlText || !xmlText.includes('<item')) return [];

  const items = xmlText.match(/<item[\s\S]*?<\/item>/gi) || [];
  const alerts: WeatherAlertItem[] = [];

  items.forEach((itemXml, index) => {
    const title = extractXmlTag(itemXml, 'title');
    const description = extractXmlTag(itemXml, 'description') || title;
    const authorRaw = extractXmlTag(itemXml, 'author');
    const pubDateRaw = extractXmlTag(itemXml, 'pubDate');
    const link = extractXmlTag(itemXml, 'link');
    const guid = extractXmlTag(itemXml, 'guid') || `${index}-${title.slice(0, 24)}`;

    if (!title) return;

    const combinedText = `${title} ${description} ${authorRaw}`;
    const matchedDistricts = extractTamilNaduDistrictsFromText(combinedText);
    const isTamilNaduAuthority =
      /imd chennai|tamil\s*nadu|tnsdma|puducherry/i.test(combinedText);

    if (matchedDistricts.length === 0 && !isTamilNaduAuthority) {
      return;
    }

    const affectedDestinationIds = destinations
      .filter((d) => destinationMatchesDistricts(d, matchedDistricts))
      .map((d) => d.id);

    // Extract clean human-readable issuing authority from CAP RSS author field
    const parensMatch = authorRaw.match(/\(([^)]+)\)/);
    const authority = parensMatch
      ? `${parensMatch[1].trim()} · NDMA SACHET`
      : authorRaw
      ? `${authorRaw} · NDMA SACHET`
      : 'IMD Chennai · NDMA SACHET';

    let issuedAtIso = new Date().toISOString();
    if (pubDateRaw) {
      const parsedMs = Date.parse(pubDateRaw);
      if (!Number.isNaN(parsedMs)) {
        issuedAtIso = new Date(parsedMs).toISOString();
      }
    }

    const { severity, category } = classifyBulletinSeverityAndCategory(
      `${title} ${description}`
    );

    alerts.push({
      id: `official-${guid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)}`,
      severity,
      category,
      title,
      description,
      authority,
      isOfficialBulletin: true,
      issuedAtIso,
      sourceUrl: link || 'https://sachet.ndma.gov.in/',
      affectedDistricts:
        matchedDistricts.length > 0 ? matchedDistricts : ['Tamil Nadu'],
      affectedDestinationIds,
    });
  });

  return alerts;
}

/**
 * Generates transparent meteorological threshold advisories directly from live Open-Meteo measurements.
 * Explicitly sets `isOfficialBulletin: false` so derived thresholds are never misrepresented as IMD CAP warnings.
 */
export function evaluateThresholdWeatherAlerts(
  dest: Destination,
  current: CurrentWeatherMetrics,
  dailyForecast: DailyForecastPoint[]
): WeatherAlertItem[] {
  const alerts: WeatherAlertItem[] = [];
  const today = dailyForecast[0];
  const authority = 'TourX Threshold Analyzer (Open-Meteo Telemetry)';
  const baseDistricts = [dest.district];

  // 1. Thunderstorm threshold
  if (
    current.conditionKind === 'thunderstorm' ||
    today?.conditionKind === 'thunderstorm'
  ) {
    alerts.push({
      id: `thresh-storm-${dest.id}`,
      severity: current.conditionKind === 'thunderstorm' ? 'severe' : 'warning',
      category: 'thunderstorm',
      title: `Thunderstorm Activity Forecast near ${dest.name.split(' (')[0]}`,
      description: `Open-Meteo telemetry indicates thunderstorm weather code (WMO ${
        current.conditionKind === 'thunderstorm'
          ? current.weatherCode
          : today?.weatherCode
      }) with wind gusts up to ${Math.max(
        current.windGustsKmh,
        today?.windGustsMaxKmh || 0
      )} km/h. Plan covered temple courtyard or museum intervals.`,
      authority,
      isOfficialBulletin: false,
      issuedAtIso: current.observedAtIso,
      affectedDistricts: baseDistricts,
      affectedDestinationIds: [dest.id],
    });
  }

  // 2. Heavy rain threshold
  if (
    current.conditionKind === 'heavy_rain' ||
    current.rainMm >= 8 ||
    (today && today.precipitationSumMm >= 22) ||
    (today && today.rainProbabilityMaxPercent >= 80 && today.precipitationSumMm >= 10)
  ) {
    const expectedMm = Math.max(
      current.rainMm,
      today?.precipitationSumMm || 0
    ).toFixed(1);
    alerts.push({
      id: `thresh-rain-${dest.id}`,
      severity: Number(expectedMm) >= 35 ? 'severe' : 'warning',
      category: 'heavy_rain',
      title: `Substantial Rainfall Expected (${expectedMm} mm/day est.)`,
      description: `Measured/forecast precipitation reaches ${expectedMm} mm with ${
        today?.rainProbabilityMaxPercent ?? current.precipitationProbabilityPercent
      }% rain probability. Ghat roads, trails, and ferry piers may see slower transit.`,
      authority,
      isOfficialBulletin: false,
      issuedAtIso: current.observedAtIso,
      affectedDistricts: baseDistricts,
      affectedDestinationIds: [dest.id],
    });
  }

  // 3. Strong wind threshold
  if (
    current.windGustsKmh >= 45 ||
    current.windSpeedKmh >= 34 ||
    (today && today.windGustsMaxKmh >= 50)
  ) {
    const peakGust = Math.round(
      Math.max(current.windGustsKmh, today?.windGustsMaxKmh || 0)
    );
    alerts.push({
      id: `thresh-wind-${dest.id}`,
      severity: peakGust >= 60 ? 'severe' : 'warning',
      category: 'strong_wind',
      title: `Strong Wind Gusts (${peakGust} km/h)`,
      description: `Sustained winds ${Math.round(
        current.windSpeedKmh
      )} km/h with gusts reaching ${peakGust} km/h. Coastal boat/ferry crossings and exposed viewpoint ridges may be choppy.`,
      authority,
      isOfficialBulletin: false,
      issuedAtIso: current.observedAtIso,
      affectedDistricts: baseDistricts,
      affectedDestinationIds: [dest.id],
    });
  }

  // 4. Extreme heat threshold
  if (
    current.feelsLikeC >= 38 ||
    current.temperatureC >= 37 ||
    (today && today.tempMaxC >= 39)
  ) {
    const peakC = Math.round(
      Math.max(current.feelsLikeC, current.temperatureC, today?.tempMaxC || 0)
    );
    alerts.push({
      id: `thresh-heat-${dest.id}`,
      severity: peakC >= 42 ? 'severe' : 'advisory',
      category: 'extreme_heat',
      title: `High Heat Index (${peakC}°C Peak)`,
      description: `Apparent feels-like temperature reaches ${Math.round(
        current.feelsLikeC
      )}°C. Schedule open-air stone monuments before 10:00 AM or after 4:30 PM and carry oral hydration.`,
      authority,
      isOfficialBulletin: false,
      issuedAtIso: current.observedAtIso,
      affectedDistricts: baseDistricts,
      affectedDestinationIds: [dest.id],
    });
  }

  // 5. Mountain fog / low-visibility mist threshold
  if (
    current.conditionKind === 'fog' ||
    (dest.category === DestinationCategory.HILL_FOREST &&
      current.humidityPercent >= 92 &&
      current.cloudCoverPercent >= 85)
  ) {
    alerts.push({
      id: `thresh-fog-${dest.id}`,
      severity: 'advisory',
      category: 'fog',
      title: `Mountain Mist & Reduced Visibility`,
      description: `High montane humidity (${Math.round(
        current.humidityPercent
      )}%) with dense cloud cover (${Math.round(
        current.cloudCoverPercent
      )}%). Allow extra braking margin on hairpin bends after dusk.`,
      authority,
      isOfficialBulletin: false,
      issuedAtIso: current.observedAtIso,
      affectedDistricts: baseDistricts,
      affectedDestinationIds: [dest.id],
    });
  }

  return alerts;
}

export function buildWeatherActivityPlan(
  dest: Destination,
  current: CurrentWeatherMetrics,
  todayForecast?: DailyForecastPoint
): {
  recommendedActivities: string[];
  fallbackActivities: string[];
} {
  const rainyOrStormy =
    current.conditionKind === 'rain' ||
    current.conditionKind === 'heavy_rain' ||
    current.conditionKind === 'thunderstorm' ||
    (todayForecast?.rainProbabilityMaxPercent ?? 0) >= 65;

  const veryHot =
    current.conditionKind === 'extreme_heat' ||
    current.feelsLikeC >= 37 ||
    (todayForecast?.tempMaxC ?? 0) >= 38;

  const foggy = current.conditionKind === 'fog';

  if (dest.category === DestinationCategory.HILL_FOREST) {
    return {
      recommendedActivities: rainyOrStormy
        ? [
            `Visit sheltered tea processing factories & heritage bungalows in ${dest.district}`,
            `Short paved botanical conservatory walks between passing showers`,
          ]
        : foggy
        ? [
            `Mid-morning shola forest boardwalk once early valley mist lifts`,
            `Local artisanal cheese, spice, and Nilgiri/hill-tea tasting rooms`,
          ]
        : [
            `Morning ridge viewpoints & tea-estate walks in ${Math.round(
              current.temperatureC
            )}°C crisp air`,
            `Guided ecology & wildlife corridor observation trails`,
          ],
      fallbackActivities: [
        `Indoor regional botanical museum & colonial heritage library`,
        `Covered GI-craft & spice cooperative workshop (${dest.localCraftOrFood})`,
      ],
    };
  }

  if (dest.category === DestinationCategory.COASTAL_BACKWATER) {
    return {
      recommendedActivities: rainyOrStormy
        ? [
            `Explore covered maritime museum galleries & historic colonial forts`,
            `Pause waterfront boat trips during active squalls; enjoy regional coastal spice cuisine indoors`,
          ]
        : veryHot
        ? [
            `Sunrise shoreline walk around ${current.sunriseIso.slice(11, 16) || '06:00'} & late-afternoon sea breeze stroll`,
            `Shaded coastal sanctuary & estuary interpretation center midday`,
          ]
        : [
            `Calm early-morning mangrove canal paddling or shoreline monument walk`,
            `Sunset coastal promenade overlooking Bay of Bengal / Indian Ocean waters`,
          ],
      fallbackActivities: [
        `Covered coastal heritage churches, Danish/maritime museum rooms, or craft halls`,
        `Indoor culinary tasting session featuring regional coastal fare`,
      ],
    };
  }

  return {
    recommendedActivities: rainyOrStormy
      ? [
          `Tour grand covered temple thousand-pillared mandapams & bronze gallery halls`,
          `Engage with master artisans in sheltered workshops (${dest.localCraftOrFood})`,
        ]
      : veryHot
      ? [
          `Arrive at monument gates at dawn (06:30–09:30) before midday stone heat rises`,
          `Use shaded pillared cloisters, stepwells, or museums from 12:00–15:30`,
        ]
      : [
          `Full architectural courtyard exploration of ${dest.name.split(' (')[0]}`,
          `Walking craft heritage trail (${dest.localCraftOrFood}) before sunset`,
        ],
    fallbackActivities: [
      `Covered ASI site museums, art galleries, and traditional loom/brass ateliers`,
      `Roofed Chettinad/Dravidian pillared verandas and culinary heritage dining`,
    ],
  };
}

/**
 * Evaluates live weather conditions for a destination and computes transparent travel concerns
 * and suitable Tamil Nadu alternative destinations grounded in real peer weather telemetry.
 */
export function buildWeatherTravelAssessment(
  dest: Destination,
  current: CurrentWeatherMetrics,
  dailyForecast: DailyForecastPoint[],
  alerts: WeatherAlertItem[],
  peerTelemetryMap: Record<
    string,
    { current: CurrentWeatherMetrics; dailyForecast: DailyForecastPoint[] }
  >,
  allDestinations: Destination[]
): WeatherTravelAssessment {
  const today = dailyForecast[0];
  const concerns: string[] = [];

  const hasSevereOfficial = alerts.some(
    (a) => a.isOfficialBulletin && (a.severity === 'severe' || a.severity === 'warning')
  );
  const hasThunder =
    current.conditionKind === 'thunderstorm' ||
    today?.conditionKind === 'thunderstorm';
  const hasHeavyRain =
    current.conditionKind === 'heavy_rain' ||
    current.rainMm >= 8 ||
    (today?.precipitationSumMm ?? 0) >= 22;
  const hasModerateRain =
    current.conditionKind === 'rain' ||
    (today?.rainProbabilityMaxPercent ?? 0) >= 70;
  const hasExtremeHeat =
    current.feelsLikeC >= 38 ||
    current.temperatureC >= 37 ||
    (today?.tempMaxC ?? 0) >= 39;
  const hasStrongWind =
    current.windGustsKmh >= 45 || (today?.windGustsMaxKmh ?? 0) >= 50;
  const hasFog = current.conditionKind === 'fog';

  if (hasSevereOfficial) {
    const official = alerts.find((a) => a.isOfficialBulletin);
    if (official) {
      concerns.push(
        `Official bulletin (${official.authority}): ${official.title}`
      );
    }
  }
  if (hasThunder) {
    concerns.push(
      `Thunderstorm risk forecast with gusts up to ${Math.round(
        Math.max(current.windGustsKmh, today?.windGustsMaxKmh || 0)
      )} km/h.`
    );
  }
  if (hasHeavyRain) {
    concerns.push(
      `Heavy rainfall (${Math.round(
        Math.max(current.rainMm, today?.precipitationSumMm || 0)
      )} mm est.) may slow hill highways or outdoor walks.`
    );
  } else if (hasModerateRain) {
    concerns.push(
      `High rain probability (${
        today?.rainProbabilityMaxPercent ?? current.precipitationProbabilityPercent
      }%) suggests carrying rain gear and covered backups.`
    );
  }
  if (hasExtremeHeat) {
    concerns.push(
      `Feels-like heat index of ${Math.round(
        current.feelsLikeC
      )}°C makes midday outdoor stone monuments strenuous.`
    );
  }
  if (hasStrongWind) {
    concerns.push(
      `Gusty winds (${Math.round(
        Math.max(current.windGustsKmh, today?.windGustsMaxKmh || 0)
      )} km/h) can impact open shorelines or exposed peaks.`
    );
  }
  if (hasFog) {
    concerns.push(
      `Mist/fog (${Math.round(
        current.humidityPercent
      )}% humidity) lowers scenic viewpoint visibility.`
    );
  }

  let status: WeatherTravelAssessment['status'] = 'favorable';
  if (hasSevereOfficial || hasThunder || hasHeavyRain) {
    status = 'advisory';
  } else if (
    hasModerateRain ||
    hasExtremeHeat ||
    hasStrongWind ||
    hasFog ||
    alerts.length > 0
  ) {
    status = 'caution';
  }

  const { recommendedActivities, fallbackActivities } = buildWeatherActivityPlan(
    dest,
    current,
    today
  );

  // Recommend suitable alternative Tamil Nadu destinations with demonstrably calmer/cooler/drier live conditions
  const candidates: Array<{
    score: number;
    suggestion: WeatherAlternativeSuggestion;
  }> = [];

  for (const peer of allDestinations) {
    if (peer.id === dest.id) continue;
    const peerWeather = peerTelemetryMap[peer.id];
    if (!peerWeather) continue;

    const pCur = peerWeather.current;
    const pToday = peerWeather.dailyForecast[0];
    const peerSevereOrRain =
      pCur.conditionKind === 'thunderstorm' ||
      pCur.conditionKind === 'heavy_rain' ||
      pCur.conditionKind === 'rain' ||
      (pToday?.rainProbabilityMaxPercent ?? 0) >= 70;
    const peerHot = pCur.feelsLikeC >= 37 || (pToday?.tempMaxC ?? 0) >= 38;

    let score = 0;
    let reason = '';

    // Balancing match bonus
    const isBalancedPair = dest.balancedAlternativeIds.includes(peer.id);
    if (isBalancedPair) score += 25;
    if (peer.typicalDemandLevel !== 'High') score += 12;
    if (peer.isHiddenGem) score += 8;

    const distKm = calculateRoadDistanceKm(
      dest.coordinates.lat,
      dest.coordinates.lng,
      peer.coordinates.lat,
      peer.coordinates.lng
    );

    if (hasExtremeHeat && pCur.feelsLikeC <= current.feelsLikeC - 6 && !peerSevereOrRain) {
      score += 36 + (current.feelsLikeC - pCur.feelsLikeC) * 3.2;
      reason = `Significantly cooler right now (${Math.round(
        pCur.temperatureC
      )}°C, ${pCur.conditionLabel}) — ${Math.round(
        current.feelsLikeC - pCur.feelsLikeC
      )}°C cooler feels-like respite${peer.isHiddenGem ? ' & quieter Hidden Gem' : ''}.`;
    } else if ((hasThunder || hasHeavyRain || hasModerateRain) && !peerSevereOrRain && !peerHot) {
      score += 42;
      reason = `Currently ${pCur.conditionLabel.toLowerCase()} at ${Math.round(
        pCur.temperatureC
      )}°C (${pToday?.rainProbabilityMaxPercent ?? pCur.precipitationProbabilityPercent}% rain prob) — drier weather window in ${peer.district}.`;
    } else if (!peerSevereOrRain && !peerHot && status !== 'favorable') {
      score += 22;
      reason = `Calmer live conditions (${Math.round(
        pCur.temperatureC
      )}°C · ${pCur.conditionLabel}) with lower demand in ${peer.district}.`;
    } else if (isBalancedPair && !peerSevereOrRain) {
      score += 18;
      reason = `Balanced nearby alternative (${Math.round(
        pCur.temperatureC
      )}°C · ${pCur.conditionLabel}) with ${peer.typicalDemandLevel.toLowerCase()} seasonal demand.`;
    }

    if (score > 0 && reason) {
      // Closer destinations get a slight practicality edge
      score += Math.max(0, 15 - distKm / 40);
      candidates.push({
        score,
        suggestion: {
          destinationId: peer.id,
          destinationName: peer.name,
          district: peer.district,
          reason,
          temperatureC: Math.round(pCur.temperatureC),
          conditionLabel: pCur.conditionLabel,
          distanceKm: distKm,
        },
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const suggestedAlternatives = candidates.slice(0, 3).map((c) => c.suggestion);

  const summary =
    status === 'advisory'
      ? `Active weather advisory around ${dest.name.split(' (')[0]} (${Math.round(
          current.temperatureC
        )}°C, ${current.conditionLabel}). Favor covered heritage/artisan stops or review calmer Tamil Nadu alternatives below.`
      : status === 'caution'
      ? `Manageable conditions with minor weather cautions (${Math.round(
          current.temperatureC
        )}°C, ${current.conditionLabel}). Plan outdoor visits around peak rain/heat windows.`
      : `Favorable live travel conditions at ${dest.name.split(' (')[0]} (${Math.round(
          current.temperatureC
        )}°C, ${current.conditionLabel}, humidity ${Math.round(
          current.humidityPercent
        )}%).`;

  return {
    status,
    summary,
    concerns,
    recommendedActivities,
    fallbackActivities,
    suggestedAlternatives,
  };
}

export interface ItineraryDayWeatherGuidance {
  forecastDate: string;
  tempMinC: number;
  tempMaxC: number;
  conditionKind: WeatherConditionKind;
  conditionLabel: string;
  rainProbabilityPercent: number;
  precipitationSumMm: number;
  windMaxKmh: number;
  suitability: 'favorable' | 'caution' | 'advisory';
  guidanceHeadline: string;
  primarySuggestion: string;
  indoorFallbackSuggestion: string;
  bestAlternative?: WeatherAlternativeSuggestion;
}

/**
 * Generates forecast-grounded guidance for a specific day stop inside a multi-day itinerary.
 */
export function getItineraryDayWeatherGuidance(
  dayStop: ItineraryDayStop,
  destination: Destination | undefined,
  report: DestinationWeatherReport | undefined,
  dayIndex: number
): ItineraryDayWeatherGuidance | null {
  if (!report || !destination || report.dailyForecast.length === 0) {
    return null;
  }

  const forecastIdx = Math.min(dayIndex, report.dailyForecast.length - 1);
  const fc = report.dailyForecast[forecastIdx];
  const isThunder = fc.conditionKind === 'thunderstorm';
  const isHeavyRain =
    fc.conditionKind === 'heavy_rain' || fc.precipitationSumMm >= 20;
  const isRainy =
    isThunder ||
    isHeavyRain ||
    fc.conditionKind === 'rain' ||
    fc.rainProbabilityMaxPercent >= 65;
  const isHot = fc.tempMaxC >= 38;
  const isWindy = fc.windGustsMaxKmh >= 48;

  const suitability: ItineraryDayWeatherGuidance['suitability'] =
    isThunder || isHeavyRain
      ? 'advisory'
      : isRainy || isHot || isWindy
      ? 'caution'
      : 'favorable';

  const guidanceHeadline = isThunder
    ? `Thunderstorm / squall risk on Day ${dayIndex + 1} (${fc.rainProbabilityMaxPercent}% prob)`
    : isHeavyRain
    ? `Heavy rain expected (${fc.precipitationSumMm.toFixed(1)} mm) — use covered heritage plans`
    : isRainy
    ? `Likely showers (${fc.rainProbabilityMaxPercent}% prob) — pack rain shell & keep indoor options ready`
    : isHot
    ? `Warm afternoon peak (${Math.round(fc.tempMaxC)}°C) — shift open-air exploration to dawn/dusk`
    : `Clear outdoor window (${Math.round(fc.tempMinC)}°–${Math.round(
        fc.tempMaxC
      )}°C, ${fc.conditionLabel})`;

  const simulatedMetrics: CurrentWeatherMetrics = {
    ...report.current,
    temperatureC: (fc.tempMinC + fc.tempMaxC) / 2,
    feelsLikeC: isHot ? fc.tempMaxC + 1.5 : fc.tempMaxC - 1,
    conditionKind: fc.conditionKind,
    conditionLabel: fc.conditionLabel,
    precipitationProbabilityPercent: fc.rainProbabilityMaxPercent,
    rainMm: fc.precipitationSumMm,
    windSpeedKmh: fc.windSpeedMaxKmh,
    windGustsKmh: fc.windGustsMaxKmh,
  };

  const plan = buildWeatherActivityPlan(destination, simulatedMetrics, fc);

  return {
    forecastDate: fc.date,
    tempMinC: Math.round(fc.tempMinC),
    tempMaxC: Math.round(fc.tempMaxC),
    conditionKind: fc.conditionKind,
    conditionLabel: fc.conditionLabel,
    rainProbabilityPercent: Math.round(fc.rainProbabilityMaxPercent),
    precipitationSumMm: Number(fc.precipitationSumMm.toFixed(1)),
    windMaxKmh: Math.round(Math.max(fc.windSpeedMaxKmh, fc.windGustsMaxKmh)),
    suitability,
    guidanceHeadline,
    primarySuggestion: plan.recommendedActivities[0] || dayStop.morningActivity,
    indoorFallbackSuggestion:
      plan.fallbackActivities[0] ||
      `Visit covered museum galleries and GI artisan studios in ${destination.district}.`,
    bestAlternative:
      suitability !== 'favorable'
        ? report.travelAssessment.suggestedAlternatives[0]
        : undefined,
  };
}
