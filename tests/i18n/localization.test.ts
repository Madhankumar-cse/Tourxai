import fs from 'node:fs';
import path from 'node:path';
import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  SUPPORTED_LANGUAGES,
  LANGUAGE_META_MAP,
  getTranslation,
  localizeCategory,
  localizeStayTier,
  localizeTransportMode,
  SupportedLanguageCode,
} from '../../src/i18n/translations';
import { DestinationCategory, StayTier, TransportMode } from '../../src/types/tourism';

function detectMixedScriptsInLine(line: string): string[] {
  const scripts = new Set<string>();
  for (const ch of line) {
    const cp = ch.codePointAt(0)!;
    if (cp < 128) continue;
    if (cp === 0x0964 || cp === 0x0965 || cp === 0x200c || cp === 0x200d) continue;
    if ('₂°₹·–—’‘“”•→←±×✓⚠🌐🚀📍🌿⏳'.includes(ch)) continue;
    if (cp >= 0x0b80 && cp <= 0x0bff) scripts.add('TAMIL');
    else if (cp >= 0x0900 && cp <= 0x097f) scripts.add('DEVANAGARI');
    else if (cp >= 0x0980 && cp <= 0x09ff) scripts.add('BENGALI');
    else if (cp >= 0x0c00 && cp <= 0x0c7f) scripts.add('TELUGU');
    else if (cp >= 0x0a80 && cp <= 0x0aff) scripts.add('GUJARATI');
    else if (
      (cp >= 0x0600 && cp <= 0x06ff) ||
      (cp >= 0x0750 && cp <= 0x077f) ||
      (cp >= 0xfb50 && cp <= 0xfdff) ||
      (cp >= 0xfe70 && cp <= 0xfeff)
    )
      scripts.add('ARABIC');
    else if (cp >= 0x0c80 && cp <= 0x0cff) scripts.add('KANNADA');
    else if (cp >= 0x0b00 && cp <= 0x0b7f) scripts.add('ODIA');
    else if (cp >= 0x0d00 && cp <= 0x0d7f) scripts.add('MALAYALAM');
    else scripts.add(`OTHER_U+${cp.toString(16)}`);
  }
  return Array.from(scripts);
}

describe('Localization: 10 Indian Languages & RTL Support', () => {
  const expectedCodes: SupportedLanguageCode[] = [
    'ta', // Tamil (Default)
    'hi', // Hindi
    'bn', // Bengali
    'mr', // Marathi
    'te', // Telugu
    'gu', // Gujarati
    'ur', // Urdu (RTL)
    'kn', // Kannada
    'or', // Odia
    'ml', // Malayalam
    'en', // English
  ];

  test('All 10 required Indian languages plus English are registered', () => {
    assert.strictEqual(SUPPORTED_LANGUAGES.length, 11);
    for (const code of expectedCodes) {
      assert.ok(code in LANGUAGE_META_MAP, `Language ${code} must exist in LANGUAGE_META_MAP`);
      const meta = LANGUAGE_META_MAP[code];
      assert.ok(meta.nativeName.length > 0, `Missing nativeName for ${code}`);
      assert.ok(meta.englishName.length > 0, `Missing englishName for ${code}`);
    }
  });

  test('Urdu is correctly configured with Right-to-Left (RTL) direction', () => {
    assert.strictEqual(LANGUAGE_META_MAP.ur.dir, 'rtl');
    assert.strictEqual(LANGUAGE_META_MAP.ta.dir, 'ltr');
    assert.strictEqual(LANGUAGE_META_MAP.hi.dir, 'ltr');
  });

  test('getTranslation returns populated localized dictionaries and Stage 04 balancing keys for all 11 languages', () => {
    for (const code of expectedCodes) {
      const t = getTranslation(code);
      assert.ok(t.heroKicker.length > 0, `heroKicker missing for ${code}`);
      assert.ok(t.heroHeadline.length > 0, `heroHeadline missing for ${code}`);
      assert.ok(t.ctaPlanJourney.length > 0, `ctaPlanJourney missing for ${code}`);
      assert.ok(t.navOverview.length > 0, `navOverview missing for ${code}`);
      assert.ok(t.navDestinations.length > 0, `navDestinations missing for ${code}`);
      assert.ok(t.navPlanner.length > 0, `navPlanner missing for ${code}`);
      assert.ok(t.navSustainability.length > 0, `navSustainability missing for ${code}`);
      assert.ok(t.tabBalancingEngine.length > 0, `tabBalancingEngine missing for ${code}`);
      assert.ok(t.detectBalanceBtn.length > 0, `detectBalanceBtn missing for ${code}`);
      assert.ok(t.applyBalancedAlternativeBtn.length > 0, `applyBalancedAlternativeBtn missing for ${code}`);
      assert.ok(t.loadPeakHubSampleBtn.length > 0, `loadPeakHubSampleBtn missing for ${code}`);
      assert.ok(t.filterAllCategories.includes('(5)'), `Expected consistent (5) in filterAllCategories for ${code}`);
      assert.ok(t.filterAllRegions.includes('(5)'), `Expected consistent (5) in filterAllRegions for ${code}`);
    }
  });

  test('Tamil budgetRowTransport uses pure Tamil copy without Arabic or mixed script', () => {
    const ta = getTranslation('ta');
    assert.strictEqual(ta.budgetRowTransport, 'நகரங்களுக்கு இடையேயான & உள்ளூர் போக்குவரத்து');
    assert.doesNotMatch(ta.budgetRowTransport, /[\u0600-\u06FF]/);
  });

  test('All domain enum localizers return human-readable strings for all 11 languages including English', () => {
    const categories = Object.values(DestinationCategory);
    const transports: TransportMode[] = ['rail_bus', 'ev_train_hybrid', 'private_sedan', 'suv_self_drive'];
    const stayTiers: StayTier[] = ['homestay_eco', 'comfort_hotel', 'heritage_boutique'];

    for (const code of expectedCodes) {
      for (const cat of categories) {
        const localized = localizeCategory(cat, code);
        assert.ok(localized.length > 0);
      }
      for (const mode of transports) {
        const localized = localizeTransportMode(mode, code);
        assert.notStrictEqual(localized, mode, `Transport mode ${mode} leaked raw key for ${code}`);
      }
      for (const tier of stayTiers) {
        const localized = localizeStayTier(tier, code);
        assert.notStrictEqual(localized, tier, `Stay tier ${tier} leaked raw key for ${code}`);
      }
    }
  });

  test('All i18n dictionaries contain zero cross-script homoglyph corruption', () => {
    const i18nDir = path.resolve(process.cwd(), 'src/i18n');
    const files = fs.readdirSync(i18nDir).filter((f) => f.endsWith('.ts'));
    const violations: string[] = [];

    for (const file of files) {
      const lines = fs.readFileSync(path.join(i18nDir, file), 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        const scripts = detectMixedScriptsInLine(line);
        if (scripts.length > 1 || scripts.some((s) => s.startsWith('OTHER_'))) {
          violations.push(`${file}:${idx + 1} [${scripts.join(', ')}]`);
        }
      });
    }

    assert.deepStrictEqual(
      violations,
      [],
      `Found cross-script homoglyph violations: ${violations.join('; ')}`
    );
  });
});

