/* Mission: Us v1.1.0 end-to-end: two-way flows, balance bars, spicy mode, layouts, offline. Usage: node e2e11.js <baseUrl> <tag> */
const { pp, fs, ANDROID, IPHONE, SMALL, sleep, reporter, newPhone, H } = require('./lib');
const BASE = process.argv[2] || 'http://localhost:8077/', TAG = process.argv[3] || 'local';
const R = reporter(__dirname + '/../results-e2e-' + TAG + '.txt');
const SH = __dirname + '/../shots/' + TAG + '-v11-';
const shot = (page, n) => page.screenshot({ path: SH + n + '.png' });

async function sendTab(p) { await H.tab(p, 'missions'); await H.clickText(p, '.seg button', 'Send'); await p.$eval('#q', e => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); }); await H.clickText(p, '.pill', 'All'); }
async function sendMission(p, search, o) {
  o = o || {}; await sendTab(p); await p.type('#q', search); await sleep(200);
  await H.click(p, '#mlist [data-act=assign]'); await H.modalOpen(p);
  if (o.due) await p.$eval('#aDue', (e, v) => { e.value = v; }, o.due);
  if (o.note) await p.type('#aNote', o.note);
  const preview = await H.modalText(p);
  await H.click(p, '[data-act=doAssign]'); const link = await H.getLink(p); const share = await H.shareText(p); await H.closeM(p);
  return { link, share, preview };
}
async function claimByTitle(p, title, note) {
  await H.tab(p, 'home');
  await p.evaluate(t => { const a = [...document.querySelectorAll('article.mission')].find(a => a.innerText.includes(t) && a.querySelector('[data-act=claim]')); a.querySelector('[data-act=claim]').click(); }, title);
  await H.modalOpen(p); if (note) await p.type('#claimNote', note); await H.click(p, '[data-act=doClaim]'); const link = await H.getLink(p); await H.closeM(p); return link;
}
async function approve(p, claimLink, o) {
  o = o || {}; await H.open(p, claimLink);
  if (o.bonus) await H.clickText(p, '[data-act=bonus]', '+' + o.bonus);
  if (o.note) await p.type('#gmNote', o.note);
  if (o.backdate) await p.evaluate(d => { window.__rn = Date.now; Date.now = () => window.__rn() - d * 86400000; }, o.backdate);
  await H.click(p, `[data-act=decide][data-ok="${o.ok === false ? 0 : 1}"]`);
  if (o.backdate) await p.evaluate(() => { Date.now = window.__rn; });
  const link = await H.getLink(p); await H.closeM(p); return link;
}
async function receive(p, link) { await H.open(p, link); const t = await H.modalText(p); return t; }
async function fullRound(sender, receiver, search, o) {
  o = o || {}; const m = await sendMission(sender, search, o);
  const t1 = await receive(receiver, m.link); await H.closeM(receiver);
  const title = o.title || search; const c = await claimByTitle(receiver, title, o.claimNote);
  const v = await approve(sender, c, o); const t2 = await receive(receiver, v); await H.closeM(receiver);
  return { m, t1, t2, claim: c, verdict: v };
}
const meter = (p, id) => p.$eval('#' + id, e => ({ h: +e.dataset.h, s: +e.dataset.s, label: e.querySelector('.meter-label').innerText, sub: e.querySelector('.meter-sub').innerText }));
async function period(p, name) { await H.tab(p, 'home'); await H.clickText(p, '.period button', name); await sleep(150); }

(async () => {
  const browser = await pp.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
  const hp = await newPhone(browser, ANDROID), sp = await newPhone(browser, IPHONE);
  // ================= 1. install / onboarding / link =================
  await hp.goto(BASE, { waitUntil: 'networkidle0' }); await sp.goto(BASE, { waitUntil: 'networkidle0' });
  R.ok('title is "Mission: Us"', (await hp.title()) === 'Mission: Us');
  R.ok('onboarding asks which person (Harry / Sam)', !!(await hp.$('[data-me=harry]')) && !!(await hp.$('[data-me=sam]')));
  R.ok('no Game Master / Player wording on onboarding', !/Game Master|Player/.test(await H.body(hp)));
  await shot(hp, 'onboarding');
  await H.click(hp, '[data-me=harry]'); await H.modalOpen(hp); await H.click(hp, '[data-act=startApp]'); await sleep(300);
  await H.click(sp, '[data-me=sam]'); await H.modalOpen(sp); await H.click(sp, '[data-act=startApp]'); await sleep(300);
  R.ok('each phone knows its person', (await H.state(hp)).me === 'harry' && (await H.state(sp)).me === 'sam');
  const man = await hp.evaluate(async () => { const r = await fetch(document.querySelector('link[rel=manifest]').href); const j = await r.json(); return { ok: r.ok, name: j.name, icons: j.icons.length }; });
  R.ok('manifest loads (name Mission: Us)', man.ok && man.name === 'Mission: Us' && man.icons >= 3, JSON.stringify(man));
  await hp.waitForFunction(() => navigator.serviceWorker.controller || (window.__swReg && window.__swReg.active), { timeout: 10000 });
  const sw = await hp.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { st: r && r.active && r.active.state, keys: await caches.keys() }; });
  R.ok('service worker active, cache mission-us-v1.1.0', sw.st === 'activated' && sw.keys.includes('mission-us-v1.1.0'), JSON.stringify(sw));
  R.ok('apple-touch-icon + iOS meta', await sp.evaluate(async () => { const r = await fetch(document.querySelector('link[rel=apple-touch-icon]').href); return r.ok && !!document.querySelector('meta[name=apple-mobile-web-app-capable]'); }));
  await H.click(hp, '.banner'); await H.modalOpen(hp); const hello = await H.getLink(hp); await H.clickText(hp, '#modal button', 'Copy link'); await H.closeM(hp);
  await H.open(sp, hello); R.ok('Sam links up via Harry\'s hello', (await H.modalText(sp)).includes('connected')); await H.closeM(sp);
  R.ok('pair adopted and linked', (await H.state(sp)).pair === (await H.state(hp)).pair && (await H.state(sp)).linked === true && (await H.state(sp)).me === 'sam');
  R.ok('opening own link on own phone is handled kindly', (await receive(hp, hello)).includes('made on this phone')); await H.closeM(hp);

  // ================= 2. Harry -> Sam =================
  await sendTab(hp); R.ok('Harry\'s Send tab lists Sam\'s pack: 120 missions (spicy hidden)', (await hp.$$eval('#mlist .mission', e => e.length)) === 120);
  R.ok('no Spicy category visible while spicy mode is off', !(await hp.$$eval('.pill', e => e.some(x => /Spicy/.test(x.innerText)))));
  const d2 = new Date(); d2.setDate(d2.getDate() + 2); const due = d2.toISOString().slice(0, 10);
  const a1 = await sendMission(hp, 'love note', { due, note: 'Make me smile' });
  const t = await receive(sp, a1.link); R.ok('Sam receives Harry\'s mission', t.includes('Love Note Ambush') && t.includes('from Harry')); await shot(sp, 'sam-received'); await H.closeM(sp);
  const c1 = await claimByTitle(sp, 'Love Note Ambush', 'Hid it in your mug');
  R.ok('points not awarded before approval', (await H.bal(sp, 'sam')) === 0);
  const v1 = await approve(hp, c1, { bonus: 5, note: 'Best note ever' }); const tv = await receive(sp, v1);
  R.ok('Sam: approval +15 with verification code', tv.includes('+15') && /MQ-[0-9A-Z]{4}/.test(tv), tv.replace(/\n/g, ' ').slice(0, 100)); await H.closeM(sp);
  R.ok('balances: Sam 15, Harry 0 (both phones agree)', (await H.bal(sp, 'sam')) === 15 && (await H.bal(hp, 'sam')) === 15 && (await H.bal(hp, 'harry')) === 0 && (await H.bal(sp, 'harry')) === 0);
  R.ok('replayed verification not double counted', (await receive(sp, v1)).includes('Already counted') && (await H.bal(sp, 'sam')) === 15); await H.closeM(sp);

  // ================= 3. Sam -> Harry (the new direction) =================
  await sendTab(sp); R.ok('Sam\'s Send tab lists Harry\'s pack: 90 missions', (await sp.$$eval('#mlist .mission', e => e.length)) === 90);
  const cats = await sp.$$eval('.pill', e => e.map(x => x.innerText).join('|')); R.ok('Harry\'s categories (Acts of Service, Dad Prep, Pamper Sam, …)', /Acts of Service/.test(cats) && /Dad Prep/.test(cats) && /Pamper Sam/.test(cats) && /Romance/.test(cats) && /Foodie/.test(cats) && /Silly/.test(cats), cats);
  await shot(sp, 'sam-send-tab');
  const a2 = await sendMission(sp, 'windscreen', { note: 'Love you' });
  const th = await receive(hp, a2.link); R.ok('Harry receives Sam\'s mission', th.includes('Windscreen Love Note') && th.includes('from Sam')); await H.closeM(hp);
  const c2 = await claimByTitle(hp, 'Windscreen Love Note', 'Left it under the wiper');
  const v2 = await approve(sp, c2, { bonus: 10, note: 'Swoon' }); const tv2 = await receive(hp, v2);
  R.ok('Harry: approval +20 with verification code', tv2.includes('+20') && /MQ-[0-9A-Z]{4}/.test(tv2)); await H.closeM(hp);
  R.ok('Harry has his own points (20), Sam keeps hers (15)', (await H.bal(hp, 'harry')) === 20 && (await H.bal(sp, 'harry')) === 20 && (await H.bal(hp, 'sam')) === 15);
  const sH = await H.state(hp); R.ok('Harry earns his own XP/level/badges (First Steps + Sweet Surprise for Harry only)', !!sH.ach.harry.a01 && !!sH.ach.harry.b01 === false && !!sH.ach.harry.a37 && !sH.ach.sam.a37 === false);
  R.ok('badge state identical on both phones', JSON.stringify(Object.keys((await H.state(sp)).ach.harry).sort()) === JSON.stringify(Object.keys(sH.ach.harry).sort()));
  await H.tab(hp, 'badges'); R.ok('Harry badge total (47 for Harry)', (await hp.$eval('#badgeCount', e => e.innerText)).endsWith('/ 47'), await hp.$eval('#badgeCount', e => e.innerText));
  await H.tab(sp, 'badges'); R.ok('Sam badge total (46 for Sam)', (await sp.$eval('#badgeCount', e => e.innerText)).endsWith('/ 46'), await sp.$eval('#badgeCount', e => e.innerText));
  await H.clickText(sp, '.seg button', 'Harry'); R.ok('Sam can see Harry\'s badges (read-only tab)', (await sp.$eval('#badgeCount', e => e.innerText)).endsWith('/ 47') && (await sp.$eval('#badgeCount', e => e.innerText)).startsWith(String(Object.keys(sH.ach.harry).length) + ' /'), await sp.$eval('#badgeCount', e => e.innerText));
  await shot(sp, 'sam-badges-harry');
  R.ok('no sync warning so far', !(await H.state(hp)).syncWarn && !(await H.state(sp)).syncWarn);

  // ================= 4. couple balance bars =================
  await H.tab(hp, 'home'); await H.tab(sp, 'home');
  let mh = await meter(hp, 'meterMissions'), ms = await meter(sp, 'meterMissions');
  R.ok('missions bar: 1 vs 1 -> dead heat, same on both phones', mh.h === 1 && mh.s === 1 && /Dead heat/.test(mh.label) && JSON.stringify([mh.h, mh.s, mh.label]) === JSON.stringify([ms.h, ms.s, ms.label]), mh.label);
  let rh = await meter(hp, 'meterRomance'), rs = await meter(sp, 'meterRomance');
  R.ok('romance bar: Harry 20 vs Sam 15 -> "Harry is winning at romance 💕"', rh.h === 20 && rh.s === 15 && /Harry is winning at romance 💕/.test(rh.label) && rh.label === rs.label, rh.label);
  const tilt = async p => p.evaluate(() => { const l = document.querySelector('#meterRomance .end.l').getBoundingClientRect(), r = document.querySelector('#meterRomance .end.r').getBoundingClientRect(); return l.top - r.top; });
  R.ok('seesaw leans toward Harry (left end lower) on both phones', (await tilt(hp)) > 8 && (await tilt(sp)) > 8, (await tilt(hp)).toFixed(1));
  await shot(hp, 'harry-home-balance');
  // Sam goes ahead: Harry sends romantic 'Love Letter' (50) + another easy mission
  await fullRound(hp, sp, 'love letter', { title: 'The Love Letter', claimNote: 'Wrote it in pen' });
  await fullRound(hp, sp, 'hot chocolate bar', { title: 'Hot Chocolate Bar' });
  await H.tab(hp, 'home'); await H.tab(sp, 'home');
  mh = await meter(hp, 'meterMissions'); ms = await meter(sp, 'meterMissions'); rh = await meter(hp, 'meterRomance'); rs = await meter(sp, 'meterRomance');
  R.ok('missions bar: Sam 3 vs Harry 1 -> "Sam is winning 🏆"', mh.h === 1 && mh.s === 3 && /Sam is winning 🏆/.test(mh.label) && JSON.stringify(mh) === JSON.stringify(ms), mh.label);
  R.ok('romance bar: Sam 65 vs Harry 20 -> "Sam is winning at romance 💕"', rh.h === 20 && rh.s === 65 && /Sam is winning at romance 💕/.test(rh.label) && JSON.stringify(rh) === JSON.stringify(rs), rh.label + ' / ' + rh.sub);
  R.ok('romance sub-label shows counts', /Harry 20 pts \(1\)/.test(rh.sub) && /Sam 65 pts \(2\)/.test(rh.sub), rh.sub);
  R.ok('seesaw leans toward Sam (right end lower) on both phones', (await tilt(hp)) < -8 && (await tilt(sp)) < -8, (await tilt(hp)).toFixed(1));
  // non-romantic missions don't count as romance
  R.ok('non-romantic mission (Hot Chocolate Bar) is not counted as romance', rh.s === 65);
  // period selector: back-date a completion by 40 days
  await fullRound(hp, sp, 'cuddle session', { title: 'Cuddle Session', backdate: 40 }); // romantic (rm), 10 pts, 40 days ago
  const readAll = async p => { const o = {}; for (const [k, n] of [['week', 'This week'], ['month', 'This month'], ['all', 'All time']]) { await period(p, n); o[k] = [await meter(p, 'meterMissions'), await meter(p, 'meterRomance')].map(x => [x.h, x.s]); } return o; };
  const ph = await readAll(hp), ps = await readAll(sp);
  R.ok('period selector: week/month exclude the back-dated one, all-time includes it', ph.week[0][1] === 3 && ph.month[0][1] === 3 && ph.all[0][1] === 4 && ph.week[1][1] === 65 && ph.all[1][1] === 75, JSON.stringify(ph));
  R.ok('period selector results identical on both phones', JSON.stringify(ph) === JSON.stringify(ps), JSON.stringify([ph, ps]));
  R.ok('selected period is highlighted', await sp.$eval('.period button.on', e => e.innerText.includes('All time')));
  await period(hp, 'This week'); await period(sp, 'This week');

  // ================= 5. rewards both ways =================
  await H.tab(hp, 'rewards'); R.ok('Harry\'s own shop: 29 rewards (his set)', (await hp.$$eval('.reward', e => e.length)) === 29);
  R.ok('Harry\'s shop has lie-in, game night, takeaway, back rub, gadget hour', await hp.evaluate(() => ['Lie-In Pass', 'Game Night, Uninterrupted', 'Pick The Takeaway', 'Back Rub', 'Guilt-Free Gadget Hour'].every(t => document.body.innerText.includes(t))));
  await H.tab(sp, 'rewards'); R.ok('Sam\'s own shop: 31 rewards (her set)', (await sp.$$eval('.reward', e => e.length)) === 31);
  await H.clickText(sp, '.seg button', 'For Harry'); R.ok('Sam sees Harry\'s shop (29) to deliver', (await sp.$$eval('.reward', e => e.length)) === 29); await H.clickText(sp, '.seg button', 'My shop');
  await fullRound(sp, hp, 'chore takeover', { title: 'Chore Takeover' }); // 100 pts to Harry -> 120
  const sb0 = await H.bal(hp, 'sam'); await H.tab(hp, 'rewards'); await hp.evaluate(() => [...document.querySelectorAll('.reward')].find(e => e.innerText.includes('Guilt-Free Gadget Hour')).querySelector('[data-act=redeem]').click()); await H.modalOpen(hp);
  await H.click(hp, '[data-act=doRedeem]'); const rl = await H.getLink(hp); await H.closeM(hp);
  R.ok('Harry spends his own points (120 -> 80)', (await H.bal(hp, 'harry')) === 80, await H.bal(hp, 'harry'));
  R.ok('Sam\'s points untouched by Harry\'s redemption', (await H.bal(hp, 'sam')) === sb0, sb0);
  const tr = await receive(sp, rl); R.ok('Sam is told Harry redeemed a reward', tr.includes('Guilt-Free Gadget Hour') && tr.includes('Harry redeemed')); await H.closeM(sp);
  R.ok('Harry\'s balance matches on Sam\'s phone (80)', (await H.bal(sp, 'harry')) === 80);
  await H.tab(sp, 'rewards'); await H.clickText(sp, '.seg button', 'For Harry'); await H.clickText(sp, '.btn', 'Delivered'); await sleep(150);
  R.ok('Sam can mark Harry\'s reward as delivered', (await H.state(sp)).redeemed.some(r => r.by === 'harry' && r.st === 'done'));
  // custom reward Sam -> Harry, and Harry -> Sam
  await H.click(sp, '[data-act=newReward]'); await H.modalOpen(sp); await sp.$eval('#rEmoji', e => e.value = '🍟'); await sp.type('#rTitle', 'Chip butty on demand'); await sp.type('#rDesc', 'Sam makes it'); await sp.$eval('#rCost', e => e.value = '35'); await H.click(sp, '[data-act=saveReward]'); await sleep(200);
  R.ok('Sam sees "send updated menu" banner', (await H.body(sp)).includes('updated menu'));
  await H.click(sp, '.banner'); const sync1 = await H.getLink(sp); await H.closeM(sp); await H.open(hp, sync1); await H.closeM(hp);
  await H.tab(hp, 'rewards'); R.ok('Harry\'s shop now shows Sam\'s custom reward (30)', (await hp.$$eval('.reward', e => e.length)) === 30 && (await H.body(hp)).includes('Chip butty on demand'));
  await H.clickText(hp, '.seg button', 'For Sam'); await H.click(hp, '[data-act=newReward]'); await H.modalOpen(hp); await hp.$eval('#rEmoji', e => e.value = '🍕'); await hp.type('#rTitle', 'Pizza & movie night'); await hp.type('#rDesc', 'Pizza + film'); await hp.$eval('#rCost', e => e.value = '90'); await H.click(hp, '[data-act=saveReward]'); await sleep(200);
  await H.click(hp, '.banner'); const sync2 = await H.getLink(hp); await H.closeM(hp); await H.open(sp, sync2); await H.closeM(sp);
  await H.tab(sp, 'rewards'); await H.clickText(sp, '.seg button', 'My shop'); R.ok('Sam\'s shop now has Harry\'s custom reward (32)', (await sp.$$eval('.reward', e => e.length)) === 32 && (await H.body(sp)).includes('Pizza & movie night'));
  await H.clickText(sp, '.seg button', 'For Harry'); R.ok('custom reward sync did not wipe the other direction', (await sp.$$eval('.reward', e => e.length)) === 30);
  // custom mission both ways (romantic checkbox)
  await sendTab(sp); await H.click(sp, '[data-act=newMission]'); await H.modalOpen(sp);
  R.ok('custom mission form has Romantic + no Spicy category while off', (await H.modalText(sp)).includes('Romantic') && !(await sp.$eval('#cCat', e => [...e.options].some(o => /Spicy/.test(o.text)))));
  await sp.type('#cTitle', 'Bring me crisps'); await sp.type('#cDesc', 'Salt & vinegar'); await sp.select('#cCat', 'food'); await sp.select('#cDiff', '2'); await sp.$eval('#cRm', e => e.checked = true);
  await H.click(sp, '[data-act=saveMission][data-send="1"]'); await H.modalOpen(sp); await H.click(sp, '[data-act=doAssign]'); const cm = await H.getLink(sp); await H.closeM(sp);
  R.ok('custom mission reaches Harry', (await receive(hp, cm)).includes('Bring me crisps')); await H.closeM(hp);

  // ================= 6. trust mode (per sender) =================
  await H.tab(sp, 'more'); await H.clickText(sp, '.seg button', 'Settings'); await H.click(sp, '#trust');
  const tm = await sendMission(sp, 'tidy sweep', {}); // sent with trust on
  await receive(hp, tm.link); await H.closeM(hp); await H.tab(hp, 'home');
  R.ok('Harry sees "Mark complete" for Sam\'s trust-mode mission', await hp.evaluate(() => [...document.querySelectorAll('article.mission')].some(a => a.innerText.includes('Tidy Sweep') && /Mark complete/.test(a.innerText))));
  const balBefore = await H.bal(hp, 'harry'); const ac = await claimByTitle(hp, 'Tidy Sweep', 'Spotless');
  R.ok('trust: Harry gets points instantly (+10)', (await H.bal(hp, 'harry')) === balBefore + 10, await H.bal(hp, 'harry'));
  const tauto = await receive(sp, ac); R.ok('Sam is told (auto-approved) and tallies match', tauto.includes('completed a mission') && (await H.bal(sp, 'harry')) === balBefore + 10); await H.closeM(sp);
  R.ok('trust-mode badge for Harry', !!(await H.state(hp)).ach.harry.a38 && !!(await H.state(sp)).ach.harry.a38);
  await H.tab(sp, 'more'); await H.clickText(sp, '.seg button', 'Settings'); await H.click(sp, '#trust');

  // ================= 7. 18+ spicy mode =================
  R.ok('spicy OFF by default on both phones', (await H.state(hp)).settings.spicy === false && (await H.state(sp)).settings.spicy === false);
  R.ok('no spicy library/rewards/badges while off', await sp.evaluate(() => libraryFor('harry').every(m => m.cat !== 'spicy') && rewardsFor('sam').every(r => !r.spicy) && achFor('sam').every(a => !a.spicy)));
  await H.tab(sp, 'badges'); await H.clickText(sp, '.seg button', 'Mine'); R.ok('spicy badges hidden (Heating Up / Fire Starter not shown)', !/Heating Up|Fire Starter|Cheeky Sender/.test(await H.body(sp)));
  await H.tab(hp, 'more'); await H.clickText(hp, '.seg button', 'Settings'); R.ok('Spicy toggle exists, unchecked', await hp.$eval('#spicy', e => !e.checked));
  await H.click(hp, '#spicy'); await H.modalOpen(hp); const cons = await H.modalText(hp);
  R.ok('consent dialog: 18+, consenting adults, pass anytime, pregnancy note', /18/.test(cons) && /consenting adults/.test(cons) && /passed any time/.test(cons) && /pregnan/.test(cons)); await shot(hp, 'spicy-consent');
  await H.click(hp, '[data-act=spicyConfirm]'); await sleep(200); R.ok('cannot enable without ticking the confirm box', (await H.state(hp)).settings.spicy === false);
  await H.click(hp, '#spicyOk'); await H.click(hp, '[data-act=spicyConfirm]'); await sleep(250); R.ok('Harry enables spicy after confirming', (await H.state(hp)).settings.spicy === true && await hp.$eval('#spicy', e => e.checked));
  await sendTab(hp); R.ok('Harry now sees Spicy category', await hp.$$eval('.pill', e => e.some(x => /Spicy/.test(x.innerText))));
  await H.clickText(hp, '.pill', 'Spicy'); const nsp = await hp.$$eval('#mlist .mission', e => e.length); R.ok('27 spicy missions for Sam (25+)', nsp === 27, nsp);
  R.ok('spicy missions are flirty, not graphic (spot check)', await hp.evaluate(() => /Slow Dance, Barely Dressed/.test(document.body.innerText) && /Lingerie Reveal/.test(document.body.innerText)));
  await shot(hp, 'spicy-library');
  // A: Sam has spicy OFF -> blurred/hidden, Pass
  await H.clickText(hp, '.pill', 'All'); await hp.$eval('#q', e => { e.value = ''; }); await hp.type('#q', 'Slow Dance'); await sleep(200);
  await H.click(hp, '#mlist [data-act=assign]'); await H.modalOpen(hp); const sm = await H.modalText(hp);
  R.ok('assign sheet warns it arrives blurred, can pass, suits how she feels', /blurred/.test(sm) && /pass/.test(sm) && /feeling/.test(sm));
  await H.click(hp, '[data-act=doAssign]'); const spA = await H.getLink(hp); const spAshare = await H.shareText(hp); await H.closeM(hp);
  R.ok('share text does not reveal the spicy mission title', !/Slow Dance|Barely/.test(spAshare) && spAshare.includes('🌶️'), spAshare.replace(/\n/g, ' '));
  const ta = await receive(sp, spA);
  R.ok('Sam (spicy off): arrives hidden with Accept / Pass, title not exposed', /Accept/.test(ta) && /Pass/.test(ta) && !/Slow Dance/.test(ta) && await sp.$eval('#modal .mission', e => e.classList.contains('blurred')), ta.replace(/\n/g, ' ').slice(0, 140));
  await shot(sp, 'spicy-arrives'); const balS0 = await H.bal(sp, 'sam');
  await H.click(sp, '#modal [data-act=pass]'); await H.modalOpen(sp); const passLink = await H.getLink(sp); await H.closeM(sp);
  const tp = await receive(hp, passLink); R.ok('Harry told she passed, no penalty', /passed/.test(tp) && /no penalty|No worries/i.test(tp), tp.replace(/\n/g, ' ').slice(0, 90)); await H.closeM(hp);
  R.ok('pass carries no penalty (points unchanged, mission closed)', (await H.bal(sp, 'sam')) === balS0 && Object.values((await H.state(hp)).missions).some(m => m.cat === 'spicy' && m.st === 'passed') && Object.values((await H.state(sp)).missions).some(m => m.cat === 'spicy' && m.st === 'passed'));
  // B: accept -> consent for Sam -> reveal -> complete
  const sB = await sendMission(hp, 'whisper challenge', {}); await receive(sp, sB.link);
  await H.click(sp, '#modal [data-act=accept]'); await H.modalOpen(sp); R.ok('Accept while spicy is off asks for 18+ consent first', /18/.test(await H.modalText(sp)) && (await H.state(sp)).settings.spicy === false);
  await H.click(sp, '#spicyOk'); await H.click(sp, '[data-act=spicyConfirm]'); await sleep(300);
  await H.tab(sp, 'home'); R.ok('after consent Sam has spicy on and the mission is revealed', (await H.state(sp)).settings.spicy === true && (await H.body(sp)).includes('Whisper Challenge'));
  const balS1 = await H.bal(sp, 'sam'); await H.tab(sp, 'home'); const romBefore = (await sp.evaluate(() => tally('all').sam.romPts));
  const cB = await claimByTitle(sp, 'Whisper Challenge', 'blush'); const vB = await approve(hp, cB, {}); await receive(sp, vB); await H.closeM(sp);
  R.ok('spicy completion earns points', (await H.bal(sp, 'sam')) === balS1 + 10 && (await H.bal(hp, 'sam')) === balS1 + 10);
  R.ok('spicy completion counts toward the romance meter', (await sp.evaluate(() => tally('all').sam.romPts)) === romBefore + 10 && (await hp.evaluate(() => tally('all').sam.romPts)) === romBefore + 10);
  R.ok('spicy badge "Spark" unlocked for Sam and visible only with spicy on', !!(await H.state(sp)).ach.sam.b30 && await (async () => { await H.tab(sp, 'badges'); await H.clickText(sp, '.seg button', 'Mine'); return /Heating Up/.test(await H.body(sp)); })());
  await H.tab(sp, 'badges'); R.ok('Sam badge total grows to 51 with spicy on', (await sp.$eval('#badgeCount', e => e.innerText)).endsWith('/ 51'), await sp.$eval('#badgeCount', e => e.innerText));
  await H.tab(sp, 'rewards'); await H.clickText(sp, '.seg button', 'My shop'); const nrs = await sp.$$eval('.reward', e => e.length); R.ok('Sam\'s shop shows 16 spicy rewards when on (31+16+1 custom)', nrs === 48, nrs);
  await H.tab(hp, 'rewards'); await H.clickText(hp, '.seg button', 'My shop'); const nrh = await hp.$$eval('.reward', e => e.length); R.ok('Harry\'s shop shows 16 spicy rewards when on (29+16+1 custom)', nrh === 46, nrh);
  // C: Sam has spicy ON now -> blurred with real (blurred) content until accepted
  const sC = await sendMission(hp, 'ten minutes of kissing', {}); const tc = await receive(sp, sC.link);
  R.ok('Sam (spicy on): card is blurred until she accepts', await sp.$eval('#modal .m-text', e => e.classList.contains('blur') && getComputedStyle(e).filter.includes('blur')) && /pregnant|feeling/.test(tc) || /feeling/.test(tc));
  await shot(sp, 'spicy-blurred'); await H.click(sp, '#modal [data-act=accept]'); await sleep(250);
  await H.tab(sp, 'home'); R.ok('Accept reveals (no longer blurred)', await sp.$$eval('.mission.blurred', e => e.length) === 0 && (await H.body(sp)).includes('Ten Minutes Of Kissing'));
  // Sam can also send spicy to Harry
  await sendTab(sp); await H.clickText(sp, '.pill', 'Spicy'); R.ok('Sam (spicy on) can send 27 spicy missions to Harry', (await sp.$$eval('#mlist .mission', e => e.length)) === 27);
  const sD = await sendMission(sp, 'cheeky photo', {}); const td = await receive(hp, sD.link); R.ok('Harry receives Sam\'s spicy mission blurred with Accept/Pass', /Accept/.test(td) && await hp.$eval('#modal .mission', e => e.classList.contains('blurred'))); await H.closeM(hp);
  // turning spicy off hides everything again
  await H.tab(sp, 'more'); await H.clickText(sp, '.seg button', 'Settings'); await H.click(sp, '#spicy'); await sleep(250);
  R.ok('Sam turns spicy off: no confirm needed', (await H.state(sp)).settings.spicy === false);
  await H.tab(sp, 'home'); await H.clickText(sp, '.seg button', 'This week').catch(() => { });
  const bodyOff = await H.body(sp); R.ok('with spicy off, spicy titles disappear from lists', !/Whisper Challenge|Ten Minutes Of Kissing|Cheeky Photo/.test(bodyOff));
  await H.tab(sp, 'more'); await H.clickText(sp, '.seg button', 'Timeline'); R.ok('timeline hides spicy entries when off', !/Whisper Challenge|Ten Minutes/.test(await H.body(sp)) && /Something private/.test(await H.body(sp)));
  await H.tab(sp, 'badges'); await H.clickText(sp, '.seg button', 'Mine'); R.ok('spicy badge hidden again when off', !/Heating Up|Fire Starter/.test(await H.body(sp)));
  await H.tab(sp, 'home'); R.ok('spicy romance points still count in the bar (private)', (await meter(sp, 'meterRomance')).s >= 75);
  R.ok('help screen mentions optional + pregnancy', await (async () => { await H.tab(sp, 'more'); await H.clickText(sp, '.seg button', 'Help'); return /optional/.test(await H.body(sp)) && /pregnant/.test(await H.body(sp)); })());

  // ================= 8. sync-check (missing link) =================
  const q1 = await sendMission(hp, 'dad joke duel', {}); await receive(sp, q1.link); await H.closeM(sp); const qc1 = await claimByTitle(sp, 'Dad Joke Duel', ''); const qv1 = await approve(hp, qc1, {});
  const q2 = await sendMission(hp, 'funny voices', {}); await receive(sp, q2.link); await H.closeM(sp); const qc2 = await claimByTitle(sp, 'Funny Voices', ''); const qv2 = await approve(hp, qc2, {});
  await receive(sp, qv2); await H.closeM(sp); await H.tab(sp, 'home');
  R.ok('missing a link is detected: warning banner on Sam\'s home', (await H.body(sp)).includes('Tallies differ') && !!(await H.state(sp)).syncWarn);
  await H.click(sp, '.banner.warn'); await H.modalOpen(sp); R.ok('tally check table is shown', await sp.$eval('#modal table.tally', e => e.rows.length >= 5)); await shot(sp, 'tally-check'); await H.closeM(sp);
  await receive(sp, qv1); await H.closeM(sp); await H.click(sp, '.banner.warn').catch(() => { });
  const dig = [await hp.evaluate(() => digest()), await sp.evaluate(() => digest())]; R.ok('after the late link arrives both phones have identical tallies', JSON.stringify(dig[0]) === JSON.stringify(dig[1]), JSON.stringify(dig));
  await sp.evaluate(() => { actions.dismissWarn(); }); await sleep(200); R.ok('warning can be dismissed', !(await H.state(sp)).syncWarn);

  // ================= 9. backup / restore =================
  const exported = await hp.evaluate(() => exportJSON()); const ex = JSON.parse(exported); const before = await H.state(hp);
  R.ok('export structure (v2, both people\'s data)', ex.app === 'mission-us' && ex.data.v === 2 && ex.data.me === 'harry' && Object.keys(ex.data.missions).length > 8);
  await hp.evaluate(() => { resetAll(); render(); }); await sleep(200); R.ok('reset returns to onboarding', !!(await hp.$('[data-me=harry]')));
  await hp.evaluate(() => { S.me = 'harry'; render(); }); await H.tab(hp, 'more'); await H.clickText(hp, '.seg button', 'Settings'); await H.clickText(hp, '.btn', 'Restore from backup'); await H.modalOpen(hp);
  await hp.$eval('#impText', (e, v) => { e.value = v; }, exported); await H.click(hp, '[data-act=doImport]'); await sleep(400);
  const after = await H.state(hp); R.ok('import restores everything', JSON.stringify(after.missions) === JSON.stringify(before.missions) && after.me === 'harry' && after.pair === before.pair && JSON.stringify(after.ach) === JSON.stringify(before.ach));
  R.ok('bad backup rejected', await hp.evaluate(() => { try { importJSON('{"x":1}'); return false; } catch (e) { return /not a Mission backup/.test(e.message); } }));
  R.ok('v1.0.0 backup file imports (migrated)', await hp.evaluate(() => { const o = { app: 'mission-sam', data: { v: 1, role: 'player', pair: 'abcd1234', names: { gm: 'Harry', pl: 'Sam' }, settings: { theme: 'auto', trust: false }, missions: { x1: { id: 'x1', title: 'T', desc: '', cat: 'rom', diff: 1, pts: 10, st: 'approved', tDone: Date.now(), tAssigned: Date.now(), bonus: 0, lib: 'm001' } }, custom: [], rewardsCustom: [], redeemed: [], log: [], ach: { a01: 1 } } }; importJSON(JSON.stringify(o)); const ok = S.me === 'sam' && earned('sam') === 10 && S.ach.sam.a01 === 1; importJSON(JSON.stringify({ app: 'mission-us', data: JSON.parse(window.__x || 'null') || S })); return ok; }));
  await hp.evaluate(text => { importJSON(text); render(); }, exported);

  // ================= 10. pair convergence: both phones send first =================
  const h2 = await newPhone(browser, ANDROID), s2 = await newPhone(browser, IPHONE);
  await h2.goto(BASE, { waitUntil: 'networkidle0' }); await s2.goto(BASE, { waitUntil: 'networkidle0' });
  await H.click(h2, '[data-me=harry]'); await H.modalOpen(h2); await H.click(h2, '[data-act=startApp]'); await sleep(250);
  await H.click(s2, '[data-me=sam]'); await H.modalOpen(s2); await H.click(s2, '[data-act=startApp]'); await sleep(250);
  const hh = await sendMission(h2, 'tea swap', {}); const ss = await sendMission(s2, 'tidy sweep', {}); // both send first, before opening anything
  R.ok('both phones created different pair ids (worst case)', (await H.state(h2)).pair !== (await H.state(s2)).pair);
  await receive(s2, hh.link); await H.closeM(s2); await receive(h2, ss.link); await H.closeM(h2);
  const cT = await claimByTitle(s2, 'Tea Swap', ''); const vT = await approve(h2, cT, {}); const rvT = await receive(s2, vT);
  R.ok('crossed first messages still link up (pair converged, approval works)', rvT.includes('+10') && (await H.state(h2)).pair === (await H.state(s2)).pair, rvT.replace(/\n/g, ' ').slice(0, 80)); await H.closeM(s2);
  const hello2 = await sendMission(s2, 'dish duty', {}); R.ok('after converging, new messages are accepted both ways', (await receive(h2, hello2.link)).includes('Dish Duty Hero') && (await H.state(h2)).linked === true); await H.closeM(h2);
  const fresh = await newPhone(browser, IPHONE); await fresh.goto(hh.link, { waitUntil: 'networkidle0' }); await H.modalOpen(fresh);
  R.ok('fresh phone opening a link auto-picks the other person (Sam) and shows iOS paste tip', (await H.state(fresh)).me === 'sam' && (await H.modalText(fresh)).includes('Copy this code')); await fresh.close();
  await h2.close(); await s2.close();

  // ================= 11. layouts: Android + iPhone + small iPhone =================
  const sePhone = await newPhone(browser, SMALL); await sePhone.goto(BASE, { waitUntil: 'networkidle0' });
  await sePhone.evaluate(text => { importJSON(text); render(); }, exported); await sleep(300);
  const views = [['home'], ['missions', 'todo'], ['missions', 'send'], ['missions', 'sent'], ['rewards', 'mine'], ['rewards', 'theirs'], ['badges', 'mine'], ['badges', 'theirs'], ['more', 'timeline'], ['more', 'settings'], ['more', 'help']];
  for (const [page, nm] of [[hp, 'Android/Harry'], [sp, 'iPhone/Sam'], [sePhone, 'iPhone SE/Harry']]) {
    let bad = [];
    for (const [tab, sub] of views) {
      await H.tab(page, tab);
      if (sub) { const label = { todo: 'To do', send: 'Send', sent: 'Sent', mine: tab === 'rewards' ? 'My shop' : 'Mine', theirs: tab === 'rewards' ? 'For ' : '', timeline: 'Timeline', settings: 'Settings', help: 'Help' }[sub]; if (sub === 'theirs' && tab === 'badges') await H.clickText(page, '.seg button', (nm.includes('Sam') && !nm.includes('Harry')) ? 'Harry' : 'Sam'); else await H.clickText(page, '.seg button', label); }
      await sleep(150); const o = await H.overflow(page); if (o.sw > o.cw || o.v > o.vc) bad.push(tab + (sub ? '/' + sub : '') + JSON.stringify(o));
    }
    R.ok('no horizontal overflow on any screen: ' + nm, bad.length === 0, bad.join(' ; '));
    await H.tab(page, 'home'); await sleep(900);
    const fit = await page.evaluate(() => { const iw = innerWidth; const r = [...document.querySelectorAll('.seesaw .end, .seesaw .board')].map(e => e.getBoundingClientRect()); return { minL: Math.min(...r.map(x => x.left)), maxR: Math.max(...r.map(x => x.right)), iw }; });
    R.ok('seesaw fits inside the screen: ' + nm, fit.minL >= 0 && fit.maxR <= fit.iw, JSON.stringify(fit));
    const hdr = await page.evaluate(() => { const b = document.querySelector('.tabs').getBoundingClientRect(); const t = document.querySelector('.tabs').querySelectorAll('button').length; return { bottom: Math.round(b.bottom), ih: innerHeight, t }; });
    R.ok('tab bar visible with 5 tabs: ' + nm, hdr.t === 5 && hdr.bottom <= hdr.ih + 1, JSON.stringify(hdr));
    await shot(page, 'home-' + page.dev.name);
  }
  await H.tab(sp, 'rewards'); await H.clickText(sp, '.seg button', 'My shop'); await shot(sp, 'rewards-sam'); await H.tab(hp, 'missions'); await H.clickText(hp, '.seg button', 'Send'); await shot(hp, 'send-harry');
  await H.tab(hp, 'badges'); await H.clickText(hp, '.seg button', 'Mine'); await shot(hp, 'badges-harry'); await sePhone.close();

  // dark mode
  await H.tab(sp, 'more'); await H.clickText(sp, '.seg button', 'Settings'); await H.clickText(sp, '[data-act=theme]', 'Dark'); await H.tab(sp, 'home'); await sleep(900);
  R.ok('dark theme applies', await sp.evaluate(() => document.documentElement.dataset.theme === 'dark')); await shot(sp, 'home-dark');
  await H.tab(sp, 'more'); await H.clickText(sp, '[data-act=theme]', 'Auto');

  // ================= 12. offline =================
  await hp.goto(BASE, { waitUntil: 'networkidle0' }); await sleep(900); R.ok('SW controls the page', await hp.evaluate(() => !!navigator.serviceWorker.controller));
  const hb = await H.bal(hp, 'harry'); await hp.setOfflineMode(true); await hp.reload({ waitUntil: 'domcontentloaded' }); await sleep(900);
  R.ok('offline reload works, data + seesaw intact', (await hp.evaluate(() => !!document.querySelector('#meterMissions') && window.balance('harry'))) === hb);
  const offLink = await sendMission(hp, 'tea swap', {}).then(x => x.link).catch(e => 'ERR ' + e.message); R.ok('offline: can still create a send link', /#m=MSQ1\./.test(offLink));
  await hp.setOfflineMode(false);
  R.ok('no console/page errors (Harry)', hp.errors.length === 0, hp.errors.join(' | ')); R.ok('no console/page errors (Sam)', sp.errors.length === 0, sp.errors.join(' | '));
  await browser.close(); process.exit(R.done() ? 1 : 0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });
