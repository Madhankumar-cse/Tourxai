import {
  DestinationWeatherReport,
  WeatherBatchResponse,
} from '../types/tourism';

const CLIENT_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes client cache

let cachedOverview: {
  expiresAt: number;
  data: WeatherBatchResponse;
} | null = null;

let inflightOverview: Promise<WeatherBatchResponse> | null = null;

export async function fetchLiveWeatherOverview(
  forceRefresh = false
): Promise<WeatherBatchResponse> {
  const now = Date.now();
  if (!forceRefresh && cachedOverview && now < cachedOverview.expiresAt) {
    return {
      ...cachedOverview.data,
      isCached: true,
    };
  }

  if (!forceRefresh && inflightOverview) {
    return inflightOverview;
  }

  const run = async (): Promise<WeatherBatchResponse> => {
    const url = forceRefresh
      ? '/api/weather/overview?refresh=1'
      : '/api/weather/overview';
    const response = await fetch(url);
    const payload = (await response.json().catch(() => ({}))) as
      | WeatherBatchResponse
      | { error?: string; offline?: boolean };

    if (!response.ok || !('reportsByDestId' in payload)) {
      const msg =
        'error' in payload && payload.error
          ? payload.error
          : `Live weather service unavailable (HTTP ${response.status}).`;
      throw new Error(msg);
    }

    cachedOverview = {
      expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
      data: payload,
    };
    return payload;
  };

  inflightOverview = run();
  try {
    return await inflightOverview;
  } finally {
    inflightOverview = null;
  }
}

export async function fetchDestinationWeather(
  destinationId: string,
  forceRefresh = false
): Promise<DestinationWeatherReport> {
  if (!forceRefresh && cachedOverview && Date.now() < cachedOverview.expiresAt) {
    const existing = cachedOverview.data.reportsByDestId[destinationId];
    if (existing) {
      return {
        ...existing,
        isCached: true,
      };
    }
  }

  const url = forceRefresh
    ? `/api/weather/destination/${encodeURIComponent(destinationId)}?refresh=1`
    : `/api/weather/destination/${encodeURIComponent(destinationId)}`;
  const response = await fetch(url);
  const payload = (await response.json().catch(() => ({}))) as
    | DestinationWeatherReport
    | { error?: string };

  if (!response.ok || !('current' in payload)) {
    const msg =
      'error' in payload && payload.error
        ? payload.error
        : `Unable to fetch live weather for destination (HTTP ${response.status}).`;
    throw new Error(msg);
  }
  return payload;
}

export function formatObservedTimeIST(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }) + ' IST';
  } catch {
    return isoString;
  }
}

export function formatClockTimeIST(isoString: string): string {
  if (!isoString) return '—';
  // Open-Meteo sunrise/sunset comes as YYYY-MM-DDTHH:MM local time
  const hhmmMatch = isoString.match(/T(\d{2}:\d{2})/);
  if (hhmmMatch) {
    const [hStr, mStr] = hhmmMatch[1].split(':');
    const h = Number(hStr);
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${mStr} ${suffix}`;
  }
  return isoString;
}
