const pp = require('puppeteer-core');
const fs = require('fs');
const IPHONE = { name: 'iPhone', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', vp: { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true } };
const ANDROID = { name: 'Android', ua: 'Mozilla/5.0 (Linux; Android 16; SM-S938B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', vp: { width: 412, height: 915, deviceScaleFactor: 3.5, isMobile: true, hasTouch: true } };
const SMALL = { name: 'iPhoneSE', ua: IPHONE.ua, vp: { width: 375, height: 667, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function reporter(file) {
  const results = []; let failed = 0;
  return {
    ok(name, cond, extra) { const l = (cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + String(extra).replace(/\n/g, ' ').slice(0, 160) : ''); results.push(l); if (!cond) failed++; console.log(l); },
    done() { const t = results.length - failed + '/' + results.length + ' passed'; console.log('\n' + t); fs.writeFileSync(file, results.join('\n') + '\n' + t + '\n'); return failed; },
  };
}
async function setup(page, dev) {
  await page.setUserAgent(dev.ua); await page.setViewport(dev.vp); await page.emulateTimezone('America/Vancouver');
  page.errors = []; page.on('pageerror', e => page.errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/favicon|net::ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text())) page.errors.push(m.text()); });
  return page;
}
async function newPhone(browser, dev) { const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); page.ctx = ctx; page.dev = dev; return setup(page, dev); }
const H = {
  async click(page, sel) { await page.waitForSelector(sel, { visible: true, timeout: 6000 }); await page.click(sel); await sleep(130); },
  async clickText(page, sel, text) {
    await page.waitForFunction((s, t) => [...document.querySelectorAll(s)].some(e => e.textContent.includes(t) && e.offsetParent !== null), { timeout: 6000 }, sel, text);
    await page.evaluate((s, t) => { [...document.querySelectorAll(s)].find(e => e.textContent.includes(t) && e.offsetParent !== null).click(); }, sel, text); await sleep(160);
  },
  async modalOpen(page) { await page.waitForSelector('#modal.open', { timeout: 6000 }); await sleep(260); },
  async modalGone(page) { await page.waitForFunction(() => !document.querySelector('#modal.open'), { timeout: 4000 }); },
  async getLink(page) { await page.waitForSelector('#sendLink', { timeout: 6000 }); return page.$eval('#sendLink', e => e.value); },
  async shareText(page) { return page.$eval('#modal .preview', e => e.innerText); },
  async closeM(page) { await page.evaluate(() => { const b = document.querySelector('#modal.open [data-act=close]'); if (b) b.click(); else window.closeModal(); }); await sleep(160); },
  async modalText(page) { return page.$eval('#modal', e => e.innerText); },
  async open(page, link) { await page.evaluate(l => { location.href = l; }, link); await H.modalOpen(page); },
  async state(page) { return page.evaluate(() => JSON.parse(JSON.stringify(window.MSQ.state))); },
  async bal(page, p) { return page.evaluate(q => window.balance(q), p); },
  async tab(page, t) { await H.click(page, `[data-tab=${t}]`); await sleep(200); },
  async overflow(page) { return page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, v: document.querySelector('#view') ? document.querySelector('#view').scrollWidth : 0, vc: document.querySelector('#view') ? document.querySelector('#view').clientWidth : 0 })); },
  async body(page) { return page.evaluate(() => document.body.innerText); },
};
module.exports = { pp, fs, IPHONE, ANDROID, SMALL, sleep, reporter, setup, newPhone, H };
