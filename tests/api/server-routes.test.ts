import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';

process.env.TOURX_DISABLE_AUTO_START = '1';

import { createApp, type ServerAppOptions } from '../../server.ts';
import { AI_MODELS } from '../../src/config/aiModels.ts';
import { DestinationCategory } from '../../src/types/tourism.ts';
import { buildDeterministicItinerary } from '../../src/utils/calculations.ts';

async function withTestServer(
  options: ServerAppOptions,
  run: (baseUrl: string, dataDir: string) => Promise<void>
): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tourx-api-test-'));
  const app = createApp({
    dataDir: tmpDir,
    geminiApiKeyOverride: null,
    browserMapsApiKeyOverride: null,
    serverMapsApiKeyOverride: null,
    ...options,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await run(baseUrl, tmpDir);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('GET /api/health returns 200 status, curated destination count, iframe-safe headers, and zero exposed secrets', async () => {
  await withTestServer(
    {
      geminiApiKeyOverride: 'secret-gemini-should-not-leak',
      serverMapsApiKeyOverride: 'secret-maps-should-not-leak',
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(
        res.headers.get('referrer-policy'),
        'strict-origin-when-cross-origin'
      );
      assert.equal(res.headers.get('x-frame-options'), null);
      assert.equal(res.headers.get('x-powered-by'), null);

      const rawText = await res.text();
      assert.equal(rawText.includes('secret-gemini-should-not-leak'), false);
      assert.equal(rawText.includes('secret-maps-should-not-leak'), false);

      const json = JSON.parse(rawText);
      assert.equal(json.status, 'ok');
      assert.equal(json.geminiConfigured, true);
      assert.equal(json.destinationsCount, 28);
    }
  );
});

test('GET /api/maps/config never exposes server-only GOOGLE_MAPS_API_KEY and returns only explicit browser key', async () => {
  await withTestServer(
    {
      browserMapsApiKeyOverride: null,
      serverMapsApiKeyOverride: 'server-only-secret-key',
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/maps/config`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.configured, false);
      assert.equal(body.apiKey, null);
    }
  );

  await withTestServer(
    {
      browserMapsApiKeyOverride: 'browser-public-restricted-key',
      serverMapsApiKeyOverride: 'server-only-secret-key',
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/maps/config`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.configured, true);
      assert.equal(body.apiKey, 'browser-public-restricted-key');
    }
  );
});

test('POST /api/maps/compute-route enforces missing-key 503 and waypoint payload validation 400 without external API calls', async () => {
  await withTestServer(
    {
      serverMapsApiKeyOverride: null,
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/maps/compute-route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          waypoints: [
            { lat: 13.08, lng: 80.27 },
            { lat: 10.79, lng: 79.13 },
          ],
        }),
      });
      assert.equal(res.status, 503);
      const body = await res.json();
      assert.match(body.error, /not configured/i);
    }
  );

  await withTestServer(
    {
      serverMapsApiKeyOverride: 'dummy-server-key-validation-only',
    },
    async (baseUrl) => {
      // Single waypoint (< 2) rejected locally
      const singleStopRes = await fetch(`${baseUrl}/api/maps/compute-route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          waypoints: [{ lat: 13.08, lng: 80.27 }],
        }),
      });
      assert.equal(singleStopRes.status, 400);

      // Too many stops (> 10) rejected locally
      const elevenStops = Array.from({ length: 11 }, (_, idx) => ({
        lat: 10 + idx * 0.1,
        lng: 78 + idx * 0.1,
      }));
      const tooManyRes = await fetch(`${baseUrl}/api/maps/compute-route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ waypoints: elevenStops }),
      });
      assert.equal(tooManyRes.status, 400);

      // Non-numeric coordinate rejected locally
      const badCoordRes = await fetch(`${baseUrl}/api/maps/compute-route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          waypoints: [
            { lat: '13.08', lng: 80.27 },
            { lat: 10.79, lng: 79.13 },
          ],
        }),
      });
      assert.equal(badCoordRes.status, 400);
    }
  );
});

test('Saved itineraries CRUD routes validate payloads and persist cleanly inside isolated dataDir', async () => {
  await withTestServer({}, async (baseUrl, dataDir) => {
    // 1. Seeded initial GET
    const initRes = await fetch(`${baseUrl}/api/saved-itineraries`);
    assert.equal(initRes.status, 200);
    const initJson = await initRes.json();
    assert.equal(Array.isArray(initJson.itineraries), true);
    assert.equal(initJson.itineraries.length, 2);
    assert.equal(
      fs.existsSync(path.join(dataDir, 'saved_itineraries.json')),
      true
    );

    // 2. Reject invalid POST payload (empty days / unsafe id)
    const invalidRes = await fetch(`${baseUrl}/api/saved-itineraries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itinerary: {
          id: '../bad-id',
          title: 'Invalid Trip',
          days: [],
        },
      }),
    });
    assert.equal(invalidRes.status, 400);

    // 3. Create valid itinerary via POST
    const testTrip = buildDeterministicItinerary({
      startingCity: 'Madurai',
      durationDays: 2,
      travelersCount: 2,
      totalBudgetINR: 22000,
      transportMode: 'rail_bus',
      stayTier: 'homestay_eco',
      selectedCategories: [DestinationCategory.HERITAGE],
      prioritizeHiddenGems: true,
      enableDynamicBalancing: true,
      pacePreference: 'balanced',
      selectedDestinationIds: ['madurai', 'chettinad-karaikudi'],
    });
    testTrip.id = 'api-test-trip-101';
    testTrip.title = 'Isolated Test Madurai Heritage Circuit';

    const postRes = await fetch(`${baseUrl}/api/saved-itineraries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itinerary: testTrip }),
    });
    assert.equal(postRes.status, 200);
    const postJson = await postRes.json();
    assert.equal(
      postJson.itineraries.some(
        (it: { id: string }) => it.id === 'api-test-trip-101'
      ),
      true
    );

    // 4. Verify persisted on fresh GET
    const getAfterSave = await fetch(`${baseUrl}/api/saved-itineraries`);
    assert.equal(getAfterSave.status, 200);
    const afterSaveJson = await getAfterSave.json();
    assert.equal(afterSaveJson.itineraries[0].id, 'api-test-trip-101');

    // 5. Invalid delete ID rejected with 400
    const badDelRes = await fetch(
      `${baseUrl}/api/saved-itineraries/bad$id`,
      { method: 'DELETE' }
    );
    assert.equal(badDelRes.status, 400);

    // 6. Valid DELETE removes trip cleanly
    const delRes = await fetch(
      `${baseUrl}/api/saved-itineraries/api-test-trip-101`,
      { method: 'DELETE' }
    );
    assert.equal(delRes.status, 200);
    const delJson = await delRes.json();
    assert.equal(
      delJson.itineraries.some(
        (it: { id: string }) => it.id === 'api-test-trip-101'
      ),
      false
    );
  });
});

test('POST /api/ai/heritage-recognize validates payloads, returns honest 503 without key, and normalizes model predictions', async () => {
  const sampleBase64 = 'A'.repeat(256);

  // Without key: input validation + honest 503
  await withTestServer(
    { geminiApiKeyOverride: null },
    async (baseUrl) => {
      const badMimeRes = await fetch(`${baseUrl}/api/ai/heritage-recognize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: 'image/gif',
          imageBase64: sampleBase64,
        }),
      });
      assert.equal(badMimeRes.status, 400);

      // Oversized payload >4MB (~5.6M base64 chars -> ~4.2MB decoded)
      const oversizedBase64 = 'A'.repeat(5_600_000);
      const oversizedRes = await fetch(`${baseUrl}/api/ai/heritage-recognize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: 'image/jpeg',
          imageBase64: oversizedBase64,
        }),
      });
      assert.equal(oversizedRes.status, 413);

      // Valid JPEG payload -> honest 503 when Gemini key unconfigured
      const unconfiguredRes = await fetch(
        `${baseUrl}/api/ai/heritage-recognize`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mimeType: 'image/jpeg',
            imageBase64: sampleBase64,
          }),
        }
      );
      assert.equal(unconfiguredRes.status, 503);
    }
  );

  // With injected deterministic recognizer override (no external Gemini API call)
  await withTestServer(
    {
      heritageRecognizerOverride: async ({ normalizedMimeType }) => {
        assert.equal(normalizedMimeType, 'image/png');
        return {
          isTamilNaduHeritage: true,
          matchedDestinationId: 'thanjavur',
          monumentName: 'Brihadeeswarar Temple',
          confidenceScore: 0.94,
          visualCues: ['13-tier pyramidal vimana', 'Nandi mandapa granite plinth'],
          dynastyAndPeriod: 'Chola Dynasty (1010 CE)',
          architecturalSummary: 'Great Chola granite temple complex in Thanjavur.',
          uncertaintyNote: 'Clear exterior architectural silhouette.',
        };
      },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/ai/heritage-recognize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: 'image/png',
          imageBase64: `data:image/png;base64,${sampleBase64}`,
          languageCode: 'en',
          languageName: 'English',
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.isTamilNaduHeritage, true);
      assert.equal(data.matchedDestinationId, 'thanjavur');
      assert.equal(data.confidenceTier, 'high');
      assert.equal(data.modelName, AI_MODELS.HERITAGE_VISION);
    }
  );
});

test('Express hardening handles malformed JSON with 400, unknown API paths with 404, and enforces per-client rate limiting', async () => {
  await withTestServer({ rateLimitPerMin: 3 }, async (baseUrl) => {
    const malformedRes = await fetch(`${baseUrl}/api/saved-itineraries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"broken":',
    });
    assert.equal(malformedRes.status, 400);
    const malformedJson = await malformedRes.json();
    assert.match(malformedJson.error, /Malformed JSON/i);

    const notFoundRes = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
    const notFoundJson = await notFoundRes.json();
    assert.match(notFoundJson.error, /does not exist/i);

    // 3rd request allowed, 4th triggers 429 rate limit
    const thirdRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(thirdRes.status, 200);
    assert.equal(thirdRes.headers.get('ratelimit-limit'), '3');
    assert.equal(thirdRes.headers.get('ratelimit-remaining'), '0');

    // Sending arbitrary left-side hops in X-Forwarded-For uses only the rightmost untrusted hop;
    // changing the left-hand spoofed header after exhausting a proxy hop's quota still returns 429.
    const hopRes1 = await fetch(`${baseUrl}/api/health`, {
      headers: { 'X-Forwarded-For': '198.51.100.1, 203.0.113.77' },
    });
    assert.equal(hopRes1.status, 200);
    const hopRes2 = await fetch(`${baseUrl}/api/health`, {
      headers: { 'X-Forwarded-For': '198.51.100.2, 203.0.113.77' },
    });
    assert.equal(hopRes2.status, 200);
    const hopRes3 = await fetch(`${baseUrl}/api/health`, {
      headers: { 'X-Forwarded-For': '198.51.100.3, 203.0.113.77' },
    });
    assert.equal(hopRes3.status, 200);
    const spoofBlocked = await fetch(`${baseUrl}/api/health`, {
      headers: { 'X-Forwarded-For': '198.51.100.99, 203.0.113.77' },
    });
    assert.equal(spoofBlocked.status, 429);
    assert.ok(spoofBlocked.headers.get('retry-after'));
  });

  // When trustProxy is disabled (direct connections), X-Forwarded-For headers are completely ignored
  await withTestServer({ rateLimitPerMin: 2, trustProxy: false }, async (baseUrl) => {
    const r1 = await fetch(`${baseUrl}/api/health`, {
      headers: { 'X-Forwarded-For': '203.0.113.10' },
    });
    assert.equal(r1.status, 200);
    const r2 = await fetch(`${baseUrl}/api/health`, {
      headers: { 'X-Forwarded-For': '203.0.113.11' },
    });
    assert.equal(r2.status, 200);
    const r3 = await fetch(`${baseUrl}/api/health`, {
      headers: { 'X-Forwarded-For': '203.0.113.12' },
    });
    assert.equal(r3.status, 429);
  });
});

test('Saved itineraries store maintains rolling backup and recovers from corrupted primary JSON', async () => {
  await withTestServer({}, async (baseUrl, dataDir) => {
    const customTrip = buildDeterministicItinerary({
      startingCity: 'Chennai',
      durationDays: 2,
      travelersCount: 2,
      totalBudgetINR: 18000,
      transportMode: 'rail_bus',
      stayTier: 'homestay_eco',
      selectedCategories: [DestinationCategory.HERITAGE],
      prioritizeHiddenGems: true,
      enableDynamicBalancing: true,
      pacePreference: 'balanced',
      selectedDestinationIds: ['kanchipuram', 'mamallapuram'],
    });
    customTrip.id = 'backup-recovery-trip-1';
    customTrip.title = 'Backup Preserved Heritage Trip';

    const saveRes = await fetch(`${baseUrl}/api/saved-itineraries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itinerary: customTrip }),
    });
    assert.equal(saveRes.status, 200);

    // Trigger a second write so primary overwrites and previous valid state exists in .bak.json
    customTrip.title = 'Backup Preserved Heritage Trip v2';
    await fetch(`${baseUrl}/api/saved-itineraries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itinerary: customTrip }),
    });

    const primaryFile = path.join(dataDir, 'saved_itineraries.json');
    const backupFile = path.join(dataDir, 'saved_itineraries.bak.json');
    assert.equal(fs.existsSync(backupFile), true);

    // Corrupt primary JSON on disk and verify automatic recovery from backup
    fs.writeFileSync(primaryFile, '{corrupted-json', 'utf-8');
    const recoveredRes = await fetch(`${baseUrl}/api/saved-itineraries`);
    assert.equal(recoveredRes.status, 200);
    const recoveredJson = await recoveredRes.json();
    assert.equal(
      recoveredJson.itineraries.some(
        (it: { id: string }) => it.id === 'backup-recovery-trip-1'
      ),
      true
    );
  });
});

test('AI and voice routes enforce strict input bounds and return deterministic grounded responses when key is unset', async () => {
  await withTestServer({ geminiApiKeyOverride: null }, async (baseUrl) => {
    // 1. Plan-trip missing preferences -> 400
    const badPlan = await fetch(`${baseUrl}/api/ai/plan-trip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferences: { startingCity: '' } }),
    });
    assert.equal(badPlan.status, 400);

    // 2. Plan-trip valid -> deterministic grounded itinerary without external call
    const okPlan = await fetch(`${baseUrl}/api/ai/plan-trip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        preferences: {
          startingCity: 'Madurai',
          durationDays: 3,
          travelersCount: 2,
          totalBudgetINR: 24000,
          transportMode: 'rail_bus',
          stayTier: 'homestay_eco',
          selectedCategories: [DestinationCategory.HERITAGE],
          prioritizeHiddenGems: true,
          enableDynamicBalancing: true,
          pacePreference: 'balanced',
        },
      }),
    });
    assert.equal(okPlan.status, 200);
    const planJson = await okPlan.json();
    assert.equal(planJson.itinerary.generationSource, 'deterministic-engine');
    assert.equal(planJson.itinerary.days.length, 3);

    // 2b. Plan-trip with invalid enum/ID values normalizes safely instead of crashing
    const normalizedPlan = await fetch(`${baseUrl}/api/ai/plan-trip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        preferences: {
          startingCity: 'Atlantis',
          durationDays: 99,
          travelersCount: 0,
          totalBudgetINR: -50,
          transportMode: 'teleport',
          stayTier: 'castle',
          accessibilityPreference: 'step_free_priority',
          selectedDestinationIds: ['fake-stop-id', 'madurai'],
        },
      }),
    });
    assert.equal(normalizedPlan.status, 200);
    const normalizedJson = await normalizedPlan.json();
    assert.equal(normalizedJson.itinerary.preferences.startingCity, 'Chennai');
    assert.equal(normalizedJson.itinerary.preferences.durationDays, 14);
    assert.equal(normalizedJson.itinerary.preferences.accessibilityPreference, 'step_free_priority');
    assert.deepEqual(normalizedJson.itinerary.preferences.selectedDestinationIds, ['madurai']);

    // 3. Copilot rejects >1500 char input with 400
    const longCopilot = await fetch(`${baseUrl}/api/ai/copilot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'a'.repeat(1501) }),
    });
    assert.equal(longCopilot.status, 400);

    // 4. Storyteller unknown destination -> 404
    const missingStory = await fetch(`${baseUrl}/api/ai/storyteller`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destinationId: 'non-existent-place' }),
    });
    assert.equal(missingStory.status, 404);

    // 5. Voice command rejects >1200 chars -> 400, valid Tanglish -> deterministic offline response
    const longVoice = await fetch(`${baseUrl}/api/voice/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ utterance: 'b'.repeat(1201) }),
    });
    assert.equal(longVoice.status, 400);

    const okVoice = await fetch(`${baseUrl}/api/voice/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        utterance: 'Find hidden gems near Ooty',
        languageCode: 'en',
      }),
    });
    assert.equal(okVoice.status, 200);
    const voiceJson = await okVoice.json();
    assert.equal(voiceJson.sourceMode, 'deterministic-fallback');

    // 6. Voice TTS rejects non-string or >2000 char text with 400 and returns 503 fallback when key unset
    const badTtsType = await fetch(`${baseUrl}/api/voice/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: { nested: true } }),
    });
    assert.equal(badTtsType.status, 400);

    const longTts = await fetch(`${baseUrl}/api/voice/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'z'.repeat(2005) }),
    });
    assert.equal(longTts.status, 400);

    const unconfiguredTts = await fetch(`${baseUrl}/api/voice/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Vanakkam Tamil Nadu', languageName: 'Tamil' }),
    });
    assert.equal(unconfiguredTts.status, 503);
    const ttsJson = await unconfiguredTts.json();
    assert.equal(ttsJson.fallbackToBrowserSpeech, true);

    // 7. Voice transcribe rejects invalid base64 with 400 and returns honest 503 without key
    const badAudio = await fetch(`${baseUrl}/api/voice/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioBase64: 'not*valid*base64*chars!!!' }),
    });
    assert.equal(badAudio.status, 400);

    const unconfiguredTranscribe = await fetch(`${baseUrl}/api/voice/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioBase64: 'A'.repeat(64), mimeType: 'audio/webm' }),
    });
    assert.equal(unconfiguredTranscribe.status, 503);
  });
});

test('GET /api/safety/nearby-help rejects NaN and out-of-region coordinates with 400 before external requests', async () => {
  await withTestServer({}, async (baseUrl) => {
    const nanRes = await fetch(`${baseUrl}/api/safety/nearby-help?lat=abc&lng=80.27`);
    assert.equal(nanRes.status, 400);
    const nanBody = await nanRes.json();
    assert.equal(nanBody.status, 'unavailable');

    const outsideRes = await fetch(`${baseUrl}/api/safety/nearby-help?lat=28.6139&lng=77.2090`);
    assert.equal(outsideRes.status, 400);
    const outsideBody = await outsideRes.json();
    assert.match(outsideBody.error, /Tamil Nadu/i);
  });
});

test('GET /api/marketplace/discover rejects NaN and out-of-region coordinates with 400 before external requests', async () => {
  await withTestServer({}, async (baseUrl) => {
    const nanRes = await fetch(`${baseUrl}/api/marketplace/discover?lat=nan&lng=79.13`);
    assert.equal(nanRes.status, 400);
    const nanBody = await nanRes.json();
    assert.equal(nanBody.status, 'unavailable');

    const outsideRes = await fetch(`${baseUrl}/api/marketplace/discover?lat=19.0760&lng=72.8777`);
    assert.equal(outsideRes.status, 400);
    const outsideBody = await outsideRes.json();
    assert.match(outsideBody.error, /Tamil Nadu/i);
  });
});

test('Stage 12 hardening enforces Cache-Control: no-store on /api routes and serializes concurrent itinerary saves without data loss', async () => {
  await withTestServer({}, async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('cache-control'), 'no-store');

    const basePrefs = {
      startingCity: 'Chennai' as const,
      durationDays: 2,
      travelersCount: 2,
      totalBudgetINR: 20000,
      transportMode: 'rail_bus' as const,
      stayTier: 'homestay_eco' as const,
      selectedCategories: [DestinationCategory.HERITAGE],
      prioritizeHiddenGems: true,
      enableDynamicBalancing: true,
      pacePreference: 'balanced' as const,
      selectedDestinationIds: ['kanchipuram', 'mamallapuram'],
    };

    const concurrentIds = [
      'concurrent-trip-1',
      'concurrent-trip-2',
      'concurrent-trip-3',
      'concurrent-trip-4',
      'concurrent-trip-5',
    ];

    const responses = await Promise.all(
      concurrentIds.map((id, idx) => {
        const trip = buildDeterministicItinerary(basePrefs);
        trip.id = id;
        trip.title = `Concurrent Save ${idx + 1}`;
        return fetch(`${baseUrl}/api/saved-itineraries`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itinerary: trip }),
        });
      })
    );

    for (const r of responses) {
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('cache-control'), 'no-store');
    }

    const listRes = await fetch(`${baseUrl}/api/saved-itineraries`);
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    for (const id of concurrentIds) {
      assert.equal(
        listJson.itineraries.some((it: { id: string }) => it.id === id),
        true,
        `Expected ${id} to persist across concurrent saves`
      );
    }
  });
});

test('Stage 12 Copilot and Storyteller endpoints validate input types, sanitize language params, and handle malformed context safely', async () => {
  await withTestServer({ geminiApiKeyOverride: null }, async (baseUrl) => {
    const emptyCopilot = await fetch(`${baseUrl}/api/ai/copilot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(emptyCopilot.status, 400);

    const malformedItineraryCopilot = await fetch(`${baseUrl}/api/ai/copilot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Suggest quiet heritage spots near Madurai',
        languageCode: 'ta\nINJECTION',
        languageName: 'Tamil\r\nOverride',
        currentItinerary: { title: 'Broken', days: null },
      }),
    });
    assert.equal(malformedItineraryCopilot.status, 200);
    const copilotJson = await malformedItineraryCopilot.json();
    assert.equal(typeof copilotJson.reply, 'string');

    const badStoryDest = await fetch(`${baseUrl}/api/ai/storyteller`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destinationId: { bad: true } }),
    });
    assert.equal(badStoryDest.status, 400);

    const okStory = await fetch(`${baseUrl}/api/ai/storyteller`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        destinationId: 'thanjavur',
        mode: 'concise',
        languageCode: 'en\nBAD',
        languageName: 'English',
      }),
    });
    assert.equal(okStory.status, 200);
    const storyJson = await okStory.json();
    assert.equal(storyJson.destinationId, 'thanjavur');
    assert.equal(storyJson.languageCode.includes('\n'), false);
    assert.equal(storyJson.isLiveAI, false);
  });
});
