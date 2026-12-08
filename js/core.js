/* Mission: Us — state, message protocol, stats, balance & achievements. */
'use strict';

const APP_VERSION = '1.1.0';
const STORE_KEY = 'msq.v2';
const OLD_STORE_KEY = 'msq.v1';
const CODE_PREFIX = 'MSQ1.';          // link format is unchanged (messages carry their own "v")
const PEOPLE = ['harry', 'sam'];
const other = p => (p === 'harry' ? 'sam' : 'harry');

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function now() { return Date.now(); }

function defaultState() {
  return {
    v: 2, me: null, pair: null, linked: false, pairSent: false,
    names: { harry: 'Harry', sam: 'Sam' },
    settings: { theme: 'auto', trust: false, spicy: false, period: 'week' },
    missions: {},          // id -> instance (shared view of every mission, either direction)
    custom: [],            // custom mission templates I wrote: {id,title,desc,cat,diff,pts,rep,rm,for}
    rewardsCustom: [],     // custom rewards: {id,emoji,title,desc,cost,for,by}
    redeemed: [],          // {id,by,title,emoji,cost,t,st,sp}
    log: [],               // {id,t,emoji,text,sp}
    ach: { harry: {}, sam: {} },
    invited: false, dirtySync: false, syncWarn: null, whatsNew: false, migratedFrom: null, createdAt: now(),
  };
}

/* ---------- v1.0.0 -> v1.1.0 migration ---------- */
function migrateV1(old) {
  const n = defaultState();
  n.me = old.role === 'gm' ? 'harry' : (old.role === 'player' ? 'sam' : null);
  n.pair = old.pair || null;
  n.names = { harry: (old.names && old.names.gm) || 'Harry', sam: (old.names && old.names.pl) || 'Sam' };
  n.settings.theme = (old.settings && old.settings.theme) || 'auto';
  const oldTrust = !!(old.settings && old.settings.trust);
  n.settings.trust = n.me === 'harry' ? oldTrust : false;   // Harry's old "trust mode" now means "missions I send can be self-completed"
  const libRm = {}; (typeof MISSIONS !== 'undefined' ? MISSIONS : []).forEach(m => { libRm[m.id] = !!m.rm; });
  const customRm = {}; (old.custom || []).forEach(c => { customRm[c.id] = c.cat === 'rom'; });
  Object.values(old.missions || {}).forEach(m => {
    n.missions[m.id] = Object.assign({}, m, { from: 'harry', to: 'sam', trust: oldTrust, acc: true, rm: !!(libRm[m.lib] || customRm[m.lib] || m.cat === 'rom') });
  });
  n.custom = (old.custom || []).map(c => Object.assign({ rm: c.cat === 'rom', for: 'sam' }, c));
  n.rewardsCustom = (old.rewardsCustom || []).map(r => Object.assign({}, r, { by: 'harry', for: 'sam' }));
  n.redeemed = (old.redeemed || []).map(r => Object.assign({}, r, { by: 'sam' }));
  n.log = (old.log || []).slice();
  n.ach = { harry: {}, sam: Object.assign({}, old.ach || {}) };
  n.invited = !!old.invited; n.dirtySync = !!old.dirtySync;
  n.linked = !!old.pair && (old.role !== 'gm' || !!old.invited || Object.values(old.missions || {}).some(m => m.st !== 'assigned'));
  n.pairSent = !!old.pair; n.createdAt = old.createdAt || now(); n.whatsNew = true; n.migratedFrom = '1.0.0';
  return n;
}

let S = loadState();
function loadState() {
  try {
    const j = JSON.parse(localStorage.getItem(STORE_KEY));
    if (j && j.v === 2) return normalize(j);
  } catch (e) { /* ignore */ }
  try {
    const o = JSON.parse(localStorage.getItem(OLD_STORE_KEY));
    if (o && o.v === 1 && o.role) { const n = migrateV1(o); try { localStorage.setItem(STORE_KEY, JSON.stringify(n)); } catch (e) { /* ignore */ } return n; }
  } catch (e) { /* ignore */ }
  return defaultState();
}
function normalize(j) {
  const d = defaultState(); const s = Object.assign(d, j);
  s.settings = Object.assign(d.settings, j.settings || {}); s.names = Object.assign(d.names, j.names || {});
  s.ach = { harry: Object.assign({}, (j.ach || {}).harry), sam: Object.assign({}, (j.ach || {}).sam) };
  return s;
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { console.warn('save failed', e); } }
function addLog(emoji, text, t, sp) { S.log.push({ id: uid(), t: t || now(), emoji, text, sp: sp ? 1 : 0 }); if (S.log.length > 1500) S.log.splice(0, S.log.length - 1500); }
const me = () => S.me;
const partner = () => other(S.me);
const pname = p => S.names[p];

/* ---------- encoding ---------- */
function b64e(str) {
  const bytes = new TextEncoder().encode(str); let bin = '';
  bytes.forEach(b => bin += String.fromCharCode(b));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64d(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s); const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
function encodeMsg(msg) { return CODE_PREFIX + b64e(JSON.stringify(msg)); }
function decodeInput(text) {
  const m = String(text || '').match(/MSQ1\.[A-Za-z0-9_-]+/);
  if (!m) return null;
  try { return JSON.parse(b64d(m[0].slice(CODE_PREFIX.length))); } catch (e) { return null; }
}
function appBase() { return new URL('./', location.href).href; }
function ensurePair() { if (!S.pair) S.pair = uid().slice(-8); S.pairSent = true; return S.pair; }
function linkFor(msg) { return appBase() + '#m=' + encodeMsg(msg); }
function checksum(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36).toUpperCase().padStart(7, '0').slice(-4); }
function verifyCode(pair, id, ok, pts) { return 'MQ-' + checksum([pair, id, ok ? 1 : 0, pts].join('|')); }
const codeTail = c => String(c || '').split('-').pop();

/* ---------- mission helpers ---------- */
function packM(m) { return { i: m.id, ti: m.title, d: m.desc || '', c: m.cat, df: m.diff, pt: m.pts, du: m.due || '', rp: m.rep ? 1 : 0, rm: m.rm ? 1 : 0, tr: m.trust ? 1 : 0, n: m.note || '', ta: m.tAssigned, lb: m.lib || '', fr: m.from }; }
function unpackM(o, from) {
  const fr = PEOPLE.includes(o.fr) ? o.fr : from;
  return { id: o.i, title: o.ti, desc: o.d, cat: CATS[o.c] ? o.c : 'rom', diff: DIFFS[o.df] ? o.df : 1, pts: Math.max(0, Math.min(10000, +o.pt || 0)), due: o.du || '', rep: !!o.rp, rm: !!o.rm || o.c === 'rom' || o.c === 'spicy', trust: !!o.tr, note: o.n || '', tAssigned: o.ta || now(), lib: o.lb || '', from: fr, to: other(fr), st: 'assigned', claimNote: '', gmNote: '', bonus: 0, auto: false, acc: o.c !== 'spicy' };
}
function libraryFor(person) { // missions that can be sent TO person
  const lib = MISSIONS.filter(m => m.for === person && (m.cat !== 'spicy' || S.settings.spicy));
  const mine = S.custom.filter(c => (c.for || other(S.me)) === person && (c.cat !== 'spicy' || S.settings.spicy)).map(c => Object.assign({ custom: true }, c));
  return lib.concat(mine);
}
function defById(id) { return MISSIONS.find(m => m.id === id) || S.custom.map(c => Object.assign({ custom: true }, c)).find(c => c.id === id); }
function rewardsFor(person) {
  const base = REWARDS.filter(r => r.for === person && (!r.spicy || S.settings.spicy));
  const custom = S.rewardsCustom.filter(r => r.for === person).map(r => Object.assign({ custom: true }, r));
  return base.concat(custom);
}
function rewardById(id) { return REWARDS.find(r => r.id === id) || S.rewardsCustom.find(r => r.id === id); }
function instList() { return Object.values(S.missions); }
function approvedTo(p) { return instList().filter(m => m.st === 'approved' && m.to === p); }
function timesDone(libId, p) { return instList().filter(m => m.lib === libId && m.st === 'approved' && (!p || m.to === p)).length; }
function makeInstance(def, opts) {
  return { id: uid(), lib: def.id, title: def.title, desc: def.desc || '', cat: def.cat, diff: def.diff, pts: opts.pts != null ? opts.pts : def.pts, due: opts.due || '', rep: !!def.rep, rm: !!def.rm || def.cat === 'rom' || def.cat === 'spicy', trust: !!S.settings.trust, note: opts.note || '', tAssigned: now(), from: S.me, to: other(S.me), st: 'assigned', claimNote: '', gmNote: '', bonus: 0, auto: false, acc: true };
}
const isSpicy = m => m && m.cat === 'spicy';

/* ---------- per-person derived stats ---------- */
function dayKey(t) { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const gain = m => m.pts + (m.bonus || 0);
function earned(p) { return approvedTo(p).reduce((a, m) => a + gain(m), 0); }
function spent(p) { return S.redeemed.filter(r => r.by === p).reduce((a, r) => a + r.cost, 0); }
function balance(p) { return earned(p) - spent(p); }
function levelFor(xp) { return Math.floor((1 + Math.sqrt(1 + 4 * xp / 25)) / 2); }
function xpAt(level) { return 25 * level * (level - 1); }
function levelInfo(xp) {
  const L = levelFor(xp), lo = xpAt(L), hi = xpAt(L + 1);
  return { level: L, title: LEVEL_TITLES[Math.min(L - 1, LEVEL_TITLES.length - 1)], xp, lo, hi, pct: Math.max(0, Math.min(100, ((xp - lo) / (hi - lo)) * 100)), toNext: hi - xp };
}
function streakInfo(p) {
  const days = new Set(approvedTo(p).map(m => dayKey(m.tDone || m.tAssigned)));
  const sorted = [...days].sort(); let best = 0, run = 0, prev = null;
  sorted.forEach(k => { const [y, mo, d] = k.split('-').map(Number); const t = Date.UTC(y, mo - 1, d); run = (prev !== null && t - prev === 86400000) ? run + 1 : 1; prev = t; best = Math.max(best, run); });
  let cur = 0; const t0 = new Date(); const probe = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate());
  if (!days.has(dayKey(probe))) probe.setDate(probe.getDate() - 1);
  while (days.has(dayKey(probe))) { cur++; probe.setDate(probe.getDate() - 1); }
  return { current: cur, best, activeToday: days.has(dayKey(now())) };
}
function stats(p) {
  const ap = approvedTo(p); const sent = instList().filter(m => m.from === p);
  const st = { done: ap.length, earned: earned(p), streak: streakInfo(p).best };
  Object.keys(CATS).forEach(c => st['c_' + c] = ap.filter(m => m.cat === c).length);
  st.cats = Object.keys(CATS).filter(c => c !== 'spicy' && st['c_' + c] > 0).length;
  st.level = levelFor(st.earned);
  const rd = S.redeemed.filter(r => r.by === p); st.redeemed = rd.length; st.maxcost = rd.reduce((a, r) => Math.max(a, r.cost), 0);
  st.epics = ap.filter(m => m.diff === 4).length;
  st.early = ap.filter(m => m.due && dayKey(m.tDone) <= m.due).length;
  const perDay = {}; ap.forEach(m => { const k = dayKey(m.tDone); perDay[k] = (perDay[k] || 0) + 1; });
  st.perday = Object.values(perDay).reduce((a, b) => Math.max(a, b), 0);
  st.weekend = ap.filter(m => [0, 6].includes(new Date(m.tDone).getDay())).length;
  st.night = ap.filter(m => new Date(m.tClaimed || m.tDone).getHours() >= 21).length;
  st.notes = ap.filter(m => (m.claimNote || '').trim()).length;
  const rep = {}; ap.filter(m => m.rep).forEach(m => { const k = m.lib || m.title; rep[k] = (rep[k] || 0) + 1; });
  st.repeats = Object.values(rep).reduce((a, b) => Math.max(a, b), 0);
  st.bonus = ap.filter(m => m.bonus > 0).length;
  st.selfdone = ap.filter(m => m.auto).length;
  st.retry = ap.filter(m => m.retried).length;
  st.sent = sent.length; st.given = sent.filter(m => m.st === 'approved' && !m.auto).length; st.bonusgiven = sent.filter(m => m.st === 'approved' && m.bonus > 0).length;
  st.spicysent = sent.filter(m => m.cat === 'spicy').length;
  st.passes = instList().filter(m => m.to === p && m.st === 'passed').length;
  st.twoway = (st.done >= 1 && st.sent >= 1) ? 1 : 0;
  st.achs = unlockedCount(p);
  return st;
}
function unlockedCount(p) { return ACHIEVEMENTS.filter(a => S.ach[p][a.id] && a.id !== 'a40' && !a.spicy).length; }
function achFor(p) { return ACHIEVEMENTS.filter(a => (a.who === 'both' || a.who === p) && (!a.spicy || S.settings.spicy)); }
function achProgress(a, st) { return [Math.min(st[a.stat] || 0, a.goal), a.goal]; }
function checkAchievements() {
  const fresh = [];
  PEOPLE.forEach(p => {
    const st = stats(p);
    ACHIEVEMENTS.forEach(a => {
      if (a.who !== 'both' && a.who !== p) return;
      st.achs = unlockedCount(p);
      if (!S.ach[p][a.id] && (st[a.stat] || 0) >= a.goal) {
        S.ach[p][a.id] = now(); fresh.push({ a, who: p });
        addLog(a.emoji, pname(p) + ' unlocked: ' + a.name, null, a.spicy);
      }
    });
  });
  return fresh;
}

/* ---------- the couple balance (tug-of-war + romance meter) ---------- */
function periodStart(period, ref) {
  const d = new Date(ref || now()); d.setHours(0, 0, 0, 0);
  if (period === 'week') { d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }   // Monday
  if (period === 'month') { d.setDate(1); return d.getTime(); }
  return 0;
}
function tally(period, ref) {
  const from = periodStart(period, ref); const out = {};
  PEOPLE.forEach(p => {
    const ap = approvedTo(p).filter(m => (m.tDone || 0) >= from);
    const rom = ap.filter(m => m.rm);
    out[p] = { count: ap.length, pts: ap.reduce((a, m) => a + gain(m), 0), romCount: rom.length, romPts: rom.reduce((a, m) => a + gain(m), 0) };
  });
  return out;
}
/* digest: a compact all-time tally attached to every message so each phone can notice if the other has different numbers */
function digest() {
  const t = tally('all');
  return [t.harry.count, t.sam.count, t.harry.romPts, t.sam.romPts, earned('harry'), earned('sam'), spent('harry'), spent('sam')];
}
function checkDigest(d) {
  if (!Array.isArray(d) || d.length !== 8) return;
  const mine = digest(); const diff = mine.map((v, i) => v !== d[i]);
  S.syncWarn = diff.some(Boolean) ? { t: now(), mine, theirs: d } : null;
}

/* ---------- outgoing messages ---------- */
function msgBase(t) { return { v: 2, t, p: ensurePair(), f: S.me, d: digest() }; }
function msgAssign(inst) { return Object.assign(msgBase('a'), { m: packM(inst) }); }
function msgClaim(inst) { return Object.assign(msgBase('c'), { m: packM(inst), n: inst.claimNote || '', at: inst.tClaimed || now(), au: inst.auto ? 1 : 0 }); }
function msgVerdict(inst) {
  const ok = inst.st === 'approved';
  return Object.assign(msgBase('v'), { m: packM(inst), ok: ok ? 1 : 0, b: inst.bonus || 0, n: inst.gmNote || '', at: inst.tDone || now(), vc: verifyCode(S.pair, inst.id, ok, inst.pts + (inst.bonus || 0)) });
}
function msgPass(inst) { return Object.assign(msgBase('p'), { m: packM(inst), at: inst.tDone || now() }); }
function msgRedeem(r) { return Object.assign(msgBase('r'), { id: r.id, ti: r.title, e: r.emoji, co: r.cost, at: r.t, sp: r.sp ? 1 : 0 }); }
function msgSync() { return Object.assign(msgBase('i'), { nm: S.names, rw: S.rewardsCustom.filter(r => r.by === S.me) }); }

/* ---------- incoming messages ---------- */
function bad(title, text) { return { ok: false, title, text }; }
function applyMsg(msg) {
  if (!msg || !msg.t || (msg.v !== 1 && msg.v !== 2)) return bad('That code looks odd', 'I could not read it. Make sure the whole link or code was copied (nothing cut off).');
  // v1.0.0 compatibility: Game Master = Harry, Player = Sam
  if (msg.v === 1) { msg.f = ['a', 'v', 'i'].includes(msg.t) ? 'harry' : 'sam'; }
  const fr = msg.f; if (!PEOPLE.includes(fr)) return bad('That code looks odd', 'I could not tell who it came from.');
  if (!S.me) S.me = other(fr);
  if (fr === S.me) return bad('That one was made on this phone', 'It is your own link. Send it to ' + pname(partner()) + ' instead. 💌');
  if (S.pair && msg.p && msg.p !== S.pair) {
    // Not linked yet: the lower pair id wins (so two phones that both sent first still converge); never reject before linking.
    if (!S.linked) { if (!S.pairSent || msg.p < S.pair) S.pair = msg.p; }
    else return bad('This is from a different game', 'This message belongs to another Mission pair, so I did not add it. If you want to switch, back up and reset in More → Settings first.');
  }
  if (!S.pair) S.pair = msg.p;
  if (S.pair === msg.p) S.linked = true;
  const you = S.me, them = fr;

  if (msg.t === 'i') {
    if (msg.v === 2 && msg.nm) { S.names.harry = String(msg.nm.harry || S.names.harry).slice(0, 24); S.names.sam = String(msg.nm.sam || S.names.sam).slice(0, 24); }
    if (msg.v === 1) { S.names.harry = msg.g || S.names.harry; S.names.sam = msg.s || S.names.sam; }
    const rw = Array.isArray(msg.rw) ? msg.rw.filter(r => r && r.id && r.title).map(r => ({ id: String(r.id), emoji: r.emoji || '🎁', title: String(r.title), desc: r.desc || '', cost: Math.max(1, +r.cost || 1), by: them, for: other(them) })) : [];
    S.rewardsCustom = S.rewardsCustom.filter(r => r.by !== them).concat(rw);
    addLog('💌', 'Connected with ' + pname(them)); save();
    return { ok: true, kind: 'invite', title: 'You are connected!', text: pname(them) + ' has linked up with you.' + (rw.length ? ' ' + rw.length + ' custom reward(s) added for you.' : '') };
  }
  if (msg.t === 'a') {
    const m = unpackM(msg.m, them);
    if (S.missions[m.id]) return { ok: true, kind: 'dup', title: 'Already in your list', text: 'You already have this one.', inst: S.missions[m.id] };
    S.missions[m.id] = m; addLog('💌', 'New mission from ' + pname(them) + ': ' + m.title, m.tAssigned, isSpicy(m)); save();
    return { ok: true, kind: 'new', title: 'New mission from ' + pname(them) + '!', text: m.title, inst: m };
  }
  if (msg.t === 'v') {
    const m = unpackM(msg.m, them); const okFlag = !!msg.ok;
    const expect = verifyCode(S.pair, m.id, okFlag, m.pts + (msg.b || 0));
    if (msg.vc && codeTail(msg.vc) !== codeTail(expect)) return bad('Verification code does not match', 'The code was damaged on the way (maybe a character got cut off). Ask ' + pname(them) + ' to send it again.');
    let inst = S.missions[m.id]; if (!inst) { inst = m; S.missions[m.id] = inst; }
    if (inst.st === 'approved' && okFlag) return { ok: true, kind: 'dup', title: 'Already counted', text: 'This one was already approved.', inst };
    const before = levelFor(earned(you));
    inst.gmNote = msg.n || ''; inst.tDone = msg.at || now();
    if (okFlag) { inst.st = 'approved'; inst.bonus = Math.max(0, +msg.b || 0); inst.vc = msg.vc || ''; addLog('✅', 'Approved by ' + pname(them) + ': ' + inst.title + ' (+' + gain(inst) + ' pts)', inst.tDone, isSpicy(inst)); }
    else { inst.st = 'declined'; inst.wasDeclined = true; addLog('🙈', 'Not quite: ' + inst.title, inst.tDone, isSpicy(inst)); }
    const fresh = checkAchievements(); checkDigest(msg.d); save();
    return { ok: true, kind: okFlag ? 'approved' : 'declined', title: okFlag ? 'Approved!' : 'Not quite this time', text: inst.title, inst, fresh, levelUp: levelFor(earned(you)) > before ? levelFor(earned(you)) : 0 };
  }
  if (msg.t === 'c') {
    const m = unpackM(msg.m, you); let inst = S.missions[m.id]; if (!inst) { inst = m; S.missions[m.id] = inst; }
    if (inst.st === 'approved') return { ok: true, kind: 'dup', title: 'Already approved', text: 'This one is already done.', inst };
    if (inst.st === 'declined') inst.retried = true;
    inst.tClaimed = msg.at || now(); inst.claimNote = msg.n || '';
    if (msg.au) {
      inst.st = 'approved'; inst.auto = true; inst.tDone = inst.tClaimed;
      addLog('🤝', pname(them) + ' self-completed: ' + inst.title + ' (+' + inst.pts + ' pts)', inst.tDone, isSpicy(inst));
      const fresh = checkAchievements(); checkDigest(msg.d); save();
      return { ok: true, kind: 'auto', title: pname(them) + ' completed a mission', text: inst.title, inst, fresh };
    }
    inst.st = 'claimed'; addLog('🙋', pname(them) + ' claimed: ' + inst.title, inst.tClaimed, isSpicy(inst)); save();
    return { ok: true, kind: 'claim', title: pname(them) + ' says it is done!', text: inst.title, inst };
  }
  if (msg.t === 'p') {
    const m = unpackM(msg.m, you); let inst = S.missions[m.id]; if (!inst) { inst = m; S.missions[m.id] = inst; }
    if (inst.st === 'approved') return { ok: true, kind: 'dup', title: 'Already done', text: 'That one was already completed.', inst };
    inst.st = 'passed'; inst.tDone = msg.at || now(); addLog('🙌', pname(them) + ' passed on a mission (no problem!)', inst.tDone, isSpicy(inst)); const fresh = checkAchievements(); save();
    return { ok: true, kind: 'passed', title: pname(them) + ' passed on that one', text: 'No worries, there is no penalty. Boundaries are great. 💕', inst, fresh };
  }
  if (msg.t === 'r') {
    let r = S.redeemed.find(x => x.id === msg.id);
    if (r) return { ok: true, kind: 'dup', title: 'Already noted', text: 'That reward was already logged.', redeem: r };
    r = { id: msg.id, by: them, title: String(msg.ti || 'Reward'), emoji: msg.e || '🎁', cost: Math.max(0, +msg.co || 0), t: msg.at || now(), st: 'pending', sp: msg.sp ? 1 : 0 };
    S.redeemed.push(r); addLog(r.emoji, pname(them) + ' redeemed: ' + r.title + ' (−' + r.cost + ' pts)', r.t, r.sp); const fresh = checkAchievements(); checkDigest(msg.d); save();
    return { ok: true, kind: 'redeem', title: pname(them) + ' redeemed a reward!', text: r.emoji + ' ' + r.title, redeem: r, fresh };
  }
  return bad('Unknown message', 'This app version does not understand that code.');
}

/* ---------- actions that change state ---------- */
function claimMission(id, note) {      // I (the assignee) did it
  const inst = S.missions[id]; if (!inst) return null;
  inst.claimNote = (note || '').trim(); inst.tClaimed = now();
  if (inst.st === 'declined' || inst.wasDeclined) inst.retried = true;
  if (inst.trust) {
    const before = levelFor(earned(S.me));
    inst.st = 'approved'; inst.auto = true; inst.tDone = inst.tClaimed; addLog('🤝', 'Completed: ' + inst.title + ' (+' + inst.pts + ' pts)', null, isSpicy(inst));
    const fresh = checkAchievements(); save();
    return { kind: 'auto', inst, fresh, levelUp: levelFor(earned(S.me)) > before ? levelFor(earned(S.me)) : 0 };
  }
  inst.st = 'claimed'; addLog('🙋', 'Claimed: ' + inst.title, null, isSpicy(inst)); save();
  return { kind: 'claim', inst, fresh: [] };
}
function decideMission(id, ok, bonus, note) {   // I (the sender) approve / decline
  const inst = S.missions[id]; if (!inst) return null;
  inst.gmNote = (note || '').trim(); inst.tDone = now();
  if (ok) { inst.st = 'approved'; inst.bonus = Math.max(0, +bonus || 0); addLog('✅', 'Approved: ' + inst.title + ' (+' + gain(inst) + ' pts for ' + pname(inst.to) + ')', null, isSpicy(inst)); }
  else { inst.st = 'declined'; inst.wasDeclined = true; addLog('🙈', 'Not quite: ' + inst.title, null, isSpicy(inst)); }
  const fresh = checkAchievements(); save();
  return { inst, fresh };
}
function passMission(id) {
  const inst = S.missions[id]; if (!inst) return null;
  inst.st = 'passed'; inst.tDone = now(); addLog('🙌', 'Passed on a mission (no penalty)', null, isSpicy(inst));
  const fresh = checkAchievements(); save(); return { inst, fresh };
}
function acceptMission(id) { const inst = S.missions[id]; if (inst) { inst.acc = true; save(); } return inst; }
function redeemReward(rw) {
  if (balance(S.me) < rw.cost) return null;
  const r = { id: uid(), by: S.me, title: rw.title, emoji: rw.emoji, cost: rw.cost, t: now(), st: 'pending', sp: rw.spicy ? 1 : 0 };
  S.redeemed.push(r); addLog(rw.emoji, 'Redeemed: ' + rw.title + ' (−' + rw.cost + ' pts)', null, rw.spicy);
  const fresh = checkAchievements(); save(); return { r, fresh };
}

/* ---------- backup ---------- */
function exportJSON() { return JSON.stringify({ app: 'mission-us', version: APP_VERSION, exportedAt: new Date().toISOString(), data: S }, null, 2); }
function importJSON(text) {
  let j; try { j = JSON.parse(text); } catch (e) { throw new Error('That is not valid JSON.'); }
  const d = j && (j.app === 'mission-sam' || j.app === 'mission-us') ? j.data : j;
  if (!d || typeof d.missions !== 'object') throw new Error('That file is not a Mission backup.');
  if (d.v === 1) { if (!d.role) throw new Error('That backup has no role set.'); S = migrateV1(d); }
  else if (d.v === 2) S = normalize(d);
  else throw new Error('That file is not a Mission backup.');
  save(); return S;
}
function resetAll() { S = defaultState(); localStorage.removeItem(STORE_KEY); localStorage.removeItem(OLD_STORE_KEY); }
