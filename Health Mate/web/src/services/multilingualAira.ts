export type AiraIntent =
  | 'book_appointment'
  | 'find_doctor'
  | 'symptom_triage'
  | 'journey_status'
  | 'billing_details'
  | 'medicine_info'
  | 'talk_to_human'
  | 'reschedule'
  | 'cancel'
  | 'reports_status'
  | 'hospital_info'
  | 'smalltalk'
  | 'emergency';

interface LocalizedTemplates {
  smalltalk: (name: string) => string;
  triageRecommend: (name: string, specialty: string, count: number) => string;
  findDoctor: (name: string, specialty: string) => string;
  journey: (name: string) => string;
  billing: (name: string) => string;
  medicine: (name: string) => string;
  reports: (name: string) => string;
  talkHuman: (name: string) => string;
  hospitalInfo: (city: string) => string;
  emergency: string;
  selfHarm: string;
  quickReplies: string[];
}

const TEMPLATES: Record<string, LocalizedTemplates> = {
  en: {
    smalltalk: (name) =>
      `Namaste, ${name}! How can I help you today? Describe your symptoms, search hospitals & doctors, or manage your visit.`,
    triageRecommend: (name, specialty, count) =>
      `${name}, based on what you shared, I recommend consulting a ${specialty} specialist.${
        count > 0 ? ` Here are ${count} matching doctors you can book or message directly.` : ''
      } This is guidance on which specialist to see, not a diagnosis.`,
    findDoctor: (name, specialty) =>
      `Here are the top ${specialty} specialists available across our Bengaluru partner hospitals, ${name}. Tap Select to book a slot or Message to write to the doctor.`,
    journey: (name) =>
      `${name}, open My Journey in the sidebar to see your live 12-stage hospital timeline, check in on arrival, and complete follow-ups.`,
    billing: (name) =>
      `${name}, you can review itemized hospital bills, insurance status, and use Pay Now (Mock) in your Billing page.`,
    medicine: () =>
      `I can share general category and safety precautions for common medicines in the Medicine Info tab. Please follow your doctor's prescription.`,
    reports: (name) =>
      `${name}, you can view and download your lab reports under Reports. I cannot interpret clinical results—please review them with your doctor.`,
    talkHuman: (name) =>
      `I can connect you with our care desk or let you message any doctor directly, ${name}. Select a doctor below or open Hospitals & Doctors to send your message.`,
    hospitalInfo: (city) =>
      `Our partner hospitals in ${city} operate OPD clinics Monday–Saturday (9:00 AM – 7:00 PM) and 24x7 Emergency care. Open Hospitals & Doctors to view addresses, maps, and doctor lists.`,
    emergency:
      'This may be a medical emergency. Please call 112 (National Emergency) or 108 (Ambulance) immediately and visit the nearest 24x7 emergency hospital.',
    selfHarm:
      'Please reach out right now — you are not alone. Call Tele-MANAS at 14416 or 112 immediately for free confidential support.',
    quickReplies: ['Book an Appointment', 'Find a Doctor', 'Talk to a Doctor'],
  },
  hi: {
    smalltalk: (name) =>
      `नमस्ते ${name}! आज मैं आपकी क्या मदद कर सकती हूँ? आप अपने लक्षण बता सकते हैं, डॉक्टर खोज सकते हैं या अस्पताल की जानकारी ले सकते हैं।`,
    triageRecommend: (name, specialty, count) =>
      `${name}, आपके लक्षणों के आधार पर मैं ${specialty} विशेषज्ञ से सलाह लेने का सुझाव देती हूँ।${
        count > 0 ? ` नीचे ${count} उपलब्ध डॉक्टर हैं जिन्हें आप बुक या संदेश भेज सकते हैं।` : ''
      } यह केवल विशेषज्ञ चुनने का मार्गदर्शन है, चिकित्सा निदान नहीं।`,
    findDoctor: (name, specialty) =>
      `${name}, यहाँ हमारे अस्पतालों में उपलब्ध प्रमुख ${specialty} डॉक्टर हैं। अपॉइंटमेंट बुक करने के लिए Select या डॉक्टर को संदेश भेजने के लिए Message चुनें।`,
    journey: (name) =>
      `${name}, अपनी 12-चरणीय लाइव अस्पताल यात्रा देखने और चेक-इन करने के लिए "मेरी यात्रा" खोलें।`,
    billing: (name) =>
      `${name}, आप अपने बिल का विवरण और मॉक भुगतान विकल्प Billing पेज पर देख सकते हैं।`,
    medicine: () =>
      `मैं दवाओं की सामान्य जानकारी और सावधानियाँ बता सकती हूँ। कृपया अपने डॉक्टर के पर्चे का ही पालन करें।`,
    reports: (name) =>
      `${name}, आप अपनी लैब रिपोर्ट Reports सेक्शन से देख और डाउनलोड कर सकते हैं। रिपोर्ट की व्याख्या के लिए कृपया डॉक्टर से सलाह लें।`,
    talkHuman: (name) =>
      `${name}, आप किसी भी डॉक्टर को सीधा संदेश भेज सकते हैं या हमारे केयर स्टाफ से बात कर सकते हैं।`,
    hospitalInfo: (city) =>
      `${city} में हमारे सहयोगी अस्पतालों में OPD सोमवार–शनिवार (सुबह 9 से शाम 7 बजे) और 24x7 इमरजेंसी सेवा उपलब्ध है।`,
    emergency:
      'यह चिकित्सा आपातकाल हो सकता है। कृपया अभी 112 (राष्ट्रीय आपातकाल) या 108 (एम्बुलेंस) पर कॉल करें और निकटतम इमरजेंसी में जाएं।',
    selfHarm:
      'आप अकेले नहीं हैं। कृपया अभी Tele-MANAS (14416) या 112 पर कॉल करें। मदद तुरंत उपलब्ध है।',
    quickReplies: ['अपॉइंटमेंट बुक करें', 'डॉक्टर खोजें', 'डॉक्टर से बात करें'],
  },
  kn: {
    smalltalk: (name) =>
      `ನಮಸ್ತೆ ${name}! ಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ? ನಿಮ್ಮ ರೋಗಲಕ್ಷಣಗಳನ್ನು ಹೇಳಿ ಅಥವಾ ವೈದ್ಯರನ್ನು ಹುಡುಕಿ.`,
    triageRecommend: (name, specialty, count) =>
      `${name}, ನೀವು ಹಂಚಿಕೊಂಡ ಮಾಹಿತಿಯ ಆಧಾರದ ಮೇಲೆ ${specialty} ತಜ್ಞರನ್ನು ಭೇಟಿ ಮಾಡಲು ನಾನು ಸಲಹೆ ನೀಡುತ್ತೇನೆ.${
        count > 0 ? ` ಕೆಳಗೆ ${count} ವೈದ್ಯರಿದ್ದಾರೆ — ನೀವು ಸ್ಲಾಟ್ ಬುಕ್ ಮಾಡಬಹುದು ಅಥವಾ ಸಂದೇಶ ಕಳುಹಿಸಬಹುದು.` : ''
      } ಇದು ಯಾವ ತಜ್ಞರನ್ನು ನೋಡಬೇಕು ಎಂಬ ಮಾರ್ಗದರ್ಶನ ಮಾತ್ರ, ರೋಗನಿರ್ಣಯವಲ್ಲ.`,
    findDoctor: (name, specialty) =>
      `${name}, ನಮ್ಮ ಆಸ್ಪತ್ರೆಗಳಲ್ಲಿ ಲಭ್ಯವಿರುವ ಪ್ರಮುಖ ${specialty} ವೈದ್ಯರು ಇಲ್ಲಿದ್ದಾರೆ. ಬುಕ್ ಮಾಡಲು Select ಅಥವಾ ಸಂದೇಶ ಕಳುಹಿಸಲು Message ಒತ್ತಿ.`,
    journey: (name) =>
      `${name}, ನಿಮ್ಮ 12-ಹಂತದ ಲೈವ್ ಆಸ್ಪತ್ರೆ ಪ್ರಯಾಣವನ್ನು ನೋಡಲು "ನನ್ನ ಪ್ರಯಾಣ" ಪುಟವನ್ನು ತೆರೆಯಿರಿ.`,
    billing: (name) =>
      `${name}, ನಿಮ್ಮ ಬಿಲ್ ವಿವರಗಳು ಮತ್ತು ಪಾವತಿ ಆಯ್ಕೆಗಳನ್ನು Billing ಪುಟದಲ್ಲಿ ನೋಡಬಹುದು.`,
    medicine: () =>
      `ಔಷಧಿಗಳ ಸಾಮಾನ್ಯ ಮಾಹಿತಿ ಮತ್ತು ಮುನ್ನೆಚ್ಚರಿಕೆಗಳನ್ನು Medicine Info ನಲ್ಲಿ ನೋಡಬಹುದು. ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರ ಸಲಹೆಯಂತೆ ಮಾತ್ರ ತೆಗೆದುಕೊಳ್ಳಿ.`,
    reports: (name) =>
      `${name}, ನಿಮ್ಮ ಲ್ಯಾಬ್ ವರದಿಗಳನ್ನು Reports ಪುಟದಲ್ಲಿ ವೀಕ್ಷಿಸಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು.`,
    talkHuman: (name) =>
      `${name}, ನೀವು ವೈದ್ಯರಿಗೆ ನೇರವಾಗಿ ಸಂದೇಶ ಕಳುಹಿಸಬಹುದು ಅಥವಾ ನಮ್ಮ ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಮಾತನಾಡಬಹುದು.`,
    hospitalInfo: (city) =>
      `${city} ನಲ್ಲಿರುವ ನಮ್ಮ ಆಸ್ಪತ್ರೆಗಳಲ್ಲಿ ಸೋಮವಾರ–ಶನಿವಾರ (ಬೆಳಗ್ಗೆ 9 ರಿಂದ ಸಂಜೆ 7) OPD ಹಾಗೂ 24x7 ತುರ್ತು ಸೇವೆ ಲಭ್ಯವಿದೆ.`,
    emergency:
      'ಇದು ತುರ್ತು ವೈದ್ಯಕೀಯ ಪರಿಸ್ಥಿತಿಯಾಗಿರಬಹುದು. ದಯವಿಟ್ಟು ತಕ್ಷಣ 112 ಅಥವಾ 108 ಗೆ ಕರೆ ಮಾಡಿ.',
    selfHarm:
      'ನೀವು ಒಬ್ಬಂಟಿಯಲ್ಲ. ದಯವಿಟ್ಟು ತಕ್ಷಣ Tele-MANAS (14416) ಅಥವಾ 112 ಗೆ ಕರೆ ಮಾಡಿ.',
    quickReplies: ['ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ', 'ವೈದ್ಯರನ್ನು ಹುಡುಕಿ', 'ವೈದ್ಯರೊಂದಿಗೆ ಮಾತನಾಡಿ'],
  },
  ta: {
    smalltalk: (name) =>
      `நமஸ்தே ${name}! இன்று நான் உங்களுக்கு எவ்வாறு உதவ முடியும்? உங்கள் அறிகுறிகளைக் கூறுங்கள் அல்லது மருத்துவரைக் கண்டறியுங்கள்.`,
    triageRecommend: (name, specialty, count) =>
      `${name}, நீங்கள் கூறியதின் அடிப்படையில் ${specialty} நிபுணரை அணுக பரிந்துரைக்கிறேன்.${
        count > 0 ? ` கீழே ${count} மருத்துவர்கள் உள்ளனர் — நீங்கள் நேரம் பதிவு செய்யலாம் அல்லது செய்தி அனுப்பலாம்.` : ''
      } இது எந்த மருத்துவரைப் பார்க்க வேண்டும் என்பதற்கான வழிகாட்டுதல் மட்டுமே, நோயறிதல் அல்ல.`,
    findDoctor: (name, specialty) =>
      `${name}, எங்கள் மருத்துவமனைகளில் உள்ள சிறந்த ${specialty} மருத்துவர்கள் இதோ.`,
    journey: (name) => `${name}, உங்கள் நேரடி மருத்துவமனை பயணத்தை "என் பயணம்" பக்கத்தில் பார்க்கலாம்.`,
    billing: (name) => `${name}, உங்கள் பில் விவரங்களை Billing பக்கத்தில் பார்க்கலாம்.`,
    medicine: () => `மருந்துகளின் பொதுவான தகவல்களை இங்கே பார்க்கலாம். தயவுசெய்து மருத்துவரின் பரிந்துரையைப் பின்பற்றவும்.`,
    reports: (name) => `${name}, உங்கள் பரிசோதனை அறிக்கைகளை Reports பக்கத்தில் பதிவிறக்கம் செய்யலாம்.`,
    talkHuman: (name) => `${name}, நீங்கள் எந்த மருத்துவருக்கும் நேரடியாக செய்தி அனுப்பலாம் அல்லது ஊழியர்களுடன் பேசலாம்.`,
    hospitalInfo: (city) => `${city} மருத்துவமனைகளில் திங்கள்–சனி OPD மற்றும் 24x7 அவசர சிகிச்சை உள்ளது.`,
    emergency: 'இது மருத்துவ அவசர நிலையாக இருக்கலாம். உடனடியாக 112 அல்லது 108 ஐ அழைக்கவும்.',
    selfHarm: 'நீங்கள் தனியாக இல்லை. உடனே Tele-MANAS (14416) அல்லது 112 ஐ அழைக்கவும்.',
    quickReplies: ['சந்திப்பு பதிவு செய்க', 'மருத்துவரைக் கண்டறியவும்', 'மருத்துவரிடம் பேசுங்கள்'],
  },
  te: {
    smalltalk: (name) =>
      `నమస్తే ${name}! ఈ రోజు నేను మీకు ఎలా సహాయం చేయగలను? మీ లక్షణాలను చెప్పండి లేదా డాక్టర్‌ను కనుగొనండి.`,
    triageRecommend: (name, specialty, count) =>
      `${name}, మీరు చెప్పిన దాని ఆధారంగా ${specialty} నిపుణుడిని సంప్రదించమని సూచిస్తున్నాను.${
        count > 0 ? ` క్రింద ${count} మంది డాక్టర్లు ఉన్నారు — మీరు స్లాట్ బుక్ చేయవచ్చు లేదా సందేశం పంపవచ్చు.` : ''
      } ఇది ఏ నిపుణుడిని కలవాలో మార్గదర్శకత్వం మాత్రమే, వైద్య నిర్ధారణ కాదు.`,
    findDoctor: (name, specialty) => `${name}, మా ఆసుపత్రులలో ఉన్న ప్రముఖ ${specialty} డాక్టర్లు వీరు.`,
    journey: (name) => `${name}, మీ 12-దశల ఆసుపత్రి ప్రయాణాన్ని "నా ప్రయాణం" లో చూడండి.`,
    billing: (name) => `${name}, మీ బిల్లు వివరాలను Billing పేజీలో చూడవచ్చు.`,
    medicine: () => `మందుల సాధారణ సమాచారం ఇక్కడ చూడవచ్చు. దయచేసి మీ డాక్టర్ ప్రిస్క్రిప్షన్‌ను అనుసరించండి.`,
    reports: (name) => `${name}, మీ ల్యాబ్ రిపోర్టులను Reports లో చూడవచ్చు.`,
    talkHuman: (name) => `${name}, మీరు డాక్టర్‌కు నేరుగా సందేశం పంపవచ్చు లేదా సిబ్బందితో మాట్లాడవచ్చు.`,
    hospitalInfo: (city) => `${city} ఆసుపత్రులలో సోమ–శని OPD మరియు 24x7 ఎమర్జెన్సీ సేవలు ఉన్నాయి.`,
    emergency: 'ఇది వైద్య అత్యవసర పరిస్థితి కావచ్చు. దయచేసి వెంటనే 112 లేదా 108 కు కాల్ చేయండి.',
    selfHarm: 'మీరు ఒంటరిగా లేరు. దయచేసి వెంటనే Tele-MANAS (14416) లేదా 112 కు కాల్ చేయండి.',
    quickReplies: ['అపాయింట్‌మెంట్ బుక్ చేయండి', 'డాక్టర్‌ను కనుగొనండి', 'డాక్టర్‌తో మాట్లాడండి'],
  },
  mr: {
    smalltalk: (name) =>
      `नमस्ते ${name}! आज मी तुम्हाला कशी मदत करू? तुमची लक्षणे सांगा किंवा डॉक्टर शोधा.`,
    triageRecommend: (name, specialty, count) =>
      `${name}, तुमच्या लक्षणांनुसार मी ${specialty} तज्ज्ञांचा सल्ला घेण्याची शिफारस करते.${
        count > 0 ? ` खाली ${count} डॉक्टर उपलब्ध आहेत.` : ''
      } हे फक्त योग्य तज्ज्ञ निवडण्यासाठी मार्गदर्शन आहे, वैद्यकीय निदान नाही.`,
    findDoctor: (name, specialty) => `${name}, येथे उपलब्ध ${specialty} तज्ज्ञ डॉक्टर आहेत.`,
    journey: (name) => `${name}, तुमचा थेट रुग्णालय प्रवास "माझा प्रवास" मध्ये पहा.`,
    billing: (name) => `${name}, बिलाचा तपशील Billing पेजवर पहा.`,
    medicine: () => `औषधांची सामान्य माहिती येथे मिळेल. कृपया नेहमी डॉक्टरांच्या प्रिस्क्रिप्शननुसारच औषधे घ्या.`,
    reports: (name) => `${name}, तुमचे रिपोर्ट्स Reports विभागात उपलब्ध आहेत.`,
    talkHuman: (name) => `${name}, तुम्ही डॉक्टरांना थेट संदेश पाठवू शकता किंवा कर्मचाऱ्यांशी बोलू शकता.`,
    hospitalInfo: (city) => `${city} मधील आमच्या रुग्णालयांमध्ये 24x7 आपत्कालीन सेवा उपलब्ध आहे.`,
    emergency: 'ही वैद्यकीय आणीबाणी असू शकते. कृपया ताबडतोब 112 किंवा 108 वर कॉल करा.',
    selfHarm: 'तुम्ही एकटे नाही आहात. कृपया तात्काळ Tele-MANAS (14416) किंवा 112 वर कॉल करा.',
    quickReplies: ['अपॉइंटमेंट बुक करा', 'डॉक्टर शोधा', 'डॉक्टरांशी बोला'],
  },
  bn: {
    smalltalk: (name) =>
      `নমস্তে ${name}! আজ আপনাকে কীভাবে সাহায্য করতে পারি? আপনার উপসর্গ বলুন বা ডাক্তার খুঁজুন।`,
    triageRecommend: (name, specialty, count) =>
      `${name}, আপনার উপসর্গ অনুযায়ী আমি একজন ${specialty} বিশেষজ্ঞের পরামর্শ নেওয়ার সুপারিশ করছি।${
        count > 0 ? ` নিচে ${count} জন ডাক্তার রয়েছেন।` : ''
      } এটি কেবল সঠিক বিশেষজ্ঞ বেছে নেওয়ার নির্দেশনা, কোনো চিকিৎসা নির্ণয় নয়।`,
    findDoctor: (name, specialty) => `${name}, এখানে উপলব্ধ ${specialty} বিশেষজ্ঞ ডাক্তাররা রয়েছেন।`,
    journey: (name) => `${name}, আপনার লাইভ হাসপাতাল যাত্রা "আমার যাত্রা" পেজে দেখুন।`,
    billing: (name) => `${name}, আপনার বিলের বিবরণ Billing পেজে দেখুন।`,
    medicine: () => `ওষুধের সাধারণ সতর্কতা এখানে পাবেন। অনুগ্রহ করে আপনার ডাক্তারের প্রেসক্রিপশন অনুসরণ করুন।`,
    reports: (name) => `${name}, আপনার রিপোর্টগুলো Reports বিভাগে পাবেন।`,
    talkHuman: (name) => `${name}, আপনি সরাসরি ডাক্তারকে মেসেজ পাঠাতে বা স্টাফদের সাথে কথা বলতে পারেন।`,
    hospitalInfo: (city) => `${city}-এর হাসপাতালগুলোতে ২৪x৭ জরুরি সেবা চালু রয়েছে।`,
    emergency: 'এটি জরুরি চিকিৎসা অবস্থা হতে পারে। অনুগ্রহ করে এখনই ১১২ বা ১০৮ নম্বরে কল করুন।',
    selfHarm: 'আপনি একা নন। অনুগ্রহ করে এখনই Tele-MANAS (14416) বা ১১২-এ কল করুন।',
    quickReplies: ['অ্যাপয়েন্টমেন্ট বুক করুন', 'ডাক্তার খুঁজুন', 'ডাক্তারের সাথে কথা বলুন'],
  },
  ml: {
    smalltalk: (name) =>
      `നമസ്തേ ${name}! ഇന്ന് ഞാൻ നിങ്ങളെ എങ്ങനെ സഹായിക്കാം? നിങ്ങളുടെ ലക്ഷണങ്ങൾ പറയൂ അല്ലെങ്കിൽ ഡോക്ടറെ കണ്ടെത്തൂ.`,
    triageRecommend: (name, specialty, count) =>
      `${name}, നിങ്ങൾ പറഞ്ഞ ലക്ഷണങ്ങൾ അനുസരിച്ച് ഒരു ${specialty} വിദഗ്ദ്ധനെ കാണാൻ ഞാൻ നിർദ്ദേശിക്കുന്നു.${
        count > 0 ? ` താഴെ ${count} ഡോക്ടർമാർ ലഭ്യമാണ്.` : ''
      } ഇത് ശരിയായ ഡോക്ടറെ തിരഞ്ഞെടുക്കാനുള്ള മാർഗ്ഗനിർദ്ദേശം മാത്രമാണ്, രോഗനിർണയമല്ല.`,
    findDoctor: (name, specialty) => `${name}, ലഭ്യമായ ${specialty} ഡോക്ടർമാരുടെ പട്ടിക ഇതാ.`,
    journey: (name) => `${name}, നിങ്ങളുടെ തത്സമയ ആശുപത്രി യാത്ര "എന്റെ യാത്ര" പേജിൽ കാണാം.`,
    billing: (name) => `${name}, നിങ്ങളുടെ ബിൽ വിവരങ്ങൾ Billing പേജിൽ പരിശോധിക്കാം.`,
    medicine: () => `മരുന്നുകളുടെ പൊതുവായ വിവരങ്ങൾ ഇവിടെ ലഭിക്കും. ദയവായി ഡോക്ടറുടെ നിർദ്ദേശം മാത്രം പാലിക്കുക.`,
    reports: (name) => `${name}, നിങ്ങളുടെ റിപ്പോർട്ടുകൾ Reports പേജിൽ കാണാം.`,
    talkHuman: (name) => `${name}, നിങ്ങൾക്ക് ഡോക്ടർക്ക് നേരിട്ട് സന്ദേശം അയക്കാം.`,
    hospitalInfo: (city) => `${city} ആശുപത്രികളിൽ 24x7 എമർജൻസി സേവനം ലഭ്യമാണ്.`,
    emergency: 'ഇത് അടിയന്തര വൈദ്യസഹായം ആവശ്യമായ സാഹചര്യമാകാം. ഉടൻ 112 അല്ലെങ്കിൽ 108 വിളിക്കുക.',
    selfHarm: 'നിങ്ങൾ തനിച്ചല്ല. ദയവായി ഉടൻ Tele-MANAS (14416) അല്ലെങ്കിൽ 112 വിളിക്കുക.',
    quickReplies: ['അപ്പോയിന്റ്‌മെന്റ് ബുക്ക് ചെയ്യുക', 'ഡോക്ടറെ കണ്ടെത്തുക', 'ഡോക്ടറുമായി സംസാരിക്കുക'],
  },
  gu: {
    smalltalk: (name) =>
      `નમસ્તે ${name}! આજે હું તમને કેવી રીતે મદદ કરી શકું? તમારા લક્ષણો જણાવો અથવા ડૉક્ટર શોધો.`,
    triageRecommend: (name, specialty, count) =>
      `${name}, તમારા લક્ષણોના આધારે હું ${specialty} નિષ્ણાતને મળવાની સલાહ આપું છું.${
        count > 0 ? ` નીચે ${count} ડૉક્ટરો ઉપલબ્ધ છે.` : ''
      } આ માત્ર યોગ્ય નિષ્ણાત માટેનું માર્ગદર્શન છે, તબીબી નિદાન નથી.`,
    findDoctor: (name, specialty) => `${name}, અહીં ઉપલબ્ધ ${specialty} ડૉક્ટરોની યાદી છે.`,
    journey: (name) => `${name}, તમારી હોસ્પિટલ યાત્રા "મારી યાત્રા" માં જુઓ.`,
    billing: (name) => `${name}, તમારા બિલની વિગતો Billing પેજ પર જુઓ.`,
    medicine: () => `દવાઓની સામાન્ય માહિતી અહીં મળશે. કૃપા કરીને તમારા ડૉક્ટરના પ્રિસ્ક્રિપ્શનનું જ પાલન કરો.`,
    reports: (name) => `${name}, તમારા રિપોર્ટ્સ Reports વિભાગમાં ઉપલબ્ધ છે.`,
    talkHuman: (name) => `${name}, તમે ડૉક્ટરને સીધો સંદેશ મોકલી શકો છો અથવા સ્ટાફ સાથે વાત કરી શકો છો.`,
    hospitalInfo: (city) => `${city} ની હોસ્પિટલોમાં 24x7 ઇમરજન્સી સેવા ઉપલબ્ધ છે.`,
    emergency: 'આ તબીબી કટોકટી હોઈ શકે છે. કૃપા કરીને તરત જ 112 અથવા 108 પર કૉલ કરો.',
    selfHarm: 'તમે એકલા નથી. કૃપા કરીને તરત જ Tele-MANAS (14416) અથવા 112 પર કૉલ કરો.',
    quickReplies: ['એપોઇન્ટમેન્ટ બુક કરો', 'ડૉક્ટર શોધો', 'ડૉક્ટર સાથે વાત કરો'],
  },
  pa: {
    smalltalk: (name) =>
      `ਨਮਸਤੇ ${name}! ਅੱਜ ਮੈਂ ਤੁਹਾਡੀ ਕਿਵੇਂ ਮਦਦ ਕਰ ਸਕਦੀ ਹਾਂ? ਆਪਣੇ ਲੱਛਣ ਦੱਸੋ ਜਾਂ ਡਾਕਟਰ ਲੱਭੋ।`,
    triageRecommend: (name, specialty, count) =>
      `${name}, ਤੁਹਾਡੇ ਲੱਛਣਾਂ ਦੇ ਆਧਾਰ 'ਤੇ ਮੈਂ ${specialty} ਮਾਹਿਰ ਨੂੰ ਮਿਲਣ ਦੀ ਸਲਾਹ ਦਿੰਦੀ ਹਾਂ।${
        count > 0 ? ` ਹੇਠਾਂ ${count} ਡਾਕਟਰ ਉਪਲਬਧ ਹਨ।` : ''
      } ਇਹ ਸਿਰਫ਼ ਸਹੀ ਮਾਹਿਰ ਚੁਣਨ ਲਈ ਮਾਰਗਦਰਸ਼ਨ ਹੈ, ਡਾਕਟਰੀ ਨਿਦਾਨ ਨਹੀਂ।`,
    findDoctor: (name, specialty) => `${name}, ਇੱਥੇ ਉਪਲਬਧ ${specialty} ਡਾਕਟਰ ਹਨ।`,
    journey: (name) => `${name}, ਆਪਣੀ ਲਾਈਵ ਹਸਪਤਾਲ ਯਾਤਰਾ "ਮੇਰਾ ਸਫ਼ਰ" ਵਿੱਚ ਦੇਖੋ।`,
    billing: (name) => `${name}, ਆਪਣੇ ਬਿੱਲ ਵੇਰਵੇ Billing ਪੰਨੇ 'ਤੇ ਦੇਖੋ।`,
    medicine: () => `ਦਵਾਈਆਂ ਦੀ ਆਮ ਜਾਣਕਾਰੀ ਇੱਥੇ ਮਿਲਦੀ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਆਪਣੇ ਡਾਕਟਰ ਦੀ ਪਰਚੀ ਦੀ ਪਾਲਣਾ ਕਰੋ।`,
    reports: (name) => `${name}, ਤੁਹਾਡੀਆਂ ਰਿਪੋਰਟਾਂ Reports ਵਿੱਚ ਉਪਲਬਧ ਹਨ।`,
    talkHuman: (name) => `${name}, ਤੁਸੀਂ ਡਾਕਟਰ ਨੂੰ ਸਿੱਧਾ ਸੁਨੇਹਾ ਭੇਜ ਸਕਦੇ ਹੋ ਜਾਂ ਸਟਾਫ ਨਾਲ ਗੱਲ ਕਰ ਸਕਦੇ ਹੋ।`,
    hospitalInfo: (city) => `${city} ਦੇ ਹਸਪਤਾਲਾਂ ਵਿੱਚ 24x7 ਐਮਰਜੈਂਸੀ ਸੇਵਾ ਉਪਲਬਧ ਹੈ।`,
    emergency: 'ਇਹ ਡਾਕਟਰੀ ਐਮਰਜੈਂਸੀ ਹੋ ਸਕਦੀ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਤੁਰੰਤ 112 ਜਾਂ 108 \'ਤੇ ਕਾਲ ਕਰੋ।',
    selfHarm: 'ਤੁਸੀਂ ਇਕੱਲੇ ਨਹੀਂ ਹੋ। ਕਿਰਪਾ ਕਰਕੇ ਤੁਰੰਤ Tele-MANAS (14416) ਜਾਂ 112 \'ਤੇ ਕਾਲ ਕਰੋ।',
    quickReplies: ['ਅਪਾਇੰਟਮੈਂਟ ਬੁੱਕ ਕਰੋ', 'ਡਾਕਟਰ ਲੱਭੋ', 'ਡਾਕਟਰ ਨਾਲ ਗੱਲ ਕਰੋ'],
  },
  ur: {
    smalltalk: (name) =>
      `آداب ${name}! آج میں آپ کی کیا مدد کر سکتی ہوں؟ اپنی علامات بتائیں یا ڈاکٹر تلاش کریں۔`,
    triageRecommend: (name, specialty, count) =>
      `${name}، آپ کی علامات کی بنیاد پر میں ${specialty} کے ماہر سے مشورے کا مشورہ دیتی ہوں۔${
        count > 0 ? ` نیچے ${count} ڈاکٹر دستیاب ہیں۔` : ''
      } یہ صرف درست ماہر منتخب کرنے کی رہنمائی ہے، طبی تشخیص نہیں۔`,
    findDoctor: (name, specialty) => `${name}، یہاں دستیاب ${specialty} ڈاکٹر موجود ہیں۔`,
    journey: (name) => `${name}، اپنا لائیو ہسپتال سفر "میرا سفر" میں دیکھیں۔`,
    billing: (name) => `${name}، اپنے بل کی تفصیلات Billing صفحے پر دیکھیں۔`,
    medicine: () => `ادویات کی عمومی معلومات یہاں دستیاب ہیں۔ براہ کرم اپنے ڈاکٹر کے نسخے پر عمل کریں۔`,
    reports: (name) => `${name}، آپ کی رپورٹس Reports سیکشن میں موجود ہیں۔`,
    talkHuman: (name) => `${name}، آپ ڈاکٹر کو براہ راست پیغام بھیج سکتے ہیں یا عملے سے بات کر سکتے ہیں۔`,
    hospitalInfo: (city) => `${city} کے ہسپتالوں میں 24x7 ایمرجنسی سروس دستیاب ہے۔`,
    emergency: 'یہ طبی ہنگامی صورتحال ہو سکتی ہے۔ براہ کرم فوراً 112 یا 108 پر کال کریں۔',
    selfHarm: 'آپ اکیلے نہیں ہیں۔ براہ کرم فوراً Tele-MANAS (14416) یا 112 پر کال کریں۔',
    quickReplies: ['اپائنٹمنٹ بک کریں', 'ڈاکٹر تلاش کریں', 'ڈاکٹر سے بات کریں'],
  },
};

export function getTemplatesForLanguage(lang: string): LocalizedTemplates {
  return TEMPLATES[lang] || TEMPLATES.en!;
}

export function detectMultilingualIntent(text: string): AiraIntent {
  const lower = text.toLowerCase();

  if (
    /\b(human|staff|talk to a doctor|message doctor|callback)\b/i.test(lower) ||
    /डॉक्टर से बात|वೈದ್ಯರೊಂದಿಗೆ ಮಾತನಾಡಿ|மருத்துவரிடம் பேசு|డాక్టర్‌తో మాట్లాడండి|डॉक्टरांशी बोला|ডাক্তারের সাথে কথা|ഡോക്ടറുമായി സംസാരിക്ക|ડૉક્ટર સાથે વાત|ਡਾਕਟਰ ਨਾਲ ਗੱਲ|ڈاکٹر سے بات/.test(
      text,
    )
  ) {
    return 'talk_to_human';
  }
  if (
    /\b(bill|billing|invoice|pay|payment)\b/i.test(lower) ||
    /बिल|ಬಿಲ್|பில்|బిల్|বিল|ബിൽ|બિલ|ਬਿੱਲ|بل/.test(text)
  ) {
    return 'billing_details';
  }
  if (
    /\b(journey|status|where am i|stage)\b/i.test(lower) ||
    /यात्रा|ಪ್ರಯಾಣ|பயணம்|ప్రయాణం|प्रवास|যাত্রা|യാത്ര|યાત્રા|ਸਫ਼ਰ|سفر/.test(text)
  ) {
    return 'journey_status';
  }
  if (
    /\b(report|lab|test result|x-ray)\b/i.test(lower) ||
    /रिपोर्ट|ವರದಿ|அறிக்கை|నివేదిక|अहवाल|রিপোর্ট|റിപ്പോർട്ട്|રિપોર્ટ|ਰਿਪੋਰਟ|رپورٹ/.test(text)
  ) {
    return 'reports_status';
  }
  if (
    !/\bgeneral\s+medicine\b/i.test(lower) &&
    (/\b(medicine|tablet|paracetamol|ibuprofen|cetirizine|metformin|amoxicillin)\b/i.test(lower) ||
      /दवा|औषध|ಔಷಧಿ|மருந்து|మందు|औषध|ওষুধ|മരുന്ന്|દવા|ਦਵਾਈ|دوا/.test(text))
  ) {
    return 'medicine_info';
  }
  if (
    /\b(find a doctor|find doctor|book|appointment|slot|hospital|location)\b/i.test(lower) ||
    /डॉक्टर खोजें|अपॉइंटमेंट|ವೈದ್ಯರನ್ನು ಹುಡುಕಿ|ಅಪಾಯಿಂಟ್|மருத்துவரை|சந்திப்பு|డాక్టర్|అపాయింట్|डॉक्टर शोधा|ডাক্তার খুঁজুন|ഡോക്ടറെ|ડૉક્ટર|ਡਾਕਟਰ|ڈاکٹر/.test(
      text,
    )
  ) {
    return 'find_doctor';
  }
  if (
    /^(hi|hello|namaste|hey|thanks|ok)\b/i.test(lower) ||
    /^(नमस्ते|ನಮಸ್ತೆ|நமஸ்தே|నమస్తే|নমস্তে|നമസ്തേ|નમસ્તે|ਨਮਸਤੇ|آداب)/.test(text.trim())
  ) {
    return 'smalltalk';
  }
  return 'symptom_triage';
}

export function inferMultilingualSpecialty(text: string): string {
  const lower = text.toLowerCase();
  if (/chest|heart|bp|palpitation|दिल|ಹೃದಯ|இதயம்|గుండె/.test(lower)) return 'Cardiology';
  if (/headache|migraine|dizzy|vertigo|सिरदर्द|ತಲೆನೋವು|தலைவலி|తలనొప్పి/.test(lower)) return 'Neurology';
  if (/cough|asthma|breath|wheezing|खांसी|ಕೆಮ್ಮು|இருமல்|దగ్గు/.test(lower)) return 'Pulmonology';
  if (/joint|knee|back|bone|fracture|हड्डी|कमर|ಮೂಳೆ|எலும்பு|ఎముక/.test(lower)) return 'Orthopaedics';
  if (/ear|throat|sinus|nose|गला|कान|ಕಿವಿ|ಗಂಟಲು|காது|தொண்டை|చెవి|గొంతు/.test(lower)) return 'ENT';
  if (/skin|rash|itch|acne|त्वचा|चर्म|ಚರ್ಮ|தோல்|చర్మం/.test(lower)) return 'Dermatology';
  if (/stomach|abdomen|acidity|gastric|vomiting|पेट|ಹೊಟ್ಟೆ|வயிறு|కడుపు/.test(lower)) return 'Gastroenterology';
  if (/eye|vision|आंख|ಕಣ್ಣು|கண்|కన్ను/.test(lower)) return 'Ophthalmology';
  if (/child|baby|kid|बच्चा|ಮಗು|குழந்தை|పిల్లలు/.test(lower)) return 'Paediatrics';
  if (/period|pregnancy|गर्भ|ಗರ್ಭ/.test(lower)) return 'Gynaecology';
  if (/anxiety|stress|sleep|depression|नींद|चिंता|ಆತಂಕ/.test(lower)) return 'Psychiatry';
  return 'General Medicine';
}
