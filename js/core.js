// ============================================================================
// core.js — utilitas, pemanggil API, UI dasar (toast/modal), struk, WhatsApp
// ============================================================================
(function () {
  'use strict';
  const CL = (window.CL = { S: { token: null, boot: null }, pages: {}, acts: {}, forms: {} });
  CL.VERSI = '3.3';   // dinaikkan tiap kali berkas frontend diperbarui — lihat di menu akun
  const URL_GAS = (window.APP_CONFIG || {}).GAS_URL || '';
  CL.configured = !!URL_GAS && !/GANTI|XXXX/.test(URL_GAS);
  CL.VERSI_SERVER = '';

  // ---------- selektor ----------
  CL.$ = (s, r) => (r || document).querySelector(s);
  CL.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // ---------- HTML aman: semua nilai di-escape otomatis kecuali dibungkus raw() ----------
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
  const raw = (s) => new Raw(s);
  const val = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : v === false || v == null ? '' : esc(v));
  const html = (strs, ...vals) => new Raw(strs.reduce((a, s, i) => a + s + (i < vals.length ? val(vals[i]) : ''), ''));
  CL.esc = esc; CL.raw = raw; CL.html = html;
  CL.mount = (el, r) => { el.innerHTML = Array.isArray(r) ? r.map((x) => (x instanceof Raw ? x.s : String(x))).join('') : r instanceof Raw ? r.s : String(r); return el; };

  // ---------- format ----------
  CL.rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  CL.rpC = (n) => { n = Number(n) || 0; if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + ' jt'; if (n >= 1e3) return Math.round(n / 1e3) + ' rb'; return String(Math.round(n)); };
  CL.num = (n, d = 1) => (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: d });
  const fmtDT = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const fmtD = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric' });
  CL.jamMenit = (iso) => { const d = new Date(iso); return iso && !isNaN(d) ? new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(d).replace(/\./g, ':') : '-'; };
  CL.tgl = (iso) => { const d = new Date(iso); return iso && !isNaN(d) ? fmtDT.format(d).replace(/\./g, ':').replace(',', '') : '-'; };
  CL.tglD = (iso) => { const d = new Date(iso); return iso && !isNaN(d) ? fmtD.format(d) : '-'; };
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  CL.tglPendek = (ymd) => { const p = String(ymd).slice(0, 10).split('-'); return p.length === 3 ? parseInt(p[2], 10) + ' ' + BLN[parseInt(p[1], 10) - 1] : ymd; };
  CL.hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  CL.hariLalu = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(Date.now() - n * 864e5));
  CL.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  CL.uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).slice(0, 40);
  CL.cfg = (k, d) => { const v = CL.S.boot && CL.S.boot.config ? CL.S.boot.config[k] : undefined; return v === undefined || v === '' ? d : v; };
  // Tarif ongkir bertingkat: [{sd:2,tarif:0},{sd:5,tarif:10000},{sd:null,tarif:15000}]
  // Urutan status satu nota: ikut kolom alur bila ada, kalau tidak ikut pengaturan per jenis order.
  CL.ALUR_BAWAAN = {
    'Self Service': ['Diterima', 'Selesai'],
    'Kiloan Di Tempat': ['Diterima', 'Dicuci', 'Dikeringkan', 'Disetrika', 'Siap', 'Selesai'],
    'Kiloan Antar-Jemput': ['Diterima', 'Dicuci', 'Dikeringkan', 'Disetrika', 'Siap', 'Diantar', 'Selesai']
  };
  CL.alurTipe = (tipe) => {
    try { const m = JSON.parse(CL.cfg('ALUR_STATUS', '{}')); if (Array.isArray(m[tipe]) && m[tipe].length >= 2) return m[tipe]; } catch (e) { /* bawaan */ }
    return CL.ALUR_BAWAAN[tipe] || CL.ALUR_BAWAAN['Kiloan Di Tempat'];
  };
  CL.alurNota = (t) => {
    const a = String(t.alur || '').split(',').map((x) => x.trim()).filter(Boolean);
    return a.length >= 2 ? a : CL.alurTipe(t.tipe_order);
  };
  CL.tarifOngkir = () => {
    try {
      const a = JSON.parse(CL.cfg('ONGKIR_TARIF', ''));
      if (Array.isArray(a) && a.length) return a.map((r) => ({ sd: r.sd === null || r.sd === undefined || r.sd === '' ? null : Number(r.sd), tarif: Math.max(0, Math.round(Number(r.tarif) || 0)) }));
    } catch (e) { /* pakai pengaturan lama */ }
    return [{ sd: CL.cfgNum('ONGKIR_GRATIS_KM', 2), tarif: 0 }, { sd: null, tarif: CL.cfgNum('ONGKIR_FLAT', 10000) }];
  };
  CL.hitungOngkir = (jarak) => {
    const t = CL.tarifOngkir(), j = Number(jarak) || 0;
    for (let i = 0; i < t.length; i++) if (t[i].sd === null || j <= t[i].sd) return { tarif: t[i].tarif, sd: t[i].sd, i };
    return { tarif: t[t.length - 1].tarif, sd: null, i: t.length - 1 };
  };
  CL.labelOngkir = (i) => {
    const t = CL.tarifOngkir(), r = t[i], sblm = i > 0 ? t[i - 1].sd : null;
    if (r.sd === null) return 'lebih dari ' + CL.num(sblm) + ' km';
    return (sblm === null ? 'sampai ' : 'di atas ' + CL.num(sblm) + ' km sampai ') + CL.num(r.sd) + ' km';
  };
  CL.cfgNum = (k, d) => { const n = Number(CL.cfg(k, d)); return isFinite(n) ? n : d; };

  // ---------- ikon ----------
  const IC = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11L21 7H6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 21c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/><path d="M17 4.5a3.5 3.5 0 010 7M22 21c0-3-1.5-5-4-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    tag: '<path d="M20 13l-7 7-9-9V4h7z"/><circle cx="8" cy="8" r="1.4"/>',
    camera: '<path d="M3 8h3l1.5-2h9L18 8h3v11H3z"/><circle cx="12" cy="13" r="3.5"/>',
    star: '<path d="M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.7 1-5.8L3.5 9.8l5.9-.9z"/>',
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h7V3M8 21v-7h8v7"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 114 2c-.9.7-1.5 1.2-1.5 2.3"/><circle cx="12" cy="17" r="1"/>',
    truck: '<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h0a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v0a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
    out: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
    wa: '<path d="M21 12a9 9 0 01-13.4 7.8L3 21l1.3-4.4A9 9 0 1121 12z"/><path d="M9 9c0 3 3 6 6 6l1.5-1.5-2-1-1 .7a4 4 0 01-2-2l.7-1-1-2z"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    wallet: '<path d="M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M3 7l12-3v3M17 14h2"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    bell: '<path d="M6 9a6 6 0 0112 0c0 6 2 7 2 7H4s2-1 2-7zM10 20a2 2 0 004 0"/>',
    asset: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M8 7h.01M12 7h.01"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>'
  };
  CL.icon = (n) => raw('<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>');

  // ---------- API ----------
  let pending = 0;
  function setBusy(d) {
    pending = Math.max(0, pending + d);
    const p = document.getElementById('progress'); if (p) p.hidden = pending === 0;
  }
  const inflight = {}; let epoch = 0;
  const isRead = (a) => /^(get|list|public)/.test(a);
  CL.api = function api(action, data, opt) {
    // gas-scale-turbo: permintaan baca kembar menumpang promise yang sama; penulisan menaikkan epoch
    if (!isRead(action)) { epoch++; CL.apiClear(); return apiRun(action, data, opt); }
    const k = epoch + '|' + action + '|' + JSON.stringify(data || {});
    if (inflight[k]) return inflight[k];
    const p = apiRun(action, data, opt); inflight[k] = p;
    const done = () => { delete inflight[k]; }; p.then(done, done);
    return p;
  };
  // SWR ringan: tampilkan data lama seketika, segarkan di latar (untuk halaman yang sering dibuka)
  const swr = {};
  CL.apiSWR = function (action, data, ttl, onFresh) {
    const k = action + '|' + JSON.stringify(data || {}), hit = swr[k];
    const fresh = CL.api(action, data).then((r) => { if (r && r.success) swr[k] = { t: Date.now(), r }; if (hit && onFresh) onFresh(r); return r; });
    if (hit && Date.now() - hit.t < (ttl || 30000)) return Promise.resolve(hit.r).then((r) => { fresh.catch(() => {}); return r; });
    return fresh;
  };
  CL.apiClear = () => { Object.keys(swr).forEach((k) => delete swr[k]); };
  async function apiRun(action, data, opt) {
    opt = opt || {};
    if (!CL.configured) return { success: false, message: 'Alamat server (GAS_URL) belum diisi di js/config.js.' };
    const body = JSON.stringify({ action, token: CL.S.token, data: data || {} });
    // Retry aman: aksi baca selalu, aksi tulis hanya jika membawa request_id (server menolak duplikat)
    const maxTry = !opt.write || (data && data.request_id) ? 2 : 1;
    setBusy(1);
    try {
      for (let attempt = 1; attempt <= maxTry; attempt++) {
        const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 30000);
        try {
          const res = await fetch(URL_GAS, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, signal: ctl.signal });
          clearTimeout(to);
          const j = await res.json();
          if (j && j.v) CL.VERSI_SERVER = j.v;
          if (j.code === 'AUTH' && action !== 'login' && CL.onAuthLost) CL.onAuthLost();
          else if (j.code === 'GANTI_PIN' && CL.onForcePin) CL.onForcePin();
          return j;
        } catch (err) {
          clearTimeout(to);
          if (attempt < maxTry) { await new Promise((r) => setTimeout(r, 700)); continue; }
          const msg = err.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : 'Tidak bisa terhubung ke server. Periksa koneksi internet.';
          return { success: false, message: msg + (opt.write && !(data && data.request_id) ? ' Cek menu Order sebelum menyimpan ulang agar tidak dobel.' : ''), network: true };
        }
      }
    } finally { setBusy(-1); }
  }

  // ---------- toast ----------
  CL.toast = (msg, type) => {
    const box = document.getElementById('toasts');
    const t = document.createElement('div'); t.className = 'toast ' + (type || 'success'); t.textContent = msg; t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    box.appendChild(t);
    setTimeout(() => t.remove(), type === 'error' ? 6000 : 3200);
  };
  CL.ok = (r, fallback) => { if (r && r.success) return true; CL.toast((r && r.message) || fallback || 'Terjadi kesalahan.', 'error'); return false; };

  // ---------- modal ----------
  CL.modal = (title, body, opt) => {
    opt = opt || {};
    CL.closeModal(true);
    const root = document.getElementById('modalRoot');
    const m = document.createElement('div'); m.className = 'modal-backdrop'; m.dataset.lock = opt.lock ? '1' : '';
    m.innerHTML = html`<div class="modal ${opt.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="modal-head"><h3>${title}</h3>${opt.lock ? '' : raw('<button class="icon-btn" data-act="closeModal" aria-label="Tutup"><svg class="i" viewBox="0 0 24 24">' + IC.x + '</svg></button>')}</div>
      <div class="modal-body">${body}</div></div>`.s;
    root.appendChild(m);
    m.addEventListener('mousedown', (e) => { if (e.target === m && !opt.lock) CL.closeModal(); });
    const f = m.querySelector('input:not([type=hidden]),select,textarea'); if (f && !opt.noFocus) setTimeout(() => f.focus(), 50);
    CL.modalOpts = opt;
    return m;
  };
  CL.closeModal = (silent) => { const root = document.getElementById('modalRoot'); const had = root.firstChild; root.innerHTML = ''; if (had && !silent && CL.onModalClose) CL.onModalClose(); };
  CL.modalBody = () => CL.$('#modalRoot .modal-body');
  CL.confirm = (msg, okLabel, danger) => new Promise((resolve) => {
    CL.modal('Konfirmasi', html`<p>${msg}</p><div class="row mt"><button class="btn btn-ghost grow" data-x="no">Batal</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'} grow" data-x="yes">${okLabel || 'Ya, lanjut'}</button></div>`, { noFocus: true });
    const root = document.getElementById('modalRoot');
    const h = (e) => { const b = e.target.closest('[data-x]'); if (!b) return; root.removeEventListener('click', h); CL.closeModal(true); resolve(b.dataset.x === 'yes'); };
    root.addEventListener('click', h);
  });
  CL.withBusy = async (btn, fn) => {
    if (!btn || btn.disabled) return;
    const old = btn.innerHTML; btn.disabled = true; btn.textContent = 'Memproses…';
    try { return await fn(); } finally { if (document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = old; } }
  };

  // ---------- WhatsApp ----------
  CL.waNum = (hp) => { let d = String(hp || '').replace(/\D/g, ''); if (!d) return ''; if (d.startsWith('0')) d = '62' + d.slice(1); else if (!d.startsWith('62')) d = '62' + d; return d; };
  CL.waLink = (hp, text) => 'https://wa.me/' + CL.waNum(hp) + '?text=' + encodeURIComponent(text);
  CL.fill = (tpl, v) => String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => (v[k] === undefined ? '' : v[k]));
  CL.waStruk = (t) => CL.fill(CL.cfg('TPL_WA_STRUK', ''), { nama: t.pelanggan_nama, usaha: CL.cfg('NAMA_USAHA', 'Cemara Laundry'), nota: t.nomor_nota, total: Math.round(t.total).toLocaleString('id-ID'), status_bayar: t.status_bayar === 'Lunas' ? 'Lunas' : t.status_bayar + ' (sisa ' + CL.rp(t.sisa) + ')', estimasi: t.estimasi_selesai ? CL.tgl(t.estimasi_selesai) : '-' });
  CL.waSiap = (t) => CL.fill(CL.cfg('TPL_WA_SIAP', ''), { nama: t.pelanggan_nama, usaha: CL.cfg('NAMA_USAHA', 'Cemara Laundry'), nota: t.nomor_nota, info: (t.tipe_order === 'Kiloan Antar-Jemput' ? 'Kurir kami akan segera mengantar.' : 'Silakan diambil.') + (t.sisa > 0 ? ' Sisa tagihan ' + CL.rp(t.sisa) + '.' : '') });
  CL.waTidur = (p) => CL.fill(CL.cfg('TPL_WA_TIDUR', ''), { nama: p.nama, usaha: CL.cfg('NAMA_USAHA', 'Cemara Laundry'), hari: p.hari });

  // ---------- struk ----------
  CL.strukHtml = (t) => {
    const w = CL.cfg('LEBAR_STRUK', '58') === '80' ? 36 : 28; // lebar karakter garis
    const line = (a, b) => html`<div class="r"><span>${a}</span><span>${b}</span></div>`;
    const items = (t.items || []).map((i) => html`<div class="nm">${i.nama}</div>${line(CL.num(i.qty) + ' ' + i.satuan + ' x ' + CL.num(i.harga, 0), CL.num(i.subtotal, 0))}`);
    return html`<div class="receipt">
      <div class="c b big">${CL.cfg('NAMA_USAHA', 'Cemara Laundry')}</div>
      <div class="c">${CL.cfg('ALAMAT', '')}</div><div class="c">Telp ${CL.cfg('TELEPON', '')}</div><hr>
      ${line('Nota', t.nomor_nota)}${line('Tanggal', CL.tgl(t.tanggal))}${line('Kasir', t.kasir)}
      ${line('Pelanggan', t.pelanggan_nama)}${t.pelanggan_hp ? line('HP', t.pelanggan_hp) : ''}${line('Tipe', t.tipe_order)}
      ${t.berat_kg > 0 ? line('Berat', CL.num(t.berat_kg) + ' kg') : ''}<hr>
      ${items}<hr>
      ${line('Subtotal', CL.num(t.subtotal, 0))}
      ${t.ongkir > 0 ? line('Ongkir', CL.num(t.ongkir, 0)) : ''}${t.diskon > 0 ? line('Diskon', '-' + CL.num(t.diskon, 0)) : ''}
      <div class="r big"><span>TOTAL</span><span>${CL.rp(t.total)}</span></div>
      ${line('Dibayar', CL.rp(t.bayar_total))}${t.sisa > 0 ? line('SISA', CL.rp(t.sisa)) : ''}${line('Status', t.status_bayar)}<hr>
      ${t.estimasi_selesai ? html`<div>Estimasi selesai:</div><div class="b">${CL.tgl(t.estimasi_selesai)}</div>` : ''}
      ${t.tipe_order === 'Kiloan Antar-Jemput' ? html`<div>Antar/jemput: ${t.alamat_antar}</div>${t.kurir_nama ? html`<div>Kurir: ${t.kurir_nama}</div>` : ''}${t.jadwal ? html`<div>Jadwal: ${t.jadwal}</div>` : ''}` : ''}
      ${t.catatan ? html`<div>Catatan: ${t.catatan}</div>` : ''}<hr>
      <div class="c">${CL.cfg('FOOTER_STRUK', 'Terima kasih!')}</div>
      ${t.kode_verifikasi && CL.printer ? html`<div class="qr-box">${CL.qrSvg(CL.printer.verifUrl(t), 3)}</div><div class="c small">Scan cek keaslian struk</div>` : ''}<div class="c">${'-'.repeat(w / 2)}</div></div>`;
  };
  // CL.cetak didefinisikan di printer.js

  CL.initials = (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
})();
