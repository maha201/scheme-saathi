// Anonymous usage tracking: a random browser ID + (optional) district. Nothing personal.
export function visitorId(): string {
  try {
    let v = localStorage.getItem('ss-vid');
    if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : `v${Date.now()}${Math.random().toString(36).slice(2)}`); localStorage.setItem('ss-vid', v); }
    return v;
  } catch { return 'anonymous-session'; }
}

export function track(event: 'visit' | 'eligibility' | 'explain', extra: { district?: string; schemeId?: string } = {}) {
  fetch('/api/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vid: visitorId(), event, ...extra }) }).catch(() => {});
}
