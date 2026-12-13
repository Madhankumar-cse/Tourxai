import { SupportedLanguageCode } from './translations';

export interface VoiceSampleCommand {
  label: string;
  command: string;
  tag: string;
}

export interface VoiceUiStrings {
  navVoice: string;
  pageKicker: string;
  pageTitle: string;
  pageSubtitle: string;
  stateIdle: string;
  stateListening: string;
  stateThinking: string;
  stateSpeaking: string;
  stateError: string;
  micReadyButton: string;
  micStopButton: string;
  micCancelButton: string;
  micActiveBanner: string;
  micPrivacyNotice: string;
  micDeniedTitle: string;
  micDeniedHint: string;
  micUnsupportedHint: string;
  textInputPlaceholder: string;
  sendTextButton: string;
  autoSpeakLabel: string;
  replayVoiceButton: string;
  stopVoiceButton: string;
  voiceSpeedLabel: string;
  tanglishSupportNote: string;
  pendingConfirmTitle: string;
  pendingConfirmButton: string;
  pendingDiscardButton: string;
  appliedBadge: string;
  cancelledBadge: string;
  beforeAfterBudgetLabel: string;
  beforeAfterDaysLabel: string;
  beforeAfterEcoLabel: string;
  conversationHeading: string;
  emptyConversationHint: string;
  quickCommandsHeading: string;
  welcomeSpokenIntro: string;
  sampleCommands: VoiceSampleCommand[];
}

const EN_VOICE_STRINGS: VoiceUiStrings = {
  navVoice: 'Voice AI',
  pageKicker: '3D Multilingual Voice Travel Concierge · Tamil, Tanglish & 10 Languages',
  pageTitle: '3D Voice Travel Assistant',
  pageSubtitle:
    'Speak naturally in Tamil, Tamil-English mixed speech (Tanglish), English, or any supported Indian language to plan trips, discover hidden gems, check live weather, or explore temple heritage.',
  stateIdle: 'Ready — Tap Microphone or Type',
  stateListening: 'Listening — Microphone Active',
  stateThinking: 'Understanding Travel Intent...',
  stateSpeaking: 'Speaking Response',
  stateError: 'Action Needed',
  micReadyButton: 'Start Voice Input',
  micStopButton: 'Stop & Process',
  micCancelButton: 'Cancel',
  micActiveBanner: 'Microphone Recording Active — Audio stops immediately when you press Stop or leave',
  micPrivacyNotice:
    'Privacy first: microphone stays off until tapped and stops automatically when finished. Audio is transcribed via server-side Gemini without background listening.',
  micDeniedTitle: 'Microphone Access Declined or Blocked',
  micDeniedHint:
    'Your browser blocked microphone access. You can allow mic access in browser site settings or continue using every travel command via the text box or quick command buttons below.',
  micUnsupportedHint:
    'Audio recording is unavailable in this browser environment. Type any English, Tamil, or Tanglish command below.',
  textInputPlaceholder: 'Ask in Tamil, Tanglish, or English (e.g. "Plan a 3-day Madurai trip" or "Ooty pakkam hidden gems")...',
  sendTextButton: 'Send Command',
  autoSpeakLabel: 'Auto-Speak Reply',
  replayVoiceButton: 'Speak Aloud',
  stopVoiceButton: 'Stop Audio',
  voiceSpeedLabel: 'Speed',
  tanglishSupportNote: 'Understands Tamil, English & mixed Tanglish speech',
  pendingConfirmTitle: 'Confirm Proposed Itinerary Update',
  pendingConfirmButton: 'Confirm & Apply Change',
  pendingDiscardButton: 'Keep Current Plan',
  appliedBadge: 'Applied to Itinerary',
  cancelledBadge: 'Kept Previous Plan',
  beforeAfterBudgetLabel: 'Est. Total',
  beforeAfterDaysLabel: 'Duration',
  beforeAfterEcoLabel: 'Eco Score',
  conversationHeading: 'Voice & Transcript Log',
  emptyConversationHint:
    'Tap "Start Voice Input" or choose a sample command to speak with TourX AI.',
  quickCommandsHeading: 'Smart Travel Voice Commands (Tap to Test)',
  welcomeSpokenIntro:
    'Vanakkam! Ask me to plan a Tamil Nadu circuit, find quiet hidden gems near hill stations, reduce your trip budget, or narrate Meenakshi temple history.',
  sampleCommands: [
    { label: 'Plan 3-day Madurai', command: 'Plan a 3-day Madurai trip.', tag: 'Planner' },
    { label: 'Hidden gems near Ooty', command: 'Find hidden gems near Ooty.', tag: 'Hidden Gems' },
    { label: 'Reduce trip budget', command: 'Reduce my trip budget.', tag: 'Budget' },
    { label: 'Crowded alternatives', command: 'Suggest alternatives to crowded destinations.', tag: 'Balancer' },
    { label: 'Add Chettinad food', command: 'Add Chettinad food experiences.', tag: 'Culinary' },
    { label: 'Meenakshi Temple history', command: 'Explain the history of Meenakshi Amman Temple.', tag: 'Heritage' },
    { label: 'Tanglish mix example', command: 'Ooty pakkam hidden gems sollunga and weather epdi iruku?', tag: 'Tanglish' },
  ],
};

const TA_VOICE_STRINGS: VoiceUiStrings = {
  ...EN_VOICE_STRINGS,
  navVoice: 'குரல் உதவியாளர்',
  pageKicker: '3D பன்மொழி குரல் பயண உதவியாளர் · தமிழ், Tanglish & 10 மொழிகள்',
  pageTitle: '3D குரல் பயண உதவியாளர்',
  pageSubtitle:
    'தமிழ், தமிழ்-ஆங்கிலம் கலந்த பேச்சு (Tanglish), ஆங்கிலம் அல்லது 10 இந்திய மொழிகளில் பேசி பயணத் திட்டம், மறைந்திருக்கும் இடங்கள், வானிலை மற்றும் வரலாற்றைக் கேளுங்கள்.',
  stateIdle: 'தயார் — மைக்ரோபோன் அல்லது உரையைப் பயன்படுத்தவும்',
  stateListening: 'கேட்கிறது — மைக்ரோபோன் செயலில்',
  stateThinking: 'உங்கள் பயணக் கோரிக்கை ஆராயப்படுகிறது...',
  stateSpeaking: 'பதில் வாசிக்கப்படுகிறது',
  stateError: 'கவனம் தேவை',
  micReadyButton: 'குரல் பதிவைத் தொடங்கு',
  micStopButton: 'நிறுத்தி அனுப்பு',
  micCancelButton: 'ரத்து செய்',
  micActiveBanner: 'மைக்ரோபோன் பதிவு செயலில் உள்ளது — நிறுத்தியவுடன் பதிவு உடனே அணைக்கப்படும்',
  micPrivacyNotice:
    'தனியுரிமை பாதுகாப்பு: நீங்கள் தட்டும்போது மட்டுமே மைக்ரோபோன் இயங்கும்; பின்னணியில் ஒட்டுக் கேட்பதில்லை.',
  micDeniedTitle: 'மைக்ரோபோன் அனுமதி மறுக்கப்பட்டது',
  micDeniedHint:
    'உலாவி அமைப்புகளில் மைக்ரோபோனை அனுமதிக்கலாம் அல்லது கீழே உள்ள உரைப் பெட்டியில் தமிழ்/Tanglish கட்டளைகளை தட்டச்சு செய்யலாம்.',
  textInputPlaceholder: 'தமிழ், Tanglish அல்லது ஆங்கிலத்தில் கேட்கவும் (எ.கா: "மதுரை 3 நாள் பயணம் திட்டமிடு")...',
  sendTextButton: 'அனுப்புக',
  autoSpeakLabel: 'தானியங்கி குரல் பதில்',
  replayVoiceButton: 'குரலில் கேட்க',
  stopVoiceButton: 'நிறுத்து',
  voiceSpeedLabel: 'வேகம்',
  tanglishSupportNote: 'தமிழ், ஆங்கிலம் மற்றும் Tanglish கலப்புப் பேச்சைப் புரிந்துகொள்ளும்',
  pendingConfirmTitle: 'பயணத் திட்ட மாற்றத்தை உறுதிப்படுத்தவும்',
  pendingConfirmButton: 'உறுதிப்படுத்தி மாற்று',
  pendingDiscardButton: 'தற்போதைய திட்டத்தையே வை',
  appliedBadge: 'திட்டத்தில் சேர்க்கப்பட்டது',
  cancelledBadge: 'மாற்றம் ரத்து செய்யப்பட்டது',
  beforeAfterBudgetLabel: 'மதிப்பீடு',
  beforeAfterDaysLabel: 'நாட்கள்',
  beforeAfterEcoLabel: 'சூழல் மதிப்பெண்',
  conversationHeading: 'உரையாடல் பதிவு',
  emptyConversationHint:
    'குரல் பதிவைத் தொடங்க மைக்ரோபோன் பொத்தானைத் தட்டவும் அல்லது கீழே உள்ள கட்டளைகளை முயற்சிக்கவும்.',
  quickCommandsHeading: 'விரைவுப் பயணக் கட்டளைகள் (தமிழ் & Tanglish)',
  welcomeSpokenIntro:
    'வணக்கம்! தமிழ்நாடு பயணத் திட்டம், ஊட்டி அருகிலுள்ள மறைந்திருக்கும் இடங்கள், பட்ஜெட் குறைப்பு அல்லது மீனாட்சி அம்மன் கோவில் வரலாறு பற்றி என்னிடம் கேளுங்கள்.',
  sampleCommands: [
    { label: 'மதுரை 3 நாள் பயணம்', command: 'மதுரைக்கு 3 நாள் பயணத்தைத் திட்டமிடு.', tag: 'திட்டம்' },
    { label: 'ஊட்டி மறைந்திருக்கும் இடங்கள்', command: 'ஊட்டி அருகே மறைந்திருக்கும் இடங்களைக் கண்டுபிடி.', tag: 'அமைதி' },
    { label: 'பட்ஜெட்டை குறைக்கவும்', command: 'எனது பயண பட்ஜெட்டை குறைக்கவும்.', tag: 'பட்ஜெட்' },
    { label: 'கூட்டம் இல்லாத இடங்கள்', command: 'அதிக நெரிசல் உள்ள இடங்களுக்கு மாற்று பரிந்துரை செய்.', tag: 'சமநிலை' },
    { label: 'செட்டிநாடு உணவு சேர்', command: 'செட்டிநாடு உணவு அனுபவங்களைச் சேர்.', tag: 'உணவு' },
    { label: 'மீனாட்சி கோவில் வரலாறு', command: 'மீனாட்சி அம்மன் கோவிலின் வரலாற்றை விளக்கு.', tag: 'வரலாறு' },
    { label: 'Tanglish உதாரணம்', command: 'Ooty pakkam hidden gems sollunga.', tag: 'Tanglish' },
  ],
};

const HI_VOICE_STRINGS: VoiceUiStrings = {
  ...EN_VOICE_STRINGS,
  navVoice: 'वॉइस AI',
  pageKicker: '3D बहुभाषी वॉयस ट्रैवल असिस्टेंट · तमिल, हिंग्लिश व 10 भाषाएँ',
  pageTitle: '3D वॉयस ट्रैवल असिस्टेंट',
  stateIdle: 'तैयार — माइक दबाएं या लिखें',
  stateListening: 'सुन रहा है — माइक्रोफोन सक्रिय',
  stateThinking: 'यात्रा अनुरोध समझा जा रहा है...',
  stateSpeaking: 'उत्तर सुनाया जा रहा है',
  micReadyButton: 'वॉयस शुरू करें',
  micStopButton: 'रोकें और भेजें',
  micCancelButton: 'रद्द करें',
  sendTextButton: 'भेजें',
  pendingConfirmTitle: 'प्रस्तावित यात्रा बदलाव की पुष्टि करें',
  pendingConfirmButton: 'पुष्टि करें और लागू करें',
  pendingDiscardButton: 'वर्तमान योजना रखें',
  sampleCommands: [
    { label: 'मदुरै 3 दिन की यात्रा', command: 'Plan a 3-day Madurai trip.', tag: 'प्लानर' },
    { label: 'ऊटी के पास छुपे रत्न', command: 'Find hidden gems near Ooty.', tag: 'छुपे रत्न' },
    { label: 'बजट कम करें', command: 'Reduce my trip budget.', tag: 'बजट' },
    { label: 'भीड़ के विकल्प', command: 'Suggest alternatives to crowded destinations.', tag: 'संतुलन' },
    { label: 'चेट्टिनाड भोजन जोड़ें', command: 'Add Chettinad food experiences.', tag: 'भोजन' },
    { label: 'मीनाक्षी मंदिर इतिहास', command: 'Explain the history of Meenakshi Amman Temple.', tag: 'इतिहास' },
  ],
};

const UR_VOICE_STRINGS: VoiceUiStrings = {
  ...EN_VOICE_STRINGS,
  navVoice: 'وائس AI',
  pageTitle: '3D وائس ٹریول اسسٹنٹ',
  micReadyButton: 'آواز ریکارڈ کریں',
  micStopButton: 'روکیں اور بھیجیں',
  micCancelButton: 'منسوخ کریں',
  sendTextButton: 'بھیجیں',
  pendingConfirmTitle: 'سفر کے منصوبے میں تبدیلی کی تصدیق کریں',
  pendingConfirmButton: 'تصدیق اور لاگو کریں',
  pendingDiscardButton: 'موجودہ منصوبہ برقرار رکھیں',
};

const VOICE_TRANSLATIONS: Partial<Record<SupportedLanguageCode, VoiceUiStrings>> = {
  en: EN_VOICE_STRINGS,
  ta: TA_VOICE_STRINGS,
  hi: HI_VOICE_STRINGS,
  ur: UR_VOICE_STRINGS,
  bn: {
    ...EN_VOICE_STRINGS,
    navVoice: 'ভয়েস AI',
    pageTitle: '3D ভয়েস ট্র্যাভেল অ্যাসিস্ট্যান্ট',
    micReadyButton: 'ভয়েস শুরু করুন',
    micStopButton: 'থামুন ও পাঠান',
    pendingConfirmButton: 'নিশ্চিত ও প্রয়োগ করুন',
  },
  mr: {
    ...EN_VOICE_STRINGS,
    navVoice: 'व्हॉइस AI',
    pageTitle: '3D व्हॉइस ट्रॅव्हल असिस्टंट',
    micReadyButton: 'आवाज सुरू करा',
    micStopButton: 'थांबवा आणि पाठवा',
    pendingConfirmButton: 'निश्चित करा आणि लागू करा',
  },
  te: {
    ...EN_VOICE_STRINGS,
    navVoice: 'వాయిస్ AI',
    pageTitle: '3D వాయిస్ ట్రావెల్ అసిస్టెంట్',
    micReadyButton: 'వాయిస్ ప్రారంభించండి',
    micStopButton: 'ఆపి పంపండి',
    pendingConfirmButton: 'నిర్ధారించి వర్తింపజేయండి',
  },
  gu: {
    ...EN_VOICE_STRINGS,
    navVoice: 'વોઇસ AI',
    pageTitle: '3D વોઇસ ટ્રાવેલ આસિસ્ટન્ટ',
    micReadyButton: 'વોઇસ શરૂ કરો',
    micStopButton: 'રોકો અને મોકલો',
    pendingConfirmButton: 'પુષ્ટિ કરો અને લાગુ કરો',
  },
  kn: {
    ...EN_VOICE_STRINGS,
    navVoice: 'ವಾಯ್ಸ್ AI',
    pageTitle: '3D ವಾಯ್ಸ್ ಟ್ರಾವೆಲ್ ಅಸಿಸ್ಟೆಂಟ್',
    micReadyButton: 'ಧ್ವನಿ ಪ್ರಾರಂಭಿಸಿ',
    micStopButton: 'ನಿಲ್ಲಿಸಿ ಕಳುಹಿಸಿ',
    pendingConfirmButton: 'ದೃಢೀಕರಿಸಿ ಅನ್ವಯಿಸಿ',
  },
  or: {
    ...EN_VOICE_STRINGS,
    navVoice: 'ଭଏସ୍ AI',
    pageTitle: '3D ଭଏସ୍ ଟ୍ରାଭେଲ୍ ଆସିଷ୍ଟାଣ୍ଟ୍',
    micReadyButton: 'ଭଏସ୍ ଆରମ୍ଭ କରନ୍ତୁ',
    micStopButton: 'ବନ୍ଦ କରି ପଠାନ୍ତୁ',
    pendingConfirmButton: 'ନିଶ୍ଚିତ କରି ଲାଗୁ କରନ୍ତୁ',
  },
  ml: {
    ...EN_VOICE_STRINGS,
    navVoice: 'വോയ്സ് AI',
    pageTitle: '3D വോയ്സ് ട്രാവൽ അസിസ്റ്റന്റ്',
    micReadyButton: 'വോയ്സ് തുടങ്ങുക',
    micStopButton: 'നിർത്തി അയയ്ക്കുക',
    pendingConfirmButton: 'ഉറപ്പാക്കി നടപ്പിലാക്കുക',
  },
};

export function getVoiceStrings(lang: SupportedLanguageCode): VoiceUiStrings {
  return VOICE_TRANSLATIONS[lang] || EN_VOICE_STRINGS;
}
