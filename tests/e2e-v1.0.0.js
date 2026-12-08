const pp = require('puppeteer-core');
const BASE = process.argv[2] || 'http://localhost:8077/';
const SHOTS = __dirname + '/shots/' + (process.argv[3] || 'local') + '-';
const IPHONE = { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', vp: { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true } };
const ANDROID = { ua: 'Mozilla/5.0 (Linux; Android 16; SM-S938B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', vp: { width: 412, height: 915, deviceScaleFactor: 3.5, isMobile: true, hasTouch: true } };
const results = []; let failed = 0;
function ok(name, cond, extra) { results.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : '')); if (!cond) failed++; console.log(results[results.length - 1]); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function newPhone(browser, dev, label) {
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
  await page.setUserAgent(dev.ua); await page.setViewport(dev.vp); await page.emulateTimezone('America/Vancouver');
  page.errors = []; page.on('pageerror', e => page.errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.label = label; return page;
}
async function click(page, sel) { await page.waitForSelector(sel, { visible: true, timeout: 5000 }); await page.click(sel); await sleep(120); }
async function clickText(page, sel, text) {
  await page.waitForFunction((s, t) => [...document.querySelectorAll(s)].some(e => e.textContent.includes(t) && e.offsetParent !== null), { timeout: 5000 }, sel, text);
  await page.evaluate((s, t) => { [...document.querySelectorAll(s)].find(e => e.textContent.includes(t) && e.offsetParent !== null).click(); }, sel, text); await sleep(150);
}
async function modalOpen(page) { await page.waitForSelector('#modal.open', { timeout: 5000 }); await sleep(250); }
async function getLink(page) { await page.waitForSelector('#sendLink', { timeout: 5000 }); return page.$eval('#sendLink', e => e.value); }
async function closeM(page) { await page.evaluate(() => document.querySelector('#modal.open [data-act=close]').click()); await sleep(150); }
async function modalText(page) { return page.$eval('#modal', e => e.innerText); }
async function shot(page, name) { await page.screenshot({ path: SHOTS + name + '.png' }); }
async function overflow(page, label) {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, v: document.querySelector('#view') ? document.querySelector('#view').scrollWidth : 0, vc: document.querySelector('#view') ? document.querySelector('#view').clientWidth : 0 }));
  ok('no horizontal overflow: ' + label, o.sw <= o.cw && o.v <= o.vc, JSON.stringify(o));
}
async function state(page) { return page.evaluate(() => JSON.parse(JSON.stringify(window.MSQ.state))); }
async function bal(page) { return page.evaluate(() => window.MSQ.balance()); }

(async () => {
  const browser = await pp.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
  const gm = await newPhone(browser, ANDROID, 'Android GM'), pl = await newPhone(browser, IPHONE, 'iPhone Player');
  const url = BASE;

  // ---- GM onboarding
  await gm.goto(url, { waitUntil: 'networkidle0' });
  ok('GM onboarding shown', !!(await gm.$('.role-pick')));
  await shot(gm, 'gm-onboarding');
  await click(gm, '[data-role=gm]'); await modalOpen(gm);
  await click(gm, '[data-act=startApp]'); await sleep(300);
  ok('GM home shown', !!(await gm.$('.hero')));
  const gmState0 = await state(gm); ok('GM role stored', gmState0.role === 'gm' && !!gmState0.pair);
  await shot(gm, 'gm-home');

  // ---- manifest + SW
  const man = await gm.evaluate(async () => { const l = document.querySelector('link[rel=manifest]'); const r = await fetch(l.href); const j = await r.json(); return { ok: r.ok, name: j.name, icons: j.icons.length, display: j.display }; });
  ok('manifest loads', man.ok && man.name === 'Mission: Sam' && man.icons >= 3, JSON.stringify(man));
  await gm.waitForFunction(() => navigator.serviceWorker.controller || (window.__swReg && window.__swReg.active), { timeout: 10000 });
  const sw = await gm.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { state: r && r.active && r.active.state, scope: r && r.scope }; });
  ok('service worker registered + active', sw.state === 'activated', JSON.stringify(sw));
  const apple = await gm.evaluate(async () => { const l = document.querySelector('link[rel=apple-touch-icon]'); const r = await fetch(l.href); return r.ok; });
  ok('apple-touch-icon loads', apple);
  ok('iOS meta tags present', await gm.evaluate(() => !!document.querySelector('meta[name=apple-mobile-web-app-capable]') && !!document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]')));

  // ---- invite
  await click(gm, '.banner'); await modalOpen(gm);
  const inviteLink = await getLink(gm); ok('invite link generated', inviteLink.includes('#m=MSQ1.'));
  await shot(gm, 'gm-send-modal');
  await clickText(gm, '#modal button', 'Copy link'); await sleep(200);
  await closeM(gm);
  ok('invite marked sent', (await state(gm)).invited === true);

  // ---- player opens invite
  await pl.goto(url, { waitUntil: 'networkidle0' });
  await pl.goto(inviteLink, { waitUntil: 'networkidle0' }); await modalOpen(pl);
  ok('player auto-role + connected modal', (await modalText(pl)).includes('connected'), (await modalText(pl)).slice(0, 60));
  await shot(pl, 'pl-connected'); await closeM(pl);
  const ps = await state(pl); ok('player role & pair adopted', ps.role === 'player' && ps.pair === gmState0.pair);
  ok('hash cleared after import', !(await pl.evaluate(() => location.hash)));

  // ---- GM sends mission m001 (repeatable, 10pts) with due + note
  await click(gm, '[data-tab=missions]'); await sleep(200);
  const nMissions = await gm.$$eval('#mlist .mission', e => e.length); ok('mission library lists 120 cards', nMissions === 120, String(nMissions));
  await shot(gm, 'gm-missions');
  await gm.type('#q', 'love note'); await sleep(200);
  ok('search filters', (await gm.$$eval('#mlist .mission', e => e.length)) === 1);
  await click(gm, '[data-act=assign]'); await modalOpen(gm);
  const d = new Date(); d.setDate(d.getDate() + 2); const due = d.toISOString().slice(0, 10);
  await gm.$eval('#aDue', (e, v) => { e.value = v; }, due); await gm.type('#aNote', 'Make me smile, gorgeous');
  await click(gm, '[data-act=doAssign]'); const linkA = await getLink(gm); await closeM(gm);
  // player opens (in-place hash navigation = app already open)
  await pl.evaluate(l => { location.href = l; }, linkA); await modalOpen(pl);
  ok('player got new mission', (await modalText(pl)).includes('Love Note Ambush'));
  await shot(pl, 'pl-new-mission'); await closeM(pl);
  ok('mission in player list w/ due & note', await pl.evaluate(() => /Due/.test(document.body.innerText) && /Make me smile/.test(document.body.innerText)));
  await shot(pl, 'pl-home');
  // re-open same link: idempotent
  await pl.evaluate(l => { location.href = l; }, linkA); await modalOpen(pl);
  ok('duplicate link is idempotent', (await modalText(pl)).includes('Already in your list') && Object.keys((await state(pl)).missions).length === 1); await closeM(pl);

  // ---- player claims
  await click(pl, '[data-act=claim]'); await modalOpen(pl); await pl.type('#claimNote', 'Hid it in your coffee mug!');
  await click(pl, '[data-act=doClaim]'); const linkC = await getLink(pl); await closeM(pl);
  ok('claim link generated', linkC.includes('MSQ1.'));
  ok('player sees waiting state', (await pl.evaluate(() => document.body.innerText)).includes('Waiting for Harry'));
  ok('points NOT awarded before approval', (await bal(pl)) === 0);

  // ---- GM reviews/approves w/ bonus
  await gm.evaluate(l => { location.href = l; }, linkC); await modalOpen(gm);
  ok('GM review modal shows note', (await modalText(gm)).includes('Hid it in your coffee mug'));
  await shot(gm, 'gm-review');
  await clickText(gm, '[data-act=bonus]', '+5'); await gm.type('#gmNote', 'Best note ever');
  await click(gm, '[data-act=decide][data-ok="1"]'); const linkV = await getLink(gm); await closeM(gm);
  ok('GM balance 15 after approve+bonus', (await bal(gm)) === 15, String(await bal(gm)));

  // ---- player gets verification
  await pl.evaluate(l => { location.href = l; }, linkV); await modalOpen(pl);
  const vt = await modalText(pl); ok('player sees approval +15 and verification code', vt.includes('+15') && /SAM-[0-9A-Z]{4}/.test(vt), vt.replace(/\n/g, ' ').slice(0, 120));
  await shot(pl, 'pl-approved'); await closeM(pl);
  ok('player balance 15', (await bal(pl)) === 15);
  ok('First Steps badge unlocked + Sweet Surprise', await pl.evaluate(() => !!MSQ.state.ach.a01 && !!MSQ.state.ach.a37));
  await pl.evaluate(l => { location.href = l; }, linkV); await modalOpen(pl);
  ok('verdict replay does not double-award', (await bal(pl)) === 15 && (await modalText(pl)).includes('Already counted')); await closeM(pl);

  // tampered verdict rejected
  const tampered = linkV.replace(/.$/, c => c === 'A' ? 'B' : 'A');
  await pl.evaluate(l => { location.href = l; }, tampered); await modalOpen(pl);
  const tt = await modalText(pl); ok('damaged/tampered link handled gracefully', /broken|odd|match|different/i.test(tt), tt.replace(/\n/g, ' ').slice(0, 80)); await closeM(pl);
  ok('balance unchanged after tamper', (await bal(pl)) === 15);

  // wrong-role link
  await gm.evaluate(l => { location.href = l; }, linkA); await modalOpen(gm);
  ok('GM opening a Player-bound link gets a friendly message', (await modalText(gm)).includes('for Sam’s phone')); await closeM(gm);

  // ---- bigger mission (50) then redeem
  await click(gm, '[data-tab=missions]'); await gm.$eval('#q', e => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await gm.type('#q', 'Home Spa Day'); await sleep(200); await click(gm, '[data-act=assign]'); await modalOpen(gm);
  await click(gm, '[data-act=doAssign]'); const linkA2 = await getLink(gm); await closeM(gm);
  await pl.evaluate(l => { location.href = l; }, linkA2); await modalOpen(pl); await closeM(pl);
  await click(pl, '[data-act=claim]'); await modalOpen(pl); await click(pl, '[data-act=doClaim]'); const linkC2 = await getLink(pl); await closeM(pl);
  await gm.evaluate(l => { location.href = l; }, linkC2); await modalOpen(gm);
  await click(gm, '[data-act=decide][data-ok="0"]'); const linkNo = await getLink(gm); await closeM(gm);
  await pl.evaluate(l => { location.href = l; }, linkNo); await modalOpen(pl);
  ok('player sees "not quite" and no points', (await modalText(pl)).includes('Not quite') && (await bal(pl)) === 15);
  await shot(pl, 'pl-declined'); await click(pl, '#modal [data-act=retry]'); await sleep(200);
  await click(pl, '[data-act=claim]'); await modalOpen(pl); await click(pl, '[data-act=doClaim]'); const linkC3 = await getLink(pl); await closeM(pl);
  await gm.evaluate(l => { location.href = l; }, linkC3); await modalOpen(gm); await click(gm, '[data-act=decide][data-ok="1"]'); const linkV3 = await getLink(gm); await closeM(gm);
  await pl.evaluate(l => { location.href = l; }, linkV3); await modalOpen(pl); await closeM(pl);
  ok('player balance 115 after epic', (await bal(pl)) === 115, String(await bal(pl)));
  ok('Epic Hero + Rebuilt badges', await pl.evaluate(() => !!MSQ.state.ach.a30 && !!MSQ.state.ach.a39));

  // ---- rewards
  await click(pl, '[data-tab=rewards]'); await sleep(300); await shot(pl, 'pl-rewards');
  const nRew = await pl.$$eval('.reward', e => e.length); ok('rewards shop has 31 default rewards', nRew === 31, String(nRew));
  await pl.evaluate(() => [...document.querySelectorAll('.reward')].find(e => e.innerText.includes('Foot Rub')).querySelector('[data-act=redeem]').click()); await modalOpen(pl);
  await click(pl, '[data-act=doRedeem]'); const linkR = await getLink(pl); await closeM(pl);
  ok('balance 75 after Foot Rub (40)', (await bal(pl)) === 75, String(await bal(pl)));
  const disabledCount = await pl.$$eval('.reward [data-act=redeem]:disabled', e => e.length); ok('unaffordable rewards disabled', disabledCount > 5);
  await gm.evaluate(l => { location.href = l; }, linkR); await modalOpen(gm);
  ok('GM notified of redemption', (await modalText(gm)).includes('Foot Rub')); await closeM(gm);
  ok('GM balance matches player (75)', (await bal(gm)) === 75, String(await bal(gm)));

  // ---- custom mission + custom reward (GM) syncs
  await click(gm, '[data-tab=missions]'); await click(gm, '[data-act=newMission]'); await modalOpen(gm);
  await gm.type('#cTitle', 'Midnight snack run'); await gm.type('#cDesc', 'Bring me crisps. You know the flavour.');
  await gm.select('#cCat', 'food'); await gm.select('#cDiff', '2');
  await click(gm, '[data-act=saveMission][data-send="1"]'); await modalOpen(gm);
  await click(gm, '[data-act=doAssign]'); const linkCust = await getLink(gm); await closeM(gm);
  await pl.evaluate(l => { location.href = l; }, linkCust); await modalOpen(pl);
  ok('custom mission reaches player', (await modalText(pl)).includes('Midnight snack run')); await closeM(pl);
  await click(gm, '[data-tab=rewards]'); await click(gm, '[data-act=newReward]'); await modalOpen(gm);
  await gm.$eval('#rEmoji', e => e.value = '🍕'); await gm.type('#rTitle', 'Pizza & movie night'); await gm.type('#rDesc', 'Pizza of choice + film'); await gm.$eval('#rCost', e => e.value = '90');
  await click(gm, '[data-act=saveReward]'); await sleep(200);
  ok('GM sees sync-needed banner', await gm.evaluate(() => /updated menu/.test(document.body.innerText)));
  await click(gm, '.banner'); const linkSync = await getLink(gm); await closeM(gm);
  await pl.evaluate(l => { location.href = l; }, linkSync); await modalOpen(pl); await closeM(pl);
  ok('custom reward reaches player', await pl.evaluate(() => MSQ.state.rewardsCustom.some(r => r.title === 'Pizza & movie night')));

  // ---- trust mode
  await click(gm, '[data-tab=more]'); await clickText(gm, '.seg button', 'Settings'); await gm.evaluate(() => document.querySelector('#trust').click()); await sleep(200);
  await clickText(gm, '.btn', 'Send invite / update'); const linkTrust = await getLink(gm); await closeM(gm);
  await pl.evaluate(l => { location.href = l; }, linkTrust); await modalOpen(pl); await closeM(pl);
  ok('trust mode synced to player', (await state(pl)).settings.trust === true);
  await click(pl, '[data-tab=home]'); await sleep(200);
  ok('player button says Mark complete', await pl.evaluate(() => /Mark complete/.test(document.body.innerText)));
  await click(pl, '[data-act=claim]'); await modalOpen(pl); await click(pl, '[data-act=doClaim]'); const linkAuto = await getLink(pl); await closeM(pl);
  ok('trust: points awarded instantly (75+25)', (await bal(pl)) === 100, String(await bal(pl)));
  ok('Trust Fall badge', await pl.evaluate(() => !!MSQ.state.ach.a38));
  await gm.evaluate(l => { location.href = l; }, linkAuto); await modalOpen(gm);
  ok('GM auto-recorded trust completion', (await modalText(gm)).includes('completed a mission') && (await bal(gm)) === 100, String(await bal(gm))); await closeM(gm);

  // ---- tabs, overflow, screenshots on both devices
  for (const [page, nm] of [[gm, 'gm'], [pl, 'pl']]) {
    for (const tab of ['home', 'missions', 'rewards', 'badges', 'more']) {
      await click(page, `[data-tab=${tab}]`); await sleep(250); await overflow(page, nm + ' ' + tab); await shot(page, nm + '-tab-' + tab);
    }
  }
  await click(pl, '[data-tab=badges]'); ok('badge count text', (await pl.evaluate(() => document.querySelector('.wallet b').innerText)).includes('/ 40'));

  // ---- dark mode
  await click(pl, '[data-tab=more]'); await clickText(pl, '.seg button', 'Settings'); await clickText(pl, '[data-act=theme]', 'Dark'); await sleep(200);
  ok('dark theme applied', await pl.evaluate(() => document.documentElement.dataset.theme === 'dark')); await click(pl, '[data-tab=home]'); await sleep(200); await shot(pl, 'pl-dark-home');
  await click(pl, '[data-tab=more]'); await clickText(pl, '[data-act=theme]', 'Auto');

  // ---- backup/export/import on GM
  const exported = await gm.evaluate(() => exportJSON()); const exj = JSON.parse(exported);
  ok('export JSON structure', exj.app === 'mission-sam' && exj.data.role === 'gm' && Object.keys(exj.data.missions).length >= 3);
  const before = await state(gm);
  await gm.evaluate(() => { resetAll(); render(); }); await sleep(200);
  ok('reset shows onboarding', !!(await gm.$('.role-pick')));
  await gm.evaluate(() => { S.role = 'gm'; S.pair = 'x'; render(); }); // reach settings UI quickly
  await click(gm, '[data-tab=more]'); await clickText(gm, '.seg button', 'Settings'); await clickText(gm, '.btn', 'Restore from backup'); await modalOpen(gm);
  await gm.$eval('#impText', (e, v) => { e.value = v; }, exported); await click(gm, '[data-act=doImport]'); await sleep(400);
  const after = await state(gm); ok('import restores all data', JSON.stringify(after.missions) === JSON.stringify(before.missions) && after.pair === before.pair && (await bal(gm)) === 100);
  const bad = await gm.evaluate(() => { try { importJSON('{"nope":1}'); return 'accepted'; } catch (e) { return e.message; } }); ok('bad backup rejected', /not a Mission/.test(bad), bad);

  // ---- offline reload (player, installed state)
  await pl.goto(url, { waitUntil: 'networkidle0' }); await sleep(800);
  const ctrl = await pl.evaluate(() => !!navigator.serviceWorker.controller); ok('SW controls page', ctrl);
  await pl.setOfflineMode(true); await pl.reload({ waitUntil: 'domcontentloaded' }); await sleep(800);
  ok('offline reload works and data intact', (await pl.evaluate(() => !!document.querySelector('.hero') && MSQ.balance())) === 100);
  await shot(pl, 'pl-offline');
  // offline: send flow still works
  await pl.setOfflineMode(false);

  // ---- iPhone Safari-tab scenario: fresh browser with link before onboarding
  const fresh = await newPhone(browser, IPHONE, 'fresh iPhone'); await fresh.goto(linkA, { waitUntil: 'networkidle0' }); await modalOpen(fresh);
  ok('fresh phone + mission link auto-joins as Player', (await state(fresh)).role === 'player' && (await modalText(fresh)).includes('Love Note Ambush'));
  ok('iOS shows copy-code hint when not standalone', (await modalText(fresh)).includes('Copy this code'));
  await fresh.close();

  // paste flow
  await pl.evaluate(() => { actions.paste({}); }); await modalOpen(pl);
  await pl.$eval('#pasteBox', (e, v) => { e.value = 'hey here you go ' + v + ' thanks!'; }, linkCust); await click(pl, '[data-act=doPaste]'); await modalOpen(pl);
  ok('paste-a-code accepts link in surrounding text', (await modalText(pl)).includes('Already in your list')); await closeM(pl);

  ok('no console/page errors (GM)', gm.errors.length === 0, gm.errors.join(' | ')); ok('no console/page errors (Player)', pl.errors.length === 0, pl.errors.join(' | '));
  await browser.close();
  console.log('\n' + (results.length - failed) + '/' + results.length + ' passed'); require('fs').writeFileSync(__dirname + '/results-' + (process.argv[3] || 'local') + '.txt', results.join('\n') + '\n');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });
