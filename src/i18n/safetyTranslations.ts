import { SupportedLanguageCode } from './translations';

export interface SafetyUiStrings {
  navSafety: string;
  pageKicker: string;
  pageTitle: string;
  pageSubtitle: string;
  sosButtonLabel: string;
  enableGpsBtn: string;
  refreshHelpBtn: string;
  tabMapAndHelp: string;
  tabAlertsAndIndicators: string;
  tabContactsAndShare: string;
  tabOfflineGuide: string;
  layerHospitals: string;
  layerPolice: string;
  layerPharmacies: string;
  layerWeatherZones: string;
  stopSharingBtn: string;
  startSharingBtn: string;
}

const EN_SAFETY: SafetyUiStrings = {
  navSafety: 'Safety 3D',
  pageKicker: 'Verified Geospatial Safety · OpenStreetMap Overpass · NDMA SACHET',
  pageTitle: '3D Tourist Safety Intelligence',
  pageSubtitle:
    'Locate verified hospitals, police stations, and pharmacies around Tamil Nadu destinations, review official weather alerts, manage trusted contacts with explicit consent, and access offline emergency protocols.',
  sosButtonLabel: 'Emergency SOS',
  enableGpsBtn: 'Use My GPS Location',
  refreshHelpBtn: 'Refresh Verified Help Points',
  tabMapAndHelp: '3D Safety Map & Nearby Help',
  tabAlertsAndIndicators: 'Weather Alerts & Safety Indicators',
  tabContactsAndShare: 'Trusted Contacts & Location Sharing',
  tabOfflineGuide: 'Offline Emergency Guide',
  layerHospitals: 'Hospitals & Clinics',
  layerPolice: 'Police Stations',
  layerPharmacies: 'Pharmacies',
  layerWeatherZones: 'Weather Alert Zones',
  stopSharingBtn: 'Stop Sharing Now',
  startSharingBtn: 'Share Trip & Location',
};

const TA_SAFETY: SafetyUiStrings = {
  ...EN_SAFETY,
  navSafety: 'பாதுகாப்பு 3D',
  pageKicker: 'சரிபார்க்கப்பட்ட பாதுகாப்புத் தரவு · OpenStreetMap Overpass · NDMA SACHET',
  pageTitle: '3D சுற்றுலாப் பாதுகாப்பு மையம்',
  pageSubtitle:
    'தமிழ்நாடு சுற்றுலாத் தலங்களுக்கு அருகிலுள்ள மருத்துவமனைகள், காவல் நிலையங்கள், மருந்தகங்கள், அதிகாரப்பூர்வ வானிலை எச்சரிக்கைகள் மற்றும் நம்பகமான தொடர்புகளைப் பாதுகாப்பாக அணுகவும்.',
  sosButtonLabel: 'அவசர உதவி (SOS)',
  enableGpsBtn: 'என் GPS இருப்பிடத்தை பயன்படுத்து',
  refreshHelpBtn: 'உதவி மையங்களைப் புதுப்பி',
  tabMapAndHelp: '3D பாதுகாப்பு வரைபடம் & உதவி',
  tabAlertsAndIndicators: 'வானிலை எச்சரிக்கை & குறியீடுகள்',
  tabContactsAndShare: 'நம்பகத் தொடர்புகள் & பகிர்வு',
  tabOfflineGuide: 'ஆஃப்லைன் அவசர வழிகாட்டி',
  layerHospitals: 'மருத்துவமனைகள்',
  layerPolice: 'காவல் நிலையங்கள்',
  layerPharmacies: 'மருந்தகங்கள்',
  layerWeatherZones: 'வானிலை எச்சரிக்கை மண்டலங்கள்',
  stopSharingBtn: 'பகிர்வை உடனே நிறுத்து',
  startSharingBtn: 'பயண விவரத்தைப் பகிர்',
};

const SAFETY_TRANSLATIONS: Partial<Record<SupportedLanguageCode, SafetyUiStrings>> = {
  en: EN_SAFETY,
  ta: TA_SAFETY,
  hi: {
    ...EN_SAFETY,
    navSafety: 'सुरक्षा 3D',
    pageTitle: '3D पर्यटक सुरक्षा प्रणाली',
    sosButtonLabel: 'आपातकालीन SOS',
    enableGpsBtn: 'मेरा GPS उपयोग करें',
    stopSharingBtn: 'साझा करना रोकें',
  },
  ur: {
    ...EN_SAFETY,
    navSafety: 'تحفظ 3D',
    pageTitle: '3D سیاحوں کی حفاظتی رہنمائی',
    sosButtonLabel: 'ہنگامی SOS',
    stopSharingBtn: 'شیئرنگ بند کریں',
  },
  bn: { ...EN_SAFETY, navSafety: 'সুরক্ষা 3D', sosButtonLabel: 'জরুরি SOS' },
  mr: { ...EN_SAFETY, navSafety: 'सुरक्षा 3D', sosButtonLabel: 'आणीबाणी SOS' },
  te: { ...EN_SAFETY, navSafety: 'భద్రత 3D', sosButtonLabel: 'అత్యవసర SOS' },
  gu: { ...EN_SAFETY, navSafety: 'સુરક્ષા 3D', sosButtonLabel: 'કટોકટી SOS' },
  kn: { ...EN_SAFETY, navSafety: 'ಭದ್ರತೆ 3D', sosButtonLabel: 'ತುರ್ತು SOS' },
  or: { ...EN_SAFETY, navSafety: 'ସୁରକ୍ଷା 3D', sosButtonLabel: 'ଜରୁରୀ SOS' },
  ml: { ...EN_SAFETY, navSafety: 'സുരക്ഷ 3D', sosButtonLabel: 'അടിയന്തര SOS' },
};

export function getSafetyStrings(lang: SupportedLanguageCode): SafetyUiStrings {
  return SAFETY_TRANSLATIONS[lang] || EN_SAFETY;
}
