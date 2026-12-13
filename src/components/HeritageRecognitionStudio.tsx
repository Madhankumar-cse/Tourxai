import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  Compass,
  HardDrive,
  HelpCircle,
  Loader2,
  ScanSearch,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import {
  ArCompatibilityReport,
  CameraPermissionState,
  Destination,
  HeritageRecognitionResult,
  HeritageRecognitionSnapshot,
  OfflineDestinationPack,
} from '../types/tourism';
import {
  LANGUAGE_META_MAP,
  SupportedLanguageCode,
} from '../i18n/translations';
import { getHeritageArStrings } from '../i18n/heritageArTranslations';
import {
  buildMultilingualNarrationScript,
  clearHeritageRecognitionSnapshots,
  getHeritage3DSpec,
  loadHeritageRecognitionSnapshots,
  probeArCompatibility,
  saveHeritageRecognitionSnapshot,
  speakNarrationWithWebSpeech,
  stopSpeechNarration,
  validateUploadedImagePayload,
} from '../domain/heritage-recognition';
import { browserPackMetadataBackend } from '../domain/offline-storage';
import { ResilientImage } from './ResilientImage';

const LazyHeritageMonument3DCanvas = lazy(() =>
  import('../three/HeritageMonument3DCanvas').then((m) => ({
    default: m.HeritageMonument3DCanvas,
  }))
);

export interface HeritageRecognitionStudioProps {
  destinations: Destination[];
  activeDestId: string;
  selectedLanguage: SupportedLanguageCode;
  isOfflineEffective: boolean;
  studioMode: 'scanner' | '3d_ar' | 'offline';
  onRecognizedDestination: (destId: string) => void;
  onOpen3DStudio: (destId?: string) => void;
  onOpenStoryTimeline: (destId: string) => void;
  onAddDestinationToTrip: (destId: string) => void;
  selectedTripDestinationIds: string[];
}

const SAMPLE_REFERENCE_IDS = [
  'thanjavur',
  'mamallapuram',
  'madurai',
  'gangaikonda-cholapuram',
  'chettinad-karaikudi',
  'kanyakumari',
];

/**
 * Downscales an HTMLImageElement or HTMLVideoElement to max 1024px edge & exports compressed JPEG base64.
 */
function captureElementToJpegBase64(
  source: HTMLVideoElement | HTMLImageElement,
  naturalWidth: number,
  naturalHeight: number
): { base64: string; dataUrl: string; mimeType: string } {
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(naturalWidth, naturalHeight, 1));
  const w = Math.max(1, Math.round(naturalWidth * scale));
  const h = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas for image compression.');
  }
  ctx.drawImage(source, 0, 0, w, h);
  const mimeType = 'image/jpeg';
  const dataUrl = canvas.toDataURL(mimeType, 0.86);
  const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
  return { base64, dataUrl, mimeType };
}

export const HeritageRecognitionStudio: React.FC<
  HeritageRecognitionStudioProps
> = ({
  destinations,
  activeDestId,
  selectedLanguage,
  isOfflineEffective,
  studioMode,
  onRecognizedDestination,
  onOpen3DStudio,
  onOpenStoryTimeline,
  onAddDestinationToTrip,
  selectedTripDestinationIds,
}) => {
  const arStrings = getHeritageArStrings(selectedLanguage);
  const langMeta = LANGUAGE_META_MAP[selectedLanguage] || LANGUAGE_META_MAP.en;

  // Camera State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const overlayVideoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);

  const [cameraPermission, setCameraPermission] =
    useState<CameraPermissionState>('prompt');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Vision Recognition State
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [recognitionError, setRecognitionError] = useState<string | null>(null);
  const [recognitionResult, setRecognitionResult] =
    useState<HeritageRecognitionResult | null>(null);

  // 3D & AR Compatibility State
  const [arReport, setArReport] = useState<ArCompatibilityReport | null>(null);
  const [cameraOverlayActive, setCameraOverlayActive] = useState(false);

  // Multilingual Voice Narration State
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsStatusNote, setTtsStatusNote] = useState<string | null>(null);

  // Offline Snapshots & Downloaded Packs
  const [snapshots, setSnapshots] = useState<HeritageRecognitionSnapshot[]>(() =>
    loadHeritageRecognitionSnapshots()
  );
  const [downloadedPacks, setDownloadedPacks] = useState<
    Record<string, OfflineDestinationPack>
  >({});

  const activeDestination = useMemo(
    () =>
      destinations.find((d) => d.id === activeDestId) ||
      destinations.find((d) => d.id === 'thanjavur') ||
      destinations[0],
    [destinations, activeDestId]
  );

  const monument3DSpec = useMemo(
    () => getHeritage3DSpec(activeDestId, destinations),
    [activeDestId, destinations]
  );

  const narrationScript = useMemo(
    () =>
      buildMultilingualNarrationScript({
        destination: activeDestination,
        recognitionResult,
        languageCode: selectedLanguage,
        mode: 'concise',
      }),
    [activeDestination, recognitionResult, selectedLanguage]
  );

  // Probe real WebXR / Camera / WebGL support on mount
  useEffect(() => {
    let mounted = true;
    probeArCompatibility().then((report) => {
      if (mounted) setArReport(report);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Load downloaded offline packs cleanly when inspecting offline archive
  useEffect(() => {
    let mounted = true;
    browserPackMetadataBackend
      .getAllPacks()
      .then((packs) => {
        if (mounted) setDownloadedPacks(packs);
      })
      .catch(() => {
        if (mounted) setDownloadedPacks({});
      });
    return () => {
      mounted = false;
    };
  }, [studioMode]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (overlayVideoRef.current) {
      overlayVideoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraOverlayActive(false);
  }, []);

  // Stop active camera or TTS cleanly on unmount or view departure
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCameraStream();
      stopSpeechNarration();
    };
  }, [stopCameraStream]);

  // Stop speech cleanly when monument or language changes mid-narration
  useEffect(() => {
    stopSpeechNarration();
    setIsSpeaking(false);
  }, [activeDestId, selectedLanguage]);

  // Attach active MediaStream whenever video refs render
  useEffect(() => {
    if (!cameraActive || !streamRef.current) return;
    if (videoRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
    if (
      cameraOverlayActive &&
      overlayVideoRef.current &&
      overlayVideoRef.current.srcObject !== streamRef.current
    ) {
      overlayVideoRef.current.srcObject = streamRef.current;
      overlayVideoRef.current.play().catch(() => {});
    }
  }, [cameraActive, cameraOverlayActive, studioMode]);

  const startCameraStream = async (forOverlay = false): Promise<boolean> => {
    setCameraError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setCameraPermission('unavailable');
      setCameraError(arStrings.cameraUnavailable);
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      stream.getTracks().forEach((track) => {
        track.onended = () => {
          if (mountedRef.current && streamRef.current === stream) {
            stopCameraStream();
          }
        };
      });
      streamRef.current = stream;
      setCameraPermission('granted');
      setCameraActive(true);
      if (forOverlay) {
        setCameraOverlayActive(true);
      }
      return true;
    } catch (err) {
      const isDenied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      if (isDenied) {
        setCameraPermission('denied');
        setCameraError(arStrings.cameraPermissionDenied);
      } else {
        setCameraPermission('unavailable');
        setCameraError(
          err instanceof Error ? err.message : arStrings.cameraUnavailable
        );
      }
      return false;
    }
  };

  const runVisionRecognition = async (
    base64: string,
    mimeType: string,
    dataUrl: string,
    sourceKind: 'camera' | 'upload' | 'reference'
  ) => {
    setPreviewDataUrl(dataUrl);
    setRecognitionError(null);

    if (isOfflineEffective) {
      setRecognitionError(arStrings.cameraOfflineNotice);
      return;
    }

    const validation = validateUploadedImagePayload(mimeType, base64);
    if (!validation.valid || !validation.cleanBase64 || !validation.normalizedMimeType) {
      setRecognitionError(validation.reason || 'Invalid image payload.');
      return;
    }

    setIsRecognizing(true);
    try {
      const response = await fetch('/api/ai/heritage-recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: validation.cleanBase64,
          mimeType: validation.normalizedMimeType,
          languageCode: selectedLanguage,
          languageName: langMeta.englishName,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Heritage image analysis failed.');
      }

      const result = payload as HeritageRecognitionResult;
      setRecognitionResult(result);
      const updated = saveHeritageRecognitionSnapshot(result, sourceKind);
      setSnapshots(updated);

      if (result.matchedDestinationId) {
        onRecognizedDestination(result.matchedDestinationId);
      }
    } catch (err) {
      setRecognitionError(
        err instanceof Error
          ? err.message
          : 'Unable to complete heritage image analysis.'
      );
    } finally {
      setIsRecognizing(false);
    }
  };

  const handleCaptureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Waiting for camera video frames before capture...');
      return;
    }
    try {
      const { base64, dataUrl, mimeType } = captureElementToJpegBase64(
        video,
        video.videoWidth,
        video.videoHeight
      );
      runVisionRecognition(base64, mimeType, dataUrl, 'camera');
    } catch (err) {
      setRecognitionError(
        err instanceof Error ? err.message : 'Unable to capture camera frame.'
      );
    }
  };

  const handleFileUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const mimeCheck = file.type || 'image/jpeg';
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(mimeCheck)) {
      setRecognitionError(
        `Unsupported file format (${file.type || 'unknown'}). Upload JPEG, PNG, or WebP.`
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        try {
          const { base64, dataUrl, mimeType } = captureElementToJpegBase64(
            img,
            img.naturalWidth,
            img.naturalHeight
          );
          runVisionRecognition(base64, mimeType, dataUrl, 'upload');
        } catch (err) {
          setRecognitionError(
            err instanceof Error ? err.message : 'Failed to process photo.'
          );
        }
      };
      img.onerror = () => {
        setRecognitionError('Unable to decode selected image file.');
      };
      img.src = rawUrl;
    };
    reader.onerror = () => {
      setRecognitionError('Unable to read selected image file from device.');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeCuratedSample = async (destId: string) => {
    const dest = destinations.find((d) => d.id === destId);
    if (!dest) return;
    setRecognitionError(null);
    setIsRecognizing(true);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () =>
          reject(new Error('Could not load local destination reference photo.'));
        img.src = dest.imageUrl;
      });
      const { base64, dataUrl, mimeType } = captureElementToJpegBase64(
        img,
        img.naturalWidth,
        img.naturalHeight
      );
      setIsRecognizing(false);
      await runVisionRecognition(base64, mimeType, dataUrl, 'reference');
    } catch (err) {
      setIsRecognizing(false);
      setRecognitionError(
        err instanceof Error ? err.message : 'Sample photo processing error.'
      );
    }
  };

  const handleToggleSpeech = () => {
    setTtsStatusNote(null);
    if (isSpeaking) {
      stopSpeechNarration();
      setIsSpeaking(false);
      return;
    }

    const started = speakNarrationWithWebSpeech({
      text: narrationScript,
      languageCode: selectedLanguage,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: (reason) => {
        setIsSpeaking(false);
        setTtsStatusNote(reason);
      },
    });
    if (started) {
      setIsSpeaking(true);
    }
  };

  const handleEnterCameraOverlay = async () => {
    if (cameraOverlayActive) {
      setCameraOverlayActive(false);
      return;
    }
    if (cameraActive && streamRef.current) {
      setCameraOverlayActive(true);
      return;
    }
    await startCameraStream(true);
  };

  // =========================================================================
  // VIEW 1: AI VISION SCANNER (LIVE CAMERA + PHOTO UPLOAD)
  // =========================================================================
  if (studioMode === 'scanner') {
    return (
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (6 cols): Camera Viewfinder & Image Uploader */}
        <div className="lg:col-span-6 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-5">
          <div className="space-y-1.5">
            <h3 className="font-display text-xl font-semibold text-[#2A1810]">
              {arStrings.scannerHeading}
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              {arStrings.scannerSubtitle}
            </p>
          </div>

          {isOfflineEffective && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-800" />
              <span>{arStrings.cameraOfflineNotice}</span>
            </div>
          )}

          {/* Camera / Image Preview Frame */}
          <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-stone-950 border border-stone-200 flex items-center justify-center">
            {cameraActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="Selected photograph for heritage analysis"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center p-6 space-y-2 text-stone-300 max-w-xs">
                <ScanSearch className="w-10 h-10 mx-auto text-amber-400" />
                <p className="text-xs font-medium text-stone-200">
                  Camera Preview & Upload Frame
                </p>
                <p className="text-[11px] text-stone-400 leading-relaxed">
                  Point your rear camera at stone vimanas, gopurams, coastal monoliths, or upload any JPEG/PNG/WebP photo.
                </p>
              </div>
            )}

            {isRecognizing && (
              <div className="absolute inset-0 bg-stone-950/75 flex flex-col items-center justify-center gap-2 text-white">
                <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
                <span className="text-xs font-semibold">
                  {arStrings.recognizingLabel}
                </span>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
              {cameraError}
            </p>
          )}

          {/* Camera & Upload Action Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={() => startCameraStream(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span>{arStrings.btnEnableCamera}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isRecognizing || isOfflineEffective}
                  onClick={handleCaptureCameraFrame}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-[#A46434] text-white rounded-lg hover:bg-[#854E25] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{arStrings.btnCaptureRecognize}</span>
                </button>
                <button
                  type="button"
                  onClick={stopCameraStream}
                  className="px-3.5 py-2.5 min-h-[44px] text-xs font-semibold border border-[#DFCEB8] bg-[#FFFDF8] text-[#2A1810] rounded-lg hover:bg-[#E8DAC8]/50 cursor-pointer"
                >
                  {arStrings.btnStopCamera}
                </button>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileUploadChange}
              className="hidden"
              aria-label="Upload monument photograph"
            />
            <button
              type="button"
              disabled={isRecognizing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold border border-[#DFCEB8] bg-[#FFFDF8] text-[#2A1810] rounded-lg hover:bg-[#E8DAC8]/50 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-4 h-4 shrink-0 text-[#2A1810]" />
              <span>{arStrings.btnUploadPhoto}</span>
            </button>
          </div>

          {/* Curated Field Reference Photos to Test Real Gemini Vision Pipeline */}
          <div className="pt-4 border-t border-[#DFCEB8] space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              {arStrings.btnAnalyzeSample} (Live Server-Side Vision Check)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_REFERENCE_IDS.map((id) => {
                const dest = destinations.find((d) => d.id === id);
                if (!dest) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isRecognizing || isOfflineEffective}
                    onClick={() => handleAnalyzeCuratedSample(id)}
                    className="px-3 py-1.5 text-xs font-medium bg-[#FAF4EB] hover:bg-[#E8DAC8] border border-[#DFCEB8] text-[#2A1810] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {dest.name.split(' (')[0]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (6 cols): Honest Recognition Output & Actions */}
        <div className="lg:col-span-6 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#DFCEB8]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Vision Verification Result
              </p>
              <h3 className="font-display text-xl font-semibold text-[#2A1810]">
                Architectural Identification
              </h3>
            </div>
            <span className="font-mono text-[11px] text-stone-500">
              Permission: {cameraPermission.toUpperCase()}
            </span>
          </div>

          {recognitionError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{recognitionError}</span>
            </div>
          )}

          {!recognitionResult && !recognitionError && (
            <div className="p-6 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] space-y-3">
              <p className="text-sm font-medium text-[#2A1810]">
                Ready for Monument Scan or Photo Analysis
              </p>
              <p className="text-xs text-stone-600 leading-relaxed">
                Images are analyzed server-side against the 28 curated Tamil Nadu destinations. Non-heritage photos or low-clarity angles are honestly flagged with uncertainty scores rather than guessed.
              </p>
              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpen3DStudio(activeDestId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] cursor-pointer"
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>Explore {activeDestination.name.split(' (')[0]} in 3D</span>
                </button>
              </div>
            </div>
          )}

          {recognitionResult && (
            <div className="space-y-4">
              {/* Confidence Header Card */}
              <div
                className={`p-4 rounded-xl border space-y-2 ${
                  recognitionResult.confidenceTier === 'high'
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : recognitionResult.confidenceTier === 'moderate'
                    ? 'bg-[#FAF4EB] border-[#B88635]/50'
                    : recognitionResult.confidenceTier === 'low'
                    ? 'bg-amber-50 border-amber-300'
                    : 'bg-stone-100 border-stone-300'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900">
                    {recognitionResult.confidenceTier === 'high' ||
                    recognitionResult.confidenceTier === 'moderate' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : recognitionResult.confidenceTier === 'low' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    ) : (
                      <HelpCircle className="w-4 h-4 text-stone-600 shrink-0" />
                    )}
                    <span>
                      {recognitionResult.confidenceTier === 'high'
                        ? arStrings.confidenceHigh
                        : recognitionResult.confidenceTier === 'moderate'
                        ? arStrings.confidenceModerate
                        : recognitionResult.confidenceTier === 'low'
                        ? arStrings.confidenceLow
                        : arStrings.confidenceUnknown}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-xs font-bold text-stone-900">
                    Confidence: {Math.round(recognitionResult.confidenceScore * 100)}%
                  </span>
                </div>

                <h4 className="font-display text-2xl font-semibold text-stone-950">
                  {recognitionResult.monumentName}
                </h4>
                {recognitionResult.dynastyAndPeriod && (
                  <p className="text-xs font-medium text-[#854E25]">
                    {recognitionResult.dynastyAndPeriod}
                    {recognitionResult.district
                      ? ` · ${recognitionResult.district} District`
                      : ''}
                  </p>
                )}
              </div>

              {/* Architectural Explanation & Honest Uncertainty */}
              <div className="space-y-2">
                <p className="text-sm text-stone-800 leading-relaxed">
                  {recognitionResult.architecturalSummary}
                </p>
                <p className="text-xs text-stone-600 bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg p-3 leading-relaxed">
                  {recognitionResult.uncertaintyNote}
                </p>
              </div>

              {/* Visual Cues List */}
              {recognitionResult.visualCues.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    {arStrings.visualCuesHeading}
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-stone-700">
                    {recognitionResult.visualCues.map((cue, idx) => (
                      <li
                        key={`${cue}-${idx}`}
                        className="px-3 py-1.5 rounded-lg bg-[#FAF4EB] border border-[#DFCEB8]"
                      >
                        {cue}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Deep Integration Actions when matched */}
              {recognitionResult.matchedDestinationId && (
                <div className="pt-3 border-t border-[#DFCEB8] flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onOpen3DStudio(recognitionResult.matchedDestinationId!)
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] cursor-pointer"
                  >
                    <Box className="w-4 h-4 shrink-0" />
                    <span>{arStrings.btnOpen3dStudio}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleSpeech}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#A46434] text-white rounded-lg hover:bg-[#854E25] cursor-pointer"
                  >
                    {isSpeaking ? (
                      <VolumeX className="w-4 h-4 shrink-0" />
                    ) : (
                      <Volume2 className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {isSpeaking
                        ? arStrings.btnStopNarration
                        : arStrings.btnListenNarration}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenStoryTimeline(recognitionResult.matchedDestinationId!)
                    }
                    className="px-3.5 py-2.5 text-xs font-semibold border border-stone-300 bg-white text-stone-800 rounded-lg hover:bg-stone-100 cursor-pointer"
                  >
                    Timeline & Epigraphy
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onAddDestinationToTrip(
                        recognitionResult.matchedDestinationId!
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border border-stone-300 bg-white text-stone-800 rounded-lg hover:bg-stone-100 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {selectedTripDestinationIds.includes(
                        recognitionResult.matchedDestinationId
                      )
                        ? 'Pinned in Route'
                        : 'Add to Route'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: INTERACTIVE 3D MONUMENT STUDIO & HONEST AR CAPABILITY LAYER
  // =========================================================================
  if (studioMode === '3d_ar') {
    return (
      <div className="mt-8 space-y-6">
        {/* Top Selector & Procedural Reconstruction Disclaimer */}
        <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#854E25]">
              {monument3DSpec.dynasty} · {monument3DSpec.era}
            </p>
            <h3 className="font-display text-xl font-semibold text-[#2A1810]">
              {monument3DSpec.monumentTitle} — 3D Monument & AR Studio
            </h3>
            <p className="text-xs text-stone-600">
              {monument3DSpec.reconstructionNotice}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-semibold text-[#2A1810] flex items-center gap-2">
              <span>Monument:</span>
              <select
                value={activeDestId}
                onChange={(e) => onRecognizedDestination(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg text-[#2A1810] cursor-pointer"
              >
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.district})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 3D Viewport / Transparent Camera Overlay Stack */}
          <div className="lg:col-span-8 relative">
            {cameraOverlayActive && cameraActive && (
              <video
                ref={overlayVideoRef}
                autoPlay
                playsInline
                muted
                className="absolute inset-0 w-full h-full object-cover rounded-xl z-0"
              />
            )}
            <div className="relative z-10">
              <Suspense
                fallback={
                  <div className="h-[420px] sm:h-[460px] rounded-2xl border border-[#DFCEB8] bg-[#FAF4EB] flex flex-col items-center justify-center text-stone-600">
                    <Compass className="w-7 h-7 text-[#2A1810] animate-spin mb-2" />
                    <p className="text-xs font-medium">
                      Loading 3D Monument Studio…
                    </p>
                  </div>
                }
              >
                <LazyHeritageMonument3DCanvas
                  spec={monument3DSpec}
                  transparentCameraOverlay={cameraOverlayActive && cameraActive}
                />
              </Suspense>
            </div>
            {cameraOverlayActive && (
              <p className="mt-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Live Camera HUD Fallback active: Your browser lacks native WebXR immersive-ar plane locking, so the 3D architectural model orbits interactively over your live camera stream without spatial anchors.
              </p>
            )}
          </div>

          {/* Right Panel: Honest AR Capability Check & Multilingual Audio Narration */}
          <div className="lg:col-span-4 space-y-5">
            {/* AR Capability Card */}
            <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-5 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {arStrings.arStatusHeading}
              </p>
              <h4 className="font-display text-base font-semibold text-[#2A1810]">
                {arReport?.statusLabel || 'Checking device WebXR capabilities...'}
              </h4>
              <p className="text-xs text-stone-600 leading-relaxed">
                {arReport?.explanation}
              </p>
              <dl className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E8DAC8] text-[11px]">
                <div>
                  <dt className="text-stone-500">WebXR AR</dt>
                  <dd className="font-mono font-semibold text-[#2A1810]">
                    {arReport?.webXrSupported ? 'Supported' : 'Unsupported'}
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Camera</dt>
                  <dd className="font-mono font-semibold text-[#2A1810]">
                    {arReport?.cameraSupported ? 'Available' : 'Unavailable'}
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">WebGL 3D</dt>
                  <dd className="font-mono font-semibold text-[#2A1810]">
                    {arReport?.webGlSupported ? 'Active' : 'Fallback'}
                  </dd>
                </div>
              </dl>

              {arReport?.cameraSupported && (
                <button
                  type="button"
                  onClick={handleEnterCameraOverlay}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold bg-[#2A1810] text-white rounded-lg hover:bg-[#462A1D] transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>
                    {cameraOverlayActive
                      ? arStrings.btnExitCameraOverlay
                      : arStrings.btnEnterCameraOverlay}
                  </span>
                </button>
              )}
              {cameraError && (
                <p className="text-[11px] text-amber-900">{cameraError}</p>
              )}
            </div>

            {/* Multilingual Narration & Cultural Companion Card */}
            <div className="bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    Multilingual Voice Guide ({langMeta.nativeName})
                  </p>
                  <h4 className="font-display text-base font-semibold text-[#2A1810]">
                    Cultural & Architectural Audio
                  </h4>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleSpeech}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  isSpeaking
                    ? 'bg-rose-800 text-white hover:bg-rose-900'
                    : 'bg-[#A46434] text-white hover:bg-[#854E25]'
                }`}
              >
                {isSpeaking ? (
                  <>
                    <VolumeX className="w-4 h-4 shrink-0" />
                    <span>{arStrings.btnStopNarration}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>{arStrings.btnListenNarration}</span>
                  </>
                )}
              </button>

              {ttsStatusNote && (
                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  {ttsStatusNote}
                </p>
              )}

              <p className="text-xs text-stone-700 leading-relaxed bg-[#FAF4EB] border border-[#DFCEB8] rounded-lg p-3 max-h-44 overflow-y-auto">
                {narrationScript}
              </p>

              <p className="text-[11px] text-stone-500 leading-relaxed">
                <strong>Verified Note:</strong> {monument3DSpec.architecturalNote}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: OFFLINE HERITAGE SNAPSHOTS & DOWNLOADED PACKS
  // =========================================================================
  const packList = Object.values(downloadedPacks);

  return (
    <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Cached Recognition History */}
      <div className="lg:col-span-6 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#DFCEB8]">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#2A1810]">
              {arStrings.offlineArchiveHeading}
            </h3>
            <p className="text-xs text-stone-600 mt-1">
              {arStrings.offlineArchiveSubtitle}
            </p>
          </div>
          {snapshots.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearHeritageRecognitionSnapshots();
                setSnapshots([]);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#DFCEB8] rounded-lg text-[#2A1810] hover:bg-[#E8DAC8]/50 shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{arStrings.clearSnapshots}</span>
            </button>
          )}
        </div>

        {snapshots.length === 0 ? (
          <p className="text-xs text-stone-600 p-4 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8]">
            {arStrings.noOfflineSnapshots}
          </p>
        ) : (
          <div className="space-y-3">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="p-4 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <strong className="text-[#2A1810]">
                    {snap.result.monumentName}
                  </strong>
                  <span className="font-mono text-[11px] text-stone-500">
                    {Math.round(snap.result.confidenceScore * 100)}% ·{' '}
                    {snap.sourceKind}
                  </span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed">
                  {snap.result.architecturalSummary}
                </p>
                {snap.result.matchedDestinationId && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onOpen3DStudio(snap.result.matchedDestinationId!)
                      }
                      className="text-xs font-semibold text-[#2A1810] underline underline-offset-4 cursor-pointer"
                    >
                      Open 3D Reconstruction
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenStoryTimeline(snap.result.matchedDestinationId!)
                      }
                      className="text-xs font-semibold text-[#854E25] underline underline-offset-4 cursor-pointer"
                    >
                      View Epigraphy Timeline
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Offline Downloaded Heritage Packs from Offline Travel Repository */}
      <div className="lg:col-span-6 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[#DFCEB8]">
          <HardDrive className="w-5 h-5 text-[#2A1810]" />
          <div>
            <h3 className="font-display text-lg font-semibold text-[#2A1810]">
              Downloaded Offline Heritage Guides ({packList.length})
            </h3>
            <p className="text-xs text-stone-600">
              Verified monument descriptions, stories, and interactive 3D reconstructions usable without mobile data.
            </p>
          </div>
        </div>

        {packList.length === 0 ? (
          <p className="text-xs text-stone-600 p-4 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8]">
            No destination packs downloaded in Offline Travel Mode yet. Curated core heritage stories and procedural 3D models remain available right here offline.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {packList.map((pack) => {
              const dest = destinations.find(
                (d) => d.id === pack.destinationId
              );
              if (!dest) return null;
              return (
                <div
                  key={pack.destinationId}
                  className="p-3.5 rounded-xl bg-[#FAF4EB] border border-[#DFCEB8] space-y-2.5"
                >
                  <div className="h-24 rounded-lg overflow-hidden bg-stone-900">
                    <ResilientImage
                      src={dest.imageUrl}
                      alt={dest.imageAlt}
                      fallbackLabel={dest.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="font-display text-sm font-semibold text-[#2A1810]">
                      {dest.name}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {dest.district} · Offline Pack v{pack.packVersion}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpen3DStudio(dest.id)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#2A1810] text-white rounded-md hover:bg-[#462A1D] cursor-pointer"
                    >
                      3D View
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenStoryTimeline(dest.id)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold border border-[#DFCEB8] bg-[#FFFDF8] text-[#2A1810] rounded-md cursor-pointer"
                    >
                      Story
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
