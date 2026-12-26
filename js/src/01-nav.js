(function () {
  'use strict';

  // Activate non-blocking stylesheets marked with data-async-css (replaces inline onload for CSP).
  document.querySelectorAll('link[data-async-css]').forEach(function (l) {
    l.media = 'all';
  });

  // Delegated click handlers replacing inline onclick attributes (for strict CSP).
  document.addEventListener('click', function (e) {
    var openEl = e.target.closest ? e.target.closest('[data-open-target]') : null;
    if (openEl) {
      var target = document.getElementById(openEl.getAttribute('data-open-target'));
      if (target) target.open = true;
    }
    var actionEl = e.target.closest ? e.target.closest('[data-action="print"]') : null;
    if (actionEl) {
      window.print();
    }
  });

  var ham = document.querySelector('.hamburger');
  var nav = document.querySelector('nav');
  if (ham && nav) {
    ham.setAttribute('aria-expanded', 'false');
    ham.addEventListener('click', function () {
      var isOpen = ham.classList.toggle('open');
      nav.classList.toggle('open');
      ham.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        var hadFocus = nav.contains(document.activeElement);
        ham.classList.remove('open');
        nav.classList.remove('open');
        ham.setAttribute('aria-expanded', 'false');
        if (hadFocus) ham.focus();
      }
    });
  }

  // "More" dropdown: <details>/<summary> gives keyboard toggling for free,
  // but we still close it when the user clicks elsewhere or presses Escape.
  var more = document.querySelector('.nav-more');
  if (more) {
    document.addEventListener('click', function (e) {
      if (more.hasAttribute('open') && !more.contains(e.target)) {
        more.removeAttribute('open');
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && more.hasAttribute('open')) {
        var hadFocus = more.contains(document.activeElement);
        more.removeAttribute('open');
        var sum = more.querySelector('summary');
        if (hadFocus && sum) sum.focus();
      }
    });
  }

  // Highlight the link that matches the current page.
  var links = document.querySelectorAll('nav a');
  var parts = window.location.pathname.split('/').filter(Boolean);
  var cur = parts.length ? parts[parts.length - 1] : 'index';
  if (cur === 'index.html' || cur === 'index') {
    if (parts.length > 1) cur = parts[parts.length - 2];
    else cur = 'index';
  }
  cur = cur.replace(/\.html$/, '');
  links.forEach(function (l) {
    var href = l.getAttribute('href');
    if (!href || href.indexOf('tel:') === 0) return;
    var segs = href.split('/').filter(Boolean);
    var clean = segs.length ? segs[segs.length - 1] : '';
    clean = clean.replace(/\.html$/, '');
    if (clean === '') clean = segs.length > 1 ? segs[segs.length - 2] : 'index';
    if (clean === cur) {
      l.classList.add('active');
      l.setAttribute('aria-current', 'page');
    }
  });
})();
