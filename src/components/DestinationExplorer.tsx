import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRightLeft,
  BookOpen,
  Bookmark,
  Check,
  MapPin,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  BalancingRecommendation,
  DemandIndicator,
  Destination,
  DestinationCategory,
  RegionZone,
  WeatherBatchResponse,
} from '../types/tourism';
import { FEATURED_STORY_IDS } from '../data/heritageStories';
import {
  getTranslation,
  localizeCategory,
  localizeDemandLevel,
  SupportedLanguageCode,
} from '../i18n/translations';
import { getDynamicBalancingRecommendations } from '../utils/calculations';
import { ResilientImage } from './ResilientImage';
import { DestinationExperience3DModal } from './DestinationExperience3DModal';
import {
  Button,
  EmptyStateCard,
  FeedbackBanner,
  SectionHeader,
} from './ui/DesignSystem';

interface DestinationExplorerProps {
  destinations: Destination[];
  selectedIds: string[];
  selectedLanguage: SupportedLanguageCode;
  weatherData?: WeatherBatchResponse | null;
  onToggleDestinationInTrip: (id: string) => void;
  onReplaceDestinationInTrip: (oldId: string, newId: string) => void;
  onNavigateToPlanner: () => void;
  onOpenHeritageStory?: (destinationId: string) => void;
  onOpenDestinationIn3DMap?: (destinationId: string) => void;
  initialSubTab?: 'all' | 'hidden-gems' | 'balancing-engine';
}

export const DestinationExplorer: React.FC<DestinationExplorerProps> = ({
  destinations,
  selectedIds,
  selectedLanguage,
  weatherData,
  onToggleDestinationInTrip,
  onReplaceDestinationInTrip,
  onNavigateToPlanner,
  onOpenHeritageStory,
  onOpenDestinationIn3DMap,
  initialSubTab = 'all',
}) => {
  const t = getTranslation(selectedLanguage);
  const [activeSubTab, setActiveSubTab] = useState<
    'all' | 'hidden-gems' | 'balancing-engine'
  >(initialSubTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedRegion, setSelectedRegion] = useState<string>('ALL');
  const [selectedDemand, setSelectedDemand] = useState<string>('ALL');
  const [selectedHubForBalancing, setSelectedHubForBalancing] =
    useState<string>('all');
  const [inspectedDestination, setInspectedDestination] =
    useState<Destination | null>(null);
  const [recentSwapFeedback, setRecentSwapFeedback] = useState<string | null>(
    null
  );
  const [cardTilt, setCardTilt] = useState<{
    id: string;
    rx: number;
    ry: number;
  } | null>(null);

  const handleCardPointerMove = (
    destId: string,
    e: React.MouseEvent<HTMLElement>
  ) => {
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
    setCardTilt({ id: destId, rx: -ny * 4.5, ry: nx * 5.5 });
  };

  const highDemandHubs = useMemo(
    () => destinations.filter((d) => d.typicalDemandLevel === 'High'),
    [destinations]
  );

  const balancingPairs: BalancingRecommendation[] = useMemo(
    () =>
      getDynamicBalancingRecommendations(
        selectedHubForBalancing === 'all' ? undefined : selectedHubForBalancing,
        destinations
      ),
    [selectedHubForBalancing, destinations]
  );

  const filteredDestinations = useMemo(() => {
    return destinations.filter((dest) => {
      if (activeSubTab === 'hidden-gems' && !dest.isHiddenGem) {
        return false;
      }
      if (selectedCategory !== 'ALL' && dest.category !== selectedCategory) {
        return false;
      }
      if (selectedRegion !== 'ALL' && dest.region !== selectedRegion) {
        return false;
      }
      if (
        selectedDemand !== 'ALL' &&
        dest.typicalDemandLevel !== selectedDemand
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = dest.name.toLowerCase().includes(q);
        const matchTamil = dest.tamilName.toLowerCase().includes(q);
        const matchDistrict = dest.district.toLowerCase().includes(q);
        const matchCraft = dest.localCraftOrFood.toLowerCase().includes(q);
        const matchDesc = dest.description.toLowerCase().includes(q);
        if (
          !matchName &&
          !matchTamil &&
          !matchDistrict &&
          !matchCraft &&
          !matchDesc
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    destinations,
    activeSubTab,
    selectedCategory,
    selectedRegion,
    selectedDemand,
    searchQuery,
  ]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedCategory !== 'ALL' ||
    selectedRegion !== 'ALL' ||
    selectedDemand !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedRegion('ALL');
    setSelectedDemand('ALL');
  };

  const handleOpenDestinationModal = (dest: Destination) => {
    setInspectedDestination(dest);
  };

  const handleTriggerSwap = (
    highDemand: Destination,
    alternative: Destination
  ) => {
    onReplaceDestinationInTrip(highDemand.id, alternative.id);
    setRecentSwapFeedback(
      `${t.ctaSwappedIn}: ${highDemand.name.split(' (')[0]} → ${
        alternative.name.split(' (')[0]
      }`
    );
    setTimeout(() => setRecentSwapFeedback(null), 5000);
  };

  const renderDemandLabel = (level: DemandIndicator) => {
    const label = localizeDemandLevel(level, selectedLanguage);
    if (level === 'Low') {
      return <span className="text-emerald-800 font-medium">{label}</span>;
    }
    if (level === 'Moderate') {
      return <span className="text-amber-800 font-medium">{label}</span>;
    }
    return <span className="text-rose-800 font-medium">{label}</span>;
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-10">
      {/* Header & Workspace Mode Switcher */}
      <SectionHeader
        kicker={t.explorerKicker}
        title={t.explorerTitle}
        subtitle={t.explorerSubtitle}
        action={
          <div
            className="inline-flex items-center gap-1 p-1 bg-[#E8DAC8]/80 rounded-xl max-w-full overflow-x-auto scrollbar-none"
            role="tablist"
            aria-label="Explorer module view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'all'}
              onClick={() => setActiveSubTab('all')}
              className={`min-h-[38px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === 'all'
                  ? 'bg-[#FFFDF8] text-[#2A1810] shadow-xs'
                  : 'text-stone-700 hover:text-[#2A1810]'
              }`}
            >
              {t.tabAllDestinations} ({destinations.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'hidden-gems'}
              onClick={() => setActiveSubTab('hidden-gems')}
              className={`min-h-[38px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === 'hidden-gems'
                  ? 'bg-[#FFFDF8] text-[#2A1810] shadow-xs'
                  : 'text-stone-700 hover:text-[#2A1810]'
              }`}
            >
              {t.tabHiddenGems} ({destinations.filter((d) => d.isHiddenGem).length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'balancing-engine'}
              onClick={() => setActiveSubTab('balancing-engine')}
              className={`min-h-[38px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === 'balancing-engine'
                  ? 'bg-[#FFFDF8] text-[#2A1810] shadow-xs'
                  : 'text-stone-700 hover:text-[#2A1810]'
              }`}
            >
              {t.tabBalancingEngine}
            </button>
          </div>
        }
      />

      {/* Animated Swap Confirmation Banner */}
      <AnimatePresence>
        {recentSwapFeedback && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="mt-4"
          >
            <FeedbackBanner
              tone="success"
              message={recentSwapFeedback}
              onDismiss={() => setRecentSwapFeedback(null)}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onNavigateToPlanner}
                >
                  {t.navPlanner}
                </Button>
              }
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Selected Trip Tray Bar */}
      {selectedIds.length > 0 && (
        <div className="mt-6 p-4 bg-[#2A1810] text-stone-100 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-sm flex items-center gap-2.5 flex-wrap">
            <Bookmark className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="font-semibold text-amber-300 tabular-nums">
              {selectedIds.length}
            </span>
            <span>{t.pinnedStopsTrayText}</span>
            <span className="text-stone-200">
              {selectedIds
                .map(
                  (id) =>
                    destinations.find((d) => d.id === id)?.name.split(' (')[0]
                )
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateToPlanner}
            className="px-4 py-2 text-xs font-semibold bg-[#A46434] text-white rounded-lg hover:bg-[#854E25] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.buildItineraryWithStopsBtn}
          </button>
        </div>
      )}

      {/* VIEW 1 & 2: LIVING HERITAGE DESTINATION CARDS */}
      {activeSubTab !== 'balancing-engine' && (
        <div className="mt-8">
          {/* Standardized Filter Controls Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pb-6 border-b border-[#DFCEB8]">
            <div className="md:col-span-4 relative flex items-center">
              <label htmlFor="dest-search" className="sr-only">
                {t.searchPlaceholder}
              </label>
              <Search className="w-4 h-4 text-stone-400 absolute start-3.5 pointer-events-none shrink-0" />
              <input
                id="dest-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full ps-10 pe-4 py-2.5 text-sm bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#A46434]"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="category-select" className="sr-only">
                {t.filterAllCategories}
              </label>
              <select
                id="category-select"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810] focus:outline-none focus:ring-2 focus:ring-[#A46434]"
              >
                <option value="ALL">{t.filterAllCategories}</option>
                {Object.values(DestinationCategory).map((cat) => (
                  <option key={cat} value={cat}>
                    {localizeCategory(cat, selectedLanguage)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="region-select" className="sr-only">
                {t.filterAllRegions}
              </label>
              <select
                id="region-select"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810] focus:outline-none focus:ring-2 focus:ring-[#A46434]"
              >
                <option value="ALL">{t.filterAllRegions}</option>
                {Object.values(RegionZone).map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="demand-select" className="sr-only">
                {t.filterAnyDemand}
              </label>
              <select
                id="demand-select"
                value={selectedDemand}
                onChange={(e) => setSelectedDemand(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg text-[#2A1810] focus:outline-none focus:ring-2 focus:ring-[#A46434]"
              >
                <option value="ALL">{t.filterAnyDemand}</option>
                <option value="Low">{t.filterLowDemandOnly}</option>
                <option value="Moderate">{t.filterModerateDemand}</option>
                <option value="High">{t.filterHighDemandHubs}</option>
              </select>
            </div>
          </div>

          {/* Active Filter Status & Count Strip */}
          <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
            <span className="font-mono tabular-nums">
              Showing <strong className="text-[#2A1810]">{filteredDestinations.length}</strong> of{' '}
              {activeSubTab === 'hidden-gems'
                ? destinations.filter((d) => d.isHiddenGem).length
                : destinations.length}{' '}
              stops
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-[#2A1810] hover:text-[#854E25] underline underline-offset-4 cursor-pointer"
              >
                {t.ctaResetFilters}
              </button>
            )}
          </div>

          {filteredDestinations.length === 0 ? (
            <EmptyStateCard
              icon={<Search className="w-5 h-5" />}
              title={t.emptyDestinationsTitle}
              description={t.emptyDestinationsDesc}
              actionLabel={t.ctaResetFilters}
              onAction={resetFilters}
            />
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {filteredDestinations.map((dest) => {
                const isSelected = selectedIds.includes(dest.id);
                const hasDedicatedStory = FEATURED_STORY_IDS.includes(dest.id);
                const isTilted = cardTilt?.id === dest.id;
                return (
                  <motion.article
                    key={dest.id}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-20px' }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    onMouseMove={(e) => handleCardPointerMove(dest.id, e)}
                    onMouseLeave={() => setCardTilt(null)}
                    style={{
                      transform: isTilted
                        ? `perspective(950px) rotateX(${cardTilt.rx}deg) rotateY(${cardTilt.ry}deg) translateY(-4px)`
                        : 'perspective(950px) rotateX(0deg) rotateY(0deg) translateY(0px)',
                      transition: 'transform 180ms ease-out, box-shadow 180ms ease-out',
                    }}
                    className={`bg-[#FFFDF8] border rounded-xl overflow-hidden h-full flex flex-col justify-between ${
                      isTilted ? 'shadow-xl' : 'shadow-xs'
                    } ${
                      isSelected
                        ? 'border-[#2A1810] ring-1 ring-[#2A1810]'
                        : 'border-[#DFCEB8]'
                    }`}
                  >
                    <div>
                      <div className="relative h-48 overflow-hidden bg-stone-900">
                        <ResilientImage
                          src={dest.imageUrl}
                          alt={dest.imageAlt}
                          fallbackLabel={dest.name}
                          attribution={dest.photoAttribution}
                          showAttributionBadge={true}
                          badgePosition="top-right"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                        <div className="absolute bottom-3 start-4 end-4 flex items-end justify-between gap-2 text-white">
                          <div className="min-w-0">
                            <p className="text-xs text-amber-200 font-medium truncate">
                              {dest.district} · {dest.tamilName}
                            </p>
                            <h2 className="font-display text-lg font-semibold leading-snug text-white truncate">
                              {selectedLanguage === 'ta'
                                ? `${dest.tamilName} (${dest.name.split(' (')[0]})`
                                : dest.name}
                            </h2>
                          </div>
                        </div>
                      </div>

                      <div className="p-5">
                        {/* Zero-Pill Unboxed Metadata Line with Consistent Baseline */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 mb-3">
                          <span>
                            {localizeCategory(dest.category, selectedLanguage)}
                          </span>
                          <span aria-hidden="true">·</span>
                          {renderDemandLabel(dest.typicalDemandLevel)}
                          {dest.isHiddenGem && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#14532D] font-semibold">
                                {t.hiddenGemTag}
                              </span>
                            </>
                          )}
                          {weatherData?.reportsByDestId[dest.id] && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-[#854E25] font-semibold">
                                {Math.round(
                                  weatherData.reportsByDestId[dest.id].current
                                    .temperatureC
                                )}
                                °C{' '}
                                {
                                  weatherData.reportsByDestId[dest.id].current
                                    .conditionLabel
                                }
                              </span>
                            </>
                          )}
                        </div>

                        <p className="text-sm text-stone-700 leading-relaxed line-clamp-3">
                          {dest.description}
                        </p>

                        <div className="mt-4 pt-3 border-t border-stone-100 space-y-1.5 text-xs text-stone-600">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-stone-500 shrink-0">
                              {t.estVisitStayLabel}
                            </span>
                            <span className="font-mono tabular-nums font-medium text-stone-900 text-end">
                              {dest.estimatedVisitHours}h ({dest.recommendedDays}d) · ₹
                              {dest.estimatedDailyCostINR.homestay_eco.toLocaleString(
                                'en-IN'
                              )}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-stone-500 shrink-0">
                              {t.giCraftAndFoodLabel}
                            </span>
                            <span className="text-end text-stone-800 truncate">
                              {dest.localCraftOrFood}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Standardized Card Action Footer */}
                    <div className="px-5 pb-5 pt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E8DAC8]/70">
                      <div className="flex flex-wrap items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleOpenDestinationModal(dest)}
                          className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#2A1810] hover:text-[#854E25] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.ctaTellMeTheStory}</span>
                        </button>

                        {hasDedicatedStory && onOpenHeritageStory && (
                          <button
                            type="button"
                            onClick={() => onOpenHeritageStory(dest.id)}
                            className="min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-stone-700 hover:text-[#2A1810] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.navHeritage}</span>
                          </button>
                        )}

                        {onOpenDestinationIn3DMap && (
                          <button
                            type="button"
                            onClick={() => onOpenDestinationIn3DMap(dest.id)}
                            title="View on 3D Tamil Nadu Map"
                            className="min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-stone-700 hover:text-[#854E25] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>3D</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleDestinationInTrip(dest.id)}
                        className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-[#1F5E3B] text-white hover:bg-emerald-900'
                            : 'bg-[#2A1810] text-white hover:bg-[#462A1D]'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.ctaInRoute}</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.ctaAddStop}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: DYNAMIC TOURISM BALANCING ENGINE */}
      {activeSubTab === 'balancing-engine' && (
        <div className="mt-8 space-y-8">
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#DFCEB8]">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#2A1810]">
                  {t.balancingMatrixTitle}
                </h2>
                <p className="mt-1 text-sm text-stone-600 max-w-2xl">
                  {t.balancingMatrixSubtitle}
                </p>
              </div>

              <div className="shrink-0">
                <label
                  htmlFor="hub-filter"
                  className="block text-xs font-medium text-stone-500 mb-1"
                >
                  {t.filterByHighDemandHubLabel}
                </label>
                <select
                  id="hub-filter"
                  value={selectedHubForBalancing}
                  onChange={(e) => setSelectedHubForBalancing(e.target.value)}
                  className="px-3.5 py-2 text-sm bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] font-medium focus:outline-none focus:ring-2 focus:ring-[#A46434]"
                >
                  <option value="all">
                    {t.allHighDemandHubsOption} ({highDemandHubs.length})
                  </option>
                  {highDemandHubs.map((hub) => (
                    <option key={hub.id} value={hub.id}>
                      {hub.name} ({hub.district})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {balancingPairs.map((pair) => {
                const isAltSelected = selectedIds.includes(
                  pair.alternativeDestination.id
                );
                return (
                  <motion.div
                    key={`${pair.highDemandDestination.id}-${pair.alternativeDestination.id}`}
                    layout
                    transition={{ duration: 0.22 }}
                    className="p-5 bg-[#FAF4EB]/70 border border-[#DFCEB8] rounded-xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                  >
                    {/* High Demand Hub */}
                    <div className="lg:col-span-4 space-y-1">
                      <p className="text-xs text-rose-800 font-medium">
                        {t.demandHighLabel} ·{' '}
                        {pair.highDemandDestination.district}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-[#2A1810]">
                        {pair.highDemandDestination.name}
                      </h3>
                      <p className="text-xs text-stone-500 leading-relaxed">
                        {pair.highDemandDestination.demandContextNote}
                      </p>
                    </div>

                    {/* Arrow & Suitability Metrics */}
                    <div className="lg:col-span-3 flex flex-col items-start lg:items-center justify-center border-y lg:border-y-0 lg:border-x border-[#DFCEB8] py-3 lg:py-0 lg:px-4">
                      <div className="inline-flex items-center gap-2 text-[#2A1810] font-mono tabular-nums text-sm font-semibold">
                        <ArrowRightLeft className="w-4 h-4 shrink-0 text-[#A46434]" />
                        <span>
                          {pair.suitabilityScore}% {t.matchScoreLabel}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 font-mono tabular-nums mt-1">
                        {pair.distanceBetweenKm} {t.kmApartLabel} ·{' '}
                        {pair.costDifferencePercent <= 0
                          ? `${Math.abs(pair.costDifferencePercent)}% ${t.lowerDailyEstLabel}`
                          : `+${pair.costDifferencePercent}% ${t.higherDailyEstLabel}`}
                      </p>
                    </div>

                    {/* Recommended Low/Moderate Demand Alternative */}
                    <div className="lg:col-span-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs text-emerald-800 font-medium">
                          {t.recommendedAlternativeLabel} ·{' '}
                          {localizeDemandLevel(
                            pair.alternativeDestination.typicalDemandLevel,
                            selectedLanguage
                          )}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-[#2A1810]">
                          {pair.alternativeDestination.name}
                        </h3>
                        <p className="text-xs text-stone-600 leading-relaxed">
                          {pair.decongestionBenefit}
                        </p>
                      </div>

                      <div className="shrink-0 flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleTriggerSwap(
                              pair.highDemandDestination,
                              pair.alternativeDestination
                            )
                          }
                          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isAltSelected
                              ? 'bg-[#1F5E3B] text-white'
                              : 'bg-[#2A1810] text-white hover:bg-[#462A1D]'
                          }`}
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isAltSelected ? t.ctaSwappedIn : t.ctaSwapIn}
                          </span>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3D Destination Experience Modal */}
      {inspectedDestination && (
        <DestinationExperience3DModal
          destination={inspectedDestination}
          allDestinations={destinations}
          selectedLanguage={selectedLanguage}
          isSelectedInTrip={selectedIds.includes(inspectedDestination.id)}
          weatherReport={
            weatherData?.reportsByDestId[inspectedDestination.id] || null
          }
          onToggleDestinationInTrip={onToggleDestinationInTrip}
          onReplaceDestinationInTrip={onReplaceDestinationInTrip}
          onFocusOn3DMap={onOpenDestinationIn3DMap}
          onOpenHeritageStory={onOpenHeritageStory}
          onClose={() => setInspectedDestination(null)}
        />
      )}
    </div>
  );
};
