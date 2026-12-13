import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations';

describe('Data Integrity: Authentic Real Destination Photographs Audit', () => {
  test('All 28 destinations are present with valid coordinates and unique IDs', () => {
    assert.strictEqual(TAMIL_NADU_DESTINATIONS.length, 28, 'Should have exactly 28 destinations');
    const ids = new Set<string>();
    for (const dest of TAMIL_NADU_DESTINATIONS) {
      assert.ok(!ids.has(dest.id), `Duplicate destination ID detected: ${dest.id}`);
      ids.add(dest.id);
      assert.ok(dest.coordinates.lat >= 8.0 && dest.coordinates.lat <= 14.0, `Latitude out of Tamil Nadu range: ${dest.coordinates.lat}`);
      assert.ok(dest.coordinates.lng >= 76.0 && dest.coordinates.lng <= 81.0, `Longitude out of Tamil Nadu range: ${dest.coordinates.lng}`);
    }
  });

  test('Every destination uses a locally bundled authentic photograph in /public/assets/destinations/', () => {
    const publicRoot = path.resolve(process.cwd(), 'public');
    for (const dest of TAMIL_NADU_DESTINATIONS) {
      assert.ok(
        !dest.imageUrl.startsWith('/src/assets/images/'),
        `Destination ${dest.id} is still using generated placeholder asset: ${dest.imageUrl}`
      );
      assert.strictEqual(
        dest.imageUrl,
        `/assets/destinations/${dest.id}.jpg`,
        `Destination ${dest.id} must map to local verified asset /assets/destinations/${dest.id}.jpg`
      );

      const diskPath = path.join(publicRoot, dest.imageUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing local image file on disk for ${dest.id}: ${diskPath}`);

      const buf = fs.readFileSync(diskPath);
      assert.ok(buf.byteLength > 15_000, `Image file too small (<15KB) for ${dest.id}: ${buf.byteLength} bytes`);

      const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
      const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
      const isWebp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
      assert.ok(isJpeg || isPng || isWebp, `Invalid image magic bytes for ${dest.id} at ${diskPath}`);
    }
  });

  test('Every destination contains verified photographic attribution and license provenance', () => {
    for (const dest of TAMIL_NADU_DESTINATIONS) {
      assert.ok(dest.photoAttribution, `Destination ${dest.id} is missing photoAttribution`);
      assert.strictEqual(dest.photoAttribution.isAuthenticPhotograph, true);
      assert.ok(dest.photoAttribution.author.length > 0, `Destination ${dest.id} missing photographer author`);
      assert.ok(dest.photoAttribution.license.length > 0, `Destination ${dest.id} missing license`);
      assert.ok(dest.photoAttribution.licenseUrl.startsWith('http'), `Destination ${dest.id} missing valid licenseUrl`);
      assert.ok(dest.photoAttribution.sourcePageUrl.startsWith('https://commons.wikimedia.org/wiki/File:'), `Destination ${dest.id} missing Wikimedia Commons sourcePageUrl`);
    }
  });

  test('Heritage capitals and natural sanctuaries map to exact authentic landmark sources', () => {
    const mamallapuram = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'mamallapuram');
    assert.ok(mamallapuram?.photoAttribution?.sourcePageUrl.includes('Shore_Temple'), 'Mamallapuram must feature Shore Temple');
    assert.ok(mamallapuram?.imageAlt.toLowerCase().includes('shore temple'), 'Mamallapuram alt must describe Shore Temple');

    const madurai = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'madurai');
    assert.ok(madurai?.photoAttribution?.sourcePageUrl.includes('MEENAKSHI_TEMPLE'), 'Madurai must feature Meenakshi Temple');

    const thanjavur = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'thanjavur');
    assert.ok(thanjavur?.photoAttribution?.sourcePageUrl.includes('Brihadisvara_Temple'), 'Thanjavur must feature Brihadeeswarar Temple');

    const rameswaram = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'rameswaram');
    assert.ok(rameswaram?.photoAttribution?.sourcePageUrl.includes('Pamban_Bridge'), 'Rameswaram must feature Pamban Bridge');

    const kanyakumari = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'kanyakumari');
    assert.ok(kanyakumari?.photoAttribution?.sourcePageUrl.includes('Thiruvalluvar_Statue'), 'Kanyakumari must feature Thiruvalluvar Statue');

    const ooty = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'ooty-udhagamandalam');
    assert.ok(ooty?.photoAttribution?.sourcePageUrl.includes('Nilgiri_Mountain_Railway'), 'Ooty must feature Nilgiri Mountain Railway landscape');

    const kodaikanal = TAMIL_NADU_DESTINATIONS.find((d) => d.id === 'kodaikanal');
    assert.ok(kodaikanal?.photoAttribution?.sourcePageUrl.includes('Kodaikanal_Lake'), 'Kodaikanal must feature Kodaikanal Lake');
  });
});
