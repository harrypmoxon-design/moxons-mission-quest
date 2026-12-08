/* Mission: Sam — UI */
'use strict';

const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isGM = () => S.role === 'gm';
const ui = { tab: 'home', cat: 'all', q: '', more: 'timeline', rewardsFilter: 'all' };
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
function celebrate(res) {
  if (!res) return;
  confetti(res.levelUp ? 260 : 150);
  (res.fresh || []).forEach((a, i) => setTimeout(() => toast(a.emoji + ' Badge unlocked: ' + a.name, 3200), 600 + i * 900));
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

function heroCard() {
  const xp = earned(), li = levelInfo(xp), sk = streakInfo();
  const who = isGM() ? S.names.pl + '’s progress' : 'Hi ' + S.names.pl + ' 👋';
  return `<section class="hero">
    <div class="hero-top"><div><div class="hero-sub">${esc(who)}</div><div class="hero-level">Level ${li.level} · ${esc(li.title)}</div></div><div class="streak" title="Day streak">🔥 ${sk.current}</div></div>
    <div class="hero-pts"><span id="balance">${balance()}</span><small>points to spend</small></div>
    ${bar(li.pct, 'light')}
    <div class="hero-foot"><span>${xp} XP</span><span>${li.toNext} XP to level ${li.level + 1}</span></div>
  </section>`;
}

function missionCard(m, opts) {
  opts = opts || {};
  const k = CATS[m.cat]; let actions = '';
  if (opts.actions) actions = `<div class="card-actions">${opts.actions}</div>`;
  return `<article class="card mission" style="--c:${k.color}" data-id="${m.id}"><div class="m-emoji">${k.emoji}</div><div class="m-body">
    <h3>${esc(m.title)}</h3>${m.desc ? `<p>${esc(m.desc)}</p>` : ''}
    <div class="chips">${catChip(m.cat)}${diffChip(m.diff)}${ptsChip(m.pts)}${m.rep ? '<span class="chip">🔁 Repeatable</span>' : ''}${opts.noDue ? '' : dueChip(m.due)}${opts.extra || ''}</div>
    ${m.note ? `<p class="note">💬 ${esc(m.note)}</p>` : ''}${opts.notes || ''}${actions}</div></article>`;
}

/* ---------- views ---------- */
function viewOnboarding() {
  return `<div class="onboard"><div class="logo-big">💌</div><h1>Mission: Sam</h1><p class="muted center">Little missions. Big love. Earn points, unlock rewards, collect badges.</p>
  <div class="role-pick">
    <button class="role" data-act="pickRole" data-role="gm"><span>🎮</span><b>Game Master</b><small>I assign the missions and approve them</small></button>
    <button class="role" data-act="pickRole" data-role="player"><span>🦸‍♀️</span><b>Player</b><small>I complete missions and win rewards</small></button>
  </div><p class="tiny center muted">Got a link or code already? <a href="#" data-act="paste">Paste it here</a></p></div>`;
}
function openNames(role) {
  modal(`<h2>${role === 'gm' ? '🎮 Game Master setup' : '🦸‍♀️ Player setup'}</h2>
    <label>Game Master’s name<input id="nGM" value="${esc(S.names.gm)}" maxlength="24" autocomplete="off"></label>
    <label>Player’s name<input id="nPL" value="${esc(S.names.pl)}" maxlength="24" autocomplete="off"></label>
    ${role === 'player' ? '<p class="tiny muted">If the Game Master sends you an invite link it will fill these in for you.</p>' : ''}
    <button class="btn primary big" data-act="startApp" data-role="${role}">Let’s go! 🚀</button><button class="btn ghost" data-act="close">Back</button>`);
}

function viewHome() {
  let h = heroCard();
  const list = instList();
  if (isGM()) {
    if (S.dirtySync || !S.invited) h += `<div class="banner" data-act="syncSam"><b>${S.invited ? '🔄 Send ' + esc(S.names.pl) + ' an update' : '💌 Step 1: Invite ' + esc(S.names.pl)}</b><span>${S.invited ? 'Rewards or settings changed.' : 'Send her the invite link so her app connects to yours.'}</span><u>Send</u></div>`;
    const pending = list.filter(m => m.st === 'claimed').sort((a, b) => b.tClaimed - a.tClaimed);
    h += `<h2 class="sec">Waiting for your OK <span class="count">${pending.length}</span></h2>`;
    h += pending.length ? pending.map(m => missionCard(m, { notes: m.claimNote ? `<p class="note">📝 ${esc(S.names.pl)}: “${esc(m.claimNote)}”</p>` : '', actions: `<button class="btn primary" data-act="review" data-id="${m.id}">Review ✅</button>` })).join('') : empty('🕊️', 'All caught up', S.names.pl + ' hasn’t claimed anything yet.');
    const active = list.filter(m => m.st === 'assigned' || m.st === 'declined').sort((a, b) => b.tAssigned - a.tAssigned);
    h += `<h2 class="sec">${esc(S.names.pl)}’s active missions <span class="count">${active.length}</span></h2>`;
    h += active.length ? active.map(m => missionCard(m, { extra: m.st === 'declined' ? '<span class="chip late">🙈 Not quite</span>' : '', actions: `<button class="btn" data-act="resend" data-id="${m.id}">📤 Send again</button>` })).join('') : empty('🎲', 'No active missions', 'Pick one in the Missions tab, or try a surprise!') ;
    h += `<div class="row"><button class="btn primary" data-act="surprise">🎲 Surprise mission</button><button class="btn" data-act="goTab" data-tab="missions">Browse missions</button></div>`;
  } else {
    const todo = list.filter(m => m.st === 'assigned').sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1);
    const wait = list.filter(m => m.st === 'claimed');
    const bad = list.filter(m => m.st === 'declined');
    if (!S.pair || (!list.length && !S.invited && S.log.length === 0)) h += `<div class="banner static"><b>💌 Waiting for your first mission</b><span>When ${esc(S.names.gm)} sends you a link, just tap it. You can also paste a code with the 📥 button above.</span></div>`;
    h += `<h2 class="sec">Your missions <span class="count">${todo.length}</span></h2>`;
    h += todo.length ? todo.map(m => missionCard(m, { actions: `<button class="btn primary" data-act="claim" data-id="${m.id}">${S.settings.trust ? 'Mark complete ✅' : 'Claim it 🙋‍♀️'}</button>` })).join('') : empty('🎉', 'Nothing to do!', 'No open missions. Maybe ask ' + esc(S.names.gm) + ' for a new one?');
    if (bad.length) { h += `<h2 class="sec">Not quite…</h2>` + bad.map(m => missionCard(m, { notes: m.gmNote ? `<p class="note">💬 ${esc(S.names.gm)}: “${esc(m.gmNote)}”</p>` : '', actions: `<button class="btn primary" data-act="retry" data-id="${m.id}">Try again 💪</button>` })).join(''); }
    if (wait.length) { h += `<h2 class="sec">Waiting for ${esc(S.names.gm)} <span class="count">${wait.length}</span></h2>` + wait.map(m => missionCard(m, { actions: `<button class="btn" data-act="resend" data-id="${m.id}">📤 Send claim again</button>` })).join(''); }
  }
  const recent = S.log.slice(-4).reverse();
  if (recent.length) h += `<h2 class="sec">Recent</h2><div class="card list">${recent.map(l => `<div class="li"><span>${l.emoji}</span><div><b>${esc(l.text)}</b><small>${fmtDay(l.t)} · ${fmtTime(l.t)}</small></div></div>`).join('')}</div>`;
  return h;
}

function missionListHTML() {
  const q = ui.q.trim().toLowerCase(); let defs = allMissionDefs();
  if (ui.cat === 'custom') defs = defs.filter(d => d.custom); else if (ui.cat !== 'all') defs = defs.filter(d => d.cat === ui.cat);
  if (q) defs = defs.filter(d => (d.title + ' ' + d.desc).toLowerCase().includes(q));
  if (!defs.length) return empty('🔎', 'No missions found', 'Try a different category, or create your own!');
  return defs.map(d => {
    const n = timesDone(d.id); const active = instList().some(m => m.lib === d.id && (m.st === 'assigned' || m.st === 'claimed'));
    const done = n > 0 && !d.rep;
    const extra = (n ? `<span class="chip ok">✅ Done ×${n}</span>` : '') + (active ? '<span class="chip soon">⏳ Active</span>' : '');
    return missionCard(d, { noDue: true, extra, actions: `<button class="btn primary" data-act="assign" data-id="${d.id}">${done ? 'Send again' : 'Send to ' + esc(S.names.pl)} 💌</button>${d.custom ? `<button class="btn" data-act="editMission" data-id="${d.id}">Edit</button>` : ''}` });
  }).join('');
}
function viewMissions() {
  if (!isGM()) {
    const list = instList(); const sec = (t, arr, fn) => arr.length ? `<h2 class="sec">${t} <span class="count">${arr.length}</span></h2>` + arr.map(fn).join('') : '';
    let h = sec('To do', list.filter(m => m.st === 'assigned'), m => missionCard(m, { actions: `<button class="btn primary" data-act="claim" data-id="${m.id}">${S.settings.trust ? 'Mark complete ✅' : 'Claim it 🙋‍♀️'}</button>` }));
    h += sec('Waiting for ' + esc(S.names.gm), list.filter(m => m.st === 'claimed'), m => missionCard(m, { extra: '<span class="chip soon">⏳ Waiting</span>', actions: `<button class="btn" data-act="resend" data-id="${m.id}">📤 Send claim again</button>` }));
    h += sec('Not quite', list.filter(m => m.st === 'declined'), m => missionCard(m, { notes: m.gmNote ? `<p class="note">💬 ${esc(m.gmNote)}</p>` : '', actions: `<button class="btn primary" data-act="retry" data-id="${m.id}">Try again 💪</button>` }));
    h += sec('Completed', list.filter(m => m.st === 'approved').sort((a, b) => b.tDone - a.tDone).slice(0, 40), m => missionCard(m, { noDue: true, extra: `<span class="chip ok">✅ +${m.pts + (m.bonus || 0)} earned</span>` }));
    return h || empty('📭', 'No missions yet', S.names.gm + ' will send them as links. Tap one and it appears here.');
  }
  const cats = [['all', '✨ All']].concat(Object.entries(CATS).map(([k, v]) => [k, v.emoji + ' ' + v.name])).concat([['custom', '🖊️ Mine']]);
  return `<div class="searchbar"><input id="q" type="search" placeholder="Search ${MISSIONS.length}+ missions…" value="${esc(ui.q)}"><button class="btn primary sm" data-act="newMission">＋ Custom</button></div>
    <div class="chipbar">${cats.map(([k, t]) => `<button class="pill ${ui.cat === k ? 'on' : ''}" data-act="cat" data-cat="${k}">${t}</button>`).join('')}</div>
    <div id="mlist">${missionListHTML()}</div>`;
}

function viewRewards() {
  const bal = balance(); const rws = allRewards().slice().sort((a, b) => a.cost - b.cost);
  let h = `<section class="wallet"><div><small>${isGM() ? esc(S.names.pl) + '’s points' : 'Your points'}</small><b>✨ ${bal}</b></div>${isGM() ? '<button class="btn primary sm" data-act="newReward">＋ Reward</button>' : ''}</section>`;
  if (isGM() && S.dirtySync) h += `<div class="banner" data-act="syncSam"><b>🔄 Send ${esc(S.names.pl)} the updated menu</b><span>Custom rewards only appear on her phone after she opens the update.</span><u>Send</u></div>`;
  if (S.redeemed.length) {
    const rd = S.redeemed.slice().sort((a, b) => b.t - a.t);
    h += `<h2 class="sec">${isGM() ? 'Redeemed by ' + esc(S.names.pl) : 'My rewards'} <span class="count">${rd.filter(r => r.st === 'pending').length} to enjoy</span></h2><div class="card list">` +
      rd.slice(0, 12).map(r => `<div class="li"><span>${r.emoji}</span><div><b>${esc(r.title)}</b><small>${fmtDay(r.t)} · −${r.cost} pts · ${r.st === 'pending' ? (isGM() ? '⏳ Waiting to be delivered' : '⏳ Ready to enjoy') : '✅ Enjoyed'}</small></div>${r.st === 'pending' ? `<button class="btn sm" data-act="rdone" data-id="${r.id}">${isGM() ? 'Delivered' : 'Enjoyed'}</button>` + (isGM() ? '' : `<button class="btn sm ghost" data-act="rresend" data-id="${r.id}" aria-label="Send again">📤</button>`) : ''}</div>`).join('') + '</div>';
  }
  h += `<h2 class="sec">Rewards shop <span class="count">${rws.length}</span></h2><div class="grid">` + rws.map(r => {
    const can = bal >= r.cost;
    const btn = isGM() ? (r.custom ? `<button class="btn sm" data-act="editReward" data-id="${r.id}">Edit</button>` : '') : `<button class="btn sm ${can ? 'primary' : ''}" data-act="redeem" data-id="${r.id}" ${can ? '' : 'disabled'}>${can ? 'Redeem' : 'Need ' + (r.cost - bal) + ' more'}</button>`;
    return `<article class="card reward ${can ? '' : 'locked'}"><div class="r-emoji">${r.emoji}</div><h3>${esc(r.title)}</h3><p>${esc(r.desc)}</p><div class="r-foot"><span class="chip pts">✨ ${r.cost}</span>${r.custom ? '<span class="chip">🖊️ Custom</span>' : ''}</div>${bar(Math.min(100, bal / r.cost * 100))}${btn}</article>`;
  }).join('') + '</div>';
  return h;
}

function viewBadges() {
  const st = stats(); const have = ACHIEVEMENTS.filter(a => S.ach[a.id]).length; const li = levelInfo(earned());
  let h = `<section class="wallet"><div><small>Badges unlocked</small><b>🏅 ${have} / ${ACHIEVEMENTS.length}</b></div><div class="right"><small>Level</small><b>${li.level}</b></div></section>${bar(have / ACHIEVEMENTS.length * 100)}<div class="grid badges">`;
  const sorted = ACHIEVEMENTS.slice().sort((a, b) => (S.ach[b.id] ? 1 : 0) - (S.ach[a.id] ? 1 : 0) || 0);
  h += sorted.map(a => {
    const on = !!S.ach[a.id]; const [c, g] = achProgress(a, st);
    return `<article class="card badge ${on ? 'on' : 'off'}"><div class="b-emoji">${on ? a.emoji : '🔒'}</div><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p>${on ? `<small class="muted">Unlocked ${fmtDay(S.ach[a.id])}</small>` : `${bar(c / g * 100)}<small class="muted">${c} / ${g}</small>`}</article>`;
  }).join('') + '</div>';
  return h;
}

function viewMore() {
  const tabs = [['timeline', '🕰️ Timeline'], ['settings', '⚙️ Settings'], ['help', '❓ Help']];
  let h = `<div class="seg">${tabs.map(([k, t]) => `<button class="${ui.more === k ? 'on' : ''}" data-act="more" data-more="${k}">${t}</button>`).join('')}</div>`;
  if (ui.more === 'timeline') {
    if (!S.log.length) return h + empty('🕰️', 'Your story starts here', 'Everything you do together will show up on this timeline.');
    let last = ''; const items = S.log.slice().sort((a, b) => b.t - a.t).slice(0, 200);
    h += '<div class="timeline">' + items.map(l => { const dk = dayKey(l.t); const head = dk !== last ? `<h4>${fmtDay(l.t)}</h4>` : ''; last = dk; return head + `<div class="tl"><span class="dot">${l.emoji}</span><div><b>${esc(l.text)}</b><small>${fmtTime(l.t)}</small></div></div>`; }).join('') + '</div>';
  } else if (ui.more === 'settings') {
    h += `<div class="card form"><h3>Profile</h3>
      <label>${isGM() ? 'Your name (Game Master)' : 'Game Master’s name'}<input id="sGM" value="${esc(S.names.gm)}" maxlength="24"></label>
      <label>${isGM() ? 'Player’s name' : 'Your name (Player)'}<input id="sPL" value="${esc(S.names.pl)}" maxlength="24"></label>
      <button class="btn" data-act="saveNames">Save names</button></div>
      <div class="card form"><h3>Look</h3><div class="seg small">${['auto', 'light', 'dark'].map(t => `<button class="${S.settings.theme === t ? 'on' : ''}" data-act="theme" data-theme="${t}">${{ auto: '🌗 Auto', light: '☀️ Light', dark: '🌙 Dark' }[t]}</button>`).join('')}</div></div>
      <div class="card form"><h3>Trust mode</h3>${isGM()
        ? `<label class="check"><input type="checkbox" id="trust" ${S.settings.trust ? 'checked' : ''} data-act="trust"> Let ${esc(S.names.pl)} complete missions herself (no approval needed)</label><p class="tiny muted">She still taps “Tell ${esc(S.names.gm)}” so your app stays in sync. Send her an update after changing this.</p>`
        : `<p>${S.settings.trust ? '🤝 Trust mode is <b>on</b>: you can mark missions complete yourself.' : '🔒 Trust mode is <b>off</b>: ' + esc(S.names.gm) + ' approves your claims.'}</p>`}</div>
      ${isGM() ? `<div class="card form"><h3>Connect ${esc(S.names.pl)}</h3><p class="tiny muted">Send an invite/update link: names, trust mode and your custom rewards.</p><button class="btn primary" data-act="syncSam">💌 Send invite / update</button></div>` : ''}
      <div class="card form"><h3>Backup &amp; restore</h3><p class="tiny muted">Everything lives on this phone. Back up now and then!</p>
        <button class="btn" data-act="exportDl">⬇️ Download backup (.json)</button>
        ${navigator.canShare ? '<button class="btn" data-act="exportShare">📤 Share backup file</button>' : ''}
        <button class="btn" data-act="exportCopy">📋 Copy backup text</button>
        <button class="btn" data-act="importOpen">⬆️ Restore from backup</button></div>
      <div class="card form danger"><h3>Danger zone</h3><button class="btn danger" data-act="resetAsk">Reset everything</button></div>
      <p class="tiny center muted">Mission: Sam v${APP_VERSION} · ${isGM() ? 'Game Master' : 'Player'} · data stays on this phone</p>`;
  } else {
    h += `<div class="card help"><h3>How it works</h3>
      <ol><li><b>${esc(S.names.gm)}</b> picks (or writes) a mission and taps <b>Send to ${esc(S.names.pl)}</b>. A share link is created.</li>
      <li><b>${esc(S.names.pl)}</b> opens the link. The mission lands in her app.</li>
      <li>When she’s done she taps <b>Claim</b> (with an optional note) and sends the link back.</li>
      <li><b>${esc(S.names.gm)}</b> opens it, taps <b>Approve</b>, and sends back a verification link.</li>
      <li>She opens that link: points, XP and badges update. Then she spends points in the <b>Rewards</b> shop!</li></ol>
      <h3>Good to know</h3><ul><li>No accounts, no servers. Data stays on each phone.</li><li>Links can be sent by any app (iMessage, WhatsApp, Messenger…).</li>
      <li><b>iPhone:</b> add to Home Screen from Safari. If a link opens in Safari instead of the app, use <b>📥 Paste a code</b> in the app (copy the link first).</li>
      <li>Fitness missions are gentle ideas only. Always follow your doctor or midwife.</li></ul></div>`;
  }
  return h;
}

/* ---------- render ---------- */
const TABS = [['home', '🏠', 'Home'], ['missions', '🎯', 'Missions'], ['rewards', '🎁', 'Rewards'], ['badges', '🏅', 'Badges'], ['more', '☰', 'More']];
function render() {
  applyTheme();
  const app = $('#app');
  if (!S.role) { app.innerHTML = viewOnboarding(); return; }
  const views = { home: viewHome, missions: viewMissions, rewards: viewRewards, badges: viewBadges, more: viewMore };
  const scroll = $('#view') ? $('#view').scrollTop : 0;
  const pending = isGM() ? instList().filter(m => m.st === 'claimed').length : instList().filter(m => m.st === 'assigned').length;
  app.innerHTML = `<header class="top"><div class="brand"><span>💌</span><b>Mission: ${esc(S.names.pl)}</b><span class="role-tag">${isGM() ? '🎮 Game Master' : '🦸‍♀️ Player'}</span></div><button class="icon-btn" data-act="paste" aria-label="Paste a code">📥</button></header>
  <main id="view" class="view">${views[ui.tab]()}</main>
  <nav class="tabs" aria-label="Main">${TABS.map(([k, e, t]) => `<button class="${ui.tab === k ? 'on' : ''}" data-act="goTab" data-tab="${k}" aria-label="${t}"><span class="te">${e}${k === 'home' && pending ? `<i class="dotbadge">${pending}</i>` : ''}</span><span>${t}</span></button>`).join('')}</nav>`;
  if (scroll) $('#view').scrollTop = scroll;
}

/* ---------- result modal for incoming messages ---------- */
function freshHTML(res) { return (res.fresh && res.fresh.length) ? `<div class="fresh">${res.fresh.map(a => `<div class="li"><span>${a.emoji}</span><div><b>Badge: ${esc(a.name)}</b><small>${esc(a.desc)}</small></div></div>`).join('')}</div>` : ''; }
function copyHint() {
  if (isStandalone()) return '';
  return `<p class="tiny muted">Using the home-screen app? ${isIOS() ? 'On iPhone, links open in Safari rather than the app. ' : ''}Copy this code and paste it into the app with 📥.</p><button class="btn sm" data-act="copyIncoming">Copy code</button>`;
}
let lastIncomingCode = '';
function showResult(res) {
  if (!res.ok) { modal(`<h2>😕 ${esc(res.title)}</h2><p>${esc(res.text)}</p><button class="btn primary big" data-act="close">OK</button>`); return; }
  const i = res.inst;
  if (res.kind === 'new') {
    modal(`<div class="center"><div class="big-emoji">💌</div><h2>${esc(res.title)}</h2></div>${missionCard(i, {})}<button class="btn primary big" data-act="close">Challenge accepted! 💪</button>${copyHint()}`);
    confetti(70);
  } else if (res.kind === 'approved') {
    modal(`<div class="center"><div class="big-emoji">🎉</div><h2>Approved!</h2><p><b>${esc(i.title)}</b></p><div class="bigpts">+${i.pts + (i.bonus || 0)} pts</div>${i.bonus ? `<p class="muted">Includes ${i.bonus} bonus points 🎁</p>` : ''}${i.gmNote ? `<p class="note">💬 ${esc(S.names.gm)}: “${esc(i.gmNote)}”</p>` : ''}${i.vc ? `<p class="tiny muted">Verification code <b>${esc(i.vc)}</b></p>` : ''}${res.levelUp ? `<p><b>🎊 Level ${res.levelUp}!</b></p>` : ''}</div>${freshHTML(res)}<button class="btn primary big" data-act="close">Yay! ✨</button>`);
    celebrate(res);
  } else if (res.kind === 'declined') {
    modal(`<div class="center"><div class="big-emoji">🙈</div><h2>Not quite this time</h2><p><b>${esc(i.title)}</b></p>${i.gmNote ? `<p class="note">💬 ${esc(S.names.gm)}: “${esc(i.gmNote)}”</p>` : ''}<p class="muted">No points lost. You can try again!</p></div><button class="btn primary big" data-act="retry" data-id="${i.id}">Try again 💪</button><button class="btn ghost" data-act="close">Later</button>`);
  } else if (res.kind === 'claim') {
    openReview(i.id);
  } else if (res.kind === 'auto') {
    modal(`<div class="center"><div class="big-emoji">🤝</div><h2>${esc(res.title)}</h2><p><b>${esc(res.text)}</b></p><div class="bigpts">+${i.pts} pts</div>${i.claimNote ? `<p class="note">📝 “${esc(i.claimNote)}”</p>` : ''}<p class="muted">Trust mode: counted automatically.</p></div>${freshHTML(res)}<button class="btn primary big" data-act="close">Nice 💖</button>`);
    celebrate(res);
  } else if (res.kind === 'redeem') {
    modal(`<div class="center"><div class="big-emoji">🎁</div><h2>${esc(res.title)}</h2><p><b>${esc(res.text)}</b></p><p class="muted">−${res.redeem.cost} pts. Time to deliver! Mark it delivered in the Rewards tab.</p></div><button class="btn primary big" data-act="goRewards">View rewards</button><button class="btn ghost" data-act="close">OK</button>`);
    confetti(60);
  } else {
    modal(`<div class="center"><div class="big-emoji">${res.kind === 'invite' ? '🤝' : '👍'}</div><h2>${esc(res.title)}</h2><p>${esc(res.text)}</p></div><button class="btn primary big" data-act="close">OK</button>${res.kind === 'invite' ? copyHint() : ''}`);
    if (res.kind === 'invite') confetti(80);
  }
  render();
}

function openReview(id) {
  const m = S.missions[id]; if (!m) return;
  modal(`<h2>🙋‍♀️ ${esc(S.names.pl)} did it?</h2>${missionCard(m, { noDue: false, notes: m.claimNote ? `<p class="note">📝 ${esc(S.names.pl)}: “${esc(m.claimNote)}”</p>` : '' })}
    <label>Bonus points <span class="muted">(optional)</span></label><div class="chipbar tight">${[0, 5, 10, 25].map(b => `<button class="pill ${b === 0 ? 'on' : ''}" data-act="bonus" data-b="${b}">${b ? '+' + b : 'None'}</button>`).join('')}</div>
    <label>Message to ${esc(S.names.pl)} <span class="muted">(optional)</span><input id="gmNote" maxlength="140" placeholder="So proud of you 💖"></label>
    <button class="btn primary big" data-act="decide" data-id="${id}" data-ok="1">Approve ✅</button><button class="btn" data-act="decide" data-id="${id}" data-ok="0">Not quite 🙈</button><button class="btn ghost" data-act="close">Decide later</button>`);
}

function sendVerdict(inst, hint) {
  const ok = inst.st === 'approved';
  showSend({ emoji: ok ? '🎉' : '🙈', title: ok ? 'Send the verification' : 'Send your reply', hint: hint || ('Send this link to ' + S.names.pl + '. When she opens it, ' + (ok ? 'her points update.' : 'she can try again.')),
    share: ok ? '✅ Approved: ' + inst.title + ' (+' + (inst.pts + (inst.bonus || 0)) + ' pts)' + (inst.gmNote ? ' · ' + inst.gmNote : '') + '\nOpen to collect your points:' : '🙈 Not quite: ' + inst.title + (inst.gmNote ? ' · ' + inst.gmNote : '') + '\nOpen to see:', msg: msgVerdict(inst) });
}
function sendClaim(inst) {
  showSend({ emoji: inst.auto ? '🤝' : '🙋‍♀️', title: inst.auto ? 'Tell ' + S.names.gm : 'Send your claim to ' + S.names.gm, hint: inst.auto ? 'So his app stays in sync, send him this link.' : 'Send this link to ' + S.names.gm + '. He will approve it and send points back.',
    share: (inst.auto ? '🤝 Done: ' : '🙋‍♀️ I did it! ') + inst.title + (inst.claimNote ? ' — “' + inst.claimNote + '”' : '') + '\nOpen to ' + (inst.auto ? 'see:' : 'approve:'), msg: msgClaim(inst) });
}
function sendAssign(inst) {
  showSend({ emoji: '💌', title: 'Send to ' + S.names.pl, hint: 'Send this link to ' + S.names.pl + '. When she opens it, the mission lands in her app.', share: '💌 New mission for you: ' + inst.title + ' (' + inst.pts + ' pts)' + (inst.due ? ' · due ' + inst.due : '') + '\nTap to open:', msg: msgAssign(inst) });
}
function sendSync() {
  showSend({ emoji: '💌', title: S.invited ? 'Send an update' : 'Invite ' + S.names.pl, hint: 'Sends names, trust mode and your custom rewards. If she hasn’t installed the app yet, see the Help doc for the link.', share: '💌 ' + S.names.gm + ' invited you to Mission: ' + S.names.pl + '! Tap to connect:', msg: msgSync(), onSent: () => { S.invited = true; S.dirtySync = false; } });
}
function sendRedeem(r) { showSend({ emoji: r.emoji, title: 'Tell ' + S.names.gm, hint: 'Send this link so ' + S.names.gm + ' knows what to deliver.', share: '🎁 I redeemed: ' + r.title + ' (−' + r.cost + ' pts)\nOpen to see:', msg: msgRedeem(r) }); }

/* ---------- forms ---------- */
function assignModal(def, surprise) {
  const active = instList().some(m => m.lib === def.id && (m.st === 'assigned' || m.st === 'claimed'));
  modal(`<h2>${surprise ? '🎲 Surprise!' : '💌 Send mission'}</h2>${missionCard(def, { noDue: true })}
    ${active ? `<p class="note">⏳ This one is already active with ${esc(S.names.pl)}. Sending again makes a second copy.</p>` : ''}
    <label>Due date <span class="muted">(optional)</span><input id="aDue" type="date"></label>
    <label>Points<input id="aPts" type="number" inputmode="numeric" min="0" max="1000" value="${def.pts}"></label>
    <label>Personal note <span class="muted">(optional)</span><input id="aNote" maxlength="140" placeholder="You've got this, gorgeous"></label>
    <button class="btn primary big" data-act="doAssign" data-id="${def.id}">Create &amp; send 💌</button><button class="btn ghost" data-act="close">Cancel</button>`);
}
function missionForm(def) {
  def = def || { cat: 'rom', diff: 1, pts: 10, rep: false, title: '', desc: '' };
  modal(`<h2>${def.id ? '✏️ Edit mission' : '🖊️ New mission'}</h2>
    <label>Title<input id="cTitle" maxlength="60" value="${esc(def.title)}" placeholder="e.g. Midnight snack run"></label>
    <label>What to do<textarea id="cDesc" rows="3" maxlength="240" placeholder="Describe the mission…">${esc(def.desc)}</textarea></label>
    <label>Category<select id="cCat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${def.cat === k ? 'selected' : ''}>${v.emoji} ${v.name}</option>`).join('')}</select></label>
    <label>Difficulty<select id="cDiff">${Object.entries(DIFFS).map(([k, v]) => `<option value="${k}" ${+k === def.diff ? 'selected' : ''}>${v.stars} ${v.name} (${v.pts} pts)</option>`).join('')}</select></label>
    <label>Points<input id="cPts" type="number" inputmode="numeric" min="1" max="1000" value="${def.pts}"></label>
    <label class="check"><input type="checkbox" id="cRep" ${def.rep ? 'checked' : ''}> 🔁 Repeatable</label>
    <button class="btn primary big" data-act="saveMission" data-id="${def.id || ''}" data-send="1">Save &amp; send 💌</button><button class="btn" data-act="saveMission" data-id="${def.id || ''}">Save only</button>
    ${def.id ? `<button class="btn danger" data-act="delMission" data-id="${def.id}">Delete</button>` : ''}<button class="btn ghost" data-act="close">Cancel</button>`);
  $('#cDiff').addEventListener('change', e => { $('#cPts').value = DIFFS[e.target.value].pts; });
}
function rewardForm(r) {
  r = r || { emoji: '🎁', title: '', desc: '', cost: 50 };
  modal(`<h2>${r.id ? '✏️ Edit reward' : '🎁 New reward'}</h2>
    <label>Emoji<input id="rEmoji" maxlength="4" value="${esc(r.emoji)}"></label><label>Title<input id="rTitle" maxlength="40" value="${esc(r.title)}" placeholder="e.g. Pizza &amp; movie night"></label>
    <label>Description<input id="rDesc" maxlength="140" value="${esc(r.desc)}" placeholder="What does she get?"></label>
    <label>Cost (points)<input id="rCost" type="number" inputmode="numeric" min="1" max="5000" value="${r.cost}"></label>
    <button class="btn primary big" data-act="saveReward" data-id="${r.id || ''}">Save reward</button>${r.id ? `<button class="btn danger" data-act="delReward" data-id="${r.id}">Delete</button>` : ''}<button class="btn ghost" data-act="close">Cancel</button>`);
}
function pasteModal() {
  modal(`<h2>📥 Paste a code or link</h2><p class="muted">Paste a Mission link or code you received. Works even if the link opened in the wrong place.</p>
    <textarea id="pasteBox" rows="4" placeholder="https://…#m=MSQ1.…"></textarea>
    <button class="btn primary big" data-act="doPaste">Open it</button><button class="btn" data-act="pasteClip">Paste from clipboard</button><button class="btn ghost" data-act="close">Cancel</button>`);
}

/* ---------- actions ---------- */
const actions = {
  close() { closeModal(); },
  goTab(d) { ui.tab = d.tab; closeModal(); render(); $('#view').scrollTop = 0; },
  goRewards() { ui.tab = 'rewards'; closeModal(); render(); },
  pickRole(d) { if (d.role === 'gm' && !S.pair) S.pair = uid().slice(-8); openNames(d.role); },
  startApp(d) {
    S.names.gm = ($('#nGM').value.trim() || 'Harry').slice(0, 24); S.names.pl = ($('#nPL').value.trim() || 'Sam').slice(0, 24); S.role = d.role;
    if (d.role === 'gm' && !S.pair) S.pair = uid().slice(-8);
    addLog('🚀', 'Mission: ' + S.names.pl + ' began'); save(); closeModal(); confetti(80); render();
  },
  paste() { pasteModal(); },
  async pasteClip() { try { const t = await navigator.clipboard.readText(); $('#pasteBox').value = t; } catch (e) { toast('Long-press in the box and choose Paste'); } },
  doPaste() { const v = $('#pasteBox').value; const msg = decodeInput(v); if (!msg) { toast('No Mission code found in that text'); return; } closeModal(); showResult(applyMsg(msg)); },
  copyIncoming() { copyText(lastIncomingCode).then(() => toast('Code copied')); },
  cat(d) { ui.cat = d.cat; render(); },
  surprise() {
    const busy = new Set(instList().filter(m => m.st !== 'approved').map(m => m.lib));
    const pool = allMissionDefs().filter(d => !busy.has(d.id) && (d.rep || timesDone(d.id) === 0));
    const d = pool[Math.floor(Math.random() * pool.length)] || MISSIONS[0]; assignModal(d, true);
  },
  assign(d) { const def = allMissionDefs().find(x => x.id === d.id); if (def) assignModal(def); },
  doAssign(d) {
    const def = allMissionDefs().find(x => x.id === d.id); if (!def) return;
    const inst = makeInstance(def, { due: $('#aDue').value, pts: Math.max(0, +$('#aPts').value || 0), note: $('#aNote').value.trim() });
    S.missions[inst.id] = inst; addLog('📤', 'Sent mission: ' + inst.title); save(); render(); sendAssign(inst);
  },
  newMission() { missionForm(); },
  editMission(d) { const def = S.custom.find(x => x.id === d.id); if (def) missionForm(def); },
  saveMission(d) {
    const title = $('#cTitle').value.trim(); if (!title) { toast('Give it a title first'); return; }
    const def = { id: d.id || 'c' + uid(), title, desc: $('#cDesc').value.trim(), cat: $('#cCat').value, diff: +$('#cDiff').value, pts: Math.max(1, +$('#cPts').value || 1), rep: $('#cRep').checked };
    const i = S.custom.findIndex(x => x.id === def.id); if (i >= 0) S.custom[i] = def; else S.custom.push(def);
    save(); render();
    if (d.send) { assignModal(Object.assign({ custom: true }, def)); } else { closeModal(); toast('Mission saved ✨'); }
  },
  delMission(d) { S.custom = S.custom.filter(x => x.id !== d.id); save(); closeModal(); render(); toast('Mission deleted'); },
  claim(d) {
    const m = S.missions[d.id]; if (!m) return;
    modal(`<h2>${S.settings.trust ? '✅ Mark complete' : '🙋‍♀️ Claim it!'}</h2>${missionCard(m, { noDue: true })}
      <label>Add a note <span class="muted">(optional)</span><textarea id="claimNote" rows="3" maxlength="200" placeholder="Tell ${esc(S.names.gm)} how it went…"></textarea></label>
      <button class="btn primary big" data-act="doClaim" data-id="${m.id}">${S.settings.trust ? 'Complete & collect ✨' : 'Claim & send 📤'}</button><button class="btn ghost" data-act="close">Not yet</button>`);
  },
  doClaim(d) {
    const res = playerClaim(d.id, $('#claimNote').value); if (!res) return; render();
    if (res.kind === 'auto') { celebrate(res); toast('+' + res.inst.pts + ' pts! 🎉'); }
    sendClaim(res.inst);
  },
  retry(d) { const m = S.missions[d.id]; if (!m) return; m.st = 'assigned'; m.wasDeclined = true; save(); closeModal(); render(); toast('Back on your list 💪'); },
  resend(d) { const m = S.missions[d.id]; if (!m) return; if (isGM()) { m.st === 'approved' || m.st === 'declined' ? sendVerdict(m) : sendAssign(m); } else sendClaim(m); },
  review(d) { openReview(d.id); },
  bonus(d, el) { $$('[data-act=bonus]').forEach(b => b.classList.remove('on')); el.classList.add('on'); },
  decide(d) {
    const bonus = +(($('[data-act=bonus].on') || {}).dataset || {}).b || 0; const ok = d.ok === '1';
    const res = gmDecide(d.id, ok, bonus, $('#gmNote').value); if (!res) return; render();
    if (ok) { confetti(100); (res.fresh || []).forEach(a => toast(a.emoji + ' Badge unlocked: ' + a.name, 3000)); }
    sendVerdict(res.inst);
  },
  redeem(d) {
    const rw = allRewards().find(x => x.id === d.id); if (!rw) return;
    modal(`<div class="center"><div class="big-emoji">${rw.emoji}</div><h2>${esc(rw.title)}</h2><p>${esc(rw.desc)}</p><p>Spend <b>✨ ${rw.cost}</b> points? You’ll have <b>${balance() - rw.cost}</b> left.</p></div><button class="btn primary big" data-act="doRedeem" data-id="${rw.id}">Yes, redeem! 🎁</button><button class="btn ghost" data-act="close">Not now</button>`);
  },
  doRedeem(d) {
    const rw = allRewards().find(x => x.id === d.id); const res = rw && redeemReward(rw); if (!res) { toast('Not enough points yet'); return; }
    render(); celebrate(res); sendRedeem(res.r);
  },
  rdone(d) { const r = S.redeemed.find(x => x.id === d.id); if (r) { r.st = 'done'; addLog('✅', (isGM() ? 'Delivered: ' : 'Enjoyed: ') + r.title); save(); render(); toast('Marked ✅'); } },
  rresend(d) { const r = S.redeemed.find(x => x.id === d.id); if (r) sendRedeem(r); },
  newReward() { rewardForm(); },
  editReward(d) { const r = S.rewardsCustom.find(x => x.id === d.id); if (r) rewardForm(r); },
  saveReward(d) {
    const title = $('#rTitle').value.trim(); if (!title) { toast('Give it a title first'); return; }
    const r = { id: d.id || 'x' + uid(), emoji: $('#rEmoji').value.trim() || '🎁', title, desc: $('#rDesc').value.trim(), cost: Math.max(1, +$('#rCost').value || 1) };
    const i = S.rewardsCustom.findIndex(x => x.id === r.id); if (i >= 0) S.rewardsCustom[i] = r; else S.rewardsCustom.push(r);
    S.dirtySync = true; save(); closeModal(); render(); toast('Reward saved 🎁');
  },
  delReward(d) { S.rewardsCustom = S.rewardsCustom.filter(x => x.id !== d.id); S.dirtySync = true; save(); closeModal(); render(); },
  syncSam() { sendSync(); },
  more(d) { ui.more = d.more; render(); },
  theme(d) { S.settings.theme = d.theme; save(); render(); },
  trust(d, el) { S.settings.trust = el.checked; S.dirtySync = true; save(); toast(el.checked ? 'Trust mode on 🤝. Send an update.' : 'Trust mode off'); },
  saveNames() { S.names.gm = $('#sGM').value.trim() || S.names.gm; S.names.pl = $('#sPL').value.trim() || S.names.pl; if (isGM()) S.dirtySync = true; save(); render(); toast('Saved 💖'); },
  exportDl() {
    const blob = new Blob([exportJSON()], { type: 'application/json' }); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'mission-sam-backup-' + dayKey(now()) + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Backup downloaded ⬇️');
  },
  async exportShare() {
    try { const f = new File([exportJSON()], 'mission-sam-backup-' + dayKey(now()) + '.json', { type: 'application/json' }); if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: 'Mission: Sam backup' }); else toast('Sharing files isn’t supported here. Use Download.'); } catch (e) { /* cancelled */ }
  },
  exportCopy() { copyText(exportJSON()).then(ok => toast(ok ? 'Backup copied 📋' : 'Copy failed. Use Download instead.')); },
  importOpen() {
    modal(`<h2>⬆️ Restore backup</h2><p class="note">This replaces everything on this phone with the backup.</p>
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
  const fn = actions[el.dataset.act]; if (fn && !(el.disabled)) fn(el.dataset, el, e);
});
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; $('#mlist').innerHTML = missionListHTML(); } });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('click', e => { const el = e.target.closest('[data-act=doShare]'); if (el && sendCtx) { navigator.share({ title: 'Mission: ' + S.names.pl, text: sendCtx.text }).then(sentDone).catch(() => { }); } if (e.target.closest('[data-act=doCopy]') && sendCtx) { copyText(sendCtx.link).then(ok => { toast(ok ? 'Link copied 📋' : 'Press and hold the link below to copy'); if (ok) sentDone(); }); } });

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
  applyTheme(); render(); handleHash();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then(reg => { window.__swReg = reg; }).catch(err => console.warn('SW failed', err));
  }
  window.MSQ = { get state() { return S; }, applyMsg, linkFor, stats, balance };
}
boot();
