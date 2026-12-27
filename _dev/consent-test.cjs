// The cookie notice, in a real browser: before Accept, and after Decline, nothing is asked of Google or of Microsoft.
//   node _dev/consent-test.cjs            (needs Playwright; `--shots <folder>` also keeps pictures of the notice)
// Google and Clarity are answered by two small stand-ins that do what the real ones do here (set their cookies, send a ping):
// what is proved is what THIS page asks for, and when. Nothing reaches the real ones, nor the Studio.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const GA = /var GA = '([^']+)'/.exec(read('consent.js'))[1], CL = /var CLARITY = '([^']*)'/.exec(read('consent.js'))[1];
const THEIRS = /(^|\.)(google[\w-]*|gstatic|doubleclick|ggpht|youtube|clarity|bing|microsoft|msn)\.[a-z.]+$/;
const shots = process.argv.indexOf('--shots') > 0 ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let bad = 0, n = 0;
const ok = (what, yes, more) => { n++; if (!yes) bad++; console.log((yes ? '  ok  ' : 'FAILED ') + what + (yes || more === undefined ? '' : ' · ' + JSON.stringify(more))); };

const server = http.createServer((q, a) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  const is = f.startsWith(root) && fs.existsSync(f); a.writeHead(is ? 200 : 404, { 'content-type': T[path.extname(is ? f : '.html')] || 'text/plain' }); a.end(is ? fs.readFileSync(f) : 'no');
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const at = 'http://localhost:' + server.address().port + '/', b = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] }); // door.js counts no robots
  // one visitor: a clean browser, everything it asks for is written down
  async function visitor(o = {}) {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...o }), asked = [], knocks = [];
    await c.addInitScript(() => { const s = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = (u, d) => { if (/studio\/api\/door/.test(u)) { fetch(u, { method: 'POST', mode: 'no-cors', keepalive: true, body: d }); return true; } return s(u, d); }; });
    c.on('request', r => { const u = new URL(r.url()); if (THEIRS.test(u.hostname)) asked.push(r.url()); });
    await c.route(u => u.hostname !== 'localhost', r => {
      const u = new URL(r.request().url());
      if (/studio\/api\/door/.test(u.href)) { knocks.push(r.request().postData()); return r.fulfill({ status: 204 }); }
      if (u.hostname === 'www.googletagmanager.com') return r.fulfill({ contentType: 'text/javascript', body: `document.cookie='_ga=GA1.1.1.1; path=/; max-age=9999';document.cookie='_ga_TEST=GS1; path=/; max-age=9999';fetch('https://region1.google-analytics.com/g/collect?v=2',{mode:'no-cors'})` });
      if (u.hostname === 'www.clarity.ms') return r.fulfill({ contentType: 'text/javascript', body: `document.cookie='_clck=x; path=/; max-age=9999';document.cookie='_clsk=y; path=/; max-age=9999'` });
      return THEIRS.test(u.hostname) ? r.fulfill({ status: 204 }) : r.abort();
    });
    const p = await c.newPage(); p.on('pageerror', e => ok('no error in the page', false, String(e)));
    return { c, p, asked, knocks, go: async (u = '') => { await p.goto(at + u); await p.waitForTimeout(500); }, cookies: async () => (await c.cookies()).map(x => x.name).filter(x => /^_/.test(x)).sort(), consent: () => p.evaluate(() => localStorage.getItem('vv_consent')) };
  }
  // reads the page to its end, moving the mouse, as a person would
  const wander = async p => { await p.mouse.move(300, 400); for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 1500); await p.waitForTimeout(90); } await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(1400); };
  const notice = p => p.locator('.ck'), press = (p, t) => p.locator('.ck button', { hasText: t }).click();

  await Promise.all([
    (async () => { // nobody has answered
      const v = await visitor(); await v.go(); const seen = await notice(v.p).isVisible(); await wander(v.p);
      ok('the notice is there, with Accept and Decline', seen && await notice(v.p).locator('button').allTextContents().then(x => x.join() === 'Accept,Decline'));
      ok('before Accept: not one request to Google or Microsoft, reading the page to its end', v.asked.length === 0, v.asked);
      ok('before Accept: no cookies, and nothing decided', !(await v.cookies()).length && await v.consent() === null, await v.cookies());
      ok('the Studio counts the visit anyway', v.knocks.some(k => /"visit":1/.test(k)), v.knocks);
      const same = await v.p.evaluate(() => { const [a, d] = [...document.querySelectorAll('.ck button')].map(e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return [c.color, c.backgroundColor, c.borderTopColor, c.borderTopWidth, c.fontWeight, c.fontSize, Math.round(r.width), Math.round(r.height)].join(); }); return a === d; });
      ok('Accept and Decline weigh the same', same);
      await v.c.close();
    })(),
    (async () => { // no
      const v = await visitor(); await v.go(); await press(v.p, 'Decline'); await wander(v.p); await v.p.reload(); await wander(v.p);
      ok('after Decline: no request to them, nor on coming back', v.asked.length === 0, v.asked);
      ok('after Decline: no cookies, the notice does not come back, and the choice is kept', !(await v.cookies()).length && await notice(v.p).count() === 0 && await v.consent() === 'denied');
      ok('after Decline: the Studio still counts', v.knocks.some(k => /"visit":1/.test(k)));
      await v.c.close();
    })(),
    (async () => { // yes, and then no
      const v = await visitor(); await v.go(); await press(v.p, 'Accept'); await v.p.waitForTimeout(500);
      ok('Accept loads this website’s Google Analytics and Clarity', v.asked.includes('https://www.googletagmanager.com/gtag/js?id=' + GA) && (!CL || v.asked.includes('https://www.clarity.ms/tag/' + CL)), v.asked);
      const said = await v.p.evaluate(() => ({ ga: dataLayer.map(x => [...x]), cl: window.clarity && clarity.q.map(x => [...x]) })), first = said.ga[0];
      ok('advertising is denied to Google, before anything else', first[0] === 'consent' && first[1] === 'default' && ['ad_storage', 'ad_user_data', 'ad_personalization'].every(k => first[2][k] === 'denied') && first[2].analytics_storage === 'granted', first);
      ok('advertising is denied to Clarity', !CL || (said.cl[0][0] === 'consentv2' && said.cl[0][1].ad_Storage === 'denied' && said.cl[0][1].analytics_Storage === 'granted'), said.cl);
      await v.p.reload(); await v.p.waitForTimeout(400);
      ok('coming back: the yes is remembered, with no notice', await notice(v.p).count() === 0 && v.asked.filter(u => /gtag\/js/.test(u)).length === 2);
      const had = await v.cookies(), link = v.p.locator('[data-cookies]').last(); await link.scrollIntoViewIfNeeded(); await link.focus(); await v.p.keyboard.press('Enter');
      ok('“Cookies”, at the foot, opens the notice again and puts the keyboard in it', await v.p.evaluate(() => document.activeElement.textContent === 'Accept' && !!document.activeElement.closest('.ck')));
      await v.p.keyboard.press('Escape'); ok('Escape closes it, and the keyboard goes back to the link', await notice(v.p).count() === 0 && await v.p.evaluate(() => document.activeElement.hasAttribute('data-cookies')));
      await link.click(); await press(v.p, 'Decline'); await v.p.waitForTimeout(900); const until = v.asked.length;
      ok('taken back: their cookies are deleted (' + had.join(', ') + ')', had.length >= 2 && !(await v.cookies()).length, await v.cookies());
      await wander(v.p); await v.p.reload(); await v.p.waitForTimeout(500);
      ok('taken back: nothing more is asked of them', v.asked.length === until && await v.p.evaluate(() => !window.gtag && !window.clarity), v.asked.slice(until));
      await v.c.close();
    })(),
    (async () => { // her own browser
      const v = await visitor(); await v.go('?me'); const one = await notice(v.p).count(); await v.go(); await wander(v.p);
      ok('her own browser: no notice, nothing loaded, not counted', one + await notice(v.p).count() === 0 && !v.asked.length && !v.knocks.length, [v.asked, v.knocks]);
      await v.p.evaluate(() => localStorage.setItem('vv_consent', 'granted')); await v.go();
      ok('her own browser: not even having accepted', !v.asked.length, v.asked);
      await v.c.close();
    })(),
    (async () => { // no Clarity project
      const v = await visitor(); await v.c.route('**/consent.js*', r => r.fulfill({ contentType: 'text/javascript', body: read('consent.js').replace(/var CLARITY = '[^']*'/, "var CLARITY = ''") }));
      await v.go(); await press(v.p, 'Accept'); await v.p.waitForTimeout(500);
      ok('with an empty Clarity id, Clarity is never asked for', !v.asked.some(u => /clarity/.test(u)) && v.asked.some(u => /gtag\/js/.test(u)), v.asked); await v.c.close();
    })(),
    (async () => { // privacy.html
      const v = await visitor(); await v.go('privacy.html'); ok('privacy.html: the notice, and nothing asked of them', await notice(v.p).isVisible() && !v.asked.length, v.asked);
      await press(v.p, 'Decline'); await v.p.locator('button[data-cookies]').click(); ok('privacy.html: the choice can be changed there', /You said no/.test(await notice(v.p).textContent())); await v.c.close();
    })(),
    (async () => { // keyboard, and what the notice covers
      const v = await visitor(); await v.go(); ok('the notice does not take the keyboard by itself', await v.p.evaluate(() => document.activeElement === document.body));
      await v.p.keyboard.press('Tab'); await v.p.keyboard.press('Tab'); await v.p.keyboard.press('Tab'); await v.p.keyboard.press('Enter');
      ok('with the keyboard alone: Privacy, Accept, Decline', await v.consent() === 'denied'); await v.c.close();
      const mask = await (await visitor()).c.newPage(); await mask.goto(at);
      ok('every box where someone writes is hidden from Clarity', await mask.evaluate(() => [...document.querySelectorAll('input,textarea')].every(e => e.closest('[data-clarity-mask]')))); await mask.context().close();
    })(),
    ...[[1440, 900], [1280, 720], [390, 844], [360, 640]].map(async ([w, h]) => {
      const v = await visitor({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500, deviceScaleFactor: shots ? 2 : 1 }); await v.go(); await v.p.waitForTimeout(shots ? 4000 : 900);
      const over = await v.p.evaluate(() => {
        const k = document.querySelector('.ck').getBoundingClientRect(), hit = [];
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
        while ((t = walk.nextNode())) { const e = t.parentElement; if (!t.textContent.trim() || e.closest('.ck,.sr,script,style,dialog') || getComputedStyle(e).visibility === 'hidden') continue; let o = 1; for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity; if (o < .1) continue;
          const r = document.createRange(); r.selectNodeContents(t); const q = r.getBoundingClientRect(); if (q.width > 1 && q.height && q.top < innerHeight && q.left < k.right && q.right > k.left && q.top < k.bottom && q.bottom > k.top) hit.push(t.textContent.trim().slice(0, 40)); }
        return { hit, height: Math.round(k.height), wide: document.documentElement.scrollWidth <= innerWidth };
      });
      ok(`${w}×${h}: covers no words of the first screen (${over.height}px high)`, !over.hit.length && over.wide, over);
      if (shots && [1440, 390].includes(w)) { await v.p.screenshot({ path: path.join(shots, `notice-${w}.png`) }); await v.go('privacy.html'); await press(v.p, 'Decline'); await v.p.screenshot({ path: path.join(shots, `privacy-${w}.png`), fullPage: w < 500 ? false : true }); }
      await v.c.close();
    }),
  ]);
  await b.close(); server.close(); console.log(bad ? `\n${bad} of ${n} failed` : `\nall ${n} right`); process.exit(bad ? 1 : 0);
})();
