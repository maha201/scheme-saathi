import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Languages, Mic, RotateCcw, Send, ShieldCheck, Square, Volume2 } from 'lucide-react';
import './chat.css';
import { visitorId } from '../lib/track';

type Lang = 'ta' | 'en';
interface Card { scheme_id: string; name: string; amount: string; status: 'likely' | 'maybe'; reason: string; official_link: string; source_name: string }
interface Msg { role: 'user' | 'bot'; text: string; quickReplies?: { label: string; value: string }[]; schemes?: Card[]; sources?: { title: string; url: string }[]; audio?: string }

const greet = (lang: Lang): Msg => ({ role: 'bot', text: lang === 'ta'
  ? 'வணக்கம்! நான் திட்ட சாத்தி 🙏\nஉங்களைப் பற்றி சொல்லுங்கள் — வயது, வேலை, ஊர். மைக் பட்டனை அழுத்தி தமிழில் பேசலாம்.'
  : 'Hello! I’m Scheme Saathi 🙏\nTell me about yourself — age, work, district. You can also tap the mic and speak.' });

const samples = [
  'எனக்கு 52 வயசு, கணவர் இறந்துட்டாரு, கூலி வேலை, தென்காசி',
  'I’m a girl, 18, studied in a government school, now joining B.Sc in Tamil Nadu',
  'I am a 45 year old farmer in Tirunelveli',
];

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

export default function AskSaathi({ lang, setLang, onOpen }: { lang: Lang; setLang: (l: Lang) => void; onOpen: (id: string) => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([greet(lang)]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState(false);
  const [health, setHealth] = useState<{ claude: boolean; sarvam: boolean } | null>(null);
  const session = useRef(newId());
  const recorder = useRef<MediaRecorder | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { fetch('/api/health').then(r => r.json()).then(setHealth).catch(() => setHealth(null)); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const play = (m: Msg) => {
    if (m.audio) { new Audio(`data:audio/wav;base64,${m.audio}`).play().catch(() => {}); return; }
    // Fallback: the browser's own voice (Tamil voice availability depends on the device).
    const u = new SpeechSynthesisUtterance(m.text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ''));
    u.lang = lang === 'ta' ? 'ta-IN' : 'en-IN'; speechSynthesis.cancel(); speechSynthesis.speak(u);
  };

  async function send(payload: Record<string, unknown>, userText?: string, spoken = false) {
    if (userText) setMsgs(m => [...m, { role: 'user', text: userText }]);
    setBusy(true);
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: session.current, vid: visitorId(), lang, voice: spoken, ...payload }) });
      const d = await r.json();
      if (d.transcript) setMsgs(m => [...m, { role: 'user', text: `🎤 ${d.transcript}` }]);
      const bot: Msg = { role: 'bot', text: d.reply, quickReplies: d.quickReplies, schemes: d.schemes, sources: d.sources, audio: d.audioBase64 };
      setMsgs(m => [...m, bot]);
      if (spoken) play(bot);
    } catch {
      setMsgs(m => [...m, { role: 'bot', text: lang === 'ta' ? 'சர்வருடன் இணைக்க முடியவில்லை. `npm run dev` இயங்குகிறதா?' : 'Could not reach the server. Is `npm run dev` running?' }]);
    } finally { setBusy(false); }
  }

  const submit = (text = input) => {
    if (!text.trim() || busy) return; setInput('');
    const ta = /[஀-௿]/.test(text); if (ta !== (lang === 'ta')) setLang(ta ? 'ta' : 'en');
    send({ text, lang: ta ? 'ta' : 'en' }, text);
  };

  const quick = (q: { label: string; value: string }) => {
    const [kind, a, b] = q.value.split(':');
    if (kind === 'answer') send({ answer: { field: a, key: b } }, q.label);
    else if (kind === 'select') send({ selectSchemeId: a }, q.label);
  };

  async function mic() {
    if (rec) { recorder.current?.stop(); return; }
    if (health?.sarvam && navigator.mediaDevices && window.MediaRecorder) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream); const chunks: Blob[] = [];
      mr.ondataavailable = e => chunks.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach(t => t.stop()); setRec(false);
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        const b64 = await new Promise<string>(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
        send({ audioBase64: b64, mimeType: blob.type }, undefined, true);
      };
      recorder.current = mr; mr.start(); setRec(true);
      return;
    }
    // No Sarvam key: use the browser's speech recognition (Chrome / Edge).
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setMsgs(m => [...m, { role: 'bot', text: 'Voice input needs Chrome/Edge, or a SARVAM_API_KEY on the server.' }]); return; }
    const sr = new SR(); sr.lang = lang === 'ta' ? 'ta-IN' : 'en-IN'; sr.interimResults = false;
    sr.onresult = (e: any) => { const said = e.results[0][0].transcript; send({ text: said }, `🎤 ${said}`, true); };
    sr.onend = () => setRec(false); sr.onerror = () => setRec(false);
    recorder.current = { stop: () => sr.stop() } as any; sr.start(); setRec(true);
  }

  const restart = () => { session.current = newId(); setMsgs([greet(lang)]); };

  return (
    <div className="ss-page">
      <div className="ss-shell">
        <div className="ss-head">
          <span className="ss-avatar">தி</span>
          <div className="ss-head-text">
            <b>திட்ட சாத்தி · Scheme Saathi</b>
            <div className="ss-status">
              <span className="on">{lang === 'ta' ? 'விதி இயந்திரம்' : 'Rules engine'}</span>
              <span className={health?.claude ? 'on' : ''}>{health?.claude ? 'Claude AI' : (lang === 'ta' ? 'அடிப்படை பதில்' : 'Basic answers')}</span>
              <span className={health?.sarvam ? 'on' : ''}>{health?.sarvam ? 'Sarvam voice' : (lang === 'ta' ? 'உலாவி குரல்' : 'Browser voice')}</span>
            </div>
          </div>
          <button className="ss-head-btn" onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')}><Languages size={16} /><span>{lang === 'ta' ? 'English' : 'தமிழ்'}</span></button>
          <button className="ss-head-btn" onClick={restart} title="Start again"><RotateCcw size={16} /></button>
        </div>

        <div className="ss-body">
          {msgs.map((m, i) => (
            <div key={i} className={`ss-row ${m.role === 'user' ? 'ss-me' : ''}`}>
              {m.role === 'bot' && <span className="ss-mini-av">தி</span>}
              <div className="ss-col">
                <div className="ss-bubble">
                  <p>{m.text}</p>
                  {m.role === 'bot' && i > 0 && <button className="ss-listen" onClick={() => play(m)}><Volume2 size={14} /> {lang === 'ta' ? 'கேளுங்கள்' : 'Listen'}</button>}
                  {m.sources && <div className="ss-sources">{m.sources.map(s => <a key={s.url} href={s.url} target="_blank" rel="noreferrer"><ShieldCheck size={14} /> {s.title} <ArrowUpRight size={12} /></a>)}</div>}
                </div>
                {m.schemes && <div className="ss-cards">{m.schemes.map((c, n) => (
                  <div className="ss-card" key={c.scheme_id}>
                    <span className={`ss-badge ${c.status}`}>{c.status === 'likely' ? (lang === 'ta' ? '✅ தகுதி இருக்கலாம்' : '✅ Likely eligible') : (lang === 'ta' ? '❓ சரிபார்க்கவும்' : '❓ Check details')}</span>
                    <b>{n + 1}. {c.name}</b>
                    <span className="ss-amt">{c.amount}</span>
                    <span className="ss-why">{c.reason}</span>
                    <div className="ss-card-actions">
                      <button className="ss-btn" onClick={() => send({ selectSchemeId: c.scheme_id }, `${lang === 'ta' ? 'விளக்கு' : 'Explain'}: ${c.name}`)}>{lang === 'ta' ? 'விளக்கு' : 'Explain'}</button>
                      <button className="ss-btn ghost" onClick={() => onOpen(c.scheme_id)}>{lang === 'ta' ? 'விவரம்' : 'Details'}</button>
                      <a href={c.official_link} target="_blank" rel="noreferrer">{lang === 'ta' ? 'அதிகாரப்பூர்வ தளம்' : 'Official site'} <ArrowUpRight size={12} /></a>
                    </div>
                  </div>))}</div>}
                {m.quickReplies && i === msgs.length - 1 && <div className="ss-chips">{m.quickReplies.map(q => <button className="ss-chip" key={q.value} disabled={busy} onClick={() => quick(q)}>{q.label}</button>)}</div>}
              </div>
            </div>
          ))}
          {busy && <div className="ss-row"><span className="ss-mini-av">தி</span><div className="ss-bubble ss-typing"><i /><i /><i /></div></div>}
          {msgs.length === 1 && <div className="ss-try"><small>{lang === 'ta' ? 'இப்படி முயற்சி செய்யுங்கள்' : 'TRY SAYING'}</small>{samples.map(s => <button key={s} onClick={() => submit(s)}>“{s}”</button>)}</div>}
          <div ref={end} />
        </div>

        <form className="ss-input" onSubmit={e => { e.preventDefault(); submit(); }}>
          <button type="button" className={`ss-round ss-mic ${rec ? 'on' : ''}`} onClick={mic} title="Speak">{rec ? <Square size={18} /> : <Mic size={20} />}</button>
          {rec ? <span className="ss-rec-hint" style={{ flex: 1 }}>{lang === 'ta' ? '🎙 பேசுங்கள்… முடிந்ததும் ■ அழுத்துங்கள்' : '🎙 Listening… tap ■ when done'}</span>
            : <input value={input} onChange={e => setInput(e.target.value)} placeholder={lang === 'ta' ? 'இங்கே டைப் செய்யுங்கள் அல்லது மைக் அழுத்துங்கள்…' : 'Type here, or tap the mic…'} />}
          <button className="ss-round ss-send" disabled={busy || !input.trim()}><Send size={18} /></button>
        </form>
        <p className="ss-note">{lang === 'ta' ? 'இது அரசு சேவை அல்ல — சுயாதீன உதவியாளர். விண்ணப்பிக்கும் முன் அதிகாரப்பூர்வ தளத்தில் உறுதி செய்யுங்கள். ஆதார், வங்கி எண்களை இங்கு பகிர வேண்டாம்.' : 'Independent helper, not a government service. Always confirm on the official website. Never share Aadhaar or bank numbers here.'}</p>
      </div>
    </div>
  );
}
