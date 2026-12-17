// ============================================================================
// app.js — boot, login, ganti PIN, kerangka menu per peran, router, event global
// ============================================================================
(function () {
  'use strict';
  const CL = window.CL, S = CL.S;
  const { $, $$, html, raw, mount, icon, api, toast, modal, closeModal, withBusy } = CL;

  // ---------- penyimpanan token (berumur 12 jam, bisa dicabut server) ----------
  const KEY = 'cemara_token';
  const store = {
    get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    set(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) {} }
  };

  // ---------- menu per peran ----------
  const ALL = ['owner', 'supervisor', 'kasir'], SPV = ['owner', 'supervisor'], OWN = ['owner'];
  const NAV = [
    { id: 'dashboard', label: 'Beranda', icon: 'home', roles: ALL, grp: 'main' },
    { id: 'kasir', label: 'Kasir', icon: 'cart', roles: ALL, grp: 'main' },
    { id: 'order', label: 'Order', icon: 'list', roles: ALL, grp: 'main' },
    { id: 'pelanggan', label: 'Pelanggan', icon: 'users', roles: ALL, grp: 'main' },
    { id: 'shift', label: 'Shift & Kas', icon: 'clock', roles: ALL, grp: 'main' },
    { id: 'piutang', label: 'Piutang', icon: 'wallet', roles: ALL, grp: 'main' },
    { id: 'promo', label: 'Promo & Kontrak', icon: 'tag', roles: SPV, grp: 'kelola' },
    { id: 'layanan', label: 'Layanan & Harga', icon: 'tag', roles: SPV, grp: 'kelola' },
    { id: 'stok', label: 'Stok', icon: 'box', roles: SPV, grp: 'kelola' },
    { id: 'keuangan', label: 'Pembelian & Biaya', icon: 'wallet', roles: SPV, grp: 'kelola' },
    { id: 'mesin', label: 'Mesin', icon: 'box', roles: ALL, grp: 'main' },
    { id: 'target', label: 'Target', icon: 'chart', roles: ALL, grp: 'main' },
    { id: 'absensi', label: 'Absensi', icon: 'clock', roles: ALL, grp: 'kelola' },
    { id: 'laporan', label: 'Laporan', icon: 'chart', roles: OWN, grp: 'kelola' },
    { id: 'aset', label: 'Aset', icon: 'box', roles: OWN, grp: 'kelola' },
    { id: 'notifikasi', label: 'Notifikasi WA', icon: 'wa', roles: OWN, grp: 'kelola' },
    { id: 'impor', label: 'Impor data lama', icon: 'upload', roles: OWN, grp: 'kelola' },
    { id: 'karyawan', label: 'Karyawan', icon: 'truck', roles: SPV, grp: 'kelola' },
    { id: 'pengguna', label: 'Pengguna', icon: 'shield', roles: OWN, grp: 'kelola' },
    { id: 'penilaian', label: 'Penilaian pelanggan', icon: 'star', roles: SPV, grp: 'kelola' },
    { id: 'cadangan', label: 'Cadangan data', icon: 'save', roles: OWN, grp: 'kelola' },
    { id: 'panduan', label: 'Panduan kasir', icon: 'help', roles: ALL, grp: 'kelola' },
    { id: 'pengaturan', label: 'Pengaturan', icon: 'cog', roles: OWN, grp: 'kelola' }
  ];
  CL.canSee = (id) => id === 'more' || NAV.some((n) => n.id === id && n.roles.indexOf(S.boot.user.role) >= 0);
  const ROLE_LBL = { owner: 'Owner', supervisor: 'Supervisor', kasir: 'Kasir' };

  // ---------- kerangka (sidebar, topbar, bottom nav) ----------
  function renderChrome() {
    if (!S.boot) return;
    const u = S.boot.user, nav = NAV.filter((n) => n.roles.indexOf(u.role) >= 0), cur = S.route || 'dashboard';
    const link = (n) => html`<a class="nav-link ${cur === n.id ? 'on' : ''}" href="#/${n.id}">${icon(n.icon)} ${n.label}</a>`;
    mount($('#sidebar'), html`<div class="brand"><img src="img/logo.png" alt="Cemara Laundry"></div>
      ${nav.filter((n) => n.grp === 'main').map(link)}
      ${nav.some((n) => n.grp === 'kelola') ? html`<div class="nav-sep">Kelola</div>${nav.filter((n) => n.grp === 'kelola').map(link)}` : ''}`);
    const title = (NAV.find((n) => n.id === cur) || { label: cur === 'more' ? 'Menu' : 'Beranda' }).label;
    const sh = S.boot.shift_aktif;
    mount($('#topbar'), html`<img class="logo-sm" src="img/icon.png" alt=""><h2>${title}</h2><span class="sp"></span>
      ${sh ? html`<button class="shift-pill open" data-act="nav" data-v="shift"><span class="dot"></span>Shift ${sh.shift.shift_nama}</button>` : u.role === 'kasir' ? html`<button class="shift-pill closed" data-act="nav" data-v="shift"><span class="dot"></span>Shift belum dibuka</button>` : ''}
      <button class="user-btn" data-act="userMenu" aria-haspopup="true"><span class="avatar">${CL.initials(u.nama)}</span><span class="small">${u.nama.split(' ')[0]}</span></button>`);
    const moreOn = ['more', 'shift', 'piutang', 'mesin', 'target', 'absensi', 'promo', 'layanan', 'stok', 'keuangan', 'laporan', 'aset', 'notifikasi', 'impor', 'karyawan', 'pengguna', 'pengaturan'].indexOf(cur) >= 0;
    const b = (id, ic, lb, on, cls) => html`<button data-act="nav" data-v="${id}" class="${on ? 'on' : ''} ${cls || ''}" aria-label="${lb}">${cls ? html`<span class="pill">${icon(ic)}</span>` : icon(ic)}<span>${lb}</span></button>`;
    mount($('#bottomNav'), html`${b('dashboard', 'home', 'Beranda', cur === 'dashboard')}${b('order', 'list', 'Order', cur === 'order')}${b('kasir', 'cart', 'Kasir', cur === 'kasir', 'main-act')}${b('pelanggan', 'users', 'Pelanggan', cur === 'pelanggan')}${b('more', 'more', 'Menu', moreOn)}`);
  }
  CL.updateChrome = renderChrome;

  // ---------- router ----------
  CL.go = (id) => { if (location.hash !== '#/' + id) location.hash = '#/' + id; else route(); };
  function route() {
    if (!S.boot) return;
    let id = (location.hash.replace(/^#\//, '') || 'dashboard').split('?')[0];
    if (!CL.canSee(id) || !(CL.pages[id] || id === 'more')) id = 'dashboard';
    S.route = id;
    if (S.chart3d) { S.chart3d.destroy(); S.chart3d = null; }
    closeModal(true); $('#menuPop') && $('#menuPop').remove();
    renderChrome();
    (CL.pages[id === 'more' ? 'more' : id])();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  CL.refreshBoot = async () => { const r = await api('bootstrap'); if (r.success) { S.boot = r.data; renderChrome(); } };
  CL.refreshShift = async () => { const r = await api('getShiftAktif'); if (r.success && S.boot) { S.boot.shift_aktif = r.data; renderChrome(); } };

  // ---------- login / logout ----------
  function showLogin(msg) {
    $('#appShell').hidden = true; $('#loginScreen').hidden = false;
    $('#configWarn').hidden = CL.configured;
    const e = $('#loginError'); e.hidden = !msg; e.textContent = msg || '';
    $('#loginPin').value = ''; setTimeout(() => ($('#loginUser').value ? $('#loginPin') : $('#loginUser')).focus(), 50);
  }
  function startApp() {
    $('#loginScreen').hidden = true; $('#appShell').hidden = false;
    S.pos = null; S.dash = null; S.ord = null; S.pel = null; S.view3d = undefined;
    if (S.boot.user.wajib_ganti_pin) { renderChrome(); showPinModal(true); return; }
    if (!location.hash || location.hash === '#/login') history.replaceState(null, '', '#/dashboard');
    route();
  }
  $('#pinEye').addEventListener('click', () => { const i = $('#loginPin'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; $('#pinEye').setAttribute('aria-label', show ? 'Sembunyikan PIN' : 'Tampilkan PIN'); });
  $('#loginPin').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#loginBtn'), err = $('#loginError'); err.hidden = true;
    const username = $('#loginUser').value.trim(), pin = $('#loginPin').value;
    if (!username || pin.length !== 6) { err.textContent = 'Isi username dan PIN 6 angka.'; err.hidden = false; return; }
    await withBusy(btn, async () => {
      const r = await api('login', { username, pin });
      if (!r.success) { err.textContent = r.message || 'Gagal masuk.'; err.hidden = false; $('#loginPin').value = ''; $('#loginPin').focus(); return; }
      S.token = r.data.token; store.set(S.token); S.boot = r.data.boot;
      $('#loginPin').value = ''; startApp();
    });
  });
  CL.onAuthLost = () => { if (!S.token) return; S.token = null; store.set(null); S.boot = null; closeModal(true); showLogin('Sesi berakhir, silakan login lagi.'); };
  CL.onForcePin = () => { if (!CL.modalOpts || !CL.modalOpts.lock) showPinModal(true); };
  async function doLogout(all) {
    try { await api('logout', { semua: !!all }, { write: true }); } catch (e) {}
    S.token = null; store.set(null); S.boot = null; closeModal(true); location.hash = ''; showLogin();
  }

  // ---------- ganti PIN ----------
  function showPinModal(force) {
    modal(force ? 'Buat PIN baru Anda' : 'Ganti PIN', html`<form data-form="changePin">
      ${force ? html`<div class="notice blue mb">Demi keamanan, ganti PIN awal dengan PIN pribadi Anda sebelum memakai aplikasi.</div>` : ''}
      <label class="field"><span>PIN lama</span><input type="password" name="pin_lama" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required autocomplete="current-password"></label>
      <label class="field"><span>PIN baru (6 angka)</span><input type="password" name="pin_baru" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required autocomplete="new-password"></label>
      <label class="field"><span>Ulangi PIN baru</span><input type="password" name="ulang" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required autocomplete="new-password"></label>
      <p class="muted small">Hindari PIN mudah ditebak seperti 123456, 111111, atau tanggal lahir.</p>
      <button class="btn btn-primary btn-block" type="submit">Simpan PIN</button>
      ${force ? html`<button type="button" class="btn btn-ghost btn-block mt" data-act="logout">Keluar</button>` : ''}</form>`, { lock: !!force });
  }
  CL.forms.changePin = async (form) => {
    const fd = new FormData(form);
    if (fd.get('pin_baru') !== fd.get('ulang')) return toast('PIN baru dan ulangi PIN tidak sama.', 'error');
    const r = await api('changePin', { pin_lama: fd.get('pin_lama'), pin_baru: fd.get('pin_baru') }, { write: true });
    if (!CL.ok(r)) return;
    S.token = r.data.token; store.set(S.token); S.boot.user.wajib_ganti_pin = false;
    closeModal(true); toast(r.message);
    if (!S.route) { history.replaceState(null, '', '#/dashboard'); } route();
  };
  CL.acts.pinForm = () => showPinModal(false);
  CL.acts.logout = () => doLogout(false);
  CL.acts.logoutAll = async () => { if (await CL.confirm('Keluar dari SEMUA perangkat yang sedang memakai akun ini?', 'Ya, keluar semua')) doLogout(true); };
  CL.acts.closeModal = () => closeModal();
  CL.acts.reload = () => route();
  CL.acts.userMenu = (el, e) => {
    const old = $('#menuPop'); if (old) { old.remove(); return; }
    const u = S.boot.user, m = document.createElement('div'); m.id = 'menuPop'; m.className = 'menu-pop';
    m.innerHTML = html`<div class="who"><b>${u.nama}</b><div class="muted small">@${u.username} · ${ROLE_LBL[u.role]}</div></div>
      <button data-act="printerForm">${icon('print')} Atur printer</button><button data-act="installApp" id="installBtn" hidden>${icon('upload')} Pasang aplikasi</button><button data-act="pinForm">${icon('shield')} Ganti PIN</button><button data-act="logoutAll">${icon('users')} Keluar dari semua perangkat</button><button data-act="logout" style="color:var(--danger)">${icon('out')} Keluar</button>
      <div class="muted small" style="padding:8px 12px;border-top:1px solid var(--line)">Versi aplikasi <b>${CL.VERSI}</b> · server <b>${CL.VERSI_SERVER || '-'}</b></div>`.s;
    $('#topbar').appendChild(m); e.stopPropagation();
  };

  // ---------- event global ----------
  document.addEventListener('click', (e) => {
    const pop = $('#menuPop'); if (pop && !e.target.closest('#menuPop') && !e.target.closest('[data-act="userMenu"]')) pop.remove();
    const el = e.target.closest('[data-act]'); if (!el) return;
    if (el.tagName === 'SELECT' || el.tagName === 'OPTION') return; // select ditangani lewat 'change'
    const fn = CL.acts[el.dataset.act]; if (!fn) return;
    if (el.tagName !== 'A') e.preventDefault();
    if (el.dataset.act !== 'userMenu' && pop) pop.remove();
    fn(el, e);
  });
  document.addEventListener('change', (e) => { const el = e.target; if (el.tagName === 'SELECT' && el.dataset.act && CL.acts[el.dataset.act]) CL.acts[el.dataset.act](el, e); });
  document.addEventListener('input', (e) => CL.onInput && CL.onInput(e));
  document.addEventListener('mouseover', (e) => CL.onHover && CL.onHover(e));
  document.addEventListener('submit', async (e) => {
    const f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault();
    const h = CL.forms[f.dataset.form]; if (!h) return;
    await withBusy(f.querySelector('button[type=submit]'), () => h(f));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && CL.modalOpts && !CL.modalOpts.lock && $('#modalRoot').firstChild) closeModal(); });
  window.addEventListener('afterprint', () => { const p = $('#printArea'); if (p) p.innerHTML = ''; });

  // Dashboard menyegarkan diri tiap menit saat terlihat
  setInterval(() => { if (S.boot && S.route === 'dashboard' && !document.hidden && !$('#modalRoot').firstChild) CL.pages.dashboard(true); }, 60000);

  // ---------- mulai ----------
  (async function init() {
    if (!CL.configured) { showLogin(); return; }
    const tk = store.get();
    if (!tk) { showLogin(); return; }
    S.token = tk;
    $('#loginScreen').hidden = true;
    const r = await api('bootstrap');
    if (r.success) { S.boot = r.data; startApp(); return; }
    if (r.network) { S.token = null; showLogin(r.message + ' Muat ulang halaman setelah terhubung.'); S.token = null; return; }
    S.token = null; store.set(null); showLogin(r.code === 'AUTH' ? '' : r.message);
  })();
})();
