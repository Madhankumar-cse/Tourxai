import { SupportedLanguageCode } from './translations';

export interface MarketplaceUiStrings {
  navMarketplace: string;
  pageKicker: string;
  pageTitle: string;
  pageSubtitle: string;
  tabMapDirectory: string;
  tabFoodHomestays: string;
  tabLocalEconomy: string;
  tabSavedAndSubmit: string;
  searchPlaceholder: string;
  filterAll: string;
  filterArtisan: string;
  filterFood: string;
  filterHomestay: string;
  filterExperience: string;
  filterGiTagged: string;
  fetchLiveOsmBtn: string;
  verifiedOnlyToggle: string;
  includeUnverifiedToggle: string;
  viewProfileBtn: string;
  saveOfflineBtn: string;
  savedOfflineBtn: string;
  navigateBtn: string;
  verifiedOfficialBadge: string;
  verifiedOsmBadge: string;
  unverifiedBadge: string;
  submitTipHeading: string;
  noContactNote: string;
}

const EN_MARKETPLACE: MarketplaceUiStrings = {
  navMarketplace: 'Artisans 3D',
  pageKicker: 'GI-Tagged Crafts · OpenStreetMap Directory · Transparent Local Economy',
  pageTitle: '3D Local Business & Artisan Discovery',
  pageSubtitle:
    'Explore verified Geographical Indication (GI) artisan quarters, regional Tamil food traditions, community homestays, and village cultural trails across Tamil Nadu—mapped in 3D with full source verification and offline saving.',
  tabMapDirectory: '3D Discovery Map & Artisans',
  tabFoodHomestays: 'Regional Food, Homestays & Trails',
  tabLocalEconomy: 'Local Economy Intelligence',
  tabSavedAndSubmit: 'Saved Offline & Submit Tip',
  searchPlaceholder: 'Search artisans, GI crafts, regional food, districts...',
  filterAll: 'All Verified',
  filterArtisan: 'Artisans & Crafts',
  filterFood: 'Regional Food',
  filterHomestay: 'Homestays',
  filterExperience: 'Village Trails',
  filterGiTagged: 'GI-Tagged Only',
  fetchLiveOsmBtn: 'Discover Nearby OSM Businesses',
  verifiedOnlyToggle: 'Verified Only',
  includeUnverifiedToggle: 'Include Unverified Tips',
  viewProfileBtn: 'Inspect Profile',
  saveOfflineBtn: 'Save Offline',
  savedOfflineBtn: 'Saved Offline',
  navigateBtn: 'Directions',
  verifiedOfficialBadge: 'Official GI / Registry',
  verifiedOsmBadge: 'Live OpenStreetMap',
  unverifiedBadge: 'Unverified Community Tip',
  submitTipHeading: 'Log a Local Tip on Your Device (Marked Unverified)',
  noContactNote: 'Public phone/hours not listed in official registry or OSM tags.',
};

const TA_MARKETPLACE: MarketplaceUiStrings = {
  ...EN_MARKETPLACE,
  navMarketplace: 'கலைஞர்கள் 3D',
  pageKicker: 'GI புவிசார் குறியீடு · OpenStreetMap · வெளிப்படையான உள்ளூர் பொருளாதாரம்',
  pageTitle: '3D உள்ளூர் வணிகம் & கைவினைக் கலைஞர்கள்',
  pageSubtitle:
    'தமிழ்நாட்டின் சரிபார்க்கப்பட்ட புவிசார் குறியீடு (GI) கைவினை மையங்கள், பாரம்பரிய உணவுகள், கிராமிய தங்குமிடங்கள் மற்றும் கலாச்சார அனுபவங்களை 3D வரைபடத்தில் கண்டறிந்து ஆஃப்லைனில் சேமிக்கவும்.',
  tabMapDirectory: '3D வரைபடம் & கைவினைஞர்கள்',
  tabFoodHomestays: 'உணவு, தங்குமிடம் & கிராமிய நடை',
  tabLocalEconomy: 'உள்ளூர் பொருளாதாரத் தரவு',
  tabSavedAndSubmit: 'சேமித்தவை & குறிப்பு சேர்',
  searchPlaceholder: 'தஞ்சாவூர் ஓவியம், காஞ்சி பட்டு, உணவு, மாவட்டம் தேடவும்...',
  filterAll: 'அனைத்து சரிபார்க்கப்பட்டவை',
  filterArtisan: 'கைவினை & GI கலை',
  filterFood: 'பாரம்பரிய உணவு',
  filterHomestay: 'தங்குமிடங்கள்',
  filterExperience: 'கிராமிய அனுபவம்',
  filterGiTagged: 'GI குறியீடு மட்டும்',
  fetchLiveOsmBtn: 'அருகிலுள்ள OSM வணிகங்களைத் தேடு',
  verifiedOnlyToggle: 'சரிபார்க்கப்பட்டவை மட்டும்',
  includeUnverifiedToggle: 'சரிபார்க்கப்படாத குறிப்புகளையும் காட்டு',
  viewProfileBtn: 'விவரம் காண்க',
  saveOfflineBtn: 'ஆஃப்லைனில் சேமி',
  savedOfflineBtn: 'சேமிக்கப்பட்டது',
  navigateBtn: 'வழிகாட்டுதல்',
  verifiedOfficialBadge: 'அரசு GI / அதிகாரப்பூர்வ பதிவு',
  verifiedOsmBadge: 'நேரடி OpenStreetMap',
  unverifiedBadge: 'சரிபார்க்கப்படாத பயனர் குறிப்பு',
  submitTipHeading: 'சரிபார்க்கப்படாத உள்ளூர் குறிப்பைச் சேர் (சாதனத்தில் மட்டும்)',
  noContactNote: 'அதிகாரப்பூர்வ பதிவில் பொதுத் தொலைபேசி / நேரம் வழங்கப்படவில்லை.',
};

const MARKETPLACE_TRANSLATIONS: Partial<
  Record<SupportedLanguageCode, MarketplaceUiStrings>
> = {
  en: EN_MARKETPLACE,
  ta: TA_MARKETPLACE,
  hi: {
    ...EN_MARKETPLACE,
    navMarketplace: 'शिल्पकार 3D',
    pageTitle: '3D स्थानीय व्यवसाय और शिल्पकार खोज',
    tabMapDirectory: '3D मानचित्र और शिल्पकार',
    tabFoodHomestays: 'भोजन, होमस्टे और अनुभव',
    tabLocalEconomy: 'स्थानीय अर्थव्यवस्था',
    tabSavedAndSubmit: 'ऑफ़लाइन सहेजा गया',
    filterAll: 'सभी सत्यापित',
    filterArtisan: 'शिल्पकार और GI',
    filterFood: 'क्षेत्रीय भोजन',
    filterHomestay: 'होमस्टे',
    saveOfflineBtn: 'ऑफ़लाइन सहेजें',
  },
  ur: {
    ...EN_MARKETPLACE,
    navMarketplace: 'دستکار 3D',
    pageTitle: '3D مقامی کاروبار اور دستکاری دریافت',
    tabMapDirectory: '3D نقشہ اور دستکار',
    tabFoodHomestays: 'مقامی کھانے اور ہوم اسٹے',
    tabLocalEconomy: 'مقامی معیشت',
    tabSavedAndSubmit: 'محفوظ شدہ اور تجویز',
    filterAll: 'تمام تصدیق شدہ',
    saveOfflineBtn: 'آف لائن محفوظ کریں',
  },
  bn: {
    ...EN_MARKETPLACE,
    navMarketplace: 'কারুশিল্পী 3D',
    pageTitle: '3D স্থানীয় ব্যবসা ও কারুশিল্পী',
    filterAll: 'সব যাচাইকৃত',
  },
  mr: {
    ...EN_MARKETPLACE,
    navMarketplace: 'कारागीर 3D',
    pageTitle: '3D स्थानिक व्यवसाय व कारागीर शोध',
    filterAll: 'सर्व सत्यापित',
  },
  te: {
    ...EN_MARKETPLACE,
    navMarketplace: 'హస్తకళలు 3D',
    pageTitle: '3D స్థానిక వ్యాపారాలు & హస్తకళాకారులు',
    filterAll: 'అన్నీ ధృవీకరించబడినవి',
  },
  gu: {
    ...EN_MARKETPLACE,
    navMarketplace: 'કારીગરો 3D',
    pageTitle: '3D સ્થાનિક વ્યવસાય અને કારીગરો',
    filterAll: 'બધા ચકાસાયેલ',
  },
  kn: {
    ...EN_MARKETPLACE,
    navMarketplace: 'ಕುಶಲಕರ್ಮಿ 3D',
    pageTitle: '3D ಸ್ಥಳೀಯ ವ್ಯಾಪಾರ ಮತ್ತು ಕುಶಲಕರ್ಮಿಗಳು',
    filterAll: 'ಎಲ್ಲಾ ಪರಿಶೀಲಿತ',
  },
  or: {
    ...EN_MARKETPLACE,
    navMarketplace: 'କାରୀଗର 3D',
    pageTitle: '3D ସ୍ଥାନୀୟ ବ୍ୟବସାୟ ଓ କାରିଗର',
    filterAll: 'ସମସ୍ତ ଯାଞ୍ଚିତ',
  },
  ml: {
    ...EN_MARKETPLACE,
    navMarketplace: 'കരകൗശലം 3D',
    pageTitle: '3D പ്രാദേശിക ബിസിനസ്സും കരകൗശലവും',
    filterAll: 'എല്ലാം പരിശോധിച്ചത്',
  },
};

export function getMarketplaceStrings(
  lang: SupportedLanguageCode
): MarketplaceUiStrings {
  return MARKETPLACE_TRANSLATIONS[lang] || EN_MARKETPLACE;
}
