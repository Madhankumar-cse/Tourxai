import React from 'react';
import { Check, ExternalLink, Globe } from 'lucide-react';
import {
  getTranslation,
  SUPPORTED_LANGUAGES,
  SupportedLanguageCode,
} from '../i18n/translations';
import { AI_MODELS } from '../config/aiModels';
import { Button, SectionHeader } from './ui/DesignSystem';

interface AboutMethodologyProps {
  destinationsCount: number;
  selectedLanguage: SupportedLanguageCode;
  onSelectLanguage: (code: SupportedLanguageCode) => void;
  onNavigateToPlanner: () => void;
  onNavigateToExplorer: () => void;
}

export const AboutMethodology: React.FC<AboutMethodologyProps> = ({
  destinationsCount,
  selectedLanguage,
  onSelectLanguage,
  onNavigateToPlanner,
  onNavigateToExplorer,
}) => {
  const t = getTranslation(selectedLanguage);

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-8 py-12 space-y-12">
      {/* Header */}
      <SectionHeader
        kicker={t.aboutKicker}
        title={t.aboutTitle}
        subtitle={t.aboutSubtitle}
      />

      {/* SECTION 0: 10-INDIAN-LANGUAGE LOCALIZATION & ACCESSIBILITY CENTER */}
      <section
        aria-labelledby="lang-center-heading"
        className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DFCEB8]">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A1810] mb-1">
              <Globe className="w-4 h-4 text-[#A46434] shrink-0" />
              <span>{t.languageModalTitle}</span>
            </div>
            <h2
              id="lang-center-heading"
              className="font-display text-2xl font-semibold text-stone-900"
            >
              {t.localizationQAHeading}
            </h2>
            <p className="text-xs text-stone-600 mt-1 max-w-2xl">
              {t.localizationQASubtitle}
            </p>
          </div>
        </div>

        {/* Interactive 10-Language + English Grid with Native Script, Locale Code, Direction & Review Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isSelected = selectedLanguage === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => onSelectLanguage(lang.code)}
                className={`p-4 rounded-xl border text-start transition-colors flex flex-col justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? 'bg-[#2A1810] text-white border-[#2A1810]'
                    : 'bg-[#FAF4EB]/70 text-[#2A1810] border-[#DFCEB8] hover:border-[#A46434]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div>
                    <div className="text-lg font-semibold leading-snug">
                      {lang.nativeName}
                    </div>
                    <div
                      className={`text-xs font-mono mt-0.5 ${
                        isSelected ? 'text-amber-300' : 'text-stone-500'
                      }`}
                    >
                      {lang.englishName} · {lang.localeTag} ·{' '}
                      {lang.dir.toUpperCase()}
                    </div>
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/15 text-amber-300 px-2 py-0.5 rounded">
                      <Check className="w-3 h-3 shrink-0" />
                      <span>{t.currentLanguageBadge}</span>
                    </span>
                  )}
                </div>

                <p
                  className={`text-[11px] leading-relaxed ${
                    isSelected ? 'text-stone-200' : 'text-stone-600'
                  }`}
                >
                  {lang.reviewNote}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4-Column Data Provenance Matrix */}
      <section aria-labelledby="provenance-heading" className="space-y-6">
        <div>
          <h2
            id="provenance-heading"
            className="font-display text-2xl font-semibold text-stone-900"
          >
            {t.provenanceHeading}
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            {t.provenanceSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-2">
            <h3 className="font-display text-lg font-semibold text-emerald-900">
              {t.catATitle}
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              {t.catADesc}
            </p>
          </div>

          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-2">
            <h3 className="font-display text-lg font-semibold text-[#854E25]">
              {t.catBTitle}
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              {t.catBDesc}
            </p>
          </div>

          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-2">
            <h3 className="font-display text-lg font-semibold text-[#2A1810]">
              {t.catCTitle}
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              {t.catCDesc}
            </p>
          </div>

          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-2">
            <h3 className="font-display text-lg font-semibold text-[#2A1810]">
              {t.catDTitle}
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              {t.catDDesc}
            </p>
          </div>
        </div>

        <div className="p-4 bg-[#FAF4EB] border border-[#DFCEB8] rounded-xl text-xs text-stone-700 leading-relaxed">
          {t.linguisticReviewNotice}
        </div>
      </section>

      {/* Security & Full-Stack Architecture */}
      <section className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 sm:p-8 space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#2A1810]">
          02. Full-Stack Security & Server-Side AI Governance
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-stone-600 leading-relaxed pt-2">
          <div>
            <h3 className="font-semibold text-[#2A1810] mb-1">
              Server-Only Gemini API Keys
            </h3>
            <p>
              All calls to <span className="font-mono">@google/genai</span> (<span className="font-mono">{AI_MODELS.COPILOT}</span>) execute exclusively inside our Node.js Express backend (<span className="font-mono">/api/ai/plan-trip</span>, <span className="font-mono">/api/ai/copilot</span>, and <span className="font-mono">/api/ai/storyteller</span>). API secrets are never bundled or exposed to client browser code.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[#2A1810] mb-1">
              Grounded Structured Outputs
            </h3>
            <p>
              Rather than allowing an LLM to guess distances or sum budgets, our deterministic TypeScript calculation engine computes the route sequence, INR budget table, and 4-pillar Sustainability Score first, then passes the verified route to Gemini AI for cultural narrative synthesis in all 10 Indian languages.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[#2A1810] mb-1">
              Primary Official References
            </h3>
            <ul className="space-y-1.5">
              <li>
                <a
                  href="https://www.tamilnadutourism.tn.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#2A1810] hover:text-[#854E25] underline underline-offset-4"
                >
                  <span>Tamil Nadu Tourism Development Corp (TTDC)</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </li>
              <li>
                <a
                  href="https://whc.unesco.org/en/statesparties/in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#2A1810] hover:text-[#854E25] underline underline-offset-4"
                >
                  <span>UNESCO World Heritage India Dossiers</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.tnarch.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#2A1810] hover:text-[#854E25] underline underline-offset-4"
                >
                  <span>TN Dept. of Archaeology (Keeladi & Monuments)</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-4 border-t border-[#DFCEB8] flex flex-wrap gap-3">
          <Button
            variant="primary"
            size="md"
            onClick={onNavigateToPlanner}
          >
            {t.navPlanner}
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={onNavigateToExplorer}
          >
            {t.navDestinations} ({destinationsCount})
          </Button>
        </div>
      </section>
    </div>
  );
};
