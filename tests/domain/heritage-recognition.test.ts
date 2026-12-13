import test from 'node:test';
import assert from 'node:assert/strict';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import {
  buildMultilingualNarrationScript,
  classifyConfidenceTier,
  clearHeritageRecognitionSnapshots,
  getHeritage3DSpec,
  getSpeechLocaleTag,
  loadHeritageRecognitionSnapshots,
  MAX_HERITAGE_IMAGE_BYTES,
  normalizeRecognitionResult,
  probeArCompatibility,
  RECONSTRUCTION_DISCLAIMER,
  saveHeritageRecognitionSnapshot,
  StorageLike,
  validateUploadedImagePayload,
} from '../../src/domain/heritage-recognition';
import { getHeritageArStrings } from '../../src/i18n/heritageArTranslations';
import { SUPPORTED_LANGUAGES } from '../../src/i18n/translations';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, val) => store.set(key, val),
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('validateUploadedImagePayload accepts clean JPEG/PNG/WebP base64 and rejects invalid/oversized inputs', () => {
  const sampleBase64 = 'A'.repeat(128);
  const validJpg = validateUploadedImagePayload('image/jpeg', sampleBase64);
  assert.equal(validJpg.valid, true);
  assert.equal(validJpg.normalizedMimeType, 'image/jpeg');

  const validPrefix = validateUploadedImagePayload(
    'image/png',
    `data:image/png;base64,${sampleBase64}`
  );
  assert.equal(validPrefix.valid, true);
  assert.equal(validPrefix.cleanBase64, sampleBase64);

  const unsupportedGif = validateUploadedImagePayload('image/gif', sampleBase64);
  assert.equal(unsupportedGif.valid, false);
  assert.equal(unsupportedGif.httpStatus, 400);

  const malformedBase64 = validateUploadedImagePayload('image/jpeg', 'not@@base64!!');
  assert.equal(malformedBase64.valid, false);
  assert.equal(malformedBase64.httpStatus, 400);

  const tooLargeBase64 = 'A'.repeat(Math.ceil(((MAX_HERITAGE_IMAGE_BYTES + 1024) * 4) / 3));
  const oversized = validateUploadedImagePayload('image/jpeg', tooLargeBase64);
  assert.equal(oversized.valid, false);
  assert.equal(oversized.httpStatus, 413);
});

test('normalizeRecognitionResult maps high-confidence Tamil Nadu monument matches accurately', () => {
  const result = normalizeRecognitionResult(
    {
      isTamilNaduHeritage: true,
      matchedDestinationId: 'thanjavur',
      monumentName: 'Brihadeeswarar Temple',
      confidenceScore: 0.93,
      visualCues: ['13-tier granite Srivimana', 'Detached Nandi Mandapam'],
      architecturalSummary: 'Chola hollow-core stepped granite vimana.',
      uncertaintyNote: 'Clear exterior view.',
    },
    TAMIL_NADU_DESTINATIONS,
    'gemini-4-hydrogen'
  );

  assert.equal(result.isTamilNaduHeritage, true);
  assert.equal(result.confidenceTier, 'high');
  assert.equal(result.matchedDestinationId, 'thanjavur');
  assert.equal(result.confidenceScore, 0.93);
  assert.ok(result.verifiedSources.length > 0);
  assert.equal(result.visualCues.length, 2);
});

test('normalizeRecognitionResult rejects unknown/non-heritage images without fake certainty', () => {
  const result = normalizeRecognitionResult(
    {
      isTamilNaduHeritage: false,
      matchedDestinationId: 'madurai', // even if stray ID emitted, false flag forces unknown
      monumentName: 'Modern Coffee Mug',
      confidenceScore: 0.22,
      visualCues: ['Ceramic mug on wooden desk'],
      architecturalSummary: 'Everyday indoor object, not a Tamil Nadu monument.',
      uncertaintyNote: 'Not Tamil Nadu heritage architecture.',
    },
    TAMIL_NADU_DESTINATIONS
  );

  assert.equal(result.isTamilNaduHeritage, false);
  assert.equal(result.confidenceTier, 'unknown');
  assert.equal(result.matchedDestinationId, null);
  assert.equal(result.verifiedSources.length, 0);
});

test('classifyConfidenceTier & normalizeRecognitionResult downgrade low scores (0.40–0.69) honestly', () => {
  const mamallapuram = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'mamallapuram')!;
  assert.equal(classifyConfidenceTier(true, 0.58, mamallapuram), 'low');
  assert.equal(classifyConfidenceTier(true, 0.76, mamallapuram), 'moderate');
  assert.equal(classifyConfidenceTier(true, 0.89, mamallapuram), 'high');
  assert.equal(classifyConfidenceTier(true, 0.31, mamallapuram), 'unknown');

  const lowMatch = normalizeRecognitionResult(
    {
      isTamilNaduHeritage: true,
      matchedDestinationId: 'mamallapuram',
      confidenceScore: 0.55,
      visualCues: ['Partially occluded coastal granite carving'],
      architecturalSummary: 'Possible coastal Pallava stone structure.',
    },
    TAMIL_NADU_DESTINATIONS
  );

  assert.equal(lowMatch.confidenceTier, 'low');
  assert.match(lowMatch.uncertaintyNote, /Low visual confidence|verify/i);
});

test('probeArCompatibility distinguishes real WebXR AR from non-AR Camera & 3D Studio fallbacks', async () => {
  const webXrDevice = await probeArCompatibility({
    navigatorObj: {
      xr: { isSessionSupported: async () => true },
      mediaDevices: { getUserMedia: async () => ({}) },
    },
    documentObj: {
      createElement: () => ({ getContext: () => ({}) }),
    },
  });
  assert.equal(webXrDevice.mode, 'webxr_immersive_ar');
  assert.equal(webXrDevice.webXrSupported, true);

  const nonXrDesktopWithCam = await probeArCompatibility({
    navigatorObj: {
      xr: { isSessionSupported: async () => false },
      mediaDevices: { getUserMedia: async () => ({}) },
    },
    documentObj: {
      createElement: () => ({ getContext: () => ({}) }),
    },
  });
  assert.equal(nonXrDesktopWithCam.mode, 'camera_overlay_fallback');
  assert.equal(nonXrDesktopWithCam.webXrSupported, false);
  assert.match(nonXrDesktopWithCam.explanation, /does not expose WebXR immersive-ar/i);

  const studioOnly = await probeArCompatibility({
    navigatorObj: {},
    documentObj: {
      createElement: () => ({ getContext: () => ({}) }),
    },
  });
  assert.equal(studioOnly.mode, '3d_studio_only');
  assert.equal(studioOnly.cameraSupported, false);
  assert.equal(studioOnly.webXrSupported, false);
});

test('getHeritage3DSpec maps distinct procedural models and retains non-photogrammetric notice', () => {
  const thanjavurSpec = getHeritage3DSpec('thanjavur');
  assert.equal(thanjavurSpec.modelKey, 'thanjavur_vimana');
  assert.equal(thanjavurSpec.reconstructionNotice, RECONSTRUCTION_DISCLAIMER);

  const shoreSpec = getHeritage3DSpec('mamallapuram');
  assert.equal(shoreSpec.modelKey, 'mamallapuram_shore');

  const maduraiSpec = getHeritage3DSpec('madurai');
  assert.equal(maduraiSpec.modelKey, 'madurai_gopuram');

  const gangaikondaSpec = getHeritage3DSpec('gangaikonda-cholapuram');
  assert.equal(gangaikondaSpec.modelKey, 'gangaikonda_vimana');

  const gingeeSpec = getHeritage3DSpec('gingee-fort');
  assert.equal(gingeeSpec.modelKey, 'gingee_citadel');

  const fallbackSpec = getHeritage3DSpec('pichavaram-mangroves');
  assert.equal(fallbackSpec.modelKey, 'dravidian_mandapam');
  assert.equal(fallbackSpec.reconstructionNotice, RECONSTRUCTION_DISCLAIMER);
});

test('multilingual speech mapping, narration script generation, and 11-language strings work cleanly', () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    const strings = getHeritageArStrings(lang.code);
    assert.ok(strings.tabVisionScanner.length > 0);
    assert.ok(strings.reconstructionNotice.length > 0);
    assert.ok(getSpeechLocaleTag(lang.code).length >= 5);
  }

  const thanjavur = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'thanjavur')!;
  const recognition = normalizeRecognitionResult(
    {
      isTamilNaduHeritage: true,
      matchedDestinationId: 'thanjavur',
      confidenceScore: 0.91,
      visualCues: ['13-tier pyramidal granite vimana'],
    },
    TAMIL_NADU_DESTINATIONS
  );

  const script = buildMultilingualNarrationScript({
    destination: thanjavur,
    recognitionResult: recognition,
    languageCode: 'ta',
    mode: 'concise',
  });
  assert.match(script, /1010 CE/);
  assert.match(script, /13-tier pyramidal granite vimana/);
});

test('offline recognition snapshot persistence saves, loads, caps at 12, and clears cleanly', () => {
  const storage = createMemoryStorage();
  const res = normalizeRecognitionResult(
    {
      isTamilNaduHeritage: true,
      matchedDestinationId: 'mamallapuram',
      confidenceScore: 0.88,
      visualCues: ['Twin granite shore vimanas'],
    },
    TAMIL_NADU_DESTINATIONS
  );

  for (let i = 0; i < 15; i++) {
    saveHeritageRecognitionSnapshot(res, 'camera', storage);
  }
  const loaded = loadHeritageRecognitionSnapshots(storage);
  assert.equal(loaded.length, 12);
  assert.equal(loaded[0].result.matchedDestinationId, 'mamallapuram');

  clearHeritageRecognitionSnapshots(storage);
  assert.equal(loadHeritageRecognitionSnapshots(storage).length, 0);
});

test('normalizeRecognitionResult handles NaN confidence scores and snapshot loader filters malformed cache entries', () => {
  const nanScoreResult = normalizeRecognitionResult(
    {
      isTamilNaduHeritage: true,
      matchedDestinationId: 'thanjavur',
      confidenceScore: Number.NaN,
      visualCues: ['Granite plinth'],
    },
    TAMIL_NADU_DESTINATIONS
  );
  assert.equal(nanScoreResult.confidenceTier, 'unknown');
  assert.equal(Number.isFinite(nanScoreResult.confidenceScore), true);
  assert.equal(nanScoreResult.confidenceScore, 0);

  const storage = createMemoryStorage();
  storage.setItem(
    'tourx_heritage_recognitions_v1',
    JSON.stringify([
      { id: 'bad-snap', result: null },
      {
        id: 'good-snap',
        sourceKind: 'upload',
        savedAtIso: '2026-05-01T10:00:00.000Z',
        result: {
          ...nanScoreResult,
          monumentName: 'Brihadeeswarar Temple',
          confidenceScore: 0.9,
        },
      },
    ])
  );
  const loaded = loadHeritageRecognitionSnapshots(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, 'good-snap');
});

