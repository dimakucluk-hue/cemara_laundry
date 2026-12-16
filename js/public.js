// public.js — halaman publik (harga.html, cek.html). Tanpa login, hanya membaca.
(function () {
  'use strict';
  var URL_ = (window.APP_CONFIG && APP_CONFIG.GAS_URL) || '';
  var configured = URL_ && !/GANTI|XXXX/.test(URL_);
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var rp = function (n) { return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID'); };
  function call(action, data) {
    if (!configured) return Promise.resolve({ success: false, message: 'Alamat server belum diisi (js/config.js).' });
    return fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, data: data || {} }) })
      .then(function (r) { return r.json(); }).catch(function () { return { success: false, message: 'Tidak bisa terhubung. Periksa internet Anda.' }; });
  }
  var waNum = function (hp) { var d = String(hp || '').replace(/\D/g, ''); return d.indexOf('0') === 0 ? '62' + d.slice(1) : d; };

  function ongkirHtml(d) {
    var t = d.ongkir_tarif;
    if (!t || !t.length) return '<p>Gratis untuk jarak sampai ' + esc(d.ongkir_gratis_km) + ' km. Di atas itu ongkir ' + rp(d.ongkir_flat) + '.</p>';
    var sblm = null;
    return t.map(function (r) {
      var label = r.sd === null || r.sd === undefined
        ? 'Lebih dari ' + esc(sblm) + ' km'
        : (sblm === null ? 'Sampai ' + esc(r.sd) + ' km' : 'Di atas ' + esc(sblm) + ' km sampai ' + esc(r.sd) + ' km');
      sblm = r.sd;
      return '<div class="prow"><span>' + label + '</span><b>' + (Number(r.tarif) > 0 ? rp(r.tarif) : 'Gratis') + '</b></div>';
    }).join('');
  }

  // ---------- harga ----------
  function initHarga() {
    var box = $('#hargaBox'); if (!box) return;
    call('publicHarga').then(function (r) {
      if (!r.success) { box.innerHTML = '<div class="pcard center">' + esc(r.message) + '</div>'; return; }
      var d = r.data, grp = {};
      d.layanan.forEach(function (l) { (grp[l.kategori] = grp[l.kategori] || []).push(l); });
      $('#usaha').textContent = d.usaha;
      box.innerHTML = Object.keys(grp).map(function (k) {
        return '<section class="pcard"><h2>' + esc(k) + '</h2>' + grp[k].map(function (l) {
          return '<div class="prow"><div><b>' + esc(l.nama) + '</b><div class="muted small">' + (l.min_kg ? 'min. ' + esc(l.min_kg) + ' kg · ' : '') + (l.durasi_jam ? 'selesai ±' + esc(l.durasi_jam) + ' jam' : '') + '</div></div><div class="price">' + rp(l.harga) + '<small>/' + esc(l.satuan) + '</small></div></div>';
        }).join('') + '</section>';
      }).join('') + '<section class="pcard"><h2>Antar-jemput</h2>' + ongkirHtml(d) + '</section>';
      if (d.telepon) { var a = $('#waCta'); a.href = 'https://wa.me/' + waNum(d.telepon) + '?text=' + encodeURIComponent('Halo ' + d.usaha + ', saya mau tanya layanan laundry.'); a.hidden = false; }
      $('#alamat').textContent = d.alamat || '';
    });
  }

  // ---------- penilaian pelanggan (bintang) ----------
  function nilaiBox(nota) {
    return '<div class="pcard" id="nilaiBox"><h2>Bagaimana hasil cucian Anda?</h2>' +
      '<p class="muted small">Penilaian Anda membantu kami memperbaiki layanan. Cukup sekali per nota.</p>' +
      '<div class="stars" id="stars">' + [1, 2, 3, 4, 5].map(function (n) {
        return '<button type="button" class="star" data-n="' + n + '" aria-label="' + n + ' bintang">\u2605</button>';
      }).join('') + '</div>' +
      '<textarea id="nilaiKomentar" rows="2" placeholder="Komentar (boleh dikosongkan)"></textarea>' +
      '<button class="btn mt" id="nilaiKirim" data-nota="' + esc(nota) + '" disabled>Kirim penilaian</button></div>';
  }
  function pasangNilai() {
    var box = $('#nilaiBox'); if (!box) return;
    var pilih = 0, tombol = box.querySelectorAll('.star'), kirim = $('#nilaiKirim');
    function cat() { for (var i = 0; i < tombol.length; i++) tombol[i].className = 'star' + (i < pilih ? ' on' : ''); }
    for (var i = 0; i < tombol.length; i++) {
      tombol[i].addEventListener('click', function () { pilih = Number(this.dataset.n); cat(); kirim.disabled = false; });
    }
    kirim.addEventListener('click', function () {
      if (!pilih) return;
      kirim.disabled = true; kirim.textContent = 'Mengirim…';
      call('kirimRating', { nota: kirim.dataset.nota, bintang: pilih, komentar: $('#nilaiKomentar').value })
        .then(function (r) {
          box.innerHTML = r.success
            ? '<h2>Terima kasih! \u2605'.concat(pilih > 1 ? ' \u00d7 ' + pilih : '', '</h2><p class="muted">Masukan Anda sudah kami terima.</p>')
            : '<h2>Belum terkirim</h2><p class="notice small" style="padding:8px;border-radius:8px">' + esc(r.message) + '</p>';
        });
    });
  }

  // ---------- cek status & verifikasi struk ----------
  function initCek() {
    var f = $('#cekForm'); if (!f) return;
    var out = $('#cekOut');
    function tampil(d) {
      var i = d.tahap.indexOf(d.status_order);
      out.innerHTML = '<div class="pcard"><div class="muted small">Nota ' + esc(d.nota) + '</div><h2>Halo, ' + esc(d.nama_depan) + '!</h2>' +
        '<div class="stepper">' + d.tahap.map(function (t, k) { return '<div class="stp ' + (k < i ? 'done' : k === i ? 'now' : '') + '"><i>' + (k < i ? '✓' : k + 1) + '</i><span>' + esc(t) + '</span></div>'; }).join('') + '</div>' +
        '<p class="mt">Status sekarang: <b>' + esc(d.status_order) + '</b> · Pembayaran: <b>' + esc(d.status_bayar) + '</b>' + (d.estimasi_selesai ? '<br>Estimasi selesai: ' + esc(new Date(d.estimasi_selesai).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })) : '') + '</p></div>' + (d.boleh_nilai ? nilaiBox(d.nota) : d.sudah_nilai ? '<div class="pcard center muted small">Terima kasih, nota ini sudah Anda nilai.</div>' : '');
      pasangNilai();
    }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var n = $('#nota').value.trim(); if (!n) return;
      out.innerHTML = '<div class="pcard center muted">Mencari…</div>';
      call('publicStatus', { nota: n }).then(function (r) { if (r.success) tampil(r.data); else out.innerHTML = '<div class="pcard notice">' + esc(r.message) + '</div>'; });
    });
    var m = /[#&?]k=([^&]+)/.exec(location.hash + location.search);
    if (m) {
      var kode = decodeURIComponent(m[1]);
      out.innerHTML = '<div class="pcard center muted">Memeriksa keaslian struk…</div>';
      call('verifikasi', { kode: kode }).then(function (r) {
        if (!r.success) { out.innerHTML = '<div class="pcard notice">' + esc(r.message) + '</div>'; return; }
        var d = r.data;
        out.innerHTML = d.valid ? '<div class="pcard okc"><h2>✔ Struk ASLI</h2><p>Diterbitkan oleh <b>' + esc(d.usaha) + '</b></p><div class="prow"><span>Nota</span><b>' + esc(d.nota) + '</b></div><div class="prow"><span>Atas nama</span><b>' + esc(d.atas_nama) + '</b></div><div class="prow"><span>Total</span><b>' + rp(d.total) + '</b></div><div class="prow"><span>Pembayaran</span><b>' + esc(d.status_bayar) + '</b></div></div>' + (d.boleh_nilai ? nilaiBox(d.nota) : '')
          : '<div class="pcard badc"><h2>✖ Tidak dikenali</h2><p>Struk ini tidak cocok dengan catatan kami. Hati-hati kemungkinan palsu.</p></div>';
        pasangNilai();
      });
    }
  }
  initHarga(); initCek();
})();
