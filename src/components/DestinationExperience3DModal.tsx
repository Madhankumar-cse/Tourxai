import React, { Suspense, lazy, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRightLeft,
  BookOpen,
  CloudRain,
  Compass,
  Droplets,
  ExternalLink,
  Loader2,
  MapPin,
  Mountain,
  Sparkles,
  Sunrise,
  Sunset,
  Wind,
  X,
} from 'lucide-react';
import {
  BalancingRecommendation,
  Destination,
  DestinationWeatherReport,
} from '../types/tourism';
import { HERITAGE_STORIES, StoryMode } from '../data/heritageStories';
import {
  getTranslation,
  LANGUAGE_META_MAP,
  localizeCategory,
  localizeDemandLevel,
  SupportedLanguageCode,
} from '../i18n/translations';
import {
  getApproximateElevationLabel,
  getDestinationMarkerCategory3D,
} from '../domain/map-3d';
import { getDynamicBalancingRecommendations } from '../utils/calculations';
import { TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import { ResilientImage } from './ResilientImage';
import { getWeatherStrings } from '../i18n/weatherTranslations';
import {
  fetchDestinationWeather,
  formatClockTimeIST,
  formatObservedTimeIST,
} from '../utils/weatherClient';
import { ModalShell } from './ui/DesignSystem';

const LazyWeather3DCanvas = lazy(() =>
  import('../three/Weather3DCanvas').then((m) => ({
    default: m.Weather3DCanvas,
  }))
);

interface DestinationExperience3DModalProps {
  destination: Destination;
  allDestinations?: Destination[];
  selectedLanguage: SupportedLanguageCode;
  isSelectedInTrip: boolean;
  weatherReport?: DestinationWeatherReport | null;
  onToggleDestinationInTrip: (id: string) => void;
  onReplaceDestinationInTrip?: (oldId: string, newId: string) => void;
  onFocusOn3DMap?: (id: string) => void;
  onOpenHeritageStory?: (id: string) => void;
  onClose: () => void;
}

export const DestinationExperience3DModal: React.FC<
  DestinationExperience3DModalProps
> = ({
  destination,
  allDestinations = TAMIL_NADU_DESTINATIONS,
  selectedLanguage,
  isSelectedInTrip,
  weatherReport: propWeatherReport,
  onToggleDestinationInTrip,
  onReplaceDestinationInTrip,
  onFocusOn3DMap,
  onOpenHeritageStory,
  onClose,
}) => {
  const t = getTranslation(selectedLanguage);
  const w = getWeatherStrings(selectedLanguage);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [storyMode, setStoryMode] = useState<StoryMode>('concise');
  const [isLoadingStory, setIsLoadingStory] = useState(false);
  const [storyResult, setStoryResult] = useState<{
    isLiveAI: boolean;
    storyText: string;
    verificationNote: string;
    mode: StoryMode;
  } | null>(null);

  const [fetchedWeather, setFetchedWeather] =
    useState<DestinationWeatherReport | null>(propWeatherReport || null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherErr, setWeatherErr] = useState<string | null>(null);
  const [show3DWeatherStage, setShow3DWeatherStage] = useState(false);

  const liveWeather = propWeatherReport || fetchedWeather;

  useEffect(() => {
    if (propWeatherReport) {
      setFetchedWeather(propWeatherReport);
      setWeatherErr(null);
      return;
    }
    let cancelled = false;
    setWeatherLoading(true);
    setWeatherErr(null);
    fetchDestinationWeather(destination.id)
      .then((rep) => {
        if (!cancelled) setFetchedWeather(rep);
      })
      .catch((err) => {
        if (!cancelled) {
          setWeatherErr(
            err instanceof Error ? err.message : 'Live weather unavailable.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [destination.id, propWeatherReport]);

  const elevationLabel = getApproximateElevationLabel(destination);
  const markerCategory3D = getDestinationMarkerCategory3D(destination);
  const balancingAlternatives: BalancingRecommendation[] =
    destination.typicalDemandLevel === 'High'
      ? getDynamicBalancingRecommendations(destination.id, allDestinations)
      : [];

  const handleMouseMovePhoto = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !window.matchMedia('(pointer: fine)').matches)
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 6, ry: nx * 8 });
  };

  const handleFetchStory = async (modeToUse: StoryMode) => {
    setStoryMode(modeToUse);
    setIsLoadingStory(true);
    const langMeta = LANGUAGE_META_MAP[selectedLanguage];

    try {
      const response = await fetch('/api/ai/storyteller', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinationId: destination.id,
          mode: modeToUse,
          languageCode: selectedLanguage,
          languageName: langMeta?.englishName || 'Tamil',
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Story fetch failed');
      setStoryResult({
        isLiveAI: Boolean(data.isLiveAI),
        storyText: data.storyText,
        verificationNote: data.verificationNote,
        mode: modeToUse,
      });
    } catch {
      const curated = HERITAGE_STORIES[destination.id];
      setStoryResult({
        isLiveAI: false,
        storyText: curated
          ? curated.offlineStoriesByMode[modeToUse]
          : `${destination.name} (${destination.district} District): ${destination.description} ${destination.architecturalOrEcologicalFact}`,
        verificationNote:
          curated?.verificationNote || destination.architecturalOrEcologicalFact,
        mode: modeToUse,
      });
    } finally {
      setIsLoadingStory(false);
    }
  };

  return (
    <ModalShell
      onClose={onClose}
      labelledBy="modal-3d-dest-title"
      backdropClassName="bg-black/65"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl max-w-3xl w-full p-5 sm:p-8 shadow-2xl my-auto max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DFCEB8]">
          <div>
            <p className="text-xs text-stone-600 flex flex-wrap items-center gap-1.5">
              <span>{destination.region}</span>
              <span aria-hidden="true">·</span>
              <span>{destination.district}</span>
              <span aria-hidden="true">·</span>
              <span>{destination.tamilName}</span>
            </p>
            <h2
              id="modal-3d-dest-title"
              className="font-display text-2xl font-semibold text-stone-900 mt-1"
            >
              {destination.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.ctaClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center p-2 text-stone-600 hover:text-stone-950 hover:bg-stone-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive 3D Depth Authentic Photograph + Geospatial Relief Context */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          <div
            onMouseMove={handleMouseMovePhoto}
            onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
            style={{
              transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: 'transform 160ms ease-out',
            }}
            className="md:col-span-8 relative h-60 rounded-xl overflow-hidden bg-stone-900 shadow-lg border border-stone-200"
          >
            <ResilientImage
              src={destination.imageUrl}
              alt={destination.imageAlt}
              fallbackLabel={destination.name}
              attribution={destination.photoAttribution}
              showAttributionBadge={true}
              badgePosition="top-right"
              priority={true}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
            <div className="absolute bottom-3 start-4 end-4 text-white">
              <p className="text-xs text-amber-300 font-medium">
                {localizeCategory(destination.category, selectedLanguage)} ·{' '}
                {localizeDemandLevel(
                  destination.typicalDemandLevel,
                  selectedLanguage
                )}
              </p>
              <p className="text-xs text-stone-100 mt-0.5 line-clamp-1">
                {destination.shortTagline}
              </p>
            </div>
          </div>

          {/* 3D Terrain Telemetry & Spatial Crest Card */}
          <div className="md:col-span-4 p-4 rounded-xl bg-gradient-to-b from-[#2A1810] to-[#462A1D] text-white flex flex-col justify-between shadow-md">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-amber-200">
                <span className="font-semibold uppercase tracking-wider">
                  3D Relief Marker
                </span>
                <Mountain className="w-4 h-4 text-amber-300" />
              </div>
              <p className="font-display text-base font-semibold capitalize">
                {markerCategory3D.replace('_', ' ')} Beacon
              </p>
              <p className="text-xs text-stone-200">{elevationLabel}</p>
            </div>

            <div className="pt-3 mt-3 border-t border-white/15 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-stone-300">Latitude</span>
                <span className="font-mono tabular-nums">
                  {destination.coordinates.lat.toFixed(4)}° N
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-300">Longitude</span>
                <span className="font-mono tabular-nums">
                  {destination.coordinates.lng.toFixed(4)}° E
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-300">Eco Stay Est.</span>
                <span className="font-mono tabular-nums text-amber-200">
                  ₹{destination.estimatedDailyCostINR.homestay_eco.toLocaleString('en-IN')}/d
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Overview, Verified Fact & Balancing Recommendations */}
        <div className="mt-5 space-y-4 text-sm text-stone-700">
          <div>
            <h3 className="font-semibold text-stone-900 text-xs uppercase tracking-wider mb-1">
              {t.overviewAndHistoryLabel}
            </h3>
            <p className="leading-relaxed">{destination.description}</p>
          </div>

          <div className="p-4 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-1.5">
            <p className="font-semibold text-[#2A1810] text-xs">
              {t.verifiedFactLabel}
            </p>
            <p className="text-xs text-stone-700 leading-relaxed">
              {destination.architecturalOrEcologicalFact}
            </p>
          </div>

          {/* Live Meteorological Telemetry & Optional 3D Atmospheric Diorama */}
          <div className="p-4 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-[#2A1810] text-xs flex items-center gap-1.5">
                  <CloudRain className="w-3.5 h-3.5 text-[#A46434]" />
                  <span>Live Weather Intelligence · {destination.district}</span>
                </p>
                {liveWeather && (
                  <p className="text-[11px] text-stone-500 font-mono tabular-nums mt-0.5">
                    {liveWeather.providerName} ·{' '}
                    {formatObservedTimeIST(liveWeather.fetchedAtIso)}
                  </p>
                )}
              </div>
              {liveWeather && (
                <button
                  type="button"
                  onClick={() => setShow3DWeatherStage((v) => !v)}
                  className="px-2.5 py-1 text-[11px] font-semibold border border-[#2A1810] text-[#2A1810] rounded-md hover:bg-[#E8DAC8]/50 cursor-pointer"
                >
                  {show3DWeatherStage ? 'Hide 3D Weather' : 'View 3D Weather'}
                </button>
              )}
            </div>

            {weatherLoading && !liveWeather && (
              <p className="text-xs text-stone-500 flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Loading live telemetry...</span>
              </p>
            )}

            {weatherErr && !liveWeather && (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                {weatherErr}
              </p>
            )}

            {liveWeather && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 bg-[#FAF4EB] rounded-lg border border-[#DFCEB8]">
                    <span className="text-[10px] text-stone-500 block">
                      {w.currentTempLabel}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#2A1810]">
                      {Math.round(liveWeather.current.temperatureC)}°C (Feels{' '}
                      {Math.round(liveWeather.current.feelsLikeC)}°)
                    </span>
                  </div>
                  <div className="p-2.5 bg-[#FAF4EB] rounded-lg border border-[#DFCEB8]">
                    <span className="text-[10px] text-stone-500 flex items-center gap-1">
                      <Droplets className="w-3 h-3" /> {w.humidityLabel}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#2A1810]">
                      {Math.round(liveWeather.current.humidityPercent)}% ·{' '}
                      {liveWeather.current.precipitationProbabilityPercent}% rain
                    </span>
                  </div>
                  <div className="p-2.5 bg-[#FAF4EB] rounded-lg border border-[#DFCEB8]">
                    <span className="text-[10px] text-stone-500 flex items-center gap-1">
                      <Wind className="w-3 h-3" /> {w.windLabel}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#2A1810]">
                      {Math.round(liveWeather.current.windSpeedKmh)} km/h
                    </span>
                  </div>
                  <div className="p-2.5 bg-[#FAF4EB] rounded-lg border border-[#DFCEB8]">
                    <span className="text-[10px] text-stone-500 block">
                      {w.sunriseSunsetLabel}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#2A1810] inline-flex items-center gap-1.5">
                      <Sunrise className="w-3 h-3 text-[#A46434]" />
                      {formatClockTimeIST(liveWeather.current.sunriseIso)}
                      <Sunset className="w-3 h-3 text-stone-500" />
                      {formatClockTimeIST(liveWeather.current.sunsetIso)}
                    </span>
                  </div>
                </div>

                {liveWeather.alerts.length > 0 && (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-950 space-y-1">
                    {liveWeather.alerts.slice(0, 2).map((al) => (
                      <p key={al.id}>
                        <strong>
                          [{al.isOfficialBulletin ? 'Official' : 'Advisory'}]
                        </strong>{' '}
                        {al.title} — <span className="opacity-80">{al.authority}</span>
                      </p>
                    ))}
                  </div>
                )}

                <p className="text-xs text-stone-700 leading-relaxed">
                  {liveWeather.travelAssessment.summary}
                </p>

                {show3DWeatherStage && (
                  <Suspense
                    fallback={
                      <div className="h-[240px] rounded-xl border border-[#DFCEB8] bg-[#FAF4EB] flex items-center justify-center text-xs text-stone-600">
                        Loading 3D Weather Visualizer...
                      </div>
                    }
                  >
                    <LazyWeather3DCanvas
                      destination={destination}
                      report={liveWeather}
                      heightClassName="h-[250px]"
                    />
                  </Suspense>
                )}
              </div>
            )}
          </div>

          {balancingAlternatives.length > 0 && (
            <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
                <ArrowRightLeft className="w-3.5 h-3.5 text-[#14532D]" />
                <span>
                  Dynamic Balancing Alternatives for {destination.name.split(' (')[0]}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {balancingAlternatives.map((rec) => (
                  <div
                    key={rec.alternativeDestination.id}
                    className="p-3 bg-white border border-emerald-200 rounded-lg text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900">
                        {rec.alternativeDestination.name.split(' (')[0]}
                      </span>
                      <span className="font-mono text-emerald-800 font-semibold">
                        {rec.suitabilityScore}% match
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-600 font-mono tabular-nums">
                      {rec.distanceBetweenKm} km apart ·{' '}
                      {rec.costDifferencePercent <= 0
                        ? `${Math.abs(rec.costDifferencePercent)}% lower est. cost`
                        : `+${rec.costDifferencePercent}% est. cost`}
                    </p>
                    {onReplaceDestinationInTrip && (
                      <button
                        type="button"
                        onClick={() => {
                          onReplaceDestinationInTrip(
                            destination.id,
                            rec.alternativeDestination.id
                          );
                          onClose();
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-[#2A1810] text-white rounded hover:bg-[#462A1D] cursor-pointer"
                      >
                        {t.ctaSwapIn}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Discover More: Interactive Heritage Storyteller */}
          <div className="p-4 sm:p-5 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-[#2A1810]">
                  Discover More · {t.ctaTellMeTheStory} (
                  {LANGUAGE_META_MAP[selectedLanguage]?.nativeName})
                </h3>
                <p className="text-xs text-stone-500">
                  {t.discoverStorySubtitle}
                </p>
              </div>
              <button
                type="button"
                disabled={isLoadingStory}
                onClick={() => handleFetchStory(storyMode)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#A46434] text-white rounded-lg hover:bg-[#854E25] transition-colors shrink-0 cursor-pointer disabled:opacity-60"
              >
                {isLoadingStory ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>{t.narratingLoadingText}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.ctaTellMeTheStory}</span>
                  </>
                )}
              </button>
            </div>

            <div className="inline-flex flex-wrap gap-1.5 p-1 bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg">
              {(
                [
                  { id: 'concise', label: t.storyModeConcise },
                  { id: 'family', label: t.storyModeFamily },
                  { id: 'detailed', label: t.storyModeDetailed },
                ] as { id: StoryMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleFetchStory(m.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    storyMode === m.id
                      ? 'bg-[#2A1810] text-white'
                      : 'text-stone-600 hover:text-[#2A1810]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {storyResult && (
              <div className="p-4 bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg space-y-2 text-xs">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#2A1810] pb-1.5 border-b border-[#E8DAC8]">
                  <span>
                    {storyResult.isLiveAI
                      ? t.aiGroundedBadge
                      : t.offlineCuratedBadge}
                  </span>
                  <span className="font-mono uppercase">{storyResult.mode}</span>
                </div>
                <p className="text-stone-800 leading-relaxed whitespace-pre-line">
                  {storyResult.storyText}
                </p>
                <p className="text-[11px] text-stone-500">
                  <strong>{t.verificationNoticeLabel}:</strong>{' '}
                  {storyResult.verificationNote}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 border border-stone-200 rounded-lg">
              <span className="text-stone-500 block">
                {t.nearestRailheadLabel}
              </span>
              <span className="font-semibold text-stone-900 mt-0.5 block">
                {destination.nearestRailhead}
              </span>
            </div>
            <div className="p-3 border border-stone-200 rounded-lg">
              <span className="text-stone-500 block">
                {t.recommendedSeasonLabel}
              </span>
              <span className="font-semibold text-stone-900 mt-0.5 block font-mono tabular-nums">
                {destination.bestSeason} ({destination.estimatedVisitHours}h /{' '}
                {destination.recommendedDays}d)
              </span>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-stone-900 text-xs uppercase tracking-wider mb-1.5">
              {t.verifiedSourcesLabel}
            </h3>
            <ul className="space-y-1.5">
              {destination.verifiedSources.map((src) => (
                <li key={src.url}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A1810] hover:text-[#854E25] underline underline-offset-4"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {src.title} ({src.type})
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-6 pt-4 border-t border-[#DFCEB8] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {onFocusOn3DMap && (
              <button
                type="button"
                onClick={() => {
                  onFocusOn3DMap(destination.id);
                  onClose();
                }}
                className="px-3.5 py-2 text-xs font-semibold border border-[#2A1810] text-[#2A1810] rounded-lg hover:bg-[#E8DAC8]/50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>View on 3D Map</span>
              </button>
            )}
            {onOpenHeritageStory && HERITAGE_STORIES[destination.id] && (
              <button
                type="button"
                onClick={() => {
                  onOpenHeritageStory(destination.id);
                  onClose();
                }}
                className="px-3.5 py-2 text-xs font-semibold border border-[#DFCEB8] text-[#2A1810] rounded-lg hover:bg-[#E8DAC8]/50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#A46434]" />
                <span>{t.navHeritage}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 ms-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-stone-700 border border-[#DFCEB8] rounded-lg hover:bg-[#E8DAC8]/50 cursor-pointer"
            >
              {t.ctaClose}
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleDestinationInTrip(destination.id);
                onClose();
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2A1810] rounded-lg hover:bg-[#462A1D] cursor-pointer inline-flex items-center gap-1.5"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>
                {isSelectedInTrip ? t.ctaRemoveStop : t.ctaAddStop}
              </span>
            </button>
          </div>
        </div>
      </motion.div>
    </ModalShell>
  );
};
