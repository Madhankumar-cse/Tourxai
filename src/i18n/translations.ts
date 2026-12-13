import {
  DemandIndicator,
  DestinationCategory,
  RegionZone,
  StayTier,
  TransportMode,
} from '../types/tourism';

export type SupportedLanguageCode =
  | 'ta'
  | 'hi'
  | 'bn'
  | 'mr'
  | 'te'
  | 'gu'
  | 'ur'
  | 'kn'
  | 'or'
  | 'ml'
  | 'en';

export interface LanguageMeta {
  code: SupportedLanguageCode;
  nativeName: string;
  englishName: string;
  localeTag: string;
  dir: 'ltr' | 'rtl';
  reviewNote: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  {
    code: 'ta',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    localeTag: 'ta-IN',
    dir: 'ltr',
    reviewNote: 'Default regional language; Sangam, Chola & GI craft terms preserved in classical/modern Tamil.',
  },
  {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    localeTag: 'hi-IN',
    dir: 'ltr',
    reviewNote: 'Standard Devanagari tourism & sustainability terminology; review architectural transliterations.',
  },
  {
    code: 'bn',
    nativeName: 'বাংলা',
    englishName: 'Bengali',
    localeTag: 'bn-IN',
    dir: 'ltr',
    reviewNote: 'Natural Bengali travel phrasing; Dravidian architectural terms retained with explanation.',
  },
  {
    code: 'mr',
    nativeName: 'मराठी',
    englishName: 'Marathi',
    localeTag: 'mr-IN',
    dir: 'ltr',
    reviewNote: 'Natural Marathi vocabulary; Thanjavur Maratha historical context preserved.',
  },
  {
    code: 'te',
    nativeName: 'తెలుగు',
    englishName: 'Telugu',
    localeTag: 'te-IN',
    dir: 'ltr',
    reviewNote: 'Natural Telugu tourism & temple terminology; Nayak-era shared terms preserved.',
  },
  {
    code: 'gu',
    nativeName: 'ગુજરાતી',
    englishName: 'Gujarati',
    localeTag: 'gu-IN',
    dir: 'ltr',
    reviewNote: 'Natural Gujarati travel & budget terminology; Saurashtrian/Sungudi textile context noted.',
  },
  {
    code: 'ur',
    nativeName: 'اردو',
    englishName: 'Urdu',
    localeTag: 'ur-IN',
    dir: 'rtl',
    reviewNote: 'Right-to-Left (RTL) layout active; Nastaliq/Naskh script with bidirectional numeric preservation.',
  },
  {
    code: 'kn',
    nativeName: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    localeTag: 'kn-IN',
    dir: 'ltr',
    reviewNote: 'Natural Kannada tourism & biosphere phrasing; Nilgiri/Western Ghats shared geography.',
  },
  {
    code: 'or',
    nativeName: 'ଓଡ଼ିଆ',
    englishName: 'Odia',
    localeTag: 'or-IN',
    dir: 'ltr',
    reviewNote: 'Natural Odia travel & coastal wetland terminology; review transliterated place names.',
  },
  {
    code: 'ml',
    nativeName: 'മലയാളം',
    englishName: 'Malayalam',
    localeTag: 'ml-IN',
    dir: 'ltr',
    reviewNote: 'Natural Malayalam tourism & Western Ghats terminology; shared Chera/Sangam heritage.',
  },
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    localeTag: 'en-IN',
    dir: 'ltr',
    reviewNote: 'Reference technical & UNESCO/ASI dossier baseline.',
  },
];

export const LANGUAGE_META_MAP: Record<SupportedLanguageCode, LanguageMeta> =
  SUPPORTED_LANGUAGES.reduce((acc, item) => {
    acc[item.code] = item;
    return acc;
  }, {} as Record<SupportedLanguageCode, LanguageMeta>);

export interface UIStrings {
  // Navigation & Top Bar
  navOverview: string;
  navDestinations: string;
  navHeritage: string;
  navPlanner: string;
  navSustainability: string;
  navAbout: string;
  languageSelectorLabel: string;
  languageModalTitle: string;
  languageModalSubtitle: string;
  currentLanguageBadge: string;

  // Primary CTAs
  ctaPlanJourney: string;
  ctaExploreTamilNadu: string;
  ctaDiscoverStory: string;
  ctaTellMeTheStory: string;
  ctaSwapIn: string;
  ctaSwappedIn: string;
  ctaReadMore: string;
  ctaExploreDestination: string;
  ctaAddStop: string;
  ctaInRoute: string;
  ctaRemoveStop: string;
  ctaSaveItinerary: string;
  ctaSavedSuccess: string;
  ctaResetFilters: string;
  ctaClose: string;

  // Home Hero & Quick Cards
  heroKicker: string;
  heroHeadline: string;
  heroSubheadline: string;
  statVerifiedStops: string;
  statVerifiedStopsDesc: string;
  statHiddenGems: string;
  statHiddenGemsDesc: string;
  statHeritageChronicles: string;
  statHeritageChroniclesDesc: string;
  statPublicTransitBenchmark: string;
  statPublicTransitBenchmarkDesc: string;
  activeRoutePreviewLabel: string;
  perPersonLabel: string;

  // Destination Explorer & Balancing Engine
  explorerKicker: string;
  explorerTitle: string;
  explorerSubtitle: string;
  tabAllDestinations: string;
  tabHiddenGems: string;
  tabBalancingEngine: string;
  searchPlaceholder: string;
  filterAllCategories: string;
  filterAllRegions: string;
  filterAnyDemand: string;
  filterLowDemandOnly: string;
  filterModerateDemand: string;
  filterHighDemandHubs: string;
  emptyDestinationsTitle: string;
  emptyDestinationsDesc: string;
  demandLowLabel: string;
  demandModerateLabel: string;
  demandHighLabel: string;
  hiddenGemTag: string;
  estVisitStayLabel: string;
  giCraftAndFoodLabel: string;
  nearestRailheadLabel: string;
  recommendedSeasonLabel: string;
  verifiedSourcesLabel: string;
  overviewAndHistoryLabel: string;
  verifiedFactLabel: string;
  pinnedStopsTrayText: string;
  buildItineraryWithStopsBtn: string;
  balancingMatrixTitle: string;
  balancingMatrixSubtitle: string;
  filterByHighDemandHubLabel: string;
  allHighDemandHubsOption: string;
  matchScoreLabel: string;
  kmApartLabel: string;
  lowerDailyEstLabel: string;
  higherDailyEstLabel: string;
  insteadOfHighDemandLabel: string;
  recommendedAlternativeLabel: string;

  // Heritage Storytelling & Timeline
  discoverStoryHeading: string;
  discoverStorySubtitle: string;
  timelineHeading: string;
  storyModeConcise: string;
  storyModeFamily: string;
  storyModeDetailed: string;
  aiGroundedBadge: string;
  offlineCuratedBadge: string;
  verificationNoticeLabel: string;
  narratingLoadingText: string;

  // AI Trip Planner, Itinerary & Smart Budget Optimizer
  plannerKicker: string;
  plannerTitle: string;
  plannerSubtitle: string;
  askCopilotToRefineBtn: string;
  tripParametersHeading: string;
  liveCalculationTag: string;
  startingGatewayLabel: string;
  travelPaceLabel: string;
  paceRelaxed: string;
  paceBalanced: string;
  paceImmersive: string;
  durationDaysLabel: string;
  travelersCountLabel: string;
  targetGroupBudgetLabel: string;
  transportModeLabel: string;
  stayTierLabel: string;
  interestsLabel: string;
  enableBalancingCheckboxTitle: string;
  enableBalancingCheckboxDesc: string;
  prioritizeGemsCheckboxTitle: string;
  prioritizeGemsCheckboxDesc: string;
  customNotesLabel: string;
  customNotesPlaceholder: string;
  generateAIItineraryBtn: string;
  generatingAIItineraryLoading: string;
  savedItinerariesHeading: string;
  savedItinerariesDesc: string;
  emptySavedItineraries: string;
  routeMapHeading: string;
  routeMapStopsHeading: string;
  routeMapDisclaimer: string;

  // Smart Budget Optimizer
  budgetSectionHeading: string;
  estimatedGroupTotalLabel: string;
  withinBudgetTitle: string;
  exceedsBudgetTitle: string;
  budgetColCategory: string;
  budgetColBasis: string;
  budgetColShare: string;
  budgetColINR: string;
  budgetRowTransport: string;
  budgetRowAccommodation: string;
  budgetRowFood: string;
  budgetRowMonuments: string;
  budgetRowContingency: string;
  oneClickOptimizationsHeading: string;
  saveAmountPrefix: string;

  // Itinerary Results & Schedules
  itinerarySectionHeading: string;
  deterministicBadge: string;
  dayPrefix: string;
  transitLegLabel: string;
  morningExplorationLabel: string;
  afternoonImmersionLabel: string;
  eveningCraftCulinaryLabel: string;
  etiquetteHeading: string;
  balancingAppliedHeading: string;
  detectBalanceBtn: string;
  applyBalancedAlternativeBtn: string;
  loadPeakHubSampleBtn: string;

  // Sustainability Dashboard
  sustainabilityKicker: string;
  sustainabilityTitle: string;
  sustainabilitySubtitle: string;
  compositeScoreLabel: string;
  transportFootprintLabel: string;
  savesVsSUVLabel: string;
  lowModDemandBalanceLabel: string;
  localRetentionLabel: string;
  localRetentionDesc: string;
  pillarBreakdownHeading: string;
  pillarBreakdownSubtitle: string;
  pillarATitle: string;
  pillarBTitle: string;
  pillarCTitle: string;
  pillarDTitle: string;
  simulatorHeading: string;
  simulatorSubtitle: string;
  simulateTransportLabel: string;
  simulateStayLabel: string;
  recommendedUpgradesHeading: string;
  maxGreenActiveText: string;

  // AI Tourism Copilot
  copilotButtonLabel: string;
  copilotSubtitle: string;
  copilotWelcomeMessage: string;
  copilotSuggestedQuestionsLabel: string;
  copilotInputPlaceholder: string;
  copilotSendBtn: string;
  copilotLoadingText: string;
  copilotQuickPrompts: [string, string, string, string];
  copilotOfflineFallbackReply: string;
  copilotApplyActionBtn: string;
  copilotActionAppliedBtn: string;

  // About, Methodology & Localization QA
  aboutKicker: string;
  aboutTitle: string;
  aboutSubtitle: string;
  provenanceHeading: string;
  provenanceSubtitle: string;
  catATitle: string;
  catADesc: string;
  catBTitle: string;
  catBDesc: string;
  catCTitle: string;
  catCDesc: string;
  catDTitle: string;
  catDDesc: string;
  localizationQAHeading: string;
  localizationQASubtitle: string;
  linguisticReviewNotice: string;
}

const EN_UI: UIStrings = {
  navOverview: 'Overview',
  navDestinations: 'Destinations',
  navHeritage: 'Heritage Stories',
  navPlanner: 'Trip Planner',
  navSustainability: 'Sustainability',
  navAbout: 'About & Language',
  languageSelectorLabel: 'Language',
  languageModalTitle: 'Choose Your Language (10 Indian Languages + English)',
  languageModalSubtitle:
    'Switch the entire TourX AI interface, budget studio, sustainability ledger, and AI Heritage Storyteller immediately. Selection is saved automatically.',
  currentLanguageBadge: 'Active Language',

  ctaPlanJourney: 'Plan Your Journey',
  ctaExploreTamilNadu: 'Explore Tamil Nadu',
  ctaDiscoverStory: 'Discover the Story',
  ctaTellMeTheStory: 'Tell Me the Story',
  ctaSwapIn: 'Swap In',
  ctaSwappedIn: 'Swapped In',
  ctaReadMore: 'Read More',
  ctaExploreDestination: 'Explore Destination',
  ctaAddStop: 'Add Stop',
  ctaInRoute: 'In Route',
  ctaRemoveStop: 'Remove Stop',
  ctaSaveItinerary: 'Save Trip',
  ctaSavedSuccess: 'Saved!',
  ctaResetFilters: 'Reset Filters',
  ctaClose: 'Close',

  heroKicker: 'Tamil Nadu Cultural & Biosphere Heritage Platform',
  heroHeadline: 'Experience Tamil Nadu Beyond the Crowded Postcards.',
  heroSubheadline:
    'Journey through 2,600 years of Sangam literature, UNESCO Chola stone sanctuaries, Ramsar mangrove wetlands, and living GI-tagged craft guilds with deterministic budget and sustainability intelligence.',
  statVerifiedStops: 'Verified Stops',
  statVerifiedStopsDesc: 'Across 5 Tamil Nadu cultural regions with UNESCO, Ramsar & Gazetteer links.',
  statHiddenGems: 'Hidden Gems',
  statHiddenGemsDesc: 'Rural craft guilds, Jain fresco caves, shola reserves & mangrove estuaries.',
  statHeritageChronicles: 'Heritage Chronicles',
  statHeritageChroniclesDesc: 'Progressive stories, dated timelines & AI Storyteller in 10 Indian languages.',
  statPublicTransitBenchmark: '28 gCO₂ / pkm',
  statPublicTransitBenchmarkDesc: 'Southern Railway & TNSTC public transit carbon benchmark vs 178 gCO₂/pkm SUV.',
  activeRoutePreviewLabel: 'Active Route',
  perPersonLabel: 'person',

  explorerKicker: 'Curated Tamil Nadu Atlas · Verified Sources',
  explorerTitle: 'Destination Explorer & Dynamic Balancing Engine',
  explorerSubtitle:
    'Explore UNESCO World Heritage sites, Ramsar wetlands, and GI-tagged artisan corridors. Demand indicators reflect historical seasonal patterns—never fabricated live crowd sensors.',
  tabAllDestinations: 'All Destinations',
  tabHiddenGems: 'Hidden Gems',
  tabBalancingEngine: 'Dynamic Balancing Engine',
  searchPlaceholder: 'Search by town, district, GI craft, or food...',
  filterAllCategories: 'All Categories (5)',
  filterAllRegions: 'All Tamil Nadu Regions (5)',
  filterAnyDemand: 'Any Demand Level',
  filterLowDemandOnly: 'Low Demand Only',
  filterModerateDemand: 'Moderate Demand',
  filterHighDemandHubs: 'High Demand Hubs',
  emptyDestinationsTitle: 'No matching Tamil Nadu destinations',
  emptyDestinationsDesc: 'No destinations matched your current search or filters. Reset filters to view all curated locations.',
  demandLowLabel: 'Low Seasonal Demand',
  demandModerateLabel: 'Moderate Seasonal Demand',
  demandHighLabel: 'High Seasonal Demand Hub',
  hiddenGemTag: 'Hidden Gem',
  estVisitStayLabel: 'Est. Visit / Stay',
  giCraftAndFoodLabel: 'GI Craft & Food',
  nearestRailheadLabel: 'Nearest Railhead',
  recommendedSeasonLabel: 'Recommended Season & Duration',
  verifiedSourcesLabel: 'Verified Official Reference Links',
  overviewAndHistoryLabel: 'Overview & Historical Context',
  verifiedFactLabel: 'Verified Architectural / Ecological Fact',
  pinnedStopsTrayText: 'pinned to your active route:',
  buildItineraryWithStopsBtn: 'Build Itinerary with Selected Stops',
  balancingMatrixTitle: 'Dynamic Tourism Balancing Matrix',
  balancingMatrixSubtitle:
    'Select any high-demand Tamil Nadu hub to compare lower-density, culturally or ecologically analogous alternatives by distance and daily cost.',
  filterByHighDemandHubLabel: 'Filter by High-Demand Hub:',
  allHighDemandHubsOption: 'All High-Demand Tamil Nadu Hubs',
  matchScoreLabel: 'Match Score',
  kmApartLabel: 'km apart',
  lowerDailyEstLabel: 'lower daily est.',
  higherDailyEstLabel: 'daily est.',
  insteadOfHighDemandLabel: 'Instead of High-Demand',
  recommendedAlternativeLabel: 'Recommended Balanced Alternative',

  discoverStoryHeading: 'Discover the Living Heritage of Tamil Nadu',
  discoverStorySubtitle:
    'Verified historical chronicles, architectural milestones, and progressive timelines grounded in UNESCO, ASI, and Tamil Nadu Department of Archaeology records.',
  timelineHeading: 'Verified Historical & Architectural Timeline',
  storyModeConcise: 'Concise Overview',
  storyModeFamily: 'Family-Friendly Story',
  storyModeDetailed: 'Detailed Architecture & History',
  aiGroundedBadge: 'Gemini AI · Grounded in Verified Records',
  offlineCuratedBadge: 'Curated Offline Heritage Archive (Non-AI Fallback)',
  verificationNoticeLabel: 'Historical Verification Note',
  narratingLoadingText: 'Narrating...',

  plannerKicker: 'AI Trip Planner · Smart Budget Optimizer · Route Sequencer',
  plannerTitle: 'Personalized Tamil Nadu Itinerary & Budget Studio',
  plannerSubtitle:
    'Adjust duration, transport mode, stay tier, and target budget below. Route distances and INR expenses update deterministically in real time.',
  askCopilotToRefineBtn: 'Ask AI Copilot to Refine',
  tripParametersHeading: '01. Trip Parameters',
  liveCalculationTag: 'Live Calculation',
  startingGatewayLabel: 'Starting Gateway City',
  travelPaceLabel: 'Travel Pace',
  paceRelaxed: 'Relaxed (Fewer Hops)',
  paceBalanced: 'Balanced Heritage Pace',
  paceImmersive: 'Immersive Multi-Stop',
  durationDaysLabel: 'Duration (Days)',
  travelersCountLabel: 'Travelers Count',
  targetGroupBudgetLabel: 'Target Group Budget (INR)',
  transportModeLabel: 'Intercity & Local Transport Mode',
  stayTierLabel: 'Accommodation Tier',
  interestsLabel: 'Cultural & Ecological Interests',
  enableBalancingCheckboxTitle: 'Enable Dynamic Tourism Balancing:',
  enableBalancingCheckboxDesc: 'Automatically substitute high-demand seasonal hubs with quieter analogous destinations.',
  prioritizeGemsCheckboxTitle: 'Prioritize Hidden Gems & GI Artisan Villages:',
  prioritizeGemsCheckboxDesc: 'Weight route selection toward lesser-known craft and wetland stops.',
  customNotesLabel: 'Special Focus for Gemini AI Narrative (Optional)',
  customNotesPlaceholder: 'e.g., travelling with seniors, interested in Chola epigraphy & millet food...',
  generateAIItineraryBtn: 'Generate Personalized Gemini AI Itinerary',
  generatingAIItineraryLoading: 'Synthesizing Custom Gemini AI Narrative...',
  savedItinerariesHeading: 'Saved Itineraries',
  savedItinerariesDesc: 'Persisted on the backend server. Click any saved trip to load its route, budget, and sustainability profile.',
  emptySavedItineraries: 'No saved itineraries yet. Click Save Trip above to store your plan.',
  routeMapHeading: 'Animated Cultural Route Schematic',
  routeMapStopsHeading: 'Sequenced Journey Stops',
  routeMapDisclaimer: 'Coordinates plotted from verified district latitudes/longitudes. No fabricated live traffic telemetry is shown.',

  budgetSectionHeading: '02. Smart Budget Optimizer (INR Estimate)',
  estimatedGroupTotalLabel: 'Estimated Group Total',
  withinBudgetTitle: 'Within Your Target Budget:',
  exceedsBudgetTitle: 'Exceeds Target Budget:',
  budgetColCategory: 'Expense Category (Estimate)',
  budgetColBasis: 'Calculation Basis',
  budgetColShare: 'Share',
  budgetColINR: 'Estimated INR',
  budgetRowTransport: 'Intercity & Local Transport',
  budgetRowAccommodation: 'Accommodation',
  budgetRowFood: 'Regional Food & Culinary Trails',
  budgetRowMonuments: 'ASI Monuments & Artisan Guilds',
  budgetRowContingency: '6% Contingency Buffer',
  oneClickOptimizationsHeading: 'One-Click Smart Cost Optimizations:',
  saveAmountPrefix: 'Save',

  itinerarySectionHeading: '03. Sequenced Day-by-Day Itinerary',
  deterministicBadge: 'Deterministic Route & Cultural Engine (Offline-Ready)',
  dayPrefix: 'Day',
  transitLegLabel: 'Transit Leg',
  morningExplorationLabel: 'Morning Exploration',
  afternoonImmersionLabel: 'Afternoon Immersion',
  eveningCraftCulinaryLabel: 'Evening, Craft & Culinary',
  etiquetteHeading: 'Regional Cultural & Ecological Etiquette',
  balancingAppliedHeading: 'Dynamic Tourism Balancing Applied:',
  detectBalanceBtn: 'Detect & Balance High-Demand Stops',
  applyBalancedAlternativeBtn: 'Apply Alternative to Itinerary',
  loadPeakHubSampleBtn: 'Load Peak Hub Sample (Mamallapuram, Ooty & Kodaikanal)',

  sustainabilityKicker: 'Transparent Impact Accounting · Auditable 4-Pillar Formula',
  sustainabilityTitle: 'Sustainability Score & Decongestion Ledger',
  sustainabilitySubtitle:
    'Calculated deterministically from transport emission factors (gCO₂/passenger-km), destination seasonal demand distribution, local community stay retention, and route pace efficiency.',
  compositeScoreLabel: 'Composite Sustainability Score',
  transportFootprintLabel: 'Estimated Transport Footprint',
  savesVsSUVLabel: 'Saved vs Dedicated SUV',
  lowModDemandBalanceLabel: 'Low/Moderate Demand Balance',
  localRetentionLabel: 'Direct Local Community Retention',
  localRetentionDesc: 'Retained by regional homestays, weaver guilds & local kitchens',
  pillarBreakdownHeading: '01. Documented 4-Pillar Score Calculation',
  pillarBreakdownSubtitle: 'Every point in your score is derived from transparent, reproducible weights.',
  pillarATitle: 'Pillar A: Transport Carbon Intensity & Rail Connectivity (Max 35)',
  pillarBTitle: 'Pillar B: Overtourism Decongestion & Hidden Gems Ratio (Max 25)',
  pillarCTitle: 'Pillar C: Local Economic Retention & Artisan Benefit (Max 25)',
  pillarDTitle: 'Pillar D: Travel Pace & Dwell Efficiency (Max 15)',
  simulatorHeading: '02. Interactive Impact Simulator',
  simulatorSubtitle: 'Test how switching transit mode, stay tier, or destination balancing changes your live Sustainability Score and CO₂e emissions.',
  simulateTransportLabel: 'Simulate Transport Mode:',
  simulateStayLabel: 'Simulate Accommodation Tier:',
  recommendedUpgradesHeading: 'Recommended One-Click Sustainability Upgrades:',
  maxGreenActiveText: 'Maximum low-impact configuration active! Public rail/bus transit, community homestays, and balanced hidden-gem routing are selected.',

  copilotButtonLabel: 'AI Tourism Copilot',
  copilotSubtitle: 'Conversational Itinerary & Cultural Assistant',
  copilotWelcomeMessage:
    'Vanakkam! I am your TourX AI Tourism Copilot, grounded in 28 verified Tamil Nadu heritage, biosphere, and GI-craft destinations. Ask me about train logistics, low-demand alternatives, cultural etiquette, or ask me to modify your active itinerary.',
  copilotSuggestedQuestionsLabel: 'Suggested Questions:',
  copilotInputPlaceholder: 'Ask about routes, hidden gems, railheads, or budget changes...',
  copilotSendBtn: 'Send',
  copilotLoadingText: 'Consulting Tamil Nadu dataset & Gemini AI...',
  copilotQuickPrompts: [
    'Suggest a quiet Nilgiris alternative to Ooty with shola forest walks',
    'How can I cut my current itinerary carbon footprint and save ₹3,000?',
    'Which UNESCO Chola temples and bronze-casting villages can I reach from Kumbakonam?',
    'Tell me about Chettinad Athangudi tiles and Karaikudi rail connections',
  ],
  copilotOfflineFallbackReply:
    'Based on our curated Tamil Nadu Tourism dataset: To reduce crowds and improve your Sustainability Score, pair or swap high-demand hubs (Ooty, Kodaikanal, Mamallapuram) with verified Hidden Gems such as Kotagiri, Meghamalai, Kolli Hills, Gangaikonda Cholapuram, or Chettinad. Switching intercity transit to Southern Railway + TNSTC buses reduces carbon intensity to 28 gCO₂/pkm.',
  copilotApplyActionBtn: 'Apply to Active Itinerary',
  copilotActionAppliedBtn: 'Applied to Active Itinerary',

  aboutKicker: 'Tamil Nadu Tourism Innovation Challenge 2026 · Architecture, Localization & Data Ethics',
  aboutTitle: 'About TourX AI, Methodology & 10-Language Localization',
  aboutSubtitle:
    'TourX AI solves seasonal congestion in flagship hubs, highlights rural GI-tagged craft and wetland corridors, and provides transparent budget and carbon accounting across 10 Indian languages.',
  provenanceHeading: '01. Strict Data Provenance & Honesty Classification',
  provenanceSubtitle: 'We never fabricate live crowd sensors, dynamic hotel rates, or unverified statistics.',
  catATitle: 'Category A · Verified Historical & Ecological Facts',
  catADesc: 'UNESCO World Heritage references (Ref. 249, 250, 944, 1342), Ramsar sites (Ref. 2482, 1210), GI craft registrations, and Southern Railway junctions verified with official URLs.',
  catBTitle: 'Category B · Deterministic Planning Estimates',
  catBDesc: 'Haversine road-adjusted distances (1.26x highway factor + 22 km/day local transit) and tiered INR stay/meal/transport estimates.',
  catCTitle: 'Category C · Curated Seasonal Demand Indicators',
  catCDesc: 'Historical seasonal demand classifications (High, Moderate, Low) powering our Dynamic Tourism Balancing Engine.',
  catDTitle: 'Category D · Future Production Integration Roadmap',
  catDDesc: 'Architected for TNpass E-Pass telemetry, TNSTC/IRCTC seat APIs, and TTDC ONDC homestay inventory.',
  localizationQAHeading: '02. 10-Language Localization & Script Verification Matrix',
  localizationQASubtitle: 'Complete offline-ready translation coverage for Tamil, Hindi, Bengali, Marathi, Telugu, Gujarati, Urdu (RTL), Kannada, Odia, and Malayalam.',
  linguisticReviewNotice:
    'Linguistic Transparency Note: Core UI, safety warnings, budget labels, and historical summaries are localized across all 10 Indian languages with strict preservation of numerical INR/km/CO₂e values and historical dates. Specialized epigraphic and architectural terms are flagged for human native-speaker domain review prior to state deployment.',
};

const TA_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'முகப்பு',
  navDestinations: 'சுற்றுலா இடங்கள்',
  navHeritage: 'மரபுக் கதைகள்',
  navPlanner: 'பயணத் திட்டம்',
  navSustainability: 'பசுமை மதிப்பீடு',
  navAbout: 'விவரம் & மொழி',
  languageSelectorLabel: 'மொழி',
  languageModalTitle: 'உங்கள் மொழியைத் தேர்ந்தெடுக்கவும் (10 இந்திய மொழிகள்)',
  languageModalSubtitle:
    'பயன்பாட்டின் அனைத்துப் பக்கங்கள், பட்ஜெட் கணக்கீடுகள், நிலைத்தன்மை புள்ளிகள் மற்றும் AI கதைசொல்லியை உடனடியாக உங்கள் மொழியில் மாற்றலாம்.',
  currentLanguageBadge: 'தற்போதைய மொழி',

  ctaPlanJourney: 'பயணத்தைத் திட்டமிடு',
  ctaExploreTamilNadu: 'தமிழ்நாட்டை ஆராயுங்கள்',
  ctaDiscoverStory: 'வரலாற்றை அறிக',
  ctaTellMeTheStory: 'கதையைச் சொல்',
  ctaSwapIn: 'மாற்று இடமாகச் சேர்',
  ctaSwappedIn: 'மாற்றப்பட்டது',
  ctaReadMore: 'மேலும் படிக்க',
  ctaExploreDestination: 'இடத்தை ஆராய்க',
  ctaAddStop: 'பயணத்தில் சேர்',
  ctaInRoute: 'பயணத்தில் உள்ளது',
  ctaRemoveStop: 'நீக்கு',
  ctaSaveItinerary: 'திட்டத்தைச் சேமி',
  ctaSavedSuccess: 'சேமிக்கப்பட்டது!',
  ctaResetFilters: 'வடிகட்டிகளை மீட்டமை',
  ctaClose: 'மூடு',

  heroKicker: 'தமிழ்நாடு பண்பாடு மற்றும் உயிர்க்கோள மரபுத் தளம்',
  heroHeadline: 'வழக்கமான கூட்டத்திற்கு அப்பால் தமிழ்நாட்டின் வாழும் மரபை அனுபவியுங்கள்.',
  heroSubheadline:
    '2,600 ஆண்டு கால சங்க இலக்கிய வரலாறு, யுனெஸ்கோ சோழர் கற்றளிகள், ராம்சர் அலையாத்தி சதுப்புநிலக் காடுகள் மற்றும் புவிசார் குறியீடு (GI) பெற்ற கைவினைக் கிராமங்களை துல்லியமான பட்ஜெட் மற்றும் பசுமை மதிப்பீட்டுடன் கண்டறியுங்கள்.',
  statVerifiedStops: 'சான்றளிக்கப்பட்ட இடங்கள்',
  statVerifiedStopsDesc: 'யுனெஸ்கோ, ராம்சர் மற்றும் அரசிதழ் இணைப்புகளுடன் 5 தமிழ்நாடு மண்டலங்கள்.',
  statHiddenGems: 'மறைந்திருக்கும் பொக்கிஷங்கள்',
  statHiddenGemsDesc: 'கைவினைக் கிராமங்கள், சமண ஓவியக் குகைகள், சோலைக் காடுகள் மற்றும் கழிமுகங்கள்.',
  statHeritageChronicles: 'வரலாற்றுக் கதைகள்',
  statHeritageChroniclesDesc: '10 இந்திய மொழிகளில் காலவரிசை மற்றும் AI மரபுக் கதைசொல்லி.',
  statPublicTransitBenchmark: '28 gCO₂ / கி.மீ',
  statPublicTransitBenchmarkDesc: 'தெற்கு ரயில்வே & அரசுப் பேருந்து பசுமை அளவுகோல் (SUV: 178 gCO₂/கி.மீ).',
  activeRoutePreviewLabel: 'தற்போதைய வழித்தடம்',
  perPersonLabel: 'நபர்',

  explorerKicker: 'தொகுக்கப்பட்ட தமிழ்நாடு வழிகாட்டி · அதிகாரப்பூர்வ ஆதாரங்கள்',
  explorerTitle: 'சுற்றுலா இடங்கள் & கூட்ட நெரிசல் சமநிலை இயந்திரம்',
  explorerSubtitle:
    'யுனெஸ்கோ சின்னங்கள், அலையாத்தி காடுகள் மற்றும் புவிசார் குறியீடு பெற்ற கைவினைக் கிராமங்களை ஆராயுங்கள். கூட்டக் குறியீடுகள் வரலாற்றுப் பருவகாலத் தரவுகளின் அடிப்படையிலானவை (போலி நேரலை தரவுகள் அல்ல).',
  tabAllDestinations: 'அனைத்து இடங்கள்',
  tabHiddenGems: 'மறைந்திருக்கும் இடங்கள்',
  tabBalancingEngine: 'சமநிலை இயந்திரம் (Balancing)',
  searchPlaceholder: 'ஊர், மாவட்டம், கைவினைப் பொருள் அல்லது உணவு மூலம் தேடுக...',
  filterAllCategories: 'அனைத்து வகைகள் (5)',
  filterAllRegions: 'அனைத்து மண்டலங்கள் (5)',
  filterAnyDemand: 'அனைத்து கூட்ட நிலைகள்',
  filterLowDemandOnly: 'குறைந்த கூட்டமுள்ள இடங்கள்',
  filterModerateDemand: 'மிதமான கூட்டமுள்ள இடங்கள்',
  filterHighDemandHubs: 'அதிக கூட்டமுள்ள மையங்கள்',
  emptyDestinationsTitle: 'பொருத்தமான இடங்கள் எதுவும் கிடைக்கவில்லை',
  emptyDestinationsDesc: 'உங்கள் தேடலுக்குப் பொருந்தும் இடங்கள் இல்லை. அனைத்தையும் காண வடிகட்டிகளை மீட்டமைக்கவும்.',
  demandLowLabel: 'குறைந்த பருவகாலக் கூட்டம்',
  demandModerateLabel: 'மிதமான பருவகாலக் கூட்டம்',
  demandHighLabel: 'அதிக பருவகாலக் கூட்டம்',
  hiddenGemTag: 'மறைந்திருக்கும் பொக்கிஷம்',
  estVisitStayLabel: 'மதிப்பிடப்பட்ட நேரம் / செலவு',
  giCraftAndFoodLabel: 'கைவினை & உணவுச் சிறப்பு',
  nearestRailheadLabel: 'அருகிலுள்ள ரயில் நிலையம்',
  recommendedSeasonLabel: 'சிறந்த பருவம் & நேரம்',
  verifiedSourcesLabel: 'அதிகாரப்பூர்வ ஆதார இணைப்புகள்',
  overviewAndHistoryLabel: 'சுருக்கம் & வரலாற்றுப் பின்னணி',
  verifiedFactLabel: 'சான்றளிக்கப்பட்ட கட்டடக்கலை / சூழலியல் தகவல்',
  pinnedStopsTrayText: 'உங்கள் பயண வழித்தடத்தில் சேர்க்கப்பட்டுள்ளன:',
  buildItineraryWithStopsBtn: 'தேர்ந்தெடுத்த இடங்களுடன் திட்டத்தை உருவாக்கு',
  balancingMatrixTitle: 'சுற்றுலா நெரிசல் சமநிலை அட்டவணை',
  balancingMatrixSubtitle:
    'அதிக கூட்டமுள்ள சுற்றுலா மையங்களுக்குப் பதிலாக, அதே பண்பாட்டு மற்றும் இயற்கைச் சூழல் கொண்ட அமைதியான மாற்று இடங்களை ஒப்பிட்டுத் தேர்ந்தெடுக்கவும்.',
  filterByHighDemandHubLabel: 'அதிக கூட்டமுள்ள மையத்தைத் தேர்ந்தெடுக்கவும்:',
  allHighDemandHubsOption: 'அனைத்து முக்கிய சுற்றுலா மையங்கள்',
  matchScoreLabel: 'பொருத்த மதிப்பீடு',
  kmApartLabel: 'கி.மீ தொலைவில்',
  lowerDailyEstLabel: 'குறைந்த தினசரி செலவு',
  higherDailyEstLabel: 'தினசரி செலவு',
  insteadOfHighDemandLabel: 'அதிக கூட்டமுள்ள இடத்திற்குப் பதிலாக:',
  recommendedAlternativeLabel: 'பரிந்துரைக்கப்படும் அமைதியான மாற்று இடம்',

  discoverStoryHeading: 'தமிழ்நாட்டின் வாழும் வரலாற்றுக் கதைகள்',
  discoverStorySubtitle:
    'யுனெஸ்கோ, இந்தியத் தொல்லியல் துறை (ASI) மற்றும் தமிழ்நாடு தொல்லியல் துறை சான்றுகளின் அடிப்படையில் தொகுக்கப்பட்ட வரலாற்றுத் தகவல்கள் மற்றும் காலவரிசை.',
  timelineHeading: 'சான்றளிக்கப்பட்ட வரலாற்றுக் காலவரிசை',
  storyModeConcise: 'சுருக்கமான வரலாறு',
  storyModeFamily: 'குடும்பத்தினருக்கான கதை',
  storyModeDetailed: 'விரிவான கட்டடக்கலை & வரலாறு',
  aiGroundedBadge: 'Gemini AI · சான்றளிக்கப்பட்ட தரவுகளின் அடிப்படையில்',
  offlineCuratedBadge: 'தொகுக்கப்பட்ட ஆஃப்லைன் மரபுக் களஞ்சியம் (Non-AI)',
  verificationNoticeLabel: 'வரலாற்றுச் சான்று குறிப்பு',
  narratingLoadingText: 'கதை உருவாக்கப்படுகிறது...',

  plannerKicker: 'AI பயணத் திட்டமிடல் · ஸ்மார்ட் பட்ஜெட் · வழித்தட வரிசைப்படுத்தி',
  plannerTitle: 'தனிப்பயன் தமிழ்நாடு பயணத் திட்டம் & பட்ஜெட் அரங்கம்',
  plannerSubtitle:
    'பயண நாட்கள், போக்குவரத்து முறை, தங்குமிடம் மற்றும் பட்ஜெட்டை மாற்றியமைக்கவும். தூரம் மற்றும் செலவுத் தொகை உடனடியாகக் கணக்கிடப்படும்.',
  askCopilotToRefineBtn: 'AI துணையுடன் மாற்றியமைக்க',
  tripParametersHeading: '01. பயண விருப்பத்தேர்வுகள்',
  liveCalculationTag: 'நேரலைக் கணக்கீடு',
  startingGatewayLabel: 'புறப்படும் நகரம்',
  travelPaceLabel: 'பயண வேகம்',
  paceRelaxed: 'நிதானமான பயணம் (குறைந்த இடங்கள்)',
  paceBalanced: 'சமநிலையான மரபுப் பயணம்',
  paceImmersive: 'ஆழமான பல-இடப் பயணம்',
  durationDaysLabel: 'பயண நாட்கள்',
  travelersCountLabel: 'பயணிகள் எண்ணிக்கை',
  targetGroupBudgetLabel: 'மொத்த திட்டமிட்ட பட்ஜெட் (INR)',
  transportModeLabel: 'போக்குவரத்து முறை',
  stayTierLabel: 'தங்குமிட வகை',
  interestsLabel: 'பண்பாடு & இயற்கை விருப்பங்கள்',
  enableBalancingCheckboxTitle: 'கூட்ட நெரிசல் சமநிலையை இயக்கு:',
  enableBalancingCheckboxDesc: 'அதிக கூட்டமுள்ள இடங்களுக்குப் பதிலாக அமைதியான மாற்று இடங்களைத் தானாகத் தேர்ந்தெடுக்கும்.',
  prioritizeGemsCheckboxTitle: 'மறைந்திருக்கும் கைவினைக் கிராமங்களுக்கு முன்னுரிமை:',
  prioritizeGemsCheckboxDesc: 'புவிசார் குறியீடு பெற்ற நெசவு, உலோக மற்றும் சதுப்புநிலக் கிராமங்களுக்கு முன்னுரிமை அளிக்கும்.',
  customNotesLabel: 'Gemini AI-க்கான சிறப்புக் குறிப்புகள் (விரும்பினால்)',
  customNotesPlaceholder: 'எ.கா: மூத்த குடிமக்களுடன் பயணம், சோழர் கல்வெட்டுகள் மற்றும் சிறுதானிய உணவு...',
  generateAIItineraryBtn: 'Gemini AI மூலம் விரிவான பயணத் திட்டத்தை உருவாக்கு',
  generatingAIItineraryLoading: 'Gemini AI பயணக் குறிப்புகளை உருவாக்குகிறது...',
  savedItinerariesHeading: 'சேமிக்கப்பட்ட பயணத் திட்டங்கள்',
  savedItinerariesDesc: 'சர்வரில் சேமிக்கப்பட்ட திட்டங்கள். எந்தத் திட்டத்தையும் கிளிக் செய்து மீண்டும் பயன்படுத்தலாம்.',
  emptySavedItineraries: 'சேமிக்கப்பட்ட திட்டங்கள் இல்லை. மேலே உள்ள "திட்டத்தைச் சேமி" பொத்தானை அழுத்தவும்.',
  routeMapHeading: 'பண்பாட்டு வழித்தட வரைபடம்',
  routeMapStopsHeading: 'வரிசைப்படுத்தப்பட்ட நிறுத்தங்கள்',
  routeMapDisclaimer: 'மாவட்ட GPS அச்சரேகை/தீர்க்கரேகை அடிப்படையில் வரையப்பட்டது. போலி நேரலை போக்குவரத்துத் தரவுகள் இல்லை.',

  budgetSectionHeading: '02. ஸ்மார்ட் பட்ஜெட் கணிப்பான் (INR மதிப்பீடு)',
  estimatedGroupTotalLabel: 'மதிப்பிடப்பட்ட மொத்தச் செலவு',
  withinBudgetTitle: 'உங்கள் பட்ஜெட்டுக்குள் உள்ளது:',
  exceedsBudgetTitle: 'உங்கள் இலக்கு பட்ஜெட்டை விட அதிகம்:',
  budgetColCategory: 'செலவு வகை (மதிப்பீடு)',
  budgetColBasis: 'கணக்கீட்டு அடிப்படை',
  budgetColShare: 'பங்கு',
  budgetColINR: 'மதிப்பிடப்பட்ட தொகை (₹)',
  budgetRowTransport: 'நகரங்களுக்கு இடையேயான & உள்ளூர் போக்குவரத்து',
  budgetRowAccommodation: 'தங்குமிடம்',
  budgetRowFood: 'உள்ளூர் உணவு & சமையல் மரபு',
  budgetRowMonuments: 'புராதனச் சின்னங்கள் & கைவினைக் கூடங்கள்',
  budgetRowContingency: '6% அவசரகால உபரித் தொகை',
  oneClickOptimizationsHeading: 'ஒரு-கிளிக் செலவுக் குறைப்புப் பரிந்துரைகள்:',
  saveAmountPrefix: 'சேமிப்பு',

  itinerarySectionHeading: '03. நாள் வாரியான பயணத் திட்டம்',
  deterministicBadge: 'துல்லிய வழித்தட மற்றும் பண்பாட்டு இயந்திரம் (ஆஃப்லைன் தயார்)',
  dayPrefix: 'நாள்',
  transitLegLabel: 'பயணத் தூரம்',
  morningExplorationLabel: 'காலை உலா',
  afternoonImmersionLabel: 'மதியப் பண்பாட்டு அனுபவம்',
  eveningCraftCulinaryLabel: 'மாலை, கைவினை & உணவு',
  etiquetteHeading: 'பண்பாடு மற்றும் சுற்றுச்சூழல் வழிகாட்டுதல்கள்',
  balancingAppliedHeading: 'கூட்ட நெரிசல் சமநிலை மாற்றங்கள்:',
  detectBalanceBtn: 'அதிக கூட்ட நிறுத்தங்களைச் சமநிலைப்படுத்து',
  applyBalancedAlternativeBtn: 'மாற்று இடத்தைப் பயணத்தில் சேர்',
  loadPeakHubSampleBtn: 'அதிக கூட்ட மாதிரிப் பயணம் ஏற்றுக (மாமல்லபுரம், ஊட்டி, கொடைக்கானல்)',

  sustainabilityKicker: 'வெளிப்படையான பசுமைக் கணக்கீடு · 4-தூண் சூத்திரம்',
  sustainabilityTitle: 'நிலைத்தன்மை மதிப்பெண் & பசுமைக் கணக்கு',
  sustainabilitySubtitle:
    'போக்குவரத்து கார்பன் உமிழ்வு (gCO₂/pkm), கூட்ட நெரிசல் குறைப்பு, உள்ளூர் கைவினைஞர் வருவாய் மற்றும் பயண வேகத்தின் அடிப்படையில் கணக்கிடப்படுகிறது.',
  compositeScoreLabel: 'மொத்த நிலைத்தன்மை மதிப்பெண்',
  transportFootprintLabel: 'மதிப்பிடப்பட்ட கார்பன் உமிழ்வு',
  savesVsSUVLabel: 'தனி SUV காருடன் ஒப்பிடும்போது சேமிப்பு',
  lowModDemandBalanceLabel: 'குறைந்த/மிதமான கூட்ட இடங்களின் விகிதம்',
  localRetentionLabel: 'உள்ளூர் சமூகத்திற்குச் செல்லும் வருவாய்',
  localRetentionDesc: 'உள்ளூர் தங்குமிடங்கள், நெசவாளர் கூட்டுறவுகள் மற்றும் உணவகங்களுக்குச் செல்கிறது',
  pillarBreakdownHeading: '01. ஆவணப்படுத்தப்பட்ட 4-தூண் மதிப்பெண் கணக்கீடு',
  pillarBreakdownSubtitle: 'ஒவ்வொரு புள்ளியும் வெளிப்படையான சூத்திரத்தின் மூலம் கணக்கிடப்படுகிறது.',
  pillarATitle: 'தூண் A: போக்குவரத்து கார்பன் & ரயில் இணைப்பு (அதிகபட்சம் 35)',
  pillarBTitle: 'தூண் B: கூட்ட நெரிசல் குறைப்பு & மறைந்திருக்கும் இடங்கள் (அதிகபட்சம் 25)',
  pillarCTitle: 'தூண் C: உள்ளூர் பொருளாதாரம் & கைவினைஞர் பயன் (அதிகபட்சம் 25)',
  pillarDTitle: 'தூண் D: பயண வேகம் & வழித்தடத் திறன் (அதிகபட்சம் 15)',
  simulatorHeading: '02. நேரலை பசுமை தாக்க சிமுலேட்டர்',
  simulatorSubtitle: 'போக்குவரத்து மற்றும் தங்குமிட வகையை மாற்றி உங்கள் பசுமை மதிப்பெண்ணைச் சோதிக்கவும்.',
  simulateTransportLabel: 'போக்குவரத்து முறையை மாற்றிப் பார்க்க:',
  simulateStayLabel: 'தங்குமிட வகையை மாற்றிப் பார்க்க:',
  recommendedUpgradesHeading: 'பரிந்துரைக்கப்படும் ஒரு-கிளிக் பசுமை மாற்றங்கள்:',
  maxGreenActiveText: 'மிகச்சிறந்த பசுமைத் தேர்வு செயல்படுத்தப்பட்டுள்ளது! பொது ரயில்/பேருந்து மற்றும் உள்ளூர் தங்குமிடம் தேர்ந்தெடுக்கப்பட்டுள்ளன.',

  copilotButtonLabel: 'AI சுற்றுலாத் தோழன்',
  copilotSubtitle: 'உரையாடல் வழித்தட & பண்பாட்டு உதவியாளர்',
  copilotWelcomeMessage:
    'வணக்கம்! நான் உங்கள் TourX AI சுற்றுலாத் தோழன். தமிழ்நாட்டின் 28 சான்றளிக்கப்பட்ட மரபு, உயிர்க்கோள மற்றும் கைவினை இடங்கள் பற்றிய கேள்விகளைக் கேட்கலாம் அல்லது உங்கள் பயணத் திட்டத்தை மாற்றியமைக்கச் சொல்லலாம்.',
  copilotSuggestedQuestionsLabel: 'மாதிரிக் கேள்விகள்:',
  copilotInputPlaceholder: 'வழித்தடம், ரயில் நிலையம், பட்ஜெட் அல்லது மறைந்திருக்கும் இடங்கள் பற்றிக் கேளுங்கள்...',
  copilotSendBtn: 'அனுப்பு',
  copilotLoadingText: 'தமிழ்நாடு தரவுத்தளம் & Gemini AI-ஐ அணுகுகிறது...',
  copilotQuickPrompts: [
    'ஊட்டிக்குப் பதிலாக நீலகிரியில் உள்ள அமைதியான சோலைக் காடு மாற்று இடம் எது?',
    'என் பயணத்தில் கார்பன் அளவைக் குறைத்து ₹3,000 சேமிப்பது எப்படி?',
    'கும்பகோணத்திலிருந்து செல்லக்கூடிய சோழர் கோயில்கள் மற்றும் வெண்கலச் சிற்பக் கிராமங்கள் யாவை?',
    'செட்டிநாடு ஆத்தங்குடி கற்கள் மற்றும் காரைக்குடி ரயில் இணைப்பு பற்றிக் கூறுங்கள்',
  ],
  copilotOfflineFallbackReply:
    'தொகுக்கப்பட்ட தமிழ்நாடு சுற்றுலாத் தரவுகளின்படி: கூட்டத்தைத் தவிர்க்கவும் பசுமை மதிப்பெண்ணை உயர்த்தவும் ஊட்டி, கொடைக்கானல், மாமல்லபுரம் போன்ற இடங்களுக்குப் பதிலாக கோத்தகிரி, மேகமலை, கொல்லிமலை, கங்கைகொண்ட சோழபுரம் அல்லது செட்டிநாடு ஆகியவற்றைத் தேர்ந்தெடுக்கலாம். தெற்கு ரயில்வே மற்றும் அரசுப் பேருந்துகளைப் பயன்படுத்துவது கார்பன் உமிழ்வை 28 gCO₂/pkm ஆகக் குறைக்கிறது.',
  copilotApplyActionBtn: 'பயணத் திட்டத்தில் செயல்படுத்து',
  copilotActionAppliedBtn: 'செயல்படுத்தப்பட்டது',

  aboutKicker: 'தமிழ்நாடு சுற்றுலாப் புத்தாக்கப் போட்டி 2026 · கட்டமைப்பு, 10-மொழி & தரவு அறம்',
  aboutTitle: 'TourX AI விவரம், செய்முறை & 10-மொழி மொழியாக்கம்',
  aboutSubtitle:
    'முக்கிய சுற்றுலா மையங்களின் கூட்ட நெரிசலைக் குறைத்து, கிராமப்புற கைவினைஞர்கள் மற்றும் சூழலியல் தளங்களை 10 இந்திய மொழிகளில் வெளிப்படையான பட்ஜெட் மற்றும் கார்பன் கணக்கீட்டுடன் அறிமுகப்படுத்துகிறது.',
  provenanceHeading: '01. தரவு நேர்மை மற்றும் வகைப்பாடு',
  provenanceSubtitle: 'போலி நேரலைக் கூட்டத் தரவுகளையோ அல்லது சான்றில்லாத புள்ளிவிவரங்களையோ நாங்கள் ஒருபோதும் உருவாக்குவதில்லை.',
  catATitle: 'வகை A · சான்றளிக்கப்பட்ட வரலாற்று & சூழலியல் உண்மைகள்',
  catADesc: 'யுனெஸ்கோ (Ref. 249, 250, 944, 1342), ராம்சர் சதுப்புநிலங்கள், புவிசார் குறியீடுகள் மற்றும் ரயில் நிலைய விவரங்கள்.',
  catBTitle: 'வகை B · துல்லியமான திட்டமிடல் மதிப்பீடுகள்',
  catBDesc: 'Haversine சாலைத் தூரக் கணக்கீடு (1.26x நெடுஞ்சாலை காரணி) மற்றும் தங்குமிட/உணவு/போக்குவரத்து செலவு மதிப்பீடுகள்.',
  catCTitle: 'வகை C · தொகுக்கப்பட்ட பருவகாலக் கூட்டக் குறியீடுகள்',
  catCDesc: 'வரலாற்றுப் பருவகாலக் கூட்ட நிலைகள் (அதிகம், மிதமானது, குறைவு) சமநிலை இயந்திரத்தை இயக்குகின்றன.',
  catDTitle: 'வகை D · எதிர்கால நேரலை API விரிவாக்கம்',
  catDDesc: 'TNpass இ-பாஸ், TNSTC/IRCTC முன்பதிவு மற்றும் TTDC ONDC தங்குமிட நேரலை இணைப்புகளுக்காக வடிவமைக்கப்பட்டுள்ளது.',
  localizationQAHeading: '02. 10-இந்திய மொழிகள் & எழுத்துரு சரிபார்ப்பு அட்டவணை',
  localizationQASubtitle: 'தமிழ், இந்தி, பெங்காலி, மராத்தி, தெலுங்கு, குஜராத்தி, உருது (RTL), கன்னடம், ஒடியா மற்றும் மலையாளம் ஆகிய மொழிகளில் முழுமையான ஆதரவு.',
  linguisticReviewNotice:
    'மொழியியல் குறிப்பு: அனைத்து 10 இந்திய மொழிகளிலும் ரூபாய் (₹), கி.மீ மற்றும் CO₂e எண்கள் மாறாமல் பாதுகாக்கப்படுகின்றன. கல்வெட்டு மற்றும் கட்டடக்கலை கலைச்சொற்கள் துறைசார் வல்லுநர் மீளாய்வுக்குப் பரிந்துரைக்கப்படுகின்றன.',
};

const HI_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'अवलोकन',
  navDestinations: 'गंतव्य',
  navHeritage: 'विरासत कथाएँ',
  navPlanner: 'यात्रा प्लानर',
  navSustainability: 'सततता स्कोर',
  navAbout: 'परिचय व भाषा',
  languageSelectorLabel: 'भाषा',
  languageModalTitle: 'अपनी भाषा चुनें (10 भारतीय भाषाएँ + अंग्रेज़ी)',
  languageModalSubtitle: 'संपूर्ण TourX AI इंटरफ़ेस, बजट स्टूडियो, सततता स्कोर और AI कहानीकार को तुरंत अपनी भाषा में बदलें।',
  currentLanguageBadge: 'सक्रिय भाषा',
  ctaPlanJourney: 'यात्रा की योजना बनाएं',
  ctaExploreTamilNadu: 'तमिलनाडु का अन्वेषण करें',
  ctaDiscoverStory: 'कहानी जानें',
  ctaTellMeTheStory: 'मुझे कहानी सुनाएं',
  ctaSwapIn: 'इसे शामिल करें',
  ctaSwappedIn: 'शामिल किया गया',
  ctaReadMore: 'और पढ़ें',
  ctaExploreDestination: 'गंतव्य देखें',
  ctaAddStop: 'जोड़ें',
  ctaInRoute: 'रूट में शामिल',
  ctaRemoveStop: 'हटाएं',
  ctaSaveItinerary: 'यात्रा सहेजें',
  ctaSavedSuccess: 'सहेजा गया!',
  ctaResetFilters: 'फ़िल्टर रीसेट करें',
  ctaClose: 'बंद करें',
  heroKicker: 'तमिलनाडु सांस्कृतिक और बायोस्फीयर विरासत मंच',
  heroHeadline: 'भीड़भाड़ से परे तमिलनाडु की जीवंत विरासत का अनुभव करें।',
  heroSubheadline: '2,600 वर्षों के संगम साहित्य, यूनेस्को चोल मंदिरों, रामसर मैंग्रोव वनों और जीआई-टैग शिल्प गांवों को सटीक बजट और कार्बन गणना के साथ खोजें।',
  statVerifiedStops: 'प्रमाणित गंतव्य',
  statHiddenGems: 'छुपे हुए रत्न',
  statHeritageChronicles: 'विरासत कथाएँ',
  activeRoutePreviewLabel: 'सक्रिय मार्ग',
  perPersonLabel: 'व्यक्ति',
  explorerTitle: 'गंतव्य अन्वेषक और गतिशील संतुलन इंजन',
  tabAllDestinations: 'सभी गंतव्य',
  tabHiddenGems: 'छुपे हुए रत्न',
  tabBalancingEngine: 'संतुलन इंजन',
  searchPlaceholder: 'शहर, जिला, जीआई शिल्प या भोजन से खोजें...',
  filterAllCategories: 'सभी श्रेणियाँ (5)',
  filterAllRegions: 'सभी तमिलनाडु क्षेत्र (5)',
  filterAnyDemand: 'कोई भी भीड़ स्तर',
  filterLowDemandOnly: 'कम भीड़ वाले स्थान',
  filterModerateDemand: 'मध्यम भीड़',
  filterHighDemandHubs: 'अधिक भीड़ वाले केंद्र',
  demandLowLabel: 'कम मौसमी भीड़',
  demandModerateLabel: 'मध्यम मौसमी भीड़',
  demandHighLabel: 'उच्च मौसमी भीड़ केंद्र',
  hiddenGemTag: 'छुपा रत्न',
  estVisitStayLabel: 'अनुमानित समय / खर्च',
  giCraftAndFoodLabel: 'जीआई शिल्प और भोजन',
  nearestRailheadLabel: 'निकटतम रेलवे स्टेशन',
  recommendedSeasonLabel: 'अनुशंसित मौसम और अवधि',
  verifiedSourcesLabel: 'प्रमाणित आधिकारिक संदर्भ लिंक',
  discoverStoryHeading: 'तमिलनाडु की जीवंत विरासत की कहानियाँ',
  timelineHeading: 'प्रमाणित ऐतिहासिक समयरेखा',
  storyModeConcise: 'संक्षिप्त परिचय',
  storyModeFamily: 'परिवार-अनुकूल कहानी',
  storyModeDetailed: 'विस्तृत वास्तुकला और इतिहास',
  aiGroundedBadge: 'Gemini AI · प्रमाणित अभिलेखों पर आधारित',
  offlineCuratedBadge: 'क्यूरेटेड ऑफ़लाइन विरासत संग्रह',
  verificationNoticeLabel: 'ऐतिहासिक सत्यापन टिप्पणी',
  plannerTitle: 'व्यक्तिगत तमिलनाडु यात्रा और बजट स्टूडियो',
  tripParametersHeading: '01. यात्रा प्राथमिकताएँ',
  startingGatewayLabel: 'प्रारंभिक शहर',
  travelPaceLabel: 'यात्रा गति',
  durationDaysLabel: 'अवधि (दिन)',
  travelersCountLabel: 'यात्रियों की संख्या',
  targetGroupBudgetLabel: 'लक्षित समूह बजट (INR)',
  transportModeLabel: 'परिवहन का माध्यम',
  stayTierLabel: 'आवास श्रेणी',
  interestsLabel: 'सांस्कृतिक और प्राकृतिक रुचियाँ',
  generateAIItineraryBtn: 'Gemini AI यात्रा कार्यक्रम बनाएं',
  savedItinerariesHeading: 'सहेजे गए यात्रा कार्यक्रम',
  routeMapHeading: 'एनिमेटेड सांस्कृतिक मार्ग मानचित्र',
  budgetSectionHeading: '02. स्मार्ट बजट ऑप्टिमाइज़र (INR अनुमान)',
  estimatedGroupTotalLabel: 'अनुमानित कुल खर्च',
  withinBudgetTitle: 'आपके लक्षित बजट के भीतर:',
  exceedsBudgetTitle: 'लक्षित बजट से अधिक:',
  budgetRowTransport: 'अंतर-शहर और स्थानीय परिवहन',
  budgetRowAccommodation: 'आवास (ठहरना)',
  budgetRowFood: 'क्षेत्रीय भोजन और पाक कला',
  budgetRowMonuments: 'स्मारक शुल्क और शिल्प ग्राम',
  budgetRowContingency: '6% आकस्मिक बफर',
  itinerarySectionHeading: '03. दिन-वार यात्रा कार्यक्रम',
  dayPrefix: 'दिन',
  morningExplorationLabel: 'सुबह का भ्रमण',
  afternoonImmersionLabel: 'दोपहर का सांस्कृतिक अनुभव',
  eveningCraftCulinaryLabel: 'शाम, शिल्प और भोजन',
  etiquetteHeading: 'क्षेत्रीय सांस्कृतिक और पर्यावरणीय शिष्टाचार',
  detectBalanceBtn: 'भीड़भाड़ वाले स्टॉप संतुलित करें',
  applyBalancedAlternativeBtn: 'विकल्प यात्रा में लागू करें',
  loadPeakHubSampleBtn: 'भीड़भाड़ वाले केंद्रों का नमूना लोड करें (मामल्लपुरम, ऊटी, कोडाइकनाल)',
  sustainabilityTitle: 'सततता स्कोर और भीड़-मुक्ति लेजर',
  compositeScoreLabel: 'कुल सततता स्कोर',
  transportFootprintLabel: 'अनुमानित कार्बन उत्सर्जन',
  localRetentionLabel: 'स्थानीय समुदाय की भागीदारी',
  pillarBreakdownHeading: '01. 4-स्तंभ स्कोर गणना',
  simulatorHeading: '02. इंटरैक्टिव प्रभाव सिम्युलेटर',
  copilotButtonLabel: 'AI पर्यटन सहायक',
  copilotWelcomeMessage: 'वणक्कम! मैं आपका TourX AI पर्यटन सहायक हूँ। तमिलनाडु के 28 प्रमाणित विरासत और शिल्प गंतव्यों के बारे में पूछें या अपनी यात्रा संशोधित करें।',
  copilotSendBtn: 'भेजें',
  aboutTitle: 'TourX AI परिचय, कार्यप्रणाली और 10-भाषा स्थानीयकरण',
};

const BN_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'সংক্ষিপ্তসার',
  navDestinations: 'গন্তব্যসমূহ',
  navHeritage: 'ঐতিহ্যের কথা',
  navPlanner: 'ভ্রমণ পরিকল্পক',
  navSustainability: 'স্থায়িত্ব স্কোর',
  navAbout: 'সম্পর্কে ও ভাষা',
  languageSelectorLabel: 'ভাষা',
  languageModalTitle: 'আপনার ভাষা নির্বাচন করুন (১০টি ভারতীয় ভাষা)',
  currentLanguageBadge: 'সক্রিয় ভাষা',
  ctaPlanJourney: 'ভ্রমণ পরিকল্পনা করুন',
  ctaExploreTamilNadu: 'তামিলনাড়ু অন্বেষণ করুন',
  ctaDiscoverStory: 'ইতিহাস জানুন',
  ctaTellMeTheStory: 'গল্পটি বলুন',
  ctaSwapIn: 'পরিবর্তন করুন',
  ctaSwappedIn: 'পরিবর্তিত',
  ctaReadMore: 'আরও পড়ুন',
  ctaExploreDestination: 'গন্তব্য দেখুন',
  ctaAddStop: 'যোগ করুন',
  ctaInRoute: 'রুটে আছে',
  ctaSaveItinerary: 'সংরক্ষণ করুন',
  ctaResetFilters: 'ফিল্টার রিসেট',
  ctaClose: 'বন্ধ করুন',
  heroKicker: 'তামিলনাড়ু সাংস্কৃতিক ও জীবমণ্ডল ঐতিহ্য প্ল্যাটফর্ম',
  heroHeadline: 'চেনা গণ্ডির বাইরে তামিলনাড়ুর জীবন্ত ঐতিহ্য অনুভব করুন।',
  heroSubheadline: 'সঙ্গম সাহিত্য, ইউনেস্কো চোল মন্দির, ম্যানগ্রোভ অরণ্য এবং জিআই-ট্যাগযুক্ত কারুশিল্প গ্রামগুলো নিখুঁত বাজেট ও পরিবেশগত স্কোরের সাথে আবিষ্কার করুন।',
  explorerTitle: 'গন্তব্য অন্বেষক ও ডাইনামিক ব্যালেন্সিং ইঞ্জিন',
  tabAllDestinations: 'সব গন্তব্য',
  tabHiddenGems: 'লুকানো রত্ন',
  tabBalancingEngine: 'ব্যালেন্সিং ইঞ্জিন',
  searchPlaceholder: 'শহর, জেলা, কারুশিল্প বা খাবার খুঁজুন...',
  filterAllCategories: 'সব বিভাগ (5)',
  filterAllRegions: 'সব তামিলনাড়ু অঞ্চল (5)',
  filterAnyDemand: 'যেকোনো ভিড়ের স্তর',
  filterLowDemandOnly: 'কম ভিড়ের স্থান',
  filterModerateDemand: 'মাঝারি ভিড়',
  filterHighDemandHubs: 'অধিক ভিড়ের কেন্দ্র',
  demandLowLabel: 'কম মৌসুমি ভিড়',
  demandModerateLabel: 'মাঝারি মৌসুমি ভিড়',
  demandHighLabel: 'অধিক ভিড়যুক্ত কেন্দ্র',
  hiddenGemTag: 'লুকানো রত্ন',
  discoverStoryHeading: 'তামিলনাড়ুর জীবন্ত ঐতিহ্যের কাহিনী',
  timelineHeading: 'যাচাইকৃত ঐতিহাসিক সময়রেখা',
  storyModeConcise: 'সংক্ষিপ্ত বিবরণ',
  storyModeFamily: 'পরিবার-বান্ধব গল্প',
  storyModeDetailed: 'বিস্তারিত স্থাপত্য ও ইতিহাস',
  aiGroundedBadge: 'Gemini AI · যাচাইকৃত তথ্যের ভিত্তিতে',
  offlineCuratedBadge: 'অফলাইন ঐতিহ্য আর্কাইভ',
  verificationNoticeLabel: 'ঐতিহাসিক যাচাইকরণ নোট',
  plannerTitle: 'তামিলনাড়ু ভ্রমণ ও বাজেট স্টুডিও',
  tripParametersHeading: '০১. ভ্রমণ পছন্দসমূহ',
  startingGatewayLabel: 'শুরুর শহর',
  durationDaysLabel: 'সময়কাল (দিন)',
  travelersCountLabel: 'যাত্রী সংখ্যা',
  targetGroupBudgetLabel: 'লক্ষ্য বাজেট (INR)',
  transportModeLabel: 'পরিবহন মাধ্যম',
  stayTierLabel: 'আবাসন স্তর',
  generateAIItineraryBtn: 'Gemini AI ভ্রমণসূচী তৈরি করুন',
  savedItinerariesHeading: 'সংরক্ষিত ভ্রমণসূচী',
  routeMapHeading: 'সাংস্কৃতিক রুট মানচিত্র',
  budgetSectionHeading: '০২. স্মার্ট বাজেট অপ্টিমাইজার (INR অনুমান)',
  estimatedGroupTotalLabel: 'আনুমানিক মোট খরচ',
  withinBudgetTitle: 'আপনার বাজেটের মধ্যে:',
  exceedsBudgetTitle: 'লক্ষ্য বাজেটের বেশি:',
  budgetRowTransport: 'আন্তঃশহর ও স্থানীয় পরিবহন',
  budgetRowAccommodation: 'আবাসন',
  budgetRowFood: 'আঞ্চলিক খাবার ও রন্ধনশৈলী',
  budgetRowMonuments: 'স্মৃতিস্তম্ভ ও কারুশিল্প গ্রাম',
  budgetRowContingency: '৬% জরুরি তহবিল',
  itinerarySectionHeading: '০৩. দিনভিত্তিক ভ্রমণসূচী',
  dayPrefix: 'দিন',
  morningExplorationLabel: 'সকালের ভ্রমণ',
  afternoonImmersionLabel: 'দুপুরের সাংস্কৃতিক অভিজ্ঞতা',
  eveningCraftCulinaryLabel: 'সন্ধ্যা, কারুশিল্প ও খাবার',
  detectBalanceBtn: 'অধিক ভিড়ের স্টপ ভারসাম্য করুন',
  applyBalancedAlternativeBtn: 'বিকল্পটি ভ্রমণসূচিতে যোগ করুন',
  loadPeakHubSampleBtn: 'জনপ্রিয় কেন্দ্রের নমুনা লোড করুন (মামল্লপুরম, উটি ও কোড়াইকানাল)',
  sustainabilityTitle: 'স্থায়িত্ব স্কোর ও কার্বন খতিয়ান',
  compositeScoreLabel: 'মোট স্থায়িত্ব স্কোর',
  transportFootprintLabel: 'আনুমানিক কার্বন নিঃসরণ',
  localRetentionLabel: 'স্থানীয় সম্প্রদায়ের আয়',
  copilotButtonLabel: 'AI ভ্রমণ সহায়ক',
  copilotSendBtn: 'পাঠান',
  aboutTitle: 'TourX AI পরিচিতি, পদ্ধতি ও ১০-ভাষা সংস্করণ',
};

const MR_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'आढावा',
  navDestinations: 'पर्यटन स्थळे',
  navHeritage: 'वारसा कथा',
  navPlanner: 'सहल नियोजक',
  navSustainability: 'शाश्वतता गुण',
  navAbout: 'माहिती व भाषा',
  languageSelectorLabel: 'भाषा',
  languageModalTitle: 'तुमची भाषा निवडा (१० भारतीय भाषा)',
  currentLanguageBadge: 'सक्रिय भाषा',
  ctaPlanJourney: 'सहलीचे नियोजन करा',
  ctaExploreTamilNadu: 'तामिळनाडू एक्सप्लोर करा',
  ctaDiscoverStory: 'इतिहास जाणून घ्या',
  ctaTellMeTheStory: 'मला कथा सांगा',
  ctaSwapIn: 'पर्याय निवडा',
  ctaSwappedIn: 'निवडले',
  ctaReadMore: 'पुढे वाचा',
  ctaExploreDestination: 'स्थळ पहा',
  ctaAddStop: 'जोडा',
  ctaInRoute: 'मार्गात समाविष्ट',
  ctaSaveItinerary: 'सहल जतन करा',
  ctaResetFilters: 'फिल्टर रीसेट करा',
  ctaClose: 'बंद करा',
  heroKicker: 'तामिळनाडू सांस्कृतिक आणि निसर्ग वारसा व्यासपीठ',
  heroHeadline: 'गर्दीच्या पलीकडील तामिळनाडूच्या समृद्ध वारशाचा अनुभव घ्या.',
  heroSubheadline: 'संगम साहित्य, युनेस्को चोल मंदिरे, खारफुटीची वने आणि जीआय-टॅग हस्तकला गावे अचूक बजेट आणि शाश्वतता गुणांसह शोधा.',
  explorerTitle: 'पर्यटन स्थळ शोधक आणि डायनॅमिक बॅलन्सिंग इंजिन',
  tabAllDestinations: 'सर्व स्थळे',
  tabHiddenGems: 'अपरिचित रत्ने',
  tabBalancingEngine: 'बॅलन्सिंग इंजिन',
  searchPlaceholder: 'शहर, जिल्हा, हस्तकला किंवा खाद्यपदार्थ शोधा...',
  filterAllCategories: 'सर्व श्रेणी (5)',
  filterAllRegions: 'सर्व तामिळनाडू प्रदेश (5)',
  filterAnyDemand: 'कोणताही गर्दीचा स्तर',
  filterLowDemandOnly: 'कमी गर्दीची ठिकाणे',
  filterModerateDemand: 'मध्यम गर्दी',
  filterHighDemandHubs: 'जास्त गर्दीची केंद्रे',
  demandLowLabel: 'कमी हंगामी गर्दी',
  demandModerateLabel: 'मध्यम हंगामी गर्दी',
  demandHighLabel: 'जास्त गर्दीचे केंद्र',
  hiddenGemTag: 'अपरिचित रत्न',
  discoverStoryHeading: 'तामिळनाडूच्या जिवंत वारशाच्या कथा',
  timelineHeading: 'प्रमाणित ऐतिहासिक कालखंड',
  storyModeConcise: 'संक्षिप्त माहिती',
  storyModeFamily: 'कौटुंबिक कथा',
  storyModeDetailed: 'सविस्तर स्थापत्य आणि इतिहास',
  aiGroundedBadge: 'Gemini AI · प्रमाणित पुराव्यांवर आधारित',
  offlineCuratedBadge: 'ऑफलाइन वारसा संग्रह',
  verificationNoticeLabel: 'ऐतिहासिक पडताळणी टीप',
  plannerTitle: 'तामिळनाडू सहल आणि बजेट स्टुडिओ',
  tripParametersHeading: '०१. सहल प्राधान्ये',
  startingGatewayLabel: 'सुरुवातीचे शहर',
  durationDaysLabel: 'कालावधी (दिवस)',
  travelersCountLabel: 'प्रवासी संख्या',
  targetGroupBudgetLabel: 'लक्षित बजेट (INR)',
  transportModeLabel: 'प्रवासाचे साधन',
  stayTierLabel: 'निवास प्रकार',
  generateAIItineraryBtn: 'Gemini AI सहल आराखडा तयार करा',
  savedItinerariesHeading: 'जतन केलेले सहल आराखडे',
  routeMapHeading: 'सांस्कृतिक मार्ग नकाशा',
  budgetSectionHeading: '०२. स्मार्ट बजेट ऑप्टिमायझर (INR अंदाज)',
  estimatedGroupTotalLabel: 'अंदाजे एकूण खर्च',
  withinBudgetTitle: 'तुमच्या बजेटमध्ये आहे:',
  exceedsBudgetTitle: 'लक्षित बजेटपेक्षा जास्त:',
  budgetRowTransport: 'प्रवास आणि स्थानिक वाहतूक',
  budgetRowAccommodation: 'निवास व्यवस्था',
  budgetRowFood: 'प्रादेशिक भोजन आणि खाद्यसंस्कृती',
  budgetRowMonuments: 'स्मारक प्रवेश आणि हस्तकला केंद्र',
  budgetRowContingency: '६% राखीव निधी',
  itinerarySectionHeading: '०३. दैनंदिन सहल वेळापत्रक',
  dayPrefix: 'दिवस',
  morningExplorationLabel: 'सकाळची भटकंती',
  afternoonImmersionLabel: 'दुपारचा सांस्कृतिक अनुभव',
  eveningCraftCulinaryLabel: 'संध्याकाळ, हस्तकला आणि भोजन',
  detectBalanceBtn: 'जास्त गर्दीचे थांबे संतुलित करा',
  applyBalancedAlternativeBtn: 'पर्याय वेळापत्रकात लागू करा',
  loadPeakHubSampleBtn: 'गर्दीच्या केंद्रांचा नमुना लोड करा (मामल्लपुरम, उटी व कोडाइकनाल)',
  sustainabilityTitle: 'शाश्वतता गुण आणि पर्यावरण ताळेबंद',
  compositeScoreLabel: 'एकूण शाश्वतता गुण',
  transportFootprintLabel: 'अंदाजे कार्बन उत्सर्जन',
  localRetentionLabel: 'स्थानिक कारागिरांना मिळणारा हिस्सा',
  copilotButtonLabel: 'AI पर्यटन सहकारी',
  copilotSendBtn: 'पाठवा',
  aboutTitle: 'TourX AI माहिती, कार्यपद्धती आणि १०-भाषा सुविधा',
};

const TE_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'అవలోకనం',
  navDestinations: 'గమ్యస్థానాలు',
  navHeritage: 'వారసత్వ కథలు',
  navPlanner: 'యాత్ర ప్లానర్',
  navSustainability: 'సుస్థిరత స్కోరు',
  navAbout: 'గురించి & భాష',
  languageSelectorLabel: 'భాష',
  languageModalTitle: 'మీ భాషను ఎంచుకోండి (10 భారతీయ భాషలు)',
  currentLanguageBadge: 'ప్రస్తుత భాష',
  ctaPlanJourney: 'యాత్రను ప్లాన్ చేయండి',
  ctaExploreTamilNadu: 'తమిళనాడును అన్వేషించండి',
  ctaDiscoverStory: 'చరిత్రను తెలుసుకోండి',
  ctaTellMeTheStory: 'కథ చెప్పండి',
  ctaSwapIn: 'మార్చుకోండి',
  ctaSwappedIn: 'మార్చబడింది',
  ctaReadMore: 'మరింత చదవండి',
  ctaExploreDestination: 'గమ్యస్థానాన్ని చూడండి',
  ctaAddStop: 'జోడించు',
  ctaInRoute: 'మార్గంలో ఉంది',
  ctaSaveItinerary: 'యాత్రను సేవ్ చేయండి',
  ctaResetFilters: 'ఫిల్టర్లను రీసెట్ చేయండి',
  ctaClose: 'మూసివేయి',
  heroKicker: 'తమిళనాడు సాంస్కృతిక & జీవావరణ వారసత్వ వేదిక',
  heroHeadline: 'రద్దీకి ఆవల తమిళనాడు సజీవ వారసత్వాన్ని అనుభవించండి.',
  heroSubheadline: 'సంగం సాహిత్యం, యునెస్కో చోళ దేవాలయాలు, మడ అడవులు మరియు జిఐ-ట్యాగ్ చేతివృత్తుల గ్రామాలను ఖచ్చితమైన బడ్జెట్ మరియు పర్యావరణ స్కోరుతో కనుగొనండి.',
  explorerTitle: 'గమ్యస్థాన అన్వేషి & డైనమిక్ బ్యాలెన్సింగ్ ఇంజిన్',
  tabAllDestinations: 'అన్ని ప్రదేశాలు',
  tabHiddenGems: 'దాగి ఉన్న రత్నాలు',
  tabBalancingEngine: 'బ్యాలెన్సింగ్ ఇంజిన్',
  searchPlaceholder: 'పట్టణం, జిల్లా, చేతివృత్తి లేదా ఆహారం ద్వారా వెతకండి...',
  filterAllCategories: 'అన్ని విభాగాలు (5)',
  filterAllRegions: 'అన్ని తమిళనాడు ప్రాంతాలు (5)',
  filterAnyDemand: 'ఏదైనా రద్దీ స్థాయి',
  filterLowDemandOnly: 'తక్కువ రద్దీ స్థలాలు',
  filterModerateDemand: 'మధ్యస్థ రద్దీ',
  filterHighDemandHubs: 'అధిక రద్దీ కేంద్రాలు',
  demandLowLabel: 'తక్కువ సీజనల్ రద్దీ',
  demandModerateLabel: 'మధ్యస్థ సీజనల్ రద్దీ',
  demandHighLabel: 'అధిక రద్దీ కేంద్రం',
  hiddenGemTag: 'దాగిన రత్నం',
  discoverStoryHeading: 'తమిళనాడు సజీవ వారసత్వ గాథలు',
  timelineHeading: 'ధృవీకరించబడిన చారిత్రక కాలక్రమం',
  storyModeConcise: 'సంక్షిప్త వివరణ',
  storyModeFamily: 'కుటుంబ కథనం',
  storyModeDetailed: 'వివరణాత్మక శిల్పకళ & చరిత్ర',
  aiGroundedBadge: 'Gemini AI · ధృవీకరించిన సమాచారం ఆధారంగా',
  offlineCuratedBadge: 'ఆఫ్‌లైన్ వారసత్వ భాండాగారం',
  verificationNoticeLabel: 'చారిత్రక ధృవీకరణ గమనిక',
  plannerTitle: 'తమిళనాడు యాత్ర & బడ్జెట్ స్టూడియో',
  tripParametersHeading: '01. యాత్ర ప్రాధాన్యతలు',
  startingGatewayLabel: 'ప్రారంభ నగరం',
  durationDaysLabel: 'వ్యవధి (రోజులు)',
  travelersCountLabel: 'ప్రయాణికుల సంఖ్య',
  targetGroupBudgetLabel: 'లక్ష్య బడ్జెట్ (INR)',
  transportModeLabel: 'రవాణా విధానం',
  stayTierLabel: 'వసతి రకం',
  generateAIItineraryBtn: 'Gemini AI యాత్రా ప్రణాళికను రూపొందించండి',
  savedItinerariesHeading: 'సేవ్ చేసిన ప్రణాళికలు',
  routeMapHeading: 'సాంస్కృతిక మార్గ చిత్రం',
  budgetSectionHeading: '02. స్మార్ట్ బడ్జెట్ ఆప్టిమైజర్ (INR అంచనా)',
  estimatedGroupTotalLabel: 'అంచనా వేసిన మొత్తం ఖర్చు',
  withinBudgetTitle: 'మీ బడ్జెట్ పరిధిలో ఉంది:',
  exceedsBudgetTitle: 'లక్ష్య బడ్జెట్ కంటే ఎక్కువ:',
  budgetRowTransport: 'రవాణా & స్థానిక ప్రయాణం',
  budgetRowAccommodation: 'వసతి',
  budgetRowFood: 'ప్రాంతీయ ఆహారం & వంటకాలు',
  budgetRowMonuments: 'స్మారక చిహ్నాలు & చేతివృత్తుల గ్రామాలు',
  budgetRowContingency: '6% అత్యవసర నిధి',
  itinerarySectionHeading: '03. రోజువారీ ప్రయాణ ప్రణాళిక',
  dayPrefix: 'రోజు',
  morningExplorationLabel: 'ఉదయపు పర్యటన',
  afternoonImmersionLabel: 'మధ్యాహ్న సాంస్కృతిక అనుభవం',
  eveningCraftCulinaryLabel: 'సాయంత్రం, చేతివృత్తులు & ఆహారం',
  detectBalanceBtn: 'రద్దీ ఎక్కువ గమ్యాలను సమతుల్యం చేయండి',
  applyBalancedAlternativeBtn: 'ప్రత్యామ్నాయాన్ని యాత్రలో వర్తింపజేయండి',
  loadPeakHubSampleBtn: 'రద్దీ కేంద్రాల నమూనాను లోడ్ చేయండి (మామల్లపురం, ఊటీ, కొడైకెనాల్)',
  sustainabilityTitle: 'సుస్థిరత స్కోరు & పర్యావరణ నివేదిక',
  compositeScoreLabel: 'మొత్తం సుస్థిరత స్కోరు',
  transportFootprintLabel: 'అంచనా కార్బన్ ఉద్గారాలు',
  localRetentionLabel: 'స్థానిక సమాజానికి చేరే ఆదాయం',
  copilotButtonLabel: 'AI పర్యాటక సహాయకుడు',
  copilotSendBtn: 'పంపు',
  aboutTitle: 'TourX AI వివరాలు, విధానం & 10-భాషల అనువాదం',
};

const GU_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'ઝાંખી',
  navDestinations: 'સ્થળો',
  navHeritage: 'વારસાની વાતો',
  navPlanner: 'પ્રવાસ આયોજક',
  navSustainability: 'ટકાઉપણું સ્કોર',
  navAbout: 'વિશે અને ભાષા',
  languageSelectorLabel: 'ભાષા',
  languageModalTitle: 'તમારી ભાષા પસંદ કરો (૧૦ ભારતીય ભાષાઓ)',
  currentLanguageBadge: 'સક્રિય ભાષા',
  ctaPlanJourney: 'પ્રવાસનું આયોજન કરો',
  ctaExploreTamilNadu: 'તમિલનાડુનું અન્વેષણ કરો',
  ctaDiscoverStory: 'ઇતિહાસ જાણો',
  ctaTellMeTheStory: 'મને વાર્તા કહો',
  ctaSwapIn: 'બદલીને ઉમેરો',
  ctaSwappedIn: 'બદલાયેલ',
  ctaReadMore: 'વધુ વાંચો',
  ctaExploreDestination: 'સ્થળ જુઓ',
  ctaAddStop: 'ઉમેરો',
  ctaInRoute: 'રૂટમાં સામેલ',
  ctaSaveItinerary: 'પ્રવાસ સાચવો',
  ctaResetFilters: 'ફિલ્ટર રીસેટ કરો',
  ctaClose: 'બંધ કરો',
  heroKicker: 'તમિલનાડુ સાંસ્કૃતિક અને જૈવ-વારસો પ્લેટફોર્મ',
  heroHeadline: 'ભીડભાડથી દૂર તમિલનાડુના જીવંત વારસાનો અનુભવ કરો.',
  heroSubheadline: 'સંગમ સાહિત્ય, યુનેસ્કો ચોલ મંદિરો, મેન્ગ્રોવ જંગલો અને જીઆઈ-ટેગ હસ્તકલા ગામોને સચોટ બજેટ અને પર્યાવરણીય સ્કોર સાથે શોધો.',
  explorerTitle: 'સ્થળ અન્વેષક અને ડાયનેમિક બેલેન્સિંગ એન્જિન',
  tabAllDestinations: 'તમામ સ્થળો',
  tabHiddenGems: 'છુપાયેલા રત્નો',
  tabBalancingEngine: 'બેલેન્સિંગ એન્જિન',
  searchPlaceholder: 'શહેર, જિલ્લો, હસ્તકલા અથવા વાનગી શોધો...',
  filterAllCategories: 'તમામ શ્રેણીઓ (5)',
  filterAllRegions: 'તમામ તમિલનાડુ પ્રદેશો (5)',
  filterAnyDemand: 'કોઈપણ ભીડ સ્તર',
  filterLowDemandOnly: 'ઓછી ભીડવાળા સ્થળો',
  filterModerateDemand: 'મધ્યમ ભીડ',
  filterHighDemandHubs: 'વધુ ભીડવાળા કેન્દ્રો',
  demandLowLabel: 'ઓછી મોસમી ભીડ',
  demandModerateLabel: 'મધ્યમ મોસમી ભીડ',
  demandHighLabel: 'વધુ ભીડવાળું કેન્દ્ર',
  hiddenGemTag: 'છુપાયેલું રત્ન',
  discoverStoryHeading: 'તમિલનાડુના જીવંત વારસાની વાર્તાઓ',
  timelineHeading: 'પ્રમાણિત ઐતિહાસિક સમયરેખા',
  storyModeConcise: 'સંક્ષિપ્ત પરિચય',
  storyModeFamily: 'પરિવાર-યોગ્ય વાર્તા',
  storyModeDetailed: 'વિસ્તૃત સ્થાપત્ય અને ઇતિહાસ',
  aiGroundedBadge: 'Gemini AI · પ્રમાણિત માહિતી પર આધારિત',
  offlineCuratedBadge: 'ઓફલાઇન વારસો સંગ્રહ',
  verificationNoticeLabel: 'ઐતિહાસિક ચકાસણી નોંધ',
  plannerTitle: 'તમિલનાડુ પ્રવાસ અને બજેટ સ્ટુડિયો',
  tripParametersHeading: '૦૧. પ્રવાસ પસંદગીઓ',
  startingGatewayLabel: 'શરૂઆતનું શહેર',
  durationDaysLabel: 'સમયગાળો (દિવસ)',
  travelersCountLabel: 'પ્રવાસીઓની સંખ્યા',
  targetGroupBudgetLabel: 'લક્ષ્યાંક બજેટ (INR)',
  transportModeLabel: 'પરિવહન માધ્યમ',
  stayTierLabel: 'નિવાસ પ્રકાર',
  generateAIItineraryBtn: 'Gemini AI પ્રવાસ આયોજન બનાવો',
  savedItinerariesHeading: 'સાચવેલા પ્રવાસ આયોજનો',
  routeMapHeading: 'સાંસ્કૃતિક માર્ગ નકશો',
  budgetSectionHeading: '૦૨. સ્માર્ટ બજેટ ઓપ્ટિમાઇઝર (INR અંદાજ)',
  estimatedGroupTotalLabel: 'અંદાજિત કુલ ખર્ચ',
  withinBudgetTitle: 'તમારા બજેટની અંદર:',
  exceedsBudgetTitle: 'લક્ષ્યાંક બજેટ કરતાં વધુ:',
  budgetRowTransport: 'આંતર-શહેર અને સ્થાનિક પરિવહન',
  budgetRowAccommodation: 'નિવાસ વ્યવસ્થા',
  budgetRowFood: 'પ્રાદેશિક ભોજન અને વાનગીઓ',
  budgetRowMonuments: 'સ્મારક પ્રવેશ અને હસ્તકલા ગામો',
  budgetRowContingency: '૬% આકસ્મિક બફર',
  itinerarySectionHeading: '૦૩. દિવસ-વાર પ્રવાસ કાર્યક્રમ',
  dayPrefix: 'દિવસ',
  morningExplorationLabel: 'સવારનું ભ્રમણ',
  afternoonImmersionLabel: 'બપોરનો સાંસ્કૃતિક અનુભવ',
  eveningCraftCulinaryLabel: 'સાંજ, હસ્તકલા અને ભોજન',
  detectBalanceBtn: 'વધુ ભીડવાળા સ્થળો સંતુલિત કરો',
  applyBalancedAlternativeBtn: 'વિકલ્પ પ્રવાસમાં લાગુ કરો',
  loadPeakHubSampleBtn: 'ભીડવાળા કેન્દ્રોનો નમૂનો લોડ કરો (મામલ્લપુરમ, ઊટી, કોડાઇકેનાલ)',
  sustainabilityTitle: 'ટકાઉપણું સ્કોર અને પર્યાવરણ ખાતું',
  compositeScoreLabel: 'કુલ ટકાઉપણું સ્કોર',
  transportFootprintLabel: 'અંદાજિત કાર્બન ઉત્સર્જન',
  localRetentionLabel: 'સ્થાનિક સમુદાયને મળતી આવક',
  copilotButtonLabel: 'AI પ્રવાસ સહાયક',
  copilotSendBtn: 'મોકલો',
  aboutTitle: 'TourX AI પરિચય, પદ્ધતિ અને ૧૦-ભાષા અનુવાદ',
};

const UR_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'جائزہ',
  navDestinations: 'مقامات',
  navHeritage: 'ثقافتی داستانیں',
  navPlanner: 'سفر کا منصوبہ',
  navSustainability: 'پائیداری اسکور',
  navAbout: 'تعارف اور زبان',
  languageSelectorLabel: 'زبان',
  languageModalTitle: 'اپنی زبان منتخب کریں (10 ہندوستانی زبانیں)',
  languageModalSubtitle: 'مکمل TourX AI انٹرفیس، بجٹ اسٹوڈیو، پائیداری اسکور اور AI داستان گو کو فوری طور پر اپنی زبان میں تبدیل کریں۔ اردو کے لیے دائیں سے بائیں (RTL) لے آؤٹ فعال ہے۔',
  currentLanguageBadge: 'فعال زبان',
  ctaPlanJourney: 'سفر کی منصوبہ بندی کریں',
  ctaExploreTamilNadu: 'تمل ناڈو کی سیر کریں',
  ctaDiscoverStory: 'تاریخ دریافت کریں',
  ctaTellMeTheStory: 'مجھے کہانی سنائیں',
  ctaSwapIn: 'متبادل شامل کریں',
  ctaSwappedIn: 'تبدیل شدہ',
  ctaReadMore: 'مزید پڑھیں',
  ctaExploreDestination: 'مقام دیکھیں',
  ctaAddStop: 'شامل کریں',
  ctaInRoute: 'راستے میں شامل',
  ctaSaveItinerary: 'سفر محفوظ کریں',
  ctaResetFilters: 'فلٹر ری سیٹ کریں',
  ctaClose: 'بند کریں',
  heroKicker: 'تمل ناڈو ثقافتی اور ماحولیاتی ورثہ پلیٹ فارم',
  heroHeadline: 'روایتی ہجوم سے ہٹ کر تمل ناڈو کے زندہ ورثے کا تجربہ کریں۔',
  heroSubheadline: '2,600 سالہ سنگم ادب، یونیسکو چولا مندروں، مینگروو کے جنگلات اور مستند دستکاری کے دیہاتوں کو شفاف بجٹ اور ماحولیاتی اسکور کے ساتھ دریافت کریں۔',
  explorerTitle: 'مقامات کی تلاش اور ڈائنامک بیلنسنگ انجن',
  tabAllDestinations: 'تمام مقامات',
  tabHiddenGems: 'پوشیدہ جواہرات',
  tabBalancingEngine: 'بیلنسنگ انجن',
  searchPlaceholder: 'شہر، ضلع، دستکاری یا کھانے سے تلاش کریں...',
  filterAllCategories: 'تمام زمرے (5)',
  filterAllRegions: 'تمل ناڈو کے تمام خطے (5)',
  filterAnyDemand: 'کوئی بھی رش کی سطح',
  filterLowDemandOnly: 'کم رش والے مقامات',
  filterModerateDemand: 'معتدل رش',
  filterHighDemandHubs: 'زیادہ رش والے مراکز',
  demandLowLabel: 'کم موسمی رش',
  demandModerateLabel: 'معتدل موسمی رش',
  demandHighLabel: 'زیادہ رش والا مرکز',
  hiddenGemTag: 'پوشیدہ گوہر',
  discoverStoryHeading: 'تمل ناڈو کے تاریخی ورثے کی داستانیں',
  timelineHeading: 'مستند تاریخی ٹائم لائن',
  storyModeConcise: 'مختصر جائزہ',
  storyModeFamily: 'خاندانی کہانی',
  storyModeDetailed: 'تفصیلی فن تعمیر اور تاریخ',
  aiGroundedBadge: 'Gemini AI · مستند تاریخی معلومات پر مبنی',
  offlineCuratedBadge: 'آف لائن ثقافتی آرکائیو',
  verificationNoticeLabel: 'تاریخی تصدیق کا نوٹ',
  plannerTitle: 'تمل ناڈو سفری منصوبہ اور بجٹ اسٹوڈیو',
  tripParametersHeading: '01. سفری ترجیحات',
  startingGatewayLabel: 'روانگی کا شہر',
  durationDaysLabel: 'مدت (دن)',
  travelersCountLabel: 'مسافروں کی تعداد',
  targetGroupBudgetLabel: 'مطلوبہ بجٹ (INR)',
  transportModeLabel: 'سفر کا ذریعہ',
  stayTierLabel: 'رہائش کا معیار',
  generateAIItineraryBtn: 'Gemini AI سفری منصوبہ بنائیں',
  savedItinerariesHeading: 'محفوظ شدہ سفری منصوبے',
  routeMapHeading: 'ثقافتی سفری نقشہ',
  budgetSectionHeading: '02. اسمارٹ بجٹ آپٹیمائزر (INR تخمینہ)',
  estimatedGroupTotalLabel: 'تخمینی کل لاگت',
  withinBudgetTitle: 'آپ کے بجٹ کے اندر ہے:',
  exceedsBudgetTitle: 'مطلوبہ بجٹ سے زیادہ:',
  budgetRowTransport: 'شہروں کے درمیان اور مقامی سفر',
  budgetRowAccommodation: 'رہائش',
  budgetRowFood: 'مقامی کھانے اور ذائقے',
  budgetRowMonuments: 'تاریخی مقامات اور دستکاری مراکز',
  budgetRowContingency: '6% ہنگامی اخراجات',
  itinerarySectionHeading: '03. روزانہ کا سفری شیڈول',
  dayPrefix: 'دن',
  morningExplorationLabel: 'صبح کی سیر',
  afternoonImmersionLabel: 'دوپہر کا ثقافتی تجربہ',
  eveningCraftCulinaryLabel: 'شام، دستکاری اور مقامی کھانے',
  detectBalanceBtn: 'زیادہ رش والے مقامات متوازن کریں',
  applyBalancedAlternativeBtn: 'متبادل سفر میں شامل کریں',
  loadPeakHubSampleBtn: 'مصروف مراکز کا نمونہ لوڈ کریں (ماملہ پورم، اوٹی، کوڈائیکینال)',
  sustainabilityTitle: 'پائیداری اسکور اور کاربن کا حساب',
  compositeScoreLabel: 'مجموعی پائیداری اسکور',
  transportFootprintLabel: 'تخمینی کاربن اخراج',
  localRetentionLabel: 'مقامی آبادی کو حاصل ہونے والی آمدنی',
  copilotButtonLabel: 'AI سیاحتی معاون',
  copilotSendBtn: 'بھیجیں',
  aboutTitle: 'TourX AI تعارف، طریقہ کار اور 10 زبانوں میں ترجمہ',
};

const KN_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'ಅವಲೋಕನ',
  navDestinations: 'ತಾಣಗಳು',
  navHeritage: 'ಪರಂಪರೆಯ ಕಥೆಗಳು',
  navPlanner: 'ಪ್ರವಾಸ ಯೋಜಕ',
  navSustainability: 'ಸುಸ್ಥಿರತೆ ಅಂಕ',
  navAbout: 'ಕುರಿತು & ಭಾಷೆ',
  languageSelectorLabel: 'ಭಾಷೆ',
  languageModalTitle: 'ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ (10 ಭಾರತೀಯ ಭಾಷೆಗಳು)',
  currentLanguageBadge: 'ಸಕ್ರಿಯ ಭಾಷೆ',
  ctaPlanJourney: 'ಪ್ರವಾಸವನ್ನು ಯೋಜಿಸಿ',
  ctaExploreTamilNadu: 'ತಮಿಳುನಾಡನ್ನು ಅನ್ವೇಷಿಸಿ',
  ctaDiscoverStory: 'ಇತಿಹಾಸವನ್ನು ತಿಳಿಯಿರಿ',
  ctaTellMeTheStory: 'ಕಥೆಯನ್ನು ಹೇಳಿ',
  ctaSwapIn: 'ಬದಲಾಯಿಸಿ ಸೇರಿಸಿ',
  ctaSwappedIn: 'ಬದಲಾಯಿಸಲಾಗಿದೆ',
  ctaReadMore: 'ಇನ್ನಷ್ಟು ಓದಿ',
  ctaExploreDestination: 'ತಾಣವನ್ನು ವೀಕ್ಷಿಸಿ',
  ctaAddStop: 'ಸೇರಿಸಿ',
  ctaInRoute: 'ಮಾರ್ಗದಲ್ಲಿದೆ',
  ctaSaveItinerary: 'ಪ್ರವಾಸ ಉಳಿಸಿ',
  ctaResetFilters: 'ಫಿಲ್ಟರ್ ಮರುಹೊಂದಿಸಿ',
  ctaClose: 'ಮುಚ್ಚಿ',
  heroKicker: 'ತಮಿಳುನಾಡು ಸಾಂಸ್ಕೃತಿಕ ಮತ್ತು ಜೀವಗೋಳ ಪರಂಪರೆಯ ವೇದಿಕೆ',
  heroHeadline: 'ಜನಜಂಗುಳಿಯಿಂದ ಆಚೆಗೆ ತಮಿಳುನಾಡಿನ ಜೀವಂತ ಪರಂಪರೆಯನ್ನು ಅನುಭವಿಸಿ.',
  heroSubheadline: 'ಸಂಗಮ್ ಸಾಹಿತ್ಯ, ಯುನೆಸ್ಕೋ ಚೋಳ ದೇವಾಲಯಗಳು, ಕಾಂಡ್ಲಾ ಕಾಡುಗಳು ಮತ್ತು ಜಿಐ-ಟ್ಯಾಗ್ ಕರಕುಶಲ ಗ್ರಾಮಗಳನ್ನು ನಿಖರ ಬಜೆಟ್ ಮತ್ತು ಪರಿಸರ ಸ್ಕೋರ್‌ನೊಂದಿಗೆ ಅನ್ವೇಷಿಸಿ.',
  explorerTitle: 'ತಾಣಗಳ ಅನ್ವೇಷಕ & ಡೈನಾಮಿಕ್ ಬ್ಯಾಲೆನ್ಸಿಂಗ್ ಎಂಜಿನ್',
  tabAllDestinations: 'ಎಲ್ಲಾ ತಾಣಗಳು',
  tabHiddenGems: 'ಅಪರೂಪದ ತಾಣಗಳು',
  tabBalancingEngine: 'ಬ್ಯಾಲೆನ್ಸಿಂಗ್ ಎಂಜಿನ್',
  searchPlaceholder: 'ಊರು, ಜಿಲ್ಲೆ, ಕರಕುಶಲ ಅಥವಾ ಆಹಾರದ ಮೂಲಕ ಹುಡುಕಿ...',
  filterAllCategories: 'ಎಲ್ಲಾ ವರ್ಗಗಳು (5)',
  filterAllRegions: 'ಎಲ್ಲಾ ತಮಿಳುನಾಡು ಪ್ರದೇಶಗಳು (5)',
  filterAnyDemand: 'ಯಾವುದೇ ಜನಸಂದಣಿ ಮಟ್ಟ',
  filterLowDemandOnly: 'ಕಡಿಮೆ ಜನಸಂದಣಿ ಸ್ಥಳಗಳು',
  filterModerateDemand: 'ಮಧ್ಯಮ ಜನಸಂದಣಿ',
  filterHighDemandHubs: 'ಹೆಚ್ಚು ಜನಸಂದಣಿ ಕೇಂದ್ರಗಳು',
  demandLowLabel: 'ಕಡಿಮೆ ಜನಸಂದಣಿ',
  demandModerateLabel: 'ಮಧ್ಯಮ ಜನಸಂದಣಿ',
  demandHighLabel: 'ಹೆಚ್ಚು ಜನಸಂದಣಿಯ ಕೇಂದ್ರ',
  hiddenGemTag: 'ಅಪರೂಪದ ರತ್ನ',
  discoverStoryHeading: 'ತಮಿಳುನಾಡಿನ ಜೀವಂತ ಪರಂಪರೆಯ ಕಥೆಗಳು',
  timelineHeading: 'ದೃಢೀಕೃತ ಐತಿಹಾಸಿಕ ಕಾಲರೇಖೆ',
  storyModeConcise: 'ಸಂಕ್ಷಿಪ್ತ ಪರಿಚಯ',
  storyModeFamily: 'ಕುಟುಂಬ ಸ್ನೇಹಿ ಕಥೆ',
  storyModeDetailed: 'ವಿವರವಾದ ವಾಸ್ತುಶಿಲ್ಪ ಮತ್ತು ಇತಿಹಾಸ',
  aiGroundedBadge: 'Gemini AI · ದೃಢೀಕೃತ ದಾಖಲೆಗಳ ಆಧಾರಿತ',
  offlineCuratedBadge: 'ಆಫ್‌ಲೈನ್ ಪರಂಪರೆ ಸಂಗ್ರಹ',
  verificationNoticeLabel: 'ಐತಿಹಾಸಿಕ ಪರಿಶೀಲನಾ ಸೂಚನೆ',
  plannerTitle: 'ತಮಿಳುನಾಡು ಪ್ರವಾಸ ಮತ್ತು ಬಜೆಟ್ ಸ್ಟುಡಿಯೋ',
  tripParametersHeading: '01. ಪ್ರವಾಸ ಆದ್ಯತೆಗಳು',
  startingGatewayLabel: 'ಪ್ರಾರಂಭದ ನಗರ',
  durationDaysLabel: 'ಅವಧಿ (ದಿನಗಳು)',
  travelersCountLabel: 'ಪ್ರಯಾಣಿಕರ ಸಂಖ್ಯೆ',
  targetGroupBudgetLabel: 'ಉದ್ದೇಶಿತ ಬಜೆಟ್ (INR)',
  transportModeLabel: 'ಸಾರಿಗೆ ವಿಧಾನ',
  stayTierLabel: 'ವಸತಿ ಶ್ರೇಣಿ',
  generateAIItineraryBtn: 'Gemini AI ಪ್ರವಾಸ ಯೋಜನೆ ರಚಿಸಿ',
  savedItinerariesHeading: 'ಉಳಿಸಿದ ಪ್ರವಾಸ ಯೋಜನೆಗಳು',
  routeMapHeading: 'ಸಾಂಸ್ಕೃತಿಕ ಮಾರ್ಗ ನಕ್ಷೆ',
  budgetSectionHeading: '02. ಸ್ಮಾರ್ಟ್ ಬಜೆಟ್ ಆಪ್ಟಿಮೈಜರ್ (INR ಅಂದಾಜು)',
  estimatedGroupTotalLabel: 'ಅಂದಾಜು ಒಟ್ಟು ವೆಚ್ಚ',
  withinBudgetTitle: 'ನಿಮ್ಮ ಬಜೆಟ್ ಒಳಗಿದೆ:',
  exceedsBudgetTitle: 'ಉದ್ದೇಶಿತ ಬಜೆಟ್‌ಗಿಂತ ಹೆಚ್ಚು:',
  budgetRowTransport: 'ನಗರಗಳ ನಡುವಿನ ಮತ್ತು ಸ್ಥಳೀಯ ಸಾರಿಗೆ',
  budgetRowAccommodation: 'ವಸತಿ',
  budgetRowFood: 'ಪ್ರಾದೇಶಿಕ ಆಹಾರ ಮತ್ತು ಖಾದ್ಯಗಳು',
  budgetRowMonuments: 'ಸ್ಮಾರಕ ಪ್ರವೇಶ ಮತ್ತು ಕರಕುಶಲ ಗ್ರಾಮಗಳು',
  budgetRowContingency: '6% ತುರ್ತು ಮೀಸಲು',
  itinerarySectionHeading: '03. ದಿನವಹಿ ಪ್ರವಾಸ ವೇಳಾಪಟ್ಟಿ',
  dayPrefix: 'ದಿನ',
  morningExplorationLabel: 'ಬೆಳಗಿನ ಭೇಟಿ',
  afternoonImmersionLabel: 'ಮಧ್ಯಾಹ್ನದ ಸಾಂಸ್ಕೃತಿಕ ಅನುಭವ',
  eveningCraftCulinaryLabel: 'ಸಂಜೆ, ಕರಕುಶಲ ಮತ್ತು ಆಹಾರ',
  detectBalanceBtn: 'ಹೆಚ್ಚು ಜನಸಂದಣಿ ನಿಲ್ದಾಣಗಳನ್ನು ಸಮತೋಲನಗೊಳಿಸಿ',
  applyBalancedAlternativeBtn: 'ಪರ್ಯಾಯವನ್ನು ಪ್ರವಾಸಕ್ಕೆ ಅನ್ವಯಿಸಿ',
  loadPeakHubSampleBtn: 'ಜನನಿಬಿಡ ಕೇಂದ್ರಗಳ ಮಾದರಿ ಲೋಡ್ ಮಾಡಿ (ಮಾಮಲ್ಲಪುರಂ, ಊಟಿ, ಕೊಡೈಕೆನಾಲ್)',
  sustainabilityTitle: 'ಸುಸ್ಥಿರತೆ ಅಂಕ ಮತ್ತು ಇಂಗಾಲದ ಲೆಕ್ಕಾಚಾರ',
  compositeScoreLabel: 'ಒಟ್ಟು ಸುಸ್ಥಿರತೆ ಅಂಕ',
  transportFootprintLabel: 'ಅಂದಾಜು ಇಂಗಾಲದ ಹೊರಸೂಸುವಿಕೆ',
  localRetentionLabel: 'ಸ್ಥಳೀಯ ಸಮುದಾಯಕ್ಕೆ ಸೇರುವ ಆದಾಯ',
  copilotButtonLabel: 'AI ಪ್ರವಾಸೋದ್ಯಮ ಸಹಾಯಕ',
  copilotSendBtn: 'ಕಳುಹಿಸಿ',
  aboutTitle: 'TourX AI ಪರಿಚಯ, ವಿಧಾನ ಮತ್ತು 10-ಭಾಷಾ ಅನುವಾದ',
};

const OR_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'ସମୀକ୍ଷା',
  navDestinations: 'ଗନ୍ତବ୍ୟସ୍ଥଳ',
  navHeritage: 'ଐତିହ୍ୟ କାହାଣୀ',
  navPlanner: 'ଯାତ୍ରା ଯୋଜନାକାରୀ',
  navSustainability: 'ସ୍ଥାୟୀତ୍ୱ ସ୍କୋର',
  navAbout: 'ବିଷୟରେ ଓ ଭାଷା',
  languageSelectorLabel: 'ଭାଷା',
  languageModalTitle: 'ଆପଣଙ୍କ ଭାଷା ବାଛନ୍ତୁ (୧୦ଟି ଭାରତୀୟ ଭାଷା)',
  currentLanguageBadge: 'ସକ୍ରିୟ ଭାଷା',
  ctaPlanJourney: 'ଯାତ୍ରା ଯୋଜନା କରନ୍ତୁ',
  ctaExploreTamilNadu: 'ତାମିଲନାଡୁ ଅନ୍ୱେଷଣ କରନ୍ତୁ',
  ctaDiscoverStory: 'ଇତିହାସ ଜାଣନ୍ତୁ',
  ctaTellMeTheStory: 'ମୋତେ କାହାଣୀ କୁହନ୍ତୁ',
  ctaSwapIn: 'ବଦଳାଇ ସାମିଲ କରନ୍ତୁ',
  ctaSwappedIn: 'ବଦଳାଯାଇଛି',
  ctaReadMore: 'ଅଧିକ ପଢନ୍ତୁ',
  ctaExploreDestination: 'ସ୍ଥାନ ଦେଖନ୍ତୁ',
  ctaAddStop: 'ଯୋଗ କରନ୍ତୁ',
  ctaInRoute: 'ରୁଟ୍‌ରେ ଅଛି',
  ctaSaveItinerary: 'ଯାତ୍ରା ସଂରକ୍ଷଣ କରନ୍ତୁ',
  ctaResetFilters: 'ଫିଲ୍ଟର ରିସେଟ୍',
  ctaClose: 'ବନ୍ଦ କରନ୍ତୁ',
  heroKicker: 'ତାମିଲନାଡୁ ସାଂସ୍କୃତିକ ଏବଂ ଜୀବମଣ୍ଡଳ ଐତିହ୍ୟ ପ୍ଲାଟଫର୍ମ',
  heroHeadline: 'ଭିଡ଼ ବାହାରେ ତାମିଲନାଡୁର ଜୀବନ୍ତ ଐତିହ୍ୟକୁ ଅନୁଭବ କରନ୍ତୁ।',
  heroSubheadline: 'ସଙ୍ଗମ ସାହିତ୍ୟ, ୟୁନେସ୍କୋ ଚୋଳ ମନ୍ଦିର, ହେନ୍ତାଳ ବଣ ଏବଂ ଜିଆଇ-ଟ୍ୟାଗ୍ ହସ୍ତଶିଳ୍ପ ଗ୍ରାମଗୁଡ଼ିକୁ ସଠିକ୍ ବଜେଟ୍ ଓ ପରିବେଶ ସ୍କୋର ସହ ଆବିଷ୍କାର କରନ୍ତୁ।',
  explorerTitle: 'ଗନ୍ତବ୍ୟସ୍ଥଳ ଅନ୍ୱେଷକ ଓ ଡାଇନାମିକ୍ ବ୍ୟାଲେନ୍ସିଂ ଇଞ୍ଜିନ୍',
  tabAllDestinations: 'ସମସ୍ତ ସ୍ଥାନ',
  tabHiddenGems: 'ଲୁକ୍କାୟିତ ରତ୍ନ',
  tabBalancingEngine: 'ବ୍ୟାଲେନ୍ସିଂ ଇଞ୍ଜିନ୍',
  searchPlaceholder: 'ସହର, ଜିଲ୍ଲା, ହସ୍ତଶିଳ୍ପ କିମ୍ବା ଖାଦ୍ୟ ଖୋଜନ୍ତୁ...',
  filterAllCategories: 'ସମସ୍ତ ବର୍ଗ (5)',
  filterAllRegions: 'ସମସ୍ତ ତାମିଲନାଡୁ ଅଞ୍ଚଳ (5)',
  filterAnyDemand: 'ଯେକୌଣସି ଭିଡ଼ ସ୍ତର',
  filterLowDemandOnly: 'କମ୍ ଭିଡ଼ ସ୍ଥାନ',
  filterModerateDemand: 'ମଧ୍ୟମ ଭିଡ଼',
  filterHighDemandHubs: 'ଅଧିକ ଭିଡ଼ କେନ୍ଦ୍ର',
  demandLowLabel: 'କମ୍ ଭିଡ଼',
  demandModerateLabel: 'ମଧ୍ୟମ ଭିଡ଼',
  demandHighLabel: 'ଅଧିକ ଭିଡ଼ କେନ୍ଦ୍ର',
  hiddenGemTag: 'ଲୁକ୍କାୟିତ ରତ୍ନ',
  discoverStoryHeading: 'ତାମିଲନାଡୁର ଜୀବନ୍ତ ଐତିହ୍ୟ କାହାଣୀ',
  timelineHeading: 'ପ୍ରମାଣିତ ଐତିହାସିକ ସମୟରେଖା',
  storyModeConcise: 'ସଂକ୍ଷିପ୍ତ ବିବରଣୀ',
  storyModeFamily: 'ପରିବାର-ଉପଯୋଗୀ କାହାଣୀ',
  storyModeDetailed: 'ବିସ୍ତୃତ ସ୍ଥାପତ୍ୟ ଓ ଇତିହାସ',
  aiGroundedBadge: 'Gemini AI · ପ୍ରମାଣିତ ତଥ୍ୟ ଆଧାରିତ',
  offlineCuratedBadge: 'ଅଫଲାଇନ୍ ଐତିହ୍ୟ ସଂଗ୍ରହ',
  verificationNoticeLabel: 'ଐତିହାସିକ ପ୍ରମାଣ ସୂଚନା',
  plannerTitle: 'ତାମିଲନାଡୁ ଯାତ୍ରା ଓ ବଜେଟ୍ ଷ୍ଟୁଡିଓ',
  tripParametersHeading: '୦୧. ଯାତ୍ରା ପସନ୍ଦ',
  startingGatewayLabel: 'ଆରମ୍ଭ ସହର',
  durationDaysLabel: 'ଅବଧି (ଦିନ)',
  travelersCountLabel: 'ଯାତ୍ରୀ ସଂଖ୍ୟା',
  targetGroupBudgetLabel: 'ଲକ୍ଷ୍ୟ ବଜେଟ୍ (INR)',
  transportModeLabel: 'ପରିବହନ ମାଧ୍ୟମ',
  stayTierLabel: 'ରହିବା ବ୍ୟବସ୍ଥା',
  generateAIItineraryBtn: 'Gemini AI ଯାତ୍ରା ସୂଚୀ ପ୍ରସ୍ତୁତ କରନ୍ତୁ',
  savedItinerariesHeading: 'ସଂରକ୍ଷିତ ଯାତ୍ରା ସୂଚୀ',
  routeMapHeading: 'ସାଂସ୍କୃତିକ ମାର୍ଗ ମାନଚିତ୍ର',
  budgetSectionHeading: '୦୨. ସ୍ମାର୍ଟ ବଜେଟ୍ ଅପ୍ଟିମାଇଜର୍ (INR ଆକଳନ)',
  estimatedGroupTotalLabel: 'ଆନୁମାନିକ ମୋଟ ଖର୍ଚ୍ଚ',
  withinBudgetTitle: 'ଆପଣଙ୍କ ବଜେଟ୍ ମଧ୍ୟରେ ଅଛି:',
  exceedsBudgetTitle: 'ଲକ୍ଷ୍ୟ ବଜେଟ୍ ଠାରୁ ଅଧିକ:',
  budgetRowTransport: 'ପରିବହନ ଓ ସ୍ଥାନୀୟ ଯାତ୍ରା',
  budgetRowAccommodation: 'ରହିବା ବ୍ୟବସ୍ଥା',
  budgetRowFood: 'ଆଞ୍ଚଳିକ ଖାଦ୍ୟ',
  budgetRowMonuments: 'ସ୍ମାରକୀ ଓ ହସ୍ତଶିଳ୍ପ ଗ୍ରାମ',
  budgetRowContingency: '୬% ଜରୁରୀକାଳୀନ ପାଣ୍ଠି',
  itinerarySectionHeading: '୦୩. ଦିନୱାରୀ ଯାତ୍ରା ସୂଚୀ',
  dayPrefix: 'ଦିନ',
  morningExplorationLabel: 'ସକାଳ ଭ୍ରମଣ',
  afternoonImmersionLabel: 'ଅପରାହ୍ନ ସାଂସ୍କୃତିକ ଅନୁଭୂତି',
  eveningCraftCulinaryLabel: 'ସନ୍ଧ୍ୟା, ହସ୍ତଶିଳ୍ପ ଓ ଖାଦ୍ୟ',
  detectBalanceBtn: 'ଅଧିକ ଭିଡ଼ ସ୍ଥାନ ସନ୍ତୁଳିତ କରନ୍ତୁ',
  applyBalancedAlternativeBtn: 'ବିକଳ୍ପ ଯାତ୍ରାରେ ପ୍ରୟୋଗ କରନ୍ତୁ',
  loadPeakHubSampleBtn: 'ଅଧିକ ଭିଡ଼ କେନ୍ଦ୍ର ନମୁନା ଲୋଡ୍ କରନ୍ତୁ (ମାମଲ୍ଲପୁରମ୍, ଉଟି, କୋଡାଇକାନାଲ)',
  sustainabilityTitle: 'ସ୍ଥାୟୀତ୍ୱ ସ୍କୋର ଓ କାର୍ବନ ହିସାବ',
  compositeScoreLabel: 'ମୋଟ ସ୍ଥାୟୀତ୍ୱ ସ୍କୋର',
  transportFootprintLabel: 'ଆନୁମାନିକ କାର୍ବନ ନିର୍ଗମନ',
  localRetentionLabel: 'ସ୍ଥାନୀୟ ସମୁଦାୟଙ୍କୁ ମିଳୁଥିବା ଆୟ',
  copilotButtonLabel: 'AI ପର୍ଯ୍ୟଟନ ସହାୟକ',
  copilotSendBtn: 'ପଠାନ୍ତୁ',
  aboutTitle: 'TourX AI ପରିଚୟ, ପଦ୍ଧତି ଓ ୧୦-ଭାଷା ଅନୁବାଦ',
};

const ML_UI: UIStrings = {
  ...EN_UI,
  navOverview: 'അവലോകനം',
  navDestinations: 'കേന്ദ്രങ്ങൾ',
  navHeritage: 'പൈതൃക കഥകൾ',
  navPlanner: 'യാത്രാ പ്ലാനർ',
  navSustainability: 'സുസ്ഥിരതാ സ്കോർ',
  navAbout: 'വിവരണം & ഭാഷ',
  languageSelectorLabel: 'ഭാഷ',
  languageModalTitle: 'നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക (10 ഇന്ത്യൻ ഭാഷകൾ)',
  currentLanguageBadge: 'സജീവ ഭാഷ',
  ctaPlanJourney: 'യാത്ര ആസൂത്രണം ചെയ്യുക',
  ctaExploreTamilNadu: 'തമിഴ്‌നാട് പര്യവേക്ഷണം ചെയ്യുക',
  ctaDiscoverStory: 'ചരിത്രം അറിയുക',
  ctaTellMeTheStory: 'കഥ പറഞ്ഞുതരൂ',
  ctaSwapIn: 'മാറ്റി ഉൾപ്പെടുത്തുക',
  ctaSwappedIn: 'മാറ്റി ചേർത്തു',
  ctaReadMore: 'കൂടുതൽ വായിക്കുക',
  ctaExploreDestination: 'കേന്ദ്രം കാണുക',
  ctaAddStop: 'ചേർക്കുക',
  ctaInRoute: 'യാത്രയിലുണ്ട്',
  ctaSaveItinerary: 'യാത്ര സേവ് ചെയ്യുക',
  ctaResetFilters: 'ഫിൽട്ടറുകൾ പുനഃക്രമീകരിക്കുക',
  ctaClose: 'അടയ്ക്കുക',
  heroKicker: 'തമിഴ്‌നാട് സാംസ്കാരിക-ജൈവമണ്ഡല പൈതൃക വേദി',
  heroHeadline: 'തിരക്കുകൾക്കപ്പുറം തമിഴ്‌നാടിന്റെ സജീവ പൈതൃകം അനുഭവിക്കൂ.',
  heroSubheadline: 'സംഘകാല സാഹിത്യം, യുനെസ്കോ ചോള ക്ഷേത്രങ്ങൾ, കണ്ടൽക്കാടുകൾ, ജിഐ-ടാഗ് കൈത്തറി ഗ്രാമങ്ങൾ എന്നിവ കൃത്യമായ ബജറ്റ്-പരിസ്ഥിതി കണക്കുകളോടെ കണ്ടെത്താം.',
  explorerTitle: 'കേന്ദ്രങ്ങളുടെ പര്യവേക്ഷണവും ബാലൻസിംഗ് എഞ്ചിനും',
  tabAllDestinations: 'എല്ലാ കേന്ദ്രങ്ങളും',
  tabHiddenGems: 'മറഞ്ഞിരിക്കുന്ന രത്നങ്ങൾ',
  tabBalancingEngine: 'ബാലൻസിംഗ് എഞ്ചിൻ',
  searchPlaceholder: 'പട്ടണം, ജില്ല, കൈത്തറി അല്ലെങ്കിൽ ഭക്ഷണം തിരയുക...',
  filterAllCategories: 'എല്ലാ വിഭാഗങ്ങളും (5)',
  filterAllRegions: 'എല്ലാ തമിഴ്‌നാട് മേഖലകളും (5)',
  filterAnyDemand: 'ഏത് തിരക്ക് നിലയും',
  filterLowDemandOnly: 'കുറഞ്ഞ തിരക്കുള്ളവ',
  filterModerateDemand: 'മിതമായ തിരക്ക്',
  filterHighDemandHubs: 'കൂടുതൽ തിരക്കുള്ള കേന്ദ്രങ്ങൾ',
  demandLowLabel: 'കുറഞ്ഞ തിരക്ക്',
  demandModerateLabel: 'മിതമായ തിരക്ക്',
  demandHighLabel: 'കൂടുതൽ തിരക്കുള്ള കേന്ദ്രം',
  hiddenGemTag: 'മറഞ്ഞിരിക്കുന്ന രത്നം',
  discoverStoryHeading: 'തമിഴ്‌നാടിന്റെ സജീവ ചരിത്ര ഗാഥകൾ',
  timelineHeading: 'ആധികാരിക ചരിത്ര നാൾവഴി',
  storyModeConcise: 'സംക്ഷിപ്ത വിവരണം',
  storyModeFamily: 'കുടുംബ സൗഹൃദ കഥ',
  storyModeDetailed: 'വിശദമായ വാസ്തുവിദ്യയും ചരിത്രവും',
  aiGroundedBadge: 'Gemini AI · ആധികാരിക രേഖകളെ അടിസ്ഥാനമാക്കി',
  offlineCuratedBadge: 'ഓഫ്‌ലൈൻ പൈതൃക ശേഖരം',
  verificationNoticeLabel: 'ചരിത്രപരമായ സ്ഥിരീകരണ കുറിപ്പ്',
  plannerTitle: 'തമിഴ്‌നാട് യാത്രാ & ബജറ്റ് സ്റ്റുഡിയോ',
  tripParametersHeading: '01. യാത്രാ മുൻഗണനകൾ',
  startingGatewayLabel: 'പുറപ്പെടുന്ന നഗരം',
  durationDaysLabel: 'ദൈർഘ്യം (ദിവസങ്ങൾ)',
  travelersCountLabel: 'യാത്രക്കാരുടെ എണ്ണം',
  targetGroupBudgetLabel: 'ലക്ഷ്യമിടുന്ന ബജറ്റ് (INR)',
  transportModeLabel: 'ഗതാഗത രീതി',
  stayTierLabel: 'താമസ സൗകര്യം',
  generateAIItineraryBtn: 'Gemini AI യാത്രാ പ്ലാൻ തയ്യാറാക്കുക',
  savedItinerariesHeading: 'സേവ് ചെയ്ത യാത്രാ പ്ലാനുകൾ',
  routeMapHeading: 'സാംസ്കാരിക യാത്രാ ഭൂപടം',
  budgetSectionHeading: '02. സ്മാർട്ട് ബജറ്റ് ഒപ്റ്റിമൈസർ (INR മതിപ്പ്)',
  estimatedGroupTotalLabel: 'മൊത്തം പ്രതീക്ഷിക്കുന്ന ചെലവ്',
  withinBudgetTitle: 'നിങ്ങളുടെ ബജറ്റിനുള്ളിലാണ്:',
  exceedsBudgetTitle: 'ലക്ഷ്യമിട്ട ബജറ്റിനേക്കാൾ കൂടുതൽ:',
  budgetRowTransport: 'ഗതാഗത ചെലവുകൾ',
  budgetRowAccommodation: 'താമസ ചെലവ്',
  budgetRowFood: 'പ്രാദേശിക ഭക്ഷണവും വിഭവങ്ങളും',
  budgetRowMonuments: 'സ്മാരക പ്രവേശനവും കൈത്തറി ഗ്രാമങ്ങളും',
  budgetRowContingency: '6% കരുതൽ തുക',
  itinerarySectionHeading: '03. ദിവസേനയുള്ള യാത്രാ ക്രമം',
  dayPrefix: 'ദിവസം',
  morningExplorationLabel: 'രാവിലെയുള്ള സന്ദർശനം',
  afternoonImmersionLabel: 'ഉച്ചതിരിഞ്ഞുള്ള സാംസ്കാരിക അനുഭവം',
  eveningCraftCulinaryLabel: 'വൈകുന്നേരം, കൈത്തറി & ഭക്ഷണം',
  detectBalanceBtn: 'കൂടുതൽ തിരക്കുള്ള സ്റ്റോപ്പുകൾ ബാലൻസ് ചെയ്യുക',
  applyBalancedAlternativeBtn: 'ബദൽ യാത്രയിൽ ഉൾപ്പെടുത്തുക',
  loadPeakHubSampleBtn: 'തിരക്കുള്ള കേന്ദ്രങ്ങളുടെ മാതൃക ലോഡ് ചെയ്യുക (മാമല്ലപുരം, ഊട്ടി, കൊടൈക്കനാൽ)',
  sustainabilityTitle: 'സുസ്ഥിരതാ സ്കോറും കാർബൺ കണക്കുകളും',
  compositeScoreLabel: 'മൊത്തം സുസ്ഥിരതാ സ്കോർ',
  transportFootprintLabel: 'പ്രതീക്ഷിക്കുന്ന കാർബൺ ബഹിർഗമനം',
  localRetentionLabel: 'പ്രാദേശിക സമൂഹത്തിന് ലഭിക്കുന്ന വരുമാനം',
  copilotButtonLabel: 'AI ടൂറിസം സഹായി',
  copilotSendBtn: 'അയയ്ക്കുക',
  aboutTitle: 'TourX AI വിവരണം, രീതിശാസ്ത്രം & 10-ഭാഷാ സംവിധാനം',
};

export const UI_TRANSLATIONS: Record<SupportedLanguageCode, UIStrings> = {
  ta: TA_UI,
  hi: HI_UI,
  bn: BN_UI,
  mr: MR_UI,
  te: TE_UI,
  gu: GU_UI,
  ur: UR_UI,
  kn: KN_UI,
  or: OR_UI,
  ml: ML_UI,
  en: EN_UI,
};

export function getTranslation(lang: SupportedLanguageCode): UIStrings {
  return UI_TRANSLATIONS[lang] || TA_UI;
}

/**
 * Localizes domain enums (Category, Region, Demand, Transport, Stay Tier)
 * across all 10 Indian languages + English so no English enum badges leak.
 */
export function localizeCategory(
  cat: DestinationCategory,
  lang: SupportedLanguageCode
): string {
  const map: Record<DestinationCategory, Partial<Record<SupportedLanguageCode, string>>> = {
    [DestinationCategory.HERITAGE]: {
      ta: 'மரபு & கட்டடக்கலை',
      hi: 'विरासत और वास्तुकला',
      bn: 'ঐতিহ্য ও স্থাপত্য',
      mr: 'वारसा आणि स्थापत्य',
      te: 'వారసత్వం & శిల్పకళ',
      gu: 'વારસો અને સ્થાપત્ય',
      ur: 'ورثہ اور فن تعمیر',
      kn: 'ಪರಂಪರೆ ಮತ್ತು ವಾಸ್ತುಶಿಲ್ಪ',
      or: 'ଐତିହ୍ୟ ଓ ସ୍ଥାପତ୍ୟ',
      ml: 'പൈതൃകവും വാസ്തുവിദ്യയും',
    },
    [DestinationCategory.HILL_FOREST]: {
      ta: 'மலை & வனச்சூழல்',
      hi: 'पहाड़ और वन',
      bn: 'পাহাড় ও অরণ্য',
      mr: 'डोंगर आणि वने',
      te: 'కొండలు & అడవులు',
      gu: 'પર્વત અને વન',
      ur: 'پہاڑ اور جنگلات',
      kn: 'ಬೆಟ್ಟ ಮತ್ತು ಅರಣ್ಯ',
      or: 'ପାହାଡ଼ ଓ ଜଙ୍ଗଲ',
      ml: 'മലനിരകളും വനവും',
    },
    [DestinationCategory.RURAL_CRAFT]: {
      ta: 'கிராமப்புறம் & வாழும் கைவினை',
      hi: 'ग्रामीण और जीवंत शिल्प',
      bn: 'গ্রামীণ ও কারুশিল্প',
      mr: 'ग्रामीण आणि हस्तकला',
      te: 'గ్రామీణ & చేతివృత్తులు',
      gu: 'ગ્રામીણ અને હસ્તકલા',
      ur: 'دیہی اور زندہ دستکاری',
      kn: 'ಗ್ರಾಮೀಣ ಮತ್ತು ಕರಕುಶಲ',
      or: 'ଗ୍ରାମୀଣ ଓ ହସ୍ତଶିଳ୍ପ',
      ml: 'ഗ്രാമീണ കൈത്തറി കലകൾ',
    },
    [DestinationCategory.COASTAL_BACKWATER]: {
      ta: 'கடற்கரை & உப்பங்கழி',
      hi: 'तटीय और बैकवाटर',
      bn: 'উপকূল ও ব্যাকওয়াটার',
      mr: 'किनारपट्टी आणि खाडी',
      te: 'తీరప్రాంతం & బ్యాక్ వాటర్స్',
      gu: 'દરિયાકાંઠો અને બેકવોટર',
      ur: 'ساحلی اور بیک واٹر',
      kn: 'ಕರಾವಳಿ ಮತ್ತು ಹಿನ್ನೀರು',
      or: 'ଉପକୂଳ ଓ ହ୍ରଦ',
      ml: 'തീരദേശവും കായലും',
    },
    [DestinationCategory.CULINARY_CULTURE]: {
      ta: 'உணவு & பண்பாட்டு மரபு',
      hi: 'पाक कला और संस्कृति',
      bn: 'রন্ধনশৈলী ও সংস্কৃতি',
      mr: 'खाद्यसंस्कृती आणि परंपरा',
      te: 'ఆహారం & సంస్కృతి',
      gu: 'વાનગી અને સંસ્કૃતિ',
      ur: 'کھانے اور ثقافت',
      kn: 'ಆಹಾರ ಮತ್ತು ಸಂಸ್ಕೃತಿ',
      or: 'ଖାଦ୍ୟ ଓ ସଂସ୍କୃତି',
      ml: 'ഭക്ഷണവും സംസ്കാരവും',
    },
  };
  return map[cat]?.[lang] || cat;
}

export function localizeDemandLevel(
  level: DemandIndicator,
  lang: SupportedLanguageCode
): string {
  const t = getTranslation(lang);
  if (level === 'Low') return t.demandLowLabel;
  if (level === 'Moderate') return t.demandModerateLabel;
  return t.demandHighLabel;
}

export function localizeTransportMode(
  mode: TransportMode,
  lang: SupportedLanguageCode
): string {
  const map: Record<TransportMode, Partial<Record<SupportedLanguageCode, string>>> = {
    rail_bus: {
      en: 'Rail & Public Bus',
      ta: 'தெற்கு ரயில்வே & அரசுப் பேருந்து (TNSTC)',
      hi: 'दक्षिणी रेलवे और सरकारी बस (TNSTC)',
      bn: 'দক্ষিণ রেলওয়ে ও সরকারি বাস',
      mr: 'दक्षिण रेल्वे आणि सरकारी बस',
      te: 'దక్షిణ రైల్వే & ప్రభుత్వ బస్సు',
      gu: 'દક્ષિણ રેલવે અને સરકારી બસ',
      ur: 'سدرن ریلوے اور سرکاری بس',
      kn: 'ದಕ್ಷಿಣ ರೈಲ್ವೆ ಮತ್ತು ಸರ್ಕಾರಿ ಬಸ್',
      or: 'ଦକ୍ଷିଣ ରେଳବାଇ ଓ ସରକାରୀ ବସ୍',
      ml: 'ദക്ഷിണ റെയിൽവേ & സർക്കാർ ബസ്',
    },
    ev_train_hybrid: {
      en: 'Rail + EV Hybrid',
      ta: 'ரயில் + மின்சார வண்டி (EV) கூட்டுப் பயணம்',
      hi: 'एक्सप्रेस रेल + साझा EV कैब हाइब्रिड',
      bn: 'রেল + শেয়ার্ড EV ক্যাব হাইব্রিড',
      mr: 'रेल्वे + शेअर्ड EV कॅब हायब्रिड',
      te: 'రైలు + షేర్డ్ EV క్యాబ్ హైబ్రిడ్',
      gu: 'રેલ + શેર્ડ EV કેબ હાઇબ્રિડ',
      ur: 'ریل اور الیکٹرک کیب ہائبرڈ',
      kn: 'ರೈಲು + ಶೇರ್ಡ್ EV ಕ್ಯಾಬ್ ಹೈಬ್ರಿಡ್',
      or: 'ରେଳ + EV କ୍ୟାବ୍ ହାଇବ୍ରିଡ୍',
      ml: 'റെയിൽ + ഇലക്ട്രിക് ക്യാബ് ഹൈബ്രിഡ്',
    },
    private_sedan: {
      en: 'Private AC Sedan',
      ta: 'தனி ஏசி செடான் கார் (AC Sedan)',
      hi: 'निजी एसी सेडान कैब',
      bn: 'প্রাইভেট এসি সেডান ক্যাব',
      mr: 'खाजगी एसी सेडान कॅब',
      te: 'ప్రైవేట్ ఏసీ సెడాన్ క్యాబ్',
      gu: 'પ્રાઇવેટ એસી સેડાન કેબ',
      ur: 'نجی اے سی سیڈان کار',
      kn: 'ಖಾಸಗಿ ಎಸಿ ಸೆಡಾನ್ ಕ್ಯಾಬ್',
      or: 'ଘରୋଇ ଏସି ସେଡାନ୍ କାର',
      ml: 'പ്രൈവറ്റ് എസി സെഡാൻ ക്യാബ്',
    },
    suv_self_drive: {
      en: 'Dedicated SUV',
      ta: 'தனி பெரிய கார் (SUV)',
      hi: 'समर्पित एसयूवी (SUV)',
      bn: 'ডেডিকেটেড এসইউভি (SUV)',
      mr: 'समर्पित एसयूव्ही (SUV)',
      te: 'ప్రత్యేక ఎస్‌యూవీ (SUV)',
      gu: 'સમર્પિત એસયુવી (SUV)',
      ur: 'مخصوص ایس یو وی (SUV)',
      kn: 'ಪ್ರತ್ಯೇಕ ಎಸ್‌ಯುವಿ (SUV)',
      or: 'ସ୍ୱତନ୍ତ୍ର ଏସ୍‌ୟୁଭି (SUV)',
      ml: 'പ്രത്യേക എസ്‌യുവി (SUV)',
    },
  };
  return map[mode]?.[lang] || mode;
}

export function localizeStayTier(
  tier: StayTier,
  lang: SupportedLanguageCode
): string {
  const map: Record<StayTier, Partial<Record<SupportedLanguageCode, string>>> = {
    homestay_eco: {
      en: 'Homestay & Eco-Lodge',
      ta: 'பாரம்பரிய இல்லத் தங்குமிடம் & சூழல் முகாம்',
      hi: 'सामुदायिक होमस्टे और इको-लॉज',
      bn: 'কমিউনিটি হোমস্টে ও ইকো-লজ',
      mr: 'स्थानिक होमस्टे आणि इको-लॉज',
      te: 'కమ్యూనిటీ హోమ్‌స్టే & ఎకో-లాడ్జ్',
      gu: 'કોમ્યુનિટી હોમસ્ટે અને ઇકો-લોજ',
      ur: 'مقامی ہوم اسٹے اور ایکو لاج',
      kn: 'ಸಮುದಾಯ ಹೋಮ್‌ಸ್ಟೇ ಮತ್ತು ಇಕೋ-ಲಾಜ್',
      or: 'କମ୍ୟୁନିଟି ହୋମଷ୍ଟେ ଓ ଇକୋ-ଲଜ୍',
      ml: 'കമ്മ്യൂണിറ്റി ഹോംസ്റ്റേ & ഇക്കോ-ലോഡ്ജ്',
    },
    comfort_hotel: {
      en: '3-Star Comfort',
      ta: '3-நட்சத்திர வசதியான விடுதி',
      hi: '3-स्टार कम्फर्ट होटल',
      bn: '৩-তারকা কমফোর্ট হোটেল',
      mr: '३-स्टार कम्फर्ट हॉटेल',
      te: '3-స్టార్ కంఫర్ట్ హోటల్',
      gu: '૩-સ્ટાર કમ્ફર્ટ હોટેલ',
      ur: '3-اسٹار آرام دہ ہوٹل',
      kn: '3-ಸ್ಟಾರ್ ಕಂಫರ್ಟ್ ಹೋಟೆಲ್',
      or: '୩-ଷ୍ଟାର୍ କମ୍ଫର୍ଟ ହୋଟେଲ୍',
      ml: '3-സ്റ്റാർ കംഫർട്ട് ഹോട്ടൽ',
    },
    heritage_boutique: {
      en: 'Heritage Boutique',
      ta: 'பாரம்பரிய மாளிகை & அரண்மனை விடுதி',
      hi: 'हेरिटेज हवेली और बुटीक पैलेस',
      bn: 'হেরিটেজ ম্যানসন ও বুটিক প্যালেস',
      mr: 'हेरिटेज वाडा आणि बुटीक पॅलेस',
      te: 'హెరిటేజ్ భవనం & బోటిక్ ప్యాలెస్',
      gu: 'હેરિટેજ હવેલી અને બુટિક પેલેસ',
      ur: 'تاریخی حویلی اور بوٹیک پیلس',
      kn: 'ಪರಂಪರೆಯ ಭವನ ಮತ್ತು ಬುಟೀಕ್ ಪ್ಯಾಲೇಸ್',
      or: 'ହେରିଟେଜ୍ ପ୍ରାସାଦ ଓ ବୁଟିକ୍ ହୋଟେଲ୍',
      ml: 'ഹെറിറ്റേജ് മാൻഷൻ & ബോട്ടിക് പാലസ്',
    },
  };
  return map[tier]?.[lang] || tier;
}
