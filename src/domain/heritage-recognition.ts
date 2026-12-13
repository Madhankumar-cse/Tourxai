import { HERITAGE_STORIES } from '../data/heritageStories';
import { TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import {
  ArCompatibilityReport,
  Destination,
  Heritage3DMonumentSpec,
  HeritageMonumentModelKey,
  HeritageRecognitionConfidenceTier,
  HeritageRecognitionResult,
  HeritageRecognitionSnapshot,
} from '../types/tourism';
import { SupportedLanguageCode } from '../i18n/translations';
import { AI_MODELS } from '../config/aiModels';

export const HIGH_CONFIDENCE_THRESHOLD = 0.85;
export const CALIBRATED_CONFIDENCE_THRESHOLD = 0.70;
export const LOW_CONFIDENCE_FLOOR = 0.40;
export const MAX_HERITAGE_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
export const ALLOWED_HERITAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const RECONSTRUCTION_DISCLAIMER =
  'Interactive Procedural 3D Architectural Reconstruction (Not an ASI Photogrammetric Scan)';

const RECOGNITION_CACHE_STORAGE_KEY = 'tourx_heritage_recognitions_v1';

export interface ImageValidationResult {
  valid: boolean;
  reason?: string;
  httpStatus?: number;
  cleanBase64?: string;
  normalizedMimeType?: string;
  estimatedBytes?: number;
}

/**
 * Validates incoming image MIME type, base64 integrity, and size limit.
 * Prevents oversized or unsupported payloads from reaching server or Gemini Vision.
 */
export function validateUploadedImagePayload(
  mimeType: string | undefined,
  rawBase64: string | undefined,
  maxBytes: number = MAX_HERITAGE_IMAGE_BYTES
): ImageValidationResult {
  if (!mimeType || typeof mimeType !== 'string') {
    return {
      valid: false,
      httpStatus: 400,
      reason: 'Image MIME type is required (supported: JPEG, PNG, WebP).',
    };
  }

  const normalizedMime = mimeType.toLowerCase().split(';')[0].trim();
  const effectiveMime = normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime;

  if (
    !(ALLOWED_HERITAGE_MIME_TYPES as readonly string[]).includes(effectiveMime)
  ) {
    return {
      valid: false,
      httpStatus: 400,
      reason: `Unsupported image format "${mimeType}". Use JPEG, PNG, or WebP.`,
    };
  }

  if (!rawBase64 || typeof rawBase64 !== 'string' || rawBase64.trim().length === 0) {
    return {
      valid: false,
      httpStatus: 400,
      reason: 'Empty image payload. Capture a camera frame or select a photo file.',
    };
  }

  const stripped = rawBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').replace(/\s+/g, '');
  if (stripped.length < 32 || !/^[A-Za-z0-9+/=]+$/.test(stripped)) {
    return {
      valid: false,
      httpStatus: 400,
      reason: 'Invalid base64 image encoding.',
    };
  }

  const padding = stripped.endsWith('==') ? 2 : stripped.endsWith('=') ? 1 : 0;
  const estimatedBytes = Math.max(0, Math.floor((stripped.length * 3) / 4) - padding);

  if (estimatedBytes > maxBytes) {
    const mb = (estimatedBytes / (1024 * 1024)).toFixed(1);
    const limitMb = (maxBytes / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      httpStatus: 413,
      estimatedBytes,
      reason: `Image payload (${mb} MB) exceeds the ${limitMb} MB limit. Downscale or capture a smaller frame.`,
    };
  }

  return {
    valid: true,
    cleanBase64: stripped,
    normalizedMimeType: effectiveMime,
    estimatedBytes,
  };
}

/**
 * Classifies Gemini Vision confidence score & heritage flag into strict honest tiers.
 * Never returns 'high' or 'moderate' when score < 0.70 or when scene is not TN heritage.
 */
export function classifyConfidenceTier(
  isTamilNaduHeritage: boolean,
  rawConfidenceScore: number,
  matchedDestination: Destination | null
): HeritageRecognitionConfidenceTier {
  const score = Number.isFinite(rawConfidenceScore)
    ? Math.max(0, Math.min(1, rawConfidenceScore))
    : 0;

  if (!isTamilNaduHeritage || !matchedDestination || score < LOW_CONFIDENCE_FLOOR) {
    return 'unknown';
  }
  if (score < CALIBRATED_CONFIDENCE_THRESHOLD) {
    return 'low';
  }
  if (score < HIGH_CONFIDENCE_THRESHOLD) {
    return 'moderate';
  }
  return 'high';
}

export interface RawGeminiHeritageOutput {
  isTamilNaduHeritage?: boolean;
  matchedDestinationId?: string | null;
  monumentName?: string;
  confidenceScore?: number;
  visualCues?: string[];
  architecturalSummary?: string;
  dynastyAndPeriod?: string;
  uncertaintyNote?: string;
}

/**
 * Normalizes and ground-truth verifies model vision output against the verified
 * TourX AI 28-destination Tamil Nadu catalog and Heritage Story epigraphy records.
 */
export function normalizeRecognitionResult(
  raw: RawGeminiHeritageOutput,
  destinations: Destination[] = TAMIL_NADU_DESTINATIONS,
  modelName: string = AI_MODELS.HERITAGE_VISION
): HeritageRecognitionResult {
  const rawScore = Number(raw.confidenceScore);
  const safeScore = Number.isFinite(rawScore) ? Math.max(0, Math.min(1, rawScore)) : 0;
  const clampedScore = Number(safeScore.toFixed(2));

  const rawId =
    typeof raw.matchedDestinationId === 'string'
      ? raw.matchedDestinationId.trim().toLowerCase()
      : '';
  const matchedDest = destinations.find((d) => d.id.toLowerCase() === rawId) || null;

  const isHeritage = Boolean(raw.isTamilNaduHeritage) && Boolean(matchedDest);
  const tier = classifyConfidenceTier(isHeritage, clampedScore, matchedDest);

  const visualCues = Array.isArray(raw.visualCues)
    ? raw.visualCues
        .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        .slice(0, 6)
    : [];

  if (tier === 'unknown') {
    return {
      isTamilNaduHeritage: false,
      confidenceTier: 'unknown',
      confidenceScore: Math.min(clampedScore, LOW_CONFIDENCE_FLOOR - 0.01),
      matchedDestinationId: null,
      monumentName:
        raw.monumentName?.trim() || 'Unrecognized Structure or Non-Heritage Scene',
      visualCues,
      architecturalSummary:
        raw.architecturalSummary?.trim() ||
        'The uploaded photograph could not be confidently matched to any of the 28 curated Tamil Nadu heritage monuments in TourX AI.',
      uncertaintyNote:
        raw.uncertaintyNote?.trim() ||
        'Insufficient visual match to a supported Tamil Nadu heritage monument. Capture a clearer exterior view of stone architecture, gopuram profile, fort rampart, or coastal rock relief.',
      verifiedSources: [],
      modelName,
      recognizedAtIso: new Date().toISOString(),
    };
  }

  const dest = matchedDest!;
  const curatedStory = HERITAGE_STORIES[dest.id];

  const defaultUncertainty =
    tier === 'low'
      ? `Low visual confidence (${Math.round(clampedScore * 100)}%). Visual cues only partially match ${dest.name}; do not treat this identification as certain without visual verification.`
      : tier === 'moderate'
      ? `Moderate confidence (${Math.round(clampedScore * 100)}%). Architectural proportions align with ${dest.name}, verified against ${dest.district} records.`
      : `High visual confidence (${Math.round(clampedScore * 100)}%) grounded in Tamil Nadu heritage records.`;

  return {
    isTamilNaduHeritage: true,
    confidenceTier: tier,
    confidenceScore: clampedScore,
    matchedDestinationId: dest.id,
    monumentName: dest.name,
    tamilName: dest.tamilName,
    district: dest.district,
    dynastyAndPeriod:
      curatedStory?.dynastyOrEra ||
      raw.dynastyAndPeriod?.trim() ||
      `${dest.region} Heritage`,
    visualCues,
    architecturalSummary:
      raw.architecturalSummary?.trim() ||
      curatedStory?.historicalIntro ||
      dest.architecturalOrEcologicalFact,
    uncertaintyNote:
      tier === 'low'
        ? defaultUncertainty
        : raw.uncertaintyNote?.trim() || defaultUncertainty,
    verifiedSources: dest.verifiedSources || [],
    modelName,
    recognizedAtIso: new Date().toISOString(),
  };
}

/**
 * Returns the 3D Procedural Architectural Reconstruction specification for any supported
 * destination ID, always carrying the explicit non-photogrammetric disclaimer.
 */
export function getHeritage3DSpec(
  destinationId: string,
  destinations: Destination[] = TAMIL_NADU_DESTINATIONS
): Heritage3DMonumentSpec {
  const dest =
    destinations.find((d) => d.id === destinationId) ||
    destinations.find((d) => d.id === 'thanjavur') ||
    destinations[0];

  const story = HERITAGE_STORIES[dest.id];

  let modelKey: HeritageMonumentModelKey = 'dravidian_mandapam';
  if (dest.id === 'thanjavur' || dest.id === 'darasuram-kumbakonam') {
    modelKey = 'thanjavur_vimana';
  } else if (dest.id === 'mamallapuram') {
    modelKey = 'mamallapuram_shore';
  } else if (dest.id === 'madurai' || dest.id === 'rameswaram' || dest.id === 'kanchipuram') {
    modelKey = 'madurai_gopuram';
  } else if (dest.id === 'gangaikonda-cholapuram') {
    modelKey = 'gangaikonda_vimana';
  } else if (dest.id === 'gingee-fort' || dest.id === 'vellore-fort') {
    modelKey = 'gingee_citadel';
  } else if (dest.id === 'kanyakumari') {
    modelKey = 'kanyakumari_rock';
  } else if (dest.id === 'chettinad-karaikudi') {
    modelKey = 'chettinad_mansion';
  }

  return {
    modelKey,
    destinationId: dest.id,
    monumentTitle: dest.name,
    dynasty: story?.dynastyOrEra || `${dest.district} Regional Heritage`,
    era: story?.timeline?.[0]?.periodOrYear || 'Verified Historical Site',
    primaryMaterial:
      modelKey === 'mamallapuram_shore' || modelKey === 'gingee_citadel'
        ? 'Coastal Charnockite & Hill Granite'
        : modelKey === 'chettinad_mansion'
        ? 'Karai Lime Plaster, Burma Teak & Terracotta'
        : modelKey === 'madurai_gopuram'
        ? 'Granite Adhishthana & Polychrome Stucco Superstructure'
        : 'Interlocking Carved Chola Granite & Sandstone',
    architecturalNote: dest.architecturalOrEcologicalFact,
    reconstructionNotice: RECONSTRUCTION_DISCLAIMER,
  };
}

export interface BrowserProbeInput {
  navigatorObj?: {
    xr?: {
      isSessionSupported?: (mode: string) => Promise<boolean>;
    };
    mediaDevices?: {
      getUserMedia?: unknown;
    };
  };
  documentObj?: {
    createElement?: (tag: string) => {
      getContext?: (ctx: string) => unknown;
    };
  };
}

/**
 * Probes genuine browser WebXR immersive-ar, camera getUserMedia, and WebGL capabilities.
 * Never reports AR as supported when WebXR 'immersive-ar' returns false or is absent.
 */
export async function probeArCompatibility(
  probeInput?: BrowserProbeInput
): Promise<ArCompatibilityReport> {
  const nav =
    probeInput?.navigatorObj ??
    (typeof navigator !== 'undefined' ? (navigator as unknown as BrowserProbeInput['navigatorObj']) : undefined);
  const doc =
    probeInput?.documentObj ??
    (typeof document !== 'undefined' ? (document as unknown as BrowserProbeInput['documentObj']) : undefined);

  let webGlSupported = false;
  try {
    if (doc?.createElement) {
      const probeCanvas = doc.createElement('canvas');
      webGlSupported = Boolean(
        probeCanvas.getContext?.('webgl2') || probeCanvas.getContext?.('webgl')
      );
    }
  } catch {
    webGlSupported = false;
  }

  const cameraSupported = Boolean(nav?.mediaDevices?.getUserMedia);

  let webXrSupported = false;
  try {
    if (nav?.xr && typeof nav.xr.isSessionSupported === 'function') {
      webXrSupported = Boolean(await nav.xr.isSessionSupported('immersive-ar'));
    }
  } catch {
    webXrSupported = false;
  }

  if (webXrSupported) {
    return {
      mode: 'webxr_immersive_ar',
      webXrSupported: true,
      cameraSupported,
      webGlSupported,
      statusLabel: 'WebXR Immersive AR Supported',
      explanation:
        'Your device browser reports hardware WebXR immersive-ar support for real-space heritage scale overlays.',
    };
  }

  if (cameraSupported) {
    return {
      mode: 'camera_overlay_fallback',
      webXrSupported: false,
      cameraSupported: true,
      webGlSupported,
      statusLabel: 'WebXR AR Unsupported — Camera + 3D Fallback Ready',
      explanation:
        'This browser does not expose WebXR immersive-ar spatial plane tracking. Use Interactive 3D Studio or grant camera access for a translucent Live Camera HUD overlay without spatial plane locking.',
    };
  }

  return {
    mode: '3d_studio_only',
    webXrSupported: false,
    cameraSupported: false,
    webGlSupported,
    statusLabel: '3D Studio Mode Only (No Camera or WebXR AR)',
    explanation:
      'Neither WebXR immersive-ar nor a live camera stream is available on this device/runtime. Explore the full 360-degree Interactive 3D Monument Studio instead.',
  };
}

/**
 * Maps TourX AI's 11 language codes to BCP-47 speech synthesis tags.
 */
export function getSpeechLocaleTag(languageCode: SupportedLanguageCode): string {
  const map: Record<SupportedLanguageCode, string> = {
    ta: 'ta-IN',
    en: 'en-IN',
    hi: 'hi-IN',
    ur: 'ur-PK',
    bn: 'bn-IN',
    mr: 'mr-IN',
    te: 'te-IN',
    gu: 'gu-IN',
    kn: 'kn-IN',
    or: 'or-IN',
    ml: 'ml-IN',
  };
  return map[languageCode] || 'en-IN';
}

/**
 * Generates grounded spoken/caption narration text combining recognized visual cues
 * (when present) and verified Heritage Story / destination facts.
 */
export function buildMultilingualNarrationScript(params: {
  destination: Destination;
  recognitionResult?: HeritageRecognitionResult | null;
  languageCode: SupportedLanguageCode;
  mode?: 'concise' | 'family' | 'detailed';
}): string {
  const { destination, recognitionResult, mode = 'concise' } = params;
  const story = HERITAGE_STORIES[destination.id];

  const intro = story
    ? story.offlineStoriesByMode[mode]
    : `${destination.name} (${destination.tamilName}) in ${destination.district} District. ${destination.description} ${destination.architecturalOrEcologicalFact}`;

  if (
    recognitionResult &&
    recognitionResult.matchedDestinationId === destination.id &&
    recognitionResult.visualCues.length > 0
  ) {
    return `${intro} Architectural cues observed: ${recognitionResult.visualCues.join(', ')}.`;
  }

  return intro;
}

export function isWebSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeechNarration(): void {
  if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speech synthesis cancellation errors
    }
  }
}

export function speakNarrationWithWebSpeech(params: {
  text: string;
  languageCode: SupportedLanguageCode;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}): boolean {
  if (!isWebSpeechSynthesisSupported()) {
    params.onError?.(
      'Browser text-to-speech is unavailable here; displaying verified text narration below.'
    );
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(params.text);
    const targetLocale = getSpeechLocaleTag(params.languageCode);
    utterance.lang = targetLocale;
    utterance.rate = 0.96;

    const voices = window.speechSynthesis.getVoices?.() || [];
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(params.languageCode.toLowerCase())
      );
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => params.onStart?.();
    utterance.onend = () => params.onEnd?.();
    utterance.onerror = () => {
      params.onEnd?.();
      params.onError?.(
        'Voice synthesis unavailable for the active system voice pack; please read the narration transcript.'
      );
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    params.onError?.('Unable to start browser speech synthesis.');
    return false;
  }
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function resolveStorage(customStorage?: StorageLike): StorageLike | null {
  if (customStorage) return customStorage;
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    return null;
  }
  return null;
}

export function saveHeritageRecognitionSnapshot(
  result: HeritageRecognitionResult,
  sourceKind: 'camera' | 'upload' | 'reference',
  storage?: StorageLike
): HeritageRecognitionSnapshot[] {
  const existing = loadHeritageRecognitionSnapshots(storage);
  const snapshot: HeritageRecognitionSnapshot = {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    result,
    sourceKind,
    savedAtIso: new Date().toISOString(),
  };

  const next = [snapshot, ...existing].slice(0, 12);
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(RECOGNITION_CACHE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota failures
    }
  }
  return next;
}

export function loadHeritageRecognitionSnapshots(
  storage?: StorageLike
): HeritageRecognitionSnapshot[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(RECOGNITION_CACHE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (snap) =>
            snap &&
            typeof snap.id === 'string' &&
            snap.result &&
            typeof snap.result.monumentName === 'string' &&
            typeof snap.result.confidenceScore === 'number'
        )
      : [];
  } catch {
    return [];
  }
}

export function clearHeritageRecognitionSnapshots(storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(RECOGNITION_CACHE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
