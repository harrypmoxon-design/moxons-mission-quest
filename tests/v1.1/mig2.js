/* Phase 2: same persistent profiles (real installed v1.0.0 app + data), now the site serves v1.1.0. Check update + migration + cross-version links. */
const { pp, fs, ANDROID, IPHONE, sleep, setup, H, reporter } = require('./lib');
const BASE = process.argv[2], PROF = process.argv[3], IN = process.argv[4], TAG = process.argv[5] || 'local';
const R = reporter(__dirname + '/../results-migration-' + TAG + '.txt');
const SH = __dirname + '/../shots/' + TAG + '-mig-';
(async () => {
  const snap = JSON.parse(fs.readFileSync(IN, 'utf8'));
  R.ok('phase-1 data was created by real v1.0.0 (cache mission-sam-v1.0.0, SW active)', snap.caches.includes('mission-sam-v1.0.0') && snap.swState === 'activated');
  const launch = dir => pp.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new', userDataDir: dir });
  const bh = await launch(PROF + '/harry'), bs = await launch(PROF + '/sam');
  const hp = await setup(await bh.newPage(), ANDROID), sp = await setup(await bs.newPage(), IPHONE);
  async function updateTo11(page, label) {
    let title = '';
    for (let i = 0; i < 4; i++) { await page.goto(BASE, { waitUntil: 'networkidle0' }); await sleep(1500); title = await page.title(); if (title === 'Mission: Us' && await page.evaluate(() => !!window.MSQ)) { R.ok(label + ': installed app updated to v1.1.0 after ' + (i + 1) + ' launches', true); return; } }
    R.ok(label + ': installed app updated to v1.1.0', false, title);
  }
  await updateTo11(hp, 'Harry (Android)'); await updateTo11(sp, 'Sam (iPhone)');
  const keys = await hp.evaluate(async () => await caches.keys()); R.ok('service worker cache bumped, old v1 cache deleted', keys.length === 1 && keys[0] === 'mission-us-v1.1.0', keys.join(','));
  const keysS = await sp.evaluate(async () => await caches.keys()); R.ok('Sam: old cache deleted too', keysS.length === 1 && keysS[0] === 'mission-us-v1.1.0', keysS.join(','));

  // ---- Harry's phone
  const hs = await H.state(hp);
  R.ok('Harry: state migrated to v2, Game Master -> Harry', hs.v === 2 && hs.me === 'harry' && hs.migratedFrom === '1.0.0');
  R.ok('Harry: pair id preserved', hs.pair === snap.harryBefore.pair);
  R.ok('Harry: all missions kept, from Harry to Sam', Object.keys(hs.missions).length === snap.harryBefore.n && Object.values(hs.missions).every(m => m.from === 'harry' && m.to === 'sam'));
  R.ok('Harry: custom reward kept and authored by Harry for Sam', hs.rewardsCustom.length === 1 && hs.rewardsCustom[0].by === 'harry' && hs.rewardsCustom[0].for === 'sam');
  R.ok('Harry: Sam\'s tallies preserved from his v1 data (earned 140, spent 40 => 100)', (await H.bal(hp, 'sam')) === snap.harryBefore.bal && (await hp.evaluate(() => earned('sam'))) === snap.harryBefore.earned, await H.bal(hp, 'sam'));
  R.ok('Harry: his own balance starts at 0', (await H.bal(hp, 'harry')) === 0);
  R.ok('Harry: v1 data kept as safety copy', await hp.evaluate(() => !!localStorage.getItem('msq.v1')));
  R.ok('Harry sees "what\'s new" welcome', (await H.body(hp)).includes('Mission: Us is here'));
  await hp.screenshot({ path: SH + 'harry-whatsnew.png' }); await H.click(hp, '[data-act=closeWhatsNew]');
  R.ok('Harry: romantic flag backfilled (Love Note counts as romance)', await hp.evaluate(() => tally('all').sam.romPts) >= 15, await hp.evaluate(() => tally('all').sam.romPts));
  await hp.screenshot({ path: SH + 'harry-home.png' });

  // ---- Sam's phone
  const ss = await H.state(sp);
  R.ok('Sam: state migrated, Player -> Sam', ss.v === 2 && ss.me === 'sam' && ss.pair === snap.samBefore.pair);
  R.ok('Sam: points kept (balance 75, earned 115, spent 40)', (await H.bal(sp, 'sam')) === 75 && (await sp.evaluate(() => earned('sam'))) === 115 && (await sp.evaluate(() => spent('sam'))) === 40);
  R.ok('Sam: badges kept', Object.keys(ss.ach.sam).length === snap.samBefore.ach, Object.keys(ss.ach.sam).length + ' vs ' + snap.samBefore.ach);
  R.ok('Sam: history/timeline kept', ss.log.length >= snap.samBefore.log);
  R.ok('Sam: Harry\'s custom reward still in her shop', ss.rewardsCustom.some(r => r.title === 'Pizza night' && r.for === 'sam' && r.by === 'harry'));
  R.ok('Sam sees "what\'s new" welcome with safe-data note', (await H.body(sp)).includes('points, history and badges are safe'));
  await sp.screenshot({ path: SH + 'sam-whatsnew.png' }); await H.click(sp, '[data-act=closeWhatsNew]');
  await H.tab(sp, 'rewards'); R.ok('Sam: shop shows 31 + 1 custom', (await sp.$$eval('.reward', e => e.length)) === 32);
  await H.tab(sp, 'home');

  // ---- cross-version links (v1.0.0 links opened in v1.1.0)
  await H.open(sp, snap.v5verdict.replace(/^https?:\/\/[^#]+/, BASE));
  R.ok('Sam v1.1 accepts a v1.0.0 verification link (+25)', (await H.modalText(sp)).includes('+25') && (await H.bal(sp, 'sam')) === 100, await H.bal(sp, 'sam')); await H.closeM(sp);
  await H.open(hp, snap.v3claim.replace(/^https?:\/\/[^#]+/, BASE));
  R.ok('Harry v1.1 opens a v1.0.0 claim link -> review sheet with her note', (await H.modalText(hp)).includes('syrup everywhere'));
  await H.clickText(hp, '[data-act=bonus]', '+5'); await H.click(hp, '[data-act=decide][data-ok="1"]'); const verdict = await H.getLink(hp); await H.closeM(hp);
  await H.open(sp, verdict);
  R.ok('Sam gets v1.1 verification (+30) and balance 130', (await H.modalText(sp)).includes('+30') && (await H.bal(sp, 'sam')) === 130, await H.bal(sp, 'sam'));
  R.ok('verification code present', /MQ-[0-9A-Z]{4}/.test(await H.modalText(sp))); await H.closeM(sp);
  const warnH = (await H.state(hp)).syncWarn, warnS = (await H.state(sp)).syncWarn;
  R.ok('both phones agree on tallies after catching up', !warnH && !warnS, JSON.stringify([warnH, warnS]));
  const dH = await hp.evaluate(() => digest()), dS = await sp.evaluate(() => digest()); R.ok('digests identical', JSON.stringify(dH) === JSON.stringify(dS), JSON.stringify([dH, dS]));
  // new two-way after upgrade: Sam sends Harry a mission, Harry completes it
  await H.tab(sp, 'missions'); await H.clickText(sp, '.seg button', 'Send');
  R.ok('Sam\'s Send tab now lists Harry\'s pack (90)', (await sp.$$eval('#mlist .mission', e => e.length)) === 90);
  await sp.type('#q', 'Dish Duty'); await sleep(200); await H.click(sp, '[data-act=assign]'); await H.modalOpen(sp); await H.click(sp, '[data-act=doAssign]'); const toHarry = await H.getLink(sp); await H.closeM(sp);
  await H.open(hp, toHarry); R.ok('Harry (migrated) receives Sam\'s new mission', (await H.modalText(hp)).includes('Dish Duty Hero')); await H.closeM(hp);
  await hp.screenshot({ path: SH + 'harry-after.png' }); await sp.screenshot({ path: SH + 'sam-after.png' });
  R.ok('no page errors (Harry/Sam)', hp.errors.length === 0 && sp.errors.length === 0, hp.errors.concat(sp.errors).join(' | '));
  await bh.close(); await bs.close();
  process.exit(R.done() ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
