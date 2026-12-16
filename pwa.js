// Add <script src="pwa.js"></script> to index.html (and <link rel="manifest" href="manifest.webmanifest">).
// Handles: offline install, update banner, KILL-SWITCH for old versions, install button, landscape fullscreen.
(function () {
  'use strict';
  var APP_VERSION = '1.0.0';        // change on every release (same as VERSION in sw.js and version.json)
  var MAX_OFFLINE_DAYS = 0;         // 0 = off. Example: 45 = the game asks the player to go online once every 45 days.

  function cmp(a, b) {              // compare "1.2.10" with "1.3.0"
    var x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (var i = 0; i < 3; i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }
  window.__cmpVersion = cmp;

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }

  function overlay(title, text, btnText, onClick, blocking) {
    var el = document.getElementById('pwa-overlay');
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'pwa-overlay';
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(8,12,24,' + (blocking ? '0.97' : '0.0') + ');display:flex;align-items:' + (blocking ? 'center' : 'flex-end') + ';justify-content:center;pointer-events:' + (blocking ? 'auto' : 'none') + ';font-family:system-ui,sans-serif;';
    var box = document.createElement('div');
    box.style.cssText = 'pointer-events:auto;background:#161d36;color:#fff;border-radius:16px;padding:18px 22px;margin:16px;max-width:420px;text-align:center;box-shadow:0 10px 40px #0008;';
    box.innerHTML = '<div style="font-size:18px;font-weight:700;margin-bottom:6px"></div><div style="opacity:.8;font-size:14px;margin-bottom:12px"></div>';
    box.children[0].textContent = title; box.children[1].textContent = text;
    var b = document.createElement('button');
    b.textContent = btnText;
    b.style.cssText = 'background:#ff7a3d;color:#fff;border:0;border-radius:12px;padding:10px 22px;font-size:16px;font-weight:700;';
    b.onclick = onClick;
    box.appendChild(b);
    if (!blocking) { var c = document.createElement('button'); c.textContent = 'Later'; c.style.cssText = 'background:none;color:#9fb0d9;border:0;margin-left:8px;font-size:14px;'; c.onclick = function () { el.remove(); }; box.appendChild(c); }
    el.appendChild(box);
    document.body.appendChild(el);
  }

  function hardUpdate() {           // clear every cache, unregister, reload (used by the kill switch)
    var tasks = [];
    if (window.caches) tasks.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }));
    if (navigator.serviceWorker) tasks.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }));
    Promise.all(tasks).catch(function () {}).then(function () { location.reload(); });
  }

  function checkVersion() {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (info) {
      if (!info || !info.version) return;                       // offline answer: nothing to check
      store('lastCheck', String(Date.now()));
      if (info.minVersion && cmp(APP_VERSION, info.minVersion) < 0) {
        overlay('Update required', info.message || 'This version is no longer supported. Please update to keep playing.', 'Update now', hardUpdate, true);
        return;
      }
      if (cmp(APP_VERSION, info.version) < 0) {
        overlay('Update available', info.message || 'A new version of the game is ready.', 'Update', hardUpdate, false);
      }
    }).catch(function () {
      if (MAX_OFFLINE_DAYS > 0) {
        var last = Number(store('lastCheck')) || 0;
        if (last && (Date.now() - last) > MAX_OFFLINE_DAYS * 86400000) {
          overlay('Connect to the internet', 'Please go online once to check for updates.', 'Retry', function () { location.reload(); }, true);
        }
      }
    });
  }

  // service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
  checkVersion();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkVersion(); });

  // install button: call window.showInstallButton() or use the event below
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; window.dispatchEvent(new Event('installable')); });
  window.installApp = function () { if (deferred) { deferred.prompt(); deferred = null; } };
  window.isInstallable = function () { return !!deferred; };

  // landscape + fullscreen on the first touch (works only where the browser allows it)
  var once = function () {
    document.removeEventListener('pointerdown', once);
    try { var el = document.documentElement; var f = el.requestFullscreen || el.webkitRequestFullscreen; if (f && !document.fullscreenElement) { var p = f.call(el); if (p && p.then) p.then(function () { try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} }).catch(function () {}); } } catch (e) {}
  };
  document.addEventListener('pointerdown', once);
})();
