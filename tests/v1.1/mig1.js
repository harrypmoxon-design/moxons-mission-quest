/* Phase 1: use the REAL v1.0.0 app (installed, with service worker) to create genuine v1 data in two persistent browser profiles. */
const { pp, fs, ANDROID, IPHONE, sleep, setup, H } = require('./lib');
const BASE = process.argv[2], PROF = process.argv[3], OUT = process.argv[4];
(async () => {
  const launch = dir => pp.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new', userDataDir: dir });
  const bh = await launch(PROF + '/harry'), bs = await launch(PROF + '/sam');
  const gm = await setup(await bh.newPage(), ANDROID), pl = await setup(await bs.newPage(), IPHONE);
  const out = {};
  await gm.goto(BASE, { waitUntil: 'networkidle0' }); await pl.goto(BASE, { waitUntil: 'networkidle0' });
  console.log('v1 title:', await gm.title());
  await H.click(gm, '[data-role=gm]'); await H.modalOpen(gm); await H.click(gm, '[data-act=startApp]'); await sleep(300);
  await H.click(gm, '.banner'); await H.modalOpen(gm); const invite = await H.getLink(gm); await H.clickText(gm, '#modal button', 'Copy link'); await H.closeM(gm);
  await pl.goto(invite, { waitUntil: 'networkidle0' }); await H.modalOpen(pl); await H.closeM(pl);
  async function missionRound(search, opts) { // assign -> claim -> (approve) ; returns links
    await H.click(gm, '[data-tab=missions]'); await gm.$eval('#q', e => { e.value = ''; }); await gm.type('#q', search); await sleep(200);
    await H.click(gm, '[data-act=assign]'); await H.modalOpen(gm); await H.click(gm, '[data-act=doAssign]'); const a = await H.getLink(gm); await H.closeM(gm);
    await H.open(pl, a); await H.closeM(pl);
    await H.click(pl, '[data-tab=home]'); await H.click(pl, '[data-act=claim]'); await H.modalOpen(pl); await pl.type('#claimNote', opts.note || ''); await H.click(pl, '[data-act=doClaim]'); const c = await H.getLink(pl); await H.closeM(pl);
    if (opts.stop === 'claim') return { c };
    await H.open(gm, c);
    if (opts.bonus) await H.clickText(gm, '[data-act=bonus]', '+' + opts.bonus);
    await H.click(gm, '[data-act=decide][data-ok="1"]'); const v = await H.getLink(gm); await H.closeM(gm);
    if (opts.stop === 'verdict') return { c, v };
    await H.open(pl, v); await H.closeM(pl); return { c, v };
  }
  await missionRound('love note', { note: 'v1 note', bonus: 5 });                 // 10+5
  await missionRound('Home Spa Day', { note: '' });                                  // 100
  // redeem Foot Rub (40) on Sam's phone
  await H.click(pl, '[data-tab=rewards]'); await sleep(200);
  await pl.evaluate(() => [...document.querySelectorAll('.reward')].find(e => e.innerText.includes('Foot Rub')).querySelector('[data-act=redeem]').click()); await H.modalOpen(pl);
  await H.click(pl, '[data-act=doRedeem]'); const redeemLink = await H.getLink(pl); await H.closeM(pl);
  await H.open(gm, redeemLink); await H.closeM(gm);
  // custom reward from Harry (v1 GM) synced to Sam
  await H.click(gm, '[data-tab=rewards]'); await H.click(gm, '[data-act=newReward]'); await H.modalOpen(gm);
  await gm.$eval('#rEmoji', e => e.value = '🍕'); await gm.type('#rTitle', 'Pizza night'); await gm.type('#rDesc', 'Pizza of choice'); await gm.$eval('#rCost', e => e.value = '90'); await H.click(gm, '[data-act=saveReward]'); await sleep(200);
  await H.click(gm, '.banner'); const sync = await H.getLink(gm); await H.closeM(gm); await H.open(pl, sync); await H.closeM(pl);
  // pending states left for after the upgrade
  const m5 = await missionRound('Puzzle Time', { stop: 'verdict' });                // Harry approved, Sam has NOT opened the verdict
  const m3 = await missionRound('Pancake Stack', { stop: 'claim', note: 'syrup everywhere' }); // Sam claimed, Harry has NOT opened
  out.v5verdict = m5.v; out.v3claim = m3.c;
  out.samBefore = await pl.evaluate(() => ({ earned: earned(), spent: spent(), bal: balance(), n: Object.keys(S.missions).length, ach: Object.keys(S.ach).length, log: S.log.length, pair: S.pair }));
  out.harryBefore = await gm.evaluate(() => ({ earned: earned(), spent: spent(), bal: balance(), n: Object.keys(S.missions).length, pair: S.pair, custom: S.rewardsCustom.length }));
  out.caches = await gm.evaluate(async () => await caches.keys());
  out.swState = await gm.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return r && r.active && r.active.state; });
  console.log(JSON.stringify(out, null, 1));
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  await bh.close(); await bs.close();
})().catch(e => { console.error('CRASH', e); process.exit(2); });
