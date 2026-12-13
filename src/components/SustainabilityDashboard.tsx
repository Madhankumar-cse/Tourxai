import React, { Suspense, lazy } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import {
  Destination,
  GeneratedItinerary,
  StayTier,
  TransportMode,
  TripPreferences,
} from '../types/tourism';
import {
  getTranslation,
  localizeStayTier,
  localizeTransportMode,
  SupportedLanguageCode,
} from '../i18n/translations';
import {
  STAY_TIER_METADATA,
  TRANSPORT_METADATA,
} from '../utils/calculations';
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

interface SustainabilityDashboardProps {
  currentItinerary: GeneratedItinerary;
  destinations: Destination[];
  selectedLanguage: SupportedLanguageCode;
  onUpdatePreferences: (next: TripPreferences) => void;
  onNavigateToPlanner: () => void;
}

export const SustainabilityDashboard: React.FC<SustainabilityDashboardProps> = ({
  currentItinerary,
  destinations,
  selectedLanguage,
  onUpdatePreferences,
  onNavigateToPlanner,
}) => {
  const t = getTranslation(selectedLanguage);
  const { sustainability, preferences, budget } = currentItinerary;
  const { pillars, metrics } = sustainability;

  const applyUpgrade = (
    actionType:
      | 'switch_rail_bus'
      | 'switch_ev_hybrid'
      | 'switch_homestay'
      | 'prioritize_gems'
  ) => {
    if (actionType === 'switch_rail_bus') {
      onUpdatePreferences({
        ...preferences,
        transportMode: 'rail_bus',
      });
    } else if (actionType === 'switch_ev_hybrid') {
      onUpdatePreferences({
        ...preferences,
        transportMode: 'ev_train_hybrid',
      });
    } else if (actionType === 'switch_homestay') {
      onUpdatePreferences({
        ...preferences,
        stayTier: 'homestay_eco',
      });
    } else if (actionType === 'prioritize_gems') {
      onUpdatePreferences({
        ...preferences,
        prioritizeHiddenGems: true,
        enableDynamicBalancing: true,
      });
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-10">
      {/* Header */}
      <SectionHeader
        kicker={t.sustainabilityKicker}
        title={t.sustainabilityTitle}
        subtitle={t.sustainabilitySubtitle}
        action={
          <Button
            variant="primary"
            size="md"
            onClick={onNavigateToPlanner}
          >
            {t.navPlanner} ({currentItinerary.preferences.durationDays}d)
          </Button>
        }
      />

      {/* Top 4-Metric Strip */}
      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <span className="text-xs text-stone-500 block">
              {t.compositeScoreLabel}
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-3xl font-bold text-emerald-900">
                {sustainability.totalScore}
              </span>
              <span className="font-mono tabular-nums text-sm text-stone-600">
                / 100
              </span>
            </div>
          </div>
          <p className="mt-1.5 text-xs font-medium text-stone-700">
            {sustainability.ratingLabel}
          </p>
        </div>

        <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <span className="text-xs text-stone-500 block">
              {t.transportFootprintLabel}
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-3xl font-bold text-[#2A1810]">
                {metrics.estimatedTotalCO2Kg}
              </span>
              <span className="font-mono tabular-nums text-sm text-stone-500">
                kg CO₂e
              </span>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-emerald-800 font-mono tabular-nums">
            -{metrics.co2SavedVsBaselineKg} kg vs SUV ({metrics.baselineSUVCO2Kg}{' '}
            kg)
          </p>
        </div>

        <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <span className="text-xs text-stone-500 block">
              {t.lowModDemandBalanceLabel}
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-3xl font-bold text-[#2A1810]">
                {metrics.lowOrModerateDemandRatioPercent}%
              </span>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-stone-600 font-mono tabular-nums">
            {metrics.hiddenGemsRatioPercent}% {t.hiddenGemTag}
          </p>
        </div>

        <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <span className="text-xs text-stone-500 block">
              {t.localRetentionLabel}
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-3xl font-bold text-[#854E25]">
                ₹{metrics.estimatedLocalArtisanSpendINR.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-stone-600">
            {t.localRetentionDesc}
          </p>
        </div>
      </div>

      {/* 2-Column Split: 4-Pillar Breakdown & Interactive Simulator */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Pillar Breakdown */}
        <div className="lg:col-span-7 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#2A1810]">
              {t.pillarBreakdownHeading}
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              {t.pillarBreakdownSubtitle} ({sustainability.totalScore}/100)
            </p>
          </div>

          <Suspense
            fallback={
              <div className="h-[240px] rounded-xl border border-[#DFCEB8] bg-[#FAF4EB] p-4 flex flex-col justify-between">
                <SkeletonBlock className="h-4 w-44 rounded" />
                <SkeletonBlock className="h-32 w-full rounded-lg" />
                <SkeletonBlock className="h-3 w-32 rounded" />
              </div>
            }
          >
            <LazyAnalytics3DCanvas
              mode="sustainability"
              itinerary={currentItinerary}
              destinations={destinations}
              heightClassName="h-[240px]"
            />
          </Suspense>

          <div className="space-y-5">
            {/* Pillar 1 */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-stone-900">
                <span>{t.pillarATitle}</span>
                <span className="font-mono tabular-nums">
                  {pillars.transportCarbonScore} / {pillars.transportMax} pts
                </span>
              </div>
              <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-800 rounded-full"
                  style={{
                    width: `${(pillars.transportCarbonScore / pillars.transportMax) * 100}%`,
                  }}
                />
              </div>
              <p className="text-xs text-stone-600">
                {sustainability.documentedFormulas[0]}
              </p>
            </div>

            {/* Pillar 2 */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-stone-900">
                <span>{t.pillarBTitle}</span>
                <span className="font-mono tabular-nums">
                  {pillars.decongestionScore} / {pillars.decongestionMax} pts
                </span>
              </div>
              <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-700 rounded-full"
                  style={{
                    width: `${(pillars.decongestionScore / pillars.decongestionMax) * 100}%`,
                  }}
                />
              </div>
              <p className="text-xs text-stone-600">
                {sustainability.documentedFormulas[1]}
              </p>
            </div>

            {/* Pillar 3 */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-stone-900">
                <span>{t.pillarCTitle}</span>
                <span className="font-mono tabular-nums">
                  {pillars.localEconomyScore} / {pillars.localEconomyMax} pts
                </span>
              </div>
              <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#A46434] rounded-full"
                  style={{
                    width: `${(pillars.localEconomyScore / pillars.localEconomyMax) * 100}%`,
                  }}
                />
              </div>
              <p className="text-xs text-stone-600">
                {sustainability.documentedFormulas[2]}
              </p>
            </div>

            {/* Pillar 4 */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-[#2A1810]">
                <span>{t.pillarDTitle}</span>
                <span className="font-mono tabular-nums">
                  {pillars.paceEfficiencyScore} / {pillars.paceEfficiencyMax} pts
                </span>
              </div>
              <div className="w-full h-2.5 bg-[#E8DAC8]/70 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2A1810] rounded-full"
                  style={{
                    width: `${(pillars.paceEfficiencyScore / pillars.paceEfficiencyMax) * 100}%`,
                  }}
                />
              </div>
              <p className="text-xs text-stone-600">
                {sustainability.documentedFormulas[3]}
              </p>
            </div>
          </div>

          {/* Emission Factor Reference Table */}
          <div className="pt-4 border-t border-stone-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-900 mb-3">
              {t.pillarATitle}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500">
                    <th className="py-2 font-medium text-start">
                      {t.transportModeLabel}
                    </th>
                    <th className="py-2 font-medium text-end">gCO₂/pkm</th>
                    <th className="py-2 font-medium text-end">
                      {budget.totalRouteKm} km
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-stone-800">
                  {(Object.keys(TRANSPORT_METADATA) as TransportMode[]).map((m) => {
                    const meta = TRANSPORT_METADATA[m];
                    const isSelected = preferences.transportMode === m;
                    const modeTotalKg = (
                      (budget.totalRouteKm *
                        meta.co2GramsPerPassengerKm *
                        (meta.isPerPersonCost ? preferences.travelersCount : 1.4)) /
                      1000
                    ).toFixed(1);
                    return (
                      <tr
                        key={m}
                        className={
                          isSelected ? 'bg-emerald-50/70 font-semibold' : ''
                        }
                      >
                        <td className="py-2">
                          {localizeTransportMode(m, selectedLanguage)}
                        </td>
                        <td className="py-2 text-end font-mono tabular-nums">
                          {meta.co2GramsPerPassengerKm} g
                        </td>
                        <td className="py-2 text-end font-mono tabular-nums">
                          {modeTotalKg} kg CO₂e
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Interactive Green Upgrades & Simulator */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#2A1810]">
              {t.simulatorHeading}
            </h2>
            <p className="text-xs text-stone-600 leading-relaxed">
              {t.simulatorSubtitle}
            </p>

            <div className="space-y-3 pt-2">
              <div>
                <label
                  htmlFor="sim-transport"
                  className="block text-xs font-semibold text-[#2A1810] mb-1"
                >
                  {t.simulateTransportLabel}
                </label>
                <select
                  id="sim-transport"
                  value={preferences.transportMode}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      transportMode: e.target.value as TransportMode,
                    })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] font-medium focus:outline-none focus:ring-2 focus:ring-[#A46434]"
                >
                  {(Object.keys(TRANSPORT_METADATA) as TransportMode[]).map((m) => (
                    <option key={m} value={m}>
                      {localizeTransportMode(m, selectedLanguage)} (
                      {TRANSPORT_METADATA[m].co2GramsPerPassengerKm} gCO₂/pkm)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sim-stay"
                  className="block text-xs font-semibold text-[#2A1810] mb-1"
                >
                  {t.simulateStayLabel}
                </label>
                <select
                  id="sim-stay"
                  value={preferences.stayTier}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      stayTier: e.target.value as StayTier,
                    })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] font-medium focus:outline-none focus:ring-2 focus:ring-[#A46434]"
                >
                  {(Object.keys(STAY_TIER_METADATA) as StayTier[]).map((s) => (
                    <option key={s} value={s}>
                      {localizeStayTier(s, selectedLanguage)} (
                      {Math.round(
                        STAY_TIER_METADATA[s].localRetentionMultiplier * 100
                      )}
                      %)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {sustainability.actionableUpgrades.length > 0 ? (
              <div className="pt-4 border-t border-stone-200 space-y-2.5">
                <p className="text-xs font-semibold text-stone-900">
                  {t.recommendedUpgradesHeading}
                </p>
                {sustainability.actionableUpgrades.map((upg, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => applyUpgrade(upg.actionType)}
                    className="w-full p-3 text-start border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-100/60 rounded-lg transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-semibold text-emerald-950">
                        {upg.label}
                      </p>
                      <p className="text-[11px] text-emerald-800 font-mono tabular-nums mt-0.5">
                        +{upg.scoreGain} pts · ~{upg.co2SavedKg} kg CO₂e
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-emerald-800 shrink-0" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2.5 text-xs text-emerald-950">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{t.maxGreenActiveText}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
