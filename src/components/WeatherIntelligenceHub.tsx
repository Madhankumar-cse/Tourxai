import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  CloudRain,
  Compass,
  Droplets,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  Destination,
  DestinationWeatherReport,
  WeatherBatchResponse,
} from '../types/tourism';
import { SupportedLanguageCode } from '../i18n/translations';
import { getWeatherStrings } from '../i18n/weatherTranslations';
import {
  formatClockTimeIST,
  formatObservedTimeIST,
} from '../utils/weatherClient';

const LazyWeather3DCanvas = lazy(() =>
  import('../three/Weather3DCanvas').then((m) => ({
    default: m.Weather3DCanvas,
  }))
);

interface WeatherIntelligenceHubProps {
  destinations: Destination[];
  weatherData: WeatherBatchResponse | null;
  weatherLoading: boolean;
  weatherError: string | null;
  onRefreshWeather: () => void;
  selectedLanguage: SupportedLanguageCode;
  selectedTripIds: string[];
  onToggleDestinationInTrip: (id: string) => void;
  onReplaceDestinationInTrip: (oldId: string, newId: string) => void;
  onOpenDestinationIn3DMap: (id: string) => void;
}

export const WeatherIntelligenceHub: React.FC<WeatherIntelligenceHubProps> = ({
  destinations,
  weatherData,
  weatherLoading,
  weatherError,
  onRefreshWeather,
  selectedLanguage,
  selectedTripIds,
  onToggleDestinationInTrip,
  onReplaceDestinationInTrip,
  onOpenDestinationIn3DMap,
}) => {
  const w = getWeatherStrings(selectedLanguage);
  const [selectedDestId, setSelectedDestId] = useState<string>(
    destinations[0]?.id || 'ooty-udhagamandalam'
  );
  const [regionFilter, setRegionFilter] = useState<string>('ALL');

  const selectedDestination = useMemo(
    () =>
      destinations.find((d) => d.id === selectedDestId) || destinations[0],
    [destinations, selectedDestId]
  );

  const activeReport: DestinationWeatherReport | null =
    weatherData?.reportsByDestId[selectedDestination?.id] || null;

  // Gather statewide alerts: official IMD/NDMA CAP bulletins first, then destination threshold warnings
  const statewideAlerts = useMemo(() => {
    if (!weatherData) return [];
    const seen = new Set<string>();
    const combined = [...weatherData.officialAlerts];
    combined.forEach((a) => seen.add(a.id));

    for (const report of Object.values(weatherData.reportsByDestId)) {
      for (const al of report.alerts) {
        if (!seen.has(al.id)) {
          seen.add(al.id);
          combined.push(al);
        }
      }
    }
    return combined.sort((a, b) => {
      if (a.isOfficialBulletin !== b.isOfficialBulletin) {
        return a.isOfficialBulletin ? -1 : 1;
      }
      const order = { severe: 0, warning: 1, advisory: 2 };
      return order[a.severity] - order[b.severity];
    });
  }, [weatherData]);

  const filteredComparisonList = useMemo(() => {
    return destinations.filter(
      (d) => regionFilter === 'ALL' || d.region === regionFilter
    );
  }, [destinations, regionFilter]);

  const isSelectedInTrip = Boolean(
    selectedDestination && selectedTripIds.includes(selectedDestination.id)
  );

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#DFCEB8]">
        <div>
          <p className="text-xs font-semibold text-[#854E25] mb-1.5">
            {w.pageKicker}
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1810] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {w.pageTitle}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-stone-600 max-w-3xl leading-relaxed">
            {w.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {weatherData && (
            <div className="text-xs text-stone-500 text-end">
              <p className="font-mono tabular-nums">
                {w.lastUpdatedLabel}:{' '}
                <strong className="text-[#2A1810]">
                  {formatObservedTimeIST(weatherData.fetchedAtIso)}
                </strong>
              </p>
              <p className="text-[11px]">
                {w.dataSourceLabel}: {weatherData.providerName} ·{' '}
                {weatherData.isCached ? 'Cached (10m TTL)' : 'Live Sync'}
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={weatherLoading}
            onClick={onRefreshWeather}
            className="px-4 py-2.5 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] transition-colors inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`}
            />
            <span>{w.refreshNowBtn}</span>
          </button>
        </div>
      </div>

      {/* Loading / Honest Offline Error State (Never Invent Fake Data) */}
      {weatherLoading && !weatherData && (
        <div className="p-8 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl flex items-center justify-center gap-3 text-sm text-stone-700">
          <Compass className="w-5 h-5 text-[#2A1810] animate-spin shrink-0" />
          <span>{w.loadingLiveText}</span>
        </div>
      )}

      {weatherError && !weatherData && (
        <div
          role="alert"
          className="p-6 bg-rose-50 border border-rose-200 rounded-2xl space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-semibold text-rose-950">
                {w.offlineErrorTitle}
              </h2>
              <p className="text-xs text-rose-900 mt-1">{weatherError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshWeather}
            className="px-4 py-2 text-xs font-semibold bg-rose-800 text-white rounded-lg hover:bg-rose-900 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{w.retryBtn}</span>
          </button>
        </div>
      )}

      {weatherError && weatherData && (
        <div
          role="alert"
          className="p-4 bg-amber-50 border border-amber-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Live weather refresh failed — showing previously synced data ({formatObservedTimeIST(weatherData.fetchedAtIso)}).
              </p>
              <p className="text-[11px] opacity-90 mt-0.5">{weatherError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshWeather}
            className="px-3 py-1.5 text-xs font-semibold bg-amber-800 text-white rounded-lg hover:bg-amber-900 shrink-0 cursor-pointer"
          >
            {w.retryBtn}
          </button>
        </div>
      )}

      {weatherData && selectedDestination && (
        <>
          {/* 1. OFFICIAL & MEASURED WEATHER ALERTS FEED */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#DFCEB8]">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#A46434] shrink-0" />
                <h2 className="font-display text-lg font-semibold text-[#2A1810]">
                  {w.officialAlertsHeading} ({statewideAlerts.length})
                </h2>
              </div>
              <p className="text-[11px] text-stone-500">
                {weatherData.alertsFeedNote}
              </p>
            </div>

            {statewideAlerts.length === 0 ? (
              <p className="text-xs text-emerald-900 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5">
                {w.noActiveSevereAlerts}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-64 overflow-y-auto pe-1">
                {statewideAlerts.slice(0, 8).map((alert) => {
                  const tone =
                    alert.severity === 'severe'
                      ? 'bg-rose-50/80 border-rose-300 text-rose-950'
                      : alert.severity === 'warning'
                      ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                      : 'bg-stone-50 border-stone-200 text-stone-900';
                  return (
                    <div
                      key={alert.id}
                      className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${tone}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold">
                          {alert.isOfficialBulletin
                            ? w.officialBulletinTag
                            : w.thresholdAdvisoryTag}
                        </span>
                        <span className="font-mono tabular-nums opacity-80">
                          {formatObservedTimeIST(alert.issuedAtIso)}
                        </span>
                      </div>
                      <p className="font-semibold text-xs leading-snug">
                        {alert.title}
                      </p>
                      <p className="text-[11px] opacity-90 leading-relaxed line-clamp-2">
                        {alert.description}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] opacity-85">
                        <span>
                          {w.issuingAuthorityLabel}:{' '}
                          <strong>{alert.authority}</strong>
                        </span>
                        {alert.affectedDestinationIds[0] && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedDestId(alert.affectedDestinationIds[0])
                            }
                            className="underline font-semibold cursor-pointer"
                          >
                            Inspect Stop →
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. DESTINATION SELECTOR & MAIN SPLIT: 3D ATMOSPHERE + LIVE METRICS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT (7 cols): Destination Selector + 3D Atmospheric Visualizer + 7-Day Forecast */}
            <div className="lg:col-span-7 space-y-5">
              <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <label
                      htmlFor="weather-dest-select"
                      className="text-xs font-semibold text-[#854E25] block mb-1"
                    >
                      {w.weather3DStageHeading}
                    </label>
                    <select
                      id="weather-dest-select"
                      value={selectedDestination.id}
                      onChange={(e) => setSelectedDestId(e.target.value)}
                      className="px-3 py-2 text-sm font-semibold bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] focus:outline-none focus:ring-2 focus:ring-[#A46434]"
                    >
                      {destinations.map((dest) => {
                        const r = weatherData.reportsByDestId[dest.id];
                        return (
                          <option key={dest.id} value={dest.id}>
                            {dest.name} ({dest.district})
                            {r
                              ? ` · ${Math.round(r.current.temperatureC)}°C · ${r.current.conditionLabel}`
                              : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenDestinationIn3DMap(selectedDestination.id)
                      }
                      className="px-3 py-2 text-xs font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] rounded-lg hover:bg-[#E8DAC8]/55 cursor-pointer"
                    >
                      View on 3D Map
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onToggleDestinationInTrip(selectedDestination.id)
                      }
                      className={`px-3 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer ${
                        isSelectedInTrip
                          ? 'bg-[#1F5E3B] text-white'
                          : 'bg-[#2A1810] text-white hover:bg-[#462A1D]'
                      }`}
                    >
                      {isSelectedInTrip ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isSelectedInTrip ? 'In Trip' : w.addToTripBtn}
                      </span>
                    </button>
                  </div>
                </div>

                {/* 3D Volumetric Weather Diorama */}
                <Suspense
                  fallback={
                    <div className="h-[360px] rounded-2xl border border-[#DFCEB8] bg-[#FAF4EB] flex items-center justify-center text-xs text-stone-600 gap-2">
                      <Compass className="w-4 h-4 animate-spin text-[#2A1810]" />
                      <span>Initializing 3D Atmospheric Visualizer...</span>
                    </div>
                  }
                >
                  <LazyWeather3DCanvas
                    destination={selectedDestination}
                    report={activeReport}
                    heightClassName="h-[340px] sm:h-[380px]"
                  />
                </Suspense>

                {/* 7-Day Daily Forecast Strip */}
                {activeReport && (
                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center justify-between text-xs">
                      <h3 className="font-semibold text-[#2A1810]">
                        {w.forecast7DayHeading} ·{' '}
                        {selectedDestination.name.split(' (')[0]}
                      </h3>
                      <a
                        href={activeReport.providerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-[#2A1810] hover:text-[#854E25] underline inline-flex items-center gap-1"
                      >
                        <span>{activeReport.providerName}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                      {activeReport.dailyForecast.map((day, idx) => {
                        const dt = new Date(`${day.date}T00:00:00`);
                        const label =
                          idx === 0
                            ? 'Today'
                            : dt.toLocaleDateString('en-IN', {
                                weekday: 'short',
                                day: 'numeric',
                              });
                        const rainy =
                          day.rainProbabilityMaxPercent >= 60 ||
                          day.precipitationSumMm >= 5;
                        return (
                          <div
                            key={day.date}
                            className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                              idx === 0
                                ? 'bg-[#2A1810] text-white border-[#2A1810]'
                                : 'bg-[#FAF4EB] text-[#2A1810] border-[#DFCEB8]'
                            }`}
                          >
                            <p
                              className={`text-[11px] font-semibold ${
                                idx === 0 ? 'text-amber-300' : 'text-stone-500'
                              }`}
                            >
                              {label}
                            </p>
                            <p className="font-mono tabular-nums font-bold text-sm">
                              {Math.round(day.tempMaxC)}°{' '}
                              <span
                                className={`font-normal text-[11px] ${
                                  idx === 0 ? 'text-stone-300' : 'text-stone-500'
                                }`}
                              >
                                / {Math.round(day.tempMinC)}°
                              </span>
                            </p>
                            <p className="text-[10px] leading-tight line-clamp-1">
                              {day.conditionLabel}
                            </p>
                            <p
                              className={`text-[10px] font-mono tabular-nums flex items-center gap-1 ${
                                idx === 0
                                  ? 'text-sky-200'
                                  : rainy
                                  ? 'text-sky-800 font-semibold'
                                  : 'text-stone-500'
                              }`}
                            >
                              <CloudRain className="w-3 h-3 shrink-0" />
                              <span>{day.rainProbabilityMaxPercent}%</span>
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT (5 cols): Live Metrics + Travel Assessment + Calmer/Cooler Alternatives */}
            <div className="lg:col-span-5 space-y-5">
              {activeReport && (
                <>
                  {/* Telemetry Grid */}
                  <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#DFCEB8]">
                      <div>
                        <p className="text-xs text-stone-500">
                          {selectedDestination.district} ·{' '}
                          {activeReport.elevationMeters !== null
                            ? `${activeReport.elevationMeters} m ASL`
                            : selectedDestination.region}
                        </p>
                        <h2 className="font-display text-2xl font-semibold text-[#2A1810] mt-0.5">
                          {activeReport.current.conditionLabel}
                        </h2>
                      </div>
                      <div className="text-end">
                        <span className="font-mono tabular-nums text-3xl font-bold text-[#2A1810]">
                          {Math.round(activeReport.current.temperatureC)}°C
                        </span>
                        <span className="block text-[11px] text-stone-500 font-mono tabular-nums">
                          {w.feelsLikeLabel}:{' '}
                          {Math.round(activeReport.current.feelsLikeC)}°C
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-1">
                        <span className="text-stone-500 flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5 text-[#854E25]" />
                          <span>{w.humidityLabel}</span>
                        </span>
                        <span className="font-mono tabular-nums text-base font-bold text-[#2A1810] block">
                          {Math.round(activeReport.current.humidityPercent)}%
                        </span>
                      </div>

                      <div className="p-3 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-1">
                        <span className="text-stone-500 flex items-center gap-1.5">
                          <Wind className="w-3.5 h-3.5 text-[#854E25]" />
                          <span>{w.windLabel}</span>
                        </span>
                        <span className="font-mono tabular-nums text-base font-bold text-[#2A1810] block">
                          {Math.round(activeReport.current.windSpeedKmh)} /{' '}
                          {Math.round(activeReport.current.windGustsKmh)} km/h
                        </span>
                      </div>

                      <div className="p-3 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-1">
                        <span className="text-stone-500 flex items-center gap-1.5">
                          <CloudRain className="w-3.5 h-3.5 text-[#854E25]" />
                          <span>{w.rainProbLabel}</span>
                        </span>
                        <span className="font-mono tabular-nums text-base font-bold text-[#2A1810] block">
                          {activeReport.current.precipitationProbabilityPercent}%{' '}
                          <span className="text-[11px] font-normal text-stone-500">
                            ({activeReport.current.rainMm.toFixed(1)} mm)
                          </span>
                        </span>
                      </div>

                      <div className="p-3 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-1">
                        <span className="text-stone-500 flex items-center gap-1.5">
                          <Sun className="w-3.5 h-3.5 text-[#A46434]" />
                          <span>{w.sunriseSunsetLabel}</span>
                        </span>
                        <div className="font-mono tabular-nums text-xs font-semibold text-[#2A1810] flex items-center gap-2 pt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Sunrise className="w-3 h-3 text-[#A46434]" />
                            {formatClockTimeIST(activeReport.current.sunriseIso)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Sunset className="w-3 h-3 text-stone-600" />
                            {formatClockTimeIST(activeReport.current.sunsetIso)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-stone-500 font-mono tabular-nums">
                      Observed:{' '}
                      {formatObservedTimeIST(activeReport.current.observedAtIso)} ·{' '}
                      Cloud cover {Math.round(activeReport.current.cloudCoverPercent)}%
                    </p>
                  </div>

                  {/* Smart Weather Travel Assessment & Activity Guidance */}
                  <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-[#2A1810]">
                        {w.smartAdviceHeading}
                      </h3>
                      <span
                        className={`font-semibold uppercase text-[11px] ${
                          activeReport.travelAssessment.status === 'advisory'
                            ? 'text-rose-800'
                            : activeReport.travelAssessment.status === 'caution'
                            ? 'text-amber-800'
                            : 'text-emerald-800'
                        }`}
                      >
                        {activeReport.travelAssessment.status}
                      </span>
                    </div>

                    <p className="text-stone-700 leading-relaxed">
                      {activeReport.travelAssessment.summary}
                    </p>

                    {activeReport.travelAssessment.concerns.length > 0 && (
                      <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl space-y-1">
                        {activeReport.travelAssessment.concerns.map((c, i) => (
                          <p key={i} className="text-[11px] text-amber-950">
                            • {c}
                          </p>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2">
                      <p className="font-semibold text-[#2A1810]">
                        {w.recommendedActivitiesLabel}:
                      </p>
                      <ul className="space-y-1 text-stone-700 list-disc ps-4">
                        {activeReport.travelAssessment.recommendedActivities.map(
                          (act, i) => (
                            <li key={i}>{act}</li>
                          )
                        )}
                      </ul>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#E8DAC8]">
                      <p className="font-semibold text-[#2A1810]">
                        {w.coveredBackupLabel}:
                      </p>
                      <ul className="space-y-1 text-stone-600 list-disc ps-4">
                        {activeReport.travelAssessment.fallbackActivities.map(
                          (act, i) => (
                            <li key={i}>{act}</li>
                          )
                        )}
                      </ul>
                    </div>

                    {/* Weather-Aware Alternative Destinations */}
                    {activeReport.travelAssessment.suggestedAlternatives.length >
                      0 && (
                      <div className="pt-3 border-t border-[#DFCEB8] space-y-2.5">
                        <p className="font-semibold text-[#1F5E3B] flex items-center gap-1.5">
                          <Thermometer className="w-3.5 h-3.5" />
                          <span>{w.weatherAlternativesHeading}</span>
                        </p>
                        {activeReport.travelAssessment.suggestedAlternatives.map(
                          (alt) => (
                            <div
                              key={alt.destinationId}
                              className="p-3 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedDestId(alt.destinationId)
                                  }
                                  className="font-semibold text-[#2A1810] hover:text-[#854E25] underline underline-offset-2 text-start cursor-pointer"
                                >
                                  {alt.destinationName.split(' (')[0]}
                                </button>
                                <span className="font-mono tabular-nums text-[11px] font-semibold text-[#854E25]">
                                  {alt.temperatureC}°C · {alt.distanceKm} km
                                </span>
                              </div>
                              <p className="text-[11px] text-stone-600 leading-relaxed">
                                {alt.reason}
                              </p>
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onReplaceDestinationInTrip(
                                      selectedDestination.id,
                                      alt.destinationId
                                    )
                                  }
                                  className="px-2.5 py-1 text-[11px] font-semibold bg-[#2A1810] text-white rounded hover:bg-[#462A1D] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <ArrowRightLeft className="w-3 h-3" />
                                  <span>{w.swapStopBtn}</span>
                                </button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 3. STATEWIDE 28-DESTINATION LIVE TELEMETRY MATRIX */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DFCEB8]">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#2A1810]">
                  Statewide Live Weather Comparison ({destinations.length} Destinations)
                </h2>
                <p className="text-xs text-stone-500">
                  Select any destination row to load its 3D weather diorama and 7-day breakdown.
                </p>
              </div>
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                aria-label="Filter weather matrix by Tamil Nadu region"
                className="px-3 py-2 text-xs bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810]"
              >
                <option value="ALL">All Tamil Nadu Regions</option>
                {Array.from(new Set(destinations.map((d) => d.region))).map(
                  (reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {filteredComparisonList.map((dest) => {
                const rep = weatherData.reportsByDestId[dest.id];
                const isSelected = dest.id === selectedDestination.id;
                const hasAlerts = (rep?.alerts.length || 0) > 0;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => setSelectedDestId(dest.id)}
                    className={`p-3.5 rounded-xl border text-start transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-[#2A1810] text-white border-[#2A1810]'
                        : 'bg-[#FFFDF8] border-[#DFCEB8] hover:border-[#A46434] text-[#2A1810]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-xs leading-snug line-clamp-1">
                        {dest.name.split(' (')[0]}
                      </span>
                      {rep && (
                        <span
                          className={`font-mono tabular-nums text-sm font-bold shrink-0 ${
                            isSelected ? 'text-amber-300' : 'text-[#854E25]'
                          }`}
                        >
                          {Math.round(rep.current.temperatureC)}°C
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] truncate ${
                        isSelected ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      {dest.district} · {rep?.current.conditionLabel || '—'}
                    </p>
                    {rep && (
                      <p
                        className={`text-[10px] font-mono tabular-nums ${
                          isSelected
                            ? hasAlerts
                              ? 'text-amber-200'
                              : 'text-stone-300'
                            : hasAlerts
                            ? 'text-amber-800 font-semibold'
                            : 'text-stone-500'
                        }`}
                      >
                        Hum {Math.round(rep.current.humidityPercent)}% · Wind{' '}
                        {Math.round(rep.current.windSpeedKmh)} km/h
                        {hasAlerts ? ` · ${rep.alerts.length} alert` : ''}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
};
