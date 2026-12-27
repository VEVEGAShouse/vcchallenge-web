/* What happens on this page, counted for VE VEGAS's Studio (Analytics › Overview › My websites).
   No cookies, nothing left on the visitor's device, nothing about who they are. The Studio only adds up, day by day: visits,
   where they come from, how far down the page they get, how long they stay and what they press. The names are in index.html:
     data-at = the part of the page a piece belongs to, from top to bottom (every piece has one, so nobody is lost between two)
     data-do = something a visitor can do here
   Each name is also in the Studio (src/lib/analytics/sites.ts), which counts no name it does not know.
   The same file in fronttier.io, europeism.com, vcchallenge.com and arctic-onomics.com. */
(function () {
  var TO = 'https://www.vevegas.com/studio/api/door', d = document, w = window, me = false;
  // Opened once from the Studio (…/?me), this browser is hers and is never counted
  try {
    if (/[?&]me(=|&|$)/.test(location.search)) { localStorage.setItem('me', '1'); history.replaceState(null, '', location.pathname + location.hash); }
    me = localStorage.getItem('me') === '1';
  } catch (e) {}
  var nav = w.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (me || navigator.webdriver || !navigator.sendBeacon || (nav && /reload|back_forward/.test(nav.type))) return;

  var pieces = [].slice.call(d.querySelectorAll('[data-at]')), parts = [], far = -1, told = -1, did = {}, secs = 0, still = 0, open = 0, alive = false, visited = false;
  pieces.forEach(function (p) { var name = p.getAttribute('data-at'); if (parts.indexOf(name) < 0) parts.push(name); });
  function tell(o) { navigator.sendBeacon(TO, JSON.stringify(o)); }

  // a visit: a second on the screen, and someone who moves. Robots open pages and do nothing: those are told apart, on leaving
  function visit() {
    if (visited) return;
    visited = true;
    var from = (/[?&](?:utm_source|from)=([\w.-]{2,40})/.exec(location.search) || [])[1] || '';
    try { if (!from && d.referrer) from = new URL(d.referrer).hostname; } catch (e) {}
    var touch = w.matchMedia && matchMedia('(pointer: coarse)').matches, small = Math.min(screen.width, screen.height) < 600;
    tell({ visit: 1, from: from, on: touch ? (small ? 'phone' : 'tablet') : 'computer' });
  }
  // how far: the last part with a piece on the screen (half of the piece, or half the screen). Whoever is there has gone past the ones before
  function look() {
    pieces.forEach(function (p) {
      var n = parts.indexOf(p.getAttribute('data-at')); if (n <= far) return;
      var r = p.getBoundingClientRect(), seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      if (seen > 0 && seen >= Math.min(r.height, innerHeight) / 2 && getComputedStyle(p).opacity !== '0') far = n;
    });
  }
  // on leaving: the parts reached since the last time, and the seconds really spent (a minute without moving stops the clock)
  function leave() {
    if (!visited) { if (open > 0) { open = -1e9; tell({ quiet: 1 }); } return; }
    var o = {};
    if (far > told) { o.at = parts.slice(told + 1, far + 1); told = far; }
    if (secs) { o.secs = secs; secs = 0; }
    if (o.at || o.secs) tell(o);
  }
  // what they do, once per visit each
  function doing(name) { if (!name || did[name]) return; did[name] = 1; visit(); tell({ did: name }); }
  function act(e) {
    var el = e.target.closest && e.target.closest('[data-do]'); if (!el) return;
    var is = { FORM: 'submit', INPUT: 'input', CANVAS: 'pointerdown' }[el.tagName] || 'click';
    if (e.type !== is) return;
    if (is === 'submit' && !(el.checkValidity() && [].some.call(el.elements, function (x) { return /text|email/.test(x.type) && x.value.trim(); }))) return;
    doing(el.getAttribute('data-do'));
  }

  setInterval(function () {
    if (d.visibilityState !== 'visible') return;
    open++; look();
    if (alive) visit();
    if (visited && still < 60) { still++; secs++; }
  }, 1000);
  ['wheel', 'touchstart', 'pointermove', 'pointerdown', 'keydown'].forEach(function (t) { addEventListener(t, function (e) { if (e.isTrusted) { alive = true; still = 0; } }, { passive: true, capture: true }); });
  ['click', 'submit', 'input', 'pointerdown'].forEach(function (t) { d.addEventListener(t, act, true); });
  d.addEventListener('did', function (e) { doing(e.detail); }); // the page's own script can say it too
  d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'hidden') leave(); });
  addEventListener('pagehide', leave);
})();
