import { SupportedLanguageCode } from './translations';
import { MapCategoryFilter } from '../domain/map-explorer';

export interface MapUIStrings {
  navMap: string;
  mapKicker: string;
  mapTitle: string;
  mapSubtitle: string;
  searchPlaceholder: string;
  fitAllPinsBtn: string;
  resetViewBtn: string;
  loadingMapText: string;
  mapConfigErrorTitle: string;
  mapConfigErrorDesc: string;
  retryBtn: string;
  emptyFilterTitle: string;
  emptyFilterDesc: string;
  clearFiltersBtn: string;
  tabInspector: string;
  tabRoutePlanner: string;
  verifiedRecordTag: string;
  planningEstimateTag: string;
  coordinatesLabel: string;
  nearestRailheadLabel: string;
  estDailyCostLabel: string;
  balancingSectionTitle: string;
  balancingSectionHint: string;
  nonPeakNote: string;
  swapOnMapBtn: string;
  focusOnMapBtn: string;
  addToItineraryBtn: string;
  inItineraryBtn: string;
  addToRouteBtn: string;
  inRouteBtn: string;
  routeStopsTitle: string;
  routeEmptyDesc: string;
  importTripStopsBtn: string;
  clearRouteBtn: string;
  travelModeLabel: string;
  modeDriving: string;
  modeTwoWheeler: string;
  calculatingRouteText: string;
  routeErrorPrefix: string;
  routeProviderTag: string;
  totalDistanceLabel: string;
  estDriveTimeLabel: string;
  legBreakdownTitle: string;
  sendToPlannerBtn: string;
  syncAndSaveBtn: string;
  savedToastText: string;
  clusterExpandHint: string;
  coordinateVerifiedLabel: string;
  zoomInLabel: string;
  zoomOutLabel: string;
  fitStateLabel: string;
  routeFallbackProviderTag: string;
  routeFallbackDisclaimer: string;
  retryLiveRouteBtn: string;
  switchTo3DReliefBtn: string;
  categories: Record<MapCategoryFilter, string>;
}

const EN_MAP: MapUIStrings = {
  navMap: 'Smart Map',
  mapKicker: 'Geospatial Discovery & Dynamic Balancing',
  mapTitle: 'Smart Interactive Tamil Nadu Tourism Map',
  mapSubtitle:
    'Explore all 28 verified TourX AI destinations, inspect balancing alternatives for high-demand hubs, and build multi-stop routes backed by live road routing.',
  searchPlaceholder: 'Search destination, district, or craft...',
  fitAllPinsBtn: 'Fit Visible Pins',
  resetViewBtn: 'Reset Tamil Nadu',
  loadingMapText: 'Loading interactive Tamil Nadu map...',
  mapConfigErrorTitle: 'Interactive map service is currently unavailable',
  mapConfigErrorDesc:
    'Verify Google Maps API configuration or network connectivity. Your destination atlas and trip planner remain fully functional.',
  retryBtn: 'Retry',
  emptyFilterTitle: 'No destinations match this filter',
  emptyFilterDesc: 'Try selecting another category or clearing your search query.',
  clearFiltersBtn: 'Show All 28 Destinations',
  tabInspector: 'Destination & Balancing',
  tabRoutePlanner: 'Route Planner',
  verifiedRecordTag: 'Verified Record',
  planningEstimateTag: 'Planning Estimate',
  coordinatesLabel: 'Coordinates',
  nearestRailheadLabel: 'Nearest Railhead',
  estDailyCostLabel: 'Est. Daily Stay (Eco–Comfort)',
  balancingSectionTitle: 'Smart Tourism Balancing Alternatives',
  balancingSectionHint:
    'Lower-demand sanctuaries with comparable heritage or ecology to ease congestion.',
  nonPeakNote:
    'This destination already operates at balanced seasonal demand. Select a Popular hub to view decongestion alternatives.',
  swapOnMapBtn: 'Swap in Itinerary',
  focusOnMapBtn: 'Locate Pin',
  addToItineraryBtn: 'Add to Itinerary',
  inItineraryBtn: 'In Active Itinerary',
  addToRouteBtn: 'Add to Map Route',
  inRouteBtn: 'In Map Route',
  routeStopsTitle: 'Multi-Stop Route Sequence',
  routeEmptyDesc:
    'Select at least 2 destinations on the map or click "Add to Map Route" to compute road distance and travel duration.',
  importTripStopsBtn: 'Load Active Trip Stops',
  clearRouteBtn: 'Clear Route',
  travelModeLabel: 'Road Mode',
  modeDriving: 'Car / Cab (Highway)',
  modeTwoWheeler: 'Two-Wheeler',
  calculatingRouteText: 'Computing verified road route...',
  routeErrorPrefix: 'Unable to compute route',
  routeProviderTag: 'Google Routes API',
  totalDistanceLabel: 'Road Distance',
  estDriveTimeLabel: 'Est. Travel Time',
  legBreakdownTitle: 'Leg-by-Leg Breakdown',
  sendToPlannerBtn: 'Open in Trip Planner',
  syncAndSaveBtn: 'Sync & Save Itinerary',
  savedToastText: 'Route synchronized and saved to your itineraries.',
  clusterExpandHint: 'Click cluster to zoom and expand nearby destinations',
  coordinateVerifiedLabel: 'Verified Site Coordinates',
  zoomInLabel: 'Zoom in',
  zoomOutLabel: 'Zoom out',
  fitStateLabel: 'Fit statewide',
  routeFallbackProviderTag: 'Planning Estimate — Routes API unavailable',
  routeFallbackDisclaimer:
    'Calculated via Haversine 1.26x highway road factor. Not live traffic or turn-by-turn road navigation.',
  retryLiveRouteBtn: 'Retry Live Route',
  switchTo3DReliefBtn: 'Switch to 3D Relief Map',
  categories: {
    all: 'All Destinations',
    unesco_heritage: 'UNESCO Heritage',
    historical_places: 'Historical Places',
    spiritual: 'Spiritual',
    nature_wildlife: 'Nature & Wildlife',
    beaches: 'Beaches',
    adventure: 'Adventure',
    hidden_gems: 'Hidden Gems',
    popular: 'Popular Destinations',
  },
};

const MAP_LOCALIZATIONS: Record<SupportedLanguageCode, MapUIStrings> = {
  en: EN_MAP,
  ta: {
    ...EN_MAP,
    navMap: 'வரைபடம்',
    mapKicker: 'புவியியல் தேடல் மற்றும் கூட்ட நெரிசல் சமநிலை',
    mapTitle: 'தமிழ்நாடு திறன்மிகு சுற்றுலா வரைபடம்',
    mapSubtitle:
      'சரிபார்க்கப்பட்ட 28 தமிழ்நாடு சுற்றுலாத் தலங்களை வரைபடத்தில் காண்க; அதிக நெரிசல் மையங்களுக்கான மாற்று மறைந்த நவரத்தினங்களை ஒப்பிட்டு சாலைப் பயணத் திட்டத்தை உருவாக்குங்கள்.',
    searchPlaceholder: 'ஊர், மாவட்டம் அல்லது கைவினைப் பொருளைத் தேடுங்கள்...',
    fitAllPinsBtn: 'அனைத்து இடங்களையும் காட்டு',
    resetViewBtn: 'தமிழ்நாடு முழுப் பார்வை',
    loadingMapText: 'தமிழ்நாடு வரைபடம் ஏற்றப்படுகிறது...',
    mapConfigErrorTitle: 'வரைபடச் சேவை தற்போது கிடைக்கவில்லை',
    mapConfigErrorDesc:
      'வரைபட API அமைப்பு அல்லது இணைய இணைப்பைச் சரிபார்க்கவும். பயணத் திட்டமிடல் தொடர்ந்து இயங்கும்.',
    retryBtn: 'மீண்டும் முயற்சிக்கவும்',
    emptyFilterTitle: 'இந்த வடிகட்டிக்கு இடங்கள் இல்லை',
    emptyFilterDesc: 'வேறு வகையைத் தேர்வு செய்யவும் அல்லது தேடலை அழிக்கவும்.',
    clearFiltersBtn: '28 இடங்களையும் காட்டு',
    tabInspector: 'இடம் & மாற்றுப் பரிந்துரை',
    tabRoutePlanner: 'பயணப் பாதை',
    verifiedRecordTag: 'சரிபார்க்கப்பட்ட தகவல்',
    planningEstimateTag: 'திட்டமிடல் மதிப்பீடு',
    coordinatesLabel: 'புவியியல் ஆயத்தொலைவு',
    nearestRailheadLabel: 'அருகிலுள்ள ரயில் நிலையம்',
    estDailyCostLabel: 'மதிப்பிடப்பட்ட தினசரி செலவு',
    balancingSectionTitle: 'கூட்ட நெரிசல் சமநிலை மாற்று இடங்கள்',
    balancingSectionHint:
      'அதிக நெரிசலைத் தவிர்க்க ஒத்த பாரம்பரியம் அல்லது இயற்கை கொண்ட அமைதியான இடங்கள்.',
    nonPeakNote:
      'இந்தத் தலம் ஏற்கனவே சமநிலையான பார்வையாளர் எண்ணிக்கையைக் கொண்டுள்ளது.',
    swapOnMapBtn: 'பயணத்தில் மாற்றுக',
    focusOnMapBtn: 'வரைபடத்தில் காட்டு',
    addToItineraryBtn: 'பயணத்தில் சேர்',
    inItineraryBtn: 'பயணத்தில் உள்ளது',
    addToRouteBtn: 'பாதையில் சேர்',
    inRouteBtn: 'பாதையில் உள்ளது',
    routeStopsTitle: 'பல-நிறுத்த பயணப் பாதை',
    routeEmptyDesc:
      'சாலை தூரம் மற்றும் பயண நேரத்தைக் கணக்கிட குறைந்தது 2 இடங்களைத் தேர்ந்தெடுக்கவும்.',
    importTripStopsBtn: 'தற்போதைய பயண இடங்களை ஏற்றுக',
    clearRouteBtn: 'பாதையை அழி',
    travelModeLabel: 'பயண வகை',
    modeDriving: 'கார் / நெடுஞ்சாலை',
    modeTwoWheeler: 'இருசக்கர வாகனம்',
    calculatingRouteText: 'சாலைப் பாதை கணக்கிடப்படுகிறது...',
    routeErrorPrefix: 'பாதையைக் கணக்கிட முடியவில்லை',
    totalDistanceLabel: 'சாலை தூரம்',
    estDriveTimeLabel: 'மதிப்பிடப்பட்ட பயண நேரம்',
    legBreakdownTitle: 'பகுதி வாரியான விவரம்',
    sendToPlannerBtn: 'பயணத் திட்டத்தில் திற',
    syncAndSaveBtn: 'ஒத்திசைத்துச் சேமி',
    savedToastText: 'பாதை உங்கள் பயணத் திட்டத்துடன் சேமிக்கப்பட்டது.',
    routeFallbackProviderTag: 'திட்டமிடல் மதிப்பீடு — Routes API கிடைக்கவில்லை',
    routeFallbackDisclaimer:
      'Haversine 1.26x நெடுஞ்சாலை காரணி மூலம் கணக்கிடப்பட்டது. நேரலைப் போக்குவரத்து அல்லது திருப்பம்-திருப்பம் வழிகாட்டல் அல்ல.',
    retryLiveRouteBtn: 'நேரலைப் பாதையை மீண்டும் முயற்சி',
    switchTo3DReliefBtn: '3D நிலப்பரப்பு வரைபடத்திற்கு மாறு',
    categories: {
      all: 'அனைத்து இடங்கள்',
      unesco_heritage: 'யுனெஸ்கோ பாரம்பரியம்',
      historical_places: 'வரலாற்றுத் தலங்கள்',
      spiritual: 'ஆன்மீகம் & கோயில்கள்',
      nature_wildlife: 'இயற்கை & வனவிலங்கு',
      beaches: 'கடற்கரைகள்',
      adventure: 'சாகசம் & மலைப்பயணம்',
      hidden_gems: 'மறைந்த நவரத்தினங்கள்',
      popular: 'பிரபல இடங்கள்',
    },
  },
  hi: {
    ...EN_MAP,
    navMap: 'स्मार्ट मैप',
    mapKicker: 'भू-स्थानिक खोज और पर्यटन संतुलन',
    mapTitle: 'स्मार्ट इंटरैक्टिव तमिलनाडु पर्यटन मानचित्र',
    mapSubtitle:
      'सभी 28 सत्यापित गंतव्यों का अन्वेषण करें, भीड़भाड़ वाले केंद्रों के शांत विकल्प देखें और सटीक सड़क मार्ग बनाएं।',
    searchPlaceholder: 'गंतव्य, ज़िला या शिल्प खोजें...',
    fitAllPinsBtn: 'सभी पिन फ़िट करें',
    resetViewBtn: 'तमिलनाडु रीसेट',
    tabInspector: 'विवरण और संतुलन',
    tabRoutePlanner: 'रूट प्लानर',
    verifiedRecordTag: 'सत्यापित रिकॉर्ड',
    planningEstimateTag: 'योजना अनुमान',
    balancingSectionTitle: 'स्मार्ट पर्यटन संतुलन विकल्प',
    addToItineraryBtn: 'यात्रा कार्यक्रम में जोड़ें',
    inItineraryBtn: 'कार्यक्रम में शामिल',
    addToRouteBtn: 'रूट में जोड़ें',
    inRouteBtn: 'रूट में शामिल',
    sendToPlannerBtn: 'ट्रिप प्लानर में खोलें',
    syncAndSaveBtn: 'सहेजें और सिंक करें',
    categories: {
      all: 'सभी गंतव्य',
      unesco_heritage: 'यूनेस्को विरासत',
      historical_places: 'ऐतिहासिक स्थल',
      spiritual: 'आध्यात्मिक स्थल',
      nature_wildlife: 'प्रकृति और वन्यजीव',
      beaches: 'समुद्र तट',
      adventure: 'रोमांच और ट्रेकिंग',
      hidden_gems: 'छुपे रत्न',
      popular: 'लोकप्रिय स्थल',
    },
  },
  bn: {
    ...EN_MAP,
    navMap: 'মানচিত্র',
    mapTitle: 'স্মার্ট ইন্টারঅ্যাক্টিভ তামিলনাড়ু পর্যটন মানচিত্র',
    tabInspector: 'গন্তব্য ও ভারসাম্য',
    tabRoutePlanner: 'রুট প্ল্যানার',
    verifiedRecordTag: 'যাচাইকৃত তথ্য',
    planningEstimateTag: 'পরিকল্পনা অনুমান',
    addToItineraryBtn: 'ভ্রমণসূচিতে যোগ করুন',
    inItineraryBtn: 'ভ্রমণসূচিতে যুক্ত',
    categories: {
      all: 'সব গন্তব্য',
      unesco_heritage: 'ইউনেস্কো ঐতিহ্য',
      historical_places: 'ঐতিহাসিক স্থান',
      spiritual: 'আধ্যাত্মিক তীর্থ',
      nature_wildlife: 'প্রকৃতি ও বন্যপ্রাণী',
      beaches: 'সমুদ্র সৈকত',
      adventure: 'অ্যাডভেঞ্চার ও ট্রেক',
      hidden_gems: 'গুপ্ত রত্ন',
      popular: 'জনপ্রিয় স্থান',
    },
  },
  mr: {
    ...EN_MAP,
    navMap: 'नकाशा',
    mapTitle: 'स्मार्ट इंटरअॅक्टिव्ह तामिळनाडू पर्यटन नकाशा',
    tabInspector: 'स्थळ आणि समतोल',
    tabRoutePlanner: 'मार्ग नियोजक',
    verifiedRecordTag: 'सत्यापित नोंद',
    planningEstimateTag: 'नियोजन अंदाज',
    addToItineraryBtn: 'प्रवास वेळापत्रकात जोडा',
    inItineraryBtn: 'वेळापत्रकात समाविष्ट',
    categories: {
      all: 'सर्व स्थळे',
      unesco_heritage: 'युनेस्को वारसा',
      historical_places: 'ऐतिहासिक स्थळे',
      spiritual: 'आध्यात्मिक स्थळे',
      nature_wildlife: 'निसर्ग व वन्यजीव',
      beaches: 'समुद्रकिनारे',
      adventure: 'साहसी पर्यटन',
      hidden_gems: 'लपलेली रत्ने',
      popular: 'लोकप्रिय स्थळे',
    },
  },
  te: {
    ...EN_MAP,
    navMap: 'స్మార్ట్ మ్యాప్',
    mapTitle: 'తమిళనాడు స్మార్ట్ ఇంటరాక్టివ్ పర్యాటక మ్యాప్',
    tabInspector: 'వివరాలు & సమతుల్యత',
    tabRoutePlanner: 'రూట్ ప్లానర్',
    verifiedRecordTag: 'ధృవీకరించిన రికార్డు',
    planningEstimateTag: 'ప్రణాళిక అంచనా',
    addToItineraryBtn: 'ట్రిప్‌లో చేర్చండి',
    inItineraryBtn: 'ట్రిప్‌లో ఉంది',
    categories: {
      all: 'అన్ని ప్రదేశాలు',
      unesco_heritage: 'యునెస్కో వారసత్వం',
      historical_places: 'చారిత్రక ప్రదేశాలు',
      spiritual: 'ఆధ్యాత్మిక క్షేత్రాలు',
      nature_wildlife: 'ప్రకృతి & వన్యప్రాణి',
      beaches: 'బీచ్‌లు',
      adventure: 'సాహస యాత్ర',
      hidden_gems: 'దాగిన రత్నాలు',
      popular: 'ప్రసిద్ధ ప్రదేశాలు',
    },
  },
  gu: {
    ...EN_MAP,
    navMap: 'સ્માર્ટ નકશો',
    mapTitle: 'સ્માર્ટ ઇન્ટરેક્ટિવ તમિલનાડુ પ્રવાસન નકશો',
    tabInspector: 'સ્થળ અને સંતુલન',
    tabRoutePlanner: 'રૂટ પ્લાનર',
    verifiedRecordTag: 'ચકાસાયેલ નોંધ',
    planningEstimateTag: 'અંદાજિત માહિતી',
    addToItineraryBtn: 'પ્રવાસમાં ઉમેરો',
    inItineraryBtn: 'પ્રવાસમાં સામેલ',
    categories: {
      all: 'બધા સ્થળો',
      unesco_heritage: 'યુનેસ્કો વારસો',
      historical_places: 'ઐતિહાસિક સ્થળો',
      spiritual: 'આધ્યાત્મિક સ્થળો',
      nature_wildlife: 'પ્રકૃતિ અને વન્યજીવ',
      beaches: 'દરિયાકિનારા',
      adventure: 'સાહસિક પ્રવાસ',
      hidden_gems: 'છુપાયેલા રત્નો',
      popular: 'લોકપ્રિય સ્થળો',
    },
  },
  ur: {
    ...EN_MAP,
    navMap: 'سمارٹ نقشہ',
    mapKicker: 'جغرافیائی دریافت اور سیاحتی توازن',
    mapTitle: 'اسمارٹ انٹرایکٹو تمل ناڈو سیاحتی نقشہ',
    mapSubtitle:
      'تمام 28 تصدیق شدہ مقامات دیکھیں، پرہجوم مراکز کے پرسکون متبادل تلاش کریں اور حقیقی سڑک کے راستے بنائیں۔',
    searchPlaceholder: 'مقام یا ضلع تلاش کریں...',
    tabInspector: 'مقام اور توازن',
    tabRoutePlanner: 'راستہ منصوبہ ساز',
    verifiedRecordTag: 'تصدیق شدہ ریکارڈ',
    planningEstimateTag: 'تخمینی منصوبہ',
    addToItineraryBtn: 'سفر میں شامل کریں',
    inItineraryBtn: 'سفر میں شامل',
    addToRouteBtn: 'راستے میں شامل کریں',
    inRouteBtn: 'راستے میں شامل',
    sendToPlannerBtn: 'ٹرپ پلانر میں کھولیں',
    syncAndSaveBtn: 'محفوظ اور مطابقت پذیر کریں',
    categories: {
      all: 'تمام مقامات',
      unesco_heritage: 'یونیسکو ورثہ',
      historical_places: 'تاریخی مقامات',
      spiritual: 'روحانی مقامات',
      nature_wildlife: 'فطرت اور جنگلی حیات',
      beaches: 'ساحل',
      adventure: 'مہم جوئی',
      hidden_gems: 'پوشیدہ جواہرات',
      popular: 'مقبول مقامات',
    },
  },
  kn: {
    ...EN_MAP,
    navMap: 'ಸ್ಮಾರ್ಟ್ ನಕ್ಷೆ',
    mapTitle: 'ತಮಿಳುನಾಡು ಸ್ಮಾರ್ಟ್ ಸಂವಾದಾತ್ಮಕ ಪ್ರವಾಸೋದ್ಯಮ ನಕ್ಷೆ',
    tabInspector: 'ಸ್ಥಳ ಮತ್ತು ಸಮತೋಲನ',
    tabRoutePlanner: 'ಮಾರ್ಗ ಯೋಜಕ',
    verifiedRecordTag: 'ಪರಿಶೀಲಿಸಿದ ದಾಖಲೆ',
    planningEstimateTag: 'ಯೋಜನೆ ಅಂದಾಜು',
    addToItineraryBtn: 'ಪ್ರವಾಸಕ್ಕೆ ಸೇರಿಸಿ',
    inItineraryBtn: 'ಪ್ರವಾಸದಲ್ಲಿದೆ',
    categories: {
      all: 'ಎಲ್ಲಾ ಸ್ಥಳಗಳು',
      unesco_heritage: 'ಯುನೆಸ್ಕೋ ಪರಂಪರೆ',
      historical_places: 'ಐತಿಹಾಸಿಕ ಸ್ಥಳಗಳು',
      spiritual: 'ಆಧ್ಯಾತ್ಮಿಕ ಸ್ಥಳಗಳು',
      nature_wildlife: 'ಪ್ರಕೃತಿ ಮತ್ತು ವನ್ಯಜೀವಿ',
      beaches: 'ಕಡಲತೀರಗಳು',
      adventure: 'ಸಾಹಸ ಪ್ರವಾಸ',
      hidden_gems: 'ಗುಪ್ತ ರತ್ನಗಳು',
      popular: 'ಜನಪ್ರಿಯ ಸ್ಥಳಗಳು',
    },
  },
  or: {
    ...EN_MAP,
    navMap: 'ମାନଚିତ୍ର',
    mapTitle: 'ସ୍ମାର୍ଟ ଇଣ୍ଟରାକ୍ଟିଭ୍ ତାମିଲନାଡୁ ପର୍ଯ୍ୟଟନ ମାନଚିତ୍ର',
    tabInspector: 'ସ୍ଥାନ ଓ ସନ୍ତୁଳନ',
    tabRoutePlanner: 'ରୁଟ୍ ପ୍ଲାନର୍',
    verifiedRecordTag: 'ଯାଞ୍ଚ ହୋଇଥିବା ତଥ୍ୟ',
    planningEstimateTag: 'ଯୋଜନା ଅଟକଳ',
    addToItineraryBtn: 'ଭ୍ରମଣରେ ଯୋଡ଼ନ୍ତୁ',
    inItineraryBtn: 'ଭ୍ରମଣରେ ଅଛି',
    categories: {
      all: 'ସବୁ ସ୍ଥାନ',
      unesco_heritage: 'ୟୁନେସ୍କୋ ଐତିହ୍ୟ',
      historical_places: 'ଐତିହାସିକ ସ୍ଥାନ',
      spiritual: 'ଆଧ୍ୟାତ୍ମିକ ସ୍ଥାନ',
      nature_wildlife: 'ପ୍ରକୃତି ଓ ବନ୍ୟପ୍ରାଣୀ',
      beaches: 'ବେଳାଭୂମି',
      adventure: 'ଦୁଃସାହସିକ ଭ୍ରମଣ',
      hidden_gems: 'ଲୁକ୍କାୟିତ ରତ୍ନ',
      popular: 'ଲୋକପ୍ରିୟ ସ୍ଥାନ',
    },
  },
  ml: {
    ...EN_MAP,
    navMap: 'സ്മാർട്ട് മാപ്പ്',
    mapTitle: 'സ്മാർട്ട് ഇന്ററാക്ടീവ് തമിഴ്‌നാട് ടൂറിസം മാപ്പ്',
    tabInspector: 'സ്ഥലവും ബാലൻസിംഗും',
    tabRoutePlanner: 'റൂട്ട് പ്ലാനർ',
    verifiedRecordTag: 'സ്ഥിരീകരിച്ച വിവരം',
    planningEstimateTag: 'യാത്രാ അനുമാനം',
    addToItineraryBtn: 'യാത്രയിൽ ചേർക്കുക',
    inItineraryBtn: 'യാത്രയിലുണ്ട്',
    categories: {
      all: 'എല്ലാ സ്ഥലങ്ങളും',
      unesco_heritage: 'യുനെസ്കോ പൈതൃകം',
      historical_places: 'ചരിത്ര സ്ഥലങ്ങൾ',
      spiritual: 'ആത്മീയ കേന്ദ്രങ്ങൾ',
      nature_wildlife: 'പ്രകൃതിയും വന്യജീവികളും',
      beaches: 'ബീച്ചുകൾ',
      adventure: 'സാഹസിക യാത്ര',
      hidden_gems: 'ഒളിഞ്ഞിരിക്കുന്ന രത്നങ്ങൾ',
      popular: 'ജനപ്രിയ സ്ഥലങ്ങൾ',
    },
  },
};

export function getMapStrings(code: SupportedLanguageCode): MapUIStrings {
  return MAP_LOCALIZATIONS[code] || EN_MAP;
}
