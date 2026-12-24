/* What a room does, without anything from Cloudflare in it, so it can be tested (tools/tests/rooms.test.js).
   A room passes messages between the players in it. It saves nothing: no names, no positions, no addresses.
   Everything that comes in is rebuilt field by field; nothing a player sends is passed on as it came.

   Players send     {t:'h', n, car, col, look, park, away}   who I am and what I drive (when it changes)
                    {t:'s', p:[ms,lat,lng,hdg,v,steer,mode,floor]}   where I am (up to 12 a second)
   Players get      {t:'you', id, max}  {t:'h', id, …}  {t:'s', id, …}  {t:'bye', id}
   Watchers (multiplayer off, but they want the popup) send nothing and get {t:'on', names} and {t:'join', n}: never a place. */
export const MAX_PLAYERS = 5, MAX_WATCHERS = 20, MAX_BYTES = 700;
const PER_SEC = 16, BURST = 40;

export const CODE = /^[A-HJ-NP-Z2-9]{8}$/;                      /* no I, O, 0 or 1 */
export const okOrigin = (origin, allowed) => !!origin && String(allowed || '').split(',').map(s => s.trim()).filter(Boolean).includes(origin);

const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null;
const color = v => { const n = num(v, 0, 0xffffff); return n === null ? null : Math.round(n); };
export function cleanName(v) {
  const s = String(typeof v === 'string' ? v : '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}<>&"'`\\]/gu, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, 16).join('') || 'Driver';
}
const word = v => typeof v === 'string' && /^[a-z0-9]{1,16}$/i.test(v) ? v : null;
const place = p => { if (!Array.isArray(p) || p.length !== 3) return null; const a = num(p[0], -90, 90), b = num(p[1], -180, 180), h = num(p[2], -1e5, 1e5); return a === null || b === null || h === null ? null : [a, b, h]; };
export function cleanHello(m) {
  const L = m.look && typeof m.look === 'object' ? m.look : {}, h = num(L.h, 1.5, 2);
  return { t: 'h', n: cleanName(m.n), car: typeof m.car === 'string' && /^[a-z0-9]{1,24}$/.test(m.car) ? m.car : 'explorer', col: color(m.col),
    look: { st: word(L.st), beard: word(L.beard), hat: word(L.hat), hatC: color(L.hatC), gl: word(L.gl), fem: L.fem === true, h: h === null ? 1.75 : h, skin: color(L.skin), hair: color(L.hair), top: color(L.top), jeans: color(L.jeans) },
    park: place(m.park), away: m.away === true };
}
export function cleanState(m) {
  const p = m.p; if (!Array.isArray(p) || p.length !== 8) return null;
  const q = [num(p[0], 0, 1e13), num(p[1], -90, 90), num(p[2], -180, 180), num(p[3], -1e5, 1e5), num(p[4], -400, 400), num(p[5], -2, 2), num(p[6], 0, 9), num(p[7], 0, 9)];
  if (q.includes(null)) return null;
  return { t: 's', p: q };
}

/* sockets: a function that returns the room's open sockets. Who somebody is hangs on their socket (it outlives a nap of the server). */
export class RoomCore {
  constructor(sockets, now) { this.sockets = sockets; this.now = now || Date.now; this.rate = new WeakMap(); }
  who(ws) { try { return ws.deserializeAttachment() || null; } catch (e) { return null; } }
  list(role) { return this.sockets().filter(ws => { const a = this.who(ws); return ws.readyState === 1 && a && a.role === role && !a.gone; }); }
  send(ws, o) { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch (e) { /* closed meanwhile */ } }
  tell(list, o, not) { const s = JSON.stringify(o); for (const ws of list) if (ws !== not) this.send(ws, s); }
  names() { return this.list('play').map(ws => this.who(ws)).filter(a => a.h).map(a => a.h.n); }
  /* null: come in; else why not */
  full(role, key) {
    if (role === 'watch') return this.list('watch').length >= MAX_WATCHERS ? 'watchers' : null;
    return this.list('play').filter(ws => this.who(ws).key !== key).length >= MAX_PLAYERS ? 'full' : null; }
  enter(ws, role, key) {
    if (role === 'watch') { ws.serializeAttachment({ role }); this.send(ws, { t: 'on', names: this.names() }); return; }
    const old = this.list('play').find(o => this.who(o).key === key);       /* the same player back after a dropped line: takes their own place */
    if (old) { this.drop(old); try { old.close(4001, 'replaced'); } catch (e) { /* gone already */ } }
    const used = this.list('play').map(o => this.who(o).id); let id = 1; while (used.includes(id)) id++;
    ws.serializeAttachment({ role: 'play', id, key, h: null, back: !!(old && this.who(old).h) });
    this.send(ws, { t: 'you', id, max: MAX_PLAYERS });
    for (const o of this.list('play')) { const a = this.who(o); if (o !== ws && a.h) this.send(ws, Object.assign({ id: a.id }, a.h)); } }
  /* false: too much at once (dropped) */
  allow(ws) { const t = this.now(), r = this.rate.get(ws) || { n: BURST, t, bad: 0 }; r.n = Math.min(BURST, r.n + (t - r.t) / 1000 * PER_SEC); r.t = t; this.rate.set(ws, r);
    if (r.n >= 1) { r.n--; return true; } if (++r.bad > 200) { try { ws.close(4008, 'too much'); } catch (e) { /* closed */ } } return false; }
  message(ws, raw) {
    const a = this.who(ws); if (!a || a.role !== 'play' || a.gone || typeof raw !== 'string' || raw.length > MAX_BYTES || !this.allow(ws)) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    const others = this.list('play').filter(o => o !== ws && this.who(o).h);
    if (m.t === 'h') { const first = !a.h && !a.back; a.h = cleanHello(m); a.back = false; ws.serializeAttachment(a);
      this.tell(this.list('play'), Object.assign({ id: a.id }, a.h), ws);
      if (first) this.tell(this.list('watch'), { t: 'join', n: a.h.n }); }
    else if (m.t === 's' && a.h) { const s = cleanState(m); if (s) this.tell(others, Object.assign({ id: a.id }, s)); } }
  drop(ws) { const a = this.who(ws); if (!a || a.role !== 'play' || a.gone) return; a.gone = true; try { ws.serializeAttachment(a); } catch (e) { /* closed */ }
    this.tell(this.list('play'), { t: 'bye', id: a.id }, ws); }
}
