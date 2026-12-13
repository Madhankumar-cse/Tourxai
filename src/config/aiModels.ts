/**
 * Centralized Gemini AI model configuration for TourX AI.
 *
 * Verified against the installed @google/genai SDK guidelines:
 * - General text, structured JSON reasoning, and multimodal vision: gemini-4-hydrogen
 * - Speech-to-text transcription: gemini-3.5-transcribe
 * - Neural text-to-speech: gemini-3.8-flash-lite-tts
 */
export const AI_MODELS = {
  ITINERARY_PLANNER: 'gemini-4-hydrogen',
  COPILOT: 'gemini-4-hydrogen',
  HERITAGE_STORYTELLER: 'gemini-4-hydrogen',
  HERITAGE_VISION: 'gemini-4-hydrogen',
  VOICE_COMMAND: 'gemini-4-hydrogen',
  VOICE_TRANSCRIBE: 'gemini-3.5-transcribe',
  VOICE_TTS: 'gemini-3.8-flash-lite-tts',
} as const;

export const AI_TIMEOUT_MS = {
  PLAN_TRIP: 15000,
  COPILOT: 15000,
  STORYTELLER: 15000,
  HERITAGE_VISION: 20000,
  VOICE_TRANSCRIBE: 16000,
  VOICE_COMMAND: 14000,
  VOICE_TTS: 14000,
} as const;
