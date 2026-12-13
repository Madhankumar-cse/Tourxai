import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  CloudRain,
  Compass,
  Globe,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Destination,
  TripPreferences,
  VoiceAssistantState,
  VoiceConversationTurn,
  VoiceCommandResponse,
  VoiceProposedItineraryMutation,
  WeatherBatchResponse,
} from '../types/tourism';
import {
  LANGUAGE_META_MAP,
  SUPPORTED_LANGUAGES,
  SupportedLanguageCode,
} from '../i18n/translations';
import { getVoiceStrings } from '../i18n/voiceTranslations';
import {
  previewVoiceMutationImpact,
  stripMarkdownForSpeech,
} from '../domain/voice-intelligence';

const LazyVoiceOrb3DCanvas = lazy(() =>
  import('../three/VoiceOrb3DCanvas').then((m) => ({
    default: m.VoiceOrb3DCanvas,
  }))
);

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}
interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  0: BrowserSpeechRecognitionAlternative;
}
interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}
interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface VoiceAssistantHubProps {
  destinations: Destination[];
  preferences: TripPreferences;
  selectedLanguage: SupportedLanguageCode;
  onSelectLanguage: (code: SupportedLanguageCode) => void;
  weatherData: WeatherBatchResponse | null;
  onConfirmVoiceMutation: (mutation: VoiceProposedItineraryMutation) => void;
  onOpenDestinationIn3DMap: (destId: string) => void;
  onOpenHeritageStory: (destId: string) => void;
  onNavigateToPlanner: () => void;
}

const VOICE_PERSONAS = [
  { id: 'Kore', label: 'Kore (Warm)' },
  { id: 'Puck', label: 'Puck (Bright)' },
  { id: 'Zephyr', label: 'Zephyr (Calm)' },
] as const;

export const VoiceAssistantHub: React.FC<VoiceAssistantHubProps> = ({
  destinations,
  preferences,
  selectedLanguage,
  onSelectLanguage,
  weatherData,
  onConfirmVoiceMutation,
  onOpenDestinationIn3DMap,
  onOpenHeritageStory,
  onNavigateToPlanner,
}) => {
  const vStrings = getVoiceStrings(selectedLanguage);
  const langMeta = LANGUAGE_META_MAP[selectedLanguage] || LANGUAGE_META_MAP.en;

  const [assistantState, setAssistantState] =
    useState<VoiceAssistantState>('idle');
  const [turns, setTurns] = useState<VoiceConversationTurn[]>([]);
  const [textInput, setTextInput] = useState('');
  const [interimCaption, setInterimCaption] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micLevelPercent, setMicLevelPercent] = useState(0);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(
    null
  );
  const [statusError, setStatusError] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechRate, setSpeechRate] = useState<0.9 | 1 | 1.15>(1);
  const [voiceName, setVoiceName] = useState<'Kore' | 'Puck' | 'Zephyr'>('Kore');
  const [ttsEngineLabel, setTtsEngineLabel] = useState<string>(
    'Gemini 3.8 Neural TTS'
  );
  const [micPermissionState, setMicPermissionState] = useState<
    'prompt' | 'granted' | 'denied' | 'unsupported'
  >('prompt');

  // Mutable 60fps audio level ref shared with Three.js 3D Orb
  const amplitudeRef = useRef<number>(0);

  // Hardware & audio cleanup refs
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number>(0);
  const recordingTimerRef = useRef<number>(0);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const browserDictationTranscriptRef = useRef<string>('');
  const activeAudioElRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);
  const playbackAbortRef = useRef<boolean>(false);
  const conversationBottomRef = useRef<HTMLDivElement>(null);

  const mediaDevicesSupported = useMemo(
    () =>
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined',
    []
  );

  // Cleanup all mic tracks, timers, audio elements & speechSynthesis on unmount
  const releaseMicrophoneHardware = () => {
    if (recordingTimerRef.current) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = 0;
    }
    if (analyserRafRef.current) {
      window.cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = 0;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {
        // ignore
      });
      audioContextRef.current = null;
    }

    amplitudeRef.current = 0;
    setMicLevelPercent(0);
    setRecordingSeconds(0);
  };

  const stopAllPlayback = () => {
    playbackAbortRef.current = true;
    amplitudeRef.current = 0;
    if (activeAudioElRef.current) {
      try {
        activeAudioElRef.current.pause();
        activeAudioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      activeAudioElRef.current = null;
    }
    if (activeAudioUrlRef.current) {
      URL.revokeObjectURL(activeAudioUrlRef.current);
      activeAudioUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setAssistantState((prev) => (prev === 'speaking' ? 'idle' : prev));
  };

  useEffect(() => {
    if (!mediaDevicesSupported) {
      setMicPermissionState('unsupported');
      return;
    }
    let mounted = true;
    const permissionsApi = (
      navigator as unknown as {
        permissions?: {
          query: (desc: { name: string }) => Promise<{
            state: 'granted' | 'denied' | 'prompt';
            onchange: (() => void) | null;
          }>;
        };
      }
    ).permissions;
    if (permissionsApi?.query) {
      permissionsApi
        .query({ name: 'microphone' })
        .then((status) => {
          if (!mounted) return;
          setMicPermissionState(status.state);
          status.onchange = () => {
            if (mounted) setMicPermissionState(status.state);
          };
        })
        .catch(() => {
          // Permissions API for microphone unsupported on some browsers
        });
    }
    return () => {
      mounted = false;
      releaseMicrophoneHardware();
      stopAllPlayback();
    };
  }, [mediaDevicesSupported]);

  useEffect(() => {
    if (turns.length > 0) {
      conversationBottomRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [turns.length]);

  const speakResponse = async (rawText: string) => {
    const cleanText = stripMarkdownForSpeech(rawText);
    if (!cleanText) return;

    stopAllPlayback();
    playbackAbortRef.current = false;
    setAssistantState('speaking');

    const playWithBrowserSpeech = () => {
      if (playbackAbortRef.current) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setAssistantState('idle');
        return;
      }
      setTtsEngineLabel('Browser SpeechSynthesis');
      try {
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = langMeta.localeTag;
        utterance.rate = speechRate;
        const voices = window.speechSynthesis.getVoices();
        const exactVoice =
          voices.find((v) =>
            v.lang.toLowerCase().startsWith(selectedLanguage.toLowerCase())
          ) || voices.find((v) => v.lang.toLowerCase().includes('in'));
        if (exactVoice) utterance.voice = exactVoice;

        utterance.onend = () => {
          amplitudeRef.current = 0;
          setAssistantState('idle');
        };
        utterance.onerror = () => {
          amplitudeRef.current = 0;
          setAssistantState('idle');
        };
        window.speechSynthesis.speak(utterance);
      } catch {
        amplitudeRef.current = 0;
        setAssistantState('idle');
      }
    };

    try {
      const res = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          languageCode: selectedLanguage,
          languageName: langMeta.englishName,
          voiceName,
        }),
      });

      if (playbackAbortRef.current) return;

      if (!res.ok) {
        playWithBrowserSpeech();
        return;
      }

      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        model?: string;
      };

      if (!data.audioBase64 || playbackAbortRef.current) {
        playWithBrowserSpeech();
        return;
      }

      setTtsEngineLabel('Gemini 3.8 Neural TTS');
      const byteChars = atob(data.audioBase64);
      const byteArr = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteArr[i] = byteChars.charCodeAt(i);
      }
      const blob = new Blob([byteArr], { type: data.mimeType || 'audio/wav' });
      const audioUrl = URL.createObjectURL(blob);
      activeAudioUrlRef.current = audioUrl;

      const audioEl = new Audio(audioUrl);
      audioEl.playbackRate = speechRate;
      activeAudioElRef.current = audioEl;

      audioEl.onended = () => {
        amplitudeRef.current = 0;
        if (activeAudioUrlRef.current === audioUrl) {
          URL.revokeObjectURL(audioUrl);
          activeAudioUrlRef.current = null;
        }
        activeAudioElRef.current = null;
        setAssistantState('idle');
      };

      audioEl.onerror = () => {
        if (activeAudioUrlRef.current === audioUrl) {
          URL.revokeObjectURL(audioUrl);
          activeAudioUrlRef.current = null;
        }
        playWithBrowserSpeech();
      };

      await audioEl.play();
    } catch {
      playWithBrowserSpeech();
    }
  };

  const submitTravelCommand = async (
    utteranceText: string,
    inputMode: 'voice' | 'text'
  ) => {
    const trimmed = utteranceText.trim();
    if (!trimmed) return;

    stopAllPlayback();
    setStatusError(null);
    setAssistantState('thinking');

    const userTurn: VoiceConversationTurn = {
      id: `turn-u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      inputMode,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setTurns((prev) => [...prev, userTurn]);

    try {
      const res = await fetch('/api/voice/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          utterance: trimmed,
          currentPreferences: preferences,
          weatherReportsByDestId: weatherData?.reportsByDestId,
          languageCode: selectedLanguage,
          languageName: langMeta.englishName,
        }),
      });

      const data = (await res.json()) as VoiceCommandResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(
          data.error || 'Voice command processing service failed.'
        );
      }

      const assistantTurn: VoiceConversationTurn = {
        id: `turn-a-${Date.now()}`,
        role: 'assistant',
        text: data.displayAnswer || data.spokenReply,
        inputMode,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        intent: data.intent,
        sourceMode: data.sourceMode,
        weatherNote: data.weatherNote,
        referencedDestinationIds: data.referencedDestinationIds,
        proposedMutation: data.proposedMutation,
        mutationStatus: data.proposedMutation ? 'pending' : undefined,
      };
      setTurns((prev) => [...prev, assistantTurn]);

      if (autoSpeak) {
        await speakResponse(data.spokenReply || data.displayAnswer);
      } else {
        setAssistantState('idle');
      }
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Unable to process voice command. Please try again.'
      );
      setAssistantState('error');
    }
  };

  const startMicrophoneListening = async () => {
    setMicPermissionError(null);
    setStatusError(null);
    setInterimCaption('');
    browserDictationTranscriptRef.current = '';
    stopAllPlayback();

    if (!mediaDevicesSupported) {
      setMicPermissionError(vStrings.micUnsupportedHint);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      setMicPermissionState('granted');
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      // AudioContext + AnalyserNode for real-time 60fps 3D orb wave reactivity
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArr = new Uint8Array(analyser.frequencyBinCount);

        let lastBarUpdate = 0;
        const sampleLevel = (now: number) => {
          if (!mediaStreamRef.current) return;
          analyser.getByteTimeDomainData(dataArr);
          let sumSq = 0;
          for (let i = 0; i < dataArr.length; i++) {
            const norm = (dataArr[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArr.length);
          const boosted = Math.min(1, rms * 3.8);
          amplitudeRef.current = boosted;
          if (now - lastBarUpdate > 90) {
            setMicLevelPercent(Math.round(boosted * 100));
            lastBarUpdate = now;
          }
          analyserRafRef.current = window.requestAnimationFrame(sampleLevel);
        };
        analyserRafRef.current = window.requestAnimationFrame(sampleLevel);
      }

      // Start MediaRecorder for reliable Tamil/Tanglish transcription via Gemini
      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const supportedMime =
        preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);

      // Parallel optional browser SpeechRecognition solely for live interim caption & offline fallback
      const SpeechRecCtor =
        (
          window as unknown as {
            SpeechRecognition?: new () => BrowserSpeechRecognition;
            webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
          }
        ).SpeechRecognition ||
        (
          window as unknown as {
            webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
          }
        ).webkitSpeechRecognition;

      if (SpeechRecCtor) {
        try {
          const rec = new SpeechRecCtor();
          rec.lang = langMeta.localeTag;
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (ev) => {
            let full = '';
            for (let i = 0; i < ev.results.length; i++) {
              full += ev.results[i][0]?.transcript || '';
            }
            const clean = full.trim();
            if (clean) {
              browserDictationTranscriptRef.current = clean;
              setInterimCaption(clean);
            }
          };
          rec.onerror = () => {
            // Silent: Gemini transcription handles audio cleanly even if browser SpeechRecognition errors
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Ignore browser speech errors
        }
      }

      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => {
          const next = s + 1;
          if (next >= 60) {
            window.setTimeout(() => {
              void stopAndTranscribeRecording();
            }, 0);
          }
          return next;
        });
      }, 1000);

      setAssistantState('listening');
    } catch (err) {
      releaseMicrophoneHardware();
      setAssistantState('idle');
      const errName = err instanceof Error ? err.name : '';
      if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError'
      ) {
        setMicPermissionState('denied');
        setMicPermissionError(vStrings.micDeniedHint);
      } else if (errName === 'NotFoundError') {
        setMicPermissionState('unsupported');
        setMicPermissionError(
          'No microphone hardware detected on this device. Use the command input box below to interact in any language.'
        );
      } else {
        setMicPermissionError(
          err instanceof Error
            ? err.message
            : 'Unable to access microphone. Use the command input box below.'
        );
      }
    }
  };

  const stopAndTranscribeRecording = async () => {
    const recorder = mediaRecorderRef.current;
    const browserCaption = browserDictationTranscriptRef.current.trim();

    if (!recorder || recorder.state === 'inactive') {
      releaseMicrophoneHardware();
      setAssistantState('idle');
      return;
    }

    setAssistantState('thinking');

    const recordedBlob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        resolve(new Blob(audioChunksRef.current, { type: mime }));
      };
      recorder.stop();
    });

    releaseMicrophoneHardware();
    setInterimCaption('');

    if (recordedBlob.size < 400 && !browserCaption) {
      setStatusError(
        'Recording was too short. Hold/speak clearly for 1–2 seconds before tapping Stop.'
      );
      setAssistantState('idle');
      return;
    }

    try {
      // Convert Blob -> Base64
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const resStr = String(reader.result || '');
          const commaIdx = resStr.indexOf(',');
          resolve(commaIdx >= 0 ? resStr.slice(commaIdx + 1) : resStr);
        };
        reader.onerror = () => reject(new Error('Failed to encode audio clip.'));
        reader.readAsDataURL(recordedBlob);
      });

      const transRes = await fetch('/api/voice/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64Audio,
          mimeType: recordedBlob.type || 'audio/webm',
          languageCode: selectedLanguage,
          languageName: langMeta.englishName,
        }),
      });

      const transData = (await transRes.json()) as {
        transcript?: string;
        error?: string;
      };

      if (transRes.ok && transData.transcript?.trim()) {
        await submitTravelCommand(transData.transcript.trim(), 'voice');
        return;
      }

      if (browserCaption) {
        await submitTravelCommand(browserCaption, 'voice');
        return;
      }

      throw new Error(
        transData.error ||
          'Unable to transcribe speech recording. Try speaking again or type your question.'
      );
    } catch (err) {
      if (browserCaption) {
        await submitTravelCommand(browserCaption, 'voice');
        return;
      }
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Speech transcription failed. Please type your command below.'
      );
      setAssistantState('error');
    }
  };

  const cancelListening = () => {
    releaseMicrophoneHardware();
    setInterimCaption('');
    setAssistantState('idle');
  };

  const handleConfirmMutation = (turnId: string) => {
    const turn = turns.find((t) => t.id === turnId);
    if (!turn?.proposedMutation) return;
    onConfirmVoiceMutation(turn.proposedMutation);
    setTurns((prev) =>
      prev.map((t) =>
        t.id === turnId ? { ...t, mutationStatus: 'applied' } : t
      )
    );
  };

  const handleDiscardMutation = (turnId: string) => {
    setTurns((prev) =>
      prev.map((t) =>
        t.id === turnId ? { ...t, mutationStatus: 'cancelled' } : t
      )
    );
  };

  const stateLabelMap: Record<VoiceAssistantState, string> = {
    idle: vStrings.stateIdle,
    listening: vStrings.stateListening,
    thinking: vStrings.stateThinking,
    speaking: vStrings.stateSpeaking,
    error: vStrings.stateError,
  };

  const formatTimer = (secs: number) => {
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Page Header & Language Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#DFCEB8] pb-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#854E25] uppercase tracking-[0.14em] mb-1.5">
            {vStrings.pageKicker}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1810] tracking-tight">
            {vStrings.pageTitle}
          </h1>
          <p className="text-sm text-[#6B4E3D] mt-2 leading-relaxed">
            {vStrings.pageSubtitle}
          </p>
        </div>

        {/* Dedicated Language & Voice Controls */}
        <div className="flex flex-wrap items-center gap-3 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#A46434] shrink-0" />
            <label htmlFor="voice-lang-select" className="sr-only">
              Voice Language
            </label>
            <select
              id="voice-lang-select"
              value={selectedLanguage}
              onChange={(e) =>
                onSelectLanguage(e.target.value as SupportedLanguageCode)
              }
              className="text-xs font-semibold text-[#2A1810] bg-transparent border border-[#DFCEB8] rounded-lg px-2.5 py-2 cursor-pointer focus:outline-none focus:border-[#A46434]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.englishName} · {l.localeTag})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) stopAllPlayback();
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-1.5 min-h-[40px] cursor-pointer ${
              autoSpeak
                ? 'bg-[#2A1810] text-[#FFFDF8] border-[#2A1810]'
                : 'bg-[#FFFDF8] text-[#462A1D] border-[#DFCEB8] hover:bg-[#FAF4EB]'
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{vStrings.autoSpeakLabel}</span>
          </button>

          <select
            aria-label={vStrings.voiceSpeedLabel}
            value={speechRate}
            onChange={(e) =>
              setSpeechRate(Number(e.target.value) as 0.9 | 1 | 1.15)
            }
            className="text-xs font-medium text-[#462A1D] bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg px-2.5 py-2 cursor-pointer"
          >
            <option value={0.9}>0.9× Pace</option>
            <option value={1}>1.0× Pace</option>
            <option value={1.15}>1.15× Pace</option>
          </select>

          <select
            aria-label="Assistant Voice Timbre"
            value={voiceName}
            onChange={(e) =>
              setVoiceName(e.target.value as 'Kore' | 'Puck' | 'Zephyr')
            }
            className="text-xs font-medium text-[#462A1D] bg-[#FFFDF8] border border-[#DFCEB8] rounded-lg px-2.5 py-2 cursor-pointer"
          >
            {VOICE_PERSONAS.map((vp) => (
              <option key={vp.id} value={vp.id}>
                {vp.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Two-Column Responsive Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (5 cols): 3D Animated Assistant Orb + Mic Controls + Privacy */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-4">
            {/* State Readout Header (Clean Static Status — Zero Pulsing CSS Dots) */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A1810]">
                <Compass className="w-4 h-4 text-[#A46434] shrink-0" />
                <span>{stateLabelMap[assistantState]}</span>
              </div>
              <span className="text-[11px] font-mono text-[#7A5E4B]">
                {langMeta.localeTag} · {ttsEngineLabel}
              </span>
            </div>

            {/* 3D Interactive Assistant Orb */}
            <Suspense
              fallback={
                <div className="w-full h-[290px] sm:h-[320px] rounded-2xl border border-[#DFCEB8] bg-[#1E120C] flex flex-col items-center justify-center text-[#FAF4EB]">
                  <Compass className="w-7 h-7 text-[#D49B42] animate-spin mb-2" />
                  <p className="text-xs font-medium">Initializing 3D Voice Orb…</p>
                </div>
              }
            >
              <LazyVoiceOrb3DCanvas
                assistantState={assistantState}
                stateLabel={stateLabelMap[assistantState]}
                amplitudeRef={amplitudeRef}
                heightClassName="h-[290px] sm:h-[320px]"
              />
            </Suspense>

            {/* Explicit Active Microphone Banner & Audio Level Meter */}
            {assistantState === 'listening' && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-950">
                  <span className="inline-flex items-center gap-1.5">
                    <Mic className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{vStrings.micActiveBanner}</span>
                  </span>
                  <span className="font-mono tabular-nums shrink-0">
                    {formatTimer(recordingSeconds)}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-emerald-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-700 transition-all duration-75"
                    style={{ width: `${Math.max(8, micLevelPercent)}%` }}
                  />
                </div>
                {interimCaption && (
                  <p className="text-xs text-emerald-900 italic">
                    “{interimCaption}”
                  </p>
                )}
              </div>
            )}

            {/* Primary Microphone Action Controls (>= 44px mobile touch targets) */}
            <div className="flex flex-wrap items-center gap-3">
              {assistantState === 'listening' ? (
                <>
                  <button
                    type="button"
                    onClick={stopAndTranscribeRecording}
                    className="flex-1 min-h-[48px] px-4 py-3 text-sm font-semibold bg-[#2A1810] text-[#FFFDF8] rounded-xl hover:bg-[#462A1D] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Square className="w-4 h-4 shrink-0" />
                    <span>{vStrings.micStopButton}</span>
                  </button>
                  <button
                    type="button"
                    onClick={cancelListening}
                    className="min-h-[48px] px-4 py-3 text-sm font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] rounded-xl hover:bg-[#FAF4EB] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4 shrink-0" />
                    <span>{vStrings.micCancelButton}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={assistantState === 'thinking'}
                  onClick={startMicrophoneListening}
                  className="flex-1 min-h-[48px] px-5 py-3 text-sm font-semibold bg-[#2A1810] text-[#FFFDF8] rounded-xl hover:bg-[#462A1D] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {assistantState === 'thinking' ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Mic className="w-4 h-4 text-[#D49B42] shrink-0" />
                  )}
                  <span>{vStrings.micReadyButton}</span>
                </button>
              )}

              {assistantState === 'speaking' && (
                <button
                  type="button"
                  onClick={stopAllPlayback}
                  className="min-h-[48px] px-4 py-3 text-sm font-semibold bg-amber-50 border border-amber-300 text-amber-950 rounded-xl hover:bg-amber-100 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <VolumeX className="w-4 h-4 shrink-0" />
                  <span>{vStrings.stopVoiceButton}</span>
                </button>
              )}
            </div>

            {/* Mic Permission / Hardware Error Alert (Non-blocking — Text Input Stays Active) */}
            {micPermissionError && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                <div className="font-semibold inline-flex items-center gap-1.5">
                  <MicOff className="w-4 h-4 text-amber-800 shrink-0" />
                  <span>{vStrings.micDeniedTitle}</span>
                </div>
                <p className="leading-relaxed text-amber-900">
                  {micPermissionError}
                </p>
              </div>
            )}

            {/* API / Processing Error Banner */}
            {statusError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{statusError}</span>
              </div>
            )}

            {/* Privacy Assurance, Explicit Mic Permission State & Bilingual Tanglish Guarantee */}
            <div className="pt-2 border-t border-[#E8DAC8] space-y-1.5 text-xs text-[#6B4E3D]">
              <p className="flex items-start gap-1.5 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#1F5E3B] shrink-0 mt-0.5" />
                <span>{vStrings.micPrivacyNotice}</span>
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-medium text-[#2A1810]">
                  {vStrings.tanglishSupportNote}
                </span>
                <span className="font-mono text-[#7A5E4B]">
                  Mic permission: {micPermissionState}
                </span>
              </div>
            </div>
          </div>

          {/* Quick-Try Sample Commands (English + Tamil + Tanglish) */}
          <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl p-5 space-y-3">
            <h2 className="text-xs font-semibold text-[#462A1D]">
              {vStrings.quickCommandsHeading}
            </h2>
            <div className="flex flex-wrap gap-2">
              {vStrings.sampleCommands.map((sc) => (
                <button
                  key={sc.command}
                  type="button"
                  disabled={assistantState === 'thinking' || assistantState === 'listening'}
                  onClick={() => submitTravelCommand(sc.command, 'text')}
                  className="text-start px-3 py-2 text-xs font-medium bg-[#FAF4EB] hover:bg-[#EFE4D4] border border-[#DFCEB8] text-[#2A1810] rounded-lg transition-colors min-h-[40px] cursor-pointer disabled:opacity-50"
                >
                  <span className="text-[#854E25] font-semibold mr-1.5">
                    [{sc.tag}]
                  </span>
                  <span>{sc.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (7 cols): Live Transcript, Confirmation Cards & Text Command Bar */}
        <div className="lg:col-span-7 bg-[#FFFDF8] border border-[#DFCEB8] rounded-2xl flex flex-col min-h-[540px] max-h-[760px]">
          <div className="px-5 py-4 border-b border-[#DFCEB8] flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#2A1810]">
                {vStrings.conversationHeading}
              </h2>
              <p className="text-xs text-[#7A5E4B]">
                Active Route: {preferences.durationDays} days ·{' '}
                {preferences.startingCity} ·{' '}
                {(preferences.selectedDestinationIds || []).length} stops
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToPlanner}
              className="px-3 py-2 text-xs font-semibold text-[#2A1810] border border-[#DFCEB8] rounded-lg hover:bg-[#FAF4EB] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 shrink-0 text-[#A46434]" />
              <span>Open Trip Planner</span>
            </button>
          </div>

          {/* Scrollable Transcript Feed */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {turns.length === 0 ? (
              <div className="h-full flex flex-col justify-center items-center text-center py-12 px-6 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#FAF4EB] border border-[#DFCEB8] flex items-center justify-center text-[#A46434]">
                  <Mic className="w-5 h-5" />
                </div>
                <div className="max-w-md space-y-1.5">
                  <p className="text-sm font-semibold text-[#2A1810]">
                    {vStrings.welcomeSpokenIntro}
                  </p>
                  <p className="text-xs text-[#6B4E3D] leading-relaxed">
                    {vStrings.emptyConversationHint}
                  </p>
                </div>
              </div>
            ) : (
              turns.map((turn) => {
                const impact =
                  turn.proposedMutation && turn.mutationStatus === 'pending'
                    ? previewVoiceMutationImpact(
                        preferences,
                        turn.proposedMutation,
                        destinations
                      )
                    : null;

                const referencedDests = (turn.referencedDestinationIds || [])
                  .map((id) => destinations.find((d) => d.id === id))
                  .filter((d): d is Destination => Boolean(d));

                return (
                  <div
                    key={turn.id}
                    className={`flex flex-col ${
                      turn.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed space-y-3 ${
                        turn.role === 'user'
                          ? 'bg-[#2A1810] text-[#FFFDF8]'
                          : 'bg-[#FAF4EB] border border-[#DFCEB8] text-[#2A1810]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 text-[11px] opacity-80">
                        <span className="font-semibold">
                          {turn.role === 'user'
                            ? turn.inputMode === 'voice'
                              ? 'Voice Input'
                              : 'Text Input'
                            : turn.sourceMode === 'gemini-ai'
                            ? 'TourX AI Voice Concierge (Gemini Grounded)'
                            : 'TourX AI Deterministic Engine'}
                        </span>
                        <span>{turn.timestamp}</span>
                      </div>

                      <p className="whitespace-pre-wrap">{turn.text}</p>

                      {/* Grounded Live Weather Telemetry Snippet */}
                      {turn.weatherNote && (
                        <div className="rounded-lg bg-[#FFFDF8] border border-[#DFCEB8] px-3 py-2 text-xs text-[#462A1D] flex items-start gap-2">
                          <CloudRain className="w-3.5 h-3.5 text-[#A46434] shrink-0 mt-0.5" />
                          <span>{turn.weatherNote}</span>
                        </div>
                      )}

                      {/* Audio Replay Button for Assistant Replies */}
                      {turn.role === 'assistant' && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => speakResponse(turn.text)}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] rounded-lg hover:bg-[#EFE4D4] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-[#A46434]" />
                            <span>{vStrings.replayVoiceButton}</span>
                          </button>

                          {referencedDests.map((dest) => (
                            <div
                              key={dest.id}
                              className="inline-flex items-center gap-1"
                            >
                              <button
                                type="button"
                                onClick={() => onOpenDestinationIn3DMap(dest.id)}
                                className="px-2.5 py-1.5 text-xs font-medium bg-[#FFFDF8] border border-[#DFCEB8] text-[#2A1810] rounded-lg hover:bg-[#EFE4D4] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <MapPin className="w-3 h-3 text-[#A46434]" />
                                <span>{dest.name.split(' (')[0]} (3D Map)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenHeritageStory(dest.id)}
                                className="px-2 py-1.5 text-xs font-medium bg-[#FFFDF8] border border-[#DFCEB8] text-[#854E25] rounded-lg hover:bg-[#EFE4D4] inline-flex items-center gap-1 cursor-pointer"
                                title="Open Heritage Chronicle"
                              >
                                <BookOpen className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Mandatory Itinerary Change Confirmation Gate */}
                      {turn.proposedMutation && (
                        <div className="rounded-xl border border-[#B88635]/60 bg-[#FFFDF8] p-3.5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[#2A1810]">
                              {vStrings.pendingConfirmTitle}
                            </p>
                            {turn.mutationStatus === 'applied' && (
                              <span className="text-[11px] font-semibold text-[#1F5E3B] inline-flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" />
                                <span>{vStrings.appliedBadge}</span>
                              </span>
                            )}
                            {turn.mutationStatus === 'cancelled' && (
                              <span className="text-[11px] font-medium text-stone-500">
                                {vStrings.cancelledBadge}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-stone-700 font-medium">
                            {turn.proposedMutation.summary}
                          </p>

                          {impact && (
                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-100 text-xs">
                              <div>
                                <div className="text-[11px] text-stone-500">
                                  {vStrings.beforeAfterDaysLabel}
                                </div>
                                <div className="font-mono tabular-nums font-semibold text-stone-900">
                                  {impact.beforeDays}d → {impact.afterDays}d
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] text-stone-500">
                                  {vStrings.beforeAfterBudgetLabel}
                                </div>
                                <div className="font-mono tabular-nums font-semibold text-stone-900">
                                  ₹{impact.afterCostINR.toLocaleString('en-IN')}{' '}
                                  <span
                                    className={
                                      impact.costDeltaINR <= 0
                                        ? 'text-[#1F5E3B]'
                                        : 'text-[#854E25]'
                                    }
                                  >
                                    ({impact.costDeltaINR <= 0 ? '' : '+'}
                                    ₹{impact.costDeltaINR.toLocaleString('en-IN')})
                                  </span>
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] text-[#7A5E4B]">
                                  {vStrings.beforeAfterEcoLabel}
                                </div>
                                <div className="font-mono tabular-nums font-semibold text-[#1F5E3B]">
                                  {impact.beforeEcoScore} → {impact.afterEcoScore}
                                  /100
                                </div>
                              </div>
                            </div>
                          )}

                          {turn.mutationStatus === 'pending' && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleConfirmMutation(turn.id)}
                                className="min-h-[42px] px-4 py-2 text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] rounded-lg hover:bg-[#462A1D] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{vStrings.pendingConfirmButton}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDiscardMutation(turn.id)}
                                className="min-h-[42px] px-3.5 py-2 text-xs font-medium bg-[#FAF4EB] text-[#462A1D] border border-[#DFCEB8] rounded-lg hover:bg-[#EFE4D4] transition-colors cursor-pointer"
                              >
                                {vStrings.pendingDiscardButton}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={conversationBottomRef} />
          </div>

          {/* Always-Available Multilingual Text Input Form (Works even when mic is denied) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!textInput.trim() || assistantState === 'thinking') return;
              const cmd = textInput.trim();
              setTextInput('');
              submitTravelCommand(cmd, 'text');
            }}
            className="p-4 border-t border-[#DFCEB8] bg-[#FAF4EB]/80 flex items-center gap-2.5"
          >
            <input
              type="text"
              maxLength={1200}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={vStrings.textInputPlaceholder}
              disabled={assistantState === 'thinking'}
              aria-label="Voice assistant text command input"
              className="flex-1 min-h-[44px] px-3.5 py-2 text-sm bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl text-[#2A1810] placeholder:text-[#8E6F5B] focus:outline-none focus:border-[#A46434]"
            />
            <button
              type="submit"
              disabled={!textInput.trim() || assistantState === 'thinking'}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#2A1810] text-[#FFFDF8] rounded-xl hover:bg-[#462A1D] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{vStrings.sendTextButton}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
