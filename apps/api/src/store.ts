// Tiny JSON-file store for usage stats and feedback (swap for MongoDB later).
// Privacy: visitors are random browser IDs with only a district — no names, phones or Aadhaar.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { schemes } from '../../web/src/constants/schemes';
import { TN_DISTRICTS } from '../../web/src/constants/districts';

const FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'store.json');

export type EventName = 'visit' | 'chat' | 'eligibility' | 'explain';
export type FeedbackType = 'problem' | 'missing_scheme' | 'suggestion' | 'other';
interface Visitor { district?: string; first: string; last: string }
interface Feedback { id: string; type: FeedbackType; message: string; district?: string; page?: string; at: string; status: 'open' | 'resolved' }
interface Data { since: string; visitors: Record<string, Visitor>; events: Record<EventName, number>; daily: Record<string, string[]>; schemeViews: Record<string, number>; feedback: Feedback[] }

const empty = (): Data => ({ since: new Date().toISOString(), visitors: {}, events: { visit: 0, chat: 0, eligibility: 0, explain: 0 }, daily: {}, schemeViews: {}, feedback: [] });
let db: Data = existsSync(FILE) ? { ...empty(), ...JSON.parse(readFileSync(FILE, 'utf8')) } : empty();

let timer: NodeJS.Timeout | undefined;
const save = () => { clearTimeout(timer); timer = setTimeout(() => { mkdirSync(dirname(FILE), { recursive: true }); writeFileSync(FILE, JSON.stringify(db, null, 1)); }, 300); };
const today = () => new Date().toISOString().slice(0, 10);
const validId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{8,64}$/.test(v);
export const cleanDistrict = (d: unknown) => TN_DISTRICTS.find(x => typeof d === 'string' && x.toLowerCase() === d.trim().toLowerCase());

export function track(vid: unknown, event: EventName, opts: { district?: unknown; schemeId?: string } = {}) {
  if (!validId(vid)) return;
  const now = new Date().toISOString();
  const v = (db.visitors[vid] ??= { first: now, last: now });
  v.last = now;
  const d = cleanDistrict(opts.district); if (d) v.district = d;
  db.events[event] = (db.events[event] || 0) + 1;
  const day = (db.daily[today()] ??= []); if (!day.includes(vid)) day.push(vid);
  if (opts.schemeId && schemes.some(s => s.id === opts.schemeId)) db.schemeViews[opts.schemeId] = (db.schemeViews[opts.schemeId] || 0) + 1;
  save();
}

export function addFeedback(body: any): Feedback | string {
  const types: FeedbackType[] = ['problem', 'missing_scheme', 'suggestion', 'other'];
  const message = String(body?.message || '').trim().slice(0, 1500);
  if (!types.includes(body?.type)) return 'Please choose a type.';
  if (message.length < 5) return 'Please write a little more.';
  const f: Feedback = { id: randomUUID().slice(0, 8), type: body.type, message, district: cleanDistrict(body.district), page: String(body.page || '').slice(0, 60) || undefined, at: new Date().toISOString(), status: 'open' };
  db.feedback.unshift(f); save();
  return f;
}

export function resolveFeedback(id: string) { const f = db.feedback.find(x => x.id === id); if (f) { f.status = f.status === 'open' ? 'resolved' : 'open'; save(); } return f; }

export function stats() {
  const vs = Object.values(db.visitors);
  const byDistrict: Record<string, number> = {};
  for (const v of vs) if (v.district) byDistrict[v.district] = (byDistrict[v.district] || 0) + 1;
  const last7 = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10); return { day: d, users: db.daily[d]?.length || 0 }; });
  const byType: Record<string, number> = { problem: 0, missing_scheme: 0, suggestion: 0, other: 0 };
  for (const f of db.feedback) byType[f.type]++;
  return {
    since: db.since,
    totalUsers: vs.length,
    activeToday: db.daily[today()]?.length || 0,
    districtsReached: Object.keys(byDistrict).length,
    unknownDistrict: vs.filter(v => !v.district).length,
    byDistrict: Object.entries(byDistrict).map(([district, users]) => ({ district, users })).sort((a, b) => b.users - a.users),
    last7,
    events: db.events,
    topSchemes: Object.entries(db.schemeViews).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, views]) => { const s = schemes.find(x => x.id === id)!; return { id, title: s.title, tamil: s.tamil, views }; }),
    feedback: { total: db.feedback.length, open: db.feedback.filter(f => f.status === 'open').length, byType, latest: db.feedback.slice(0, 20) },
  };
}
