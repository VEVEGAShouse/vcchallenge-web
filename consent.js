/* The cookie notice, and the only door Google Analytics and Microsoft Clarity have into this page.
   Until someone presses Accept nothing is asked of Google or of Microsoft: no script, no ping. Decline: never. The choice is kept
   in this browser (localStorage vv_consent, as in vevegas.com) and can be changed from "Cookies", at the foot of the page.
   door.js, the Studio's own count, is another thing: it uses no cookies and does not depend on this.
   The same file in fronttier.io, europeism.com, vcchallenge.com and arctic-onomics.com, except for these three lines. */
(function () {
  var GA = 'G-HRXQKH5YFV';       // Google Analytics: this website's own code
  var CLARITY = 'zzm7lhp52o';    // Microsoft Clarity: this website's own project. Empty, Clarity is never loaded
  var NAME = 'VC Challenge';

  var KEY = 'vv_consent', d = document, w = window, box = null, from = null, running = false, choice = null;
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  // their cookies, under every name this address can have given them
  function sweep() {
    var hosts = [''], p = location.hostname.split('.');
    for (var i = 0; i < p.length - 1; i++) hosts.push('; domain=.' + p.slice(i).join('.'), '; domain=' + p.slice(i).join('.'));
    d.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (/^(_ga|_clck$|_clsk$)/.test(n)) hosts.forEach(function (h) { d.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + h; });
    });
  }
  function script(src) { var s = d.createElement('script'); s.async = true; s.src = src; d.head.appendChild(s); }
  function load() {
    if (running) return;
    running = true;
    if (GA) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () { w.dataLayer.push(arguments); };
      w.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
      w.gtag('js', new Date());
      w.gtag('config', GA, { allow_google_signals: false, allow_ad_personalization_signals: false });
      script('https://www.googletagmanager.com/gtag/js?id=' + GA);
    }
    if (CLARITY) {
      w.clarity = w.clarity || function () { (w.clarity.q = w.clarity.q || []).push(arguments); };
      w.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
      script('https://www.clarity.ms/tag/' + CLARITY);
    }
  }
  // Taken back: both are silenced, their cookies go, and the page opens again without them. They are not told "denied": Clarity
  // would start again without cookies, and Google would send pings without cookies. Here no means nothing.
  function unload() {
    if (GA) w['ga-disable-' + GA] = true;
    if (w.clarity) try { w.clarity('stop'); } catch (e) {}
    sweep();
    if (running) location.reload();
  }

  // Her own browser (door.js keeps the mark): no notice, and nothing is loaded
  if (read('me') === '1') { sweep(); return; }

  function close() {
    if (!box) return;
    box.remove(); box = null; d.documentElement.classList.remove('ck-on');
    if (from) { from.focus(); from = null; }
  }
  function choose(v) {
    choice = v;
    try { localStorage.setItem(KEY, v); } catch (e) {}
    close();
    if (v === 'granted') load(); else unload();
  }
  function button(text, v) {
    var b = d.createElement('button'); b.type = 'button'; b.textContent = text;
    if (choice) b.setAttribute('aria-pressed', String(choice === v));
    b.addEventListener('click', function () { choose(v); });
    return b;
  }
  function show(opener) {
    if (box) { box.querySelector('button').focus(); return; }
    box = d.createElement('section'); box.className = 'ck'; box.setAttribute('aria-label', 'Cookies');
    var p = d.createElement('p'), a = d.createElement('a'), row = d.createElement('div');
    p.textContent = 'Google Analytics and Microsoft Clarity use cookies to show us how ' + NAME + ' is read. Only if you agree.' + (choice ? ' You said ' + (choice === 'granted' ? 'yes' : 'no') + '.' : '') + ' ';
    a.href = 'privacy.html'; a.textContent = 'Privacy'; p.appendChild(a);
    row.appendChild(button('Accept', 'granted')); row.appendChild(button('Decline', 'denied'));
    box.appendChild(p); box.appendChild(row);
    d.body.insertBefore(box, d.body.firstChild); d.documentElement.classList.add('ck-on');
    if (opener) { from = opener; box.querySelector('button').focus({ preventScroll: true }); }
  }
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && choice) close(); });
  d.addEventListener('click', function (e) { var c = e.target.closest && e.target.closest('[data-cookies]'); if (c) { e.preventDefault(); show(c); } });
  // changed in another tab of this website: this one follows
  addEventListener('storage', function (e) { if (e.key !== KEY || !e.newValue || e.newValue === choice) return; choice = e.newValue; close(); if (choice === 'granted') load(); else unload(); });

  choice = read(KEY);
  if (choice !== 'granted' && choice !== 'denied') choice = null;
  if (choice === 'granted') load(); else sweep();
  if (!choice) show();
})();
