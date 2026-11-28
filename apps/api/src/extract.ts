import type { Profile } from '../../web/src/lib/eligibility';
import { TN_DISTRICTS as ALL_DISTRICTS } from '../../web/src/constants/districts';

// Fast, key-free profile extraction for Tamil + English. Claude (if configured) refines it.
const TN_DISTRICTS: Record<string, RegExp> = {
  Tenkasi: /tenkasi|தென்காசி/i, Tirunelveli: /tirunelveli|nellai|திருநெல்வேலி|நெல்லை/i, Chennai: /chennai|சென்னை/i,
  Madurai: /madurai|மதுரை/i, Coimbatore: /coimbatore|kovai|கோயம்புத்தூர்|கோவை/i, Salem: /salem|சேலம்/i,
  Tiruchirappalli: /trichy|tiruchirappalli|திருச்சி/i, Kanchipuram: /kanchipuram|kancheepuram|காஞ்சிபுரம்/i,
  Cuddalore: /cuddalore|கடலூர்/i, Theni: /theni|தேனி/i, Sivaganga: /sivaganga|சிவகங்கை/i, Pudukkottai: /pudukkottai|புதுக்கோட்டை/i,
  Tiruvannamalai: /tiruvannamalai|திருவண்ணாமலை/i, Tiruppur: /tiruppur|திருப்பூர்/i, Namakkal: /namakkal|நாமக்கல்/i, Karur: /karur|கரூர்/i, Thoothukudi: /thoothukudi|tuticorin|தூத்துக்குடி/i,
  Virudhunagar: /virudhunagar|விருதுநகர்/i, Kanyakumari: /kanyakumari|nagercoil|கன்னியாகுமரி|நாகர்கோவில்/i,
  Thanjavur: /thanjavur|தஞ்சாவூர்|தஞ்சை/i, Vellore: /vellore|வேலூர்/i, Erode: /erode|ஈரோடு/i,
  Dindigul: /dindigul|திண்டுக்கல்/i, Ramanathapuram: /ramanathapuram|ராமநாதபுரம்/i,
};

export const isTamil = (s: string) => /[஀-௿]/.test(s);

export function extractProfile(text: string): Partial<Profile> {
  const t = text.toLowerCase();
  const p: Partial<Profile> = {};

  const age = t.match(/(\d{1,3})\s*(?:வயசு|வயது|வய|years?|yrs?|y\/o|yo\b)/) ||
    t.match(/(?:age|aged|i am|i'm|im|எனக்கு)\s*(?:is\s*)?(\d{1,3})\b/);
  if (age) { const n = +age[1]; if (n > 0 && n < 110) p.age = [n, n]; }
  else {
    // "I'm a girl, 18, joining B.Sc" — a bare 2-digit number that isn't a class range, money or a month.
    for (const m of t.matchAll(/(?<![-–\d₹]|to |class |std |classes )\b(\d{2})\b(?!\s*(?:lakh|lac|l\b|%|லட்சம்|month|மாத|rs|rupees|th|[-–]|to\b))/g)) {
      const n = +m[1]; if (n >= 15 && n <= 99) { p.age = [n, n]; break; }
    }
  }

  if (/widow|husband (?:died|passed|is dead|expired)|கணவர்\s*(?:இறந்|இல்ல|தவறி)|விதவை/.test(t)) { p.marital = 'widow'; p.gender = 'female'; }
  else if (/unmarried|not married|single|திருமணமாகாத|கல்யாணம் ஆகல/.test(t)) p.marital = 'unmarried';
  else if (/divorc|separated|பிரிந்து/.test(t)) p.marital = 'separated';
  else if (/\bmarried\b|husband|wife|திருமணமான|கல்யாணம் ஆச்சு|கணவர்|மனைவி/.test(t)) p.marital = 'married';

  if (!p.gender) {
    if (/\b(woman|women|female|girl|lady|mother|she|daughter)\b|பெண்|அம்மா|மகள்|சிறுமி/.test(t)) p.gender = 'female';
    else if (/\b(man|male|boy|he|son|father)\b|ஆண்|பையன்|அப்பா|மகன்/.test(t)) p.gender = 'male';
  }

  if (/daily.?wage|coolie|labou?r|construction|கூலி|தினக்கூலி/.test(t)) p.occupation = 'daily_wage';
  else if (/farm|agricultur|cultivat|விவசாய|உழவ/.test(t)) p.occupation = 'farmer';
  else if (/student|college|b\.?\s?sc|b\.?\s?a\b|b\.?\s?com|b\.?\s?e\b|engineering|degree|diploma|iti|polytechnic|படிக்க|மாணவ|கல்லூரி/.test(t)) p.occupation = 'student';
  else if (/home.?maker|housewife|இல்லத்தரசி/.test(t)) p.occupation = 'homemaker';
  else if (/self.?employ|business|shop|tailor|driver|job|working|சுயதொழில்|கடை/.test(t)) p.occupation = 'self_employed';

  if (/(?:govt|government)\s*(?:aided\s*)?school|அரசுப்?\s*பள்ளி/.test(t)) p.govtSchool = 'yes';
  else if (/private school|தனியார் பள்ளி/.test(t)) p.govtSchool = 'no';

  const lakh = t.match(/(\d+(?:\.\d+)?)\s*(?:lakhs?|lac|l\b|லட்சம்)/);
  const month = t.match(/(?:₹|rs\.?\s*)?(\d{3,6})\s*(?:rupees|rs|₹)?\s*(?:per|a|\/)?\s*(?:month|மாதம்|மாசம்)/);
  if (lakh) { const v = +lakh[1] * 100000; p.income = [v, v]; }
  else if (month) { const v = +month[1] * 12; p.income = [v, v]; }

  for (const [d, re] of Object.entries(TN_DISTRICTS)) if (re.test(text)) { p.district = d; break; }
  if (!p.district) p.district = ALL_DISTRICTS.find(d => t.includes(d.toLowerCase()));
  if (!p.district) delete p.district;
  return p;
}
