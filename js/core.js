/* Mission: Sam — state, message protocol, stats & achievements. */
'use strict';

const APP_VERSION = '1.0.0';
const STORE_KEY = 'msq.v1';
const CODE_PREFIX = 'MSQ1.';

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function now() { return Date.now(); }

function defaultState() {
  return {
    v: 1, role: null, pair: null,
    names: { gm: 'Harry', pl: 'Sam' },
    settings: { theme: 'auto', trust: false },
    missions: {},          // id -> instance
    custom: [],            // custom mission templates
    rewardsCustom: [],     // custom rewards
    redeemed: [],          // {id,title,emoji,cost,t,st:'pending'|'done'}
    log: [],               // {id,t,emoji,text}
    ach: {},               // achId -> unlocked ts
    invited: false, dirtySync: false, createdAt: now(),
  };
}

let S = loadState();
function loadState() {
  try {
    const j = JSON.parse(localStorage.getItem(STORE_KEY));
    if (j && j.v === 1) return Object.assign(defaultState(), j);
  } catch (e) { /* ignore */ }
  return defaultState();
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { console.warn('save failed', e); } }

function addLog(emoji, text, t) { S.log.push({ id: uid(), t: t || now(), emoji, text }); if (S.log.length > 1500) S.log.splice(0, S.log.length - 1500); }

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
function linkFor(msg) { return appBase() + '#m=' + encodeMsg(msg); }
function checksum(str) { // FNV-1a -> 4 chars (a friendly "verification code")
  let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).toUpperCase().padStart(7, '0').slice(-4);
}
function verifyCode(pair, id, ok, pts) { return 'SAM-' + checksum([pair, id, ok ? 1 : 0, pts].join('|')); }

/* ---------- missions ---------- */
function packM(m) { return { i: m.id, ti: m.title, d: m.desc || '', c: m.cat, df: m.diff, pt: m.pts, du: m.due || '', rp: m.rep ? 1 : 0, n: m.note || '', ta: m.tAssigned, lb: m.lib || '' }; }
function unpackM(o) { return { id: o.i, title: o.ti, desc: o.d, cat: CATS[o.c] ? o.c : 'rom', diff: DIFFS[o.df] ? o.df : 1, pts: Math.max(0, Math.min(10000, +o.pt || 0)), due: o.du || '', rep: !!o.rp, note: o.n || '', tAssigned: o.ta || now(), lib: o.lb || '', st: 'assigned', claimNote: '', gmNote: '', bonus: 0, auto: false }; }

function allMissionDefs() { return MISSIONS.concat(S.custom.map(c => Object.assign({ custom: true }, c))); }
function allRewards() { return REWARDS.concat(S.rewardsCustom.map(r => Object.assign({ custom: true }, r))); }
function instList() { return Object.values(S.missions); }
function timesDone(libId) { return instList().filter(m => m.lib === libId && m.st === 'approved').length; }
function approvedList() { return instList().filter(m => m.st === 'approved'); }

function makeInstance(def, opts) {
  return {
    id: uid(), lib: def.id, title: def.title, desc: def.desc || '', cat: def.cat, diff: def.diff,
    pts: opts.pts != null ? opts.pts : def.pts, due: opts.due || '', rep: !!def.rep, note: opts.note || '',
    tAssigned: now(), st: 'assigned', claimNote: '', gmNote: '', bonus: 0, auto: false,
  };
}

/* ---------- derived stats ---------- */
function dayKey(t) { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function earned() { return approvedList().reduce((a, m) => a + m.pts + (m.bonus || 0), 0); }
function spent() { return S.redeemed.reduce((a, r) => a + r.cost, 0); }
function balance() { return earned() - spent(); }
function levelFor(xp) { return Math.floor((1 + Math.sqrt(1 + 4 * xp / 25)) / 2); }
function xpAt(level) { return 25 * level * (level - 1); }
function levelInfo(xp) {
  const L = levelFor(xp), lo = xpAt(L), hi = xpAt(L + 1);
  return { level: L, title: LEVEL_TITLES[Math.min(L - 1, LEVEL_TITLES.length - 1)], xp, lo, hi, pct: Math.max(0, Math.min(100, ((xp - lo) / (hi - lo)) * 100)), toNext: hi - xp };
}
function streakInfo() {
  const days = new Set(approvedList().map(m => dayKey(m.tDone || m.tAssigned)));
  const sorted = [...days].sort();
  let best = 0, run = 0, prev = null;
  sorted.forEach(k => {
    const [y, mo, d] = k.split('-').map(Number); const t = Date.UTC(y, mo - 1, d);
    run = (prev !== null && t - prev === 86400000) ? run + 1 : 1; prev = t; best = Math.max(best, run);
  });
  let cur = 0; const today = new Date(); let probe = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!days.has(dayKey(probe))) probe.setDate(probe.getDate() - 1);
  while (days.has(dayKey(probe))) { cur++; probe.setDate(probe.getDate() - 1); }
  return { current: cur, best, activeToday: days.has(dayKey(now())) };
}
function stats() {
  const ap = approvedList(); const st = { done: ap.length, earned: earned(), streak: streakInfo().best };
  Object.keys(CATS).forEach(c => st['c_' + c] = ap.filter(m => m.cat === c).length);
  st.cats = Object.keys(CATS).filter(c => st['c_' + c] > 0).length;
  st.level = levelFor(st.earned);
  st.redeemed = S.redeemed.length;
  st.maxcost = S.redeemed.reduce((a, r) => Math.max(a, r.cost), 0);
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
  st.achs = Object.keys(S.ach).filter(id => id !== 'a40').length;
  return st;
}
function achProgress(a, st) { st = st || stats(); return [Math.min(st[a.stat] || 0, a.goal), a.goal]; }
function checkAchievements() {
  const st = stats(); const fresh = [];
  ACHIEVEMENTS.forEach(a => {
    if (!S.ach[a.id] && (st[a.stat] || 0) >= a.goal) { S.ach[a.id] = now(); fresh.push(a); addLog(a.emoji, 'Badge unlocked: ' + a.name); }
    st.achs = Object.keys(S.ach).filter(id => id !== 'a40').length;
  });
  return fresh;
}

/* ---------- outgoing messages ---------- */
function msgAssign(inst) { return { v: 1, t: 'a', p: S.pair, f: S.names.gm, m: packM(inst) }; }
function msgClaim(inst) { return { v: 1, t: 'c', p: S.pair, f: S.names.pl, m: packM(inst), n: inst.claimNote || '', at: inst.tClaimed || now(), au: inst.auto ? 1 : 0 }; }
function msgVerdict(inst) {
  const ok = inst.st === 'approved';
  return { v: 1, t: 'v', p: S.pair, f: S.names.gm, m: packM(inst), ok: ok ? 1 : 0, b: inst.bonus || 0, n: inst.gmNote || '', at: inst.tDone || now(), vc: verifyCode(S.pair, inst.id, ok, inst.pts + (inst.bonus || 0)) };
}
function msgRedeem(r) { return { v: 1, t: 'r', p: S.pair, f: S.names.pl, id: r.id, ti: r.title, e: r.emoji, co: r.cost, at: r.t }; }
function msgSync() { return { v: 1, t: 'i', p: S.pair, g: S.names.gm, s: S.names.pl, tr: S.settings.trust ? 1 : 0, rw: S.rewardsCustom }; }

/* ---------- incoming messages ---------- */
function bad(title, text) { return { ok: false, title, text }; }
function applyMsg(msg) {
  if (!msg || msg.v !== 1 || !msg.t) return bad('That code looks odd', 'I could not read it. Make sure the whole link or code was copied (nothing cut off).');
  if (!S.role) {
    S.role = (msg.t === 'c' || msg.t === 'r') ? 'gm' : 'player';
    if (!S.pair && S.role === 'gm') S.pair = msg.p;
  }
  if (S.pair && msg.p && msg.p !== S.pair) {
    return bad('This is from a different game', 'This message belongs to another Mission pair, so I did not add it. If you want to switch, back up and reset in More → Settings first.');
  }
  if (!S.pair) S.pair = msg.p;
  const isGM = S.role === 'gm';
  const toSam = ['i', 'a', 'v'].includes(msg.t), toGM = ['c', 'r'].includes(msg.t);
  if (isGM && toSam) return bad('This one is for ' + S.names.pl + '’s phone', 'It was made for the Player app, so ' + S.names.pl + ' should open it on her phone.');
  if (!isGM && toGM) return bad('This one is for ' + S.names.gm + '’s phone', 'It was made for the Game Master app, so ' + S.names.gm + ' should open it on his phone.');

  if (msg.t === 'i') {
    S.names.gm = msg.g || S.names.gm; S.names.pl = msg.s || S.names.pl; S.settings.trust = !!msg.tr;
    S.rewardsCustom = Array.isArray(msg.rw) ? msg.rw.filter(r => r && r.id && r.title).map(r => ({ id: String(r.id), emoji: r.emoji || '🎁', title: String(r.title), desc: r.desc || '', cost: Math.max(1, +r.cost || 1) })) : [];
    addLog('💌', 'Connected with ' + S.names.gm); save();
    return { ok: true, kind: 'invite', title: 'You are connected!', text: S.names.gm + ' has set up your Mission app. ' + (S.rewardsCustom.length ? S.rewardsCustom.length + ' custom reward(s) added to the shop.' : 'Missions will arrive here as links.') };
  }
  if (msg.t === 'a') {
    const m = unpackM(msg.m); S.names.gm = msg.f || S.names.gm;
    if (S.missions[m.id]) return { ok: true, kind: 'dup', title: 'Already in your list', text: 'You already have “' + m.title + '”.', inst: S.missions[m.id] };
    S.missions[m.id] = m; addLog('💌', 'New mission: ' + m.title, m.tAssigned); save();
    return { ok: true, kind: 'new', title: 'New mission from ' + S.names.gm + '!', text: m.title, inst: m };
  }
  if (msg.t === 'v') {
    const m = unpackM(msg.m); const okFlag = !!msg.ok;
    const expect = verifyCode(S.pair, m.id, okFlag, m.pts + (msg.b || 0));
    if (msg.vc && msg.vc !== expect) return bad('Verification code does not match', 'The code was damaged on the way (maybe a character got cut off). Ask ' + S.names.gm + ' to send it again.');
    let inst = S.missions[m.id]; if (!inst) { inst = m; S.missions[m.id] = inst; }
    if (inst.st === 'approved' && okFlag) return { ok: true, kind: 'dup', title: 'Already counted', text: '“' + inst.title + '” was already approved.', inst };
    const before = levelFor(earned());
    inst.gmNote = msg.n || ''; inst.tDone = msg.at || now();
    if (okFlag) {
      inst.st = 'approved'; inst.bonus = Math.max(0, +msg.b || 0); inst.vc = msg.vc || '';
      addLog('✅', 'Approved: ' + inst.title + ' (+' + (inst.pts + inst.bonus) + ' pts)', inst.tDone);
    } else {
      inst.st = 'declined'; addLog('🙈', 'Not quite: ' + inst.title, inst.tDone);
    }
    const fresh = checkAchievements(); save();
    return { ok: true, kind: okFlag ? 'approved' : 'declined', title: okFlag ? 'Approved!' : 'Not quite this time', text: inst.title, inst, fresh, levelUp: levelFor(earned()) > before ? levelFor(earned()) : 0 };
  }
  if (msg.t === 'c') {
    const m = unpackM(msg.m); let inst = S.missions[m.id]; if (!inst) { inst = m; S.missions[m.id] = inst; }
    if (inst.st === 'approved') return { ok: true, kind: 'dup', title: 'Already approved', text: '“' + inst.title + '” is already done.', inst };
    if (inst.st === 'declined') inst.retried = true;
    inst.tClaimed = msg.at || now(); inst.claimNote = msg.n || '';
    if (msg.au) {
      inst.st = 'approved'; inst.auto = true; inst.tDone = inst.tClaimed;
      addLog('🤝', S.names.pl + ' self-completed: ' + inst.title + ' (+' + inst.pts + ' pts)', inst.tDone);
      const fresh = checkAchievements(); save();
      return { ok: true, kind: 'auto', title: S.names.pl + ' completed a mission', text: inst.title, inst, fresh };
    }
    inst.st = 'claimed'; addLog('🙋', S.names.pl + ' claimed: ' + inst.title, inst.tClaimed); save();
    return { ok: true, kind: 'claim', title: S.names.pl + ' says she did it!', text: inst.title, inst };
  }
  if (msg.t === 'r') {
    let r = S.redeemed.find(x => x.id === msg.id);
    if (r) return { ok: true, kind: 'dup', title: 'Already noted', text: '“' + r.title + '” was already logged.', redeem: r };
    r = { id: msg.id, title: String(msg.ti || 'Reward'), emoji: msg.e || '🎁', cost: Math.max(0, +msg.co || 0), t: msg.at || now(), st: 'pending' };
    S.redeemed.push(r); addLog(r.emoji, S.names.pl + ' redeemed: ' + r.title + ' (−' + r.cost + ' pts)', r.t); checkAchievements(); save();
    return { ok: true, kind: 'redeem', title: S.names.pl + ' redeemed a reward!', text: r.emoji + ' ' + r.title, redeem: r };
  }
  return bad('Unknown message', 'This app version does not understand that code.');
}

/* ---------- actions that change state ---------- */
function playerClaim(id, note) {
  const inst = S.missions[id]; if (!inst) return null;
  inst.claimNote = (note || '').trim(); inst.tClaimed = now();
  if (S.settings.trust) {
    const before = levelFor(earned());
    inst.st = 'approved'; inst.auto = true; inst.tDone = inst.tClaimed;
    if (inst.wasDeclined) inst.retried = true;
    addLog('🤝', 'Completed: ' + inst.title + ' (+' + inst.pts + ' pts)');
    const fresh = checkAchievements(); save();
    return { kind: 'auto', inst, fresh, levelUp: levelFor(earned()) > before ? levelFor(earned()) : 0 };
  }
  inst.st = 'claimed'; if (inst.wasDeclined) inst.retried = true;
  addLog('🙋', 'Claimed: ' + inst.title); save();
  return { kind: 'claim', inst, fresh: [] };
}
function gmDecide(id, ok, bonus, note) {
  const inst = S.missions[id]; if (!inst) return null;
  inst.gmNote = (note || '').trim(); inst.tDone = now();
  if (ok) { inst.st = 'approved'; inst.bonus = Math.max(0, +bonus || 0); addLog('✅', 'Approved: ' + inst.title + ' (+' + (inst.pts + inst.bonus) + ' pts)'); }
  else { inst.st = 'declined'; addLog('🙈', 'Not quite: ' + inst.title); }
  const fresh = checkAchievements(); save();
  return { inst, fresh };
}
function redeemReward(rw) {
  if (balance() < rw.cost) return null;
  const before = levelFor(earned());
  const r = { id: uid(), title: rw.title, emoji: rw.emoji, cost: rw.cost, t: now(), st: 'pending' };
  S.redeemed.push(r); addLog(rw.emoji, 'Redeemed: ' + rw.title + ' (−' + rw.cost + ' pts)');
  const fresh = checkAchievements(); save(); return { r, fresh };
}

/* ---------- backup ---------- */
function exportJSON() { return JSON.stringify({ app: 'mission-sam', version: APP_VERSION, exportedAt: new Date().toISOString(), data: S }, null, 2); }
function importJSON(text) {
  let j; try { j = JSON.parse(text); } catch (e) { throw new Error('That is not valid JSON.'); }
  const d = j && j.app === 'mission-sam' ? j.data : j;
  if (!d || d.v !== 1 || typeof d.missions !== 'object') throw new Error('That file is not a Mission: Sam backup.');
  S = Object.assign(defaultState(), d); save(); return S;
}
function resetAll() { S = defaultState(); localStorage.removeItem(STORE_KEY); }
