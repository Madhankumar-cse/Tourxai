export enum DestinationCategory {
  HERITAGE = 'Heritage & Architecture',
  HILL_FOREST = 'Hill & Forest',
  RURAL_CRAFT = 'Rural & Living Craft',
  COASTAL_BACKWATER = 'Coastal & Backwater',
  CULINARY_CULTURE = 'Culinary & Cultural',
}

export enum RegionZone {
  NORTH_COROMANDEL = 'Northern Coromandel',
  CAUVERY_DELTA = 'Cauvery Delta & Chola Heartland',
  NILGIRIS_KONGU = 'Kongu & Nilgiri Biosphere',
  PANDYA_SOUTH = 'Pandya Heartland & Chettinad',
  GULF_MANNAR = 'Southern Coast & Gulf of Mannar',
}

export type DemandIndicator = 'High' | 'Moderate' | 'Low';

export type TransportMode =
  | 'rail_bus'
  | 'ev_train_hybrid'
  | 'private_sedan'
  | 'suv_self_drive';

export type StayTier = 'homestay_eco' | 'comfort_hotel' | 'heritage_boutique';

export type StartingCity =
  | 'Chennai'
  | 'Coimbatore'
  | 'Madurai'
  | 'Tiruchirappalli'
  | 'Bengaluru'
  | 'Kochi';

export interface VerifiedSource {
  title: string;
  url: string;
  type: 'Official Tourism Portal' | 'UNESCO / ASI Record' | 'District Gazetteer';
}

export interface Destination {
  id: string;
  name: string;
  tamilName: string;
  district: string;
  region: RegionZone;
  category: DestinationCategory;
  isHiddenGem: boolean;
  /**
   * Curated historical seasonal demand indicator (NOT a live crowd sensor).
   */
  typicalDemandLevel: DemandIndicator;
  demandContextNote: string;
  /**
   * IDs of high-demand destinations this place serves as a balanced alternative for,
   * OR IDs of lower-demand alternatives if this is a high-demand destination.
   */
  balancedAlternativeIds: string[];
  balancingRationale: string;
  shortTagline: string;
  description: string;
  architecturalOrEcologicalFact: string;
  estimatedVisitHours: number;
  recommendedDays: number;
  bestSeason: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  /**
   * Planning estimates per person per day in INR (excluding intercity transit).
   */
  estimatedDailyCostINR: {
    homestay_eco: number;
    comfort_hotel: number;
    heritage_boutique: number;
  };
  entryFeeEstimateINR: number;
  localCraftOrFood: string;
  nearestRailhead: string;
  sustainabilityFactors: {
    publicTransitAccess: 'High' | 'Moderate' | 'Limited';
    communityBenefitScore: number; // 1 to 10 documented scale
    ecoSensitivity: 'High (Biosphere/Wetland)' | 'Moderate (Heritage Zone)' | 'Standard';
    greenTravelTip: string;
  };
  verifiedSources: VerifiedSource[];
  imageUrl: string;
  imageAlt: string;
  photoAttribution?: PhotoAttribution;
}

export interface PhotoAttribution {
  author: string;
  license: string;
  licenseUrl: string;
  sourcePageUrl: string;
  isAuthenticPhotograph: boolean;
}

export type AccessibilityPreference =
  | 'standard'
  | 'low_walking'
  | 'step_free_priority';

export interface BalancingSwapRecord {
  originalHighDemandId: string;
  originalHighDemandName: string;
  selectedAlternativeId: string;
  selectedAlternativeName: string;
  rationale: string;
}

export interface TripPreferences {
  startingCity: StartingCity;
  durationDays: number;
  travelersCount: number;
  totalBudgetINR: number;
  transportMode: TransportMode;
  stayTier: StayTier;
  selectedCategories: DestinationCategory[];
  prioritizeHiddenGems: boolean;
  enableDynamicBalancing: boolean;
  pacePreference: 'relaxed' | 'balanced' | 'immersive';
  accessibilityPreference?: AccessibilityPreference;
  preserveManualStopOrder?: boolean;
  selectedDestinationIds?: string[];
  appliedBalancingRecords?: BalancingSwapRecord[];
  customNotes?: string;
}

export interface ItineraryDayStop {
  destinationId: string;
  destinationName: string;
  district: string;
  category: DestinationCategory;
  isHiddenGem: boolean;
  typicalDemandLevel: DemandIndicator;
  morningActivity: string;
  afternoonActivity: string;
  eveningAndCulinary: string;
  localArtisanHighlight: string;
  legDistanceKm: number;
  estimatedDayCostPerPersonINR: number;
  selectionReason?: string;
  replacedHighDemandId?: string;
  replacedHighDemandName?: string;
}

export interface BudgetBreakdown {
  isEstimate: true;
  methodologyNote: string;
  travelersCount: number;
  durationDays: number;
  totalRouteKm: number;
  transportTotalINR: number;
  accommodationTotalINR: number;
  foodAndCulinaryTotalINR: number;
  monumentsAndGuidesTotalINR: number;
  contingencyBufferINR: number;
  grandTotalINR: number;
  perPersonTotalINR: number;
  userTargetBudgetINR: number;
  budgetVarianceINR: number; // positive means under budget, negative means over budget
  isWithinBudget: boolean;
  optimizationSuggestions: {
    id: string;
    label: string;
    estimatedSavingsINR: number;
    actionType: 'switch_transport' | 'switch_stay' | 'swap_hidden_gem';
    newTransportMode?: TransportMode;
    newStayTier?: StayTier;
  }[];
}

export interface SustainabilityBreakdown {
  totalScore: number; // 0 to 100
  ratingLabel: 'Exemplary Low-Impact' | 'Responsible Balanced' | 'Moderate Footprint' | 'High Carbon Intensity';
  pillars: {
    transportCarbonScore: number; // max 35
    transportMax: 35;
    decongestionScore: number; // max 25
    decongestionMax: 25;
    localEconomyScore: number; // max 25
    localEconomyMax: 25;
    paceEfficiencyScore: number; // max 15
    paceEfficiencyMax: 15;
  };
  metrics: {
    estimatedTotalCO2Kg: number;
    EstimatedCO2PerPersonPerDayKg: number;
    baselineSUVCO2Kg: number;
    co2SavedVsBaselineKg: number;
    hiddenGemsRatioPercent: number;
    lowOrModerateDemandRatioPercent: number;
    estimatedLocalArtisanSpendINR: number;
    averageKmPerDay: number;
  };
  documentedFormulas: string[];
  actionableUpgrades: {
    label: string;
    scoreGain: number;
    co2SavedKg: number;
    actionType: 'switch_rail_bus' | 'switch_ev_hybrid' | 'switch_homestay' | 'prioritize_gems';
  }[];
}

export interface GeneratedItinerary {
  id: string;
  title: string;
  subtitle: string;
  createdAt: string;
  generationSource: 'gemini-ai-grounded' | 'deterministic-engine';
  aiNarrativeSummary: string;
  culturalEtiquetteTips: string[];
  preferences: TripPreferences;
  days: ItineraryDayStop[];
  budget: BudgetBreakdown;
  sustainability: SustainabilityBreakdown;
  balancingSwapsApplied: {
    originalHighDemandName: string;
    selectedAlternativeName: string;
    rationale: string;
  }[];
}

export interface BalancingRecommendation {
  highDemandDestination: Destination;
  alternativeDestination: Destination;
  suitabilityScore: number; // 0-100 deterministic score
  distanceBetweenKm: number;
  costDifferencePercent: number;
  sharedThemes: string[];
  decongestionBenefit: string;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sourceLabel?: string;
  suggestedItineraryAction?: {
    label: string;
    description: string;
    swapDestinationId?: string;
    setTransportMode?: TransportMode;
    setStayTier?: StayTier;
  };
}

export type WeatherConditionKind =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy_rain'
  | 'thunderstorm'
  | 'extreme_heat'
  | 'high_wind';

export interface CurrentWeatherMetrics {
  temperatureC: number;
  feelsLikeC: number;
  humidityPercent: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  precipitationMm: number;
  rainMm: number;
  cloudCoverPercent: number;
  precipitationProbabilityPercent: number;
  weatherCode: number;
  conditionKind: WeatherConditionKind;
  conditionLabel: string;
  isDay: boolean;
  sunriseIso: string;
  sunsetIso: string;
  observedAtIso: string;
}

export interface DailyForecastPoint {
  date: string;
  weatherCode: number;
  conditionKind: WeatherConditionKind;
  conditionLabel: string;
  tempMaxC: number;
  tempMinC: number;
  precipitationSumMm: number;
  rainProbabilityMaxPercent: number;
  windSpeedMaxKmh: number;
  windGustsMaxKmh: number;
  sunriseIso: string;
  sunsetIso: string;
}

export interface WeatherAlertItem {
  id: string;
  severity: 'advisory' | 'warning' | 'severe';
  category:
    | 'heavy_rain'
    | 'thunderstorm'
    | 'strong_wind'
    | 'extreme_heat'
    | 'disruption'
    | 'fog';
  title: string;
  description: string;
  authority: string;
  isOfficialBulletin: boolean;
  issuedAtIso: string;
  sourceUrl?: string;
  affectedDistricts: string[];
  affectedDestinationIds: string[];
}

export interface WeatherAlternativeSuggestion {
  destinationId: string;
  destinationName: string;
  district: string;
  reason: string;
  temperatureC: number;
  conditionLabel: string;
  distanceKm: number;
}

export interface WeatherTravelAssessment {
  status: 'favorable' | 'caution' | 'advisory';
  summary: string;
  concerns: string[];
  recommendedActivities: string[];
  fallbackActivities: string[];
  suggestedAlternatives: WeatherAlternativeSuggestion[];
}

export interface DestinationWeatherReport {
  destinationId: string;
  destinationName: string;
  district: string;
  elevationMeters: number | null;
  providerName: 'Open-Meteo Forecast API';
  providerUrl: string;
  fetchedAtIso: string;
  isCached: boolean;
  current: CurrentWeatherMetrics;
  dailyForecast: DailyForecastPoint[];
  alerts: WeatherAlertItem[];
  travelAssessment: WeatherTravelAssessment;
}

export interface WeatherBatchResponse {
  providerName: 'Open-Meteo Forecast API';
  providerUrl: string;
  alertsAuthority: string;
  alertsFeedStatus: 'live' | 'unavailable';
  alertsFeedNote: string;
  fetchedAtIso: string;
  cacheTtlSeconds: number;
  isCached: boolean;
  reportsByDestId: Record<string, DestinationWeatherReport>;
  officialAlerts: WeatherAlertItem[];
}

export type VoiceAssistantState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export type VoiceIntentKind =
  | 'plan_trip'
  | 'find_hidden_gems'
  | 'reduce_budget'
  | 'balance_crowds'
  | 'add_destination'
  | 'heritage_story'
  | 'weather_check'
  | 'general_qa';

export interface VoiceProposedItineraryMutation {
  summary: string;
  durationDays?: number;
  startingCity?: StartingCity;
  addDestinationIds?: string[];
  replaceStop?: {
    oldId: string;
    newId: string;
  };
  setDestinationIds?: string[];
  setTransportMode?: TransportMode;
  setStayTier?: StayTier;
  prioritizeHiddenGems?: boolean;
  targetPage?: 'planner' | 'destinations' | 'map' | 'weather' | 'heritage';
}

export interface VoiceCommandResponse {
  transcriptUsed: string;
  detectedLanguageNote: string;
  intent: VoiceIntentKind;
  spokenReply: string;
  displayAnswer: string;
  sourceMode: 'gemini-ai' | 'deterministic-fallback';
  weatherNote?: string;
  referencedDestinationIds: string[];
  proposedMutation?: VoiceProposedItineraryMutation;
}

export interface VoiceConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  inputMode: 'voice' | 'text';
  timestamp: string;
  intent?: VoiceIntentKind;
  sourceMode?: 'gemini-ai' | 'deterministic-fallback';
  weatherNote?: string;
  referencedDestinationIds?: string[];
  proposedMutation?: VoiceProposedItineraryMutation;
  mutationStatus?: 'pending' | 'applied' | 'cancelled';
}

export type OfflinePackStatus =
  | 'not_downloaded'
  | 'downloading'
  | 'paused_interrupted'
  | 'downloaded'
  | 'update_available'
  | 'error';

export interface OfflineDestinationPack {
  destinationId: string;
  packVersion: number;
  status: OfflinePackStatus;
  progressPercent: number;
  downloadedAtIso?: string;
  lastVerifiedAtIso?: string;
  photoCached: boolean;
  photoBytes: number;
  photoChecksumSha256?: string;
  mapTerrainCached: boolean;
  mapTilePackBytes: number;
  /** 17x17 local elevation terrain patch (in world units) around destination */
  terrainPatchGrid: number[][];
  terrainBoundingBox?: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
  heritageIncluded: boolean;
  totalBytes: number;
  destinationSnapshot: Destination;
  heritageStorySummary?: string;
  heritageTimeline?: {
    periodOrYear: string;
    title: string;
    description: string;
  }[];
  errorMessage?: string;
}

export interface OfflineSyncQueueItem {
  id: string;
  entityType: 'itinerary_save' | 'itinerary_delete';
  itineraryId: string;
  payload?: GeneratedItinerary;
  baseServerUpdatedAt?: string;
  queuedAtIso: string;
  retryCount: number;
  syncState: 'pending' | 'syncing' | 'conflict' | 'synced';
  lastError?: string;
}

export type ItinerarySyncStatus =
  | 'synced'
  | 'pending_upload'
  | 'local_only'
  | 'conflict';

export interface OfflineItineraryRecord extends GeneratedItinerary {
  syncStatus?: ItinerarySyncStatus;
  localUpdatedAtIso?: string;
  serverUpdatedAtIso?: string;
}

export interface OfflineEmergencyContact {
  id: string;
  serviceName: string;
  number: string;
  scope: string;
  category: 'emergency' | 'medical' | 'police' | 'disaster' | 'tourism' | 'rail';
  verifiedSource: string;
}

export interface OfflineSafetyPlaybook {
  id: string;
  title: string;
  applicableRegions: string[];
  instructions: string[];
}

export interface OfflineEmergencyDossier {
  version: number;
  lastUpdatedIso: string;
  connectivityDisclaimer: string;
  contacts: OfflineEmergencyContact[];
  playbooks: OfflineSafetyPlaybook[];
}

export interface OfflineStorageSummary {
  downloadedCount: number;
  totalDestinations: number;
  totalOfflineBytes: number;
  photoBytes: number;
  mapTerrainBytes: number;
  knowledgeBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
}

export interface OfflineKnowledgeAnswer {
  found: boolean;
  isOfflineLocalOnly: true;
  sourceBadge: string;
  matchedDestinationId?: string;
  matchedDestinationName?: string;
  answerText: string;
  missingDownloadId?: string;
}

// =============================================================================
// 3D TOURIST SAFETY INTELLIGENCE TYPES
// =============================================================================

export type SafetyHelpCategory =
  | 'hospital'
  | 'police'
  | 'pharmacy'
  | 'fire_rescue';

export type SafetySourceStatus =
  | 'verified_live'
  | 'cached_offline'
  | 'official_directory'
  | 'unavailable';

export interface VerifiedHelpPoint {
  id: string;
  name: string;
  category: SafetyHelpCategory;
  coordinates: {
    lat: number;
    lng: number;
  };
  address?: string;
  phone?: string;
  openingHours?: string;
  emergencyCapable?: boolean;
  sourceName: string;
  sourceUrl?: string;
  lastVerifiedIso: string;
  /** Only populated when computed against an active reference coordinate */
  distanceKm?: number;
}

export interface NearbyHelpApiResponse {
  status: SafetySourceStatus;
  providerName: string;
  providerUrl: string;
  queryCenter: {
    lat: number;
    lng: number;
    label: string;
  };
  radiusMeters: number;
  fetchedAtIso: string;
  isCached: boolean;
  note: string;
  helpPoints: VerifiedHelpPoint[];
}

export interface TrustedContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  notes?: string;
  addedAtIso: string;
}

export type LocationPermissionStatus =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unavailable';

export interface VerifiedUserLocation {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  capturedAtIso: string;
}

export interface LocationShareSession {
  active: boolean;
  startedAtIso?: string;
  expiresAtIso?: string;
  sharedWithContactIds: string[];
  includeLiveCoordinates: boolean;
  includeActiveItinerary: boolean;
  lastShareMessage?: string;
}

export interface TransparentSafetyIndicator {
  id: string;
  label: string;
  status: 'verified_clear' | 'caution' | 'advisory' | 'unavailable';
  valueDisplay: string;
  calculationExplanation: string;
  sourceName: string;
  lastUpdatedIso?: string;
}

// =============================================================================
// 3D LOCAL BUSINESS & ARTISAN DISCOVERY TYPES
// =============================================================================

export type MarketplaceCategory =
  | 'artisan_paintings'
  | 'textile_jasmine'
  | 'chettinad_handicrafts'
  | 'silk_weaving'
  | 'pottery_crafts'
  | 'gi_products'
  | 'regional_food'
  | 'homestay'
  | 'cultural_experience';

export type MarketplaceGroup = 'artisan' | 'food' | 'homestay' | 'experience';

export type MarketplaceVerificationStatus =
  | 'verified_official_registry'
  | 'verified_osm_live'
  | 'unverified_community';

export interface LocalBusinessListing {
  id: string;
  name: string;
  tamilName?: string;
  group: MarketplaceGroup;
  category: MarketplaceCategory;
  district: string;
  destinationId?: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  description: string;
  specialties: string[];
  giRegistrationTag?: string;
  imageUrl: string;
  imageAlt: string;
  photoAttribution?: PhotoAttribution;
  address?: string;
  contactPhone?: string;
  websiteUrl?: string;
  openingHours?: string;
  verificationStatus: MarketplaceVerificationStatus;
  verificationLabel: string;
  sourceName: string;
  sourceUrl?: string;
  lastUpdatedIso: string;
  distanceKm?: number;
}

export interface MarketplaceDiscoverResponse {
  status: 'verified_live' | 'cached_offline' | 'unavailable';
  providerName: string;
  providerUrl: string;
  queryCenter: {
    lat: number;
    lng: number;
    label: string;
  };
  radiusMeters: number;
  fetchedAtIso: string;
  isCached: boolean;
  note: string;
  osmListings: LocalBusinessListing[];
}

export interface LocalEconomySpendingInput {
  dailyPerPersonINR: number;
  travelersCount: number;
  durationDays: number;
  stayTier: StayTier;
  artisanSpendSharePercent: number;
}

export interface LocalEconomyReport {
  verifiedOfficialCount: number;
  verifiedOsmLiveCount: number;
  totalVerifiedCount: number;
  unverifiedCount: number;
  artisanCount: number;
  foodCount: number;
  homestayCount: number;
  experienceCount: number;
  giTaggedCount: number;
  estimatedContribution: {
    grossTripSpendINR: number;
    retainedLocalEconomyINR: number;
    estimatedArtisanAndFoodINR: number;
    stayRetentionMultiplier: number;
    stayTierLabel: string;
    methodologyNote: string;
  } | null;
}

// =============================================================================
// AI HERITAGE RECOGNITION & 3D AR TYPES
// =============================================================================

export type HeritageRecognitionConfidenceTier =
  | 'high'
  | 'moderate'
  | 'low'
  | 'unknown';

export type CameraPermissionState =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unavailable';

export type ArCapabilityMode =
  | 'webxr_immersive_ar'
  | 'camera_overlay_fallback'
  | '3d_studio_only';

export interface ArCompatibilityReport {
  mode: ArCapabilityMode;
  webXrSupported: boolean;
  cameraSupported: boolean;
  webGlSupported: boolean;
  statusLabel: string;
  explanation: string;
}

export interface HeritageRecognitionResult {
  isTamilNaduHeritage: boolean;
  confidenceTier: HeritageRecognitionConfidenceTier;
  confidenceScore: number;
  matchedDestinationId: string | null;
  monumentName: string;
  tamilName?: string;
  district?: string;
  dynastyAndPeriod?: string;
  visualCues: string[];
  architecturalSummary: string;
  uncertaintyNote: string;
  verifiedSources: { title: string; url: string }[];
  modelName: string;
  recognizedAtIso: string;
  isOfflineFallback?: boolean;
}

export interface HeritageRecognitionSnapshot {
  id: string;
  result: HeritageRecognitionResult;
  sourceKind: 'camera' | 'upload' | 'reference';
  savedAtIso: string;
}

export type HeritageMonumentModelKey =
  | 'thanjavur_vimana'
  | 'mamallapuram_shore'
  | 'madurai_gopuram'
  | 'gangaikonda_vimana'
  | 'gingee_citadel'
  | 'kanyakumari_rock'
  | 'chettinad_mansion'
  | 'dravidian_mandapam';

export interface Heritage3DMonumentSpec {
  modelKey: HeritageMonumentModelKey;
  destinationId: string;
  monumentTitle: string;
  dynasty: string;
  era: string;
  primaryMaterial: string;
  architecturalNote: string;
  reconstructionNotice: string;
}

