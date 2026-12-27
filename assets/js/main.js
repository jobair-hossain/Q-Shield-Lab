// Q-SHIELD Lab — shared site behavior: light/dark theme, phone menu drawer, scroll reveal, footer year.
(function () {
  document.documentElement.classList.add('js');

  var root = document.documentElement;
  var T = window.QS_I18N || {}; // translated labels on the language pages

  // ---- Light / dark theme: remembers the visitor's choice, otherwise follows the system.
  var themeBtn = document.querySelector('.theme-toggle');
  var metaTheme = document.querySelector('meta[name="theme-color"]');
  function syncTheme() {
    var dark = root.getAttribute('data-theme') === 'dark';
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      themeBtn.setAttribute('aria-label', dark ? (T.toLight || 'Switch to light mode') : (T.toDark || 'Switch to dark mode'));
      themeBtn.title = dark ? (T.light || 'Light mode') : (T.dark || 'Dark mode');
    }
    if (metaTheme) metaTheme.setAttribute('content', dark ? '#0f0a1a' : '#22103a');
  }
  function setTheme(t) {
    if (t === 'dark') root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    syncTheme();
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      setTheme(next);
      try { localStorage.setItem('qs-theme', next); } catch (e) {}
    });
  }
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var follow = function (e) {
      var saved = null;
      try { saved = localStorage.getItem('qs-theme'); } catch (err) {}
      if (!saved) setTheme(e.matches ? 'dark' : 'light');
    };
    if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
  }
  syncTheme();

  // ---- Language menu: closes on outside click or Escape, and keeps the place on the page (#section).
  var lang = document.querySelector('details.lang');
  if (lang) {
    document.addEventListener('click', function (e) { if (!lang.contains(e.target)) lang.open = false; });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && lang.open) { lang.open = false; lang.querySelector('summary').focus(); }
    });
    lang.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { a.href = a.href.split('#')[0].split('?')[0] + location.search + location.hash; });
    });
  }

  // ---- Phone and tablet menu: the sidebar slides in with the page links on top.
  var toggle = document.querySelector('.sidebar-toggle');
  var topnav = document.querySelector('.topnav');
  var sidebar = document.querySelector('.sidebar');
  if (toggle && topnav && sidebar) {
    var head = document.createElement('div');
    head.className = 'drawer-head';
    head.innerHTML = '<span class="drawer-title">' + (T.menu || 'Menu') + '</span>' +
      '<button class="sidebar-close" type="button" aria-label="' + (T.closeMenu || 'Close menu') + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    var dnav = document.createElement('nav');
    dnav.className = 'drawer-nav';
    dnav.setAttribute('aria-label', T.pages || 'Pages');
    topnav.querySelectorAll(':scope > a:not(.topnav-brand)').forEach(function (a) {
      dnav.appendChild(a.cloneNode(true));
    });
    sidebar.insertBefore(dnav, sidebar.firstChild);
    sidebar.insertBefore(head, sidebar.firstChild);
    var scrim = document.createElement('div');
    scrim.className = 'sidebar-scrim';
    document.body.appendChild(scrim);
    var closeBtn = head.querySelector('.sidebar-close');

    var mobile = window.matchMedia('(max-width:960px)');
    var setInert = function () {
      // Off-screen drawer stays out of the tab order on phones.
      var hide = mobile.matches && !document.body.classList.contains('drawer-open');
      if (hide) sidebar.setAttribute('inert', ''); else sidebar.removeAttribute('inert');
    };
    var open = function () {
      document.body.classList.add('drawer-open');
      toggle.setAttribute('aria-expanded', 'true');
      setInert();
      closeBtn.focus({ preventScroll: true });
    };
    var close = function (refocus) {
      if (!document.body.classList.contains('drawer-open')) return;
      document.body.classList.remove('drawer-open');
      toggle.setAttribute('aria-expanded', 'false');
      setInert();
      if (refocus) toggle.focus({ preventScroll: true });
    };
    toggle.addEventListener('click', function () {
      document.body.classList.contains('drawer-open') ? close(true) : open();
    });
    closeBtn.addEventListener('click', function () { close(true); });
    scrim.addEventListener('click', function () { close(true); });
    dnav.addEventListener('click', function (e) { if (e.target.closest('a')) close(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(true); });
    var onChange = function () { if (!mobile.matches) close(false); setInert(); };
    if (mobile.addEventListener) mobile.addEventListener('change', onChange); else if (mobile.addListener) mobile.addListener(onChange);
    setInert();
  }

  // Use the official, UCA-hosted academic logo when available.
  // If the external image cannot load, retain a readable university-name fallback.
  document.querySelectorAll('.sidebar-affiliation-mark').forEach(function (mark) {
    var logo = mark.querySelector('img');
    if (!logo) return;
    var update = function () {
      mark.classList.toggle('has-official-logo', logo.naturalWidth > 0);
    };
    logo.addEventListener('load', update);
    logo.addEventListener('error', update);
    if (logo.complete) update();
  });

  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
    // Safety net: some browsers/contexts (privacy modes, background tabs,
    // very tall targets) can fail to fire the observer at all — never let
    // content stay permanently invisible.
    setTimeout(function () {
      revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    }, 1200);
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }
})();
