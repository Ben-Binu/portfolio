/* Shared motion: smooth scroll, headline split, scroll reveals, counters, magnetic buttons.
   Respects prefers-reduced-motion. Add ?shot to the URL to show everything without scroll reveals. */
window.Motion = (function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SHOT = /shot/.test(location.search);
  var ok = !!window.gsap;
  if (ok && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  var lenis = null;

  function smooth() {
    if (!ok || reduce || SHOT || !window.Lenis) return;
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        if (id.length < 2) return;
        var el = document.querySelector(id);
        if (el) { e.preventDefault(); lenis.scrollTo(el, { offset: -10, duration: 1.3 }); }
      });
    });
  }

  // wrap each word in a mask so lines can rise into place
  function split(el) {
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var o = document.createElement('span'); o.className = 'w';
            var i = document.createElement('span'); i.className = 'wi'; i.textContent = part;
            o.appendChild(i); frag.appendChild(o);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return el.querySelectorAll('.wi');
  }

  function intro(headline, rest, extra) {
    if (!ok || reduce) return gsap ? gsap.timeline() : null;
    var words = split(headline);
    var tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
    tl.from(words, { yPercent: 110, rotate: 4, duration: 1.1, stagger: 0.045 }, 0.15)
      .from(rest, { y: 24, opacity: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out' }, 0.55);
    if (extra) tl.add(extra, 0.35);
    return tl;
  }

  function reveals(sel) {
    if (!ok || reduce || SHOT) return;
    var els = document.querySelectorAll(sel);
    gsap.set(els, { y: 46, opacity: 0 });
    ScrollTrigger.batch(els, {
      start: 'top 88%', once: true,
      onEnter: function (b) { gsap.to(b, { y: 0, opacity: 1, duration: 1, ease: 'power3.out', stagger: 0.09, overwrite: true }); }
    });
  }

  // <span data-count data-from="0" data-to="12" data-dec="0">12</span>
  function counters() {
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var to = parseFloat(el.dataset.to), from = parseFloat(el.dataset.from || 0), dec = parseInt(el.dataset.dec || 0, 10);
      var pre = el.dataset.pre || '';
      var fmt = function (v) { return pre + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); };
      if (!ok || reduce || SHOT) { el.textContent = fmt(to); return; }
      var o = { v: from }; el.textContent = fmt(from);
      gsap.to(o, { v: to, duration: 1.8, ease: 'power2.out', onUpdate: function () { el.textContent = fmt(o.v); },
        scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
    });
  }

  function magnetic(sel) {
    if (!ok || reduce || window.matchMedia('(hover: none)').matches) return;
    document.querySelectorAll(sel).forEach(function (b) {
      var xTo = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3' }), yTo = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3' });
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * 0.25); yTo((e.clientY - r.top - r.height / 2) * 0.35);
      });
      b.addEventListener('mouseleave', function () { xTo(0); yTo(0); });
    });
  }

  // subtle 3D tilt that follows the pointer
  function tilt(el, max) {
    if (!ok || reduce || !el || window.matchMedia('(hover: none)').matches) return;
    max = max || 6;
    gsap.set(el.parentElement, { perspective: 1200 });
    var rx = gsap.quickTo(el, 'rotationX', { duration: 0.8, ease: 'power3' }), ry = gsap.quickTo(el, 'rotationY', { duration: 0.8, ease: 'power3' });
    window.addEventListener('mousemove', function (e) {
      ry(((e.clientX / innerWidth) - 0.5) * max); rx(-((e.clientY / innerHeight) - 0.5) * max);
    });
  }

  function drawPath(path, opts) {
    if (!path) return;
    var len = path.getTotalLength();
    path.style.strokeDasharray = len;
    if (!ok || reduce) { path.style.strokeDashoffset = 0; return; }
    gsap.fromTo(path, { strokeDashoffset: len }, Object.assign({ strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, opts || {}));
  }

  return { ok: ok, reduce: reduce, SHOT: SHOT, smooth: smooth, split: split, intro: intro, reveals: reveals,
           counters: counters, magnetic: magnetic, tilt: tilt, drawPath: drawPath };
})();
