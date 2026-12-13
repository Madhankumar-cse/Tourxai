import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  Bookmark,
  Box,
  Check,
  CloudRain,
  Copy,
  Loader2,
  RefreshCw,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import {
  AccessibilityPreference,
  Destination,
  DestinationCategory,
  GeneratedItinerary,
  StartingCity,
  StayTier,
  TransportMode,
  TripPreferences,
  WeatherBatchResponse,
} from '../types/tourism';
import { formatItineraryShareText } from '../domain/trip-planner';
import {
  PEAK_HUB_DEMO_PRESET_IDS,
  analyzeItineraryBalancingOpportunities,
} from '../domain/tourism-balancer';
import { getItineraryDayWeatherGuidance } from '../domain/weather-intelligence';
import { getWeatherStrings } from '../i18n/weatherTranslations';
import {
  getTranslation,
  localizeCategory,
  localizeDemandLevel,
  localizeStayTier,
  localizeTransportMode,
  SupportedLanguageCode,
} from '../i18n/translations';
import {
  STAY_TIER_METADATA,
  TRANSPORT_METADATA,
} from '../utils/calculations';
import { CulturalRouteMap } from './CulturalRouteMap';
import { ResilientImage } from './ResilientImage';
import {
  Button,
  SectionHeader,
  SkeletonBlock,
} from './ui/DesignSystem';

const LazyAnalytics3DCanvas = lazy(() =>
  import('../three/Analytics3DCanvas').then((m) => ({
    default: m.Analytics3DCanvas,
  }))
);

interface TripPlannerAndResultsProps {
  destinations: Destination[];
  preferences: TripPreferences;
  selectedLanguage: SupportedLanguageCode;
  weatherData?: WeatherBatchResponse | null;
  onUpdatePreferences: (next: TripPreferences) => void;
  onReplaceDestinationInTrip?: (oldId: string, newId: string) => void;
  currentItinerary: GeneratedItinerary;
  onGenerateAIItinerary: (prefs: TripPreferences) => Promise<void>;
  isGeneratingAI: boolean;
  aiError: string | null;
  savedItineraries: GeneratedItinerary[];
  onSaveCurrentItinerary: () => Promise<void>;
  onSelectSavedItinerary: (itinerary: GeneratedItinerary) => void;
  onDeleteSavedItinerary: (id: string) => Promise<void>;
  onOpenCopilotWithPrompt: (prompt: string) => void;
  onNavigateToSustainability: () => void;
}

const STARTING_CITIES: StartingCity[] = [
  'Chennai',
  'Madurai',
  'Coimbatore',
  'Tiruchirappalli',
  'Bengaluru',
  'Kochi',
];

export const TripPlannerAndResults: React.FC<TripPlannerAndResultsProps> = ({
  destinations,
  preferences,
  selectedLanguage,
  weatherData,
  onUpdatePreferences,
  onReplaceDestinationInTrip,
  currentItinerary,
  onGenerateAIItinerary,
  isGeneratingAI,
  aiError,
  savedItineraries,
  onSaveCurrentItinerary,
  onSelectSavedItinerary,
  onDeleteSavedItinerary,
  onOpenCopilotWithPrompt,
  onNavigateToSustainability,
}) => {
  const t = getTranslation(selectedLanguage);
  const w = getWeatherStrings(selectedLanguage);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [routeVisualMode, setRouteVisualMode] = useState<'2d' | '3d'>('3d');
  const [showBudget3D, setShowBudget3D] = useState<boolean>(true);
  const [showBalancingPanel, setShowBalancingPanel] = useState<boolean>(false);
  const [balancingSwapNotice, setBalancingSwapNotice] = useState<string | null>(
    null
  );

  const balancingAnalysis = useMemo(
    () => analyzeItineraryBalancingOpportunities(currentItinerary, destinations),
    [currentItinerary, destinations]
  );

  const handleOpenBalancingPanel = () => {
    setShowBalancingPanel(true);
    if (typeof document !== 'undefined') {
      const el = document.getElementById('dynamic-balancing-panel');
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleLoadPeakHubSample = () => {
    setBalancingSwapNotice(null);
    setShowBalancingPanel(true);
    onUpdatePreferences({
      ...preferences,
      selectedDestinationIds: [...PEAK_HUB_DEMO_PRESET_IDS],
      durationDays: Math.max(4, preferences.durationDays),
      appliedBalancingRecords: undefined,
    });
  };

  const handleCategoryToggle = (cat: DestinationCategory) => {
    const exists = preferences.selectedCategories.includes(cat);
    const updated = exists
      ? preferences.selectedCategories.filter((c) => c !== cat)
      : [...preferences.selectedCategories, cat];

    if (updated.length === 0) {
      setValidationError(t.interestsLabel);
      return;
    }
    setValidationError(null);
    onUpdatePreferences({
      ...preferences,
      selectedCategories: updated,
    });
  };

  const handleSubmitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preferences.durationDays < 1 || preferences.durationDays > 14) {
      setValidationError('Trip duration must be between 1 and 14 days.');
      return;
    }
    if (preferences.totalBudgetINR < 3000) {
      setValidationError('Minimum planning budget is ₹3,000.');
      return;
    }
    setValidationError(null);
    await onGenerateAIItinerary(preferences);
  };

  const handleSaveClick = async () => {
    setValidationError(null);
    try {
      await onSaveCurrentItinerary();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to save itinerary.'
      );
    }
  };

  const handleCopySummary = async () => {
    try {
      const text = formatItineraryShareText(currentItinerary);
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedSummary(true);
        setTimeout(() => setCopiedSummary(false), 2500);
      }
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const { budget, sustainability } = currentItinerary;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-10">
      {/* Top Header */}
      <SectionHeader
        kicker={t.plannerKicker}
        title={t.plannerTitle}
        subtitle={t.plannerSubtitle}
        action={
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button
              variant="secondary"
              size="md"
              onClick={handleCopySummary}
            >
              {copiedSummary ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Summary Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>Copy Summary</span>
                </>
              )}
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={handleSaveClick}
            >
              {saveSuccess ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{t.ctaSavedSuccess}</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4 shrink-0" />
                  <span>{t.ctaSaveItinerary}</span>
                </>
              )}
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={handleOpenBalancingPanel}
            >
              <Scale className="w-4 h-4 shrink-0" />
              <span>{t.detectBalanceBtn}</span>
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() =>
                onOpenCopilotWithPrompt(
                  `Review my ${currentItinerary.preferences.durationDays}-day itinerary from ${currentItinerary.preferences.startingCity} and suggest one hidden gem or rail optimization.`
                )
              }
            >
              <span>{t.askCopilotToRefineBtn}</span>
            </Button>
          </div>
        }
      />

      {/* Main 12-Column Workspace Grid */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (5 cols): Interactive Trip Parameters & Saved Trips */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSubmitPlan}
            className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DAC8]">
              <h2 className="font-display text-xl font-semibold text-[#2A1810]">
                {t.tripParametersHeading}
              </h2>
              <span className="text-xs text-stone-500 font-mono tabular-nums">
                {t.liveCalculationTag}
              </span>
            </div>

            {validationError && (
              <div
                role="alert"
                className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 font-medium"
              >
                {validationError}
              </div>
            )}

            {/* Starting City & Pace */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="starting-city"
                  className="block text-xs font-semibold text-[#2A1810] mb-1.5"
                >
                  {t.startingGatewayLabel}
                </label>
                <select
                  id="starting-city"
                  value={preferences.startingCity}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      startingCity: e.target.value as StartingCity,
                    })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] focus:outline-none focus:ring-2 focus:ring-[#A46434]"
                >
                  {STARTING_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="pace-select"
                  className="block text-xs font-semibold text-[#2A1810] mb-1.5"
                >
                  {t.travelPaceLabel}
                </label>
                <select
                  id="pace-select"
                  value={preferences.pacePreference}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      pacePreference: e.target.value as TripPreferences['pacePreference'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] focus:outline-none focus:ring-2 focus:ring-[#A46434]"
                >
                  <option value="relaxed">{t.paceRelaxed}</option>
                  <option value="balanced">{t.paceBalanced}</option>
                  <option value="immersive">{t.paceImmersive}</option>
                </select>
              </div>
            </div>

            {/* Mobility & Accessibility Pacing */}
            <div>
              <label
                htmlFor="accessibility-select"
                className="block text-xs font-semibold text-[#2A1810] mb-1.5"
              >
                Mobility & Accessibility Pacing
              </label>
              <select
                id="accessibility-select"
                value={preferences.accessibilityPreference || 'standard'}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    accessibilityPreference: e.target.value as AccessibilityPreference,
                  })
                }
                className="w-full px-3 py-2 text-xs bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] focus:outline-none focus:ring-2 focus:ring-[#A46434]"
              >
                <option value="standard">Standard Mobility</option>
                <option value="low_walking">
                  Low Walking Strain / Elder-Friendly (Prioritizes Transit Hubs)
                </option>
                <option value="step_free_priority">
                  Step-Free & Ground-Level Priority (Check Local Ramp Access)
                </option>
              </select>
            </div>

            {/* Duration & Travelers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="duration-range" className="font-semibold text-stone-700">
                    {t.durationDaysLabel}
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-amber-900">
                    {preferences.durationDays}
                  </span>
                </div>
                <input
                  id="duration-range"
                  type="range"
                  min={2}
                  max={10}
                  value={preferences.durationDays}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      durationDays: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#2A1810] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="travelers-range" className="font-semibold text-[#2A1810]">
                    {t.travelersCountLabel}
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#854E25]">
                    {preferences.travelersCount}
                  </span>
                </div>
                <input
                  id="travelers-range"
                  type="range"
                  min={1}
                  max={8}
                  value={preferences.travelersCount}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      travelersCount: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#2A1810] cursor-pointer"
                />
              </div>
            </div>

            {/* Total Target Budget Slider */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="budget-range" className="font-semibold text-[#2A1810]">
                  {t.targetGroupBudgetLabel}
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#2A1810]">
                  ₹{preferences.totalBudgetINR.toLocaleString('en-IN')}
                </span>
              </div>
              <input
                id="budget-range"
                type="range"
                min={8000}
                max={150000}
                step={2000}
                value={preferences.totalBudgetINR}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    totalBudgetINR: Number(e.target.value),
                  })
                }
                className="w-full accent-[#2A1810] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-stone-400 font-mono tabular-nums mt-0.5">
                <span>₹8,000</span>
                <span>₹75,000</span>
                <span>₹1,50,000</span>
              </div>
            </div>

            {/* Transport Mode */}
            <div>
              <label className="block text-xs font-semibold text-[#2A1810] mb-2">
                {t.transportModeLabel}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(Object.keys(TRANSPORT_METADATA) as TransportMode[]).map((mode) => {
                  const meta = TRANSPORT_METADATA[mode];
                  const active = preferences.transportMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        onUpdatePreferences({
                          ...preferences,
                          transportMode: mode,
                        })
                      }
                      className={`p-3 text-start rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2A1810] text-white border-[#2A1810]'
                          : 'bg-[#FAF4EB] text-[#2A1810] border-[#DFCEB8] hover:border-[#A46434]'
                      }`}
                    >
                      <div className="text-xs font-semibold">
                        {localizeTransportMode(mode, selectedLanguage)}
                      </div>
                      <div
                        className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                          active ? 'text-amber-300' : 'text-stone-500'
                        }`}
                      >
                        {meta.co2GramsPerPassengerKm} gCO₂/pkm
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accommodation Tier */}
            <div>
              <label className="block text-xs font-semibold text-[#2A1810] mb-2">
                {t.stayTierLabel}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(STAY_TIER_METADATA) as StayTier[]).map((tier) => {
                  const meta = STAY_TIER_METADATA[tier];
                  const active = preferences.stayTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() =>
                        onUpdatePreferences({
                          ...preferences,
                          stayTier: tier,
                        })
                      }
                      className={`p-2.5 text-start rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2A1810] text-white border-[#2A1810]'
                          : 'bg-[#FAF4EB] text-[#2A1810] border-[#DFCEB8] hover:border-[#A46434]'
                      }`}
                    >
                      <div className="text-xs font-semibold leading-snug">
                        {localizeStayTier(tier, selectedLanguage)}
                      </div>
                      <div
                        className={`text-[11px] font-mono tabular-nums mt-1 ${
                          active ? 'text-emerald-300' : 'text-stone-500'
                        }`}
                      >
                        {Math.round(meta.localRetentionMultiplier * 100)}%
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interest Categories */}
            <div>
              <label className="block text-xs font-semibold text-[#2A1810] mb-2">
                {t.interestsLabel}
              </label>
              <div className="flex flex-wrap gap-2">
                {Object.values(DestinationCategory).map((cat) => {
                  const active = preferences.selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleCategoryToggle(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#2A1810] text-white border-[#2A1810]'
                          : 'bg-[#FFFDF8] text-[#2A1810] border-[#DFCEB8] hover:bg-[#E8DAC8]/55'
                      }`}
                    >
                      {localizeCategory(cat, selectedLanguage)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Balancing & Hidden Gems Checkboxes */}
            <div className="pt-2 border-t border-[#E8DAC8] space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.enableDynamicBalancing}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      enableDynamicBalancing: e.target.checked,
                    })
                  }
                  className="mt-0.5 accent-[#2A1810]"
                />
                <span className="text-xs text-stone-700 leading-snug">
                  <strong>{t.enableBalancingCheckboxTitle}</strong>{' '}
                  {t.enableBalancingCheckboxDesc}
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.prioritizeHiddenGems}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      prioritizeHiddenGems: e.target.checked,
                    })
                  }
                  className="mt-0.5 accent-[#2A1810]"
                />
                <span className="text-xs text-stone-700 leading-snug">
                  <strong>{t.prioritizeGemsCheckboxTitle}</strong>{' '}
                  {t.prioritizeGemsCheckboxDesc}
                </span>
              </label>
            </div>

            {/* Custom Notes for Gemini AI */}
            <div>
              <label
                htmlFor="custom-notes"
                className="block text-xs font-semibold text-[#2A1810] mb-1"
              >
                {t.customNotesLabel}
              </label>
              <input
                id="custom-notes"
                type="text"
                value={preferences.customNotes || ''}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    customNotes: e.target.value,
                  })
                }
                placeholder={t.customNotesPlaceholder}
                className="w-full px-3 py-2 text-xs bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#A46434]"
              />
            </div>

            <button
              type="submit"
              disabled={isGeneratingAI}
              className="w-full py-3 px-4 bg-[#A46434] text-white text-xs font-semibold rounded-lg hover:bg-[#854E25] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {isGeneratingAI ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>{t.generatingAIItineraryLoading}</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>{t.generateAIItineraryBtn}</span>
                </>
              )}
            </button>
          </form>

          {/* Saved Itineraries Box */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6">
            <h3 className="font-display text-lg font-semibold text-[#2A1810] mb-1">
              {t.savedItinerariesHeading} ({savedItineraries.length})
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              {t.savedItinerariesDesc}
            </p>
            {savedItineraries.length === 0 ? (
              <p className="text-xs text-stone-500 py-4 text-center border border-dashed border-[#DFCEB8] rounded-lg">
                {t.emptySavedItineraries}
              </p>
            ) : (
              <div className="space-y-2.5">
                {savedItineraries.map((item) => {
                  const isCurrent = item.id === currentItinerary.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'border-[#2A1810] bg-[#FAF4EB]'
                          : 'border-[#DFCEB8] bg-[#FAF4EB]/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectSavedItinerary(item)}
                        className="text-start flex-1 min-w-0 cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-[#2A1810] truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-stone-500 font-mono tabular-nums mt-0.5">
                          {item.preferences.durationDays}d · ₹
                          {item.budget.grandTotalINR.toLocaleString('en-IN')} · Eco{' '}
                          {item.sustainability.totalScore}/100
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSavedItinerary(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 text-stone-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (7 cols): Cultural Route Map + Smart Budget Optimizer + Sequenced Day-by-Day Itinerary */}
        <div className="lg:col-span-7 space-y-6">
          {aiError && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950">
              {aiError}
            </div>
          )}

          {/* ROUTE SCHEMATIC & 3D ELEVATION / DISTANCE VISUALIZATION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2A1810] inline-flex items-center gap-1.5">
                <Box className="w-3.5 h-3.5 text-[#A46434]" />
                <span>Route Geometry & Terrain Elevation</span>
              </span>
              <div className="inline-flex p-0.5 bg-[#E8DAC8]/80 rounded-lg border border-[#DFCEB8] text-[11px]">
                <button
                  type="button"
                  onClick={() => setRouteVisualMode('3d')}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                    routeVisualMode === '3d'
                      ? 'bg-[#2A1810] text-white'
                      : 'text-stone-700 hover:text-[#2A1810]'
                  }`}
                >
                  3D Ribbon
                </button>
                <button
                  type="button"
                  onClick={() => setRouteVisualMode('2d')}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                    routeVisualMode === '2d'
                      ? 'bg-[#2A1810] text-white'
                      : 'text-stone-700 hover:text-[#2A1810]'
                  }`}
                >
                  2D Schematic
                </button>
              </div>
            </div>

            {routeVisualMode === '3d' ? (
              <Suspense
                fallback={
                  <div className="h-[240px] rounded-xl border border-[#DFCEB8] bg-[#FAF4EB] p-4 flex flex-col justify-between">
                    <SkeletonBlock className="h-4 w-48 rounded" />
                    <SkeletonBlock className="h-32 w-full rounded-lg" />
                    <SkeletonBlock className="h-3 w-36 rounded" />
                  </div>
                }
              >
                <LazyAnalytics3DCanvas
                  mode="distance"
                  itinerary={currentItinerary}
                  destinations={destinations}
                  heightClassName="h-[240px]"
                />
              </Suspense>
            ) : (
              <CulturalRouteMap
                itinerary={currentItinerary}
                destinations={destinations}
              />
            )}
          </div>

          {/* MODULE 4: SMART BUDGET OPTIMIZER */}
          <section
            aria-labelledby="budget-optimizer-heading"
            className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#DFCEB8]">
              <div>
                <p className="text-xs text-stone-500 font-mono tabular-nums">
                  {budget.travelersCount}p · {budget.durationDays}d ·{' '}
                  {budget.totalRouteKm} km
                </p>
                <h2
                  id="budget-optimizer-heading"
                  className="font-display text-2xl font-semibold text-stone-900 mt-0.5"
                >
                  {t.budgetSectionHeading}
                </h2>
              </div>

              <div className="text-start sm:text-end">
                <span className="text-xs text-stone-500 block">
                  {t.estimatedGroupTotalLabel}
                </span>
                <span className="font-mono tabular-nums text-2xl font-bold text-stone-900">
                  ₹{budget.grandTotalINR.toLocaleString('en-IN')}
                </span>
                <span className="block text-xs font-mono tabular-nums text-stone-500">
                  (₹{budget.perPersonTotalINR.toLocaleString('en-IN')} /{' '}
                  {t.perPersonLabel})
                </span>
              </div>
            </div>

            {/* Budget Status Banner */}
            <div
              className={`mt-4 p-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                budget.isWithinBudget
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50/80 border-amber-300 text-amber-950'
              }`}
            >
              <div>
                <strong>
                  {budget.isWithinBudget
                    ? t.withinBudgetTitle
                    : t.exceedsBudgetTitle}
                </strong>{' '}
                <span className="font-mono tabular-nums font-semibold">
                  ₹{budget.grandTotalINR.toLocaleString('en-IN')}
                </span>{' '}
                (±
                <span className="font-mono tabular-nums font-semibold">
                  ₹{Math.abs(budget.budgetVarianceINR).toLocaleString('en-IN')}
                </span>{' '}
                vs ₹{budget.userTargetBudgetINR.toLocaleString('en-IN')})
              </div>
              <span className="font-mono tabular-nums text-[11px] underline">
                {t.liveCalculationTag}
              </span>
            </div>

            {/* 3D Budget Towers Toggle & Canvas */}
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-stone-700">
                  Interactive 3D Budget Allocation
                </span>
                <button
                  type="button"
                  onClick={() => setShowBudget3D((v) => !v)}
                  className="px-2.5 py-1 text-[11px] font-semibold border border-[#DFCEB8] bg-[#FAF4EB] rounded text-[#2A1810] hover:bg-[#E8DAC8]/60 cursor-pointer"
                >
                  {showBudget3D ? 'Hide 3D Towers' : 'Show 3D Towers'}
                </button>
              </div>

              {showBudget3D && (
                <Suspense
                  fallback={
                    <div className="h-[220px] rounded-xl border border-[#DFCEB8] bg-[#FAF4EB] p-4 flex flex-col justify-between">
                      <SkeletonBlock className="h-4 w-44 rounded" />
                      <SkeletonBlock className="h-28 w-full rounded-lg" />
                      <SkeletonBlock className="h-3 w-32 rounded" />
                    </div>
                  }
                >
                  <LazyAnalytics3DCanvas
                    mode="budget"
                    itinerary={currentItinerary}
                    destinations={destinations}
                    heightClassName="h-[220px]"
                  />
                </Suspense>
              )}
            </div>

            {/* Expense Breakdown Table */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500">
                    <th className="py-2 font-medium text-start">
                      {t.budgetColCategory}
                    </th>
                    <th className="py-2 font-medium text-start">
                      {t.budgetColBasis}
                    </th>
                    <th className="py-2 font-medium text-end">
                      {t.budgetColShare}
                    </th>
                    <th className="py-2 font-medium text-end">
                      {t.budgetColINR}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-stone-800">
                  <tr>
                    <td className="py-2.5 font-semibold">
                      {t.budgetRowTransport}
                    </td>
                    <td className="py-2.5 text-stone-600">
                      {localizeTransportMode(
                        preferences.transportMode,
                        selectedLanguage
                      )}{' '}
                      · {budget.totalRouteKm} km
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums text-stone-500">
                      {Math.round(
                        (budget.transportTotalINR / budget.grandTotalINR) * 100
                      )}
                      %
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums font-semibold">
                      ₹{budget.transportTotalINR.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-semibold">
                      {t.budgetRowAccommodation}
                    </td>
                    <td className="py-2.5 text-stone-600">
                      {localizeStayTier(preferences.stayTier, selectedLanguage)}{' '}
                      · {budget.durationDays}d
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums text-stone-500">
                      {Math.round(
                        (budget.accommodationTotalINR / budget.grandTotalINR) *
                          100
                      )}
                      %
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums font-semibold">
                      ₹{budget.accommodationTotalINR.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-semibold">{t.budgetRowFood}</td>
                    <td className="py-2.5 text-stone-600 font-mono tabular-nums">
                      3 × {budget.travelersCount}p × {budget.durationDays}d
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums text-stone-500">
                      {Math.round(
                        (budget.foodAndCulinaryTotalINR /
                          budget.grandTotalINR) *
                          100
                      )}
                      %
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums font-semibold">
                      ₹{budget.foodAndCulinaryTotalINR.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-semibold">
                      {t.budgetRowMonuments}
                    </td>
                    <td className="py-2.5 text-stone-600 font-mono tabular-nums">
                      {budget.travelersCount}p × {budget.durationDays}d
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums text-stone-500">
                      {Math.round(
                        (budget.monumentsAndGuidesTotalINR /
                          budget.grandTotalINR) *
                          100
                      )}
                      %
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums font-semibold">
                      ₹
                      {budget.monumentsAndGuidesTotalINR.toLocaleString(
                        'en-IN'
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-semibold">
                      {t.budgetRowContingency}
                    </td>
                    <td className="py-2.5 text-stone-600 font-mono tabular-nums">
                      6%
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums text-stone-500">
                      6%
                    </td>
                    <td className="py-2.5 text-end font-mono tabular-nums font-semibold">
                      ₹{budget.contingencyBufferINR.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 1-Click Budget Optimizations */}
            {budget.optimizationSuggestions.length > 0 && (
              <div className="mt-4 pt-4 border-t border-stone-200">
                <p className="text-xs font-semibold text-stone-900 mb-2">
                  {t.oneClickOptimizationsHeading}
                </p>
                <div className="flex flex-wrap gap-2">
                  {budget.optimizationSuggestions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onUpdatePreferences({
                          ...preferences,
                          transportMode:
                            opt.newTransportMode || preferences.transportMode,
                          stayTier: opt.newStayTier || preferences.stayTier,
                        });
                      }}
                      className="px-3 py-2 text-xs font-medium bg-stone-100 hover:bg-stone-200 text-stone-900 rounded-lg transition-colors flex items-center gap-2 cursor-pointer"
                    >
                      <span>{opt.label}</span>
                      <span className="font-mono tabular-nums font-semibold text-emerald-800">
                        -₹{opt.estimatedSavingsINR.toLocaleString('en-IN')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-3 text-[11px] text-stone-500">
              *{budget.methodologyNote}
            </p>
          </section>

          {/* DYNAMIC TOURISM BALANCING DEMO & IMPACT COMPARISON PANEL */}
          <section
            id="dynamic-balancing-panel"
            aria-labelledby="dynamic-balancing-heading"
            className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#854E25]">
                  Core Innovation · {t.tabBalancingEngine}
                </p>
                <h2
                  id="dynamic-balancing-heading"
                  className="font-display text-xl font-semibold text-[#2A1810] mt-0.5"
                >
                  {t.balancingMatrixTitle}
                </h2>
                <p className="text-xs text-[#6B4E3D] mt-0.5">
                  {balancingAnalysis.detectedHighDemandStops.length > 0
                    ? `${balancingAnalysis.detectedHighDemandStops.length} High-demand seasonal hub${
                        balancingAnalysis.detectedHighDemandStops.length === 1
                          ? ''
                          : 's'
                      } detected in active itinerary.`
                    : 'Current circuit uses Low/Moderate seasonal demand stops (0 High-demand hubs active).'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowBalancingPanel((v) => !v)}
                  className="px-4 py-2.5 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>{t.detectBalanceBtn}</span>
                </button>
                {showBalancingPanel && (
                  <button
                    type="button"
                    aria-label={t.ctaClose}
                    onClick={() => setShowBalancingPanel(false)}
                    className="p-2 text-[#6B4E3D] hover:text-[#2A1810] border border-[#DFCEB8] rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {showBalancingPanel && (
              <div className="pt-4 border-t border-[#E8DAC8] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg p-3 text-[#462A1D]">
                  <div>
                    <span className="font-semibold text-[#2A1810]">
                      Curated Seasonal Demand Classification:
                    </span>{' '}
                    Historical seasonal tiers (High / Moderate / Low) — not live
                    crowd sensors.
                  </div>
                  <div>
                    <span className="font-semibold text-[#2A1810]">
                      Calculated Planning Estimates:
                    </span>{' '}
                    Projected route km, INR budget & 4-pillar sustainability
                    deltas computed directly from TourX engines.
                  </div>
                </div>

                {balancingSwapNotice && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2 text-xs text-emerald-950">
                    <span className="font-medium">{balancingSwapNotice}</span>
                    <button
                      type="button"
                      onClick={() => setBalancingSwapNotice(null)}
                      className="text-emerald-800 hover:text-emerald-950 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {balancingAnalysis.opportunities.length === 0 ? (
                  <div className="p-4 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-3">
                    <p className="text-xs text-[#462A1D] leading-relaxed">
                      {balancingAnalysis.summaryNote}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleLoadPeakHubSample}
                        className="px-4 py-2 text-xs font-semibold bg-[#A46434] text-white rounded-lg hover:bg-[#854E25] transition-colors inline-flex items-center gap-2 cursor-pointer"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.loadPeakHubSampleBtn}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-xs text-[#6B4E3D]">
                      {balancingAnalysis.summaryNote}
                    </p>

                    {balancingAnalysis.opportunities.map((opp) => {
                      const origDailyRange = `₹${opp.highDemandStop.estimatedDailyCostINR.homestay_eco.toLocaleString(
                        'en-IN'
                      )}–₹${opp.highDemandStop.estimatedDailyCostINR.comfort_hotel.toLocaleString(
                        'en-IN'
                      )}`;
                      const altDailyRange = `₹${opp.recommendedAlternative.estimatedDailyCostINR.homestay_eco.toLocaleString(
                        'en-IN'
                      )}–₹${opp.recommendedAlternative.estimatedDailyCostINR.comfort_hotel.toLocaleString(
                        'en-IN'
                      )}`;
                      return (
                        <div
                          key={`${opp.highDemandStop.id}-${opp.recommendedAlternative.id}`}
                          className="border border-[#DFCEB8] rounded-xl bg-[#FAF4EB]/55 p-4 space-y-3"
                        >
                          {/* Side-by-side Original vs Balanced Alternative */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="p-3.5 bg-[#FFFDF8] border border-amber-200 rounded-lg space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[#854E25]">
                                  Original High-Demand Hub
                                </span>
                                <span className="font-mono font-semibold text-amber-900">
                                  {localizeDemandLevel(
                                    opp.highDemandStop.typicalDemandLevel,
                                    selectedLanguage
                                  )}
                                </span>
                              </div>
                              <p className="font-display text-base font-semibold text-[#2A1810]">
                                {opp.highDemandStop.name}
                              </p>
                              <p className="text-[11px] text-[#6B4E3D]">
                                {opp.highDemandStop.district} · Est. daily stay{' '}
                                <span className="font-mono tabular-nums font-semibold">
                                  {origDailyRange}
                                </span>{' '}
                                (Planning Estimate)
                              </p>
                              <p className="text-[11px] text-[#7A5E4B] leading-relaxed">
                                {opp.highDemandStop.demandContextNote}
                              </p>
                            </div>

                            <div className="p-3.5 bg-[#FFFDF8] border border-emerald-300 rounded-lg space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-emerald-900">
                                  {t.recommendedAlternativeLabel}
                                </span>
                                <span className="font-mono font-semibold text-emerald-800">
                                  {localizeDemandLevel(
                                    opp.recommendedAlternative
                                      .typicalDemandLevel,
                                    selectedLanguage
                                  )}
                                </span>
                              </div>
                              <p className="font-display text-base font-semibold text-[#2A1810]">
                                {opp.recommendedAlternative.name}
                              </p>
                              <p className="text-[11px] text-[#6B4E3D]">
                                {opp.recommendedAlternative.district} · Est.
                                daily stay{' '}
                                <span className="font-mono tabular-nums font-semibold text-emerald-900">
                                  {altDailyRange}
                                </span>{' '}
                                (Planning Estimate)
                              </p>
                              <p className="text-[11px] text-[#462A1D] leading-relaxed">
                                {opp.decongestionBenefit}
                              </p>
                            </div>
                          </div>

                          {/* Projected Before vs After Impact Metrics */}
                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                            <div className="p-2.5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg">
                              <p className="text-[11px] text-[#7A5E4B]">
                                {t.matchScoreLabel} & Spacing
                              </p>
                              <p className="font-mono tabular-nums font-bold text-[#2A1810] mt-0.5">
                                {opp.suitabilityScore}/100 ·{' '}
                                {opp.distanceBetweenKm} km
                              </p>
                            </div>

                            <div className="p-2.5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg">
                              <p className="text-[11px] text-[#7A5E4B]">
                                Est. Route Distance
                              </p>
                              <p className="font-mono tabular-nums font-bold text-[#2A1810] mt-0.5">
                                {opp.currentRouteKm} → {opp.projectedRouteKm} km{' '}
                                <span
                                  className={
                                    opp.routeKmDelta <= 0
                                      ? 'text-emerald-800'
                                      : 'text-amber-800'
                                  }
                                >
                                  (
                                  {opp.routeKmDelta > 0
                                    ? `+${opp.routeKmDelta}`
                                    : opp.routeKmDelta}{' '}
                                  km)
                                </span>
                              </p>
                            </div>

                            <div className="p-2.5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg">
                              <p className="text-[11px] text-[#7A5E4B]">
                                Est. Group Budget
                              </p>
                              <p className="font-mono tabular-nums font-bold text-[#2A1810] mt-0.5">
                                ₹
                                {opp.currentGroupBudgetINR.toLocaleString(
                                  'en-IN'
                                )}{' '}
                                → ₹
                                {opp.projectedGroupBudgetINR.toLocaleString(
                                  'en-IN'
                                )}{' '}
                                <span
                                  className={
                                    opp.budgetDeltaINR <= 0
                                      ? 'text-emerald-800'
                                      : 'text-amber-800'
                                  }
                                >
                                  (
                                  {opp.budgetDeltaINR > 0
                                    ? `+₹${opp.budgetDeltaINR.toLocaleString(
                                        'en-IN'
                                      )}`
                                    : `-₹${Math.abs(
                                        opp.budgetDeltaINR
                                      ).toLocaleString('en-IN')}`}
                                  )
                                </span>
                              </p>
                            </div>

                            <div className="p-2.5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg">
                              <p className="text-[11px] text-[#7A5E4B]">
                                Sustainability Score
                              </p>
                              <p className="font-mono tabular-nums font-bold text-[#2A1810] mt-0.5">
                                {opp.currentSustainabilityScore} →{' '}
                                {opp.projectedSustainabilityScore}/100{' '}
                                <span
                                  className={
                                    opp.sustainabilityScoreDelta >= 0
                                      ? 'text-emerald-800'
                                      : 'text-amber-800'
                                  }
                                >
                                  (
                                  {opp.sustainabilityScoreDelta >= 0
                                    ? `+${opp.sustainabilityScoreDelta}`
                                    : opp.sustainabilityScoreDelta}
                                  )
                                </span>
                              </p>
                              <p className="text-[10px] font-mono tabular-nums text-[#7A5E4B]">
                                Decongestion: {opp.currentDecongestionScore} →{' '}
                                {opp.projectedDecongestionScore}/25
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] text-[#7A5E4B]">
                              Updates itinerary days, route, budget & eco ledger
                              live.
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onReplaceDestinationInTrip?.(
                                  opp.highDemandStop.id,
                                  opp.recommendedAlternative.id
                                );
                                setBalancingSwapNotice(
                                  `Balanced swap applied: ${
                                    opp.highDemandStop.name.split(' (')[0]
                                  } → ${
                                    opp.recommendedAlternative.name.split(
                                      ' ('
                                    )[0]
                                  }. Route, budget, and sustainability score updated.`
                                );
                              }}
                              className="px-4 py-2 text-xs font-semibold bg-[#A46434] text-white rounded-lg hover:bg-[#854E25] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.applyBalancedAlternativeBtn}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* MODULE 1 & 2: SEQUENCED ITINERARY RESULTS & BALANCING SWAPS */}
          <section
            aria-labelledby="itinerary-results-heading"
            className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#DFCEB8]">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 mb-1">
                  <span>
                    {currentItinerary.generationSource === 'gemini-ai-grounded'
                      ? t.aiGroundedBadge
                      : t.offlineCuratedBadge}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-emerald-800 font-semibold">
                    {t.navSustainability}: {sustainability.totalScore}/100
                  </span>
                </div>
                <h2
                  id="itinerary-results-heading"
                  className="font-display text-2xl font-semibold text-[#2A1810]"
                >
                  {t.itinerarySectionHeading}: {currentItinerary.title}
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  {currentItinerary.preferences.startingCity} →{' '}
                  {currentItinerary.subtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={onNavigateToSustainability}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2A1810] hover:text-[#854E25] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {t.navSustainability} ({sustainability.totalScore}/100)
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>

            {/* Editorial Summary */}
            <p className="mt-4 text-sm text-stone-700 leading-relaxed">
              {currentItinerary.aiNarrativeSummary}
            </p>

            {/* Dynamic Tourism Balancing Notice if Swaps Applied */}
            {currentItinerary.balancingSwapsApplied.length > 0 && (
              <div className="mt-4 p-4 bg-stone-50 border border-stone-200 rounded-lg space-y-2">
                <p className="text-xs font-semibold text-stone-900">
                  {t.tabBalancingEngine} (
                  {currentItinerary.balancingSwapsApplied.length}):
                </p>
                {currentItinerary.balancingSwapsApplied.map((swap, i) => (
                  <p key={i} className="text-xs text-stone-600 leading-relaxed">
                    <strong>{swap.originalHighDemandName}</strong> →{' '}
                    <strong className="text-emerald-900">
                      {swap.selectedAlternativeName}
                    </strong>{' '}
                    — {swap.rationale}
                  </p>
                ))}
              </div>
            )}

            {/* Day-by-Day Cards */}
            <div className="mt-6 space-y-5">
              {currentItinerary.days.map((day, idx) => {
                const dayDest = destinations.find(
                  (d) => d.id === day.destinationId
                );
                return (
                  <div
                    key={`${day.destinationId}-day-${idx}`}
                    className="p-5 border border-[#DFCEB8] rounded-xl space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-3 border-b border-[#E8DAC8]">
                      <div className="flex items-start gap-3 min-w-0">
                        {dayDest && (
                          <div
                            className="relative w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-lg overflow-hidden bg-stone-900 border border-[#DFCEB8]"
                            title={
                              dayDest.photoAttribution
                                ? `Photo: ${dayDest.photoAttribution.author} (${dayDest.photoAttribution.license})`
                                : dayDest.name
                            }
                          >
                            <ResilientImage
                              src={dayDest.imageUrl}
                              alt={dayDest.imageAlt}
                              fallbackLabel={dayDest.name}
                              attribution={dayDest.photoAttribution}
                              showAttributionBadge={false}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                            <span className="font-mono tabular-nums font-semibold text-[#854E25]">
                              {t.dayPrefix} {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{day.district}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {localizeCategory(day.category, selectedLanguage)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {localizeDemandLevel(
                                day.typicalDemandLevel,
                                selectedLanguage
                              )}
                            </span>
                            {day.isHiddenGem && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-800 font-semibold">
                                  {t.hiddenGemTag}
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="font-display text-lg font-semibold text-[#2A1810] mt-1">
                            {day.destinationName}
                          </h3>
                          {day.selectionReason && (
                            <p className="text-[11px] text-stone-500 mt-0.5">
                              {day.selectionReason}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="text-start sm:text-end font-mono tabular-nums text-xs text-stone-600 shrink-0">
                        <div>
                          {t.transitLegLabel}: {day.legDistanceKm} km
                        </div>
                        <div>
                          ₹
                          {day.estimatedDayCostPerPersonINR.toLocaleString(
                            'en-IN'
                          )}{' '}
                          / {t.perPersonLabel}
                        </div>
                      </div>
                    </div>

                  {(() => {
                    const dayReport = weatherData?.reportsByDestId[day.destinationId];
                    const dayWeather = getItineraryDayWeatherGuidance(
                      day,
                      dayDest,
                      dayReport,
                      idx
                    );
                    if (!dayWeather) return null;
                    const bestAlt = dayWeather.bestAlternative;
                    return (
                      <div
                        className={`p-3.5 rounded-lg border text-xs space-y-1.5 ${
                          dayWeather.suitability === 'advisory'
                            ? 'bg-rose-50/75 border-rose-200 text-rose-950'
                            : dayWeather.suitability === 'caution'
                            ? 'bg-amber-50/75 border-amber-200 text-amber-950'
                            : 'bg-[#FAF4EB] border-[#DFCEB8] text-[#2A1810]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold inline-flex items-center gap-1.5">
                            <CloudRain className="w-3.5 h-3.5 text-[#854E25] shrink-0" />
                            <span>
                              {w.plannerDayWeatherHeading} ({dayWeather.forecastDate})
                            </span>
                          </span>
                          <span className="font-mono tabular-nums text-[11px] font-semibold">
                            {dayWeather.tempMinC}°–{dayWeather.tempMaxC}°C ·{' '}
                            {dayWeather.conditionLabel} · Rain{' '}
                            {dayWeather.rainProbabilityPercent}%
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed">
                          {dayWeather.guidanceHeadline}.{' '}
                          <span className="text-stone-700">
                            {dayWeather.primarySuggestion}.
                          </span>
                        </p>
                        {dayWeather.suitability !== 'favorable' && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/10 text-[11px]">
                            <span>
                              <strong>{w.plannerBackupLabel}:</strong>{' '}
                              {dayWeather.indoorFallbackSuggestion}
                            </span>
                            {bestAlt && onReplaceDestinationInTrip && (
                              <button
                                type="button"
                                onClick={() =>
                                  onReplaceDestinationInTrip(
                                    day.destinationId,
                                    bestAlt.destinationId
                                  )
                                }
                                className="px-2.5 py-1 bg-[#2A1810] text-white font-semibold rounded hover:bg-[#462A1D] inline-flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <ArrowRightLeft className="w-3 h-3" />
                                <span>
                                  Swap → {bestAlt.destinationName.split(' (')[0]} (
                                  {bestAlt.temperatureC}°C)
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-stone-700 leading-relaxed">
                    <div>
                      <span className="font-semibold text-stone-900 block mb-1">
                        {t.morningExplorationLabel}
                      </span>
                      {day.morningActivity}
                    </div>
                    <div>
                      <span className="font-semibold text-stone-900 block mb-1">
                        {t.afternoonImmersionLabel}
                      </span>
                      {day.afternoonActivity}
                    </div>
                    <div>
                      <span className="font-semibold text-stone-900 block mb-1">
                        {t.eveningCraftCulinaryLabel}
                      </span>
                      {day.eveningAndCulinary}
                    </div>
                  </div>
                </div>
              );
            })}
            </div>

            {/* Cultural & Eco Etiquette Footer */}
            <div className="mt-6 pt-5 border-t border-stone-200">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-900 mb-2.5">
                {t.etiquetteHeading}
              </h3>
              <ul className="space-y-1.5 text-xs text-stone-600 list-disc ps-4">
                {currentItinerary.culturalEtiquetteTips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
