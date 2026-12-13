import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { AI_MODELS, AI_TIMEOUT_MS } from './src/config/aiModels.ts';
import { TAMIL_NADU_DESTINATIONS } from './src/data/destinations.ts';
import { HERITAGE_STORIES, StoryMode } from './src/data/heritageStories.ts';
import {
  buildDeterministicItinerary,
  getDynamicBalancingRecommendations,
} from './src/utils/calculations.ts';
import { normalizeTripPreferences } from './src/domain/trip-planner.ts';
import {
  buildWeatherTravelAssessment,
  evaluateThresholdWeatherAlerts,
  OpenMeteoRawLocationPayload,
  parseNdmaSachetCapRss,
  parseOpenMeteoSingleLocation,
} from './src/domain/weather-intelligence.ts';
import {
  evaluateDeterministicVoiceCommand,
  findMentionedDestinations,
  stripMarkdownForSpeech,
} from './src/domain/voice-intelligence.ts';
import {
  attachVerifiedDistances,
  OverpassRawElement,
  parseOverpassHelpElements,
} from './src/domain/safety-intelligence.ts';
import {
  attachBusinessDistances,
  OverpassMarketplaceElement,
  parseOverpassBusinessElements,
} from './src/domain/local-marketplace.ts';
import {
  normalizeRecognitionResult,
  RawGeminiHeritageOutput,
  validateUploadedImagePayload,
} from './src/domain/heritage-recognition.ts';
import {
  CurrentWeatherMetrics,
  DailyForecastPoint,
  DestinationCategory,
  DestinationWeatherReport,
  GeneratedItinerary,
  MarketplaceDiscoverResponse,
  NearbyHelpApiResponse,
  StartingCity,
  StayTier,
  TransportMode,
  TripPreferences,
  VoiceCommandResponse,
  VoiceIntentKind,
  VoiceProposedItineraryMutation,
  WeatherAlertItem,
  WeatherBatchResponse,
} from './src/types/tourism.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_DATA_DIR = path.join(__dirname, '.data');

export interface ServerAppOptions {
  dataDir?: string;
  geminiApiKeyOverride?: string | null;
  browserMapsApiKeyOverride?: string | null;
  serverMapsApiKeyOverride?: string | null;
  rateLimitPerMin?: number;
  trustProxy?: boolean | number | string | string[];
  heritageRecognizerOverride?: (input: {
    cleanBase64: string;
    normalizedMimeType: string;
    languageCode: string;
    languageName: string;
  }) => Promise<RawGeminiHeritageOutput>;
}

interface SavedItinerariesStoreV2 {
  schemaVersion: 2;
  lastUpdated: string;
  itineraries: GeneratedItinerary[];
}

// Bounded In-Memory Fixed-Window Rate Limiter with Expired Key Eviction
function apiRateLimiter(maxPerMin = 60, maxKeys = 2000) {
  const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

  const pruneExpired = (now: number) => {
    for (const [key, entry] of rateLimitMap.entries()) {
      if (now > entry.resetAt) {
        rateLimitMap.delete(key);
      }
    }
  };

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const now = Date.now();

    if (rateLimitMap.size >= maxKeys) {
      pruneExpired(now);
      if (rateLimitMap.size >= maxKeys) {
        const oldestKey = rateLimitMap.keys().next().value;
        if (oldestKey !== undefined) {
          rateLimitMap.delete(oldestKey);
        }
      }
    }

    const entry = rateLimitMap.get(ip);
    if (!entry || now > entry.resetAt) {
      rateLimitMap.set(ip, { count: 1, resetAt: now + 60000 });
      res.setHeader('RateLimit-Limit', String(maxPerMin));
      res.setHeader('RateLimit-Remaining', String(Math.max(0, maxPerMin - 1)));
      return next();
    }
    if (entry.count >= maxPerMin) {
      res.setHeader('RateLimit-Limit', String(maxPerMin));
      res.setHeader('RateLimit-Remaining', '0');
      res.setHeader(
        'Retry-After',
        String(Math.max(1, Math.ceil((entry.resetAt - now) / 1000)))
      );
      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Rate limit exceeded. Please wait a moment before trying again.',
        },
      });
    }
    entry.count++;
    res.setHeader('RateLimit-Limit', String(maxPerMin));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, maxPerMin - entry.count)));
    next();
  };
}

// Timeout wrapper for upstream & AI calls
function executeWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 12000,
  timeoutMessage = 'AI inference timeout'
): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function setBoundedCache<T extends { expiresAt: number }>(
  cache: Map<string, T>,
  key: string,
  value: T,
  maxEntries = 200
): void {
  const now = Date.now();
  if (cache.size >= maxEntries) {
    for (const [entryKey, entry] of cache.entries()) {
      if (now >= entry.expiresAt) {
        cache.delete(entryKey);
      }
    }
    while (cache.size >= maxEntries) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
  }
  cache.set(key, value);
}

function parseJsonModelOutput<T>(rawText: string | undefined, fallback: T): T {
  if (typeof rawText !== 'string') return fallback;
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  if (!cleaned) return fallback;
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function sanitizeShortLangParam(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function createSavedItineraryStore(dataDir: string) {
  const savedTripsFile = path.join(dataDir, 'saved_itineraries.json');
  const backupTripsFile = path.join(dataDir, 'saved_itineraries.bak.json');
  let writeSeq = 0;
  let storeMutex: Promise<void> = Promise.resolve();

  const withStoreLock = <T>(fn: () => Promise<T> | T): Promise<T> => {
    const run = storeMutex.then(() => fn());
    storeMutex = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  };

  const writeSavedItineraries = (list: GeneratedItinerary[]): void => {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const store: SavedItinerariesStoreV2 = {
      schemaVersion: 2,
      lastUpdated: new Date().toISOString(),
      itineraries: list.slice(0, 30),
    };
    // Preserve previous valid snapshot as rolling backup before replacing primary store
    if (fs.existsSync(savedTripsFile)) {
      try {
        fs.copyFileSync(savedTripsFile, backupTripsFile);
      } catch {
        // Ignore best-effort backup copy failure
      }
    }
    // Write to unique temporary file and atomically rename to avoid partial-write or collision corruption
    const tempFile = `${savedTripsFile}.${process.pid}.${++writeSeq}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tempFile, savedTripsFile);
  };

  const ensureSeededSavedItineraries = (): GeneratedItinerary[] => {
    const cholaSeedPrefs: TripPreferences = {
      startingCity: 'Chennai',
      durationDays: 4,
      travelersCount: 2,
      totalBudgetINR: 34000,
      transportMode: 'rail_bus',
      stayTier: 'homestay_eco',
      selectedCategories: [
        DestinationCategory.HERITAGE,
        DestinationCategory.RURAL_CRAFT,
        DestinationCategory.COASTAL_BACKWATER,
      ],
      prioritizeHiddenGems: true,
      enableDynamicBalancing: true,
      pacePreference: 'balanced',
      selectedDestinationIds: [
        'kanchipuram',
        'pichavaram-mangroves',
        'gangaikonda-cholapuram',
        'darasuram-kumbakonam',
      ],
    };

    const pandyaSeedPrefs: TripPreferences = {
      startingCity: 'Madurai',
      durationDays: 3,
      travelersCount: 2,
      totalBudgetINR: 28000,
      transportMode: 'ev_train_hybrid',
      stayTier: 'heritage_boutique',
      selectedCategories: [
        DestinationCategory.HERITAGE,
        DestinationCategory.CULINARY_CULTURE,
      ],
      prioritizeHiddenGems: true,
      enableDynamicBalancing: true,
      pacePreference: 'relaxed',
      selectedDestinationIds: [
        'madurai',
        'chettinad-karaikudi',
        'sittanavasal-pudukottai',
      ],
    };

    const seeded = [
      buildDeterministicItinerary(cholaSeedPrefs),
      buildDeterministicItinerary(pandyaSeedPrefs),
    ];
    seeded[0].id = 'seed-chola-artisan-trail';
    seeded[0].title = '4-Day Chola Bronze, Looms & Mangrove Trail';
    seeded[1].id = 'seed-chettinad-pandya-circuit';
    seeded[1].title = '3-Day Sangam Vaigai & Chettinad Mansions Circuit';

    writeSavedItineraries(seeded);
    return seeded;
  };

  const tryLoadStoreFile = (filePath: string): GeneratedItinerary[] | null => {
    if (!fs.existsSync(filePath)) return null;
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.itineraries)) {
        return parsed.itineraries;
      }
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      return null;
    }
    return null;
  };

  const readSavedItineraries = (): GeneratedItinerary[] => {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const primary = tryLoadStoreFile(savedTripsFile);
    if (primary) {
      return primary;
    }
    // Attempt recovery from rolling backup if primary store was corrupted
    const recovered = tryLoadStoreFile(backupTripsFile);
    if (recovered && recovered.length > 0) {
      writeSavedItineraries(recovered);
      return recovered;
    }
    return ensureSeededSavedItineraries();
  };

  const updateSavedItineraries = (
    updater: (current: GeneratedItinerary[]) => GeneratedItinerary[]
  ): Promise<GeneratedItinerary[]> =>
    withStoreLock(() => {
      const current = readSavedItineraries();
      const next = updater(current).slice(0, 30);
      writeSavedItineraries(next);
      return next;
    });

  return {
    readSavedItineraries,
    writeSavedItineraries,
    updateSavedItineraries,
  };
}

function resolveGeminiApiKey(override?: string | null): string | null {
  if (override !== undefined) {
    if (!override || override === 'MY_GEMINI_API_KEY' || override.trim() === '') {
      return null;
    }
    return override.trim();
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  return apiKey.trim();
}

function createGeminiClient(override?: string | null): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey(override);
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getBrowserMapsApiKey(override?: string | null): string | null {
  // Never expose server-only GOOGLE_MAPS_API_KEY via public config; use only browser-restricted VITE_GOOGLE_MAPS_API_KEY
  const key =
    override !== undefined ? override : process.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key || key === 'MY_GOOGLE_MAPS_API_KEY' || key.trim() === '') {
    return null;
  }
  return key.trim();
}

function getServerMapsApiKey(override?: string | null): string | null {
  const key =
    override !== undefined
      ? override
      : process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key || key === 'MY_GOOGLE_MAPS_API_KEY' || key.trim() === '') {
    return null;
  }
  return key.trim();
}

function isValidSavedItineraryPayload(candidate: unknown): candidate is GeneratedItinerary {
  if (!candidate || typeof candidate !== 'object') return false;
  const it = candidate as Record<string, unknown>;
  if (
    typeof it.id !== 'string' ||
    it.id.trim().length < 2 ||
    it.id.trim().length > 100 ||
    !/^[a-zA-Z0-9._-]+$/.test(it.id.trim())
  ) {
    return false;
  }
  if (typeof it.title !== 'string' || it.title.trim().length < 2 || it.title.trim().length > 180) {
    return false;
  }
  if (!Array.isArray(it.days) || it.days.length === 0 || it.days.length > 21) {
    return false;
  }
  if (!it.preferences || typeof it.preferences !== 'object') {
    return false;
  }
  if (!it.budget || typeof it.budget !== 'object') {
    return false;
  }
  return true;
}

const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const ALERTS_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const FORCE_REFRESH_COOLDOWN_MS = 30 * 1000; // Prevent upstream spam

let weatherBatchCache: {
  expiresAt: number;
  lastForcedRefreshAt: number;
  payload: WeatherBatchResponse;
} | null = null;
let weatherInflightPromise: Promise<WeatherBatchResponse> | null = null;

let officialAlertsCache: {
  expiresAt: number;
  status: 'live' | 'unavailable';
  note: string;
  alerts: WeatherAlertItem[];
} | null = null;



async function fetchOfficialCapAlerts(): Promise<{
  status: 'live' | 'unavailable';
  note: string;
  alerts: WeatherAlertItem[];
}> {
  const now = Date.now();
  if (officialAlertsCache && now < officialAlertsCache.expiresAt) {
    return {
      status: officialAlertsCache.status,
      note: officialAlertsCache.note,
      alerts: officialAlertsCache.alerts,
    };
  }

  try {
    const res = await executeWithTimeout(
      fetch('https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml', {
        method: 'GET',
        headers: {
          Accept: 'application/rss+xml, application/xml, text/xml;q=0.9',
          'User-Agent': 'TourX-AI-TamilNadu-Weather/1.0',
        },
      }),
      9000
    );

    if (!res.ok) {
      throw new Error(`NDMA SACHET feed returned HTTP ${res.status}`);
    }

    const xmlText = await res.text();
    const parsedAlerts = parseNdmaSachetCapRss(xmlText, TAMIL_NADU_DESTINATIONS);
    const result = {
      status: 'live' as const,
      note:
        parsedAlerts.length > 0
          ? `Live official CAP warnings synced from IMD Chennai / NDMA SACHET (${parsedAlerts.length} active Tamil Nadu notice${parsedAlerts.length === 1 ? '' : 's'}).`
          : 'Synced with IMD Chennai / NDMA SACHET RSS: no active regional CAP bulletins for Tamil Nadu right now.',
      alerts: parsedAlerts,
    };
    officialAlertsCache = {
      expiresAt: now + ALERTS_CACHE_TTL_MS,
      ...result,
    };
    return result;
  } catch (err) {
    console.warn(
      'NDMA SACHET CAP RSS unavailable (continuing with Open-Meteo telemetry):',
      err instanceof Error ? err.message : err
    );
    const cachedAlerts = officialAlertsCache?.alerts || [];
    return {
      status: 'unavailable',
      note:
        cachedAlerts.length > 0
          ? 'Official NDMA SACHET / IMD CAP RSS feed temporarily unreachable; displaying previously synced CAP notices alongside Open-Meteo measured threshold advisories.'
          : 'Official NDMA SACHET / IMD CAP RSS feed temporarily unreachable; displaying Open-Meteo measured threshold advisories.',
      alerts: cachedAlerts,
    };
  }
}

async function fetchLiveWeatherBatch(forceRefresh = false): Promise<WeatherBatchResponse> {
  const now = Date.now();
  if (
    weatherBatchCache &&
    now < weatherBatchCache.expiresAt &&
    (!forceRefresh ||
      now - weatherBatchCache.lastForcedRefreshAt < FORCE_REFRESH_COOLDOWN_MS)
  ) {
    const cachedReports: Record<string, DestinationWeatherReport> = {};
    for (const [id, rep] of Object.entries(weatherBatchCache.payload.reportsByDestId)) {
      cachedReports[id] = { ...rep, isCached: true };
    }
    return {
      ...weatherBatchCache.payload,
      isCached: true,
      reportsByDestId: cachedReports,
    };
  }

  if (weatherInflightPromise) {
    return weatherInflightPromise;
  }

  weatherInflightPromise = (async () => {
    const latitudes = TAMIL_NADU_DESTINATIONS.map((d) =>
      d.coordinates.lat.toFixed(4)
    ).join(',');
    const longitudes = TAMIL_NADU_DESTINATIONS.map((d) =>
      d.coordinates.lng.toFixed(4)
    ).join(',');

    const openMeteoUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitudes}&longitude=${longitudes}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max&timezone=Asia%2FKolkata&forecast_days=7`;

    const [weatherRes, alertsFeed] = await Promise.all([
      executeWithTimeout(
        fetch(openMeteoUrl, {
          headers: { Accept: 'application/json' },
        }),
        11000
      ),
      fetchOfficialCapAlerts(),
    ]);

    if (!weatherRes.ok) {
      throw new Error(
        `Open-Meteo returned HTTP ${weatherRes.status}. Live telemetry unavailable.`
      );
    }

    const rawJson = (await weatherRes.json()) as
      | OpenMeteoRawLocationPayload[]
      | OpenMeteoRawLocationPayload;
    const locations: OpenMeteoRawLocationPayload[] = Array.isArray(rawJson)
      ? rawJson
      : [rawJson];

    if (locations.length < TAMIL_NADU_DESTINATIONS.length) {
      throw new Error(
        `Incomplete batch weather payload received (${locations.length}/${TAMIL_NADU_DESTINATIONS.length} locations).`
      );
    }

    const fetchedAtIso = new Date().toISOString();
    const parsedByDestId: Record<
      string,
      {
        elevationMeters: number | null;
        current: CurrentWeatherMetrics;
        dailyForecast: DailyForecastPoint[];
      }
    > = {};

    TAMIL_NADU_DESTINATIONS.forEach((dest, idx) => {
      parsedByDestId[dest.id] = parseOpenMeteoSingleLocation(
        locations[idx],
        fetchedAtIso
      );
    });

    const reportsByDestId: Record<string, DestinationWeatherReport> = {};
    for (const dest of TAMIL_NADU_DESTINATIONS) {
      const parsed = parsedByDestId[dest.id];
      const thresholdAlerts = evaluateThresholdWeatherAlerts(
        dest,
        parsed.current,
        parsed.dailyForecast
      );
      const matchingOfficialAlerts = alertsFeed.alerts.filter((a) =>
        a.affectedDestinationIds.includes(dest.id)
      );
      const combinedAlerts = [...matchingOfficialAlerts, ...thresholdAlerts];
      const travelAssessment = buildWeatherTravelAssessment(
        dest,
        parsed.current,
        parsed.dailyForecast,
        combinedAlerts,
        parsedByDestId,
        TAMIL_NADU_DESTINATIONS
      );

      reportsByDestId[dest.id] = {
        destinationId: dest.id,
        destinationName: dest.name,
        district: dest.district,
        elevationMeters: parsed.elevationMeters,
        providerName: 'Open-Meteo Forecast API',
        providerUrl: 'https://open-meteo.com/',
        fetchedAtIso,
        isCached: false,
        current: parsed.current,
        dailyForecast: parsed.dailyForecast,
        alerts: combinedAlerts,
        travelAssessment,
      };
    }

    const payload: WeatherBatchResponse = {
      providerName: 'Open-Meteo Forecast API',
      providerUrl: 'https://open-meteo.com/',
      alertsAuthority: 'IMD Chennai / NDMA SACHET CAP RSS',
      alertsFeedStatus: alertsFeed.status,
      alertsFeedNote: alertsFeed.note,
      fetchedAtIso,
      cacheTtlSeconds: Math.round(WEATHER_CACHE_TTL_MS / 1000),
      isCached: false,
      reportsByDestId,
      officialAlerts: alertsFeed.alerts,
    };

    weatherBatchCache = {
      expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
      lastForcedRefreshAt: forceRefresh
        ? Date.now()
        : weatherBatchCache?.lastForcedRefreshAt || 0,
      payload,
    };

    return payload;
  })();

  try {
    return await weatherInflightPromise;
  } finally {
    weatherInflightPromise = null;
  }
}

export function createApp(options: ServerAppOptions = {}): express.Express {
  const app = express();
  app.disable('x-powered-by');
  // Trust only local/private reverse-proxy subnets (e.g., nginx / Cloud Run ingress), never arbitrary public callers
  app.set('trust proxy', options.trustProxy ?? 'loopback, linklocal, uniquelocal');

  const dataDir = options.dataDir || DEFAULT_DATA_DIR;
  const { readSavedItineraries, updateSavedItineraries } =
    createSavedItineraryStore(dataDir);

  const getGeminiClient = () => createGeminiClient(options.geminiApiKeyOverride);
  const geminiConfigured = Boolean(resolveGeminiApiKey(options.geminiApiKeyOverride));

  // Iframe-compatible hardening headers (never set X-Frame-Options so AI Studio iframe preview renders cleanly)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), microphone=(self), geolocation=(self)'
    );
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', apiRateLimiter(options.rateLimitPerMin ?? 60));

  // Route-scoped JSON body size limits so large media endpoints keep their higher cap without bloating all routes
  const standardJsonParser = express.json({ limit: '2mb' });
  const heritageVisionJsonParser = express.json({ limit: '6mb' });
  const voiceAudioJsonParser = express.json({ limit: '8mb' });

  app.use((req, res, next) => {
    if (req.path === '/api/ai/heritage-recognize') {
      return heritageVisionJsonParser(req, res, next);
    }
    if (req.path === '/api/voice/transcribe') {
      return voiceAudioJsonParser(req, res, next);
    }
    return standardJsonParser(req, res, next);
  });

  readSavedItineraries();

  // Health & Transparency status
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured,
      destinationsCount: TAMIL_NADU_DESTINATIONS.length,
      uptimeSeconds: Math.round(process.uptime()),
      nodeEnv: process.env.NODE_ENV === 'production' ? 'production' : 'development',
      dataPolicy:
        'Verified architectural/ecological facts with cited URLs; historical seasonal demand indicators; deterministic Haversine route, budget, and sustainability calculations.',
    });
  });

  // Curated Tamil Nadu Destination Database
  app.get('/api/destinations', (_req, res) => {
    res.json({
      count: TAMIL_NADU_DESTINATIONS.length,
      destinations: TAMIL_NADU_DESTINATIONS,
    });
  });

  // Dynamic Tourism Balancing Engine API
  app.get('/api/balancing', (req, res) => {
    const hubId =
      typeof req.query.hubId === 'string' && req.query.hubId !== 'all'
        ? req.query.hubId
        : undefined;
    const recommendations = getDynamicBalancingRecommendations(hubId);
    res.json({
      count: recommendations.length,
      recommendations,
    });
  });

  // Saved Itineraries CRUD
  app.get('/api/saved-itineraries', (_req, res) => {
    const list = readSavedItineraries();
    res.json({ itineraries: list });
  });

  app.post('/api/saved-itineraries', async (req, res, next) => {
    try {
      const itinerary = req.body?.itinerary as unknown;
      if (!isValidSavedItineraryPayload(itinerary)) {
        res.status(400).json({
          error:
            'Valid itinerary object is required (valid id, title, days array, preferences, and budget).',
        });
        return;
      }
      const cleanId = itinerary.id.trim();
      const normalized: GeneratedItinerary = {
        ...itinerary,
        id: cleanId,
        title: itinerary.title.trim(),
      };
      const updated = await updateSavedItineraries((list) => [
        normalized,
        ...list.filter((item) => item.id !== cleanId),
      ]);
      res.json({ itineraries: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/saved-itineraries/:id', async (req, res, next) => {
    try {
      const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      if (!rawId || rawId.length > 100 || !/^[a-zA-Z0-9._-]+$/.test(rawId)) {
        res.status(400).json({ error: 'Invalid itinerary identifier.' });
        return;
      }
      const updated = await updateSavedItineraries((list) =>
        list.filter((item) => item.id !== rawId)
      );
      res.json({ itineraries: updated });
    } catch (err) {
      next(err);
    }
  });

  // Google Maps Platform Configuration (Browser-only public key; never leaks server-only key)
  app.get('/api/maps/config', (_req, res) => {
    const apiKey = getBrowserMapsApiKey(options.browserMapsApiKeyOverride);
    res.json({
      configured: Boolean(apiKey),
      provider: 'google-maps-platform',
      apiKey,
      mapId: 'DEMO_MAP_ID',
    });
  });

  app.post('/api/maps/compute-route', async (req, res) => {
    try {
      const apiKey = getServerMapsApiKey(options.serverMapsApiKeyOverride);
      if (!apiKey) {
        res.status(503).json({
          error:
            'Google Maps API key is not configured on the server. Enable Google Maps Platform to compute live road routes.',
        });
        return;
      }

      const { waypoints, travelMode = 'DRIVE' } = req.body as {
        waypoints?: Array<{ lat: number; lng: number }>;
        travelMode?: 'DRIVE' | 'TWO_WHEELER';
      };

      if (
        !Array.isArray(waypoints) ||
        waypoints.length < 2 ||
        waypoints.length > 10 ||
        waypoints.some(
          (wp) =>
            !wp ||
            typeof wp.lat !== 'number' ||
            typeof wp.lng !== 'number' ||
            !Number.isFinite(wp.lat) ||
            !Number.isFinite(wp.lng)
        )
      ) {
        res.status(400).json({
          error:
            'Provide between 2 and 10 valid geographic waypoints ({ lat, lng }).',
        });
        return;
      }

      const validMode = travelMode === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'DRIVE';
      const origin = waypoints[0];
      const destination = waypoints[waypoints.length - 1];
      const intermediates = waypoints.slice(1, -1).map((wp) => ({
        vehicleStopover: true,
        location: { latLng: { latitude: wp.lat, longitude: wp.lng } },
      }));

      const routeBody: Record<string, unknown> = {
        origin: {
          location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
        },
        destination: {
          location: {
            latLng: { latitude: destination.lat, longitude: destination.lng },
          },
        },
        travelMode: validMode,
        routingPreference: 'TRAFFIC_UNAWARE',
        computeAlternativeRoutes: false,
        units: 'METRIC',
      };

      if (intermediates.length > 0) {
        routeBody.intermediates = intermediates;
      }

      const upstreamRes = await executeWithTimeout(
        fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask':
              'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.duration,routes.legs.distanceMeters,routes.viewport',
          },
          body: JSON.stringify(routeBody),
        }),
        12000
      );

      const payload = (await upstreamRes.json().catch(() => ({}))) as {
        routes?: unknown[];
        error?: { status?: string; message?: string; code?: number };
      };

      if (
        upstreamRes.status === 429 ||
        payload?.error?.status === 'RESOURCE_EXHAUSTED'
      ) {
        res.status(429).json({
          error: {
            status: 'RESOURCE_EXHAUSTED',
            message:
              payload?.error?.message ||
              'Google Maps Routes API quota exceeded.',
          },
        });
        return;
      }

      if (!upstreamRes.ok) {
        res.status(upstreamRes.status >= 400 ? upstreamRes.status : 502).json({
          error:
            payload?.error?.message ||
            'Routes API failed to compute directions.',
        });
        return;
      }

      if (!Array.isArray(payload.routes) || payload.routes.length === 0) {
        res.status(404).json({
          error: 'No drivable route found between the selected waypoints.',
        });
        return;
      }

      res.json({
        provider: 'google-routes-api-v2',
        route: payload.routes[0],
      });
    } catch (error) {
      console.error('Routes API proxy error:', error);
      res.status(502).json({
        error:
          error instanceof Error
            ? error.message
            : 'Unable to reach routing service.',
      });
    }
  });

  // Live Weather Intelligence Endpoints (Open-Meteo Live Telemetry + NDMA SACHET/IMD Official CAP Warnings)
  app.get('/api/weather/overview', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      const batch = await fetchLiveWeatherBatch(forceRefresh);
      res.json(batch);
    } catch (error) {
      console.error('Weather overview fetch error:', error);
      res.status(503).json({
        offline: true,
        providerName: 'Open-Meteo Forecast API',
        error:
          error instanceof Error
            ? error.message
            : 'Unable to retrieve live weather telemetry from Open-Meteo.',
      });
    }
  });

  app.get('/api/weather/destination/:id', async (req, res) => {
    const dest = TAMIL_NADU_DESTINATIONS.find((d) => d.id === req.params.id);
    if (!dest) {
      res.status(404).json({ error: 'Destination not found in catalog.' });
      return;
    }

    try {
      const forceRefresh = req.query.refresh === '1';
      const batch = await fetchLiveWeatherBatch(forceRefresh);
      const report = batch.reportsByDestId[dest.id];
      if (!report) {
        res.status(503).json({
          offline: true,
          error: 'Weather telemetry unavailable for this destination.',
        });
        return;
      }
      res.json(report);
    } catch (error) {
      console.error(`Weather destination (${dest.id}) fetch error:`, error);
      res.status(503).json({
        offline: true,
        providerName: 'Open-Meteo Forecast API',
        error:
          error instanceof Error
            ? error.message
            : 'Unable to retrieve live weather telemetry.',
      });
    }
  });

  // Verified Nearby Help Services (OpenStreetMap Overpass API with 15-min cache & failover)
  const nearbyHelpCache = new Map<
    string,
    { expiresAt: number; payload: NearbyHelpApiResponse }
  >();

  app.get('/api/safety/nearby-help', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusRaw = Number(req.query.radiusMeters);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 7.0 ||
      lat > 14.5 ||
      lng < 75.5 ||
      lng > 81.5
    ) {
      res.status(400).json({
        status: 'unavailable',
        error: 'Provide valid Tamil Nadu region coordinates (lat, lng).',
      });
      return;
    }

    const label =
      typeof req.query.label === 'string' && req.query.label.trim()
        ? req.query.label.trim().slice(0, 80)
        : `${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E`;

    const safeRadius = Number.isFinite(radiusRaw) ? radiusRaw : 12000;
    const radiusMeters = Math.min(25000, Math.max(2000, Math.round(safeRadius)));
    const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)},${radiusMeters}`;
    const cached = nearbyHelpCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      res.json({
        ...cached.payload,
        isCached: true,
        queryCenter: { lat, lng, label },
        helpPoints: attachVerifiedDistances(cached.payload.helpPoints, {
          lat,
          lng,
        }),
      });
      return;
    }

    const overpassQl = `[out:json][timeout:10];(nwr["amenity"~"^(hospital|clinic|police|pharmacy|fire_station)$"](around:${radiusMeters},${lat.toFixed(5)},${lng.toFixed(5)}););out center 55;`;
    const mirrors = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
    ];

    let lastError = 'Overpass service unreachable.';
    for (const endpoint of mirrors) {
      const controller = new AbortController();
      const abortTimer = setTimeout(() => controller.abort(), 7000);
      try {
        const upstream = await executeWithTimeout(
          fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
              'User-Agent': 'TourX-AI-Safety-Intelligence/1.0',
            },
            body: `data=${encodeURIComponent(overpassQl)}`,
            signal: controller.signal,
          }),
          7500,
          'OpenStreetMap Overpass API timeout'
        );

        if (!upstream.ok) {
          lastError = `Overpass returned HTTP ${upstream.status}`;
          continue;
        }

        const data = (await upstream.json()) as {
          elements?: OverpassRawElement[];
          osm3s?: { timestamp_osm_base?: string };
        };

        const verifiedAtIso =
          data.osm3s?.timestamp_osm_base || new Date().toISOString();
        const parsed = parseOverpassHelpElements(
          Array.isArray(data.elements) ? data.elements : [],
          verifiedAtIso
        );
        const withDistances = attachVerifiedDistances(parsed, { lat, lng }).slice(
          0,
          40
        );

        const payload: NearbyHelpApiResponse = {
          status: 'verified_live',
          providerName: 'OpenStreetMap (Overpass API)',
          providerUrl: 'https://www.openstreetmap.org/',
          queryCenter: { lat, lng, label },
          radiusMeters,
          fetchedAtIso: new Date().toISOString(),
          isCached: false,
          note:
            withDistances.length > 0
              ? `Verified ${withDistances.length} OpenStreetMap medical, police, pharmacy, and rescue facilities within ${(
                  radiusMeters / 1000
                ).toFixed(0)} km.`
              : `No mapped emergency facilities returned by OpenStreetMap within ${(
                  radiusMeters / 1000
                ).toFixed(0)} km. State 112/108/100 dispatch remains active with cellular signal.`,
          helpPoints: withDistances,
        };

        setBoundedCache(nearbyHelpCache, cacheKey, {
          expiresAt: Date.now() + 15 * 60 * 1000,
          payload,
        });

        res.json(payload);
        return;
      } catch (err) {
        lastError =
          err instanceof Error ? err.message : 'Overpass timeout or network error';
      } finally {
        clearTimeout(abortTimer);
      }
    }

    res.status(503).json({
      status: 'unavailable',
      providerName: 'OpenStreetMap (Overpass API)',
      providerUrl: 'https://www.openstreetmap.org/',
      queryCenter: { lat, lng, label },
      radiusMeters,
      fetchedAtIso: new Date().toISOString(),
      isCached: false,
      note: `Unable to fetch live nearby hospitals/police right now (${lastError}). Showing cached snapshot if previously downloaded, plus official state emergency dispatch numbers.`,
      helpPoints: [],
    } satisfies NearbyHelpApiResponse);
  });

  // ===========================================================================
  // LIVE LOCAL BUSINESS & ARTISAN DISCOVERY PROXY (OpenStreetMap Overpass API)
  // Queries mapped craft workshops, shops, regional restaurants, homestays & museums.
  // ===========================================================================
  const marketplaceCache = new Map<
    string,
    { expiresAt: number; payload: MarketplaceDiscoverResponse }
  >();

  app.get('/api/marketplace/discover', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusRaw = Number(req.query.radiusMeters);
    const destId =
      typeof req.query.destinationId === 'string' && req.query.destinationId.trim()
        ? req.query.destinationId.trim().slice(0, 64)
        : undefined;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 7.0 ||
      lat > 14.5 ||
      lng < 75.5 ||
      lng > 81.5
    ) {
      res.status(400).json({
        status: 'unavailable',
        error: 'Provide valid Tamil Nadu region coordinates (lat, lng).',
      });
      return;
    }

    const label =
      typeof req.query.label === 'string' && req.query.label.trim()
        ? req.query.label.trim().slice(0, 80)
        : `${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E`;

    const safeRadius = Number.isFinite(radiusRaw) ? radiusRaw : 10000;
    const radiusMeters = Math.min(20000, Math.max(2000, Math.round(safeRadius)));
    const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)},${radiusMeters},${destId || ''}`;
    const cached = marketplaceCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      res.json({
        ...cached.payload,
        isCached: true,
        queryCenter: { lat, lng, label },
        osmListings: attachBusinessDistances(cached.payload.osmListings, {
          lat,
          lng,
        }),
      });
      return;
    }

    const overpassQl = `[out:json][timeout:10];(nwr["craft"](around:${radiusMeters},${lat.toFixed(5)},${lng.toFixed(5)});nwr["shop"~"^(craft|handicraft|fabric|silk|pottery|art|musical_instrument|florist|tea|coffee|spices|confectionery)$"](around:${radiusMeters},${lat.toFixed(5)},${lng.toFixed(5)});nwr["amenity"~"^(restaurant|cafe)$"](around:${radiusMeters},${lat.toFixed(5)},${lng.toFixed(5)});nwr["tourism"~"^(guest_house|hostel|chalet|museum|gallery)$"](around:${radiusMeters},${lat.toFixed(5)},${lng.toFixed(5)}););out center 60;`;

    const mirrors = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
    ];

    let lastError = 'Overpass service unreachable.';
    for (const endpoint of mirrors) {
      const controller = new AbortController();
      const abortTimer = setTimeout(() => controller.abort(), 7000);
      try {
        const upstream = await executeWithTimeout(
          fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
              'User-Agent': 'TourX-AI-Local-Discovery/1.0',
            },
            body: `data=${encodeURIComponent(overpassQl)}`,
            signal: controller.signal,
          }),
          7500,
          'OpenStreetMap Overpass API timeout'
        );

        if (!upstream.ok) {
          lastError = `Overpass returned HTTP ${upstream.status}`;
          continue;
        }

        const data = (await upstream.json()) as {
          elements?: OverpassMarketplaceElement[];
          osm3s?: { timestamp_osm_base?: string };
        };

        const verifiedAtIso =
          data.osm3s?.timestamp_osm_base || new Date().toISOString();
        const parsed = parseOverpassBusinessElements(
          Array.isArray(data.elements) ? data.elements : [],
          verifiedAtIso,
          destId,
          label
        );
        const withDistances = attachBusinessDistances(parsed, { lat, lng }).slice(
          0,
          45
        );

        const payload: MarketplaceDiscoverResponse = {
          status: 'verified_live',
          providerName: 'OpenStreetMap (Overpass API)',
          providerUrl: 'https://www.openstreetmap.org/',
          queryCenter: { lat, lng, label },
          radiusMeters,
          fetchedAtIso: new Date().toISOString(),
          isCached: false,
          note:
            withDistances.length > 0
              ? `Discovered ${withDistances.length} live OpenStreetMap artisans, local shops, restaurants, homestays, and cultural venues within ${(
                  radiusMeters / 1000
                ).toFixed(0)} km.`
              : `No mapped Overpass businesses found within ${(
                  radiusMeters / 1000
                ).toFixed(0)} km. Showing curated official GI registry craft clusters.`,
          osmListings: withDistances,
        };

        setBoundedCache(marketplaceCache, cacheKey, {
          expiresAt: Date.now() + 15 * 60 * 1000,
          payload,
        });

        res.json(payload);
        return;
      } catch (err) {
        lastError =
          err instanceof Error ? err.message : 'Overpass timeout or network error';
      } finally {
        clearTimeout(abortTimer);
      }
    }

    res.status(503).json({
      status: 'unavailable',
      providerName: 'OpenStreetMap (Overpass API)',
      providerUrl: 'https://www.openstreetmap.org/',
      queryCenter: { lat, lng, label },
      radiusMeters,
      fetchedAtIso: new Date().toISOString(),
      isCached: false,
      note: `Live Overpass query unavailable (${lastError}). Displaying verified official GI-registry listings and any cached offline snapshot.`,
      osmListings: [],
    } satisfies MarketplaceDiscoverResponse);
  });

  // AI Trip Planner Endpoint (Grounded in Curated Dataset + Deterministic Calculations + 10-Language Output)
  app.post('/api/ai/plan-trip', async (req, res) => {
    try {
      const rawPrefs = req.body?.preferences as Partial<TripPreferences> | undefined;
      const languageCode =
        typeof req.body?.languageCode === 'string' && req.body.languageCode.trim()
          ? req.body.languageCode.trim().slice(0, 12)
          : 'ta';
      const languageName =
        typeof req.body?.languageName === 'string' && req.body.languageName.trim()
          ? req.body.languageName.trim().slice(0, 40)
          : 'Tamil';

      if (
        !rawPrefs ||
        typeof rawPrefs.startingCity !== 'string' ||
        !rawPrefs.startingCity.trim() ||
        typeof rawPrefs.durationDays !== 'number' ||
        !Number.isFinite(rawPrefs.durationDays)
      ) {
        res.status(400).json({
          error:
            'Missing required trip preferences (startingCity, durationDays).',
        });
        return;
      }

      const prefs = normalizeTripPreferences(rawPrefs);

      // 1. Build deterministic baseline (guarantees accurate distances, budget estimates, and sustainability score)
      const baseItinerary = buildDeterministicItinerary(prefs);

      const ai = getGeminiClient();
      if (!ai) {
        res.json({ itinerary: baseItinerary });
        return;
      }

      // 2. Enrich day-by-day narratives with centralized Gemini planner model in the user's selected language
      const stopsSummary = baseItinerary.days
        .map(
          (d, i) =>
            `Day ${i + 1}: ${d.destinationName} (${d.district} District, Category: ${d.category}, Hidden Gem: ${d.isHiddenGem}, Leg Distance: ${d.legDistanceKm} km, Highlight: ${d.localArtisanHighlight})`
        )
        .join('\n');

      const prompt = `You are TourX AI, the official Tamil Nadu Tourism Innovation Challenge 2026 planning engine.
Create a deeply authentic, culturally grounded day-by-day travel narrative for this sequenced Tamil Nadu itinerary.
IMPORTANT LANGUAGE REQUIREMENT: Write all text fields (title, aiNarrativeSummary, culturalEtiquetteTips, and all morningActivity, afternoonActivity, eveningAndCulinary descriptions) in natural, culturally respectful ${languageName} (language code: ${languageCode}). Preserve proper place names and UNESCO/Ramsar references accurately.

Starting City: ${prefs.startingCity}
Duration: ${prefs.durationDays} days
Travelers: ${prefs.travelersCount}
Target Budget: INR ${prefs.totalBudgetINR} (Calculated Estimate: INR ${baseItinerary.budget.grandTotalINR})
Transport Mode: ${prefs.transportMode}
Accommodation Tier: ${prefs.stayTier}
Pace: ${prefs.pacePreference}
Mobility & Accessibility Preference: ${prefs.accessibilityPreference || 'standard'}
Custom Traveler Notes: ${prefs.customNotes || 'None provided'}

Sequenced Stops:
${stopsSummary}

Strict Honesty Rules:
- Do NOT invent fake live crowd numbers, live hotel prices, or unverified statistics.
- Do NOT fabricate step-free or wheelchair certifications unless noted as general courtyard/transit guidance to verify locally.
- Highlight authentic Tamil Nadu architectural history, GI-tagged crafts, regional cuisine, and low-impact travel habits.
- Provide exactly ${baseItinerary.days.length} day entries matching the sequenced stops in order.`;

      const response = await executeWithTimeout(
        ai.models.generateContent({
          model: AI_MODELS.ITINERARY_PLANNER,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description:
                    'Evocative editorial title for this Tamil Nadu itinerary in the requested language.',
                },
                aiNarrativeSummary: {
                  type: Type.STRING,
                  description:
                    '2-3 sentence editorial overview explaining the route logic, cultural thread, and sustainability balance in the requested language.',
                },
                culturalEtiquetteTips: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    '3 specific cultural and environmental etiquette tips for the regions visited in the requested language.',
                },
                dayNarratives: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      morningActivity: { type: Type.STRING },
                      afternoonActivity: { type: Type.STRING },
                      eveningAndCulinary: { type: Type.STRING },
                    },
                    required: [
                      'morningActivity',
                      'afternoonActivity',
                      'eveningAndCulinary',
                    ],
                  },
                },
              },
              required: [
                'title',
                'aiNarrativeSummary',
                'culturalEtiquetteTips',
                'dayNarratives',
              ],
            },
          },
        }),
        AI_TIMEOUT_MS.PLAN_TRIP
      );

      const parsed = parseJsonModelOutput<Record<string, unknown>>(response.text, {});
      let appliedAiFields = false;
      if (typeof parsed.title === 'string' && parsed.title.trim()) {
        baseItinerary.title = parsed.title.trim().slice(0, 180);
        appliedAiFields = true;
      }
      if (
        typeof parsed.aiNarrativeSummary === 'string' &&
        parsed.aiNarrativeSummary.trim()
      ) {
        baseItinerary.aiNarrativeSummary = parsed.aiNarrativeSummary
          .trim()
          .slice(0, 1200);
        appliedAiFields = true;
      }
      if (Array.isArray(parsed.culturalEtiquetteTips)) {
        const cleanTips = parsed.culturalEtiquetteTips
          .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          .map((t) => t.trim().slice(0, 320))
          .slice(0, 4);
        if (cleanTips.length > 0) {
          baseItinerary.culturalEtiquetteTips = cleanTips;
          appliedAiFields = true;
        }
      }
      if (Array.isArray(parsed.dayNarratives)) {
        const aiDayNarratives = parsed.dayNarratives;
        baseItinerary.days = baseItinerary.days.map((day, idx) => {
          const aiDay = aiDayNarratives[idx] as
            | Record<string, unknown>
            | undefined;
          if (!aiDay || typeof aiDay !== 'object') return day;
          return {
            ...day,
            morningActivity:
              typeof aiDay.morningActivity === 'string' &&
              aiDay.morningActivity.trim()
                ? aiDay.morningActivity.trim().slice(0, 600)
                : day.morningActivity,
            afternoonActivity:
              typeof aiDay.afternoonActivity === 'string' &&
              aiDay.afternoonActivity.trim()
                ? aiDay.afternoonActivity.trim().slice(0, 600)
                : day.afternoonActivity,
            eveningAndCulinary:
              typeof aiDay.eveningAndCulinary === 'string' &&
              aiDay.eveningAndCulinary.trim()
                ? aiDay.eveningAndCulinary.trim().slice(0, 600)
                : day.eveningAndCulinary,
          };
        });
        appliedAiFields = true;
      }
      if (appliedAiFields) {
        baseItinerary.generationSource = 'gemini-ai-grounded';
      }

      res.json({ itinerary: baseItinerary });
    } catch (err) {
      console.error('Gemini trip planning fallback triggered:', err);
      const safePrefs = normalizeTripPreferences(
        req.body?.preferences as Partial<TripPreferences> | undefined
      );
      const fallbackItinerary = buildDeterministicItinerary(safePrefs);
      res.json({
        itinerary: fallbackItinerary,
        warning:
          'Generated using deterministic route & budget engine (AI narrative enrichment temporarily unavailable).',
      });
    }
  });

  // AI Tourism Copilot Endpoint (Conversational Q&A + Live Itinerary Modification Actions in 10 Languages)
  app.post('/api/ai/copilot', async (req, res) => {
    try {
      const {
        message,
        currentItinerary,
        languageCode: rawLanguageCode,
        languageName: rawLanguageName,
      } = (req.body || {}) as {
        message?: unknown;
        currentItinerary?: unknown;
        languageCode?: unknown;
        languageName?: unknown;
      };
      const languageCode = sanitizeShortLangParam(rawLanguageCode, 'ta', 12);
      const languageName = sanitizeShortLangParam(rawLanguageName, 'Tamil', 40);

      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Please enter a travel question.' });
        return;
      }
      if (message.trim().length > 1500) {
        res.status(400).json({ error: 'Question must be 1500 characters or fewer.' });
        return;
      }

      const ai = getGeminiClient();
      const catalogContext = TAMIL_NADU_DESTINATIONS.map(
        (d) =>
          `- ${d.id}: ${d.name} (${d.district}, ${d.category}, Demand: ${d.typicalDemandLevel}, HiddenGem: ${d.isHiddenGem}, Daily Comfort Est: INR ${d.estimatedDailyCostINR.comfort_hotel}, Craft/Food: ${d.localCraftOrFood}, Railhead: ${d.nearestRailhead})`
      ).join('\n');

      const safeItinerary = isValidSavedItineraryPayload(currentItinerary)
        ? currentItinerary
        : null;
      const activeTripContext = safeItinerary
        ? `Current Active Itinerary: "${safeItinerary.title.slice(0, 140)}"
Starting City: ${safeItinerary.preferences.startingCity}, Duration: ${safeItinerary.preferences.durationDays} days, Travelers: ${safeItinerary.preferences.travelersCount}
Transport: ${safeItinerary.preferences.transportMode}, Stay: ${safeItinerary.preferences.stayTier}
Estimated Total Cost: INR ${safeItinerary.budget.grandTotalINR} (Target Budget: INR ${safeItinerary.budget.userTargetBudgetINR})
Sustainability Score: ${safeItinerary.sustainability.totalScore}/100 (${safeItinerary.sustainability.metrics.estimatedTotalCO2Kg} kg CO2e)
Stops: ${safeItinerary.days.slice(0, 14).map((d) => `${d.destinationName} (${d.destinationId})`).join(' -> ')}`
        : 'No active itinerary selected yet.';

      if (!ai) {
        const fallbackReplies: Record<string, string> = {
          ta: 'எமது தமிழ்நாடு சுற்றுலா தரவுத்தளத்தின்படி: கூட்ட நெரிசலைக் குறைத்து நிலைத்தன்மை மதிப்பெண்ணை உயர்த்த, ஊட்டி, கொடைக்கானல் அல்லது மாமல்லபுரம் போன்ற அதிக நெரிசல் உள்ள இடங்களுக்குப் பதிலாக கோத்தகிரி, மேகமலை, கொல்லிமலை, கங்கைகொண்ட சோழபுரம் அல்லது செட்டிநாடு (காரைக்குடி) போன்ற மறைந்திருக்கும் நவரத்தினங்களைத் தேர்வு செய்யலாம். தெற்கு ரயில்வே மற்றும் அரசுப் பேருந்து (TNSTC) மூலம் பயணிப்பது கார்பன் உமிழ்வை 28 gCO₂/pkm ஆகக் குறைக்கிறது.',
          hi: 'हमारे तमिलनाडु पर्यटन डेटाबेस के अनुसार: भीड़ कम करने और अपने स्थिरता स्कोर को बढ़ाने के लिए, ऊटी, कोडाइकनाल या मामल्लपुरम जैसे अधिक भीड़ वाले केंद्रों के स्थान पर कोटागिरी, मेघमलाई, कोल्ली हिल्स, गंगईकोंडा चोलपुरम या चेट्टिनाड (कराइकुडी) जैसे छुपे रत्नों को चुनें। दक्षिणी रेलवे और TNSTC बसों का उपयोग कार्बन उत्सर्जन को 28 gCO₂/pkm तक कम करता है।',
        };
        res.json({
          reply:
            fallbackReplies[languageCode] ||
            `Based on our curated Tamil Nadu Tourism dataset: If you are looking to reduce crowds and improve your Sustainability Score, consider pairing or swapping high-demand hubs (like Ooty, Kodaikanal, or Mamallapuram) with verified Hidden Gems such as Kotagiri, Meghamalai, Kolli Hills, Gangaikonda Cholapuram, or Chettinad (Karaikudi). Switching intercity transit to Southern Railway + TNSTC buses cuts transport carbon intensity to 28 gCO₂/pkm.`,
          sourceLabel: 'Deterministic Fallback',
          suggestedAction: {
            label:
              languageCode === 'ta'
                ? 'ரயில் + EV கூட்டுப் பயணத்திற்கு மாற்றுக'
                : 'Switch to Rail + EV Hybrid & Hidden Gems',
            description:
              'Optimize active itinerary for lower carbon footprint and quieter artisan corridors.',
            setTransportMode: 'ev_train_hybrid' as TransportMode,
          },
        });
        return;
      }

      const systemPrompt = `You are the TourX AI Tourism Copilot for Tamil Nadu.
You help travelers explore Tamil Nadu's heritage, hill stations, coastal wetlands, GI-tagged crafts, and cuisine, and you can propose 1-click modifications to their active itinerary.

LANGUAGE INSTRUCTION: Respond in natural, fluent, culturally respectful ${languageName} (language code: ${languageCode}). Also write 'actionLabel' and 'actionDescription' in ${languageName}.

Curated Tamil Nadu Destination Catalog (28 Verified Destinations):
${catalogContext}

${activeTripContext}

Important Rules:
1. Never fabricate live crowd sensors, live ticket prices, or fake statistics. Explicitly distinguish verified historical/ecological facts from planning estimates.
2. Keep answers concise, warm, and practical (mention nearest railheads, best seasons, GI crafts, and temple/biosphere etiquette).
3. If the user asks to reduce budget, boost sustainability, avoid crowds, or add a specific destination from the catalog, populate 'suggestedAction' with valid fields:
   - swapDestinationId: must be one of the exact destination IDs from the catalog above (or empty string if not applicable)
   - setTransportMode: one of 'rail_bus' | 'ev_train_hybrid' | 'private_sedan' | 'suv_self_drive' (or empty string)
   - setStayTier: one of 'homestay_eco' | 'comfort_hotel' | 'heritage_boutique' (or empty string)`;

      const response = await executeWithTimeout(
        ai.models.generateContent({
          model: AI_MODELS.COPILOT,
          contents: message.trim(),
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  'Clear, well-structured answer to the traveler question in the requested language.',
              },
              hasSuggestedAction: {
                type: Type.BOOLEAN,
                description:
                  'True if an actionable itinerary modification is recommended.',
              },
              actionLabel: {
                type: Type.STRING,
                description:
                  'Short button label for the itinerary modification in the requested language (under 8 words).',
              },
              actionDescription: {
                type: Type.STRING,
                description: '1-sentence explanation of what the change does in the requested language.',
              },
              swapDestinationId: {
                type: Type.STRING,
                description:
                  'Optional destination ID from catalog to include in the itinerary.',
              },
              setTransportMode: {
                type: Type.STRING,
                description:
                  'Optional transport mode: rail_bus, ev_train_hybrid, private_sedan, or suv_self_drive.',
              },
              setStayTier: {
                type: Type.STRING,
                description:
                  'Optional stay tier: homestay_eco, comfort_hotel, or heritage_boutique.',
              },
            },
            required: ['reply', 'hasSuggestedAction'],
          },
        },
      }),
        15000
      );

      const parsed = parseJsonModelOutput<{
        reply?: unknown;
        hasSuggestedAction?: unknown;
        actionLabel?: unknown;
        actionDescription?: unknown;
        swapDestinationId?: unknown;
        setTransportMode?: unknown;
        setStayTier?: unknown;
      }>(response.text, {});
      const validModes: TransportMode[] = [
        'rail_bus',
        'ev_train_hybrid',
        'private_sedan',
        'suv_self_drive',
      ];
      const validStays: StayTier[] = [
        'homestay_eco',
        'comfort_hotel',
        'heritage_boutique',
      ];
      const validDest =
        typeof parsed.swapDestinationId === 'string'
          ? TAMIL_NADU_DESTINATIONS.find((d) => d.id === parsed.swapDestinationId)
          : undefined;
      const modeCandidate = validModes.includes(parsed.setTransportMode as TransportMode)
        ? (parsed.setTransportMode as TransportMode)
        : undefined;
      const stayCandidate = validStays.includes(parsed.setStayTier as StayTier)
        ? (parsed.setStayTier as StayTier)
        : undefined;

      const suggestedItineraryAction =
        parsed.hasSuggestedAction === true &&
        typeof parsed.actionLabel === 'string' &&
        parsed.actionLabel.trim() &&
        (validDest || modeCandidate || stayCandidate)
          ? {
              label: parsed.actionLabel.trim().slice(0, 100),
              description:
                typeof parsed.actionDescription === 'string' &&
                parsed.actionDescription.trim()
                  ? parsed.actionDescription.trim().slice(0, 260)
                  : 'Apply recommended change to your active itinerary.',
              swapDestinationId: validDest ? validDest.id : undefined,
              setTransportMode: modeCandidate,
              setStayTier: stayCandidate,
            }
          : undefined;

      res.json({
        reply:
          typeof parsed.reply === 'string' && parsed.reply.trim()
            ? parsed.reply.trim().slice(0, 2500)
            : 'I can help you plan routes, compare low-demand alternatives, or optimize your Tamil Nadu travel budget.',
        sourceLabel: `Gemini AI (${languageName}) + Curated TN Dataset`,
        suggestedAction: suggestedItineraryAction,
      });
    } catch (error) {
      console.error('Gemini copilot error:', error);
      res.status(502).json({
        error:
          'Unable to reach the AI Copilot right now. You can still use the interactive Trip Planner, Dynamic Balancing Engine, and Budget Optimizer directly.',
      });
    }
  });

  // AI Heritage Storyteller Endpoint ("Tell Me the Story" in 10 Indian Languages + English)
  app.post('/api/ai/storyteller', async (req, res) => {
    const rawBody = (req.body || {}) as {
      destinationId?: unknown;
      mode?: unknown;
      languageCode?: unknown;
      languageName?: unknown;
    };
    const destinationId =
      typeof rawBody.destinationId === 'string'
        ? rawBody.destinationId.trim().slice(0, 80)
        : '';
    const mode = rawBody.mode;
    const languageCode = sanitizeShortLangParam(rawBody.languageCode, 'en', 12);
    const languageName = sanitizeShortLangParam(rawBody.languageName, 'English', 40);

    if (!destinationId) {
      res.status(400).json({ error: 'destinationId string is required.' });
      return;
    }

    const dest = TAMIL_NADU_DESTINATIONS.find((d) => d.id === destinationId);
    if (!dest) {
      res.status(404).json({ error: 'Destination not found in curated database.' });
      return;
    }

    const curatedStory = HERITAGE_STORIES[dest.id];
    const validMode: StoryMode =
      mode === 'family' || mode === 'detailed' ? mode : 'concise';

    const buildOfflineFallback = () => {
      const baseText = curatedStory
        ? curatedStory.offlineStoriesByMode[validMode]
        : validMode === 'family'
        ? `${dest.name} (${dest.tamilName}) in ${dest.district} District is a remarkable place for families to explore! ${dest.description} Visitors can also experience ${dest.localCraftOrFood}.`
        : validMode === 'detailed'
        ? `${dest.name} (${dest.district} District, ${dest.region}): ${dest.description} Verified Fact: ${dest.architecturalOrEcologicalFact} Nearest Railhead: ${dest.nearestRailhead}.`
        : `${dest.name} (${dest.district} District): ${dest.shortTagline} ${dest.architecturalOrEcologicalFact}`;

      return {
        destinationId: dest.id,
        destinationName: dest.name,
        mode: validMode,
        languageCode,
        languageName,
        isLiveAI: false,
        sourceBadge: 'Curated Offline Heritage Archive (Non-AI Fallback)',
        storyText: baseText,
        verificationNote:
          curatedStory?.verificationNote ||
          `Verified against ${dest.verifiedSources.map((s) => s.title).join('; ')}.`,
      };
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.json(buildOfflineFallback());
      return;
    }

    try {
      const modeInstructions =
        validMode === 'concise'
          ? 'Write a concise, engaging 3-4 sentence historical and cultural summary.'
          : validMode === 'family'
          ? 'Write a warm, family-friendly story (4-5 sentences) suitable for children and parents that brings the architecture, ecology, and artisans to life without inventing myths as facts.'
          : 'Write a detailed architectural, epigraphic, and historical narrative (2 paragraphs) citing specific construction periods, dynasties, materials, and GI-tagged crafts.';

      const prompt = `You are the TourX AI Heritage Storyteller for Tamil Nadu.
Narrate the verified heritage story of "${dest.name}" (${dest.tamilName}, ${dest.district} District) in the language: ${languageName} (language code: ${languageCode}).

Mode requested: ${validMode.toUpperCase()} — ${modeInstructions}

Strict Grounding Facts (DO NOT invent dates, dynasties, or UNESCO statuses outside these verified records):
- Category & Region: ${dest.category}, ${dest.region}
- Description: ${dest.description}
- Verified Architectural/Ecological Fact: ${dest.architecturalOrEcologicalFact}
- Local GI Craft / Culinary: ${dest.localCraftOrFood}
- Curated Era Details: ${curatedStory ? `${curatedStory.dynastyOrEra} | ${curatedStory.unescoOrMonumentStatus} | ${curatedStory.historicalIntro}` : 'Verified District & Tourism Records'}
- Verification Note: ${curatedStory?.verificationNote || 'Verified via official Government of Tamil Nadu and ASI sources.'}

Important Rules:
1. Write the response entirely in ${languageName} (${languageCode}), preserving proper historical names, dates (e.g., 1010 CE, ~580 BCE, 1984), and UNESCO/Ramsar reference numbers accurately.
2. Distinguish verified historical facts from literary or oral traditions.`;

      const response = await executeWithTimeout(
        ai.models.generateContent({
          model: AI_MODELS.HERITAGE_STORYTELLER,
          contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              storyText: {
                type: Type.STRING,
                description: `The heritage story written in ${languageName}.`,
              },
              verificationNote: {
                type: Type.STRING,
                description: `A 1-sentence historical source verification note in ${languageName}.`,
              },
            },
            required: ['storyText', 'verificationNote'],
          },
        },
      }),
        15000
      );

      const parsed = parseJsonModelOutput<{
        storyText?: unknown;
        verificationNote?: unknown;
      }>(response.text, {});
      if (typeof parsed.storyText !== 'string' || !parsed.storyText.trim()) {
        res.json(buildOfflineFallback());
        return;
      }

      res.json({
        destinationId: dest.id,
        destinationName: dest.name,
        mode: validMode,
        languageCode,
        languageName,
        isLiveAI: true,
        sourceBadge: `Gemini AI · Grounded in Verified ${dest.district} Records`,
        storyText: parsed.storyText.trim().slice(0, 4000),
        verificationNote:
          typeof parsed.verificationNote === 'string' &&
          parsed.verificationNote.trim()
            ? parsed.verificationNote.trim().slice(0, 500)
            : curatedStory?.verificationNote || dest.architecturalOrEcologicalFact,
      });
    } catch (err) {
      console.error('AI Heritage Storyteller fallback triggered:', err);
      res.json(buildOfflineFallback());
    }
  });

  // =========================================================================
  // AI HERITAGE IMAGE RECOGNITION ENDPOINT (Server-Side Gemini Vision)
  // =========================================================================
  app.post('/api/ai/heritage-recognize', async (req, res) => {
    try {
      const rawBody = (req.body || {}) as {
        imageBase64?: unknown;
        mimeType?: unknown;
        languageCode?: unknown;
        languageName?: unknown;
      };
      const imageBase64 = typeof rawBody.imageBase64 === 'string' ? rawBody.imageBase64 : undefined;
      const mimeType = typeof rawBody.mimeType === 'string' ? rawBody.mimeType : undefined;
      const languageCode =
        typeof rawBody.languageCode === 'string' && rawBody.languageCode.trim()
          ? rawBody.languageCode.trim().slice(0, 12)
          : 'en';
      const languageName =
        typeof rawBody.languageName === 'string' && rawBody.languageName.trim()
          ? rawBody.languageName.trim().slice(0, 40)
          : 'English';

      const validation = validateUploadedImagePayload(mimeType, imageBase64);
      if (!validation.valid || !validation.cleanBase64 || !validation.normalizedMimeType) {
        res.status(validation.httpStatus || 400).json({
          error: validation.reason || 'Invalid image payload.',
        });
        return;
      }

      const modelName = AI_MODELS.HERITAGE_VISION;

      if (options.heritageRecognizerOverride) {
        const parsed = await options.heritageRecognizerOverride({
          cleanBase64: validation.cleanBase64,
          normalizedMimeType: validation.normalizedMimeType,
          languageCode,
          languageName,
        });
        const normalized = normalizeRecognitionResult(
          parsed,
          TAMIL_NADU_DESTINATIONS,
          modelName
        );
        res.json(normalized);
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Server-side GEMINI_API_KEY is not configured. Live AI heritage recognition is unavailable; consult verified offline heritage archives instead.',
        });
        return;
      }

      const catalogContext = TAMIL_NADU_DESTINATIONS.map(
        (d) =>
          `- ${d.id}: ${d.name} (${d.district} District, ${d.category}) — ${d.architecturalOrEcologicalFact}`
      ).join('\n');

      const visionPrompt = `You are a Principal Computer Vision & Archaeological Heritage Specialist for TourX AI (Tamil Nadu, India).

Examine the uploaded image carefully and determine whether it depicts one of the curated Tamil Nadu heritage monuments/sites listed below.

STRICT HONESTY & ANTI-HALLUCINATION RULES:
1. If the image shows an unrelated object (food, person selfie, modern car, generic room, pets, blank screen, non-Tamil Nadu landmark like Taj Mahal / Eiffel Tower / Angkor Wat), or is too blurry/obstructed to recognize reliably, set:
   - isTamilNaduHeritage: false
   - matchedDestinationId: ""
   - confidenceScore: <= 0.30
   - Explain honestly in architecturalSummary and uncertaintyNote why it is not a verified match.
2. NEVER exaggerate confidence. Use:
   - >= 0.85 ONLY when unmistakably identifiable architectural silhouette/carving features match cleanly (e.g., Brihadeeswarar 13-tier pyramidal vimana, Mamallapuram twin coastal Shore Temple towers, Meenakshi colorful tiered gopurams, Thiruvalluvar offshore 133ft statue, Athangudi/Chettinad courtyard facade, Gingee stepped hill fort).
   - 0.70–0.84 for probable match with partial angle/occlusions.
   - 0.40–0.69 for weak resemblance where the traveler must verify manually.
3. Write architecturalSummary, visualCues, and uncertaintyNote in ${languageName} (language code: ${languageCode}), preserving exact historical names and matching ONLY IDs from the curated list below:

SUPPORTED TAMIL NADU SITES:
${catalogContext}`;

      const response = await executeWithTimeout(
        ai.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType: validation.normalizedMimeType,
                    data: validation.cleanBase64,
                  },
                },
                { text: visionPrompt },
              ],
            },
          ],
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isTamilNaduHeritage: {
                  type: Type.BOOLEAN,
                  description:
                    'True only if the photo depicts a recognized Tamil Nadu monument/heritage location from the curated list.',
                },
                matchedDestinationId: {
                  type: Type.STRING,
                  description:
                    'Exact destination id from the curated list (e.g., thanjavur, mamallapuram, madurai), or empty string if unrecognized.',
                },
                monumentName: {
                  type: Type.STRING,
                  description:
                    'Monument name if matched, or brief neutral description of scene if non-heritage.',
                },
                confidenceScore: {
                  type: Type.NUMBER,
                  description:
                    'Calibrated visual recognition confidence from 0.0 to 1.0.',
                },
                visualCues: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    'Specific visible architectural or geographical features noticed in the image.',
                },
                dynastyAndPeriod: {
                  type: Type.STRING,
                  description:
                    'Verified dynasty and construction era if recognized, else empty string.',
                },
                architecturalSummary: {
                  type: Type.STRING,
                  description:
                    'Short grounded explanation of visible architectural features or why the image could not be verified.',
                },
                uncertaintyNote: {
                  type: Type.STRING,
                  description:
                    'Honest explanation of recognition certainty, viewing angle limitations, or non-match reason.',
                },
              },
              required: [
                'isTamilNaduHeritage',
                'matchedDestinationId',
                'monumentName',
                'confidenceScore',
                'visualCues',
                'architecturalSummary',
                'uncertaintyNote',
              ],
            },
          },
        }),
        AI_TIMEOUT_MS.HERITAGE_VISION
      );

      const parsed = parseJsonModelOutput<RawGeminiHeritageOutput>(
        response.text,
        {
          isTamilNaduHeritage: false,
          confidenceScore: 0,
          uncertaintyNote:
            'Vision model returned a non-JSON response; unable to match structure reliably.',
        }
      );
      const normalized = normalizeRecognitionResult(
        parsed,
        TAMIL_NADU_DESTINATIONS,
        modelName
      );
      res.json(normalized);
    } catch (err) {
      console.error('AI Heritage Recognition failed:', err);
      res.status(503).json({
        error:
          err instanceof Error
            ? err.message
            : 'Heritage vision analysis failed temporarily. Try another angle or check connectivity.',
      });
    }
  });

  // =========================================================================
  // 3D MULTILINGUAL VOICE TRAVEL ASSISTANT ENDPOINTS
  // =========================================================================

  // 1. Speech-to-Text Audio Transcription (Tamil, Tanglish, English & 10 Indian Languages)
  app.post('/api/voice/transcribe', async (req, res) => {
      try {
        const { audioBase64, mimeType = 'audio/webm', languageName = 'Tamil', languageCode = 'ta' } =
          (req.body || {}) as {
            audioBase64?: string;
            mimeType?: string;
            languageName?: string;
            languageCode?: string;
          };

        if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.trim().length < 24) {
          res.status(400).json({
            error: 'Valid recorded audio payload is required for transcription.',
          });
          return;
        }

        const cleanBase64 = audioBase64.replace(/^data:audio\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
        if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
          res.status(400).json({ error: 'Invalid base64 audio encoding.' });
          return;
        }

        const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
        if (estimatedBytes > 5_500_000) {
          res.status(413).json({
            error: 'Audio recording exceeds the 5.5 MB transcription limit.',
          });
          return;
        }

        const cleanMime = String(mimeType).split(';')[0].trim().toLowerCase();
        const allowedMimes = new Set([
          'audio/webm',
          'audio/wav',
          'audio/wave',
          'audio/mp3',
          'audio/mpeg',
          'audio/mp4',
          'audio/ogg',
          'audio/aac',
          'audio/flac',
        ]);
        const normalizedMime = allowedMimes.has(cleanMime) ? cleanMime : 'audio/webm';

        const ai = getGeminiClient();
        if (!ai) {
          res.status(503).json({
            error:
              'Server speech transcription key is not configured. Use browser live dictation or type your command below.',
          });
          return;
        }

        const response = await executeWithTimeout(
          ai.models.generateContent({
            model: AI_MODELS.VOICE_TRANSCRIBE,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: normalizedMime,
                    data: cleanBase64,
                  },
                },
                {
                  text: `Transcribe the spoken audio accurately in its original spoken language(s). The speaker may use ${languageName} (${languageCode}), English, or Tamil-English mixed speech (Tanglish, e.g. "Ooty pakkam hidden gems enna iruku" or "Madurai 3 days trip plan pannu"). Return ONLY the verbatim transcribed text without translation, explanations, or quotation marks.`,
                },
              ],
            },
          }),
          AI_TIMEOUT_MS.VOICE_TRANSCRIBE
        );

        const transcript = (response.text || '').trim().replace(/^["']|["']$/g, '');
        if (!transcript) {
          res.status(422).json({
            error:
              'No clear speech detected in the recording. Please speak closer to the microphone or type your question.',
          });
          return;
        }

        res.json({
          transcript,
          model: AI_MODELS.VOICE_TRANSCRIBE,
        });
      } catch (err) {
        console.error('Voice transcription error:', err);
        res.status(502).json({
          error:
            err instanceof Error
              ? `Speech transcription failed: ${err.message}`
              : 'Unable to transcribe audio recording.',
        });
      }
    }
  );

  // 2. Multilingual Voice Travel Command & Grounded Planning Engine
  app.post('/api/voice/command', async (req, res) => {
    try {
      const {
        utterance,
        currentPreferences,
        weatherReportsByDestId,
        languageCode: rawLanguageCode,
        languageName: rawLanguageName,
      } = (req.body || {}) as {
        utterance?: unknown;
        currentPreferences?: TripPreferences;
        weatherReportsByDestId?: Record<string, DestinationWeatherReport>;
        languageCode?: unknown;
        languageName?: unknown;
      };
      const languageCode = sanitizeShortLangParam(rawLanguageCode, 'ta', 12);
      const languageName = sanitizeShortLangParam(rawLanguageName, 'Tamil', 40);

      if (typeof utterance !== 'string' || !utterance.trim()) {
        res.status(400).json({ error: 'Please speak or type a travel command.' });
        return;
      }
      if (utterance.trim().length > 1200) {
        res.status(400).json({ error: 'Voice command exceeds 1200 character limit.' });
        return;
      }

      const safePrefs = normalizeTripPreferences(
        currentPreferences as Partial<TripPreferences> | undefined
      );

      // Deterministic reference evaluation (guarantees grounded fallback + accurate metrics)
      const deterministicResult = evaluateDeterministicVoiceCommand({
        utterance: utterance.trim(),
        currentPreferences: safePrefs,
        languageCode,
        weatherReportsByDestId,
      });

      const ai = getGeminiClient();
      if (!ai) {
        res.json(deterministicResult);
        return;
      }

      const activeItin = buildDeterministicItinerary(safePrefs);
      const mentioned = findMentionedDestinations(utterance.trim());
      const relevantIds = new Set<string>([
        ...(safePrefs.selectedDestinationIds || []),
        ...mentioned.map((d) => d.id),
        ...(deterministicResult.referencedDestinationIds || []),
      ]);

      const weatherContext = Array.from(relevantIds)
        .map((id) => {
          const rep = weatherReportsByDestId?.[id];
          if (
            !rep ||
            typeof rep !== 'object' ||
            !rep.current ||
            !Number.isFinite(rep.current.temperatureC) ||
            !rep.travelAssessment
          ) {
            return null;
          }
          return `${rep.destinationName || id} (${id}): ${Math.round(rep.current.temperatureC)}°C, ${rep.current.conditionLabel || ''}, Rain Prob ${rep.current.precipitationProbabilityPercent ?? 0}%, Advisory: ${rep.travelAssessment.status} - ${rep.travelAssessment.summary || ''}`;
        })
        .filter(Boolean)
        .join('\n');

      const heritageContext = Array.from(relevantIds)
        .map((id) => {
          const st = HERITAGE_STORIES[id];
          if (!st) return null;
          return `${st.destinationName} (${id}): Era=${st.dynastyOrEra}. Summary=${st.historicalIntro} Note=${st.verificationNote}`;
        })
        .filter(Boolean)
        .join('\n');

      const catalogList = TAMIL_NADU_DESTINATIONS.map(
        (d) =>
          `${d.id} | ${d.name} (${d.tamilName}) | ${d.district} | Demand:${d.typicalDemandLevel} | HiddenGem:${d.isHiddenGem} | HomestayINR:${d.estimatedDailyCostINR.homestay_eco} | Alts:${d.balancedAlternativeIds.join(',')} | Craft/Food:${d.localCraftOrFood}`
      ).join('\n');

      const systemInstruction = `You are TourX AI, a warm, intelligent Tamil Nadu Voice Travel Assistant.
The user may speak or write in ${languageName} (${languageCode}), English, or Tamil-English mixed speech (Tanglish, e.g., "Ooty pakkam hidden gems enna iruku", "budget kammi pannu", "3-day Madurai trip plan pannu").

OUTPUT LANGUAGE: Write 'spokenReply', 'displayAnswer', 'detectedLanguageNote', and 'mutationSummary' naturally in ${languageName} (${languageCode}). If the user clearly spoke Tanglish/English and languageCode is 'ta', natural polite spoken Tamil (without stiff machine jargon) is great; ensure place names stay clear.
CRITICAL TTS RULE: 'spokenReply' MUST be concise (2 to 4 crisp sentences), conversational plain text with NO markdown asterisks (*), bullet symbols, hashes (#), or URLs so Text-to-Speech reads it naturally.

ACTIVE TRIP STATE:
- Starting City: ${safePrefs.startingCity}, Days: ${safePrefs.durationDays}, Travelers: ${safePrefs.travelersCount}
- Transport: ${safePrefs.transportMode}, Stay: ${safePrefs.stayTier}
- Current Stops: ${(safePrefs.selectedDestinationIds || []).join(', ')}
- Est. Total Cost: INR ${activeItin.budget.grandTotalINR}, Sustainability Score: ${activeItin.sustainability.totalScore}/100

CURATED 28 DESTINATIONS:
${catalogList}

${weatherContext ? `LIVE WEATHER SNAPSHOT:\n${weatherContext}\n` : ''}
${heritageContext ? `VERIFIED HERITAGE ARCHIVE:\n${heritageContext}\n` : ''}

STRICT GROUNDING RULES:
1. NEVER invent weather telemetry, ticket prices, or live crowd percentages. Only state facts present above.
2. When the user requests modifying their trip (planning days, adding a stop, adding Chettinad food 'chettinad-karaikudi', reducing budget via 'rail_bus'/'homestay_eco', or swapping crowded places), set 'hasMutation: true' and provide exact valid catalog IDs, TransportMode ('rail_bus'|'ev_train_hybrid'|'private_sedan'|'suv_self_drive'), StayTier ('homestay_eco'|'comfort_hotel'|'heritage_boutique'), or StartingCity. Tell the user briefly to confirm the staged change below (do not pretend it is already saved).
3. For heritage questions (like Meenakshi Amman Temple -> madurai), set 'hasMutation: false' unless they explicitly ask to add it.`;

      const response = await executeWithTimeout(
        ai.models.generateContent({
          model: AI_MODELS.VOICE_COMMAND,
          contents: utterance.trim(),
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedLanguageNote: { type: Type.STRING },
                intent: {
                  type: Type.STRING,
                  description:
                    'One of: plan_trip, find_hidden_gems, reduce_budget, balance_crowds, add_destination, heritage_story, weather_check, general_qa',
                },
                spokenReply: {
                  type: Type.STRING,
                  description: 'Plain natural spoken response in 2-4 sentences with no markdown symbols.',
                },
                displayAnswer: {
                  type: Type.STRING,
                  description: 'Clear readable answer for the conversation transcript.',
                },
                weatherNote: {
                  type: Type.STRING,
                  description: 'Optional concise note citing live Open-Meteo telemetry if present.',
                },
                referencedDestinationIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                hasMutation: { type: Type.BOOLEAN },
                mutationSummary: { type: Type.STRING },
                durationDays: { type: Type.INTEGER },
                startingCity: { type: Type.STRING },
                addDestinationIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                setDestinationIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                replaceOldId: { type: Type.STRING },
                replaceNewId: { type: Type.STRING },
                setTransportMode: { type: Type.STRING },
                setStayTier: { type: Type.STRING },
                prioritizeHiddenGems: { type: Type.BOOLEAN },
              },
              required: [
                'intent',
                'spokenReply',
                'displayAnswer',
                'hasMutation',
                'referencedDestinationIds',
              ],
            },
          },
        }),
        20000
      );

      const parsed = parseJsonModelOutput<Record<string, any>>(response.text, {});
      const validIds = new Set(TAMIL_NADU_DESTINATIONS.map((d) => d.id));
      const validIntents = new Set<VoiceIntentKind>([
        'plan_trip',
        'find_hidden_gems',
        'reduce_budget',
        'balance_crowds',
        'add_destination',
        'heritage_story',
        'weather_check',
        'general_qa',
      ]);
      const validCities = new Set<StartingCity>([
        'Chennai',
        'Coimbatore',
        'Madurai',
        'Tiruchirappalli',
        'Bengaluru',
        'Kochi',
      ]);
      const validModes = new Set<TransportMode>([
        'rail_bus',
        'ev_train_hybrid',
        'private_sedan',
        'suv_self_drive',
      ]);
      const validStays = new Set<StayTier>([
        'homestay_eco',
        'comfort_hotel',
        'heritage_boutique',
      ]);

      const safeIntent: VoiceIntentKind = validIntents.has(parsed.intent)
        ? parsed.intent
        : deterministicResult.intent;

      let proposedMutation: VoiceProposedItineraryMutation | undefined = undefined;
      if (parsed.hasMutation) {
        const candidate: VoiceProposedItineraryMutation = {
          summary:
            parsed.mutationSummary ||
            deterministicResult.proposedMutation?.summary ||
            'Update active itinerary',
        };
        if (
          typeof parsed.durationDays === 'number' &&
          parsed.durationDays >= 1 &&
          parsed.durationDays <= 14
        ) {
          candidate.durationDays = Math.round(parsed.durationDays);
        }
        if (validCities.has(parsed.startingCity)) {
          candidate.startingCity = parsed.startingCity;
        }
        if (Array.isArray(parsed.addDestinationIds)) {
          const filtered = parsed.addDestinationIds.filter((id: string) =>
            validIds.has(id)
          );
          if (filtered.length > 0) candidate.addDestinationIds = filtered;
        }
        if (Array.isArray(parsed.setDestinationIds)) {
          const filtered = parsed.setDestinationIds.filter((id: string) =>
            validIds.has(id)
          );
          if (filtered.length > 0) candidate.setDestinationIds = filtered;
        }
        if (validIds.has(parsed.replaceOldId) && validIds.has(parsed.replaceNewId)) {
          candidate.replaceStop = {
            oldId: parsed.replaceOldId,
            newId: parsed.replaceNewId,
          };
        }
        if (validModes.has(parsed.setTransportMode)) {
          candidate.setTransportMode = parsed.setTransportMode;
        }
        if (validStays.has(parsed.setStayTier)) {
          candidate.setStayTier = parsed.setStayTier;
        }
        if (typeof parsed.prioritizeHiddenGems === 'boolean') {
          candidate.prioritizeHiddenGems = parsed.prioritizeHiddenGems;
        }

        const hasConcreteField = Boolean(
          candidate.durationDays ||
            candidate.startingCity ||
            candidate.addDestinationIds?.length ||
            candidate.setDestinationIds?.length ||
            candidate.replaceStop ||
            candidate.setTransportMode ||
            candidate.setStayTier
        );

        proposedMutation = hasConcreteField
          ? candidate
          : deterministicResult.proposedMutation;
      }

      const safeReferenced = Array.isArray(parsed.referencedDestinationIds)
        ? parsed.referencedDestinationIds.filter((id: string) => validIds.has(id))
        : deterministicResult.referencedDestinationIds;

      const replyPayload: VoiceCommandResponse = {
        transcriptUsed: utterance.trim(),
        detectedLanguageNote:
          parsed.detectedLanguageNote || deterministicResult.detectedLanguageNote,
        intent: safeIntent,
        spokenReply: stripMarkdownForSpeech(
          parsed.spokenReply || deterministicResult.spokenReply
        ),
        displayAnswer: parsed.displayAnswer || deterministicResult.displayAnswer,
        sourceMode: 'gemini-ai',
        weatherNote: parsed.weatherNote || deterministicResult.weatherNote,
        referencedDestinationIds:
          safeReferenced.length > 0
            ? safeReferenced
            : deterministicResult.referencedDestinationIds,
        proposedMutation,
      };

      res.json(replyPayload);
    } catch (err) {
      console.error('Voice command Gemini fallback triggered:', err);
      const {
        utterance = '',
        currentPreferences,
        weatherReportsByDestId,
        languageCode = 'ta',
      } = (req.body || {}) as {
        utterance?: string;
        currentPreferences?: TripPreferences;
        weatherReportsByDestId?: Record<string, DestinationWeatherReport>;
        languageCode?: string;
      };
      if (!utterance.trim()) {
        res.status(400).json({ error: 'Please provide a travel command.' });
        return;
      }
      const fallbackPrefs = normalizeTripPreferences(
        currentPreferences as Partial<TripPreferences> | undefined
      );
      const fallback = evaluateDeterministicVoiceCommand({
        utterance: utterance.trim(),
        currentPreferences: fallbackPrefs,
        languageCode,
        weatherReportsByDestId,
      });
      res.json(fallback);
    }
  });

  // 3. Natural Neural Text-to-Speech Synthesis (Gemini 3.8 Flash Lite TTS -> WAV)
  app.post('/api/voice/tts', async (req, res) => {
    try {
      const {
        text,
        languageName: rawLanguageName,
        voiceName = 'Kore',
      } = (req.body || {}) as {
        text?: unknown;
        languageName?: unknown;
        voiceName?: string;
      };
      const languageName = sanitizeShortLangParam(rawLanguageName, 'Tamil', 40);

      if (typeof text !== 'string') {
        res.status(400).json({ error: 'Text string is required for speech synthesis.' });
        return;
      }

      const cleaned = stripMarkdownForSpeech(text);
      if (!cleaned) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }
      if (cleaned.length > 2000) {
        res.status(400).json({ error: 'Speech synthesis text exceeds 2000 character limit.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          fallbackToBrowserSpeech: true,
          error: 'Gemini TTS unavailable without API key.',
        });
        return;
      }

      const validVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
      const selectedVoice = validVoices.has(voiceName) ? voiceName : 'Kore';

      const response = await executeWithTimeout(
        ai.models.generateContent({
          model: AI_MODELS.VOICE_TTS,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleaned.slice(0, 1200),
                  speechMetadata: {
                    style: `Warm, clear, welcoming cultural travel concierge speaking naturally in ${languageName}`,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice },
              },
            },
          },
        }),
        AI_TIMEOUT_MS.VOICE_TTS
      );

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({
          fallbackToBrowserSpeech: true,
          error: 'Empty audio buffer returned by TTS service.',
        });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: inlineData?.mimeType || 'audio/wav',
        model: AI_MODELS.VOICE_TTS,
        voiceName: selectedVoice,
      });
    } catch (err) {
      console.error('Voice TTS synthesis error:', err);
      res.status(502).json({
        fallbackToBrowserSpeech: true,
        error:
          err instanceof Error
            ? `TTS service error: ${err.message}`
            : 'Unable to synthesize neural speech.',
      });
    }
  });

  // Consistent 404 JSON response for unmatched /api/* endpoints
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'Requested API endpoint does not exist.',
    });
  });

  // Consistent JSON Error Handling Middleware (malformed JSON, payload limit exceeded, unexpected runtime errors)
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        return next(err);
      }

      const bodyErr = err as {
        status?: number;
        statusCode?: number;
        type?: string;
        message?: string;
      };

      if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
        res.status(413).json({
          error: 'Request payload exceeds maximum allowed size.',
        });
        return;
      }

      if (
        err instanceof SyntaxError ||
        bodyErr?.type === 'entity.parse.failed' ||
        bodyErr?.status === 400
      ) {
        res.status(400).json({
          error: 'Malformed JSON request body.',
        });
        return;
      }

      console.error(`Unhandled API error on ${req.method} ${req.originalUrl}:`, err);
      res.status(bodyErr?.statusCode || 500).json({
        error: 'Internal server error.',
      });
    }
  );

  return app;
}

export async function startServer() {
  const app = createApp();
  const httpServer = http.createServer(app);
  let vite: Awaited<ReturnType<typeof createViteServer>> | null = null;

  // Vite middleware for development or static serving in production
  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    vite = await createViteServer({
      server: {
        middlewareMode: true,
        // Always bind Vite's WebSocket server to httpServer so @vite/client never falls back to port 24678,
        // while keeping HMR updates & file watching disabled when DISABLE_HMR=true.
        ws: { server: httpServer },
        hmr: !hmrDisabled,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TourX AI server running on http://0.0.0.0:${PORT}`);
  });

  const gracefulShutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down TourX AI server gracefully...`);
    const forceTimer = setTimeout(() => process.exit(0), 5000);
    forceTimer.unref();
    httpServer.close(() => {
      if (vite) {
        vite
          .close()
          .catch(() => undefined)
          .finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };

  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => gracefulShutdown('SIGINT'));

  return httpServer;
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === __filename &&
  process.env.TOURX_DISABLE_AUTO_START !== '1';

if (isDirectExecution) {
  startServer();
}
