import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { randomUUID } from 'node:crypto';
import { schemes } from '../../web/src/constants/schemes';
import { matchAll, evaluate, nextQuestion, applyAnswer, questionFor, type Profile, type Field } from '../../web/src/lib/eligibility';
import { extractProfile, isTamil } from './extract';
import { explain, claudeExtract, sarvamSTT, sarvamTTS, hasClaude, hasSarvam } from './ai';
import { track, addFeedback, resolveFeedback, stats, type EventName } from './store';

type Lang = 'ta' | 'en';
interface Session { profile: Profile; asked: Field[]; lang: Lang; stage: 'collecting' | 'matched' | 'explaining'; matched: string[]; selected?: string }
const sessions = new Map<string, Session>();
const ids = schemes.map(s => s.id);
const MAX_QUESTIONS = 5;

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || true }));
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true, claude: hasClaude(), sarvam: hasSarvam(), schemes: schemes.length }));
app.get('/api/schemes', (req, res) => {
  const q = String(req.query.q || '').toLowerCase();
  res.json(schemes.filter(s => !q || `${s.title} ${s.tamil} ${s.category}`.toLowerCase().includes(q)));
});
app.get('/api/schemes/:id', (req, res) => {
  const s = schemes.find(x => x.id === req.params.id);
  s ? res.json(s) : res.status(404).json({ error: 'not found' });
});

// ---------- Usage stats + help/feedback ----------
app.post('/api/track', (req, res) => {
  const { vid, event, district, schemeId } = req.body || {};
  if (['visit', 'eligibility', 'explain'].includes(event)) track(vid, event as EventName, { district, schemeId });
  res.json({ ok: true });
});
app.get('/api/stats', (_req, res) => res.json(stats()));
app.post('/api/feedback', (req, res) => {
  const r = addFeedback(req.body);
  typeof r === 'string' ? res.status(400).json({ error: r }) : res.json({ ok: true, id: r.id });
});
app.post('/api/feedback/:id/toggle', (req, res) => { const f = resolveFeedback(req.params.id); f ? res.json(f) : res.status(404).json({ error: 'not found' }); });

const t = (lang: Lang, ta: string, en: string) => (lang === 'ta' ? ta : en);
const card = (id: string, p: Profile, lang: Lang) => {
  const s = schemes.find(x => x.id === id)!; const r = evaluate(id, p);
  return { scheme_id: id, name: lang === 'ta' ? s.tamil : s.title, amount: s.amount, status: r.status,
    reason: r.reasons.filter(x => !x.startsWith('✓')).slice(0, 1)[0] || r.reasons.slice(0, 2).join(' · '), official_link: s.source, source_name: s.sourceName };
};
const sourcesFor = (id: string) => { const s = schemes.find(x => x.id === id)!; return [{ title: s.sourceName, url: s.source }, ...(s.applyUrl && s.applyUrl !== s.source ? [{ title: 'Official application / status portal', url: s.applyUrl }] : [])]; };

app.post('/api/chat', async (req, res) => {
  try {
    const { sessionId = randomUUID(), text: rawText, audioBase64, mimeType, lang: reqLang, answer, selectSchemeId, tts, voice, vid } = req.body || {};
    const s: Session = sessions.get(sessionId) || { profile: {}, asked: [], lang: reqLang || 'ta', stage: 'collecting', matched: [] };
    sessions.set(sessionId, s);
    if (reqLang) s.lang = reqLang;
    let text: string | undefined = rawText;
    let transcript: string | undefined;
    const spoken = !!audioBase64 || !!voice;

    // 1. Voice → text (Sarvam STT)
    if (audioBase64) {
      if (!hasSarvam()) return res.json({ sessionId, stage: s.stage, reply: t(s.lang, 'குரல் சேவை இன்னும் அமைக்கப்படவில்லை. தயவுசெய்து டைப் செய்யுங்கள்.', 'Voice is not configured yet. Please type your message.') });
      transcript = text = await sarvamSTT(audioBase64, mimeType, s.lang);
    }
    if (text && isTamil(text)) s.lang = 'ta';

    const respond = async (body: Record<string, unknown>) => {
      track(vid, s.stage === 'explaining' && s.selected ? 'explain' : 'chat', { district: s.profile.district, schemeId: s.stage === 'explaining' ? s.selected : undefined });
      const out: Record<string, unknown> = { sessionId, stage: s.stage, transcript, profile: s.profile, ...body };
      if ((spoken || tts) && hasSarvam() && typeof body.reply === 'string') out.audioBase64 = await sarvamTTS(body.reply, s.lang);
      res.json(out);
    };

    if (text && /^(restart|reset|start again|மீண்டும்|புதிதாக)/i.test(text.trim())) {
      sessions.delete(sessionId);
      return respond({ reply: t(s.lang, 'சரி, புதிதாகத் தொடங்கலாம். உங்களைப் பற்றி சொல்லுங்கள்.', 'Okay, let’s start again. Tell me about yourself.') });
    }

    // 2. Explain a selected scheme (by button, or by typing its number after matches)
    let pick: string | undefined = selectSchemeId;
    if (!pick && text && s.stage !== 'collecting' && /^\s*[1-9]\s*$/.test(text)) pick = s.matched[+text.trim() - 1];
    const facts = text ? extractProfile(text) : {};
    if (!pick && text && s.selected && Object.keys(facts).length === 0) pick = s.selected; // follow-up question
    if (pick && schemes.some(x => x.id === pick)) {
      s.selected = pick; s.stage = 'explaining';
      const sc = schemes.find(x => x.id === pick)!;
      const reply = await explain(sc, s.lang, selectSchemeId ? undefined : text, evaluate(pick, s.profile).reasons);
      return respond({ reply, sources: sourcesFor(pick), quickReplies: s.matched.filter(id => id !== pick).slice(0, 3).map(id => ({ label: card(id, s.profile, s.lang).name, value: `select:${id}` })) });
    }

    // 3. Update profile from a quick reply or free text
    if (answer?.field && answer?.key) { s.profile = applyAnswer(s.profile, answer.field, answer.key); if (!s.asked.includes(answer.field)) s.asked.push(answer.field); }
    if (text) {
      const refined = await claudeExtract(text);
      s.profile = { ...s.profile, ...facts, ...refined };
      for (const k of Object.keys({ ...facts, ...refined }) as Field[]) if (!s.asked.includes(k)) s.asked.push(k);
    }

    // 4. Ask the next most useful question, or show matches
    const results = matchAll(ids, s.profile).filter(r => r.status !== 'no');
    const likely = results.filter(r => r.status === 'likely').length;
    const next = nextQuestion(ids, s.profile, s.asked);
    const questionsAsked = s.asked.length;
    if (next && likely < 3 && questionsAsked < MAX_QUESTIONS + 3) {
      s.asked.push(next); s.stage = 'collecting';
      const q = questionFor(next);
      const intro = Object.keys(s.profile).length && text ? t(s.lang, 'நன்றி! ', 'Thanks! ') : '';
      return respond({ reply: intro + q[s.lang], quickReplies: q.options.map(o => ({ label: o[s.lang], value: `answer:${next}:${o.key}` })) });
    }

    s.stage = 'matched'; s.matched = results.slice(0, Math.max(5, likely)).map(r => r.id);
    if (!s.matched.length) return respond({ reply: t(s.lang, 'உங்கள் விவரங்களுக்கு பொருந்தும் திட்டம் எங்கள் பட்டியலில் இல்லை. அருகிலுள்ள இ-சேவை மையத்தில் கேளுங்கள்.', 'I could not find a matching scheme in our list. Please ask at your nearest e-Sevai centre.') });
    const reply = t(s.lang,
      `நீங்க ${likely} திட்டங்களுக்கு தகுதி இருக்கலாம் ✅\nஎதைப் பற்றி தெரிஞ்சுக்கணும்? “விளக்கு” அழுத்துங்கள் அல்லது எண்ணை அனுப்புங்கள்.`,
      `You may be eligible for ${likely} scheme${likely === 1 ? '' : 's'} ✅\nTap “Explain” on any card, or send its number.`);
    return respond({ reply, schemes: s.matched.map(id => card(id, s.profile, s.lang)) });
  } catch (e: any) {
    console.error(e);
    res.status(500).json({ reply: 'Sorry, something went wrong. Please try again.', error: e?.message });
  }
});

const port = Number(process.env.PORT || 8787);
app.listen(port, () => console.log(`Scheme Saathi API on http://localhost:${port}  (claude: ${hasClaude()}, sarvam: ${hasSarvam()})`));
