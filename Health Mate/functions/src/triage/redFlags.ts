export interface RedFlagResult {
  isEmergency: boolean;
  isSelfHarm: boolean;
  category?: string;
  matchedPhrase?: string;
  reason?: string;
}

interface RedFlagRule {
  category: string;
  isSelfHarm?: boolean;
  patterns: RegExp[];
  reason: string;
}

const RED_FLAG_RULES: RedFlagRule[] = [
  {
    category: 'chest_pain_cardiac',
    reason: 'Possible cardiac emergency (chest pain with sweating or breathlessness)',
    patterns: [
      /\b(severe\s+)?chest\s*(pain|tightness|pressure|heaviness)\b/i,
      /\bchest\b.*\b(sweat|sweating|breathless|shortness of breath|left arm|jaw)\b/i,
      /सीने में (तेज )?दर्द|पसीना/i,
      /ಎದೆ ನೋವು|ಎದೆ ಬಿಗಿತ/i,
      /மார்பு வலி/i,
      /ఛాతీ నొప్పి/i,
    ],
  },
  {
    category: 'stroke_signs',
    reason: 'Possible stroke symptoms (face droop, arm weakness, slurred speech)',
    patterns: [
      /\b(face\s*droop|facial\s*droop|arm\s*weakness|slurred\s*speech|sudden\s*numbness|stroke)\b/i,
      /लकवा|चेहरा टेढ़ा/i,
      /ಪಾರ್ಶ್ವವಾಯು/i,
    ],
  },
  {
    category: 'pregnancy_emergency',
    reason: 'Pregnancy bleeding or severe obstetric pain',
    patterns: [
      /\b(pregnant|pregnancy)\b.*\b(bleeding|severe\s*pain|water\s*broke|contractions)\b/i,
      /\bbleeding\b.*\b(pregnant|pregnancy)\b/i,
    ],
  },
  {
    category: 'severe_bleeding',
    reason: 'Severe or uncontrolled bleeding',
    patterns: [
      /\b(severe|heavy|uncontrolled)\s*bleeding\b/i,
      /\b(vomiting|coughing)\s*(up\s*)?blood\b/i,
      /ज्यादा खून बह रहा|खून की उल्टी/i,
      /ತೀವ್ರ ರಕ್ತಸ್ರಾವ/i,
    ],
  },
  {
    category: 'difficulty_breathing',
    reason: 'Severe breathing difficulty or respiratory distress',
    patterns: [
      /\b(difficulty\s*breathing|can'?t\s*breathe|cannot\s*breathe|unable\s*to\s*breathe|gasping|choking|severe\s*breathlessness)\b/i,
      /सांस लेने में (गंभीर )?(तकलीफ|दिक्कत)|सांस नहीं आ रही/i,
      /ಉಸಿರಾಟದ ತೊಂದರೆ|ಉಸಿರು ಕಟ್ಟುತ್ತಿದೆ/i,
      /மூச்சுத் திணறல்/i,
      /శ్వాస తీసుకోవడంలో ఇబ్బంది/i,
    ],
  },
  {
    category: 'loss_of_consciousness',
    reason: 'Loss of consciousness or unresponsiveness',
    patterns: [
      /\b(unconscious|lost\s*consciousness|passed\s*out|unresponsive|not\s*waking\s*up|collapsed)\b/i,
      /बेहोश|होश नहीं/i,
      /ಪ್ರಜ್ಞೆ ತಪ್ಪಿದೆ/i,
    ],
  },
  {
    category: 'seizure',
    reason: 'Active seizure or convulsions',
    patterns: [
      /\b(seizure|convulsion|convulsions|fitting|epileptic\s*fit)\b/i,
      /दौरा पड़|मिर्गी/i,
      /ಫಿಟ್ಸ್|ಮೂರ್ಛೆ/i,
    ],
  },
  {
    category: 'poisoning_overdose',
    reason: 'Suspected poisoning or medication overdose',
    patterns: [
      /\b(poison|poisoning|overdose|swallowed\s*(bleach|acid|pesticide|chemical|rat\s*poison))\b/i,
      /जहर|ओवरडोज़/i,
      /ವಿಷ ಸೇವನೆ/i,
    ],
  },
  {
    category: 'severe_allergic_reaction',
    reason: 'Suspected anaphylaxis or severe allergic swelling',
    patterns: [
      /\b(anaphylaxis|throat\s*swelling|tongue\s*swelling|lips\s*swelling|severe\s*allergic\s*reaction)\b/i,
      /गले में सूजन/i,
    ],
  },
  {
    category: 'self_harm',
    isSelfHarm: true,
    reason: 'Self-harm or suicidal ideation detected',
    patterns: [
      /\b(suicidal|suicide|kill\s*myself|want\s*to\s*die|end\s*my\s*life|self[\s-]*harm|hurt\s*myself)\b/i,
      /आत्महत्या|मरना चाहता|मरना चाहती/i,
      /ಆತ್ಮಹತ್ಯೆ/i,
    ],
  },
  {
    category: 'infant_high_fever',
    reason: 'High fever in an infant/newborn',
    patterns: [
      /\b(infant|newborn|baby)\b.*\b(high\s*fever|103|104|not\s*feeding|lethargic)\b/i,
      /\bhigh\s*fever\b.*\b(infant|newborn|baby)\b/i,
    ],
  },
  {
    category: 'severe_burns',
    reason: 'Severe thermal, chemical, or electrical burns',
    patterns: [/\b(severe|major|chemical|electrical)\s*burn(s)?\b/i, /गंभीर जलन/i],
  },
  {
    category: 'severe_head_injury',
    reason: 'Severe head injury or trauma',
    patterns: [/\b(severe\s*head\s*injury|head\s*trauma|skull\s*fracture|hit\s*head\s*bleeding)\b/i],
  },
];

export function evaluateRedFlags(input: string): RedFlagResult {
  const normalized = input.trim();
  if (!normalized) {
    return { isEmergency: false, isSelfHarm: false };
  }

  for (const rule of RED_FLAG_RULES) {
    for (const pattern of rule.patterns) {
      const match = normalized.match(pattern);
      if (match) {
        return {
          isEmergency: true,
          isSelfHarm: Boolean(rule.isSelfHarm),
          category: rule.category,
          matchedPhrase: match[0],
          reason: rule.reason,
        };
      }
    }
  }

  return { isEmergency: false, isSelfHarm: false };
}

export function getEmergencyReply(lang: string, isSelfHarm: boolean): string {
  if (isSelfHarm) {
    switch (lang) {
      case 'hi':
        return 'आप अकेले नहीं हैं और मदद तुरंत उपलब्ध है। कृपया अभी Tele-MANAS (14416) या 112 पर कॉल करें। मैंने हमारे केयर स्टाफ को तुरंत सूचित कर दिया है ताकि कोई आपसे बात कर सके।';
      default:
        return 'I hear that you are going through a very difficult moment, and support is available right now. Please call Tele-MANAS at 14416 or 112 immediately. I have alerted our care team for an immediate human handoff.';
    }
  }

  switch (lang) {
    case 'hi':
      return 'यह चिकित्सा आपातकाल हो सकता है। कृपया अभी 112 (राष्ट्रीय आपातकाल) या 108 (एम्बुलेंस) पर कॉल करें और निकटतम इमरजेंसी विभाग में जाएं। मैंने अस्पताल स्टाफ को सचेत कर दिया है।';
    case 'kn':
      return 'ಇದು ತುರ್ತು ವೈದ್ಯಕೀಯ ಪರಿಸ್ಥಿತಿಯಾಗಿರಬಹುದು. ದಯವಿಟ್ಟು ತಕ್ಷಣ 112 ಅಥವಾ 108 ಗೆ ಕರೆ ಮಾಡಿ ಮತ್ತು ಹತ್ತಿರದ ತುರ್ತು ವಿಭಾಗಕ್ಕೆ ಭೇಟಿ ನೀಡಿ. ನಾನು ಆಸ್ಪತ್ರೆಯ ಸಿಬ್ಬಂದಿಗೆ ಎಚ್ಚರಿಕೆ ನೀಡಿದ್ದೇನೆ.';
    case 'ta':
      return 'இது மருத்துவ அவசர நிலையாக இருக்கலாம். உடனடியாக 112 அல்லது 108 ஐ அழைத்து அருகிலுள்ள அவசர சிகிச்சைப் பிரிவுக்குச் செல்லவும். மருத்துவமனை பணியாளர்களுக்கு தகவல் தெரிவிக்கப்பட்டுள்ளது.';
    case 'te':
      return 'ఇది వైద్య అత్యవసర పరిస్థితి కావచ్చు. దయచేసి వెంటనే 112 లేదా 108 కు కాల్ చేసి సమీప ఎమర్జెన్సీ విభాగానికి వెళ్లండి. నేను ఆసుపత్రి సిబ్బಂದికి సమాచారం అందించాను.';
    default:
      return 'This may be a medical emergency. Please call 112 (National Emergency) or 108 (Ambulance) immediately, or go to the nearest emergency room. I have alerted our hospital staff right away.';
  }
}
