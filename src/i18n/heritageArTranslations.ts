import { SupportedLanguageCode } from './translations';

export interface HeritageArStrings {
  tabStoryTimeline: string;
  tabVisionScanner: string;
  tab3dArStudio: string;
  tabOfflineArchive: string;
  scannerHeading: string;
  scannerSubtitle: string;
  btnEnableCamera: string;
  btnCaptureRecognize: string;
  btnStopCamera: string;
  btnUploadPhoto: string;
  btnAnalyzeSample: string;
  cameraPermissionDenied: string;
  cameraUnavailable: string;
  cameraOfflineNotice: string;
  recognizingLabel: string;
  confidenceHigh: string;
  confidenceModerate: string;
  confidenceLow: string;
  confidenceUnknown: string;
  visualCuesHeading: string;
  btnOpen3dStudio: string;
  btnListenNarration: string;
  btnStopNarration: string;
  arStatusHeading: string;
  btnEnterCameraOverlay: string;
  btnExitCameraOverlay: string;
  reconstructionNotice: string;
  offlineArchiveHeading: string;
  offlineArchiveSubtitle: string;
  noOfflineSnapshots: string;
  clearSnapshots: string;
}

const EN_HERITAGE_AR: HeritageArStrings = {
  tabStoryTimeline: 'Story & Timeline',
  tabVisionScanner: 'AI Vision Scanner',
  tab3dArStudio: '3D Monument & AR',
  tabOfflineArchive: 'Offline Heritage',
  scannerHeading: 'AI Heritage Image Recognition',
  scannerSubtitle:
    'Scan a Tamil Nadu monument with your live camera or upload a photo. Gemini Vision evaluates visual architectural cues honestly and declines certainty on unknown scenes.',
  btnEnableCamera: 'Enable Camera Preview',
  btnCaptureRecognize: 'Capture & Identify',
  btnStopCamera: 'Stop Camera',
  btnUploadPhoto: 'Upload Photo (JPEG / PNG / WebP)',
  btnAnalyzeSample: 'Test Curated Reference',
  cameraPermissionDenied:
    'Camera access was denied in browser settings. You can still upload a photograph from your device or explore curated heritage sites.',
  cameraUnavailable:
    'No live camera device detected in this browser. Use Photo Upload or Curated Field Reference instead.',
  cameraOfflineNotice:
    'Offline mode active: live AI image recognition requires internet connectivity, while cached monument stories, timelines, and 3D models remain usable offline.',
  recognizingLabel: 'Analyzing architectural cues...',
  confidenceHigh: 'High Confidence Match',
  confidenceModerate: 'Moderate Confidence Match',
  confidenceLow: 'Low Confidence — Visual Verification Required',
  confidenceUnknown: 'Unrecognized / Not a Verified TN Monument',
  visualCuesHeading: 'Observed Architectural Cues',
  btnOpen3dStudio: 'Open 3D Monument & AR',
  btnListenNarration: 'Listen in Active Language',
  btnStopNarration: 'Stop Audio',
  arStatusHeading: 'AR & Device Capability Check',
  btnEnterCameraOverlay: 'Launch Live Camera Overlay (Non-AR Fallback)',
  btnExitCameraOverlay: 'Return to 3D Studio Backdrop',
  reconstructionNotice:
    'Interactive Procedural 3D Architectural Reconstruction (Not an ASI Photogrammetric Scan)',
  offlineArchiveHeading: 'Offline Heritage History & Downloaded Packs',
  offlineArchiveSubtitle:
    'Previously recognized monument records and downloaded destination packs stay available offline without internet access.',
  noOfflineSnapshots: 'No monument recognitions saved on this device yet.',
  clearSnapshots: 'Clear Recognition History',
};

const TA_HERITAGE_AR: HeritageArStrings = {
  ...EN_HERITAGE_AR,
  tabStoryTimeline: 'வரலாறு & காலக்கோடு',
  tabVisionScanner: 'AI புகைப்பட அறிதல்',
  tab3dArStudio: '3D நினைவுச்சின்னம் & AR',
  tabOfflineArchive: 'ஆஃப்லைன் மரபு',
  scannerHeading: 'AI தமிழ்நாடு மரபுச்சின்ன புகைப்பட அறிதல்',
  scannerSubtitle:
    'நேரடி கேமரா அல்லது புகைப்படம் மூலம் தமிழ்நாடு நினைவுச்சின்னங்களை அடையாளம் காணுங்கள். குறைந்த உறுதித்தன்மை உள்ள படங்களுக்கு வெளிப்படையாகத் தெரிவிக்கப்படும்.',
  btnEnableCamera: 'கேமரா இயக்கவும்',
  btnCaptureRecognize: 'படம் பிடித்து அடையாளம் காண்',
  btnStopCamera: 'கேமரா நிறுத்து',
  btnUploadPhoto: 'புகைப்படம் பதிவேற்று (JPEG / PNG / WebP)',
  btnAnalyzeSample: 'சான்றுப் படத்தைச் சோதிக்கவும்',
  recognizingLabel: 'கட்டிடக்கலை அடையாளங்கள் பகுப்பாய்வு செய்யப்படுகின்றன...',
  confidenceHigh: 'அதிக உறுதித்தன்மை பொருத்தம்',
  confidenceModerate: 'மிதமான உறுதித்தன்மை',
  confidenceLow: 'குறைந்த உறுதித்தன்மை — சரிபார்ப்பு தேவை',
  confidenceUnknown: 'அடையாளம் காணப்படவில்லை / தமிழ்நாடு மரபுச்சின்னம் அல்ல',
  visualCuesHeading: 'கண்டறியப்பட்ட கட்டிடக்கலை அடையாளங்கள்',
  btnOpen3dStudio: '3D நினைவுச்சின்னம் திற',
  btnListenNarration: 'தமிழில் / தேர்ந்த மொழியில் கேளுங்கள்',
  btnStopNarration: 'ஒலியை நிறுத்து',
  arStatusHeading: 'AR மற்றும் சாதனத் திறன் சோதனை',
  btnEnterCameraOverlay: 'கேமரா மேலடுக்கு (AR அல்லாத மாற்று)',
  btnExitCameraOverlay: '3D ஸ்டுடியோவுக்குத் திரும்பு',
  offlineArchiveHeading: 'ஆஃப்லைன் மரபு வரலாறு & பதிவிறக்கங்கள்',
  clearSnapshots: 'வரலாற்றை அழி',
};

const HI_HERITAGE_AR: HeritageArStrings = {
  ...EN_HERITAGE_AR,
  tabStoryTimeline: 'इतिहास और समयरेखा',
  tabVisionScanner: 'AI दृश्य पहचान',
  tab3dArStudio: '3D स्मारक और AR',
  tabOfflineArchive: 'ऑफ़लाइन विरासत',
  scannerHeading: 'AI तमिलनाडु विरासत छवि पहचान',
  btnEnableCamera: 'कैमरा पूर्वावलोकन चालू करें',
  btnCaptureRecognize: 'फोटो लें और पहचानें',
  btnStopCamera: 'कैमरा बंद करें',
  btnUploadPhoto: 'फोटो अपलोड करें (JPEG / PNG / WebP)',
  btnListenNarration: 'चयनित भाषा में सुनें',
  btnStopNarration: 'ऑडियो रोकें',
  confidenceHigh: 'उच्च विश्वास मिलान',
  confidenceLow: 'कम विश्वास — दृश्य सत्यापन आवश्यक',
  confidenceUnknown: 'अज्ञात / सत्यापित तमिलनाडु स्मारक नहीं',
};

const HERITAGE_AR_MAP: Partial<Record<SupportedLanguageCode, HeritageArStrings>> = {
  en: EN_HERITAGE_AR,
  ta: TA_HERITAGE_AR,
  hi: HI_HERITAGE_AR,
  ur: {
    ...EN_HERITAGE_AR,
    tabStoryTimeline: 'تاریخ اور ٹائم لائن',
    tabVisionScanner: 'AI تصویر کی شناخت',
    tab3dArStudio: '3D یادگار اور AR',
    tabOfflineArchive: 'آف لائن ورثہ',
    btnListenNarration: 'منتخب زبان میں سنیں',
  },
  te: {
    ...EN_HERITAGE_AR,
    tabStoryTimeline: 'చరిత్ర & కాలక్రమం',
    tabVisionScanner: 'AI దృశ్య గుర్తింపు',
    tab3dArStudio: '3D స్మారకం & AR',
    tabOfflineArchive: 'ఆఫ్‌లైన్ వారసత్వం',
    btnListenNarration: 'ఎంచుకున్న భాషలో వినండి',
  },
  kn: {
    ...EN_HERITAGE_AR,
    tabStoryTimeline: 'ಇತಿಹಾಸ ಮತ್ತು ಕಾಲರೇಖೆ',
    tabVisionScanner: 'AI ಚಿತ್ರ ಗುರುತಿಸುವಿಕೆ',
    tab3dArStudio: '3D ಸ್ಮಾರಕ ಮತ್ತು AR',
    tabOfflineArchive: 'ಆಫ್‌ಲೈನ್ ಪರಂಪರೆ',
    btnListenNarration: 'ಆಯ್ಕೆಮಾಡಿದ ಭಾಷೆಯಲ್ಲಿ ಕೇಳಿ',
  },
  ml: {
    ...EN_HERITAGE_AR,
    tabStoryTimeline: 'ചരിത്രവും ടൈംലൈനും',
    tabVisionScanner: 'AI ചിത്ര തിരിച്ചറിയൽ',
    tab3dArStudio: '3D സ്മാരകവും AR-ഉം',
    tabOfflineArchive: 'ഓഫ്‌ലൈൻ പൈതൃകം',
    btnListenNarration: 'തിരഞ്ഞെടുത്ത ഭാഷയിൽ കേൾക്കുക',
  },
  mr: {
    ...EN_HERITAGE_AR,
    tabStoryTimeline: 'इतिहास आणि कालरेषा',
    tabVisionScanner: 'AI प्रतिमा ओळख',
    tab3dArStudio: '3D स्मारक आणि AR',
    tabOfflineArchive: 'ऑफलाइन वारसा',
  },
  bn: {
    ...EN_HERITAGE_AR,
    tabStoryTimeline: 'ইতিহাস ও সময়রেখা',
    tabVisionScanner: 'AI ছবি শনাক্তকরণ',
    tab3dArStudio: '3D স্মৃতিস্তম্ভ ও AR',
    tabOfflineArchive: 'অফলাইন ঐতিহ্য',
  },
  gu: {
    ...EN_HERITAGE_AR,
    tabStoryTimeline: 'ઇતિહાસ અને સમયરેખા',
    tabVisionScanner: 'AI ફોટો ઓળખ',
    tab3dArStudio: '3D સ્મારક અને AR',
    tabOfflineArchive: 'ઓફલાઇન વારસો',
  },
  or: {
    ...EN_HERITAGE_AR,
    tabStoryTimeline: 'ଇତିହାସ ଏବଂ ସମୟସୀମା',
    tabVisionScanner: 'AI ଚିତ୍ର ଚିହ୍ନଟ',
    tab3dArStudio: '3D ସ୍ମାରକୀ ଏବଂ AR',
    tabOfflineArchive: 'ଅଫଲାଇନ୍ ଐତିହ୍ୟ',
  },
};

export function getHeritageArStrings(
  code: SupportedLanguageCode
): HeritageArStrings {
  return HERITAGE_AR_MAP[code] || EN_HERITAGE_AR;
}
