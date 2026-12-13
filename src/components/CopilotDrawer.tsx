import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CopilotMessage,
  GeneratedItinerary,
  StayTier,
  TransportMode,
} from '../types/tourism';

import {
  getTranslation,
  LANGUAGE_META_MAP,
  SupportedLanguageCode,
} from '../i18n/translations';
import { ModalShell } from './ui/DesignSystem';

interface CopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentItinerary: GeneratedItinerary;
  selectedLanguage: SupportedLanguageCode;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  onApplyCopilotAction: (action: {
    swapDestinationId?: string;
    setTransportMode?: TransportMode;
    setStayTier?: StayTier;
  }) => void;
}

const QUICK_PROMPTS_BY_LANG: Partial<Record<SupportedLanguageCode, string[]>> = {
  ta: [
    'ஊட்டிக்குப் பதிலாக அமைதியான கோத்தகிரி தேயிலைத் தோட்டப் பயணத்தை பரிந்துரைக்கவும்',
    'எனது பயணத்தின் கார்பன் உமிழ்வைக் குறைத்து ₹3,000 சேமிப்பது எப்படி?',
    'கும்பகோணத்திலிருந்து செல்லக்கூடிய சோழர் கோயில்கள் மற்றும் வெண்கலச் சிற்பக் கிராமங்கள் எவை?',
    'செட்டிநாடு ஆத்தங்குடி கற்கள் மற்றும் காரைக்குடி ரயில் வசதி பற்றி கூறுங்கள்',
  ],
  hi: [
    'ऊटी के स्थान पर शांत कोटागिरी चाय बागान यात्रा का सुझाव दें',
    'मैं अपने यात्रा कार्यक्रम के कार्बन उत्सर्जन को कैसे कम करूँ और ₹3,000 बचाऊँ?',
    'कुंभकोणम से कौन से चोल मंदिर और कांस्य शिल्प गाँव देखे जा सकते हैं?',
    'चेट्टिनाड अथांगुडी टाइल्स और कराइकुडी रेल संपर्क के बारे में बताएं',
  ],
};

const DEFAULT_QUICK_PROMPTS = [
  'Suggest a quiet Nilgiris alternative to Ooty with shola forest walks',
  'How can I cut my current itinerary carbon footprint and save ₹3,000?',
  'Which UNESCO Chola temples and bronze-casting villages can I reach from Kumbakonam?',
  'Tell me about Chettinad Athangudi tiles and Karaikudi rail connections',
];

export const CopilotDrawer: React.FC<CopilotDrawerProps> = ({
  isOpen,
  onClose,
  currentItinerary,
  selectedLanguage,
  initialPrompt,
  onClearInitialPrompt,
  onApplyCopilotAction,
}) => {
  const t = getTranslation(selectedLanguage);
  const langMeta = LANGUAGE_META_MAP[selectedLanguage];

  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content: t.copilotWelcomeMessage,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      sourceLabel: `Gemini AI (${langMeta?.nativeName})`,
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [appliedActionIds, setAppliedActionIds] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Update welcome message when language switches
  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === 'welcome-msg'
          ? {
              ...m,
              content: t.copilotWelcomeMessage,
              sourceLabel: `Gemini AI (${langMeta?.nativeName})`,
            }
          : m
      )
    );
  }, [selectedLanguage, t.copilotWelcomeMessage, langMeta]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen && initialPrompt) {
      handleSendMessage(initialPrompt);
      if (onClearInitialPrompt) onClearInitialPrompt();
    }
  }, [isOpen, initialPrompt]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? inputValue).trim();
    if (!query || isLoading) return;

    const userMsg: CopilotMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputValue('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/ai/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          currentItinerary,
          languageCode: selectedLanguage,
          languageName: langMeta?.englishName || 'Tamil',
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Copilot request failed.');
      }

      const assistantMsg: CopilotMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        sourceLabel:
          data.sourceLabel || `Gemini AI (${langMeta?.nativeName})`,
        suggestedItineraryAction: data.suggestedAction,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg: CopilotMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content:
          err instanceof Error
            ? err.message
            : 'Unable to reach the server right now. Please try again.',
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        sourceLabel: t.offlineCuratedBadge,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const quickPrompts =
    t.copilotQuickPrompts ||
    QUICK_PROMPTS_BY_LANG[selectedLanguage] ||
    DEFAULT_QUICK_PROMPTS;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="copilot-drawer-title"
      position="right"
      backdropClassName="bg-black/50"
    >
      <div className="bg-[#FAF4EB] w-full max-w-lg h-full flex flex-col border-s border-[#DFCEB8] shadow-2xl">
        {/* Drawer Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#FFFDF8] border-b border-[#DFCEB8] flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium text-[#854E25]">
              {t.copilotSubtitle} · {langMeta?.nativeName}
            </p>
            <h2
              id="copilot-drawer-title"
              className="font-display text-lg font-semibold text-[#2A1810]"
            >
              {t.copilotButtonLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.ctaClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center p-2 text-stone-600 hover:text-[#2A1810] hover:bg-[#E8DAC8]/50 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active Itinerary Context Bar */}
        <div className="px-6 py-2.5 bg-[#2A1810] text-stone-100 text-xs flex items-center justify-between gap-2">
          <span className="truncate">
            <strong>{currentItinerary.title}</strong>
          </span>
          <span className="font-mono tabular-nums text-amber-300 shrink-0">
            Eco {currentItinerary.sustainability.totalScore}/100 · ₹
            {currentItinerary.budget.grandTotalINR.toLocaleString('en-IN')}
          </span>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isActionApplied = appliedActionIds.includes(msg.id);
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isUser ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-xl p-4 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-[#2A1810] text-white'
                      : 'bg-[#FFFDF8] border border-[#DFCEB8] text-stone-800'
                  }`}
                >
                  {!isUser && msg.sourceLabel && (
                    <div className="text-[11px] text-stone-600 mb-1.5 font-medium">
                      {msg.sourceLabel} · {msg.timestamp}
                    </div>
                  )}
                  <p className="whitespace-pre-line">{msg.content}</p>

                  {/* 1-Click Action Button if Gemini suggests an itinerary modification */}
                  {msg.suggestedItineraryAction && (
                    <div className="mt-3 pt-3 border-t border-stone-100">
                      <p className="text-[11px] text-stone-500 mb-2">
                        {msg.suggestedItineraryAction.description}
                      </p>
                      <button
                        type="button"
                        disabled={isActionApplied}
                        onClick={() => {
                          if (!msg.suggestedItineraryAction) return;
                          onApplyCopilotAction({
                            swapDestinationId:
                              msg.suggestedItineraryAction.swapDestinationId,
                            setTransportMode:
                              msg.suggestedItineraryAction.setTransportMode,
                            setStayTier:
                              msg.suggestedItineraryAction.setStayTier,
                          });
                          setAppliedActionIds((prev) => [...prev, msg.id]);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          isActionApplied
                            ? 'bg-emerald-800 text-white'
                            : 'bg-[#A46434] text-white hover:bg-[#854E25]'
                        }`}
                      >
                        {isActionApplied ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.copilotActionAppliedBtn}</span>
                          </>
                        ) : (
                          <span>{msg.suggestedItineraryAction.label}</span>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-stone-600 p-3 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl w-fit">
              <Loader2 className="w-4 h-4 animate-spin text-[#2A1810] shrink-0" />
              <span>{t.narratingLoadingText}</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Prompts */}
        <div className="px-6 py-3 bg-[#E8DAC8]/55 border-t border-[#DFCEB8]">
          <p className="text-[11px] font-medium text-stone-500 mb-2">
            {t.copilotSuggestedQuestionsLabel}
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {quickPrompts.map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(q)}
                className="px-3 py-1.5 text-[11px] font-medium bg-white border border-stone-300 text-stone-700 rounded-lg hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="p-4 bg-[#FFFDF8] border-t border-[#DFCEB8] flex items-center gap-2"
        >
          <label htmlFor="copilot-input" className="sr-only">
            {t.copilotInputPlaceholder}
          </label>
          <input
            id="copilot-input"
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={t.copilotInputPlaceholder}
            className="flex-1 px-3.5 py-2.5 text-xs bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#A46434]"
          />
          <button
            type="submit"
            disabled={isLoading || !inputValue.trim()}
            className="min-h-[40px] px-4 py-2.5 bg-[#2A1810] text-white text-xs font-semibold rounded-lg hover:bg-[#462A1D] disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span>{t.copilotSendBtn}</span>
          </button>
        </form>
      </div>
    </ModalShell>
  );
};
