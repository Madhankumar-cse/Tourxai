import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Box,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  HardDrive,
  Loader2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FEATURED_STORY_IDS,
  HERITAGE_STORIES,
  StoryMode,
} from '../data/heritageStories';
import { Destination } from '../types/tourism';
import {
  getTranslation,
  LANGUAGE_META_MAP,
  SupportedLanguageCode,
} from '../i18n/translations';
import { getHeritageArStrings } from '../i18n/heritageArTranslations';
import {
  buildMultilingualNarrationScript,
  speakNarrationWithWebSpeech,
  stopSpeechNarration,
} from '../domain/heritage-recognition';
import { ResilientImage } from './ResilientImage';

const LazyHeritageRecognitionStudio = lazy(() =>
  import('./HeritageRecognitionStudio').then((m) => ({
    default: m.HeritageRecognitionStudio,
  }))
);

export type HeritageWorkspaceTab = 'story' | 'scanner' | '3d_ar' | 'offline';

interface HeritageStoryExperienceProps {
  destinations: Destination[];
  selectedLanguage: SupportedLanguageCode;
  initialDestinationId?: string;
  initialTab?: HeritageWorkspaceTab;
  isOfflineEffective?: boolean;
  onExploreDestinationInAtlas: (destinationId: string) => void;
  onAddDestinationToTrip: (destinationId: string) => void;
  selectedTripDestinationIds: string[];
}

interface StorytellerResult {
  destinationId: string;
  destinationName: string;
  mode: StoryMode;
  languageCode: string;
  languageName: string;
  isLiveAI: boolean;
  sourceBadge: string;
  storyText: string;
  verificationNote: string;
}

export const HeritageStoryExperience: React.FC<HeritageStoryExperienceProps> = ({
  destinations,
  selectedLanguage,
  initialDestinationId = 'thanjavur',
  initialTab = 'story',
  isOfflineEffective = false,
  onExploreDestinationInAtlas,
  onAddDestinationToTrip,
  selectedTripDestinationIds,
}) => {
  const t = getTranslation(selectedLanguage);
  const arStrings = getHeritageArStrings(selectedLanguage);
  const [activeTab, setActiveTab] = useState<HeritageWorkspaceTab>(initialTab);
  const [activeDestId, setActiveDestId] = useState<string>(
    initialDestinationId || 'thanjavur'
  );
  const [revealedChaptersCount, setRevealedChaptersCount] = useState<number>(1);
  const [showTimeline, setShowTimeline] = useState<boolean>(true);
  const [isSpeakingStory, setIsSpeakingStory] = useState<boolean>(false);

  // AI Heritage Storyteller State
  const [storyMode, setStoryMode] = useState<StoryMode>('concise');
  const [isLoadingStory, setIsLoadingStory] = useState<boolean>(false);
  const [storyError, setStoryError] = useState<string | null>(null);
  const [storyResult, setStoryResult] = useState<StorytellerResult | null>(null);

  useEffect(() => {
    if (initialDestinationId) {
      setActiveDestId(initialDestinationId);
    }
  }, [initialDestinationId]);

  useEffect(() => {
    return () => {
      stopSpeechNarration();
    };
  }, []);

  const activeStory =
    HERITAGE_STORIES[activeDestId] || HERITAGE_STORIES.thanjavur;
  const activeDestination =
    destinations.find((d) => d.id === activeDestId) || destinations[0];

  const handleSelectStoryDest = (id: string) => {
    setActiveDestId(id);
    setRevealedChaptersCount(1);
    setStoryResult(null);
    setStoryError(null);
  };

  const handleTellMeTheStory = async (modeToUse: StoryMode = storyMode) => {
    setStoryMode(modeToUse);
    setIsLoadingStory(true);
    setStoryError(null);

    const langMeta = LANGUAGE_META_MAP[selectedLanguage];

    try {
      const response = await fetch('/api/ai/storyteller', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinationId: activeDestId,
          mode: modeToUse,
          languageCode: selectedLanguage,
          languageName: langMeta?.englishName || 'English',
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to load heritage story.');
      }
      setStoryResult(data);
    } catch (err) {
      setStoryError(
        err instanceof Error
          ? err.message
          : 'Using curated offline heritage archive.'
      );
      setStoryResult({
        destinationId: activeDestId,
        destinationName: activeStory.destinationName,
        mode: modeToUse,
        languageCode: selectedLanguage,
        languageName: langMeta?.englishName || 'English',
        isLiveAI: false,
        sourceBadge: t.offlineCuratedBadge,
        storyText: activeStory.offlineStoriesByMode[modeToUse],
        verificationNote: activeStory.verificationNote,
      });
    } finally {
      setIsLoadingStory(false);
    }
  };

  const isPinnedInTrip = selectedTripDestinationIds.includes(activeDestId);

  return (
    <section
      aria-labelledby="heritage-story-heading"
      className="max-w-[1280px] mx-auto px-4 sm:px-8 py-10"
    >
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#DFCEB8]">
        <div>
          <p className="text-xs font-semibold text-[#854E25] mb-2">
            {t.ctaDiscoverStory} · UNESCO, ASI & State Epigraphic Archives
          </p>
          <h2
            id="heritage-story-heading"
            className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1810] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {t.discoverStoryHeading}
          </h2>
          <p className="mt-2 text-stone-600 text-base max-w-2xl leading-relaxed">
            {t.discoverStorySubtitle}
          </p>
        </div>

        {/* 7 Featured Heritage Destinations Selector Bar */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Featured Tamil Nadu Heritage Stories"
        >
          {FEATURED_STORY_IDS.map((id) => {
            const dest = destinations.find((d) => d.id === id);
            const shortName = dest ? dest.name.split(' (')[0] : id;
            const isSelected = activeDestId === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSelectStoryDest(id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#2A1810] text-white shadow-xs'
                    : 'bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] hover:bg-[#E8DAC8]/55'
                }`}
              >
                {shortName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Heritage Experience Workspace Sub-Tabs */}
      <div
        className="mt-6 flex flex-wrap items-center gap-2 border-b border-[#DFCEB8] pb-4"
        role="tablist"
        aria-label="Heritage Recognition, 3D AR, Story & Offline Modes"
      >
        {(
          [
            {
              id: 'story',
              label: arStrings.tabStoryTimeline,
              icon: BookOpen,
            },
            {
              id: 'scanner',
              label: arStrings.tabVisionScanner,
              icon: Camera,
            },
            {
              id: '3d_ar',
              label: arStrings.tab3dArStudio,
              icon: Box,
            },
            {
              id: 'offline',
              label: arStrings.tabOfflineArchive,
              icon: HardDrive,
            },
          ] as {
            id: HeritageWorkspaceTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#2A1810] text-white shadow-xs'
                  : 'bg-[#FAF4EB] border border-[#DFCEB8] text-[#2A1810] hover:bg-[#E8DAC8]/70'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab !== 'story' && (
        <Suspense
          fallback={
            <div className="mt-8 rounded-2xl border border-[#DFCEB8] bg-[#FAF4EB] p-12 flex flex-col items-center justify-center text-stone-600">
              <Compass className="w-7 h-7 text-[#2A1810] animate-spin mb-2" />
              <p className="text-xs font-medium">
                Loading Heritage Vision & 3D AR Studio…
              </p>
            </div>
          }
        >
          <LazyHeritageRecognitionStudio
            destinations={destinations}
            activeDestId={activeDestId}
            selectedLanguage={selectedLanguage}
            isOfflineEffective={isOfflineEffective}
            studioMode={activeTab}
            onRecognizedDestination={(destId) => setActiveDestId(destId)}
            onOpen3DStudio={(destId) => {
              if (destId) setActiveDestId(destId);
              setActiveTab('3d_ar');
            }}
            onOpenStoryTimeline={(destId) => {
              setActiveDestId(destId);
              setActiveTab('story');
            }}
            onAddDestinationToTrip={onAddDestinationToTrip}
            selectedTripDestinationIds={selectedTripDestinationIds}
          />
        </Suspense>
      )}

      {/* Main 12-Column Interactive Storytelling & Timeline Grid */}
      {activeTab === 'story' && (
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (7 cols): Progressive Heritage Story + AI Storyteller */}
        <motion.div
          key={activeDestId}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl overflow-hidden"
        >
          {/* Visual Header Banner */}
          <div className="relative h-60 sm:h-72 bg-stone-900 overflow-hidden">
            <ResilientImage
              src={activeDestination.imageUrl}
              alt={activeDestination.imageAlt}
              fallbackLabel={activeDestination.name}
              attribution={activeDestination.photoAttribution}
              showAttributionBadge={true}
              badgePosition="top-right"
              priority={true}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 text-white">
              <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200 mb-1">
                <span>{activeStory.dynastyOrEra}</span>
                <span aria-hidden="true">·</span>
                <span>{activeDestination.tamilName}</span>
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                {activeStory.destinationName}
              </h3>
              <p className="text-xs text-stone-200 mt-1">
                {activeStory.unescoOrMonumentStatus}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Concise Verified Introduction */}
            <div>
              <p className="text-sm sm:text-base text-stone-800 leading-relaxed font-medium">
                {activeStory.historicalIntro}
              </p>
            </div>

            {/* Progressive Chapters Reveal */}
            <div className="space-y-4">
              <AnimatePresence initial={false}>
                {activeStory.progressiveChapters
                  .slice(0, revealedChaptersCount)
                  .map((chapter, idx) => (
                    <motion.div
                      key={chapter.heading}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="p-4 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl"
                    >
                      <h4 className="font-display text-base font-semibold text-[#2A1810]">
                        {chapter.heading}
                      </h4>
                      <p className="mt-1.5 text-xs sm:text-sm text-stone-700 leading-relaxed">
                        {chapter.body}
                      </p>
                    </motion.div>
                  ))}
              </AnimatePresence>

              {/* Progressive "Read More" / Reveal Next Chapter Action */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {revealedChaptersCount <
                activeStory.progressiveChapters.length ? (
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedChaptersCount((prev) =>
                        Math.min(
                          activeStory.progressiveChapters.length,
                          prev + 1
                        )
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E8DAC8]/65 hover:bg-[#E8DAC8] text-[#2A1810] rounded-lg transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-[#2A1810] shrink-0" />
                    <span>
                      {t.ctaReadMore} (Chapter {revealedChaptersCount + 1} of{' '}
                      {activeStory.progressiveChapters.length})
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      All {activeStory.progressiveChapters.length} historical chapters revealed
                    </span>
                  </span>
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onAddDestinationToTrip(activeDestId)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      isPinnedInTrip
                        ? 'bg-[#1F5E3B] text-white'
                        : 'bg-[#2A1810] text-white hover:bg-[#462A1D]'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isPinnedInTrip
                        ? 'Pinned in Active Route'
                        : 'Add to Itinerary'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onExploreDestinationInAtlas(activeDestId)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-stone-300 bg-white text-stone-900 rounded-lg hover:bg-stone-50 transition-colors cursor-pointer"
                  >
                    <span>{t.ctaExploreDestination}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            </div>

            {/* Historical Verification Box */}
            <div className="p-4 bg-amber-50/70 border border-amber-200/90 rounded-xl text-xs text-stone-700 leading-relaxed">
              <p className="font-semibold text-amber-950 mb-1">
                {t.verificationNoticeLabel}:
              </p>
              <p>{activeStory.verificationNote}</p>
            </div>

            {/* ==============================================================
                SECTION 3F: AI HERITAGE STORYTELLER ("Tell Me the Story")
            ============================================================== */}
            <div className="pt-6 border-t border-[#DFCEB8] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-display text-lg font-semibold text-[#2A1810]">
                    AI Heritage Storyteller ({LANGUAGE_META_MAP[selectedLanguage]?.nativeName})
                  </h4>
                  <p className="text-xs text-stone-500">
                    Choose a narration style and tap “{t.ctaTellMeTheStory}” for a grounded explanation in your active language.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isLoadingStory}
                    onClick={() => handleTellMeTheStory(storyMode)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#A46434] text-white rounded-lg hover:bg-[#854E25] transition-colors shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {isLoadingStory ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>Narrating...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span>{t.ctaTellMeTheStory}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeakingStory) {
                        stopSpeechNarration();
                        setIsSpeakingStory(false);
                        return;
                      }
                      const text =
                        storyResult?.storyText ||
                        buildMultilingualNarrationScript({
                          destination: activeDestination,
                          languageCode: selectedLanguage,
                          mode: storyMode,
                        });
                      speakNarrationWithWebSpeech({
                        text,
                        languageCode: selectedLanguage,
                        onStart: () => setIsSpeakingStory(true),
                        onEnd: () => setIsSpeakingStory(false),
                        onError: () => setIsSpeakingStory(false),
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border border-[#DFCEB8] bg-[#FFFDF8] text-[#2A1810] rounded-lg hover:bg-[#E8DAC8]/55 cursor-pointer shrink-0"
                  >
                    {isSpeakingStory ? (
                      <VolumeX className="w-4 h-4 text-rose-700 shrink-0" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#2A1810] shrink-0" />
                    )}
                    <span>
                      {isSpeakingStory
                        ? arStrings.btnStopNarration
                        : arStrings.btnListenNarration}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('3d_ar')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] cursor-pointer shrink-0"
                  >
                    <Box className="w-3.5 h-3.5 shrink-0" />
                    <span>3D & AR</span>
                  </button>
                </div>
              </div>

              {/* 3 Storytelling Mode Tabs */}
              <div
                className="inline-flex flex-wrap items-center gap-1.5 p-1 bg-[#E8DAC8]/70 rounded-lg"
                role="group"
                aria-label="Storytelling mode selector"
              >
                {(
                  [
                    { id: 'concise', label: t.storyModeConcise },
                    { id: 'family', label: t.storyModeFamily },
                    { id: 'detailed', label: t.storyModeDetailed },
                  ] as { id: StoryMode; label: string }[]
                ).map((m) => {
                  const active = storyMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleTellMeTheStory(m.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FFFDF8] text-[#2A1810] shadow-xs'
                          : 'text-stone-600 hover:text-[#2A1810]'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {storyError && (
                <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  {storyError}
                </p>
              )}

              {storyResult && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="p-5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 pb-2 border-b border-[#E8DAC8]">
                    <span
                      className={`font-semibold ${
                        storyResult.isLiveAI
                          ? 'text-[#2A1810]'
                          : 'text-[#854E25]'
                      }`}
                    >
                      {storyResult.isLiveAI
                        ? t.aiGroundedBadge
                        : t.offlineCuratedBadge}
                    </span>
                    <span className="font-mono tabular-nums">
                      Mode: {storyResult.mode.toUpperCase()} ·{' '}
                      {storyResult.languageName}
                    </span>
                  </div>
                  <p className="text-sm text-stone-800 leading-relaxed whitespace-pre-line">
                    {storyResult.storyText}
                  </p>
                  <p className="text-[11px] text-stone-500 pt-1">
                    <strong>Source Note:</strong> {storyResult.verificationNote}
                  </p>
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>

        {/* RIGHT COLUMN (5 cols): Animated Sequential Historical Timeline */}
        <div className="lg:col-span-5 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#DFCEB8]">
            <div>
              <p className="text-xs text-stone-500">
                Chronological Epigraphy & Monument Record
              </p>
              <h3 className="font-display text-xl font-semibold text-[#2A1810] mt-0.5">
                {t.timelineHeading}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowTimeline((prev) => !prev)}
              className="px-3 py-1.5 text-xs font-semibold border border-[#DFCEB8] rounded-lg text-[#2A1810] hover:bg-[#E8DAC8]/55 cursor-pointer shrink-0"
            >
              {showTimeline ? 'Collapse' : 'Expand'}
            </button>
          </div>

          <AnimatePresence initial={false}>
            {showTimeline && (
              <motion.ol
                key={`timeline-${activeDestId}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="relative border-s border-[#DFCEB8] ms-3 space-y-6"
              >
                {activeStory.timeline.map((event, index) => (
                  <motion.li
                    key={`${event.periodOrYear}-${index}`}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: index * 0.07,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="ms-6"
                  >
                    <span className="absolute -start-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#2A1810] text-white ring-4 ring-[#FFFDF8]">
                      <Clock className="w-2.5 h-2.5" />
                    </span>
                    <div className="p-4 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl space-y-1.5">
                      <span className="font-mono tabular-nums text-xs font-bold text-[#854E25] block">
                        {event.periodOrYear}
                      </span>
                      <h4 className="font-display text-base font-semibold text-[#2A1810]">
                        {event.title}
                      </h4>
                      <p className="text-xs text-stone-700 leading-relaxed">
                        {event.description}
                      </p>
                      <p className="text-[11px] text-stone-500 pt-1">
                        Verified Source: {event.verifiedSourceNote}
                      </p>
                    </div>
                  </motion.li>
                ))}
              </motion.ol>
            )}
          </AnimatePresence>

          {/* Official Links for Active Story Destination */}
          <div className="pt-4 border-t border-[#DFCEB8]">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-700 mb-2.5">
              Official Reference Dossiers ({activeDestination.verifiedSources.length})
            </h4>
            <ul className="space-y-2">
              {activeDestination.verifiedSources.map((src) => (
                <li key={src.url}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-medium text-[#2A1810] hover:text-[#854E25] underline underline-offset-4"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>{src.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      )}
    </section>
  );
};
