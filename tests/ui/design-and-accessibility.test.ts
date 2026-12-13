import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { TAMIL_NADU_DESTINATIONS } from '../../src/data/destinations.ts';
import { AboutMethodology } from '../../src/components/AboutMethodology.tsx';
import { DestinationExplorer } from '../../src/components/DestinationExplorer.tsx';
import { SustainabilityDashboard } from '../../src/components/SustainabilityDashboard.tsx';
import {
  Button,
  EmptyStateCard,
  FeedbackBanner,
  ModalShell,
  SectionHeader,
  SurfaceCard,
} from '../../src/components/ui/DesignSystem.tsx';
import { DestinationCategory, TripPreferences } from '../../src/types/tourism.ts';
import { buildDeterministicItinerary } from '../../src/utils/calculations.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '../..');

const LEGACY_TOKENS = [
  '0D3B38',
  '114B47',
  'FAF6F0',
  'FFFDF9',
  'B47B26',
  '99651B',
  '134448',
  '132422',
  '0B2725',
  '0E211F',
  '0E2B2A',
  '0F766E',
  '0D9488',
  '2DD4BF',
  '5EEAD4',
  'teal-',
];

function collectCodeFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectCodeFiles(full));
    } else if (/\.(ts|tsx|css|html)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

test('Design System: Premium Brown palette tokens are defined and zero legacy teal/off-tone tokens remain', () => {
  const indexCss = fs.readFileSync(path.join(ROOT_DIR, 'src/index.css'), 'utf-8');
  assert.match(indexCss, /--tn-cream:\s*#FAF4EB/i);
  assert.match(indexCss, /--tn-ivory:\s*#FFFDF8/i);
  assert.match(indexCss, /--tn-espresso:\s*#2A1810/i);
  assert.match(indexCss, /--tn-chocolate:\s*#462A1D/i);
  assert.match(indexCss, /--tn-caramel:\s*#A46434/i);
  assert.match(indexCss, /--tn-forest:\s*#1F5E3B/i);
  assert.match(indexCss, /prefers-reduced-motion:\s*reduce/i);
  assert.match(indexCss, /:focus-visible/);

  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf-8');
  assert.match(indexHtml, /name="theme-color"\s+content="#2A1810"/i);
  assert.match(indexHtml, /bg-\[#FAF4EB\]/);

  const filesToAudit = [
    ...collectCodeFiles(path.join(ROOT_DIR, 'src')),
    path.join(ROOT_DIR, 'index.html'),
    path.join(ROOT_DIR, 'vite.config.ts'),
  ];

  for (const filePath of filesToAudit) {
    const content = fs.readFileSync(filePath, 'utf-8');
    for (const token of LEGACY_TOKENS) {
      assert.equal(
        content.toLowerCase().includes(token.toLowerCase()),
        false,
        `Found forbidden legacy design token "${token}" in ${path.relative(ROOT_DIR, filePath)}`
      );
    }
  }
});

test('PWA & Assets: Web App Manifest config, PNG/SVG icons, and all 28 local destination photos exist and are non-empty', () => {
  const viteConfig = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf-8');
  assert.match(viteConfig, /theme_color:\s*'#2A1810'/);
  assert.match(viteConfig, /background_color:\s*'#FAF4EB'/);
  assert.match(viteConfig, /display:\s*'standalone'/);
  assert.match(viteConfig, /handler:\s*'NetworkOnly'/);

  const requiredPublicIcons = [
    'public/icon.svg',
    'public/apple-touch-icon.png',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
  ];

  for (const relPath of requiredPublicIcons) {
    const full = path.join(ROOT_DIR, relPath);
    assert.equal(fs.existsSync(full), true, `Missing required PWA asset: ${relPath}`);
    assert.ok(fs.statSync(full).size > 200, `PWA asset appears empty: ${relPath}`);
  }

  for (const dest of TAMIL_NADU_DESTINATIONS) {
    const assetRel = dest.imageUrl.replace(/^\//, '');
    const full = path.join(ROOT_DIR, 'public', assetRel);
    assert.equal(
      fs.existsSync(full),
      true,
      `Missing bundled destination photo for ${dest.id}: public/${assetRel}`
    );
    assert.ok(fs.statSync(full).size > 1000, `Destination photo too small: ${assetRel}`);
  }
});

test('UI & Accessibility SSR: Core design primitives and views render semantic landmarks, headings, and responsive layouts without runtime errors', () => {
  const primitivesHtml = renderToString(
    React.createElement(
      React.Fragment,
      null,
      React.createElement(SectionHeader, {
        kicker: 'Tamil Nadu Atlas',
        title: 'Curated Circuits',
        subtitle: 'Verified heritage and highland routes',
      }),
      React.createElement(
        SurfaceCard,
        { interactive: true, selected: true },
        React.createElement(Button, { variant: 'primary' }, 'Plan Route'),
        React.createElement(Button, { variant: 'accent' }, '3D Map')
      ),
      React.createElement(FeedbackBanner, {
        tone: 'info',
        message: 'Offline mode ready',
        onDismiss: () => undefined,
      }),
      React.createElement(ModalShell, {
        isOpen: true,
        onClose: () => undefined,
        labelledBy: 'dialog-heading',
        children: React.createElement('h2', { id: 'dialog-heading' }, 'Inspector'),
      }),
      React.createElement(EmptyStateCard, {
        title: 'No Stops Selected',
        description: 'Select at least one destination.',
      })
    )
  );

  assert.match(primitivesHtml, /<h1[^>]*>Curated Circuits<\/h1>/);
  assert.match(primitivesHtml, /role="dialog"/);
  assert.match(primitivesHtml, /aria-modal="true"/);
  assert.match(primitivesHtml, /aria-labelledby="dialog-heading"/);
  assert.match(primitivesHtml, /aria-label="Dismiss notification"/);
  assert.match(primitivesHtml, /bg-\[#2A1810\]/);
  assert.match(primitivesHtml, /bg-\[#A46434\]/);

  const aboutHtml = renderToString(
    React.createElement(AboutMethodology, {
      destinationsCount: TAMIL_NADU_DESTINATIONS.length,
      selectedLanguage: 'en',
      onSelectLanguage: () => undefined,
      onNavigateToPlanner: () => undefined,
      onNavigateToExplorer: () => undefined,
    })
  );
  assert.match(aboutHtml, /<h1[^>]*>/);
  assert.match(aboutHtml, /aria-labelledby="lang-center-heading"/);
  assert.match(aboutHtml, /aria-labelledby="provenance-heading"/);
  assert.match(aboutHtml, /sm:grid-cols-2 lg:grid-cols-3/);

  const explorerHtml = renderToString(
    React.createElement(DestinationExplorer, {
      destinations: TAMIL_NADU_DESTINATIONS,
      selectedIds: ['thanjavur', 'madurai'],
      selectedLanguage: 'en',
      onToggleDestinationInTrip: () => undefined,
      onReplaceDestinationInTrip: () => undefined,
      onNavigateToPlanner: () => undefined,
    })
  );
  assert.match(explorerHtml, /<h1[^>]*>/);
  assert.match(explorerHtml, /Thanjavur/);
  assert.match(explorerHtml, /Madurai/);

  const prefs: TripPreferences = {
    startingCity: 'Chennai',
    durationDays: 3,
    travelersCount: 2,
    totalBudgetINR: 28000,
    transportMode: 'ev_train_hybrid',
    stayTier: 'homestay_eco',
    selectedCategories: [DestinationCategory.HERITAGE],
    prioritizeHiddenGems: true,
    enableDynamicBalancing: true,
    pacePreference: 'balanced',
    selectedDestinationIds: ['kanchipuram', 'thanjavur', 'madurai'],
  };
  const itinerary = buildDeterministicItinerary(prefs, TAMIL_NADU_DESTINATIONS);

  const sustainHtml = renderToString(
    React.createElement(SustainabilityDashboard, {
      currentItinerary: itinerary,
      destinations: TAMIL_NADU_DESTINATIONS,
      selectedLanguage: 'en',
      onUpdatePreferences: () => undefined,
      onNavigateToPlanner: () => undefined,
    })
  );
  assert.match(sustainHtml, /<h1[^>]*>/);
  assert.match(sustainHtml, /sm:grid-cols-2 lg:grid-cols-4/);
  assert.match(sustainHtml, /tabular-nums/);
});
