// ============================================================================
// printer.js — cetak struk: dialog browser, RawBT (Android), Web Bluetooth ESC/POS
// Satu sumber data (objek transaksi) -> HTML pratinjau, byte ESC/POS, dan pesan WhatsApp.
// Dijalankan di perangkat (tidak membebani kuota Apps Script). Gagal -> otomatis dialog browser.
// ============================================================================
(function () {
  'use strict';
  const CL = window.CL, PREF = 'cemara_printer';
  const P = (CL.printer = { dev: null, chr: null });
  P.mode = () => { try { return localStorage.getItem(PREF) || 'browser'; } catch (e) { return 'browser'; } };
  P.setMode = (m) => { try { localStorage.setItem(PREF, m); } catch (e) {} };
  P.btSupported = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);

  const asc = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7E]/g, '?');
  const rpTxt = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  function wrap(s, w) { s = asc(s); const out = []; while (s.length > w) { let i = s.lastIndexOf(' ', w); if (i < 1) i = w; out.push(s.slice(0, i)); s = s.slice(i).trim(); } out.push(s); return out; }

  // ---------- susun baris (arah, teks) ----------
  P.lines = function (t) {
    const w = CL.cfg('LEBAR_STRUK', '58') === '80' ? 48 : 32, L = [];
    const c = (s, o) => wrap(s, w).forEach((x) => L.push({ a: 'c', t: x, b: o && o.b, big: o && o.big }));
    const l = (s) => wrap(s, w).forEach((x) => L.push({ a: 'l', t: x }));
    const lr = (a, b) => { a = asc(a); b = asc(b); const room = w - b.length - 1; if (a.length > room) { wrap(a, w).forEach((x, i, arr) => L.push({ a: 'l', t: x })); L.push({ a: 'l', t: ' '.repeat(Math.max(0, w - b.length)) + b }); } else L.push({ a: 'l', t: a + ' '.repeat(w - a.length - b.length) + b }); };
    const hr = () => L.push({ a: 'l', t: '-'.repeat(w) });
    c(CL.cfg('NAMA_USAHA', 'Cemara Laundry'), { b: 1, big: 1 }); c(CL.cfg('ALAMAT', '')); c('Telp ' + CL.cfg('TELEPON', '')); hr();
    lr('Nota', t.nomor_nota); lr('Tgl', CL.tgl(t.tanggal)); lr('Kasir', t.kasir); lr('Pelanggan', t.pelanggan_nama);
    if (t.pelanggan_hp) lr('HP', t.pelanggan_hp); lr('Tipe', t.tipe_order); if (t.berat_kg > 0) lr('Berat', CL.num(t.berat_kg) + ' kg'); hr();
    (t.items || []).forEach((i) => { l(i.nama); lr('  ' + CL.num(i.qty) + ' ' + i.satuan + ' x ' + CL.num(i.harga, 0), CL.num(i.subtotal, 0)); });
    hr(); lr('Subtotal', CL.num(t.subtotal, 0)); if (t.ongkir > 0) lr('Ongkir', CL.num(t.ongkir, 0)); if (t.diskon > 0) lr('Diskon', '-' + CL.num(t.diskon, 0));
    L.push({ a: 'l', t: '', sp: 1 }); lr('TOTAL', rpTxt(t.total)); L[L.length - 1].b = 1;
    lr('Dibayar', rpTxt(t.bayar_total)); if (t.sisa > 0) { lr('SISA', rpTxt(t.sisa)); L[L.length - 1].b = 1; } lr('Status', t.status_bayar); hr();
    if (t.estimasi_selesai) { l('Estimasi selesai:'); l(CL.tgl(t.estimasi_selesai)); }
    if (t.tipe_order === 'Kiloan Antar-Jemput') { l('Antar/jemput: ' + (t.alamat_antar || '-')); if (t.kurir_nama) l('Kurir: ' + t.kurir_nama); }
    if (t.catatan) l('Catatan: ' + t.catatan);
    hr(); c(CL.cfg('FOOTER_STRUK', 'Terima kasih!'));
    return L;
  };
  P.verifUrl = (t) => (t && t.kode_verifikasi ? location.origin + location.pathname.replace(/[^/]*$/, '') + 'cek.html#k=' + t.kode_verifikasi : '');

  // ---------- label cucian (ditempel di keranjang / kantong) ----------
  // Dicetak di printer yang sama. Isinya ringkas supaya mudah dibaca saat menyortir.
  P.labelLines = function (t) {
    const w = CL.cfg('LEBAR_STRUK', '58') === '80' ? 48 : 32, L = [];
    const c = (s, o) => wrap(s, w).forEach((x) => L.push({ a: 'c', t: x, b: o && o.b, big: o && o.big }));
    const lr = (a, b) => { a = asc(a); b = asc(b); const room = Math.max(0, w - b.length - 1); if (a.length > room) { L.push({ a: 'l', t: a.slice(0, w) }); L.push({ a: 'l', t: ' '.repeat(Math.max(0, w - b.length)) + b }); } else L.push({ a: 'l', t: a + ' '.repeat(w - a.length - b.length) + b }); };
    const potong = (t.items || []).reduce((a, i) => a + (Number(i.qty) || 0), 0);
    const satuan = (t.items && t.items[0] && t.items[0].satuan) || 'pcs';
    c(CL.cfg('NAMA_USAHA', 'Cemara Laundry'));
    c(String(t.nomor_nota || '').replace(/^.*-/, '') || '-', { b: 1, big: 1 });
    c(t.nomor_nota);
    L.push({ a: 'l', t: '-'.repeat(w) });
    c(String(t.pelanggan_nama || '-'), { b: 1 });
    if (t.pelanggan_hp) c(t.pelanggan_hp);
    lr('Jumlah', CL.num(potong) + ' ' + satuan);
    lr('Masuk', CL.tgl(t.tanggal));
    if (t.estimasi_selesai) lr('Ambil', CL.tgl(t.estimasi_selesai));
    lr('Tipe', String(t.tipe_order || '').replace('Kiloan ', ''));
    if (t.sisa > 0) c('BELUM LUNAS: ' + rpTxt(t.sisa), { b: 1 });
    if (t.catatan) wrap('Catatan: ' + t.catatan, w).forEach((x) => L.push({ a: 'l', t: x }));
    return L;
  };
  P.escposLabel = function (t, salinan) {
    const out = [], push = (...a) => a.forEach((x) => (Array.isArray(x) ? out.push(...x) : out.push(x)));
    const text = (s) => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0x7f); };
    push(0x1b, 0x40);
    const L = P.labelLines(t), n = Math.max(1, Math.min(5, Number(salinan) || 1));
    for (let k = 0; k < n; k++) {
      L.forEach((ln) => {
        push(0x1b, 0x61, ln.a === 'c' ? 1 : 0); push(0x1b, 0x45, ln.b ? 1 : 0); push(0x1d, 0x21, ln.big ? 0x11 : 0);
        text(ln.t); push(0x0a); push(0x1d, 0x21, 0); push(0x1b, 0x45, 0);
      });
      push(0x0a, 0x0a, 0x1d, 0x56, 0x42, 0x00);
    }
    return new Uint8Array(out);
  };
  P.labelHtml = function (t, salinan) {
    const L = P.labelLines(t), n = Math.max(1, Math.min(5, Number(salinan) || 1)), blok = [];
    for (let k = 0; k < n; k++) {
      blok.push(CL.html`<div class="receipt label-blok">${L.map((ln) => CL.html`<div class="${(ln.a === 'c' ? 'c' : '') + (ln.b ? ' b' : '') + (ln.big ? ' big2' : '')}">${ln.t || ' '}</div>`)}</div>`);
    }
    return blok;
  };
  P.printLabel = async function (t) {
    const salinan = Number(CL.cfg('LABEL_SALINAN', 1)) || 1, m = P.mode();
    try {
      if (m === 'bt') {
        const chr = await P.connect(), data = P.escposLabel(t, salinan);
        for (let i = 0; i < data.length; i += 100) { const part = data.slice(i, i + 100); if (chr.properties.writeWithoutResponse) await chr.writeValueWithoutResponse(part); else await chr.writeValue(part); await new Promise((r) => setTimeout(r, 25)); }
        CL.toast('Label dikirim ke printer.'); return;
      }
      if (m === 'rawbt') {
        const b = P.escposLabel(t, salinan); let s2 = '';
        for (let i = 0; i < b.length; i++) s2 += String.fromCharCode(b[i]);
        location.href = 'rawbt:base64,' + btoa(s2); return;
      }
    } catch (e) { CL.toast((e && e.message ? e.message : 'Printer gagal') + ' — memakai dialog cetak.', 'error'); }
    const mm = CL.cfg('LEBAR_STRUK', '58') === '80' ? 72 : 48;
    document.documentElement.style.setProperty('--rcpt-w', mm + 'mm');
    document.getElementById('printPage').textContent = '@page{size:' + (mm + 10) + 'mm auto;margin:2mm}';
    CL.mount(document.getElementById('printArea'), P.labelHtml(t, salinan));
    setTimeout(() => window.print(), 80);
  };
  CL.acts.cetakLabel = (el) => { const t = CL.trxCache[el.dataset.id]; if (t) P.printLabel(t); };

  // ---------- byte ESC/POS ----------
  P.escpos = function (t) {
    const out = [], push = (...a) => a.forEach((x) => (Array.isArray(x) ? out.push(...x) : out.push(x)));
    const text = (s) => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0x7f); };
    push(0x1b, 0x40);                                   // init
    P.lines(t).forEach((ln) => {
      push(0x1b, 0x61, ln.a === 'c' ? 1 : 0);
      push(0x1b, 0x45, ln.b ? 1 : 0);
      push(0x1d, 0x21, ln.big ? 0x11 : 0);
      text(ln.t); push(0x0a);
      push(0x1d, 0x21, 0); push(0x1b, 0x45, 0);
    });
    const url = P.verifUrl(t);
    if (url) {                                          // QR bawaan printer (GS ( k)
      const d = asc(url), n = d.length + 3;
      push(0x1b, 0x61, 1);
      push(0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
      push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x05);
      push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x30);
      push(0x1d, 0x28, 0x6b, n & 255, n >> 8, 0x31, 0x50, 0x30); text(d);
      push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30); push(0x0a);
      text('Scan untuk cek keaslian'); push(0x0a);
    }
    push(0x0a, 0x0a, 0x0a, 0x1d, 0x56, 0x42, 0x00);       // feed + potong
    return new Uint8Array(out);
  };

  // ---------- RawBT (Android) ----------
  P.rawbt = (t) => {
    const b = P.escpos(t); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    location.href = 'rawbt:base64,' + btoa(s);
  };

  // ---------- Web Bluetooth ----------
  const SERVICES = ['000018f0-0000-1000-8000-00805f9b34fb', '0000ff00-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455'];
  P.connect = async function () {
    if (!P.btSupported()) throw new Error('Peramban ini tidak mendukung Bluetooth. Pakai Chrome/Edge di Android atau komputer.');
    if (P.chr && P.dev && P.dev.gatt.connected) return P.chr;
    const dev = P.dev || (await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES }));
    P.dev = dev; dev.addEventListener('gattserverdisconnected', () => { P.chr = null; });
    const srv = await dev.gatt.connect(); let chr = null;
    for (const svc of await srv.getPrimaryServices()) { for (const c of await svc.getCharacteristics()) { if (c.properties.write || c.properties.writeWithoutResponse) { chr = c; break; } } if (chr) break; }
    if (!chr) throw new Error('Printer tidak punya karakteristik tulis. Coba mode RawBT.');
    P.chr = chr; return chr;
  };
  P.sendBT = async function (t) {
    const chr = await P.connect(), data = P.escpos(t);
    for (let i = 0; i < data.length; i += 100) { const part = data.slice(i, i + 100); if (chr.properties.writeWithoutResponse) await chr.writeValueWithoutResponse(part); else await chr.writeValue(part); await new Promise((r) => setTimeout(r, 25)); }
  };

  // ---------- cetak (dengan fallback) ----------
  P.print = async function (t) {
    const m = P.mode();
    try {
      if (m === 'bt') { await P.sendBT(t); CL.toast('Struk dikirim ke printer.'); return; }
      if (m === 'rawbt') { P.rawbt(t); return; }
    } catch (e) { CL.toast((e && e.message ? e.message : 'Printer gagal') + ' — memakai dialog cetak.', 'error'); }
    P.dialog(t);
  };
  P.dialog = (t) => {
    const mm = CL.cfg('LEBAR_STRUK', '58') === '80' ? 72 : 48;
    document.documentElement.style.setProperty('--rcpt-w', mm + 'mm');
    document.getElementById('printPage').textContent = '@page{size:' + (mm + 10) + 'mm auto;margin:2mm}';
    CL.mount(document.getElementById('printArea'), CL.strukHtml(t));
    setTimeout(() => window.print(), 80);
  };
  CL.cetak = (t) => P.print(t);

  // ---------- QR sebagai SVG (untuk pratinjau struk & halaman) ----------
  CL.qrSvg = (text, cell) => {
    try { const q = window.qrcode(0, 'M'); q.addData(String(text)); q.make(); return CL.raw(q.createSvgTag({ cellSize: cell || 3, margin: 0, scalable: true })); } catch (e) { return CL.raw(''); }
  };

  // ---------- struk sebagai gambar PNG (untuk dikirim lewat WhatsApp) ----------
  P.png = function (t, skala) {
    const lebar = CL.cfg('LEBAR_STRUK', '58') === '80' ? 576 : 384;   // titik printer thermal
    const sc = skala || 1, pad = 12 * sc, fs = 20 * sc, lh = Math.round(fs * 1.25);
    const L = P.lines(t), url = P.verifUrl(t);
    let qr = null, qrPx = 0;
    if (url) {
      try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); qr = q; qrPx = Math.min(lebar - pad * 2, q.getModuleCount() * (6 * sc)); } catch (e) { qr = null; }
    }
    const tinggi = pad * 2 + L.reduce(function (a, ln) { return a + (ln.big ? lh * 2 : lh) + (ln.sp ? 6 * sc : 0); }, 0) + (qr ? qrPx + 46 * sc : 0);
    const cv = document.createElement('canvas');
    cv.width = lebar * sc; cv.height = Math.ceil(tinggi);
    const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#000'; g.textBaseline = 'top';
    let y = pad;
    L.forEach(function (ln) {
      const big = !!ln.big, size = big ? fs * 1.8 : fs;
      g.font = (ln.b || big ? '700 ' : '400 ') + size + 'px ui-monospace, "Courier New", monospace';
      const w = g.measureText(ln.t).width;
      const x = ln.a === 'c' ? (cv.width - w) / 2 : pad;
      g.fillText(ln.t, Math.max(pad, x), y);
      y += (big ? lh * 2 : lh) + (ln.sp ? 6 * sc : 0);
    });
    if (qr) {
      const n = qr.getModuleCount(), cell = qrPx / n, x0 = (cv.width - qrPx) / 2;
      y += 8 * sc;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(Math.round(x0 + c * cell), Math.round(y + r * cell), Math.ceil(cell), Math.ceil(cell));
      y += qrPx + 6 * sc;
      g.font = '400 ' + (fs * 0.7) + 'px ui-monospace, monospace';
      const cap = 'Pindai untuk cek keaslian struk';
      g.fillText(cap, Math.max(pad, (cv.width - g.measureText(cap).width) / 2), y);
    }
    return cv.toDataURL('image/png');
  };
  P.pngBlob = function (t) {
    const d = P.png(t, 2), bin = atob(d.split(',')[1]), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: 'image/png' });
  };
  // Bagikan gambar struk: lewat share sheet HP (WhatsApp ikut muncul), atau unduh + buka chat.
  CL.acts.strukGambar = async function (el) {
    const t = CL.trxCache[el.dataset.id]; if (!t) return;
    const nama = 'Struk-' + (t.nomor_nota || 'nota') + '.png';
    let blob;
    try { blob = P.pngBlob(t); } catch (e) { return CL.toast('Gagal membuat gambar struk: ' + e.message, 'error'); }
    const file = new File([blob], nama, { type: 'image/png' });
    const pesan = CL.waStruk ? CL.waStruk(t) : ('Struk ' + t.nomor_nota);
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: pesan }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    if (t.pelanggan_hp) window.open(CL.waLink(t.pelanggan_hp, pesan), '_blank', 'noopener');
    CL.toast('Gambar struk diunduh. Lampirkan di chat WhatsApp yang terbuka.', 'info');
  };
  // Kirim otomatis lewat Fonnte (server mengunggah gambarnya ke Drive).
  CL.acts.strukGambarWA = async function (el) {
    const t = CL.trxCache[el.dataset.id]; if (!t) return;
    if (!t.pelanggan_hp) return CL.toast('Pelanggan ini belum punya nomor WhatsApp.', 'error');
    await CL.withBusy(el, async function () {
      let png;
      try { png = P.png(t, 2); } catch (e) { return CL.toast('Gagal membuat gambar: ' + e.message, 'error'); }
      const r = await CL.api('kirimStrukWA', { trx_id: t.trx_id, png: png, hp: t.pelanggan_hp }, { write: true });
      CL.toast(r.message, r.success ? 'success' : 'error');
    });
  };
  CL.acts.strukPratinjau = (el) => {
    const t = CL.trxCache[el.dataset.id]; if (!t) return;
    let src = ''; try { src = P.png(t, 2); } catch (e) { return CL.toast('Gagal membuat gambar.', 'error'); }
    CL.modal('Struk ' + t.nomor_nota, CL.html`<div style="text-align:center"><img src="${src}" alt="Struk ${t.nomor_nota}" style="max-width:100%;border:1px solid var(--line);border-radius:10px"></div>
      <div class="row wrap mt"><button class="btn btn-primary grow" data-act="strukGambar" data-id="${t.trx_id}">Bagikan gambar</button>
      ${CL.cfg('WA_AKTIF', '0') === '1' ? CL.html`<button class="btn btn-wa grow" data-act="strukGambarWA" data-id="${t.trx_id}">Kirim otomatis ke WA</button>` : ''}</div>`);
  };

  CL.acts.printerForm = () => {
    const m = P.mode(), r = (v, l, d, off) => CL.html`<label class="check" style="align-items:flex-start"><input type="radio" name="mode" value="${v}" ${m === v ? 'checked' : ''} ${off ? 'disabled' : ''}><span><b>${l}</b><br><small class="muted">${d}</small></span></label>`;
    CL.modal('Pengaturan printer (perangkat ini)', CL.html`<form data-form="printerForm"><p class="muted small">Pilihan ini hanya berlaku di perangkat yang sedang dipakai.</p>
      ${r('browser', 'Dialog cetak browser', 'Untuk printer USB/LAN/PC dengan driver (kertas 58/80 mm).')}
      ${r('rawbt', 'RawBT (Android)', 'Pasang aplikasi RawBT, sambungkan printer Bluetooth di sana.')}
      ${r('bt', 'Bluetooth langsung', P.btSupported() ? 'Chrome/Edge: pilih printer ESC/POS sekali, lalu cetak tanpa dialog.' : 'Tidak didukung peramban ini.', !P.btSupported())}
      <button class="btn btn-primary btn-block mt" type="submit">Simpan</button>
      <button class="btn btn-ghost btn-block mt" type="button" data-act="printerTest">Cetak uji coba</button></form>`);
  };
  CL.forms.printerForm = async (form) => { const m = new FormData(form).get('mode') || 'browser'; P.setMode(m); CL.closeModal(true); CL.toast('Printer: ' + m); };
  CL.acts.printerTest = () => {
    const f = CL.$('#modalRoot form'); if (f) P.setMode(new FormData(f).get('mode') || 'browser');
    P.print({ nomor_nota: 'UJI-COBA', tanggal: new Date().toISOString(), kasir: CL.S.boot.user.username, pelanggan_nama: 'Uji Coba', tipe_order: 'Kiloan Di Tempat', berat_kg: 3, subtotal: 21000, ongkir: 0, diskon: 0, total: 21000, bayar_total: 21000, sisa: 0, status_bayar: 'Lunas', items: [{ nama: 'Reguler (2 Hari)', qty: 3, satuan: 'kg', harga: 7000, subtotal: 21000 }] });
  };
})();
