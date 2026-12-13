import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { VERIFIED_OFFICIAL_ARTISAN_LISTINGS } from '../../src/data/artisanListings';
import {
  attachBusinessDistances,
  computeLocalEconomyReport,
  filterMarketplaceListings,
  OverpassMarketplaceElement,
  parseOverpassBusinessElements,
  sanitizeExternalUrl,
  sanitizeMarketplaceText,
} from '../../src/domain/local-marketplace';
import { MarketplaceRepository } from '../../src/data/marketplaceRepository';
import { getMarketplaceStrings } from '../../src/i18n/marketplaceTranslations';
import { SUPPORTED_LANGUAGES } from '../../src/i18n/translations';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => store.set(k, String(v)),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
    },
    configurable: true,
    writable: true,
  });
}

test('verified official GI-registry catalog has valid local photos, Tamil Nadu bounds, and zero unverified markers', () => {
  assert.ok(VERIFIED_OFFICIAL_ARTISAN_LISTINGS.length >= 16);
  for (const item of VERIFIED_OFFICIAL_ARTISAN_LISTINGS) {
    assert.equal(item.verificationStatus, 'verified_official_registry');
    assert.ok(
      item.coordinates.lat >= 7.5 && item.coordinates.lat <= 14.0,
      `Lat out of TN bounds for ${item.id}`
    );
    assert.ok(
      item.coordinates.lng >= 76.0 && item.coordinates.lng <= 81.0,
      `Lng out of TN bounds for ${item.id}`
    );
    assert.ok(item.imageUrl.startsWith('/assets/destinations/'));
    const diskPath = path.join(process.cwd(), 'public', item.imageUrl);
    assert.ok(fs.existsSync(diskPath), `Missing image asset ${diskPath}`);
    assert.ok(item.sourceName.trim().length > 0);
  }
});

test('parseOverpassBusinessElements maps real craft, food, homestay, and gallery entities without inventing phone numbers or unsafe links', () => {
  const raw: OverpassMarketplaceElement[] = [
    {
      type: 'node',
      id: 901,
      lat: 10.791,
      lon: 79.137,
      tags: {
        craft: 'painter',
        name: 'Kaveri Tanjore Art Studio',
        'addr:street': 'South Main Street',
        'addr:city': 'Thanjavur',
        phone: '+91 4362 230000',
        website: 'https://example-thanjavur-craft.in',
      },
    },
    {
      type: 'way',
      id: 902,
      center: { lat: 9.918, lon: 78.121 },
      tags: {
        amenity: 'restaurant',
        name: 'Madurai Banana Leaf Mess',
        cuisine: 'south_indian;chettinad',
        opening_hours: '11:30-15:30',
        website: 'javascript:alert(1)', // Unsafe URL must be rejected
      },
    },
    {
      type: 'node',
      id: 903,
      lat: 10.174,
      lon: 78.774,
      tags: {
        tourism: 'guest_house',
        name: 'Kanadukathan Courtyard Stay',
      },
    },
    {
      type: 'node',
      id: 904,
      lat: 10.79,
      lon: 79.14,
      tags: {
        shop: 'craft',
        // Missing name -> skipped cleanly
      },
    },
  ];

  const parsed = parseOverpassBusinessElements(
    raw,
    '2026-05-01T10:00:00.000Z',
    'thanjavur',
    'Thanjavur'
  );
  assert.equal(parsed.length, 3);

  const craftItem = parsed[0];
  assert.equal(craftItem.group, 'artisan');
  assert.equal(craftItem.category, 'artisan_paintings');
  assert.equal(craftItem.contactPhone, '+91 4362 230000');
  assert.equal(craftItem.websiteUrl, 'https://example-thanjavur-craft.in');
  assert.equal(craftItem.verificationStatus, 'verified_osm_live');

  const foodItem = parsed[1];
  assert.equal(foodItem.group, 'food');
  assert.equal(foodItem.openingHours, '11:30-15:30');
  assert.equal(foodItem.contactPhone, undefined); // Never fabricated
  assert.equal(foodItem.websiteUrl, undefined); // Unsafe URL rejected

  const homestayItem = parsed[2];
  assert.equal(homestayItem.group, 'homestay');
  assert.equal(homestayItem.sourceUrl, 'https://www.openstreetmap.org/node/903');
});

test('filterMarketplaceListings separates verified entries from unverified community tips and filters by GI tag, specialty, and query', () => {
  installMockLocalStorage();
  const repo = new MarketplaceRepository();
  const tips = repo.addCommunitySubmission({
    name: 'Roadside Pottery Kiln Tip',
    group: 'artisan',
    category: 'pottery_crafts',
    destinationId: 'thanjavur',
    specialtyNote: 'Terracotta lamps',
    description: 'Traveler observed hand-thrown earthen lamps.',
  });

  const combined = [...VERIFIED_OFFICIAL_ARTISAN_LISTINGS, ...tips];

  // When includeUnverified = false, unverified tips must stay excluded
  const verifiedOnly = filterMarketplaceListings(combined, {
    query: '',
    group: 'all',
    subCategory: 'all',
    destinationId: 'all',
    includeUnverified: false,
  });
  assert.ok(verifiedOnly.every((item) => item.verificationStatus !== 'unverified_community'));

  // When includeUnverified = true, the unverified tip appears clearly labeled
  const withTips = filterMarketplaceListings(combined, {
    query: 'Roadside Pottery',
    group: 'all',
    subCategory: 'all',
    destinationId: 'all',
    includeUnverified: true,
  });
  assert.equal(withTips.length, 1);
  assert.equal(withTips[0].verificationStatus, 'unverified_community');

  // GI-tagged filter isolates registered GI entries
  const giOnly = filterMarketplaceListings(combined, {
    query: '',
    group: 'gi_tagged',
    subCategory: 'all',
    destinationId: 'all',
    includeUnverified: false,
  });
  assert.ok(giOnly.length >= 6);
  assert.ok(giOnly.every((item) => Boolean(item.giRegistrationTag)));

  // Kanchipuram search finds silk cluster
  const silkMatches = filterMarketplaceListings(combined, {
    query: 'Kanchipuram',
    group: 'artisan',
    subCategory: 'silk_weaving',
    destinationId: 'all',
    includeUnverified: false,
  });
  assert.equal(silkMatches.length, 1);
  assert.match(silkMatches[0].name, /Kanchipuram/i);
});

test('computeLocalEconomyReport counts verified vs unverified strictly and computes transparent local spend only from real inputs', () => {
  installMockLocalStorage();
  const repo = new MarketplaceRepository();
  const tips = repo.addCommunitySubmission({
    name: 'Unverified Cafe',
    group: 'food',
    category: 'regional_food',
    destinationId: 'madurai',
    specialtyNote: 'Filter tea',
    description: 'User submitted tip.',
  });

  const osmSample = parseOverpassBusinessElements(
    [
      {
        type: 'node',
        id: 1,
        lat: 9.92,
        lon: 78.12,
        tags: { amenity: 'restaurant', name: 'Madurai Heritage Kitchen' },
      },
    ],
    '2026-05-01T10:00:00.000Z',
    'madurai'
  );

  const report = computeLocalEconomyReport({
    officialListings: VERIFIED_OFFICIAL_ARTISAN_LISTINGS,
    osmListings: osmSample,
    communityListings: tips,
    spendingInput: {
      dailyPerPersonINR: 3000,
      travelersCount: 2,
      durationDays: 4,
      stayTier: 'homestay_eco',
      artisanSpendSharePercent: 25,
    },
  });

  assert.equal(report.verifiedOfficialCount, VERIFIED_OFFICIAL_ARTISAN_LISTINGS.length);
  assert.equal(report.verifiedOsmLiveCount, 1);
  assert.equal(report.unverifiedCount, 1);
  assert.equal(
    report.totalVerifiedCount,
    VERIFIED_OFFICIAL_ARTISAN_LISTINGS.length + 1
  );

  // Formula check: 3000 * 2 * 4 = 24,000 gross; homestay_eco retention = 0.88 -> 21,120 retained; 25% -> 5,280
  assert.ok(report.estimatedContribution);
  assert.equal(report.estimatedContribution.grossTripSpendINR, 24000);
  assert.equal(report.estimatedContribution.retainedLocalEconomyINR, 21120);
  assert.equal(report.estimatedContribution.estimatedArtisanAndFoodINR, 5280);

  // Without spending inputs, estimatedContribution remains null (never invented)
  const reportNoInput = computeLocalEconomyReport({
    officialListings: VERIFIED_OFFICIAL_ARTISAN_LISTINGS,
    osmListings: [],
    communityListings: [],
    spendingInput: null,
  });
  assert.equal(reportNoInput.estimatedContribution, null);
});

test('MarketplaceRepository persists offline saved bookmarks and cached OSM hub snapshots cleanly', () => {
  installMockLocalStorage();
  const repo = new MarketplaceRepository();
  const target = VERIFIED_OFFICIAL_ARTISAN_LISTINGS[0];

  const afterAdd = repo.toggleSavedListing(target);
  assert.equal(afterAdd.length, 1);
  assert.equal(repo.loadSavedListings()[0].id, target.id);

  const afterRemove = repo.toggleSavedListing(target);
  assert.equal(afterRemove.length, 0);

  repo.saveOsmCacheForHub('thanjavur', {
    status: 'verified_live',
    providerName: 'OpenStreetMap (Overpass API)',
    providerUrl: 'https://www.openstreetmap.org/',
    queryCenter: { lat: 10.787, lng: 79.1378, label: 'Thanjavur' },
    radiusMeters: 10000,
    fetchedAtIso: '2026-05-01T10:00:00.000Z',
    isCached: false,
    note: 'Cached ok',
    osmListings: [],
  });
  const loadedCache = repo.loadOsmCacheForHub('thanjavur');
  assert.ok(loadedCache);
  assert.equal(loadedCache.status, 'cached_offline');
  assert.equal(loadedCache.isCached, true);

  // Distance attachment check
  const distanced = attachBusinessDistances([target], { lat: 10.7916, lng: 79.1369 });
  assert.ok(typeof distanced[0].distanceKm === 'number' && distanced[0].distanceKm < 0.5);
  assert.equal(attachBusinessDistances([target], null)[0].distanceKm, undefined);
});

test('sanitization helpers and 11-language marketplace translations behave securely and completely', () => {
  assert.equal(sanitizeMarketplaceText('  <script>alert(1)</script>  Craft  '), 'scriptalert(1)/script Craft');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeExternalUrl('https://thanjavur.nic.in/'), 'https://thanjavur.nic.in/');

  for (const lang of SUPPORTED_LANGUAGES) {
    const s = getMarketplaceStrings(lang.code);
    assert.ok(s.navMarketplace.trim().length > 0, `Missing navMarketplace for ${lang.code}`);
    assert.ok(s.pageTitle.trim().length > 0, `Missing pageTitle for ${lang.code}`);
    assert.ok(s.saveOfflineBtn.trim().length > 0, `Missing saveOfflineBtn for ${lang.code}`);
  }
});

test('MarketplaceRepository drops corrupted cache entries without coordinates and enforces unverified status on tampered community tips', () => {
  installMockLocalStorage();
  const repo = new MarketplaceRepository();

  localStorage.setItem(
    'tourx_unverified_community_tips_v1',
    JSON.stringify([
      {
        id: 'spoof-1',
        name: 'Tampered Shop',
        group: 'artisan',
        category: 'silk_weaving',
        district: 'Kanchipuram',
        coordinates: { lat: 12.8342, lng: 79.7036 },
        description: 'Attempted status elevation',
        specialties: ['Silk'],
        imageUrl: '/assets/destinations/kanchipuram.jpg',
        imageAlt: 'Silk',
        verificationStatus: 'verified_official_registry',
        verificationLabel: 'Official Registry',
        sourceName: 'Spoofed',
        lastUpdatedIso: '2026-05-01T00:00:00.000Z',
      },
      {
        id: 'corrupt-2',
        name: 'Missing Coords',
        coordinates: null,
      },
    ])
  );

  const tips = repo.loadCommunitySubmissions();
  assert.equal(tips.length, 1);
  assert.equal(tips[0].id, 'spoof-1');
  assert.equal(tips[0].verificationStatus, 'unverified_community');

  localStorage.setItem(
    'tourx_osm_marketplace_cache_v1_madurai',
    JSON.stringify({
      status: 'verified_live',
      providerName: 'OpenStreetMap (Overpass API)',
      providerUrl: 'https://www.openstreetmap.org/',
      queryCenter: { lat: 9.9195, lng: 78.1193, label: 'Madurai' },
      radiusMeters: 10000,
      fetchedAtIso: '2026-05-01T10:00:00.000Z',
      isCached: false,
      note: 'ok',
      osmListings: [
        { id: 'bad', name: 'No Coords', coordinates: { lat: 'NaN', lng: 78 } },
        {
          id: 'good',
          name: 'Madurai Guild',
          coordinates: { lat: 9.92, lng: 78.12 },
        },
      ],
    })
  );

  const cachedOsm = repo.loadOsmCacheForHub('madurai');
  assert.ok(cachedOsm);
  assert.equal(cachedOsm.osmListings.length, 1);
  assert.equal(cachedOsm.osmListings[0].id, 'good');
});

