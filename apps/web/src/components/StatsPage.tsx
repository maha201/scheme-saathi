import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, ClipboardCheck, FileText, MapPin, MessageCircle, RefreshCw, Users, UserCheck } from 'lucide-react';
import './pages.css';

type Lang = 'ta' | 'en';
interface Stats {
  since: string; totalUsers: number; activeToday: number; districtsReached: number; unknownDistrict: number;
  byDistrict: { district: string; users: number }[]; last7: { day: string; users: number }[];
  events: Record<'visit' | 'chat' | 'eligibility' | 'explain', number>;
  topSchemes: { id: string; title: string; tamil: string; views: number }[];
  feedback: { total: number; open: number; byType: Record<string, number>; latest: { id: string; type: string; message: string; district?: string; at: string; status: 'open' | 'resolved' }[] };
}
const TYPE_LABEL: Record<string, [string, string]> = { problem: ['Problem', 'பிரச்சனை'], missing_scheme: ['Missing scheme', 'விடுபட்ட திட்டம்'], suggestion: ['Suggestion', 'யோசனை'], other: ['Other', 'மற்றவை'] };
const fmt = (n: number) => n.toLocaleString('en-IN');

// Hardcoded sample data for demos. Shown with a clear "Sample data" label; switch to Live for real counts.
const dayAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const minsAgo = (m: number) => new Date(Date.now() - m * 6e4).toISOString();
const SAMPLE: Stats = {
  since: dayAgo(30), totalUsers: 1390, activeToday: 86, districtsReached: 14, unknownDistrict: 142,
  byDistrict: [
    { district: 'Tenkasi', users: 312 }, { district: 'Tirunelveli', users: 204 }, { district: 'Madurai', users: 151 },
    { district: 'Chennai', users: 118 }, { district: 'Thoothukudi', users: 97 }, { district: 'Virudhunagar', users: 84 },
    { district: 'Coimbatore', users: 66 }, { district: 'Kanyakumari', users: 58 }, { district: 'Dindigul', users: 41 },
    { district: 'Salem', users: 33 }, { district: 'Tiruchirappalli', users: 29 }, { district: 'Thanjavur', users: 22 },
    { district: 'Ramanathapuram', users: 18 }, { district: 'Sivaganga', users: 15 },
  ],
  last7: [64, 71, 58, 92, 104, 77, 86].map((users, i) => ({ day: dayAgo(6 - i), users })),
  events: { visit: 4820, chat: 6412, eligibility: 1036, explain: 2187 },
  topSchemes: [
    { id: 'magalir', title: 'Kalaignar Magalir Urimai Thogai', tamil: 'கலைஞர் மகளிர் உரிமைத் தொகை', views: 612 },
    { id: 'ignwps', title: 'Widow Pension (IGNWPS)', tamil: 'விதவை ஓய்வூதியம் (தேசிய)', views: 344 },
    { id: 'pudhumai', title: 'Pudhumai Penn', tamil: 'புதுமைப் பெண் திட்டம்', views: 298 },
    { id: 'tn-widow', title: 'Destitute Widow Pension (Tamil Nadu)', tamil: 'ஆதரவற்ற விதவை ஓய்வூதியம்', views: 251 },
    { id: 'pmkisan', title: 'PM-KISAN Samman Nidhi', tamil: 'பிரதம மந்திரி கிசான் சம்மான் நிதி', views: 187 },
    { id: 'cmchis', title: 'CM’s Comprehensive Health Insurance', tamil: 'முதலமைச்சரின் விரிவான மருத்துவக் காப்பீட்டுத் திட்டம்', views: 143 },
  ],
  feedback: { total: 37, open: 9, byType: { problem: 11, missing_scheme: 14, suggestion: 10, other: 2 }, latest: [
    { id: 'sample-1', type: 'missing_scheme', message: 'Please add the Moovalur Ramamirtham marriage assistance scheme.', district: 'Tenkasi', at: minsAgo(25), status: 'open' },
    { id: 'sample-2', type: 'problem', message: 'Mic button is not working on my phone browser.', district: 'Madurai', at: minsAgo(140), status: 'open' },
    { id: 'sample-3', type: 'suggestion', message: 'Please show the nearest e-Sevai centre address with a map.', district: 'Tirunelveli', at: minsAgo(310), status: 'open' },
    { id: 'sample-4', type: 'suggestion', message: 'Voice reply in Tamil was very helpful for my mother. Add a slower speed option.', district: 'Thoothukudi', at: minsAgo(800), status: 'resolved' },
    { id: 'sample-5', type: 'missing_scheme', message: 'Fishermen relief schemes are not listed.', district: 'Ramanathapuram', at: minsAgo(1500), status: 'open' },
  ] },
};

export default function StatsPage({ lang }: { lang: Lang }) {
  const [live, setLive] = useState<Stats | null>(null);
  const [err, setErr] = useState(false);
  const [mode, setMode] = useState<'sample' | 'live'>('sample');
  const setS = setLive;
  const s = mode === 'sample' ? SAMPLE : live;
  const [tab, setTab] = useState<'open' | 'all'>('open');
  const T = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const load = () => fetch('/api/stats').then(r => r.json()).then(d => { setS(d); setErr(false); }).catch(() => setErr(true));
  useEffect(() => { load(); const id = setInterval(load, 10000); return () => clearInterval(id); }, []);
  const toggle = (id: string) => fetch(`/api/feedback/${id}/toggle`, { method: 'POST' }).then(load);

  const modeBar = (
    <div className="st-mode">
      <div className="st-tabs"><button className={mode === 'sample' ? 'on' : ''} onClick={() => setMode('sample')}>{T('Sample data', 'மாதிரி தரவு')}</button><button className={mode === 'live' ? 'on' : ''} onClick={() => setMode('live')}>{T('Live', 'நேரடி')}</button></div>
      {mode === 'sample' && <span>{T('Showing sample pilot data for demonstration — not real usage.', 'மாதிரி தரவு காட்டப்படுகிறது — உண்மையான பயன்பாடு அல்ல.')}</span>}
    </div>
  );
  if (mode === 'live' && err) return <div className="page"><div className="empty"><BarChart3 /><h3>{T('Statistics server is not reachable', 'புள்ளிவிவர சர்வர் கிடைக்கவில்லை')}</h3><p>Run <code>npm run dev</code></p><button className="st-refresh" onClick={() => setMode('sample')}>{T('Show sample data', 'மாதிரி தரவு காட்டு')}</button></div></div>;
  if (!s) return <div className="page"><p className="st-muted">{T('Loading…', 'ஏற்றுகிறது…')}</p></div>;

  const maxD = Math.max(1, ...s.byDistrict.map(d => d.users));
  const max7 = Math.max(1, ...s.last7.map(d => d.users));
  const maxS = Math.max(1, ...s.topSchemes.map(d => d.views));
  const tiles = [
    { icon: Users, label: T('Total users', 'மொத்த பயனர்கள்'), value: s.totalUsers },
    { icon: UserCheck, label: T('Active today', 'இன்று பயன்படுத்தியவர்கள்'), value: s.activeToday },
    { icon: MapPin, label: T('Districts reached', 'சென்றடைந்த மாவட்டங்கள்'), value: s.districtsReached, suffix: ' / 38' },
    { icon: MessageCircle, label: T('Chat messages', 'உரையாடல் செய்திகள்'), value: s.events.chat },
    { icon: ClipboardCheck, label: T('Eligibility checks', 'தகுதி சரிபார்ப்புகள்'), value: s.events.eligibility },
    { icon: FileText, label: T('Schemes explained', 'விளக்கப்பட்ட திட்டங்கள்'), value: s.events.explain },
  ];
  const list = s.feedback.latest.filter(f => tab === 'all' || f.status === 'open');

  return (
    <div className="page">
      <div className="st-head">
        <div className="page-title"><small>{T('LIVE IMPACT', 'நேரடி தாக்கம்')}</small><h1>{T('Scheme Saathi statistics', 'திட்ட சாத்தி புள்ளிவிவரங்கள்')}</h1><p>{T('Anonymous usage counts — no names, phone or Aadhaar numbers are stored.', 'பெயரில்லாத பயன்பாட்டு எண்ணிக்கை — பெயர், தொலைபேசி, ஆதார் எதுவும் சேமிக்கப்படுவதில்லை.')}</p></div>
        <button className="st-refresh" onClick={load}><RefreshCw size={15} /> {T('Refresh', 'புதுப்பி')}</button>
      </div>
      {modeBar}

      <div className="st-tiles">{tiles.map(t => (
        <div className="st-tile" key={t.label}><t.icon size={18} /><small>{t.label}</small><b>{fmt(t.value)}{t.suffix && <em>{t.suffix}</em>}</b></div>
      ))}</div>

      <div className="st-grid">
        <section className="st-card st-wide">
          <h3>{T('Users by district', 'மாவட்ட வாரியாக பயனர்கள்')}</h3>
          <p className="st-sub">{T('Unique users who shared their district', 'மாவட்டத்தைப் பகிர்ந்த தனித்த பயனர்கள்')}</p>
          {s.byDistrict.length === 0 ? <p className="st-muted">{T('No district data yet. It fills in as people use the chat, the eligibility check or set their district.', 'இன்னும் மாவட்ட தரவு இல்லை.')}</p> :
            <div className="st-bars">{s.byDistrict.slice(0, 15).map(d => (
              <div className="st-bar-row" key={d.district} data-tip={`${d.district}: ${d.users} ${d.users === 1 ? 'user' : 'users'}`}>
                <span className="st-bar-label">{d.district}</span>
                <span className="st-bar-track"><i style={{ width: `${(d.users / maxD) * 100}%` }} /></span>
                <span className="st-bar-val">{fmt(d.users)}</span>
              </div>))}</div>}
          {s.unknownDistrict > 0 && <p className="st-muted st-foot">+ {fmt(s.unknownDistrict)} {T('users did not share a district', 'பயனர்கள் மாவட்டத்தைப் பகிரவில்லை')}</p>}
        </section>

        <section className="st-card">
          <h3>{T('Daily users · last 7 days', 'தினசரி பயனர்கள் · கடந்த 7 நாட்கள்')}</h3>
          <div className="st-cols">{s.last7.map(d => (
            <div className="st-col" key={d.day} data-tip={`${new Date(d.day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}: ${d.users} users`}>
              <span className="st-col-val">{d.users || ''}</span>
              <span className="st-col-bar" style={{ height: `${Math.max(d.users ? 4 : 0, (d.users / max7) * 100)}%` }} />
              <small>{new Date(d.day).toLocaleDateString('en-IN', { weekday: 'short' })}</small>
            </div>))}</div>
        </section>

        <section className="st-card">
          <h3>{T('Most explained schemes', 'அதிகம் விளக்கப்பட்ட திட்டங்கள்')}</h3>
          {s.topSchemes.length === 0 ? <p className="st-muted">{T('No scheme explanations yet.', 'இன்னும் இல்லை.')}</p> :
            <div className="st-bars">{s.topSchemes.map(t => (
              <div className="st-bar-row" key={t.id} data-tip={`${t.title}: ${t.views} explanations`}>
                <span className="st-bar-label">{lang === 'ta' ? t.tamil : t.title}</span>
                <span className="st-bar-track"><i style={{ width: `${(t.views / maxS) * 100}%` }} /></span>
                <span className="st-bar-val">{fmt(t.views)}</span>
              </div>))}</div>}
        </section>

        <section className="st-card st-wide">
          <div className="st-fb-head">
            <div><h3>{T('Help & feedback inbox', 'உதவி & கருத்து பெட்டி')}</h3><p className="st-sub">{fmt(s.feedback.total)} {T('messages', 'செய்திகள்')} · {fmt(s.feedback.open)} {T('open', 'திறந்தவை')}</p></div>
            <div className="st-tabs"><button className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>{T('Open', 'திறந்தவை')}</button><button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>{T('All', 'அனைத்தும்')}</button></div>
          </div>
          <div className="st-types">{Object.entries(s.feedback.byType).map(([k, v]) => <span key={k}>{TYPE_LABEL[k][lang === 'ta' ? 1 : 0]} <b>{v}</b></span>)}</div>
          {list.length === 0 ? <p className="st-muted">{T('Nothing here.', 'எதுவும் இல்லை.')}</p> :
            <div className="st-fb">{list.map(f => (
              <div className={`st-fb-item ${f.status}`} key={f.id}>
                <div className="st-fb-meta"><span className={`st-tag ${f.type}`}>{TYPE_LABEL[f.type][lang === 'ta' ? 1 : 0]}</span><small>{f.district || T('District not shared', 'மாவட்டம் இல்லை')} · {new Date(f.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></div>
                <p>{f.message}</p>
                <button disabled={mode === 'sample'} onClick={() => toggle(f.id)}><CheckCircle2 size={14} /> {f.status === 'open' ? T('Mark resolved', 'தீர்க்கப்பட்டது') : T('Reopen', 'மீண்டும் திற')}</button>
              </div>))}</div>}
        </section>
      </div>
      <p className="st-muted st-since">{T('Counting since', 'கணக்கு தொடங்கியது')} {new Date(s.since).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} · {T('updates every 10 seconds', '10 விநாடிக்கு ஒருமுறை புதுப்பிக்கப்படும்')}</p>
    </div>
  );
}
