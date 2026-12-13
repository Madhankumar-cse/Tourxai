import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';

process.env.TOURX_DISABLE_AUTO_START = '1';

import { createApp, type ServerAppOptions } from '../../server.ts';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations.ts';
import {
  clusterDestinationsForZoom,
  filterMapDestinations,
} from '../../src/domain/map-explorer.ts';
import { DestinationCategory, TripPreferences } from '../../src/types/tourism.ts';
import { buildDeterministicItinerary } from '../../src/utils/calculations.ts';

async function withE2EServer(
  options: ServerAppOptions,
  run: (baseUrl: string) => Promise<void>
): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tourx-e2e-test-'));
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
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('E2E Workflow: Map category discovery -> clustering -> itinerary planner -> backend persistence CRUD', async () => {
  await withE2EServer({}, async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.destinationsCount, 28);

    const spiritualStops = filterMapDestinations(
      TAMIL_NADU_DESTINATIONS,
      'spiritual'
    );
    assert.ok(spiritualStops.length >= 5);

    const orderedIds = spiritualStops.slice(0, 3).map((d) => d.id);
    const clustered = clusterDestinationsForZoom(
      spiritualStops,
      6.4,
      orderedIds,
      orderedIds[0]
    );
    for (const id of orderedIds) {
      assert.ok(
        clustered.some((c) => !c.isCluster && c.destinationIds.includes(id))
      );
    }

    const prefs: TripPreferences = {
      startingCity: 'Chennai',
      durationDays: 3,
      travelersCount: 2,
      totalBudgetINR: 32000,
      transportMode: 'ev_train_hybrid',
      stayTier: 'homestay_eco',
      selectedCategories: [DestinationCategory.HERITAGE],
      prioritizeHiddenGems: true,
      enableDynamicBalancing: true,
      pacePreference: 'balanced',
      selectedDestinationIds: orderedIds,
    };

    const itinerary = buildDeterministicItinerary(prefs, TAMIL_NADU_DESTINATIONS);
    itinerary.id = 'e2e-spiritual-circuit-1';
    itinerary.title = 'E2E 3-Day Spiritual & Heritage Trail';

    const saveRes = await fetch(`${baseUrl}/api/saved-itineraries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itinerary }),
    });
    assert.equal(saveRes.status, 200);

    const getRes = await fetch(`${baseUrl}/api/saved-itineraries`);
    assert.equal(getRes.status, 200);
    const getJson = await getRes.json();
    const saved = getJson.itineraries.find(
      (item: { id: string }) => item.id === 'e2e-spiritual-circuit-1'
    );
    assert.ok(saved);
    assert.equal(saved.days.length, 3);

    const delRes = await fetch(
      `${baseUrl}/api/saved-itineraries/e2e-spiritual-circuit-1`,
      { method: 'DELETE' }
    );
    assert.equal(delRes.status, 200);
    const delJson = await delRes.json();
    assert.equal(
      delJson.itineraries.some(
        (item: { id: string }) => item.id === 'e2e-spiritual-circuit-1'
      ),
      false
    );
  });
});

test('Performance Budget: Domain filtering, spatial zoom clustering, and itinerary synthesis complete well under 50ms', () => {
  const start = performance.now();
  const spiritual = filterMapDestinations(TAMIL_NADU_DESTINATIONS, 'spiritual');
  const adventure = filterMapDestinations(TAMIL_NADU_DESTINATIONS, 'adventure');
  const clusters = clusterDestinationsForZoom(
    TAMIL_NADU_DESTINATIONS,
    6.2,
    spiritual.slice(0, 2).map((d) => d.id),
    adventure[0].id
  );
  const itinerary = buildDeterministicItinerary(
    {
      startingCity: 'Madurai',
      durationDays: 5,
      travelersCount: 4,
      totalBudgetINR: 60000,
      transportMode: 'ev_train_hybrid',
      stayTier: 'heritage_boutique',
      selectedCategories: [
        DestinationCategory.HERITAGE,
        DestinationCategory.HILL_FOREST,
      ],
      prioritizeHiddenGems: true,
      enableDynamicBalancing: true,
      pacePreference: 'balanced',
    },
    TAMIL_NADU_DESTINATIONS
  );
  const elapsedMs = performance.now() - start;

  assert.ok(spiritual.length > 0 && adventure.length > 0);
  assert.ok(clusters.length > 0);
  assert.equal(itinerary.days.length, 5);
  assert.ok(
    elapsedMs < 50,
    `Expected core domain + itinerary pipeline under 50ms, took ${elapsedMs.toFixed(2)}ms`
  );
});

test('Security & Input Validation: Backend rejects oversized/malformed payloads safely without leaking environment secrets', async () => {
  const sentinelGemini = 'SECRET_GEMINI_SENTINEL_9981';
  const sentinelMaps = 'SECRET_MAPS_SENTINEL_4420';

  await withE2EServer(
    {
      geminiApiKeyOverride: sentinelGemini,
      serverMapsApiKeyOverride: sentinelMaps,
      browserMapsApiKeyOverride: null,
    },
    async (baseUrl) => {
      // 1. Oversized body (>2mb standard parser) -> 413
      const hugePayload = JSON.stringify({
        itinerary: {
          id: 'oversized-trip',
          title: 'x'.repeat(2_300_000),
          days: [],
        },
      });
      const hugeRes = await fetch(`${baseUrl}/api/saved-itineraries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: hugePayload,
      });
      assert.equal(hugeRes.status, 413);

      // 2. Script/control characters in itinerary ID -> 400
      const xssIdRes = await fetch(`${baseUrl}/api/saved-itineraries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itinerary: {
            id: '<script>alert(1)</script>',
            title: 'Attempted XSS ID',
            days: [{ dayNumber: 1 }],
            preferences: {},
            budget: {},
          },
        }),
      });
      assert.equal(xssIdRes.status, 400);

      // 3. Health + Destinations + Maps config never expose server secrets
      const endpoints = [
        `${baseUrl}/api/health`,
        `${baseUrl}/api/destinations`,
        `${baseUrl}/api/maps/config`,
        `${baseUrl}/api/non-existent-route`,
      ];
      for (const url of endpoints) {
        const res = await fetch(url);
        const raw = await res.text();
        assert.equal(raw.includes(sentinelGemini), false);
        assert.equal(raw.includes(sentinelMaps), false);
      }
    }
  );
});
