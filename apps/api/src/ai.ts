import Anthropic from '@anthropic-ai/sdk';
import type { Scheme } from '../../web/src/constants/schemes';
import type { Profile } from '../../web/src/lib/eligibility';

export const hasClaude = () => !!process.env.ANTHROPIC_API_KEY;
export const hasSarvam = () => !!process.env.SARVAM_API_KEY;
const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
let client: Anthropic | null = null;
const claude = () => (client ??= new Anthropic());

async function ask(system: string, user: string, extra: Record<string, unknown> = {}): Promise<string | null> {
  const base = { model: MODEL, max_tokens: 2000, system, messages: [{ role: 'user' as const, content: user }], output_config: { effort: 'low', ...(extra.output_config as object) } };
  try {
    // Server-side refusal fallback is opt-in via beta; if the account rejects it, retry without.
    const res: any = await (claude().beta.messages.create as any)({ ...base, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      .catch((e: any) => { if (e?.status === 400) return (claude().messages.create as any)(base); throw e; });
    if (res.stop_reason === 'refusal') return null;
    return res.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('').trim() || null;
  } catch (e: any) {
    console.error('[claude]', e?.status, e?.message);
    return null;
  }
}

// ---------- Explanation (RAG over the curated scheme record) ----------
export function templateExplain(s: Scheme, lang: 'ta' | 'en'): string {
  const where = s.applyUrl ? 'online portal or the nearest e-Sevai centre' : 'the nearest e-Sevai centre / taluk office';
  return lang === 'ta'
    ? `${s.tamil}\n\n💰 என்ன கிடைக்கும்: ${s.amount}\n\n✅ யார் விண்ணப்பிக்கலாம்: ${s.eligibility.join(' ')}\n\n📄 ஆவணங்கள்: ${s.documents.join(', ')}\n\n📍 எங்கே விண்ணப்பிப்பது: அருகிலுள்ள இ-சேவை மையம் அல்லது கீழே உள்ள அதிகாரப்பூர்வ இணையதளம்.\n\nவிண்ணப்பிக்கும் முன் அதிகாரப்பூர்வ தளத்தில் உறுதி செய்யுங்கள்.`
    : `${s.title}\n\n💰 What you get: ${s.amount}\n\n✅ Who can apply: ${s.eligibility.join(' ')}\n\n📄 Documents: ${s.documents.join(', ')}\n\n📍 Where to apply: ${where}.\n\nPlease confirm on the official website before applying.`;
}

export async function explain(s: Scheme, lang: 'ta' | 'en', question?: string, reasons: string[] = []): Promise<string> {
  if (!hasClaude()) return templateExplain(s, lang);
  const context = JSON.stringify({ name: s.title, tamil_name: s.tamil, benefit: s.amount, description: s.description, eligibility: s.eligibility, documents: s.documents, official_source: s.sourceName, has_online_portal: !!s.applyUrl, rule_check_for_this_user: reasons });
  const system = `You are Scheme Saathi, a friendly helper for people in Tamil Nadu who may not read English well.
Explain ONE government scheme using ONLY the facts in <context>. Never invent amounts, limits, dates or documents; if something is not in the context, say to check the official website or the nearest e-Sevai centre.
Reply in ${lang === 'ta' ? 'simple, spoken-style Tamil (like talking to a village elder; Tamil script, no English sentences)' : 'simple, plain English'}.
Keep it short (under 120 words) with these four lines, each starting with its emoji:
💰 what you get
✅ who can apply
📄 documents to bring
📍 where / how to apply
Do not include URLs (the app shows the official link). Plain text only, no markdown symbols like ** or #.`;
  const user = `<context>${context}</context>\n${question ? `User's question: ${question}` : 'Explain this scheme to the user.'}`;
  return (await ask(system, user)) || templateExplain(s, lang);
}

// ---------- Profile extraction with Claude (refines the regex result) ----------
export async function claudeExtract(text: string): Promise<Partial<Profile>> {
  if (!hasClaude()) return {};
  const schema = { type: 'object', additionalProperties: false, properties: {
    age: { type: ['integer', 'null'] }, gender: { type: ['string', 'null'], enum: ['female', 'male', 'other', null] },
    marital: { type: ['string', 'null'], enum: ['married', 'unmarried', 'widow', 'separated', null] },
    annual_income_rupees: { type: ['integer', 'null'] },
    occupation: { type: ['string', 'null'], enum: ['student', 'farmer', 'daily_wage', 'self_employed', 'homemaker', 'other', null] },
    studied_govt_school: { type: ['boolean', 'null'] },
  }, required: ['age', 'gender', 'marital', 'annual_income_rupees', 'occupation', 'studied_govt_school'] };
  const out = await ask('Extract only facts the user states about themselves (Tamil or English). Use null for anything not stated. A woman whose husband died is a widow.', text,
    { output_config: { format: { type: 'json_schema', schema } } });
  if (!out) return {};
  try {
    const j = JSON.parse(out); const p: Partial<Profile> = {};
    if (j.age) p.age = [j.age, j.age];
    if (j.gender) p.gender = j.gender;
    if (j.marital) p.marital = j.marital;
    if (j.annual_income_rupees != null) p.income = [j.annual_income_rupees, j.annual_income_rupees];
    if (j.occupation) p.occupation = j.occupation;
    if (j.studied_govt_school != null) p.govtSchool = j.studied_govt_school ? 'yes' : 'no';
    return p;
  } catch { return {}; }
}

// ---------- Sarvam speech ----------
export async function sarvamSTT(audioBase64: string, mime: string, lang: 'ta' | 'en'): Promise<string> {
  const fd = new FormData();
  const type = (mime || 'audio/webm').split(';')[0];
  fd.append('file', new Blob([Buffer.from(audioBase64, 'base64')], { type }), `voice.${type.split('/')[1] || 'webm'}`);
  fd.append('model', process.env.SARVAM_STT_MODEL || 'saarika:v2.5');
  fd.append('language_code', lang === 'en' ? 'en-IN' : 'ta-IN');
  const r = await fetch('https://api.sarvam.ai/speech-to-text', { method: 'POST', headers: { 'api-subscription-key': process.env.SARVAM_API_KEY! }, body: fd });
  const j: any = await r.json();
  if (!r.ok) throw new Error(`Sarvam STT ${r.status}: ${JSON.stringify(j)}`);
  return j.transcript || '';
}

export async function sarvamTTS(text: string, lang: 'ta' | 'en'): Promise<string | undefined> {
  const clean = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s+/g, ' ').slice(0, 500);
  const r = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST', headers: { 'api-subscription-key': process.env.SARVAM_API_KEY!, 'content-type': 'application/json' },
    body: JSON.stringify({ text: clean, target_language_code: lang === 'en' ? 'en-IN' : 'ta-IN', speaker: process.env.SARVAM_SPEAKER || 'anushka', model: process.env.SARVAM_TTS_MODEL || 'bulbul:v2' }),
  });
  const j: any = await r.json();
  if (!r.ok) { console.error('[sarvam tts]', r.status, j); return undefined; }
  return j.audios?.[0];
}
