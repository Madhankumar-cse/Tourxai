import { SupportedLanguageCode } from './translations';

export interface WeatherUiStrings {
  navWeather: string;
  pageKicker: string;
  pageTitle: string;
  pageSubtitle: string;
  loadingLiveText: string;
  offlineErrorTitle: string;
  retryBtn: string;
  refreshNowBtn: string;
  lastUpdatedLabel: string;
  dataSourceLabel: string;
  officialAlertsHeading: string;
  officialBulletinTag: string;
  thresholdAdvisoryTag: string;
  issuingAuthorityLabel: string;
  issuedAtLabel: string;
  noActiveSevereAlerts: string;
  currentTempLabel: string;
  feelsLikeLabel: string;
  humidityLabel: string;
  windLabel: string;
  rainProbLabel: string;
  sunriseSunsetLabel: string;
  forecast7DayHeading: string;
  weather3DStageHeading: string;
  weatherLayerToggleLabel: string;
  smartAdviceHeading: string;
  recommendedActivitiesLabel: string;
  coveredBackupLabel: string;
  weatherAlternativesHeading: string;
  addToTripBtn: string;
  swapStopBtn: string;
  plannerDayWeatherHeading: string;
  plannerBackupLabel: string;
}

const EN_WEATHER_STRINGS: WeatherUiStrings = {
  navWeather: 'Weather 3D',
  pageKicker: 'Live Meteorological Intelligence & 3D Atmospheric Visualizer',
  pageTitle: 'Tamil Nadu Live Weather & Smart Travel Alerts',
  pageSubtitle:
    'Real-time forecasts from Open-Meteo paired with official IMD Chennai / NDMA SACHET CAP bulletins, 3D weather scenes, and weather-aware itinerary adjustments.',
  loadingLiveText: 'Fetching live Open-Meteo telemetry across 28 Tamil Nadu destinations...',
  offlineErrorTitle: 'Live Weather Service Temporarily Unreachable',
  retryBtn: 'Retry Live Fetch',
  refreshNowBtn: 'Refresh Telemetry',
  lastUpdatedLabel: 'Last updated',
  dataSourceLabel: 'Source',
  officialAlertsHeading: 'Active Weather Warnings & Threshold Advisories',
  officialBulletinTag: 'Official Authority Bulletin',
  thresholdAdvisoryTag: 'Measured Forecast Threshold',
  issuingAuthorityLabel: 'Authority',
  issuedAtLabel: 'Issued',
  noActiveSevereAlerts:
    'No severe weather bulletins active for this destination right now.',
  currentTempLabel: 'Temperature',
  feelsLikeLabel: 'Feels Like',
  humidityLabel: 'Humidity',
  windLabel: 'Wind & Gusts',
  rainProbLabel: 'Rain Prob.',
  sunriseSunsetLabel: 'Sunrise / Sunset',
  forecast7DayHeading: '7-Day Forecast',
  weather3DStageHeading: 'Interactive 3D Atmospheric Scene',
  weatherLayerToggleLabel: 'Weather Layer',
  smartAdviceHeading: 'Weather-Aware Travel Assessment',
  recommendedActivitiesLabel: 'Best-Fit Activities Today',
  coveredBackupLabel: 'Indoor / Covered Backup Options',
  weatherAlternativesHeading: 'Calmer / Cooler Tamil Nadu Alternatives Now',
  addToTripBtn: 'Add to Trip',
  swapStopBtn: 'Swap Into Trip',
  plannerDayWeatherHeading: 'Forecast & Weather Adaptation',
  plannerBackupLabel: 'Covered Backup',
};

const WEATHER_TRANSLATIONS: Partial<Record<SupportedLanguageCode, WeatherUiStrings>> = {
  en: EN_WEATHER_STRINGS,
  ta: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'வானிலை 3D',
    pageKicker: 'நேரடி வானிலை நுண்ணறிவு & 3D வளிமண்டலக் காட்சி',
    pageTitle: 'தமிழ்நாடு நேரடி வானிலை & பயண எச்சரிக்கைகள்',
    pageSubtitle:
      'Open-Meteo நேரடி வானிலை தரவு, IMD சென்னை / NDMA SACHET அதிகாரப்பூர்வ எச்சரிக்கைகள் மற்றும் வானிலைக்கு ஏற்ப பயணப் பரிந்துரைகள்.',
    loadingLiveText: '28 தமிழ்நாடு இடங்களுக்கான நேரடி வானிலை தரவு பெறப்படுகிறது...',
    offlineErrorTitle: 'நேரடி வானிலை சேவையைத் தொடர்பு கொள்ள முடியவில்லை',
    retryBtn: 'மீண்டும் முயற்சிக்கவும்',
    refreshNowBtn: 'புதுப்பிக்கவும்',
    lastUpdatedLabel: 'கடைசியாகப் புதுப்பிக்கப்பட்டது',
    dataSourceLabel: 'ஆதாரம்',
    officialAlertsHeading: 'செயலில் உள்ள வானிலை எச்சரிக்கைகள்',
    officialBulletinTag: 'அதிகாரப்பூர்வ அறிவிப்பு',
    thresholdAdvisoryTag: 'வானிலை அளவு எச்சரிக்கை',
    issuingAuthorityLabel: 'அதிகார அமைப்பு',
    issuedAtLabel: 'வெளியீடு',
    noActiveSevereAlerts: 'தற்போது கடுமையான வானிலை எச்சரிக்கைகள் எதுவும் இல்லை.',
    currentTempLabel: 'வெப்பநிலை',
    feelsLikeLabel: 'உணரும் வெப்பம்',
    humidityLabel: 'ஈரப்பதம்',
    windLabel: 'காற்று வேகம்',
    rainProbLabel: 'மழை வாய்ப்பு',
    sunriseSunsetLabel: 'உதயம் / அஸ்தமனம்',
    forecast7DayHeading: '7-நாள் வானிலை முன்னறிவிப்பு',
    weather3DStageHeading: '3D வானிலை காட்சியமைப்பு',
    weatherLayerToggleLabel: 'வானிலை அடுக்கு',
    smartAdviceHeading: 'வானிலை சார்ந்த பயண ஆலோசனை',
    recommendedActivitiesLabel: 'இன்றைய உகந்த செயல்பாடுகள்',
    coveredBackupLabel: 'மழை/வெயில் பாதுகாப்பு மாற்றுகள்',
    weatherAlternativesHeading: 'தற்போது இனிமையான தமிழ்நாடு மாற்று இடங்கள்',
    addToTripBtn: 'பயணத்தில் சேர்க்க',
    swapStopBtn: 'இடத்தை மாற்றுக',
    plannerDayWeatherHeading: 'நாள் வானிலை & செயல்பாட்டு ஆலோசனை',
    plannerBackupLabel: 'உட்புற மாற்று',
  },
  hi: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'मौसम 3D',
    pageKicker: 'लाइव मौसम बुद्धिमत्ता एवं 3D वायुमंडलीय दृश्य',
    pageTitle: 'तमिलनाडु लाइव मौसम और स्मार्ट यात्रा अलर्ट',
    pageSubtitle:
      'Open-Meteo से वास्तविक समय पूर्वानुमान, IMD चेन्नई / NDMA SACHET आधिकारिक चेतावनियाँ, 3D मौसम दृश्य और वैकल्पिक गंतव्य सुझाव।',
    loadingLiveText: '28 तमिलनाडु गंतव्यों का लाइव मौसम डेटा प्राप्त हो रहा है...',
    refreshNowBtn: 'डेटा रीफ़्रेश करें',
    lastUpdatedLabel: 'अंतिम अपडेट',
    currentTempLabel: 'तापमान',
    feelsLikeLabel: 'महसूस तापमान',
    humidityLabel: 'नमी',
    windLabel: 'हवा और झोंके',
    rainProbLabel: 'बारिश संभावना',
    forecast7DayHeading: '7-दिन का पूर्वानुमान',
    weatherLayerToggleLabel: 'मौसम परत',
    addToTripBtn: 'यात्रा में जोड़ें',
    swapStopBtn: 'विकल्प बदलें',
  },
  te: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'వాతావరణం 3D',
    pageTitle: 'తమిళనాడు లైవ్ వాతావరణం & ప్రయాణ హెచ్చరికలు',
    currentTempLabel: 'ఉష్ణోగ్రత',
    feelsLikeLabel: 'అనుభూతి ఉష్ణోగ్రత',
    humidityLabel: 'తేమ',
    windLabel: 'గాలి వేగం',
    rainProbLabel: 'వర్ష సూచన',
    forecast7DayHeading: '7-రోజుల అంచనా',
    weatherLayerToggleLabel: 'వాతావరణ పొర',
  },
  kn: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'ಹವಾಮಾನ 3D',
    pageTitle: 'ತಮಿಳುನಾಡು ಲೈವ್ ಹವಾಮಾನ ಮತ್ತು ಪ್ರವಾಸಿ ಎಚ್ಚರಿಕೆಗಳು',
    currentTempLabel: 'ತಾಪಮಾನ',
    feelsLikeLabel: 'ಭಾಸವಾಗುವ ತಾಪ',
    humidityLabel: 'ತೇವಾಂಶ',
    windLabel: 'ಗಾಳಿ ವೇಗ',
    rainProbLabel: 'ಮಳೆ ಸಾಧ್ಯತೆ',
    forecast7DayHeading: '7-ದಿನದ ಮುನ್ಸೂಚನೆ',
    weatherLayerToggleLabel: 'ಹವಾಮಾನ ಪದರ',
  },
  ml: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'കാലാവസ്ഥ 3D',
    pageTitle: 'തമിഴ്നാട് ലൈവ് കാലാവസ്ഥയും യാത്രാ മുന്നറിയിപ്പുകളും',
    currentTempLabel: 'താപനില',
    feelsLikeLabel: 'അനുഭവപ്പെടുന്ന ചൂട്',
    humidityLabel: 'ഈർപ്പം',
    windLabel: 'കാറ്റിന്റെ വേഗത',
    rainProbLabel: 'മഴ സാധ്യത',
    forecast7DayHeading: '7-ദിവസത്തെ പ്രവചനം',
    weatherLayerToggleLabel: 'കാലാവസ്ഥാ പാളി',
  },
  bn: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'আবহাওয়া 3D',
    pageTitle: 'তামিলনাড়ু লাইভ আবহাওয়া ও ভ্রমণ সতর্কতা',
    currentTempLabel: 'তাপমাত্রা',
    feelsLikeLabel: 'অনুভূত তাপমাত্রা',
    humidityLabel: 'আর্দ্রতা',
    windLabel: 'বাতাসের বেগ',
    rainProbLabel: 'বৃষ্টির সম্ভাবনা',
    forecast7DayHeading: '৭ দিনের পূর্বাভাস',
    weatherLayerToggleLabel: 'আবহাওয়া স্তর',
  },
  mr: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'हवामान 3D',
    pageTitle: 'तामिळनाडू थेट हवामान व प्रवास सूचना',
    currentTempLabel: 'तापमान',
    feelsLikeLabel: 'जाणवणारे तापमान',
    humidityLabel: 'आर्द्रता',
    windLabel: 'वाऱ्याचा वेग',
    rainProbLabel: 'पावसाची शक्यता',
    forecast7DayHeading: '७ दिवसांचा अंदाज',
    weatherLayerToggleLabel: 'हवामान स्तर',
  },
  gu: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'હવામાન 3D',
    pageTitle: 'તામિલનાડુ લાઈવ હવામાન અને પ્રવાસ ચેતવણીઓ',
    currentTempLabel: 'તાપમાન',
    feelsLikeLabel: 'અનુભવાતું તાપમાન',
    humidityLabel: 'ભેજ',
    windLabel: 'પવનની ઝડપ',
    rainProbLabel: 'વરસાદની શક્યતા',
    forecast7DayHeading: '7-દિવસની આગાહી',
    weatherLayerToggleLabel: 'હવામાન સ્તર',
  },
  or: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'ପାଣିପାଗ 3D',
    pageTitle: 'ତାମିଲନାଡୁ ଲାଇଭ୍ ପାଣିପାଗ ଏବଂ ଯାତ୍ରା ସତର୍କତା',
    currentTempLabel: 'ତାପମାତ୍ରା',
    feelsLikeLabel: 'ଅନୁଭୂତ ତାପ',
    humidityLabel: 'ଆର୍ଦ୍ରତା',
    windLabel: 'ପବନ ବେଗ',
    rainProbLabel: 'ବର୍ଷା ସମ୍ଭାବନା',
    forecast7DayHeading: '୭ ଦିନିଆ ପୂର୍ବାନୁମାନ',
    weatherLayerToggleLabel: 'ପାଣିପାଗ ସ୍ତର',
  },
  ur: {
    ...EN_WEATHER_STRINGS,
    navWeather: 'موسم 3D',
    pageTitle: 'تمل ناڈو لائیو موسم اور سفری انتباہات',
    currentTempLabel: 'درجہ حرارت',
    feelsLikeLabel: 'محسوس درجہ حرارت',
    humidityLabel: 'نمی',
    windLabel: 'ہوا کی رفتار',
    rainProbLabel: 'بارش کا امکان',
    forecast7DayHeading: '7 روزہ پیشن گوئی',
    weatherLayerToggleLabel: 'موسمی پرت',
  },
};

export function getWeatherStrings(lang: SupportedLanguageCode): WeatherUiStrings {
  return WEATHER_TRANSLATIONS[lang] || EN_WEATHER_STRINGS;
}
