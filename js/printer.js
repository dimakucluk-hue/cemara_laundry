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
