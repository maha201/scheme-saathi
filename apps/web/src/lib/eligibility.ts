// Deterministic eligibility engine. Rules decide; the LLM only explains.
// Profile values are bands (not exact numbers) so the engine answers in three states:
// a condition passes for the whole band, fails for the whole band, or is uncertain.

export type Field = 'age' | 'gender' | 'marital' | 'income' | 'occupation' | 'govtSchool';
export type Range = [number, number];

export interface Profile {
  age?: Range;
  gender?: 'female' | 'male' | 'other';
  marital?: 'married' | 'unmarried' | 'widow' | 'separated';
  income?: Range; // annual family income, ₹
  occupation?: 'student' | 'farmer' | 'daily_wage' | 'self_employed' | 'homemaker' | 'other';
  govtSchool?: 'yes' | 'no';
  district?: string;
}

type Condition =
  | { field: 'age' | 'income'; min?: number; max?: number; why: string }
  | { field: 'gender' | 'marital' | 'occupation' | 'govtSchool'; in: string[]; why: string };

export interface Rule {
  all: Condition[];
  /** Final selection comes from official lists/surveys; never show as "likely". */
  officialListOnly?: string;
  note?: string;
}

export type Status = 'likely' | 'maybe' | 'no';
export interface Result { id: string; status: Status; reasons: string[]; missing: Field[] }

export const rules: Record<string, Rule> = {
  magalir: { all: [
    { field: 'gender', in: ['female'], why: 'For women' },
    { field: 'age', min: 21, why: 'Aged 21 or above' },
    { field: 'income', max: 250000, why: 'Family income up to ₹2.5 lakh' },
  ], note: 'Must be the woman head of the family; other conditions apply.' },
  pudhumai: { all: [
    { field: 'gender', in: ['female'], why: 'For girl students' },
    { field: 'occupation', in: ['student'], why: 'Continuing higher education' },
    { field: 'govtSchool', in: ['yes'], why: 'Studied Classes 6–12 in a government school' },
  ] },
  'tamil-pudhalvan': { all: [
    { field: 'gender', in: ['male'], why: 'For boy students' },
    { field: 'occupation', in: ['student'], why: 'Continuing higher education' },
    { field: 'govtSchool', in: ['yes'], why: 'Studied Classes 6–12 in a government school' },
  ] },
  pmkisan: { all: [{ field: 'occupation', in: ['farmer'], why: 'Landholding farmer family' }] },
  ignoaps: { all: [
    { field: 'age', min: 60, why: 'Aged 60 or above' },
    { field: 'income', max: 99999, why: 'Low-income (BPL) household' },
  ], note: 'BPL status is verified by the Revenue department.' },
  ignwps: { all: [
    { field: 'gender', in: ['female'], why: 'For women' },
    { field: 'marital', in: ['widow'], why: 'Widow' },
    { field: 'age', min: 40, max: 79, why: 'Aged 40–79' },
    { field: 'income', max: 99999, why: 'Low-income (BPL) household' },
  ], note: 'BPL status is verified by the Revenue department.' },
  'tn-widow': { all: [
    { field: 'gender', in: ['female'], why: 'For women' },
    { field: 'marital', in: ['widow'], why: 'Widow' },
    { field: 'income', max: 99999, why: 'Destitute / low income' },
  ], note: 'Destitute status is verified by the Revenue department.' },
  eshram: { all: [
    { field: 'age', min: 16, max: 59, why: 'Aged 16–59' },
    { field: 'occupation', in: ['daily_wage', 'farmer', 'self_employed'], why: 'Unorganised worker' },
  ] },
  pmsby: { all: [{ field: 'age', min: 18, max: 70, why: 'Aged 18–70 with a bank account' }] },
  cmchis: { all: [{ field: 'income', max: 120000, why: 'Family income up to ₹1.2 lakh' }] },
  ayushman: { all: [], officialListOnly: 'Eligibility is checked against official beneficiary records.' },
  'kanavu-illam': { all: [], officialListOnly: 'Beneficiaries are selected from the government hut survey.' },
  'pmay-g': { all: [{ field: 'income', max: 250000, why: 'Low-income rural household' }], officialListOnly: 'Selection is from official Awaas+ lists.' },
  'pmay-u2': { all: [], officialListOnly: 'Use the official PMAY-U eligibility check.' },
  uzhavan: { all: [{ field: 'occupation', in: ['farmer'], why: 'For farmers' }] },
};

function checkRange(band: Range, min = -Infinity, max = Infinity): 'pass' | 'fail' | 'partial' {
  const [lo, hi] = band;
  if (lo >= min && hi <= max) return 'pass';
  if (hi < min || lo > max) return 'fail';
  return 'partial';
}

export function evaluate(id: string, p: Profile): Result {
  const rule = rules[id];
  if (!rule) return { id, status: 'maybe', reasons: ['No rules recorded yet — check the official site.'], missing: [] };
  const reasons: string[] = [];
  const missing: Field[] = [];
  let failed = false, partial = false;
  for (const c of rule.all) {
    const v = p[c.field];
    if (v === undefined) { missing.push(c.field); continue; }
    const r = 'in' in c ? (c.in.includes(v as string) ? 'pass' : 'fail') : checkRange(v as Range, c.min, c.max);
    if (r === 'fail') { failed = true; reasons.push(`✗ ${c.why}`); }
    else if (r === 'partial') { partial = true; reasons.push(`? ${c.why}`); }
    else reasons.push(`✓ ${c.why}`);
  }
  // A failed condition always wins over missing info.
  if (failed) return { id, status: 'no', reasons, missing };
  if (rule.officialListOnly) reasons.push(rule.officialListOnly);
  if (rule.note) reasons.push(rule.note);
  const status: Status = missing.length || partial || rule.officialListOnly || rule.all.length === 0 ? 'maybe' : 'likely';
  return { id, status, reasons, missing };
}

export function matchAll(ids: string[], p: Profile): Result[] {
  const order = { likely: 0, maybe: 1, no: 2 };
  return ids.map(id => evaluate(id, p))
    .sort((a, b) => order[a.status] - order[b.status] || a.missing.length - b.missing.length);
}

/** Greedy: the missing field shared by the most still-possible schemes. */
export function nextQuestion(ids: string[], p: Profile, skip: Field[] = []): Field | undefined {
  const count = new Map<Field, number>();
  for (const r of matchAll(ids, p)) {
    if (r.status === 'no') continue;
    for (const f of r.missing) if (!skip.includes(f)) count.set(f, (count.get(f) || 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

// ---------- Questions and answer options (shared by the wizard and the chat) ----------

export interface Option { key: string; en: string; ta: string; value: Profile[Field] }
export interface Question { field: Field; en: string; ta: string; options: Option[] }

export const questions: Question[] = [
  { field: 'age', en: 'Which age group are you in?', ta: 'உங்கள் வயது எந்த பிரிவில்?', options: [
    { key: 'u18', en: 'Under 18', ta: '18-க்கு கீழ்', value: [0, 17] },
    { key: '18-25', en: '18–25', ta: '18–25', value: [18, 25] },
    { key: '26-39', en: '26–39', ta: '26–39', value: [26, 39] },
    { key: '40-59', en: '40–59', ta: '40–59', value: [40, 59] },
    { key: '60+', en: '60 and above', ta: '60 மற்றும் மேல்', value: [60, 110] },
  ] },
  { field: 'gender', en: 'Are you…', ta: 'நீங்கள்…', options: [
    { key: 'female', en: 'Woman', ta: 'பெண்', value: 'female' },
    { key: 'male', en: 'Man', ta: 'ஆண்', value: 'male' },
    { key: 'other', en: 'Other', ta: 'மற்றவை', value: 'other' },
  ] },
  { field: 'marital', en: 'What is your marital status?', ta: 'உங்கள் திருமண நிலை?', options: [
    { key: 'married', en: 'Married', ta: 'திருமணமானவர்', value: 'married' },
    { key: 'unmarried', en: 'Unmarried', ta: 'திருமணமாகாதவர்', value: 'unmarried' },
    { key: 'widow', en: 'Widow / widower', ta: 'கணவர்/மனைவி இறந்தவர்', value: 'widow' },
    { key: 'separated', en: 'Separated / divorced', ta: 'பிரிந்து வாழ்பவர்', value: 'separated' },
  ] },
  { field: 'income', en: 'Roughly, what is your family’s yearly income?', ta: 'உங்க குடும்ப வருமானம் வருஷத்துக்கு எவ்வளவு இருக்கும்?', options: [
    { key: 'lt1', en: '< ₹1 lakh', ta: '< ₹1 லட்சம்', value: [0, 99999] },
    { key: '1-2.5', en: '₹1–2.5 lakh', ta: '₹1–2.5 லட்சம்', value: [100000, 250000] },
    { key: 'gt2.5', en: '> ₹2.5 lakh', ta: '> ₹2.5 லட்சம்', value: [250001, 1e9] },
  ] },
  { field: 'occupation', en: 'What best describes you?', ta: 'நீங்கள் என்ன வேலை செய்கிறீர்கள்?', options: [
    { key: 'student', en: 'Student', ta: 'மாணவர்', value: 'student' },
    { key: 'farmer', en: 'Farmer', ta: 'விவசாயி', value: 'farmer' },
    { key: 'daily_wage', en: 'Daily wage / labourer', ta: 'கூலி வேலை', value: 'daily_wage' },
    { key: 'self_employed', en: 'Working / self-employed', ta: 'சுயதொழில் / வேலை', value: 'self_employed' },
    { key: 'homemaker', en: 'Homemaker', ta: 'இல்லத்தரசி', value: 'homemaker' },
    { key: 'other', en: 'Other', ta: 'மற்றவை', value: 'other' },
  ] },
  { field: 'govtSchool', en: 'Did you study Classes 6–12 in a government school?', ta: '6 முதல் 12 வரை அரசுப் பள்ளியில் படித்தீர்களா?', options: [
    { key: 'yes', en: 'Yes', ta: 'ஆம்', value: 'yes' },
    { key: 'no', en: 'No', ta: 'இல்லை', value: 'no' },
  ] },
];

export const questionFor = (f: Field) => questions.find(q => q.field === f)!;

export function applyAnswer(p: Profile, field: Field, key: string): Profile {
  const opt = questionFor(field).options.find(o => o.key === key);
  return opt ? { ...p, [field]: opt.value } : p;
}
