// pwa.js — pendaftaran service worker, tombol pasang aplikasi, banner offline
(function () {
  'use strict';
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var w = reg.installing; if (!w) return;
          w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller && window.CL) CL.toast('Versi baru siap. Muat ulang halaman untuk memakainya.', 'info'); });
        });
      }).catch(function () {});
    });
  }
  var deferred = null;
  function btn() { return document.getElementById('installBtn'); }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; var b = btn(); if (b) b.hidden = false; });
  window.addEventListener('appinstalled', function () { deferred = null; var b = btn(); if (b) b.hidden = true; });
  // tombol ada di menu pengguna yang dibuat ulang tiap dibuka -> tampilkan lagi bila prompt tersedia
  new MutationObserver(function () { var b = btn(); if (b && deferred) b.hidden = false; }).observe(document.body, { childList: true, subtree: true });
  if (window.CL) CL.acts.installApp = async function () {
    if (!deferred) { CL.toast('Di iPhone: tekan Bagikan lalu "Tambah ke Layar Utama". Di Android: menu ⋮ lalu "Pasang aplikasi".', 'info'); return; }
    deferred.prompt(); try { await deferred.userChoice; } catch (e) {} deferred = null;
  };
  // banner offline
  var bar = document.createElement('div'); bar.id = 'offlineBar'; bar.hidden = true; bar.textContent = 'Tidak ada koneksi internet — data tidak bisa disimpan sampai tersambung lagi.';
  bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;background:#92400E;color:#fff;text-align:center;padding:6px 10px;font-weight:700;font-size:.85rem';
  document.body.appendChild(bar);
  function upd() { bar.hidden = navigator.onLine; }
  window.addEventListener('online', upd); window.addEventListener('offline', upd); upd();
})();
