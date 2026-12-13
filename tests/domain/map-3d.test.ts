import assert from 'node:assert/strict';
import test from 'node:test';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';
import {
  TN_BOUNDS,
  buildArchedPathPoints3D,
  findOotyHub,
  getApproximateElevationLabel,
  getDestinationMarkerCategory3D,
  latLngToWorldXZ,
  tamilNaduElevationAt,
  tamilNaduLandMask,
  worldGroundHeightAt,
  worldXZToLatLng,
} from '../../src/domain/map-3d';

test('latLngToWorldXZ and worldXZToLatLng form an accurate invertible projection across all 28 destinations', () => {
  assert.equal(TAMIL_NADU_DESTINATIONS.length, 28);

  for (const dest of TAMIL_NADU_DESTINATIONS) {
    const { x, z } = latLngToWorldXZ(
      dest.coordinates.lat,
      dest.coordinates.lng
    );
    assert.ok(Number.isFinite(x) && Number.isFinite(z));
    assert.ok(Math.abs(x) <= TN_BOUNDS.worldWidth / 2 + 0.5);
    assert.ok(Math.abs(z) <= TN_BOUNDS.worldDepth / 2 + 0.5);
    assert.ok(
      tamilNaduLandMask(dest.coordinates.lat, dest.coordinates.lng) > 0.1,
      `Expected ${dest.id} to lie on Tamil Nadu landmass`
    );

    const roundTrip = worldXZToLatLng(x, z);
    assert.ok(
      Math.abs(roundTrip.lat - dest.coordinates.lat) < 1e-4,
      `Latitude round-trip mismatch for ${dest.id}`
    );
    assert.ok(
      Math.abs(roundTrip.lng - dest.coordinates.lng) < 1e-4,
      `Longitude round-trip mismatch for ${dest.id}`
    );
  }
});

test('tamilNaduElevationAt distinguishes Nilgiris/Western Ghats mountains from coastal Tamil Nadu', () => {
  const ooty = TAMIL_NADU_DESTINATIONS.find((d) =>
    d.id.includes('ooty')
  );
  const kodaikanal = TAMIL_NADU_DESTINATIONS.find((d) =>
    d.id.includes('kodaikanal')
  );
  const mamallapuram = TAMIL_NADU_DESTINATIONS.find(
    (d) => d.id === 'mamallapuram'
  );
  const rameswaram = TAMIL_NADU_DESTINATIONS.find(
    (d) => d.id === 'rameswaram'
  );

  assert.ok(ooty && kodaikanal && mamallapuram && rameswaram);

  const ootyElev = tamilNaduElevationAt(
    ooty.coordinates.lat,
    ooty.coordinates.lng
  );
  const kodaiElev = tamilNaduElevationAt(
    kodaikanal.coordinates.lat,
    kodaikanal.coordinates.lng
  );
  const shoreElev = tamilNaduElevationAt(
    mamallapuram.coordinates.lat,
    mamallapuram.coordinates.lng
  );
  const islandElev = tamilNaduElevationAt(
    rameswaram.coordinates.lat,
    rameswaram.coordinates.lng
  );

  assert.ok(
    ootyElev > shoreElev + 1.0,
    `Expected Nilgiris (${ootyElev}) significantly higher than Coromandel Coast (${shoreElev})`
  );
  assert.ok(
    kodaiElev > islandElev + 0.8,
    `Expected Palani Hills (${kodaiElev}) higher than Rameswaram coast (${islandElev})`
  );

  const labelOoty = getApproximateElevationLabel(ooty);
  const labelCoast = getApproximateElevationLabel(mamallapuram);
  assert.ok(labelOoty.includes('2,240 m'));
  assert.ok(labelCoast.includes('Coastal'));
});

test('tamilNaduLandMask separates interior Tamil Nadu from deep Bay of Bengal ocean', () => {
  const chennaiMask = tamilNaduLandMask(13.08, 80.27);
  const maduraiMask = tamilNaduLandMask(9.92, 78.12);
  const offshoreBay = tamilNaduLandMask(11.5, 81.2);

  assert.ok(maduraiMask > 0.8);
  assert.ok(chennaiMask > 0.25);
  assert.ok(offshoreBay < 0.05);

  const maduraiXZ = latLngToWorldXZ(9.92, 78.12);
  const offshoreXZ = latLngToWorldXZ(11.5, 81.2);
  const groundMadurai = worldGroundHeightAt(maduraiXZ.x, maduraiXZ.z);
  const groundOffshore = worldGroundHeightAt(offshoreXZ.x, offshoreXZ.z);
  assert.ok(groundMadurai > groundOffshore);
});

test('getDestinationMarkerCategory3D covers heritage, nature, beach, and hidden_gem markers across dataset', () => {
  const counts = {
    heritage: 0,
    nature: 0,
    beach: 0,
    hidden_gem: 0,
  };

  for (const dest of TAMIL_NADU_DESTINATIONS) {
    const cat = getDestinationMarkerCategory3D(dest);
    counts[cat]++;
  }

  assert.ok(counts.heritage > 0, 'Expected heritage 3D markers');
  assert.ok(counts.nature > 0, 'Expected nature 3D markers');
  assert.ok(counts.beach > 0, 'Expected beach 3D markers');
  assert.ok(counts.hidden_gem > 0, 'Expected hidden_gem 3D markers');
  assert.equal(
    counts.heritage + counts.nature + counts.beach + counts.hidden_gem,
    TAMIL_NADU_DESTINATIONS.length
  );
});

test('buildArchedPathPoints3D builds an elevated curved trajectory between endpoints', () => {
  const ooty = TAMIL_NADU_DESTINATIONS.find((d) =>
    d.id.includes('ooty')
  )!;
  const mamallapuram = TAMIL_NADU_DESTINATIONS.find(
    (d) => d.id === 'mamallapuram'
  )!;
  const pts = buildArchedPathPoints3D(
    ooty.coordinates,
    mamallapuram.coordinates,
    16,
    1.5
  );

  assert.equal(pts.length, 17);
  assert.ok(pts[0].y > 0);
  assert.ok(pts[16].y > 0);
  const endpointAvgY = (pts[0].y + pts[16].y) / 2;
  assert.ok(pts[8].y > endpointAvgY);
});

test('findOotyHub locates the Ooty popular hub within TN_BOUNDS', () => {
  const ooty = findOotyHub(TAMIL_NADU_DESTINATIONS);
  assert.ok(ooty);
  assert.equal(ooty.typicalDemandLevel, 'High');
  assert.ok(
    ooty.coordinates.lat >= TN_BOUNDS.minLat &&
      ooty.coordinates.lat <= TN_BOUNDS.maxLat
  );
});

test('computeCategoryCameraTarget3D returns calibrated overview fallback and cluster-aware framing', async () => {
  const { computeCategoryCameraTarget3D } = await import('../../src/domain/map-3d');

  const emptyFraming = computeCategoryCameraTarget3D([]);
  assert.equal(emptyFraming.position.y, 15.5);
  assert.equal(emptyFraming.target.x, 0);

  const hills = TAMIL_NADU_DESTINATIONS.filter((d) =>
    d.id.includes('ooty') || d.id.includes('kotagiri')
  );
  const hillFraming = computeCategoryCameraTarget3D(hills);
  assert.ok(hillFraming.position.y < 14, 'Expected tighter zoom over Nilgiris cluster');
  assert.ok(hillFraming.target.y > 0.8, 'Expected elevated target over mountain cluster');
  assert.ok(Number.isFinite(hillFraming.position.x));
  assert.ok(Number.isFinite(hillFraming.position.z));
});

