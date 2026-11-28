import { useState } from 'react';
import { AlertTriangle, ArrowUpRight, CheckCircle2, ChevronDown, Lightbulb, MessageSquare, Phone, SearchX, Send, ShieldCheck } from 'lucide-react';
import { TN_DISTRICTS } from '../constants/districts';
import './pages.css';

type Lang = 'ta' | 'en';
const TYPES = [
  { key: 'problem', icon: AlertTriangle, en: 'Something is not working', ta: 'ஏதோ வேலை செய்யவில்லை', hintEn: 'e.g. the mic does not work, a page is blank, a link is broken', hintTa: 'உ.தா. மைக் வேலை செய்யவில்லை, பக்கம் திறக்கவில்லை, இணைப்பு தவறு' },
  { key: 'missing_scheme', icon: SearchX, en: 'A scheme is missing or wrong', ta: 'திட்டம் இல்லை / தவறாக உள்ளது', hintEn: 'Tell us the scheme name and, if you know, the official link', hintTa: 'திட்டத்தின் பெயர், தெரிந்தால் அதிகாரப்பூர்வ இணைப்பு' },
  { key: 'suggestion', icon: Lightbulb, en: 'I have a suggestion', ta: 'என்னிடம் ஒரு யோசனை உள்ளது', hintEn: 'What would make Scheme Saathi more useful for you?', hintTa: 'திட்ட சாத்தி மேலும் பயனுள்ளதாக இருக்க என்ன செய்யலாம்?' },
  { key: 'other', icon: MessageSquare, en: 'Something else', ta: 'வேறு ஏதாவது', hintEn: 'Write anything you want us to know', hintTa: 'எதுவாக இருந்தாலும் எழுதுங்கள்' },
] as const;

const FAQ = [
  { en: ['Is Scheme Saathi a government website?', 'No. It is an independent helper that guides you to official government websites and e-Sevai centres. It never collects applications or money.'],
    ta: ['இது அரசு இணையதளமா?', 'இல்லை. இது ஒரு சுயாதீன உதவியாளர். அதிகாரப்பூர்வ அரசு தளங்களுக்கும் இ-சேவை மையங்களுக்கும் வழிகாட்டும். விண்ணப்பங்களையோ பணத்தையோ பெறாது.'] },
  { en: ['How does it decide which schemes I can get?', 'It uses fixed eligibility rules taken from official criteria (age, income, occupation and so on). AI is only used to explain a scheme in simple words. The final decision is always made by the government office.'],
    ta: ['எந்த திட்டம் கிடைக்கும் என்று எப்படி முடிவு செய்கிறது?', 'அதிகாரப்பூர்வ விதிகளின் அடிப்படையில் (வயது, வருமானம், வேலை…) முடிவு செய்கிறது. AI திட்டத்தை எளிமையாக விளக்க மட்டுமே பயன்படுகிறது. இறுதி முடிவு அரசு அலுவலகத்திடம்.'] },
  { en: ['Is my information safe?', 'We never ask for Aadhaar, bank or phone numbers. Your answers are used only to find schemes. For statistics we keep only an anonymous count and your district.'],
    ta: ['என் தகவல் பாதுகாப்பாக உள்ளதா?', 'ஆதார், வங்கி, தொலைபேசி எண்களை நாங்கள் கேட்பதில்லை. புள்ளிவிவரத்துக்காக பெயரில்லாத எண்ணிக்கையும் மாவட்டமும் மட்டுமே சேமிக்கப்படும்.'] },
  { en: ['Someone asked me to pay money or share an OTP for a scheme.', 'Do not pay or share OTPs. Government schemes never ask for payment or OTPs over phone or WhatsApp. Apply only at official websites or e-Sevai centres.'],
    ta: ['திட்டத்துக்காக யாரோ பணம் / OTP கேட்கிறார்கள்.', 'பணம் கொடுக்கவோ OTP பகிரவோ வேண்டாம். அரசு திட்டங்கள் தொலைபேசி அல்லது WhatsApp மூலம் பணம்/OTP கேட்பதில்லை.'] },
  { en: ['The voice / mic is not working.', 'Allow microphone permission in your browser, and use Chrome or Edge. You can always type your message instead.'],
    ta: ['மைக் வேலை செய்யவில்லை.', 'உலாவியில் மைக் அனுமதியை அனுமதியுங்கள்; Chrome அல்லது Edge பயன்படுத்துங்கள். டைப் செய்தும் கேட்கலாம்.'] },
];

export default function HelpPage({ lang, onGo }: { lang: Lang; onGo: (p: string) => void }) {
  const [type, setType] = useState<string>('');
  const [message, setMessage] = useState('');
  const [district, setDistrict] = useState(() => { try { return localStorage.getItem('ss-district') || ''; } catch { return ''; } });
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<number | null>(0);
  const T = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const current = TYPES.find(t => t.key === type);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setState('sending'); setErr('');
    try {
      const r = await fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, message, district, page: 'help' }) });
      const d = await r.json();
      if (!r.ok) { setErr(d.error || 'Error'); setState('error'); return; }
      setState('done'); setMessage(''); setType('');
    } catch { setErr(T('Could not reach the server. Please try again.', 'சர்வருடன் இணைக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.')); setState('error'); }
  }

  return (
    <div className="page">
      <div className="page-title"><small>{T('WE ARE HERE TO HELP', 'உதவ நாங்கள் இருக்கிறோம்')}</small><h1>{T('Help & feedback', 'உதவி & கருத்து')}</h1><p>{T('Report a problem, tell us about a missing scheme, or share an idea. We read every message.', 'பிரச்சனை, விடுபட்ட திட்டம், அல்லது யோசனை — எதுவாக இருந்தாலும் சொல்லுங்கள். ஒவ்வொரு செய்தியையும் படிக்கிறோம்.')}</p></div>

      <div className="hp-grid">
        <form className="hp-card" onSubmit={submit}>
          {state === 'done' ? (
            <div className="hp-done"><CheckCircle2 size={40} /><h3>{T('Thank you! We received your message.', 'நன்றி! உங்கள் செய்தி கிடைத்தது.')}</h3><p>{T('Your feedback helps us improve Scheme Saathi for everyone.', 'உங்கள் கருத்து அனைவருக்கும் உதவும்.')}</p><button type="button" className="primary" onClick={() => setState('idle')}>{T('Send another', 'மற்றொன்று அனுப்பு')}</button></div>
          ) : (<>
            <h3>{T('What would you like to tell us?', 'எதைப் பற்றி சொல்ல விரும்புகிறீர்கள்?')}</h3>
            <div className="hp-types">{TYPES.map(t => (
              <button type="button" key={t.key} className={type === t.key ? 'on' : ''} onClick={() => setType(t.key)}><t.icon size={20} /><span>{t[lang]}</span></button>
            ))}</div>
            <label className="hp-label">{T('Your message', 'உங்கள் செய்தி')}
              <textarea value={message} onChange={e => setMessage(e.target.value)} rows={5} maxLength={1500} placeholder={current ? (lang === 'ta' ? current.hintTa : current.hintEn) : T('Choose a type above, then write here…', 'மேலே ஒரு வகையைத் தேர்ந்தெடுத்து, இங்கே எழுதுங்கள்…')} />
            </label>
            <label className="hp-label">{T('Your district (optional)', 'உங்கள் மாவட்டம் (விருப்பம்)')}
              <select value={district} onChange={e => setDistrict(e.target.value)}><option value="">{T('Prefer not to say', 'சொல்ல விரும்பவில்லை')}</option>{TN_DISTRICTS.map(d => <option key={d}>{d}</option>)}</select>
            </label>
            <p className="hp-privacy"><ShieldCheck size={14} /> {T('Please don’t include Aadhaar, bank or phone numbers.', 'ஆதார், வங்கி, தொலைபேசி எண்களை சேர்க்க வேண்டாம்.')}</p>
            {state === 'error' && <p className="hp-error">{err}</p>}
            <button className="primary" disabled={!type || message.trim().length < 5 || state === 'sending'}>{state === 'sending' ? T('Sending…', 'அனுப்புகிறது…') : T('Send feedback', 'அனுப்பு')} <Send size={16} /></button>
          </>)}
        </form>

        <div className="hp-side">
          <div className="hp-card">
            <h3>{T('Need help right now?', 'இப்போதே உதவி வேண்டுமா?')}</h3>
            <a className="hp-contact" href="tel:18004256000"><Phone size={18} /><span><b>1800-425-6000</b><small>{T('TN e-Sevai helpline (toll-free)', 'தமிழ்நாடு இ-சேவை உதவி எண் (இலவசம்)')}</small></span></a>
            <a className="hp-contact" href="https://tnesevai.tn.gov.in/" target="_blank" rel="noreferrer"><ArrowUpRight size={18} /><span><b>tnesevai.tn.gov.in</b><small>{T('Official e-Sevai portal', 'அதிகாரப்பூர்வ இ-சேவை தளம்')}</small></span></a>
            <button className="hp-contact" onClick={() => onGo('/ask')}><MessageSquare size={18} /><span><b>{T('Ask Saathi', 'சாத்தியிடம் கேளுங்கள்')}</b><small>{T('Chat in Tamil or English', 'தமிழ் அல்லது ஆங்கிலத்தில் பேசுங்கள்')}</small></span></button>
          </div>
          <div className="hp-card hp-warn"><AlertTriangle size={18} /><p>{T('Government schemes never ask for payment or OTPs on phone or WhatsApp.', 'அரசு திட்டங்கள் தொலைபேசி / WhatsApp-ல் பணம் அல்லது OTP கேட்காது.')}</p></div>
        </div>
      </div>

      <h2 className="hp-h2">{T('Common questions', 'அடிக்கடி கேட்கப்படும் கேள்விகள்')}</h2>
      <div className="hp-faq">{FAQ.map((f, i) => (
        <div key={i} className={`hp-q ${open === i ? 'open' : ''}`}>
          <button onClick={() => setOpen(open === i ? null : i)}>{f[lang][0]}<ChevronDown size={18} /></button>
          {open === i && <p>{f[lang][1]}</p>}
        </div>))}</div>
    </div>
  );
}
