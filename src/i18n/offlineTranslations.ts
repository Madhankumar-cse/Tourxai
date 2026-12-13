import { SupportedLanguageCode } from './translations';

export interface OfflineUiStrings {
  navOffline: string;
  pageKicker: string;
  pageTitle: string;
  pageSubtitle: string;
  airplaneSimLabel: string;
  onlineBadge: string;
  offlineBadge: string;
  storageHeading: string;
  downloadedPacksLabel: string;
  storageUsedLabel: string;
  downloadAllPackBtn: string;
  clearStorageBtn: string;
  tabLibrary: string;
  tabOfflineMap: string;
  tabOfflinePlanner: string;
  tabOfflineKnowledge: string;
  tabEmergency: string;
  downloadBtn: string;
  retryBtn: string;
  updateBtn: string;
  deleteBtn: string;
  downloadedStatus: string;
  notDownloadedStatus: string;
  syncNowBtn: string;
  pendingSyncLabel: string;
  offlineMapFallbackNotice: string;
  offlineAiHonestyNotice: string;
  emergencyDisclaimerHeading: string;
}

const EN_OFFLINE_STRINGS: OfflineUiStrings = {
  navOffline: 'Offline 3D',
  pageKicker: 'Resilient Offline-First Tamil Nadu Pack Vault · IndexedDB + Cache API',
  pageTitle: '3D Offline Travel Mode & Local Vault',
  pageSubtitle:
    'Download destinations with verified authentic photos, historical timelines, local terrain elevation patches, saved itineraries, local Q&A knowledge, and verified emergency contacts for no-signal hill & coastal travel.',
  airplaneSimLabel: 'Simulate Airplane Mode',
  onlineBadge: 'Online · Sync Ready',
  offlineBadge: 'Offline Mode Active',
  storageHeading: 'Device Offline Vault & Storage',
  downloadedPacksLabel: 'Downloaded Packs',
  storageUsedLabel: 'Verified Local Storage',
  downloadAllPackBtn: 'Download Chola & Pandya Pack (6 Stops)',
  clearStorageBtn: 'Clear Offline Cache',
  tabLibrary: 'Destination Library',
  tabOfflineMap: 'Offline 3D Map',
  tabOfflinePlanner: 'Offline Trips & Sync',
  tabOfflineKnowledge: 'Offline Knowledge',
  tabEmergency: 'Emergency & Safety',
  downloadBtn: 'Download Pack',
  retryBtn: 'Retry Download',
  updateBtn: 'Re-verify / Update',
  deleteBtn: 'Remove',
  downloadedStatus: 'Verified Offline',
  notDownloadedStatus: 'Not Downloaded',
  syncNowBtn: 'Sync Pending Edits',
  pendingSyncLabel: 'Pending Reconnect Sync',
  offlineMapFallbackNotice:
    'Offline 3D Relief Mode renders locally cached destination elevation heightfields and coordinates. Cloud Google Maps tiles & live satellite streams are unavailable offline.',
  offlineAiHonestyNotice:
    'Local Knowledge Engine only: answers strictly from downloaded destination packs on this device. Cloud Gemini AI and live Open-Meteo telemetry are offline.',
  emergencyDisclaimerHeading:
    'Connectivity Warning: Offline mode stores verified numbers and safety playbooks locally, but cannot place calls or update advisories without cellular carrier signal.',
};

const TA_OFFLINE_STRINGS: OfflineUiStrings = {
  ...EN_OFFLINE_STRINGS,
  navOffline: 'ஆஃப்லைன் 3D',
  pageKicker: 'இணையமில்லா தமிழ்நாடு பயணத் தொகுப்பு · IndexedDB + Cache API',
  pageTitle: '3D ஆஃப்லைன் பயணப் பயன்முறை',
  pageSubtitle:
    'இணையம் இல்லாத மலை மற்றும் கடற்கரைப் பயணங்களுக்கு இடங்களின் உண்மையான புகைப்படங்கள், வரலாறு, 3D நிலப்பரப்புத் தரவு, பயணத் திட்டங்கள் மற்றும் அவசரத் தொடர்புகளை முன்பே பதிவிறக்கவும்.',
  airplaneSimLabel: 'விமானப் பயன்முறை சோதனை',
  onlineBadge: 'இணையம் இணைந்துள்ளது',
  offlineBadge: 'ஆஃப்லைன் பயன்முறை செயலில்',
  storageHeading: 'சாதன சேமிப்பகம் & பதிவிறக்க நிலை',
  downloadedPacksLabel: 'பதிவிறக்கிய இடங்கள்',
  storageUsedLabel: 'பயன்படுத்திய சேமிப்பகம்',
  downloadAllPackBtn: 'சோழர் & பாண்டியர் தொகுப்பு (6 இடங்கள்)',
  clearStorageBtn: 'சேமிப்பகத்தை காலி செய்',
  tabLibrary: 'இடங்கள் தொகுப்பு',
  tabOfflineMap: 'ஆஃப்லைன் 3D வரைபடம்',
  tabOfflinePlanner: 'ஆஃப்லைன் பயணங்கள்',
  tabOfflineKnowledge: 'ஆஃப்லைன் அறிவு',
  tabEmergency: 'அவசர உதவிகள்',
  downloadBtn: 'பதிவிறக்கு',
  retryBtn: 'மீண்டும் முயல்',
  updateBtn: 'புதுப்பி',
  deleteBtn: 'நீக்கு',
  downloadedStatus: 'ஆஃப்லைனில் தயார்',
  notDownloadedStatus: 'பதிவிறக்கப்படவில்லை',
  syncNowBtn: 'மாற்றங்களை ஒத்திசை',
  pendingSyncLabel: 'ஒத்திசைவுக்குக் காத்திருக்கிறது',
  offlineMapFallbackNotice:
    'ஆஃப்லைன் 3D வரைபடம் சாதனத்தில் சேமிக்கப்பட்ட உயரத் தரவையும் இடங்களையும் மட்டுமே காட்டும். இணையம் இல்லாமல் Google Maps செயல்படாது.',
  offlineAiHonestyNotice:
    'உள்ளூர் தரவு மட்டுமே: பதிவிறக்கிய இடங்களின் தகவல்களில் இருந்து மட்டும் பதில் அளிக்கப்படுகிறது. Gemini Cloud AI இணையம் இல்லாமல் இயங்காது.',
  emergencyDisclaimerHeading:
    'எச்சரிக்கை: அவசர எண்கள் சாதனத்தில் சேமிக்கப்பட்டுள்ளன; ஆனால் மொபைல் சிக்னல் இல்லாமல் அழைப்புகளை இணைக்க முடியாது.',
};

const OFFLINE_TRANSLATIONS: Partial<Record<SupportedLanguageCode, OfflineUiStrings>> = {
  en: EN_OFFLINE_STRINGS,
  ta: TA_OFFLINE_STRINGS,
  hi: {
    ...EN_OFFLINE_STRINGS,
    navOffline: 'ऑफ़लाइन 3D',
    pageTitle: '3D ऑफ़लाइन ट्रैवल मोड',
    airplaneSimLabel: 'एयरप्लेन मोड टेस्ट करें',
    onlineBadge: 'ऑनलाइन',
    offlineBadge: 'ऑफ़लाइन मोड सक्रिय',
    downloadBtn: 'डाउनलोड करें',
    deleteBtn: 'हटाएं',
    tabEmergency: 'आपातकालीन सहायता',
  },
  ur: {
    ...EN_OFFLINE_STRINGS,
    navOffline: 'آف لائن 3D',
    pageTitle: '3D آف لائن ٹریول موڈ',
    airplaneSimLabel: 'ایئرپلین موڈ ٹیسٹ',
    onlineBadge: 'آن لائن',
    offlineBadge: 'آف لائن موڈ فعال',
    downloadBtn: 'ڈاؤن لوڈ کریں',
    tabEmergency: 'ہنگامی معلومات',
  },
  bn: { ...EN_OFFLINE_STRINGS, navOffline: 'অফলাইন 3D' },
  mr: { ...EN_OFFLINE_STRINGS, navOffline: 'ऑफलाइन 3D' },
  te: { ...EN_OFFLINE_STRINGS, navOffline: 'ఆఫ్‌లైన్ 3D' },
  gu: { ...EN_OFFLINE_STRINGS, navOffline: 'ઑફલાઇન 3D' },
  kn: { ...EN_OFFLINE_STRINGS, navOffline: 'ಆಫ್‌ಲೈನ್ 3D' },
  or: { ...EN_OFFLINE_STRINGS, navOffline: 'ଅଫଲାଇନ୍ 3D' },
  ml: { ...EN_OFFLINE_STRINGS, navOffline: 'ഓഫ്‌ലൈൻ 3D' },
};

export function getOfflineStrings(lang: SupportedLanguageCode): OfflineUiStrings {
  return OFFLINE_TRANSLATIONS[lang] || EN_OFFLINE_STRINGS;
}
