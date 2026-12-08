/* Mission: Us — UI */
'use strict';

const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = p => esc(S.names[p]);
const AV = { harry: '🧢', sam: '🌸' };
const PCOLOR = { harry: '#4a90d9', sam: '#ff5c8a' };
const ui = { tab: 'home', mtab: 'todo', cat: 'all', q: '', rtab: 'mine', btab: 'mine', more: 'timeline' };
let sendCtx = null;

/* ---------- formatting ---------- */
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtDay(t) { const d = new Date(t); return DOW[d.getDay()] + ' ' + MON[d.getMonth()] + ' ' + d.getDate(); }
function fmtTime(t) { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function dueInfo(due) {
  if (!due) return null;
  const [y, m, d] = due.split('-').map(Number); const dt = new Date(y, m - 1, d); const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((dt - today) / 86400000);
  if (diff < 0) return { text: 'Overdue · ' + fmtDay(dt), cls: 'late' };
  if (diff === 0) return { text: 'Due today', cls: 'soon' };
  if (diff === 1) return { text: 'Due tomorrow', cls: 'soon' };
  return { text: 'Due ' + fmtDay(dt), cls: diff <= 3 ? 'soon' : '' };
}
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const hiddenSpicy = m => isSpicy(m) && !S.settings.spicy;
const logText = l => (l.sp && !S.settings.spicy) ? '🌶️ Something private' : l.text;

/* ---------- theme ---------- */
function applyTheme() {
  const t = S.settings.theme; const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const meta = $('meta[name="theme-color"]'); if (meta) meta.content = dark ? '#16121c' : '#ff5c8a';
}

/* ---------- toast / confetti ---------- */
function toast(text, ms) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = text; $('#toasts').appendChild(el);
  setTimeout(() => el.classList.add('out'), ms || 2600); setTimeout(() => el.remove(), (ms || 2600) + 400);
}
function confetti(n) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('#confetti'); const ctx = cv.getContext('2d'); const W = cv.width = innerWidth, H = cv.height = innerHeight;
  const colors = ['#ff5c8a', '#ff9f1c', '#ffd23f', '#3fb8aa', '#6f9bff', '#a66cff', '#ffffff'];
  const ps = Array.from({ length: n || 140 }, () => ({ x: W / 2 + (Math.random() - .5) * 120, y: H * 0.35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, s: Math.random() * 8 + 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: colors[Math.floor(Math.random() * colors.length)] }));
  let frames = 0; cv.style.display = 'block';
  (function tick() {
    ctx.clearRect(0, 0, W, H);
    ps.forEach(p => { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vx *= .99; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); ctx.restore(); });
    if (++frames < 150) requestAnimationFrame(tick); else { ctx.clearRect(0, 0, W, H); cv.style.display = 'none'; }
  })();
}
const visibleFresh = res => (res.fresh || []).filter(f => !f.a.spicy || S.settings.spicy);
function celebrate(res) {
  if (!res) return;
  confetti(res.levelUp ? 260 : 150);
  visibleFresh(res).forEach((f, i) => setTimeout(() => toast(f.a.emoji + (f.who === S.me ? ' Badge unlocked: ' : ' ' + S.names[f.who] + ' unlocked: ') + f.a.name, 3200), 600 + i * 900));
  if (res.levelUp) setTimeout(() => toast('🎉 Level ' + res.levelUp + ' reached!', 3200), 300);
}

/* ---------- modal ---------- */
function modal(html, cls) {
  const m = $('#modal'); m.innerHTML = '<div class="sheet ' + (cls || '') + '" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div>'; m.classList.add('open'); document.body.classList.add('noscroll');
  const f = $('input,textarea,select', m); if (f && !f.readOnly && f.type !== 'checkbox' && !matchMedia('(pointer:coarse)').matches) f.focus();
}
function closeModal() { const m = $('#modal'); m.classList.remove('open'); m.innerHTML = ''; document.body.classList.remove('noscroll'); }

/* ---------- send / share ---------- */
function showSend(o) {
  const link = linkFor(o.msg);
  sendCtx = { link, text: o.share + '\n' + link, code: encodeMsg(o.msg), onSent: o.onSent };
  modal(`<h2>${o.emoji || '💌'} ${esc(o.title)}</h2><p class="muted">${esc(o.hint)}</p>
    <div class="preview">${esc(o.share)}</div>
    ${navigator.share ? '<button class="btn primary big" data-act="doShare">📤 Share…</button>' : ''}
    <button class="btn ${navigator.share ? '' : 'primary'} big" data-act="doCopy">📋 Copy link</button>
    <details class="tiny"><summary>Show link / code</summary><textarea id="sendLink" readonly rows="4" onclick="this.select()">${esc(link)}</textarea></details>
    <button class="btn ghost" data-act="close">Done</button>`);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fallback */ }
  try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.focus(); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
}
function sentDone() { if (sendCtx && sendCtx.onSent) { sendCtx.onSent(); sendCtx.onSent = null; save(); render(); } }

/* ---------- small components ---------- */
function catChip(c) { const k = CATS[c]; return `<span class="chip cat" style="--c:${k.color}">${k.emoji} ${k.name}</span>`; }
function ptsChip(p) { return `<span class="chip pts">✨ ${p} pts</span>`; }
function diffChip(d) { return `<span class="chip">${DIFFS[d].stars} ${DIFFS[d].short}</span>`; }
function dueChip(due) { const d = dueInfo(due); return d ? `<span class="chip due ${d.cls}">📅 ${d.text}</span>` : ''; }
function bar(pct, cls) { return `<div class="bar ${cls || ''}"><i style="width:${pct}%"></i></div>`; }
function empty(emoji, title, text) { return `<div class="empty"><div class="big-emoji">${emoji}</div><h3>${esc(title)}</h3><p class="muted">${text}</p></div>`; }
function seg(items, cur, act, key, cls) { return `<div class="seg ${cls || ''}">${items.map(([k, t]) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-${key}="${k}">${t}</button>`).join('')}</div>`; }

/* ---------- couple balance: seesaw bars ---------- */
function seesaw(id, title, hv, sv, unit, sub, labelFn) {
  const tot = hv + sv; const diff = tot ? (hv - sv) / tot : 0;
  const angle = Math.max(-13, Math.min(13, diff * 16)); // Harry (left) ahead -> left end goes down
  const hp = tot ? Math.round(hv / tot * 100) : 50;
  const label = labelFn(hv, sv);
  return `<div class="meter" id="${id}" data-h="${hv}" data-s="${sv}"><div class="meter-title">${title}</div>
    <div class="seesaw"><div class="plank" style="transform:rotate(${(-angle).toFixed(1)}deg)">
      <div class="end l" style="--pc:${PCOLOR.harry}"><span class="av">${AV.harry}</span><b class="cnt">${hv}</b><small>${N('harry')}</small></div>
      <div class="board"></div>
      <div class="end r" style="--pc:${PCOLOR.sam}"><span class="av">${AV.sam}</span><b class="cnt">${sv}</b><small>${N('sam')}</small></div></div><div class="pivot"></div></div>
    <div class="share"><i style="width:${hp}%;background:${PCOLOR.harry}"></i><i style="width:${100 - hp}%;background:${PCOLOR.sam}"></i></div>
    <div class="meter-label">${label}</div><div class="meter-sub tiny muted">${sub}</div></div>`;
}
function missionsLabel(h, s) {
  const H = S.names.harry, Sm = S.names.sam;
  if (!h && !s) return 'No missions yet. Who will draw first? 🎬';
  if (h === s) return 'Dead heat! 🤝 Perfectly matched';
  const w = h > s ? H : Sm, d = Math.abs(h - s);
  return esc(w) + (d >= 5 ? ' is crushing it 💪' : d >= 2 ? ' is winning 🏆' : ' is ahead by a nose 👃');
}
function romanceLabel(h, s) {
  const H = S.names.harry, Sm = S.names.sam;
  if (!h && !s) return 'Nobody has been romantic yet… 😏';
  if (h === s) return 'Perfectly in love 💞 all tied up';
  const w = h > s ? H : Sm;
  return esc(w) + ' is winning at romance 💕';
}
function balanceCard() {
  const per = S.settings.period; const t = tally(per);
  const pl = { week: 'this week', month: 'this month', all: 'all time' }[per];
  return `<section class="card balance"><div class="bal-head"><h2>💞 Couple balance</h2></div>
    ${seg([['week', 'This week'], ['month', 'This month'], ['all', 'All time']], per, 'period', 'p', 'small period')}
    ${seesaw('meterMissions', '🎯 Missions completed', t.harry.count, t.sam.count, '', N('harry') + ' ' + t.harry.count + ' · ' + N('sam') + ' ' + t.sam.count + ' (' + pl + ')', missionsLabel)}
    ${seesaw('meterRomance', '💕 Most romantic', t.harry.romPts, t.sam.romPts, 'pts', N('harry') + ' ' + t.harry.romPts + ' pts (' + t.harry.romCount + ') · ' + N('sam') + ' ' + t.sam.romPts + ' pts (' + t.sam.romCount + ') · ' + pl, romanceLabel)}
  </section>`;
}

function heroCard() {
  const p = S.me, xp = earned(p), li = levelInfo(xp), sk = streakInfo(p); const o = partner(); const lo = levelInfo(earned(o));
  return `<section class="hero">
    <div class="hero-top"><div><div class="hero-sub">Hi ${N(p)} ${AV[p]}</div><div class="hero-level">Level ${li.level} · ${esc(li.title)}</div></div><div class="streak" title="Day streak">🔥 ${sk.current}</div></div>
    <div class="hero-pts"><span id="balance">${balance(p)}</span><small>points to spend</small></div>
    ${bar(li.pct, 'light')}
    <div class="hero-foot"><span>${xp} XP</span><span>${li.toNext} XP to level ${li.level + 1}</span></div>
    <div class="hero-partner" id="partnerStat">${AV[o]} ${N(o)}: Level ${lo.level} · ${balance(o)} pts · 🔥 ${streakInfo(o).current}</div>
  </section>`;
}

function missionCard(m, opts) {
  opts = opts || {}; const k = CATS[m.cat]; const hid = hiddenSpicy(m);
  const blurred = isSpicy(m) && m.to === S.me && m.st === 'assigned' && !m.acc;
  const mask = hid ? '<h3>🌶️ Hidden spicy mission</h3><p>Turn on 18+ Spicy mode in Settings to see it.</p>' : `<h3>${esc(m.title)}</h3>${m.desc ? `<p>${esc(m.desc)}</p>` : ''}`;
  const dirChip = m.from === S.me ? `<span class="chip dir">📤 to ${N(m.to)}</span>` : `<span class="chip dir">💌 from ${N(m.from)}</span>`;
  return `<article class="card mission ${blurred ? 'blurred' : ''} ${isSpicy(m) ? 'spicy' : ''}" style="--c:${k.color}" data-id="${m.id}"><div class="m-emoji">${k.emoji}</div><div class="m-body">
    <div class="m-text ${blurred ? 'blur' : ''}">${mask}</div>
    <div class="chips">${opts.noDir ? '' : dirChip}${catChip(m.cat)}${diffChip(m.diff)}${ptsChip(m.pts)}${m.rep ? '<span class="chip">🔁 Repeatable</span>' : ''}${m.rm && m.cat !== 'rom' && m.cat !== 'spicy' ? '<span class="chip">💕 Romantic</span>' : ''}${opts.noDue ? '' : dueChip(m.due)}${opts.extra || ''}</div>
    ${blurred ? `<p class="note">🌶️ ${N(m.from)} sent you something spicy. It is totally optional and should suit how you're feeling. Accept to reveal, or Pass with no penalty. 💕</p>` : ''}
    ${!blurred && m.note && !hid ? `<p class="note">💬 ${esc(m.note)}</p>` : ''}${opts.notes || ''}${opts.actions ? `<div class="card-actions">${opts.actions}</div>` : ''}</div></article>`;
}
/* actions for a mission assigned to me */
function myActions(m) {
  if (isSpicy(m) && !m.acc) return `<button class="btn primary" data-act="accept" data-id="${m.id}">Accept 🌶️</button><button class="btn" data-act="pass" data-id="${m.id}">Pass 🙌</button>`;
  const pass = isSpicy(m) ? `<button class="btn" data-act="pass" data-id="${m.id}">Pass 🙌</button>` : '';
  return `<button class="btn primary" data-act="claim" data-id="${m.id}">${m.trust ? 'Mark complete ✅' : 'Claim it 🙋'}</button>${pass}`;
}
const sec = (t, arr, fn) => arr.length ? `<h2 class="sec">${t} <span class="count">${arr.length}</span></h2>` + arr.map(fn).join('') : '';

/* ---------- views ---------- */
function viewOnboarding() {
  return `<div class="onboard"><div class="logo-big">💌</div><h1>Mission: Us</h1><p class="muted center">Little missions. Big love. Send each other missions, earn points, unlock rewards and collect badges.</p>
  <p class="center"><b>Who is holding this phone?</b></p>
  <div class="role-pick">
    <button class="role" data-act="pickMe" data-me="harry"><span>🧢</span><b>I’m Harry</b><small>This is Harry’s phone</small></button>
    <button class="role" data-act="pickMe" data-me="sam"><span>🌸</span><b>I’m Sam</b><small>This is Sam’s phone</small></button>
  </div><p class="tiny center muted">Got a link or code already? <a href="#" data-act="paste">Paste it here</a></p></div>`;
}
function openNames(me) {
  modal(`<h2>${AV[me]} Hi ${me === 'harry' ? 'Harry' : 'Sam'}!</h2><p class="muted">Check the names. You can change them later.</p>
    <label>Harry’s name<input id="nH" value="${esc(S.names.harry)}" maxlength="24" autocomplete="off"></label>
    <label>Sam’s name<input id="nS" value="${esc(S.names.sam)}" maxlength="24" autocomplete="off"></label>
    <button class="btn primary big" data-act="startApp" data-me="${me}">Let’s go! 🚀</button><button class="btn ghost" data-act="close">Back</button>`);
}

function viewHome() {
  const me = S.me, o = partner(); let h = '';
  if (S.syncWarn) h += `<div class="banner warn" data-act="syncWarn"><b>⚠️ Tallies differ from ${N(o)}’s phone</b><span>A link (like an approval) may not have been opened yet. Tap for details.</span><u>Why?</u></div>`;
  h += balanceCard() + heroCard();
  if (S.dirtySync || (!S.invited && !S.linked)) h += `<div class="banner" data-act="syncSam"><b>${S.invited || S.linked ? '🔄 Send ' + N(o) + ' an update' : '💌 Step 1: Link up with ' + N(o)}</b><span>${S.invited || S.linked ? 'Names or custom rewards changed.' : 'Send a hello link so your apps connect.'}</span><u>Send</u></div>`;
  const list = instList();
  const toOk = list.filter(m => m.from === me && m.st === 'claimed').sort((a, b) => b.tClaimed - a.tClaimed);
  h += `<h2 class="sec">Waiting for your OK <span class="count">${toOk.length}</span></h2>`;
  h += toOk.length ? toOk.map(m => missionCard(m, { notes: m.claimNote ? `<p class="note">📝 ${N(m.to)}: “${esc(m.claimNote)}”</p>` : '', actions: `<button class="btn primary" data-act="review" data-id="${m.id}">Review ✅</button>` })).join('') : empty('🕊️', 'All caught up', N(o) + ' has not claimed anything for you to approve.');
  const mine = list.filter(m => m.to === me && m.st === 'assigned').sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1);
  const bad = list.filter(m => m.to === me && m.st === 'declined');
  h += `<h2 class="sec">Your missions <span class="count">${mine.length}</span></h2>`;
  h += mine.length ? mine.map(m => missionCard(m, { actions: myActions(m) })).join('') : empty('🎉', 'Nothing to do!', 'No open missions. Send ' + N(o) + ' one, or ask for one back!');
  h += sec('Not quite…', bad, m => missionCard(m, { notes: m.gmNote ? `<p class="note">💬 ${N(m.from)}: “${esc(m.gmNote)}”</p>` : '', actions: `<button class="btn primary" data-act="retry" data-id="${m.id}">Try again 💪</button>` }));
  const sentActive = list.filter(m => m.from === me && (m.st === 'assigned' || m.st === 'declined')).sort((a, b) => b.tAssigned - a.tAssigned);
  h += sec('You sent · waiting for ' + N(o), sentActive, m => missionCard(m, { extra: m.st === 'declined' ? '<span class="chip late">🙈 Not quite</span>' : '', actions: `<button class="btn" data-act="resend" data-id="${m.id}">📤 Send again</button>` }));
  const waiting = list.filter(m => m.to === me && m.st === 'claimed');
  h += sec('Waiting for ' + N(o) + ' to approve', waiting, m => missionCard(m, { actions: `<button class="btn" data-act="resend" data-id="${m.id}">📤 Send claim again</button>` }));
  h += `<div class="row"><button class="btn primary" data-act="surprise">🎲 Surprise mission for ${N(o)}</button><button class="btn" data-act="goSend">Browse missions</button></div>`;
  const recent = S.log.slice(-4).reverse();
  if (recent.length) h += `<h2 class="sec">Recent</h2><div class="card list">${recent.map(l => `<div class="li"><span>${l.emoji}</span><div><b>${esc(logText(l))}</b><small>${fmtDay(l.t)} · ${fmtTime(l.t)}</small></div></div>`).join('')}</div>`;
  return h;
}

function sendListHTML() {
  const o = partner(); const q = ui.q.trim().toLowerCase(); let defs = libraryFor(o);
  if (ui.cat === 'custom') defs = defs.filter(d => d.custom); else if (ui.cat !== 'all') defs = defs.filter(d => d.cat === ui.cat);
  if (q) defs = defs.filter(d => (d.title + ' ' + d.desc).toLowerCase().includes(q));
  if (!defs.length) return empty('🔎', 'No missions found', 'Try a different category, or write your own!');
  return defs.map(d => {
    const n = timesDone(d.id, o); const active = instList().some(m => m.lib === d.id && m.to === o && (m.st === 'assigned' || m.st === 'claimed'));
    const done = n > 0 && !d.rep;
    const extra = (n ? `<span class="chip ok">✅ Done ×${n}</span>` : '') + (active ? '<span class="chip soon">⏳ Active</span>' : '');
    const m = Object.assign({ from: S.me, to: o, st: 'library', acc: true }, d);
    return missionCard(m, { noDue: true, noDir: true, extra, actions: `<button class="btn primary" data-act="assign" data-id="${d.id}">${done ? 'Send again' : 'Send to ' + N(o)} 💌</button>${d.custom ? `<button class="btn" data-act="editMission" data-id="${d.id}">Edit</button>` : ''}` });
  }).join('');
}
function viewMissions() {
  const me = S.me, o = partner(), list = instList();
  let h = seg([['todo', '📥 To do'], ['send', '💌 Send'], ['sent', '📤 Sent']], ui.mtab, 'mtab', 'm');
  if (ui.mtab === 'todo') {
    const mineL = list.filter(m => m.to === me);
    h += sec('To do', mineL.filter(m => m.st === 'assigned'), m => missionCard(m, { actions: myActions(m) }));
    h += sec('Waiting for ' + N(o), mineL.filter(m => m.st === 'claimed'), m => missionCard(m, { extra: '<span class="chip soon">⏳ Waiting</span>', actions: `<button class="btn" data-act="resend" data-id="${m.id}">📤 Send claim again</button>` }));
    h += sec('Not quite', mineL.filter(m => m.st === 'declined'), m => missionCard(m, { notes: m.gmNote ? `<p class="note">💬 ${esc(m.gmNote)}</p>` : '', actions: `<button class="btn primary" data-act="retry" data-id="${m.id}">Try again 💪</button>` }));
    h += sec('Completed', mineL.filter(m => m.st === 'approved').sort((a, b) => b.tDone - a.tDone).slice(0, 40), m => missionCard(m, { noDue: true, extra: `<span class="chip ok">✅ +${gain(m)} earned</span>` }));
    h += sec('Passed', mineL.filter(m => m.st === 'passed').slice(0, 10), m => missionCard(m, { noDue: true, extra: '<span class="chip">🙌 Passed</span>' }));
    return h + (mineL.length ? '' : empty('📭', 'No missions yet', N(o) + ' can send you missions as links. Tap one and it lands here.'));
  }
  if (ui.mtab === 'sent') {
    const sentL = list.filter(m => m.from === me).sort((a, b) => b.tAssigned - a.tAssigned);
    h += sec('Needs your OK', sentL.filter(m => m.st === 'claimed'), m => missionCard(m, { notes: m.claimNote ? `<p class="note">📝 ${esc(m.claimNote)}</p>` : '', actions: `<button class="btn primary" data-act="review" data-id="${m.id}">Review ✅</button>` }));
    h += sec('Out with ' + N(o), sentL.filter(m => m.st === 'assigned' || m.st === 'declined'), m => missionCard(m, { extra: m.st === 'declined' ? '<span class="chip late">🙈 Not quite</span>' : '', actions: `<button class="btn" data-act="resend" data-id="${m.id}">📤 Send again</button>` }));
    h += sec('Done', sentL.filter(m => m.st === 'approved').slice(0, 40), m => missionCard(m, { noDue: true, extra: `<span class="chip ok">✅ +${gain(m)} to ${N(m.to)}</span>`, actions: m.auto ? '' : `<button class="btn sm" data-act="resend" data-id="${m.id}">📤 Resend verification</button>` }));
    h += sec('Passed', sentL.filter(m => m.st === 'passed'), m => missionCard(m, { noDue: true, extra: '<span class="chip">🙌 Passed. No penalty</span>' }));
    return h + (sentL.length ? '' : empty('📤', 'Nothing sent yet', 'Pick a mission in the Send tab.'));
  }
  const pack = PACK_CATS[o].concat(S.settings.spicy ? ['spicy'] : []);
  const cats = [['all', '✨ All']].concat(pack.map(k => [k, CATS[k].emoji + ' ' + CATS[k].name])).concat([['custom', '🖊️ Mine']]);
  if (ui.cat !== 'all' && ui.cat !== 'custom' && !pack.includes(ui.cat)) ui.cat = 'all';
  return h + `<div class="searchbar"><input id="q" type="search" placeholder="Search ${libraryFor(o).length} missions for ${esc(S.names[o])}…" value="${esc(ui.q)}"><button class="btn primary sm" data-act="newMission">＋ Custom</button></div>
    <div class="chipbar">${cats.map(([k, t]) => `<button class="pill ${ui.cat === k ? 'on' : ''}" data-act="cat" data-cat="${k}">${t}</button>`).join('')}</div><div id="mlist">${sendListHTML()}</div>`;
}

function rewardCards(p, opts) {
  const bal = balance(p); const rws = rewardsFor(p).slice().sort((a, b) => a.cost - b.cost);
  return `<h2 class="sec">${opts.title} <span class="count">${rws.length}</span></h2><div class="grid">` + rws.map(r => {
    const can = bal >= r.cost;
    let btn = '';
    if (opts.redeemable) btn = `<button class="btn sm ${can ? 'primary' : ''}" data-act="redeem" data-id="${r.id}" ${can ? '' : 'disabled'}>${can ? 'Redeem' : 'Need ' + (r.cost - bal) + ' more'}</button>`;
    else if (r.custom && r.by === S.me) btn = `<button class="btn sm" data-act="editReward" data-id="${r.id}">Edit</button>`;
    return `<article class="card reward ${can && opts.redeemable ? '' : 'locked'} ${r.spicy ? 'spicy' : ''}"><div class="r-emoji">${r.emoji}</div><h3>${esc(r.title)}</h3><p>${esc(r.desc)}</p><div class="r-foot"><span class="chip pts">✨ ${r.cost}</span>${r.custom ? '<span class="chip">🖊️ Custom</span>' : ''}${r.spicy ? '<span class="chip">🌶️</span>' : ''}</div>${opts.redeemable ? bar(Math.min(100, bal / r.cost * 100)) : ''}${btn}</article>`;
  }).join('') + '</div>';
}
function redeemList(p, mineView) {
  const rd = S.redeemed.filter(r => r.by === p).sort((a, b) => b.t - a.t); if (!rd.length) return '';
  const pend = rd.filter(r => r.st === 'pending').length;
  return `<h2 class="sec">${mineView ? 'My rewards' : 'Redeemed by ' + N(p)} <span class="count">${pend} to ${mineView ? 'enjoy' : 'deliver'}</span></h2><div class="card list">` + rd.slice(0, 12).map(r => {
    const t = (r.sp && !S.settings.spicy) ? '🌶️ Something private' : esc(r.title);
    const e = (r.sp && !S.settings.spicy) ? '🌶️' : r.emoji;
    return `<div class="li"><span>${e}</span><div><b>${t}</b><small>${fmtDay(r.t)} · −${r.cost} pts · ${r.st === 'pending' ? (mineView ? '⏳ Ready to enjoy' : '⏳ Waiting to be delivered') : '✅ Done'}</small></div>${r.st === 'pending' ? `<button class="btn sm" data-act="rdone" data-id="${r.id}">${mineView ? 'Enjoyed' : 'Delivered'}</button>` + (mineView ? `<button class="btn sm ghost" data-act="rresend" data-id="${r.id}" aria-label="Send again">📤</button>` : '') : ''}</div>`;
  }).join('') + '</div>';
}
function viewRewards() {
  const me = S.me, o = partner();
  let h = seg([['mine', '🎁 My shop'], ['theirs', '💝 For ' + esc(S.names[o])]], ui.rtab, 'rtab', 'r');
  if (S.dirtySync) h += `<div class="banner" data-act="syncSam"><b>🔄 Send ${N(o)} the updated menu</b><span>Custom rewards only appear on their phone after they open the update.</span><u>Send</u></div>`;
  if (ui.rtab === 'mine') {
    h += `<section class="wallet"><div><small>Your points</small><b>✨ ${balance(me)}</b></div></section>`;
    h += redeemList(me, true) + rewardCards(me, { title: 'Rewards shop', redeemable: true });
  } else {
    h += `<section class="wallet"><div><small>${N(o)}’s points</small><b>✨ ${balance(o)}</b></div><button class="btn primary sm" data-act="newReward">＋ Reward</button></section>`;
    h += redeemList(o, false) + rewardCards(o, { title: N(o) + '’s shop (you deliver)', redeemable: false });
  }
  return h;
}

function viewBadges() {
  const p = ui.btab === 'mine' ? S.me : partner(); const st = stats(p); const list = achFor(p);
  const have = list.filter(a => S.ach[p][a.id]).length; const li = levelInfo(earned(p));
  let h = seg([['mine', AV[S.me] + ' Mine'], ['theirs', AV[partner()] + ' ' + esc(S.names[partner()])]], ui.btab, 'btab', 'b');
  h += `<section class="wallet"><div><small>${N(p)}’s badges</small><b>🏅 <span id="badgeCount">${have} / ${list.length}</span></b></div><div class="right"><small>Level</small><b>${li.level}</b></div></section>${bar(have / list.length * 100)}<div class="grid badges">`;
  const sorted = list.slice().sort((a, b) => (S.ach[p][b.id] ? 1 : 0) - (S.ach[p][a.id] ? 1 : 0));
  h += sorted.map(a => {
    const on = !!S.ach[p][a.id]; const [c, g] = achProgress(a, st);
    return `<article class="card badge ${on ? 'on' : 'off'} ${a.spicy ? 'spicy' : ''}"><div class="b-emoji">${on ? a.emoji : '🔒'}</div><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p>${on ? `<small class="muted">Unlocked ${fmtDay(S.ach[p][a.id])}</small>` : `${bar(c / g * 100)}<small class="muted">${c} / ${g}</small>`}</article>`;
  }).join('') + '</div>';
  return h;
}

function viewMore() {
  const o = partner();
  let h = seg([['timeline', '🕰️ Timeline'], ['settings', '⚙️ Settings'], ['help', '❓ Help']], ui.more, 'more', 'more');
  if (ui.more === 'timeline') {
    if (!S.log.length) return h + empty('🕰️', 'Your story starts here', 'Everything you do together will show up on this timeline.');
    let last = ''; const items = S.log.slice().sort((a, b) => b.t - a.t).slice(0, 200);
    h += '<div class="timeline">' + items.map(l => { const dk = dayKey(l.t); const head = dk !== last ? `<h4>${fmtDay(l.t)}</h4>` : ''; last = dk; return head + `<div class="tl"><span class="dot">${l.emoji}</span><div><b>${esc(logText(l))}</b><small>${fmtTime(l.t)}</small></div></div>`; }).join('') + '</div>';
  } else if (ui.more === 'settings') {
    h += `<div class="card form"><h3>This phone</h3><p>You are <b>${AV[S.me]} ${N(S.me)}</b>. Partner: <b>${AV[o]} ${N(o)}</b>.</p>
      <label>Harry’s name<input id="sH" value="${esc(S.names.harry)}" maxlength="24"></label>
      <label>Sam’s name<input id="sS" value="${esc(S.names.sam)}" maxlength="24"></label>
      <button class="btn" data-act="saveNames">Save names</button></div>
      <div class="card form"><h3>Look</h3>${seg([['auto', '🌗 Auto'], ['light', '☀️ Light'], ['dark', '🌙 Dark']], S.settings.theme, 'theme', 'theme', 'small')}</div>
      <div class="card form"><h3>Trust mode</h3><label class="check"><input type="checkbox" id="trust" ${S.settings.trust ? 'checked' : ''} data-act="trust"> Let ${N(o)} mark missions I send as complete herself/himself (no approval needed)</label><p class="tiny muted">Applies to missions you send from now on. They still send a “Tell ${N(S.me)}” link so your app stays in sync.</p></div>
      <div class="card form"><h3>🌶️ 18+ Spicy mode</h3><label class="check"><input type="checkbox" id="spicy" ${S.settings.spicy ? 'checked' : ''} data-act="spicyToggle"> Show flirty, suggestive missions, rewards and badges (adults only)</label><p class="tiny muted">Off by default. You can only send spicy missions with this on. Spicy missions arrive blurred and can always be passed with no penalty. Everything is optional and should suit how you are both feeling (especially during pregnancy).</p></div>
      <div class="card form"><h3>Connect ${N(o)}</h3><p class="tiny muted">Send a hello/update link: names and the custom rewards you wrote for ${N(o)}.</p><button class="btn primary" data-act="syncSam">💌 Send hello / update</button>${S.syncWarn ? '<button class="btn" data-act="syncWarn">⚠️ Tally check</button>' : ''}</div>
      <div class="card form"><h3>Backup &amp; restore</h3><p class="tiny muted">Everything lives on this phone. Back up now and then!</p>
        <button class="btn" data-act="exportDl">⬇️ Download backup (.json)</button>
        ${navigator.canShare ? '<button class="btn" data-act="exportShare">📤 Share backup file</button>' : ''}
        <button class="btn" data-act="exportCopy">📋 Copy backup text</button>
        <button class="btn" data-act="importOpen">⬆️ Restore from backup</button></div>
      <div class="card form danger"><h3>Danger zone</h3><button class="btn danger" data-act="resetAsk">Reset everything</button></div>
      <p class="tiny center muted" id="verLine">Mission: Us v${APP_VERSION} · ${N(S.me)}’s phone · data stays on this phone</p>`;
  } else {
    h += `<div class="card help"><h3>How it works</h3>
      <ol><li>Either of you picks (or writes) a mission and taps <b>Send</b>. A share link is created.</li>
      <li>The other opens the link. The mission lands in their app.</li>
      <li>When it’s done they tap <b>Claim</b> (optional note) and send the link back.</li>
      <li>The sender opens it, taps <b>Approve</b>, and sends back a verification link.</li>
      <li>Opening that link adds the points, XP and badges. Spend points in <b>Rewards</b>!</li></ol>
      <h3>Couple balance</h3><p>The seesaws on Home lean toward whoever has completed more missions, and who has earned more points from romantic missions. Switch between this week, this month and all time.</p>
      <h3>Good to know</h3><ul><li>No accounts, no servers. Data stays on each phone.</li><li>Links can be sent by any app (iMessage, WhatsApp…).</li>
      <li><b>iPhone:</b> add to Home Screen from Safari. If a link opens in Safari instead of the app, use <b>📥 Paste a code</b> in the app.</li>
      <li>All missions are optional and should suit how you’re feeling, especially while Sam is pregnant. Fitness missions are gentle ideas only. Follow your doctor or midwife.</li></ul></div>`;
  }
  return h;
}

/* ---------- render ---------- */
const TABS = [['home', '🏠', 'Home'], ['missions', '🎯', 'Missions'], ['rewards', '🎁', 'Rewards'], ['badges', '🏅', 'Badges'], ['more', '☰', 'More']];
function render() {
  applyTheme();
  const app = $('#app');
  if (!S.me) { app.innerHTML = viewOnboarding(); return; }
  const views = { home: viewHome, missions: viewMissions, rewards: viewRewards, badges: viewBadges, more: viewMore };
  const scroll = $('#view') ? $('#view').scrollTop : 0;
  const pending = instList().filter(m => (m.from === S.me && m.st === 'claimed') || (m.to === S.me && m.st === 'assigned')).length;
  app.innerHTML = `<header class="top"><div class="brand"><span>💌</span><b>Mission: Us</b><span class="role-tag" id="whoami">${AV[S.me]} ${N(S.me)}</span></div><button class="icon-btn" data-act="paste" aria-label="Paste a code">📥</button></header>
  <main id="view" class="view">${views[ui.tab]()}</main>
  <nav class="tabs" aria-label="Main">${TABS.map(([k, e, t]) => `<button class="${ui.tab === k ? 'on' : ''}" data-act="goTab" data-tab="${k}" aria-label="${t}"><span class="te">${e}${k === 'home' && pending ? `<i class="dotbadge">${pending}</i>` : ''}</span><span>${t}</span></button>`).join('')}</nav>`;
  if (scroll) $('#view').scrollTop = scroll;
}

/* ---------- result modal for incoming messages ---------- */
function freshHTML(res) { const f = visibleFresh(res); return f.length ? `<div class="fresh">${f.map(x => `<div class="li"><span>${x.a.emoji}</span><div><b>${x.who === S.me ? '' : esc(S.names[x.who]) + ': '}Badge: ${esc(x.a.name)}</b><small>${esc(x.a.desc)}</small></div></div>`).join('')}</div>` : ''; }
function copyHint() {
  if (isStandalone()) return '';
  return `<p class="tiny muted">Using the home-screen app? ${isIOS() ? 'On iPhone, links open in Safari rather than the app. ' : ''}Copy this code and paste it into the app with 📥.</p><button class="btn sm" data-act="copyIncoming">Copy code</button>`;
}
let lastIncomingCode = '';
function showResult(res) {
  if (!res.ok) { modal(`<h2>😕 ${esc(res.title)}</h2><p>${esc(res.text)}</p><button class="btn primary big" data-act="close">OK</button>`); return; }
  const i = res.inst;
  if (res.kind === 'new') {
    const sp = isSpicy(i) && !i.acc;
    modal(`<div class="center"><div class="big-emoji">${sp ? '🌶️' : '💌'}</div><h2>${esc(res.title)}</h2></div>${missionCard(i, { noDir: true, actions: sp ? myActions(i) : '' })}${sp ? '' : '<button class="btn primary big" data-act="close">Challenge accepted! 💪</button>'}${copyHint()}`);
    confetti(sp ? 30 : 70);
  } else if (res.kind === 'approved') {
    const sp = isSpicy(i) && !S.settings.spicy;
    modal(`<div class="center"><div class="big-emoji">🎉</div><h2>Approved!</h2><p><b>${sp ? '🌶️ A private mission' : esc(i.title)}</b></p><div class="bigpts">+${gain(i)} pts</div>${i.bonus ? `<p class="muted">Includes ${i.bonus} bonus points 🎁</p>` : ''}${i.gmNote ? `<p class="note">💬 ${N(i.from)}: “${esc(i.gmNote)}”</p>` : ''}${i.vc ? `<p class="tiny muted">Verification code <b>${esc(i.vc)}</b></p>` : ''}${res.levelUp ? `<p><b>🎊 Level ${res.levelUp}!</b></p>` : ''}</div>${freshHTML(res)}<button class="btn primary big" data-act="close">Yay! ✨</button>`);
    celebrate(res);
  } else if (res.kind === 'declined') {
    modal(`<div class="center"><div class="big-emoji">🙈</div><h2>Not quite this time</h2><p><b>${hiddenSpicy(i) ? '🌶️ A private mission' : esc(i.title)}</b></p>${i.gmNote ? `<p class="note">💬 ${N(i.from)}: “${esc(i.gmNote)}”</p>` : ''}<p class="muted">No points lost. You can try again!</p></div><button class="btn primary big" data-act="retry" data-id="${i.id}">Try again 💪</button><button class="btn ghost" data-act="close">Later</button>`);
  } else if (res.kind === 'claim') {
    openReview(i.id);
  } else if (res.kind === 'auto') {
    modal(`<div class="center"><div class="big-emoji">🤝</div><h2>${esc(res.title)}</h2><p><b>${hiddenSpicy(i) ? '🌶️ A private mission' : esc(res.text)}</b></p><div class="bigpts">+${i.pts} pts</div>${i.claimNote ? `<p class="note">📝 “${esc(i.claimNote)}”</p>` : ''}<p class="muted">Trust mode: counted automatically.</p></div>${freshHTML(res)}<button class="btn primary big" data-act="close">Nice 💖</button>`);
    celebrate(res);
  } else if (res.kind === 'redeem') {
    const priv = res.redeem.sp && !S.settings.spicy;
    modal(`<div class="center"><div class="big-emoji">🎁</div><h2>${esc(res.title)}</h2><p><b>${priv ? '🌶️ Something private' : esc(res.text)}</b></p><p class="muted">−${res.redeem.cost} pts. Time to deliver! Mark it delivered in the Rewards tab.</p></div>${freshHTML(res)}<button class="btn primary big" data-act="goRewardsTheirs">View rewards</button><button class="btn ghost" data-act="close">OK</button>`);
    confetti(60);
  } else if (res.kind === 'passed') {
    modal(`<div class="center"><div class="big-emoji">🙌</div><h2>${esc(res.title)}</h2><p>${esc(res.text)}</p></div>${freshHTML(res)}<button class="btn primary big" data-act="close">Of course 💕</button>`);
  } else {
    modal(`<div class="center"><div class="big-emoji">${res.kind === 'invite' ? '🤝' : '👍'}</div><h2>${esc(res.title)}</h2><p>${esc(res.text)}</p></div><button class="btn primary big" data-act="close">OK</button>${res.kind === 'invite' ? copyHint() : ''}`);
    if (res.kind === 'invite') confetti(80);
  }
  render();
}

function openReview(id) {
  const m = S.missions[id]; if (!m) return;
  modal(`<h2>🙋 ${N(m.to)} did it?</h2>${missionCard(m, { noDir: true, notes: m.claimNote ? `<p class="note">📝 ${N(m.to)}: “${esc(m.claimNote)}”</p>` : '' })}
    <label>Bonus points <span class="muted">(optional)</span></label><div class="chipbar tight">${[0, 5, 10, 25].map(b => `<button class="pill ${b === 0 ? 'on' : ''}" data-act="bonus" data-b="${b}">${b ? '+' + b : 'None'}</button>`).join('')}</div>
    <label>Message to ${N(m.to)} <span class="muted">(optional)</span><input id="gmNote" maxlength="140" placeholder="So proud of you 💖"></label>
    <button class="btn primary big" data-act="decide" data-id="${id}" data-ok="1">Approve ✅</button><button class="btn" data-act="decide" data-id="${id}" data-ok="0">Not quite 🙈</button><button class="btn ghost" data-act="close">Decide later</button>`);
}

const shareTitle = m => (isSpicy(m) ? '🌶️ something spicy' : m.title);
function sendVerdict(inst) {
  const ok = inst.st === 'approved'; const to = inst.to;
  showSend({ emoji: ok ? '🎉' : '🙈', title: ok ? 'Send the verification' : 'Send your reply', hint: 'Send this link to ' + S.names[to] + '. When they open it, ' + (ok ? 'their points update.' : 'they can try again.'),
    share: ok ? '✅ Approved: ' + shareTitle(inst) + ' (+' + gain(inst) + ' pts)' + (inst.gmNote ? ' · ' + inst.gmNote : '') + '\nOpen to collect your points:' : '🙈 Not quite: ' + shareTitle(inst) + (inst.gmNote ? ' · ' + inst.gmNote : '') + '\nOpen to see:', msg: msgVerdict(inst) });
}
function sendClaim(inst) {
  showSend({ emoji: inst.auto ? '🤝' : '🙋', title: inst.auto ? 'Tell ' + S.names[inst.from] : 'Send your claim to ' + S.names[inst.from], hint: inst.auto ? 'So their app stays in sync, send them this link.' : 'Send this link to ' + S.names[inst.from] + '. They will approve it and send points back.',
    share: (inst.auto ? '🤝 Done: ' : '🙋 I did it! ') + shareTitle(inst) + (inst.claimNote && !isSpicy(inst) ? ' — “' + inst.claimNote + '”' : '') + '\nOpen to ' + (inst.auto ? 'see:' : 'approve:'), msg: msgClaim(inst) });
}
function sendAssign(inst) {
  showSend({ emoji: isSpicy(inst) ? '🌶️' : '💌', title: 'Send to ' + S.names[inst.to], hint: 'Send this link to ' + S.names[inst.to] + '. When they open it, the mission lands in their app.',
    share: isSpicy(inst) ? '🌶️ A little something for you… (optional, you can always pass)\nTap to open:' : '💌 New mission for you: ' + inst.title + ' (' + inst.pts + ' pts)' + (inst.due ? ' · due ' + inst.due : '') + '\nTap to open:', msg: msgAssign(inst) });
}
function sendPass(inst) { showSend({ emoji: '🙌', title: 'Let ' + S.names[inst.from] + ' know', hint: 'A quick, no-pressure heads-up that you passed. No penalty!', share: '🙌 I’m passing on that one. Love you! 💕\nOpen to see:', msg: msgPass(inst) }); }
function sendSync() {
  showSend({ emoji: '💌', title: S.invited || S.linked ? 'Send an update' : 'Say hello to ' + S.names[partner()], hint: 'Sends names and the custom rewards you wrote for ' + S.names[partner()] + '. If they have not installed the app yet, see the Help doc for the link.', share: '💌 ' + S.names[S.me] + ' linked up with you on Mission: Us! Tap to connect:', msg: msgSync(), onSent: () => { S.invited = true; S.dirtySync = false; } });
}
function sendRedeem(r) { showSend({ emoji: r.sp ? '🌶️' : r.emoji, title: 'Tell ' + S.names[partner()], hint: 'Send this link so ' + S.names[partner()] + ' knows what to deliver.', share: r.sp ? '🎁 I redeemed a reward 🌶️ (−' + r.cost + ' pts)\nOpen to see:' : '🎁 I redeemed: ' + r.title + ' (−' + r.cost + ' pts)\nOpen to see:', msg: msgRedeem(r) }); }

/* ---------- spicy consent ---------- */
function spicyConsent(after) {
  modal(`<div class="center"><div class="big-emoji">🌶️</div><h2>18+ Spicy mode</h2></div>
    <p>This unlocks flirty, suggestive missions, rewards and badges for <b>consenting adults</b>. Nothing explicit, just playful.</p>
    <ul class="tiny"><li>Spicy missions arrive <b>blurred</b>, and can be <b>passed any time</b> with no penalty.</li><li>Everything is optional and should suit how you are both feeling, especially during pregnancy.</li><li>You can only <b>send</b> spicy missions while this is on. You can turn it off any time.</li></ul>
    <label class="check"><input type="checkbox" id="spicyOk"> I’m 18 or over, and we’re both happy to play.</label>
    <button class="btn primary big" data-act="spicyConfirm">Turn on 🌶️</button><button class="btn ghost" data-act="spicyCancel">Not now</button>`);
  spicyConsent.after = after || null;
}

/* ---------- forms ---------- */
function assignModal(def, surprise) {
  const o = partner(); const sp = def.cat === 'spicy';
  const active = instList().some(m => m.lib === def.id && m.to === o && (m.st === 'assigned' || m.st === 'claimed'));
  const m = Object.assign({ from: S.me, to: o, st: 'library', acc: true }, def);
  modal(`<h2>${surprise ? '🎲 Surprise!' : '💌 Send mission'}</h2>${missionCard(m, { noDue: true, noDir: true })}
    ${sp ? `<p class="note">🌶️ It will arrive blurred, ${N(o)} can accept or pass with no penalty. Keep it kind and make sure it suits how ${N(o)} is feeling.</p>` : ''}
    ${active ? `<p class="note">⏳ This one is already active with ${N(o)}. Sending again makes a second copy.</p>` : ''}
    <label>Due date <span class="muted">(optional)</span><input id="aDue" type="date"></label>
    <label>Points<input id="aPts" type="number" inputmode="numeric" min="0" max="1000" value="${def.pts}"></label>
    <label>Personal note <span class="muted">(optional)</span><input id="aNote" maxlength="140" placeholder="You've got this, gorgeous"></label>
    <button class="btn primary big" data-act="doAssign" data-id="${def.id}">Create &amp; send 💌</button><button class="btn ghost" data-act="close">Cancel</button>`);
}
function missionForm(def) {
  const o = partner(); def = def || { cat: 'rom', diff: 1, pts: 10, rep: false, rm: true, title: '', desc: '' };
  const cats = PACK_CATS[o].concat(S.settings.spicy ? ['spicy'] : []);
  modal(`<h2>${def.id ? '✏️ Edit mission' : '🖊️ New mission for ' + N(o)}</h2>
    <label>Title<input id="cTitle" maxlength="60" value="${esc(def.title)}" placeholder="e.g. Midnight snack run"></label>
    <label>What to do<textarea id="cDesc" rows="3" maxlength="240" placeholder="Describe the mission…">${esc(def.desc)}</textarea></label>
    <label>Category<select id="cCat">${cats.map(k => `<option value="${k}" ${def.cat === k ? 'selected' : ''}>${CATS[k].emoji} ${CATS[k].name}</option>`).join('')}</select></label>
    <label>Difficulty<select id="cDiff">${Object.entries(DIFFS).map(([k, v]) => `<option value="${k}" ${+k === def.diff ? 'selected' : ''}>${v.stars} ${v.name} (${v.pts} pts)</option>`).join('')}</select></label>
    <label>Points<input id="cPts" type="number" inputmode="numeric" min="1" max="1000" value="${def.pts}"></label>
    <label class="check"><input type="checkbox" id="cRm" ${def.rm ? 'checked' : ''}> 💕 Romantic (counts toward the romance meter)</label>
    <label class="check"><input type="checkbox" id="cRep" ${def.rep ? 'checked' : ''}> 🔁 Repeatable</label>
    <button class="btn primary big" data-act="saveMission" data-id="${def.id || ''}" data-send="1">Save &amp; send 💌</button><button class="btn" data-act="saveMission" data-id="${def.id || ''}">Save only</button>
    ${def.id ? `<button class="btn danger" data-act="delMission" data-id="${def.id}">Delete</button>` : ''}<button class="btn ghost" data-act="close">Cancel</button>`);
  $('#cDiff').addEventListener('change', e => { $('#cPts').value = DIFFS[e.target.value].pts; });
}
function rewardForm(r) {
  r = r || { emoji: '🎁', title: '', desc: '', cost: 50 }; const o = partner();
  modal(`<h2>${r.id ? '✏️ Edit reward' : '🎁 New reward for ' + N(o)}</h2><p class="tiny muted">${N(o)} spends their points on this, and you deliver it.</p>
    <label>Emoji<input id="rEmoji" maxlength="4" value="${esc(r.emoji)}"></label><label>Title<input id="rTitle" maxlength="40" value="${esc(r.title)}" placeholder="e.g. Pizza &amp; movie night"></label>
    <label>Description<input id="rDesc" maxlength="140" value="${esc(r.desc)}" placeholder="What do they get?"></label>
    <label>Cost (points)<input id="rCost" type="number" inputmode="numeric" min="1" max="5000" value="${r.cost}"></label>
    <button class="btn primary big" data-act="saveReward" data-id="${r.id || ''}">Save reward</button>${r.id ? `<button class="btn danger" data-act="delReward" data-id="${r.id}">Delete</button>` : ''}<button class="btn ghost" data-act="close">Cancel</button>`);
}
function pasteModal() {
  modal(`<h2>📥 Paste a code or link</h2><p class="muted">Paste a Mission link or code you received. Works even if the link opened in the wrong place.</p>
    <textarea id="pasteBox" rows="4" placeholder="https://…#m=MSQ1.…"></textarea>
    <button class="btn primary big" data-act="doPaste">Open it</button><button class="btn" data-act="pasteClip">Paste from clipboard</button><button class="btn ghost" data-act="close">Cancel</button>`);
}
function whatsNewModal() {
  modal(`<div class="center"><div class="big-emoji">✨</div><h2>Mission: Us is here!</h2></div>
    <ul><li>🔄 <b>Two-way:</b> you can both send, claim and approve missions.</li><li>⚖️ <b>Couple balance</b> seesaws on Home: who has done more, and who is more romantic.</li><li>🎁 Rewards and 🏅 badges for both of you.</li><li>🌶️ Optional 18+ Spicy mode (off by default) in Settings.</li></ul>
    <p class="muted">${S.me === 'sam' ? 'All your points, history and badges are safe.' : 'All your missions and history are safe.'}</p>
    <button class="btn primary big" data-act="closeWhatsNew">Let’s go! 💖</button>`);
}

/* ---------- actions ---------- */
const actions = {
  close() { closeModal(); },
  closeWhatsNew() { S.whatsNew = false; save(); closeModal(); },
  goTab(d) { ui.tab = d.tab; closeModal(); render(); $('#view').scrollTop = 0; },
  goSend() { ui.tab = 'missions'; ui.mtab = 'send'; closeModal(); render(); },
  goRewardsTheirs() { ui.tab = 'rewards'; ui.rtab = 'theirs'; closeModal(); render(); },
  pickMe(d) { openNames(d.me); },
  startApp(d) {
    S.names.harry = ($('#nH').value.trim() || 'Harry').slice(0, 24); S.names.sam = ($('#nS').value.trim() || 'Sam').slice(0, 24); S.me = d.me;
    addLog('🚀', 'Mission: Us began for ' + S.names[d.me]); save(); closeModal(); confetti(80); render();
  },
  paste() { pasteModal(); },
  async pasteClip() { try { const t = await navigator.clipboard.readText(); $('#pasteBox').value = t; } catch (e) { toast('Long-press in the box and choose Paste'); } },
  doPaste() { const v = $('#pasteBox').value; const msg = decodeInput(v); if (!msg) { toast('No Mission code found in that text'); return; } closeModal(); lastIncomingCode = encodeMsg(msg); showResult(applyMsg(msg)); },
  copyIncoming() { copyText(lastIncomingCode).then(() => toast('Code copied')); },
  cat(d) { ui.cat = d.cat; render(); },
  mtab(d) { ui.mtab = d.m; render(); },
  rtab(d) { ui.rtab = d.r; render(); },
  btab(d) { ui.btab = d.b; render(); },
  period(d) { S.settings.period = d.p; save(); render(); },
  surprise() {
    const o = partner(); const busy = new Set(instList().filter(m => m.to === o && m.st !== 'approved').map(m => m.lib));
    const pool = libraryFor(o).filter(d => d.cat !== 'spicy' && !busy.has(d.id) && (d.rep || timesDone(d.id, o) === 0));
    const d = pool[Math.floor(Math.random() * pool.length)] || libraryFor(o)[0]; assignModal(d, true);
  },
  assign(d) { const def = defById(d.id); if (def) assignModal(def); },
  doAssign(d) {
    const def = defById(d.id); if (!def) return;
    if (def.cat === 'spicy' && !S.settings.spicy) { toast('Turn on 18+ Spicy mode first'); return; }
    const inst = makeInstance(def, { due: $('#aDue').value, pts: Math.max(0, +$('#aPts').value || 0), note: $('#aNote').value.trim() });
    S.missions[inst.id] = inst; addLog('📤', 'Sent to ' + S.names[inst.to] + ': ' + inst.title, null, isSpicy(inst)); save(); render(); sendAssign(inst);
  },
  newMission() { missionForm(); },
  editMission(d) { const def = S.custom.find(x => x.id === d.id); if (def) missionForm(def); },
  saveMission(d) {
    const title = $('#cTitle').value.trim(); if (!title) { toast('Give it a title first'); return; }
    const cat = $('#cCat').value;
    const def = { id: d.id || 'c' + uid(), title, desc: $('#cDesc').value.trim(), cat, diff: +$('#cDiff').value, pts: Math.max(1, +$('#cPts').value || 1), rep: $('#cRep').checked, rm: $('#cRm').checked || cat === 'rom' || cat === 'spicy', for: partner() };
    const i = S.custom.findIndex(x => x.id === def.id); if (i >= 0) S.custom[i] = def; else S.custom.push(def);
    save(); render();
    if (d.send) assignModal(Object.assign({ custom: true }, def)); else { closeModal(); toast('Mission saved ✨'); }
  },
  delMission(d) { S.custom = S.custom.filter(x => x.id !== d.id); save(); closeModal(); render(); toast('Mission deleted'); },
  accept(d) {
    const m = S.missions[d.id]; if (!m) return;
    const go = () => { acceptMission(d.id); closeModal(); render(); toast('Revealed 🌶️'); };
    if (!S.settings.spicy) { spicyConsent(go); return; }
    go();
  },
  pass(d) {
    const m = S.missions[d.id]; if (!m) return;
    const res = passMission(d.id); render(); toast('Passed. No penalty 🙌'); sendPass(res.inst);
  },
  claim(d) {
    const m = S.missions[d.id]; if (!m) return;
    modal(`<h2>${m.trust ? '✅ Mark complete' : '🙋 Claim it!'}</h2>${missionCard(m, { noDue: true, noDir: true })}
      <label>Add a note <span class="muted">(optional)</span><textarea id="claimNote" rows="3" maxlength="200" placeholder="Tell ${N(m.from)} how it went…"></textarea></label>
      <button class="btn primary big" data-act="doClaim" data-id="${m.id}">${m.trust ? 'Complete & collect ✨' : 'Claim & send 📤'}</button><button class="btn ghost" data-act="close">Not yet</button>`);
  },
  doClaim(d) {
    const res = claimMission(d.id, $('#claimNote').value); if (!res) return; render();
    if (res.kind === 'auto') { celebrate(res); toast('+' + res.inst.pts + ' pts! 🎉'); }
    sendClaim(res.inst);
  },
  retry(d) { const m = S.missions[d.id]; if (!m) return; m.st = 'assigned'; m.wasDeclined = true; save(); closeModal(); render(); toast('Back on your list 💪'); },
  resend(d) {
    const m = S.missions[d.id]; if (!m) return;
    if (m.from === S.me) (m.st === 'approved' || m.st === 'declined') ? sendVerdict(m) : sendAssign(m);
    else if (m.st === 'passed') sendPass(m); else sendClaim(m);
  },
  review(d) { openReview(d.id); },
  bonus(d, el) { $$('[data-act=bonus]').forEach(b => b.classList.remove('on')); el.classList.add('on'); },
  decide(d) {
    const bonus = +(($('[data-act=bonus].on') || {}).dataset || {}).b || 0; const ok = d.ok === '1';
    const res = decideMission(d.id, ok, bonus, $('#gmNote').value); if (!res) return; render();
    if (ok) { confetti(100); visibleFresh(res).forEach(f => toast(f.a.emoji + ' ' + S.names[f.who] + ' unlocked: ' + f.a.name, 3000)); }
    sendVerdict(res.inst);
  },
  redeem(d) {
    const rw = rewardById(d.id); if (!rw) return;
    modal(`<div class="center"><div class="big-emoji">${rw.emoji}</div><h2>${esc(rw.title)}</h2><p>${esc(rw.desc)}</p><p>Spend <b>✨ ${rw.cost}</b> points? You’ll have <b>${balance(S.me) - rw.cost}</b> left.</p></div><button class="btn primary big" data-act="doRedeem" data-id="${rw.id}">Yes, redeem! 🎁</button><button class="btn ghost" data-act="close">Not now</button>`);
  },
  doRedeem(d) {
    const rw = rewardById(d.id); const res = rw && redeemReward(rw); if (!res) { toast('Not enough points yet'); return; }
    render(); celebrate(res); sendRedeem(res.r);
  },
  rdone(d) { const r = S.redeemed.find(x => x.id === d.id); if (r) { r.st = 'done'; addLog('✅', (r.by === S.me ? 'Enjoyed: ' : 'Delivered: ') + r.title, null, r.sp); save(); render(); toast('Marked ✅'); } },
  rresend(d) { const r = S.redeemed.find(x => x.id === d.id); if (r) sendRedeem(r); },
  newReward() { rewardForm(); },
  editReward(d) { const r = S.rewardsCustom.find(x => x.id === d.id); if (r) rewardForm(r); },
  saveReward(d) {
    const title = $('#rTitle').value.trim(); if (!title) { toast('Give it a title first'); return; }
    const r = { id: d.id || 'cx' + uid(), emoji: $('#rEmoji').value.trim() || '🎁', title, desc: $('#rDesc').value.trim(), cost: Math.max(1, +$('#rCost').value || 1), by: S.me, for: partner() };
    const i = S.rewardsCustom.findIndex(x => x.id === r.id); if (i >= 0) S.rewardsCustom[i] = r; else S.rewardsCustom.push(r);
    S.dirtySync = true; save(); closeModal(); render(); toast('Reward saved 🎁');
  },
  delReward(d) { S.rewardsCustom = S.rewardsCustom.filter(x => x.id !== d.id); S.dirtySync = true; save(); closeModal(); render(); },
  syncSam() { sendSync(); },
  syncWarn() {
    const w = S.syncWarn; if (!w) { toast('Everything matches ✅'); return; }
    const rows = [['Missions done', 0, 1], ['Romance pts', 2, 3], ['Points earned', 4, 5], ['Points spent', 6, 7]];
    modal(`<h2>⚠️ Tally check</h2><p class="muted">These numbers should match on both phones. A difference usually means a link (an approval, claim or reward) has not been opened yet. Ask ${N(partner())} to resend it, then it will fix itself.</p>
      <table class="tally"><tr><th></th><th>${N('harry')} (here)</th><th>${N('harry')} (theirs)</th><th>${N('sam')} (here)</th><th>${N('sam')} (theirs)</th></tr>${rows.map(([n, a, b]) => `<tr><td>${n}</td><td>${w.mine[a]}</td><td class="${w.mine[a] !== w.theirs[a] ? 'diff' : ''}">${w.theirs[a]}</td><td>${w.mine[b]}</td><td class="${w.mine[b] !== w.theirs[b] ? 'diff' : ''}">${w.theirs[b]}</td></tr>`).join('')}</table>
      <button class="btn" data-act="dismissWarn">Dismiss</button><button class="btn ghost" data-act="close">Close</button>`);
  },
  dismissWarn() { S.syncWarn = null; save(); closeModal(); render(); },
  more(d) { ui.more = d.more; render(); },
  theme(d) { S.settings.theme = d.theme; save(); render(); },
  trust(d, el) { S.settings.trust = el.checked; save(); toast(el.checked ? 'Trust mode on 🤝 for missions you send' : 'Trust mode off'); },
  spicyToggle(d, el) {
    if (el.checked) { el.checked = false; spicyConsent(() => { render(); }); }
    else { S.settings.spicy = false; save(); toast('Spicy mode off'); render(); }
  },
  spicyConfirm() {
    if (!$('#spicyOk').checked) { toast('Please tick the box to confirm'); return; }
    S.settings.spicy = true; save(); const after = spicyConsent.after; spicyConsent.after = null; closeModal(); render(); toast('Spicy mode on 🌶️'); if (after) after();
  },
  spicyCancel() { spicyConsent.after = null; closeModal(); render(); },
  saveNames() { S.names.harry = $('#sH').value.trim() || S.names.harry; S.names.sam = $('#sS').value.trim() || S.names.sam; S.dirtySync = true; save(); render(); toast('Saved 💖'); },
  exportDl() {
    const blob = new Blob([exportJSON()], { type: 'application/json' }); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'mission-us-backup-' + dayKey(now()) + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Backup downloaded ⬇️');
  },
  async exportShare() {
    try { const f = new File([exportJSON()], 'mission-us-backup-' + dayKey(now()) + '.json', { type: 'application/json' }); if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: 'Mission: Us backup' }); else toast('Sharing files isn’t supported here. Use Download.'); } catch (e) { /* cancelled */ }
  },
  exportCopy() { copyText(exportJSON()).then(ok => toast(ok ? 'Backup copied 📋' : 'Copy failed. Use Download instead.')); },
  importOpen() {
    modal(`<h2>⬆️ Restore backup</h2><p class="note">This replaces everything on this phone with the backup. Backups from Mission: Sam v1.0.0 work too.</p>
      <input type="file" id="impFile" accept="application/json,.json"><label>…or paste the backup text<textarea id="impText" rows="4"></textarea></label>
      <button class="btn primary big" data-act="doImport">Restore</button><button class="btn ghost" data-act="close">Cancel</button>`);
  },
  async doImport() {
    try {
      const f = $('#impFile').files[0]; const text = f ? await f.text() : $('#impText').value;
      if (!text.trim()) { toast('Choose a file or paste text'); return; }
      importJSON(text); closeModal(); ui.tab = 'home'; render(); toast('Backup restored ✅'); confetti(60);
    } catch (e) { toast(e.message || 'Could not import'); }
  },
  resetAsk() { modal(`<h2>⚠️ Reset everything?</h2><p>This deletes all missions, points and badges on <b>this phone</b>. Tip: download a backup first.</p><button class="btn danger big" data-act="doReset">Yes, erase it all</button><button class="btn ghost" data-act="close">Cancel</button>`); },
  doReset() { resetAll(); closeModal(); ui.tab = 'home'; render(); },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  if (el.tagName === 'A') e.preventDefault();
  if (el.tagName === 'INPUT') { const fn = actions[el.dataset.act]; if (fn) fn(el.dataset, el, e); return; }
  const fn = actions[el.dataset.act]; if (fn && !(el.disabled)) fn(el.dataset, el, e);
});
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; $('#mlist').innerHTML = sendListHTML(); } });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('click', e => { const el = e.target.closest('[data-act=doShare]'); if (el && sendCtx) { navigator.share({ title: 'Mission: Us', text: sendCtx.text }).then(sentDone).catch(() => { }); } if (e.target.closest('[data-act=doCopy]') && sendCtx) { copyText(sendCtx.link).then(ok => { toast(ok ? 'Link copied 📋' : 'Press and hold the link below to copy'); if (ok) sentDone(); }); } });

/* ---------- incoming links ---------- */
function handleHash() {
  const h = location.hash; if (!h || h.length < 8) return;
  const msg = decodeInput(h);
  history.replaceState(null, '', location.pathname + location.search);
  if (!msg) { showResult(bad('That link looks broken', 'The link may have been cut off when it was shared. Ask for it to be sent again.')); return; }
  lastIncomingCode = encodeMsg(msg);
  showResult(applyMsg(msg));
}
window.addEventListener('hashchange', handleHash);
matchMedia('(prefers-color-scheme: dark)').addEventListener && matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ---------- boot ---------- */
function boot() {
  applyTheme(); render();
  if (location.hash.length > 7) handleHash(); else if (S.me && S.whatsNew) whatsNewModal();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      window.__swReg = reg;
      reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('✨ Update ready. It will apply next time you open the app.', 4000); }); });
    }).catch(err => console.warn('SW failed', err));
  }
  window.MSQ = { get state() { return S; }, applyMsg, linkFor, stats, balance, tally, digest };
}
boot();
