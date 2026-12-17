// ============================================================================
// pages2.js — Fase 2–3: Stok, Keuangan (pembelian & pengeluaran), Piutang, Laporan/BEP,
// Aset, Notifikasi WhatsApp, Impor data lama
// ============================================================================
(function () {
  'use strict';
  const CL = window.CL, S = CL.S, P = CL.pages;
  const { $, $$, html, raw, rp, num, tgl, tglD, tglPendek, icon, api, toast, modal, closeModal, mount, withBusy } = CL;
  const view = () => document.getElementById('view');
  const role = () => S.boot.user.role;
  const skel = (n) => raw('<div class="stack">' + '<div class="skeleton"></div>'.repeat(n || 3) + '</div>');
  const errBox = (m) => html`<div class="card empty"><b>Gagal memuat</b>${m || ''}<div class="mt"><button class="btn btn-primary" data-act="reload">Coba lagi</button></div></div>`;
  const field = (l, inner) => html`<label class="field"><span>${l}</span>${inner}</label>`;
  const opts = (list, sel) => list.map((o) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return html`<option value="${v}" ${String(v) === String(sel) ? 'selected' : ''}>${l}</option>`; });
  const here = (id) => S.route === id;
  const bulanIni = () => CL.hariIni().slice(0, 7);
  const BLN_LBL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const blnLabel = (ym) => BLN_LBL[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4);
  const monthInput = (act, v) => html`<input type="month" value="${v}" data-act="${act}" style="max-width:190px;min-height:40px">`;
  const csvDownload = (name, rows) => {
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  // ==========================================================================
  // STOK
  // ==========================================================================
  const STOK_BADGE = { Aman: 'ok', Menipis: 'warn', Habis: 'danger' };
  P.stok = async function () {
    const head = html`<div class="page-head"><h1>Stok barang</h1><div class="row"><button class="btn btn-ghost btn-sm" data-act="beliForm">${icon('plus')} Pembelian</button><button class="btn btn-primary btn-sm" data-act="brgForm">${icon('plus')} Barang</button></div></div>`;
    mount(view(), html`${head}${skel(3)}`);
    const r = await api('listBarang', {}); if (!here('stok')) return;
    if (!r.success) return mount(view(), errBox(r.message));
    S.brg = r.data;
    const low = r.data.filter((b) => b.aktif === true && b.status !== 'Aman');
    mount(view(), html`${head}
      ${low.length ? html`<div class="notice mb">⚠️ ${low.length} barang perlu dibeli: ${low.map((b) => b.nama).join(', ')}.</div>` : ''}
      <div class="notice blue mb small">Barang yang namanya sama dengan layanan "Perlengkapan" (mis. Deterjen (sachet)) otomatis berkurang saat terjual di kasir.</div>
      ${r.data.length ? html`<div class="list">${r.data.map((b) => html`<div class="card ${b.aktif === true ? '' : 'off'}"><div class="row between"><div><b>${b.nama}</b><div class="muted small">Minimum ${num(b.stok_min)} ${b.satuan}${b.harga_terakhir > 0 ? ' · beli terakhir ' + rp(b.harga_terakhir) : ''}</div></div><div class="right"><div class="brandfont" style="font-size:1.4rem;font-weight:800">${num(b.stok)} <small class="muted">${b.satuan}</small></div><span class="badge ${STOK_BADGE[b.status]}">${b.status}</span></div></div>
        <div class="row wrap mt"><button class="btn btn-sm btn-ghost grow" data-act="beliForm" data-id="${b.barang_id}">Beli</button><button class="btn btn-sm btn-ghost grow" data-act="adjForm" data-id="${b.barang_id}">Sesuaikan</button><button class="btn btn-sm btn-ghost grow" data-act="mutForm" data-id="${b.barang_id}">Riwayat</button><button class="btn btn-sm btn-ghost" data-act="brgForm" data-id="${b.barang_id}">Ubah</button></div></div>`)}</div>` : html`<div class="card empty"><b>Belum ada barang</b>Tambahkan deterjen, softener, dan kebutuhan lain.</div>`}`);
  };
  CL.acts.brgForm = (el) => {
    const b = el.dataset.id ? S.brg.find((x) => x.barang_id === el.dataset.id) : { nama: '', satuan: 'pcs', stok_min: 0, aktif: true };
    modal(el.dataset.id ? 'Ubah barang' : 'Barang baru', html`<form data-form="saveBarang" ${el.dataset.id ? raw('data-id="' + CL.esc(el.dataset.id) + '"') : ''}>${field('Nama barang', html`<input type="text" name="nama" required value="${b.nama}">`)}<div class="grid2">${field('Satuan', html`<input type="text" name="satuan" value="${b.satuan}" placeholder="sachet / botol / pcs">`)}${field('Stok minimum (peringatan)', html`<input type="number" name="stok_min" min="0" step="any" value="${b.stok_min}">`)}</div>${el.dataset.id ? html`<label class="check"><input type="checkbox" name="aktif" ${b.aktif === true ? 'checked' : ''}> Aktif</label>` : ''}<button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveBarang = async (form) => {
    const fd = new FormData(form), d = { nama: fd.get('nama'), satuan: fd.get('satuan'), stok_min: Number(fd.get('stok_min')) };
    if (form.dataset.id) { d.barang_id = form.dataset.id; d.aktif = fd.get('aktif') === 'on'; }
    const r = await api('saveBarang', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.stok(); }
  };
  CL.acts.adjForm = (el) => {
    const b = S.brg.find((x) => x.barang_id === el.dataset.id);
    modal('Penyesuaian stok — ' + b.nama, html`<form data-form="adjStok" data-id="${b.barang_id}"><p class="muted">Stok sistem sekarang <b>${num(b.stok)} ${b.satuan}</b>. Isi hasil hitung fisik (stok opname).</p>${field('Stok sebenarnya', html`<input type="number" name="stok_baru" step="any" min="0" required value="${b.stok}">`)}${field('Alasan (wajib)', html`<input type="text" name="alasan" required placeholder="mis. stok opname, tumpah, rusak">`)}<button class="btn btn-primary btn-block" type="submit">Simpan penyesuaian</button></form>`);
  };
  CL.forms.adjStok = async (form) => {
    const fd = new FormData(form), r = await api('adjustStok', { barang_id: form.dataset.id, stok_baru: Number(fd.get('stok_baru')), alasan: fd.get('alasan') }, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.stok(); }
  };
  CL.acts.mutForm = async (el) => {
    const b = S.brg.find((x) => x.barang_id === el.dataset.id), r = await api('listMutasi', { barang_id: b.barang_id });
    if (!CL.ok(r)) return;
    modal('Riwayat — ' + b.nama, r.data.length ? html`<div class="tbl-wrap"><table><tbody>${r.data.map((m) => html`<tr><td><b>${m.jenis}</b><div class="muted small">${tgl(m.waktu)} · ${m.username}${m.alasan ? ' · ' + m.alasan : ''}</div></td><td class="num ${m.qty < 0 ? 'neg' : 'pos'}"><b>${m.qty > 0 ? '+' : ''}${num(m.qty)}</b><div class="muted small">→ ${num(m.stok_setelah)}</div></td></tr>`)}</tbody></table></div>` : html`<p class="muted">Belum ada pergerakan stok.</p>`, { wide: true });
  };
  CL.acts.beliForm = (el) => {
    const l = (S.brg || []).filter((b) => b.aktif === true);
    if (!l.length) { toast('Tambahkan barang dulu.', 'error'); return; }
    const sel = el.dataset.id || l[0].barang_id;
    modal('Catat pembelian stok', html`<form data-form="savePembelian">${field('Barang', html`<select name="barang_id">${opts(l.map((b) => [b.barang_id, b.nama + ' (' + b.satuan + ')']), sel)}</select>`)}
      <div class="grid2">${field('Jumlah', html`<input type="number" name="qty" min="0" step="any" required inputmode="decimal">`)}${field('Harga per satuan (Rp)', html`<input type="number" name="harga_satuan" min="0" required inputmode="numeric">`)}</div>
      <div class="grid2">${field('Pemasok', html`<input type="text" name="pemasok" placeholder="opsional">`)}${field('Tanggal', html`<input type="date" name="tanggal" value="${CL.hariIni()}" style="width:100%;min-height:46px;padding:10px 14px;border:1.5px solid var(--line);border-radius:12px">`)}</div>
      ${field('Dibayar dengan', html`<select name="metode">${opts(['Tunai', 'Transfer', 'QRIS'])}</select>`)}<input type="hidden" name="rid" value="${CL.uid()}">
      <button class="btn btn-primary btn-block mt" type="submit">Simpan pembelian</button></form>`);
  };
  CL.forms.savePembelian = async (form) => {
    const fd = new FormData(form);
    const r = await api('savePembelian', { barang_id: fd.get('barang_id'), qty: Number(fd.get('qty')), harga_satuan: Number(fd.get('harga_satuan')), pemasok: fd.get('pemasok'), tanggal: fd.get('tanggal'), metode: fd.get('metode'), request_id: fd.get('rid') }, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); if (here('stok')) P.stok(); else if (here('keuangan')) P.keuangan(); }
  };

  // ==========================================================================
  // KEUANGAN: pembelian + pengeluaran
  // ==========================================================================
  P.keuangan = async function () {
    S.keu = S.keu || { tab: 'pengeluaran', bulan: bulanIni() };
    const k = S.keu;
    mount(view(), html`<div class="page-head"><h1>Pembelian & pengeluaran</h1>${monthInput('keuBulan', k.bulan)}</div><div class="tabs"><button class="${k.tab === 'pengeluaran' ? 'on' : ''}" data-act="keuTab" data-v="pengeluaran">Pengeluaran</button><button class="${k.tab === 'pembelian' ? 'on' : ''}" data-act="keuTab" data-v="pembelian">Pembelian stok</button></div><div id="keuBody">${skel(3)}</div>`);
    const exp = k.tab === 'pengeluaran', r = await api(exp ? 'listPengeluaran' : 'listPembelian', { bulan: k.bulan }); if (!here('keuangan')) return;
    if (!r.success) return mount($('#keuBody'), errBox(r.message));
    S.keuData = r.data;
    mount($('#keuBody'), exp ? html`<div class="row between mb"><div class="stat"><div class="l">Total ${blnLabel(k.bulan)}</div><div class="n">${rp(r.data.total)}</div></div><button class="btn btn-primary" data-act="expForm">${icon('plus')} Pengeluaran</button></div>
      ${Object.keys(r.data.per_kategori).length ? html`<div class="card mb"><h3>Per kategori</h3>${Object.keys(r.data.per_kategori).sort((a, b) => r.data.per_kategori[b] - r.data.per_kategori[a]).map((c) => html`<div class="mb"><div class="row between small"><b>${c}</b><span>${rp(r.data.per_kategori[c])}</span></div><div class="bar"><i style="width:${Math.round(r.data.per_kategori[c] / r.data.total * 100)}%"></i></div></div>`)}</div>` : ''}
      ${r.data.items.length ? html`<div class="list">${r.data.items.map((x) => html`<div class="item-card"><div class="l1"><span>${x.kategori}</span><span>${rp(x.jumlah)}</span></div><div class="muted small">${tglD(x.tanggal)}${x.catatan ? ' · ' + x.catatan : ''} · ${x.username}</div></div>`)}</div>` : html`<div class="card empty"><b>Belum ada pengeluaran bulan ini</b>Catat listrik, air, gaji, sewa, dll.</div>`}`
      : html`<div class="row between mb"><div class="stat"><div class="l">Total ${blnLabel(k.bulan)}</div><div class="n">${rp(r.data.total)}</div></div><button class="btn btn-primary" data-act="beliForm">${icon('plus')} Pembelian</button></div>
      ${r.data.items.length ? html`<div class="list">${r.data.items.map((x) => html`<div class="item-card"><div class="l1"><span>${x.barang_nama}</span><span>${rp(x.total)}</span></div><div class="muted small">${tglD(x.tanggal)} · ${num(x.qty)} × ${rp(x.harga_satuan)}${x.pemasok ? ' · ' + x.pemasok : ''}</div></div>`)}</div>` : html`<div class="card empty"><b>Belum ada pembelian bulan ini</b>Pembelian otomatis menambah stok.</div>`}`);
  };
  CL.acts.keuTab = (el) => { S.keu.tab = el.dataset.v; P.keuangan(); };
  CL.acts.keuBulan = (el) => { if (/^\d{4}-\d{2}$/.test(el.value)) { S.keu.bulan = el.value; P.keuangan(); } };
  document.addEventListener('change', (e) => { const el = e.target; if (el.type === 'month' && el.dataset.act && CL.acts[el.dataset.act]) CL.acts[el.dataset.act](el, e); });
  CL.acts.beliForm = ((orig) => (el, e) => {
    if (!S.brg) { api('listBarang', {}).then((r) => { if (CL.ok(r)) { S.brg = r.data; orig(el, e); } }); return; } orig(el, e);
  })(CL.acts.beliForm);
  CL.acts.expForm = () => modal('Catat pengeluaran', html`<form data-form="saveExp">${field('Kategori', html`<select name="kategori">${opts(S.keuData.kategori)}</select>`)}<div class="grid2">${field('Jumlah (Rp)', html`<input type="number" name="jumlah" min="1" required inputmode="numeric">`)}${field('Tanggal', html`<input type="date" name="tanggal" value="${CL.hariIni()}" style="width:100%;min-height:46px;padding:10px 14px;border:1.5px solid var(--line);border-radius:12px">`)}</div>${field('Catatan', html`<input type="text" name="catatan" placeholder="mis. token listrik Desember">`)}<input type="hidden" name="rid" value="${CL.uid()}"><button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  CL.forms.saveExp = async (form) => {
    const fd = new FormData(form), r = await api('savePengeluaran', { kategori: fd.get('kategori'), jumlah: Number(fd.get('jumlah')), tanggal: fd.get('tanggal'), catatan: fd.get('catatan'), request_id: fd.get('rid') }, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.keuangan(); }
  };

  // ==========================================================================
  // PIUTANG / TAGIHAN
  // ==========================================================================
  P.piutang = async function () {
    mount(view(), html`<div class="page-head"><h1>Piutang & tagihan</h1></div>${skel(3)}`);
    const r = await api('listPiutang', {}); if (!here('piutang')) return;
    if (!r.success) return mount(view(), errBox(r.message));
    S.piu = r.data;
    const wa = !!(S.boot.config.WA_AKTIF === '1');
    mount(view(), html`<div class="page-head"><h1>Piutang & tagihan</h1>${r.data.items.length ? html`<button class="btn btn-wa btn-sm" data-act="piuAll">${icon('wa')} Antrekan pengingat semua</button>` : ''}</div>
      <div class="stat-row mb"><div class="stat"><div class="l">Total belum dibayar</div><div class="n neg">${rp(r.data.total_piutang)}</div></div><div class="stat"><div class="l">Jumlah nota</div><div class="n">${r.data.items.length}</div></div></div>
      <div class="notice blue mb small">${wa ? 'Pengingat dikirim otomatis lewat WhatsApp (Fonnte) bertahap dengan jeda aman.' : 'WhatsApp otomatis belum aktif. Tombol WhatsApp di tiap baris membuka chat untuk dikirim manual.'}</div>
      ${r.data.items.length ? html`<div class="list">${r.data.items.map((x) => html`<div class="card"><div class="row between"><div><b>${x.pelanggan_nama}</b><div class="muted small">${x.nomor_nota} · ${x.umur_hari} hari lalu · ${x.status_order}</div></div><div class="right"><b class="neg">${rp(x.sisa)}</b><div class="muted small">dari ${rp(x.total)}</div></div></div>
        <div class="row wrap mt"><button class="btn btn-sm btn-ghost grow" data-act="openTrx" data-id="${x.trx_id}">Bayar / detail</button>${x.pelanggan_hp ? html`<a class="btn btn-sm btn-wa" target="_blank" rel="noopener" href="${CL.waLink(x.pelanggan_hp, 'Halo ' + x.pelanggan_nama + ', pengingat dari ' + CL.cfg('NAMA_USAHA', 'Cemara Laundry') + ': nota ' + x.nomor_nota + ' masih ada sisa tagihan ' + rp(x.sisa) + '. Terima kasih 🙏')}">${icon('wa')} WhatsApp</a>` : ''}</div></div>`)}</div>` : html`<div class="card empty"><b>Tidak ada piutang 🎉</b>Semua nota sudah lunas.</div>`}`);
  };
  CL.acts.piuAll = async (btn) => {
    if (!(await CL.confirm('Antrekan pengingat WhatsApp untuk semua nota yang belum lunas?', 'Ya, antrekan'))) return;
    await withBusy(btn, async () => { const r = await api('kirimPengingatPiutang', { trx_ids: S.piu.items.map((x) => x.trx_id) }, { write: true }); if (CL.ok(r)) toast(r.message + (S.boot.config.WA_AKTIF === '1' ? '' : ' Aktifkan & isi token di menu Notifikasi agar terkirim.'), 'success'); });
  };

  // ==========================================================================
  // LAPORAN + BEP + TARGET (Owner)
  // ==========================================================================
  P.laporan = async function () {
    S.lap = S.lap || { bulan: bulanIni(), tab: 'ringkasan', mode: 'harian', tahun: String(new Date().getFullYear()) };
    const tabs = [['ringkasan', 'Ringkasan & BEP'], ['pembukuan', 'Pembukuan'], ['analisis', 'Analisis bisnis']];
    if (S.lap.tab !== 'ringkasan') {
      mount(view(), html`<div class="page-head"><h1>Laporan</h1></div>
        <div class="tabs">${tabs.map(([v, l]) => html`<button class="${S.lap.tab === v ? 'on' : ''}" data-act="lapTab" data-v="${v}">${l}</button>`)}</div>
        <div id="lapTabBody">${skel(3)}</div>`);
      return S.lap.tab === 'pembukuan' ? CL.lapPembukuan() : CL.lapAnalisis();
    }
    S.lap.bulan = S.lap.bulan || bulanIni();
    mount(view(), html`<div class="page-head"><h1>Laporan</h1>${monthInput('lapBulan', S.lap.bulan)}</div>${skel(4)}`);
    const r = await api('getLaporan', { bulan: S.lap.bulan }); if (!here('laporan')) return;
    if (!r.success) return mount(view(), errBox(r.message));
    const d = r.data; S.lapData = d;
    const pct = (v) => (v === null || v === undefined ? '–' : v + '%');
    mount(view(), html`<div class="page-head"><h1>Laporan</h1><div class="row">${monthInput('lapBulan', S.lap.bulan)}<button class="btn btn-ghost btn-sm" data-act="lapCsv">${icon('upload')} CSV</button><button class="btn btn-ghost btn-sm" data-act="lapPrint">${icon('print')} Cetak</button></div></div>
      <div class="tabs">${[['ringkasan', 'Ringkasan & BEP'], ['pembukuan', 'Pembukuan'], ['analisis', 'Analisis bisnis']].map(([v, l]) => html`<button class="${S.lap.tab === v ? 'on' : ''}" data-act="lapTab" data-v="${v}">${l}</button>`)}</div>
      <div class="stack" id="lapBody">
      <div class="kpis"><div class="kpi"><div class="lbl">Omzet ${blnLabel(d.bulan)}</div><div class="val">${rp(d.omzet)}</div><div class="cap">${d.trx} transaksi · kas masuk ${rp(d.kas_masuk)}</div></div>
        <div class="kpi amber"><div class="lbl">Total biaya</div><div class="val">${rp(d.total_biaya)}</div><div class="cap">bahan ${rp(d.biaya_bahan)} · operasional ${rp(d.biaya_operasional)} · susut ${rp(d.penyusutan)}</div></div>
        <div class="kpi ${d.laba_bersih >= 0 ? '' : 'red'}"><div class="lbl">Laba bersih</div><div class="val ${d.laba_bersih >= 0 ? '' : 'neg'}">${rp(d.laba_bersih)}</div><div class="cap">margin ${pct(d.margin_laba_pct)}</div></div></div>
      <div class="card"><div class="row between"><h3>Titik impas (BEP)</h3>${d.bep_tercapai === true ? html`<span class="badge ok">✔ Tercapai</span>` : d.bep_tercapai === false ? html`<span class="badge warn">Belum tercapai</span>` : ''}</div>
        ${d.bep_omzet ? html`<p class="muted small">Biaya tetap ${rp(d.biaya_tetap)} ÷ margin kontribusi ${pct(d.margin_kontribusi_pct)} → omzet impas <b>${rp(d.bep_omzet)}</b>.</p><div class="bar ${d.bep_tercapai ? '' : 'warn'}"><i style="width:${d.bep_progress_pct}%"></i></div><div class="row between small mt"><span>${rp(d.omzet)}</span><b>${d.bep_progress_pct}% dari BEP</b></div>${d.proyeksi_omzet !== null ? html`<p class="small muted mt">Proyeksi omzet akhir bulan: <b>${rp(d.proyeksi_omzet)}</b></p>` : ''}` : html`<p class="muted">Belum cukup data omzet untuk menghitung BEP.</p>`}</div>
      <div class="card"><div class="row between"><h3>Target omzet bulanan</h3><button class="btn btn-sm btn-ghost" data-act="targetForm">Atur</button></div>
        ${d.target_omzet > 0 ? html`<div class="bar"><i style="width:${Math.min(100, d.target_progress_pct)}%"></i></div><div class="row between small mt"><span>${rp(d.omzet)} dari ${rp(d.target_omzet)}</span><b>${d.target_progress_pct}%</b></div>` : html`<p class="muted small">Belum ada target. Tekan "Atur" untuk menetapkan.</p>`}</div>
      ${Object.keys(d.per_kategori).length ? html`<div class="card"><h3>Biaya operasional per kategori</h3>${Object.keys(d.per_kategori).map((c) => html`<div class="row between small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${c}</span><b>${rp(d.per_kategori[c])}</b></div>`)}</div>` : ''}
      ${d.harian.length ? html`<div class="card"><h3>Omzet harian</h3>${(() => { const mx = Math.max.apply(null, d.harian.map((h) => h.omzet)) || 1; return d.harian.map((h) => html`<div class="row small" style="gap:8px;margin:4px 0"><span style="width:44px">${tglPendek(h.tanggal)}</span><div class="bar grow"><i style="width:${Math.round(h.omzet / mx * 100)}%"></i></div><b style="width:84px;text-align:right">${rp(h.omzet)}</b></div>`); })()}</div>` : ''}</div>`);
  };
  CL.acts.lapBulan = (el) => { if (/^\d{4}-\d{2}$/.test(el.value)) { S.lap.bulan = el.value; P.laporan(); } };
  CL.acts.lapPrint = () => window.print();
  CL.acts.lapCsv = () => {
    const d = S.lapData; if (!d) return;
    csvDownload('laporan-' + d.bulan + '.csv', [['Laporan', d.bulan], ['Omzet', d.omzet], ['Kas masuk', d.kas_masuk], ['Biaya bahan', d.biaya_bahan], ['Biaya operasional', d.biaya_operasional], ['Penyusutan', d.penyusutan], ['Total biaya', d.total_biaya], ['Laba bersih', d.laba_bersih], ['BEP omzet', d.bep_omzet == null ? '' : d.bep_omzet], [], ['Tanggal', 'Omzet']].concat(d.harian.map((h) => [h.tanggal, h.omzet])));
  };
  CL.acts.targetForm = () => modal('Target omzet bulanan', html`<form data-form="saveTarget">${field('Target (Rp)', html`<input type="number" name="t" min="0" inputmode="numeric" value="${S.lapData.target_omzet || ''}" required>`)}<button class="btn btn-primary btn-block" type="submit">Simpan</button></form>`);
  CL.forms.saveTarget = async (form) => { const r = await api('saveTarget', { target_omzet: Number(new FormData(form).get('t')) }, { write: true }); if (CL.ok(r)) { toast(r.message); await CL.refreshBoot(); closeModal(true); P.laporan(); } };

  // ==========================================================================
  // ASET & PENYUSUTAN (Owner)
  // ==========================================================================
  P.aset = async function () {
    const head = html`<div class="page-head"><h1>Aset & penyusutan</h1><button class="btn btn-primary btn-sm" data-act="asetForm">${icon('plus')} Aset</button></div>`;
    mount(view(), html`${head}${skel(3)}`);
    const r = await api('listAset', {}); if (!here('aset')) return;
    if (!r.success) return mount(view(), errBox(r.message));
    S.asetAll = r.data.items;
    mount(view(), html`${head}<div class="stat-row mb"><div class="stat"><div class="l">Nilai buku total</div><div class="n">${rp(r.data.total_nilai_buku)}</div></div><div class="stat"><div class="l">Penyusutan / bulan</div><div class="n">${rp(r.data.total_penyusutan_bulan)}</div></div></div>
      <div class="notice blue mb small">Penyusutan garis lurus: (harga beli − nilai sisa) ÷ umur ekonomis. Otomatis masuk ke laporan laba rugi.</div>
      ${r.data.items.length ? html`<div class="list">${r.data.items.map((a) => html`<div class="card ${a.aktif === true ? '' : 'off'}"><div class="row between"><div><b>${a.nama}</b><div class="muted small">${a.kategori} · beli ${tglD(a.tanggal_beli)} · ${rp(a.harga_beli)}</div></div><div class="right"><b>${rp(a.nilai_buku)}</b><div class="muted small">nilai buku</div></div></div>
        <div class="bar mt"><i style="width:${Math.min(100, Math.round(a.akumulasi / Math.max(1, a.harga_beli - a.nilai_sisa) * 100))}%"></i></div><div class="row between small mt"><span>Susut ${rp(a.penyusutan_bulan)}/bln</span><span>${a.bulan_berjalan}/${a.umur_bulan} bln</span></div>
        <div class="row mt"><button class="btn btn-sm btn-ghost grow" data-act="asetForm" data-id="${a.aset_id}">Ubah</button></div></div>`)}</div>` : html`<div class="card empty"><b>Belum ada aset</b>Catat mesin cuci, pengering, setrika, dll.</div>`}`);
  };
  CL.acts.asetForm = (el) => {
    const a = el.dataset.id ? S.asetAll.find((x) => x.aset_id === el.dataset.id) : { nama: '', kategori: 'Mesin', tanggal_beli: CL.hariIni(), harga_beli: '', umur_bulan: 60, nilai_sisa: 0, aktif: true, catatan: '' };
    const dt = String(a.tanggal_beli).slice(0, 10);
    modal(el.dataset.id ? 'Ubah aset' : 'Aset baru', html`<form data-form="saveAset" ${el.dataset.id ? raw('data-id="' + CL.esc(el.dataset.id) + '"') : ''}>${field('Nama aset', html`<input type="text" name="nama" required value="${a.nama}" placeholder="mis. Mesin cuci 8 kg">`)}
      <div class="grid2">${field('Kategori', html`<select name="kategori">${opts(['Mesin', 'Peralatan', 'Kendaraan', 'Renovasi', 'Lainnya'], a.kategori)}</select>`)}${field('Tanggal beli', html`<input type="date" name="tanggal_beli" value="${dt}" style="width:100%;min-height:46px;padding:10px 14px;border:1.5px solid var(--line);border-radius:12px">`)}</div>
      <div class="grid3">${field('Harga beli (Rp)', html`<input type="number" name="harga_beli" min="1" required value="${a.harga_beli}">`)}${field('Umur (bulan)', html`<input type="number" name="umur_bulan" min="1" max="600" required value="${a.umur_bulan}">`)}${field('Nilai sisa (Rp)', html`<input type="number" name="nilai_sisa" min="0" value="${a.nilai_sisa}">`)}</div>
      ${field('Catatan', html`<input type="text" name="catatan" value="${a.catatan || ''}">`)}${el.dataset.id ? html`<label class="check"><input type="checkbox" name="aktif" ${a.aktif === true ? 'checked' : ''}> Masih dipakai</label>` : ''}<button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveAset = async (form) => {
    const fd = new FormData(form), d = { nama: fd.get('nama'), kategori: fd.get('kategori'), tanggal_beli: fd.get('tanggal_beli'), harga_beli: Number(fd.get('harga_beli')), umur_bulan: Number(fd.get('umur_bulan')), nilai_sisa: Number(fd.get('nilai_sisa')), catatan: fd.get('catatan') };
    if (form.dataset.id) { d.aset_id = form.dataset.id; d.aktif = fd.get('aktif') === 'on'; }
    const r = await api('saveAset', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.aset(); }
  };

  // ==========================================================================
  // NOTIFIKASI WHATSAPP (Owner)
  // ==========================================================================
  P.notifikasi = async function () {
    mount(view(), html`<div class="page-head"><h1>Notifikasi WhatsApp</h1></div>${skel(3)}`);
    const r = await api('getNotifStatus', {}); if (!here('notifikasi')) return;
    if (!r.success) return mount(view(), errBox(r.message));
    const d = r.data, c = (k, v) => CL.cfg(k, v);
    mount(view(), html`<div class="page-head"><h1>Notifikasi WhatsApp</h1><button class="btn btn-ghost btn-sm" data-act="antrianRun">Kirim antrean sekarang</button></div>
      <div class="stack">
      <div class="card"><h3>Koneksi Fonnte</h3><p class="muted small">Daftar di fonnte.com, hubungkan nomor WhatsApp usaha, lalu salin <b>token</b> perangkat ke sini. Token disimpan terenkripsi di server (Script Properties) — tidak pernah tampil lagi.</p>
        <div class="row wrap mb"><span class="badge ${d.token_ada ? 'ok' : 'warn'}">${d.token_ada ? 'Token tersimpan: ' + d.token_samar : 'Token belum diisi'}</span></div>
        <form data-form="saveToken" autocomplete="off"><label class="field"><span>${d.token_ada ? 'Ganti token' : 'Token Fonnte'}</span><input type="password" name="token" autocomplete="off" placeholder="tempel token di sini" ${d.token_ada ? '' : 'required'}></label>
        <div class="row wrap"><button class="btn btn-primary" type="submit">Simpan token</button>${d.token_ada ? html`<button type="button" class="btn btn-danger" data-act="hapusToken">Hapus token</button>` : ''}</div></form>
        <p class="small muted mt">Pemicu antrean (sekali): di editor Apps Script jalankan fungsi <code>pasangPemicuNotifikasi</code>.</p></div>
      <form data-form="saveNotifCfg" class="card"><h3>Pengiriman otomatis</h3>
        <label class="check"><input type="checkbox" name="WA_AKTIF" ${c('WA_AKTIF', '0') === '1' ? 'checked' : ''}> Aktifkan WhatsApp otomatis</label>
        <label class="check"><input type="checkbox" name="WA_OTOMATIS_SIAP" ${c('WA_OTOMATIS_SIAP', '1') === '1' ? 'checked' : ''}> Kabari pelanggan saat cucian <b>Siap</b></label>
        <label class="check"><input type="checkbox" name="WA_OTOMATIS_STRUK" ${c('WA_OTOMATIS_STRUK', '0') === '1' ? 'checked' : ''}> Kirim struk digital saat transaksi disimpan</label>
        ${field('Jeda antar pesan (detik) — makin besar makin aman dari pemblokiran', html`<input type="number" name="WA_JEDA_DETIK" min="1" max="20" value="${c('WA_JEDA_DETIK', 5)}">`)}
        <button class="btn btn-primary" type="submit">Simpan</button></form>
      <div class="card"><h3>CRM: ajak pelanggan tidur kembali</h3><p class="muted small">Mengantrekan pesan ke pelanggan yang sudah lama tidak cuci (bukan opt-out). Dikirim bertahap.</p><div class="row wrap"><button class="btn btn-wa" data-act="blastTidur">${icon('wa')} Antrekan hingga 20 pesan</button></div></div>
      <div class="card"><h3>Antrean & riwayat</h3><div class="row wrap mb"><span class="badge blue">Antri ${d.hitung.Antri}</span><span class="badge ok">Terkirim ${d.hitung.Terkirim}</span><span class="badge danger">Gagal ${d.hitung.Gagal}</span></div>
        ${d.terbaru.length ? html`<div class="tbl-wrap"><table><tbody>${d.terbaru.map((a) => html`<tr><td><b>${a.nama || a.tujuan}</b><div class="muted small">${a.event} · ${tgl(a.dibuat)}${a.respon && a.status === 'Gagal' ? ' · ' + a.respon : ''}</div></td><td class="num"><span class="badge ${a.status === 'Terkirim' ? 'ok' : a.status === 'Gagal' ? 'danger' : 'blue'}">${a.status}</span></td></tr>`)}</tbody></table></div>` : html`<p class="muted">Belum ada pesan.</p>`}</div></div>`);
  };
  CL.forms.saveToken = async (form) => {
    const v = new FormData(form).get('token'); if (!v) return toast('Isi token dulu.', 'error');
    const r = await api('saveRahasia', { kunci: 'FONNTE_TOKEN', nilai: v }, { write: true }); form.reset();
    if (CL.ok(r)) { toast('Token tersimpan.'); P.notifikasi(); }
  };
  CL.acts.hapusToken = async () => { if (!(await CL.confirm('Hapus token Fonnte? WhatsApp otomatis berhenti.', 'Hapus', true))) return; const r = await api('saveRahasia', { kunci: 'FONNTE_TOKEN', nilai: '__HAPUS__' }, { write: true }); if (CL.ok(r)) { toast('Token dihapus.'); P.notifikasi(); } };
  CL.forms.saveNotifCfg = async (form) => {
    const fd = new FormData(form), items = { WA_AKTIF: fd.get('WA_AKTIF') ? '1' : '0', WA_OTOMATIS_SIAP: fd.get('WA_OTOMATIS_SIAP') ? '1' : '0', WA_OTOMATIS_STRUK: fd.get('WA_OTOMATIS_STRUK') ? '1' : '0', WA_JEDA_DETIK: String(fd.get('WA_JEDA_DETIK') || 5) };
    const r = await api('saveConfig', { items }, { write: true }); if (CL.ok(r)) { S.boot.config = r.data; toast('Tersimpan.'); }
  };
  CL.acts.antrianRun = async (btn) => withBusy(btn, async () => { const r = await api('jalankanAntrian', {}); if (CL.ok(r)) { toast('Terkirim ' + (r.data.terkirim || 0) + ', gagal ' + (r.data.gagal || 0)); P.notifikasi(); } });
  CL.acts.blastTidur = async (btn) => { if (!(await CL.confirm('Antrekan pesan ajakan ke pelanggan tidur (maks 20)?', 'Ya, antrekan'))) return; await withBusy(btn, async () => { const r = await api('blastTidur', { maks: 20 }, { write: true }); if (CL.ok(r)) { toast(r.message); P.notifikasi(); } }); };

  // ==========================================================================
  // IMPOR DATA LAMA (Owner)
  // ==========================================================================
  P.impor = function () {
    mount(view(), html`<div class="page-head"><h1>Impor data lama</h1></div><div class="stack">
      <div class="card"><h3>Dari Google Sheets lama</h3><p class="muted small">Tempel link/ID spreadsheet pelanggan lama (harus milik akun Google yang sama dengan aplikasi ini). Spreadsheet lama <b>hanya dibaca</b>, tidak diubah. Kolom dikenali dari nama: nama, hp/no hp/telepon, alamat, catatan.</p>
        <form data-form="imporSheet"><label class="field"><span>Link atau ID spreadsheet lama</span><input type="text" name="sumber" required placeholder="https://docs.google.com/spreadsheets/d/…"></label><label class="field"><span>Nama sheet</span><input type="text" name="sheet" value="Pelanggan"></label><button class="btn btn-primary" type="submit">Pindai (belum menulis apa pun)</button></form></div>
      <div class="card"><h3>Dari CSV / hasil salin Excel</h3><p class="muted small">Tempel baris dengan format: <code>nama, hp, alamat, catatan</code> (satu pelanggan per baris; baris pertama boleh judul).</p>
        <form data-form="imporCsv"><textarea name="csv" rows="6" placeholder="Budi Santoso, 081234567890, Jl. Kaliurang km 5, langganan"></textarea><div class="row wrap mt"><button class="btn btn-primary" type="submit">Pindai</button><button class="btn btn-ghost" type="button" data-act="csvTemplate">Unduh template</button></div></form></div>
      <div id="imporHasil"></div></div>`);
  };
  const parseCsv = (txt) => txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const p = l.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, '')); return { nama: p[0], hp: p[1], alamat: p[2], catatan: p[3] }; }).filter((r) => !/^nama$/i.test(r.nama || ''));
  async function imporRun(payload) {
    const box = $('#imporHasil'); mount(box, skel(1));
    const r = await api('imporPelanggan', Object.assign({ dry_run: true }, payload), { write: true }); S.imporLast = payload;
    if (!r.success) return mount(box, html`<div class="notice danger">${r.message}</div>`);
    const d = r.data;
    mount(box, html`<div class="card"><h3>Hasil pindai</h3><div class="stat-row mb"><div class="stat"><div class="l">Baris sumber</div><div class="n">${d.sumber_baris}</div></div><div class="stat"><div class="l">Akan ditambah</div><div class="n pos">${d.ditambah}</div></div><div class="stat"><div class="l">Diperbarui</div><div class="n">${d.diperbarui}</div></div><div class="stat"><div class="l">Dilewati</div><div class="n">${d.dilewati}</div></div></div>
      ${d.peringatan.length ? html`<div class="notice mb small">${d.peringatan.slice(0, 8).map((x) => html`<div>• ${x}</div>`)}</div>` : ''}
      <p class="muted small">Dilewati = nama/HP kosong, nomor ganda, atau sudah ada tanpa perubahan. Impor aman diulang (tidak membuat data dobel).</p>
      ${d.ditambah + d.diperbarui > 0 ? html`<button class="btn btn-primary" data-act="imporGo">Jalankan impor</button>` : ''}</div>`);
  }
  CL.forms.imporSheet = async (form) => { const fd = new FormData(form); await imporRun({ sumber: fd.get('sumber'), sheet: fd.get('sheet') }); };
  CL.forms.imporCsv = async (form) => { const rows = parseCsv(String(new FormData(form).get('csv') || '')); if (!rows.length) return toast('Tempel datanya dulu.', 'error'); await imporRun({ rows }); };
  CL.acts.imporGo = async (btn) => { if (!(await CL.confirm('Jalankan impor sekarang?', 'Ya, impor'))) return; await withBusy(btn, async () => { const r = await api('imporPelanggan', Object.assign({}, S.imporLast, { dry_run: false }), { write: true }); if (CL.ok(r)) { toast(r.data.ditambah + ' ditambah, ' + r.data.diperbarui + ' diperbarui.'); mount($('#imporHasil'), html`<div class="notice blue">✔ Impor selesai. Cek menu Pelanggan. Jalankan lagi tepat sebelum pindah penuh untuk menangkap data baru (aman, tidak dobel).</div>`); } }); };
  CL.acts.csvTemplate = () => csvDownload('template-pelanggan.csv', [['nama', 'hp', 'alamat', 'catatan'], ['Budi Santoso', '081234567890', 'Jl. Kaliurang km 5', 'langganan']]);

  // tambahan untuk Pengaturan: tombol printer perangkat
  CL.acts.openPrinter = () => CL.acts.printerForm();
  // ==========================================================================
  // PENILAIAN PELANGGAN (dikirim lewat QR di struk)
  // ==========================================================================
  const bintangStr = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
  P.penilaian = async function () {
    S.nilai = S.nilai || { bulan: new Date().toISOString().slice(0, 7) };
    mount(view(), html`<div class="page-head"><h1>Penilaian pelanggan</h1>
        <input type="month" id="nilaiBulan" value="${S.nilai.bulan}" data-act="nilaiBulan"></div>
      <div class="notice blue small mb">Pelanggan memindai QR di struk, membuka halaman cek status, lalu memberi bintang. Satu nota hanya bisa dinilai sekali dan hanya setelah pesanan berstatus <b>Selesai</b>.</div>
      <div id="nilaiBody">${skel(3)}</div>`);
    nilaiLoad();
  };
  CL.acts.nilaiBulan = () => { S.nilai.bulan = $('#nilaiBulan').value; nilaiLoad(); };
  async function nilaiLoad() {
    const box = $('#nilaiBody'); if (!box) return;
    mount(box, skel(2));
    const r = await api('listRating', { bulan: S.nilai.bulan });
    if (S.route !== 'penilaian' || !$('#nilaiBody')) return;
    if (!r.success) return mount($('#nilaiBody'), errBox(r.message));
    const d = r.data;
    if (!d.jumlah) return mount($('#nilaiBody'), html`<div class="card empty"><b>Belum ada penilaian bulan ini</b><div class="muted small mt">Ajak pelanggan memindai QR di struk. Bisa juga dibantu secara lisan saat mengambil cucian.</div></div>`);
    const maks = Math.max.apply(null, [1, 2, 3, 4, 5].map((n) => d.sebaran[n] || 0));
    mount($('#nilaiBody'), html`
      <div class="kpi-row mb"><div class="kpi"><span>Rata-rata</span><div class="v">${d.rata}<span class="stars-view" style="font-size:.9rem"> ${bintangStr(d.rata)}</span></div></div>
        <div class="kpi"><span>Jumlah penilaian</span><div class="v">${num(d.jumlah)}</div></div>
        <div class="kpi"><span>Puas (4–5 bintang)</span><div class="v">${Math.round(((d.sebaran[4] || 0) + (d.sebaran[5] || 0)) / d.jumlah * 100)}%</div></div></div>
      <div class="card"><b>Sebaran bintang</b><div class="mt">${[5, 4, 3, 2, 1].map((n) => html`<div class="row" style="gap:8px;align-items:center;margin:4px 0">
          <span class="stars-view" style="width:70px">${bintangStr(n)}</span>
          <div style="flex:1;background:var(--g1);border-radius:6px;height:12px"><div style="width:${Math.round((d.sebaran[n] || 0) / maks * 100)}%;height:12px;border-radius:6px;background:${n >= 4 ? 'var(--g5)' : n === 3 ? '#F59E0B' : 'var(--danger)'}"></div></div>
          <b style="width:34px;text-align:right">${num(d.sebaran[n] || 0)}</b></div>`)}</div></div>
      ${d.per_kasir.length ? html`<div class="card mt"><b>Rata-rata per kasir</b><div class="tbl-wrap mt"><table><thead><tr><th>Kasir</th><th class="num">Penilaian</th><th class="num">Rata-rata</th></tr></thead><tbody>
        ${d.per_kasir.map((k) => html`<tr><td>${k.kasir}</td><td class="num">${num(k.jumlah)}</td><td class="num"><span class="stars-view">${bintangStr(k.rata)}</span> ${k.rata}</td></tr>`)}</tbody></table></div>
        <div class="muted small mt">Gunakan angka ini untuk memberi apresiasi, bukan untuk menghukum — jumlah penilaian yang sedikit belum tentu mewakili kinerja sebenarnya.</div></div>` : ''}
      <div class="card mt"><b>Komentar terbaru</b><div class="list mt">${d.items.map((it) => html`<div class="list-row"><div><span class="stars-view">${bintangStr(it.bintang)}</span> <b>${it.pelanggan_nama || 'Pelanggan'}</b>
          <div class="muted small">${tgl(it.waktu)} · nota ${it.nomor_nota} · kasir ${it.kasir}</div>
          ${it.komentar ? html`<div class="small mt">“${it.komentar}”</div>` : ''}</div></div>`)}</div></div>`);
  }

  // ==========================================================================
  // CADANGAN DATA (salinan spreadsheet ke Google Drive)
  // ==========================================================================
  P.cadangan = async function () {
    mount(view(), html`<div class="page-head"><h1>Cadangan data</h1>
        <button class="btn btn-primary btn-sm" data-act="cadanganBuat">${icon('save')} Cadangkan sekarang</button></div>
      <div class="notice blue small mb">Cadangan adalah <b>salinan utuh</b> spreadsheet database ke folder <b>Cadangan</b> di Google Drive Anda. Kalau suatu saat data utama rusak atau terhapus, buka salinan terakhir, lalu salin ID-nya ke Script Properties <code>SPREADSHEET_ID</code>.</div>
      <div id="cadBody">${skel(2)}</div>`);
    cadLoad();
  };
  async function cadLoad() {
    const box = $('#cadBody'); if (!box) return;
    const r = await api('listCadangan', {});
    if (S.route !== 'cadangan' || !$('#cadBody')) return;
    if (!r.success) return mount($('#cadBody'), errBox(r.message));
    const d = r.data;
    mount($('#cadBody'), html`
      ${d.pemicu_aktif ? html`<div class="notice small mb" style="background:var(--g1);color:var(--g9)">✔ Cadangan otomatis aktif: setiap <b>Minggu dini hari</b>. Sistem menyimpan ${num(d.simpan)} salinan terakhir dan membuang yang lebih lama.</div>`
        : html`<div class="notice mb small"><b>Cadangan otomatis belum aktif.</b> Buka editor Apps Script, pilih fungsi <code>pasangPemicuCadangan</code>, lalu tekan Run satu kali. Setelah itu salinan dibuat sendiri setiap minggu.</div>`}
      ${d.items.length ? html`<div class="card"><b>Salinan tersimpan (${d.items.length})</b><div class="list mt">${d.items.map((c) => html`<div class="list-row"><div><b>${c.nama_file}</b>
          <div class="muted small">${tgl(c.waktu)} · ${Math.round(Number(c.ukuran || 0) / 1024)} KB · dibuat ${c.oleh}</div></div>
          <a class="btn btn-sm btn-ghost" href="https://docs.google.com/spreadsheets/d/${c.file_id}/edit" target="_blank" rel="noopener">Buka</a></div>`)}</div></div>`
        : html`<div class="card empty"><b>Belum ada cadangan</b><div class="muted small mt">Tekan “Cadangkan sekarang” untuk membuat salinan pertama.</div></div>`}
      <div class="card mt"><b>Berapa salinan yang disimpan?</b><form data-form="cadSimpan" class="row mt" style="gap:8px;align-items:end">
        ${field('Jumlah salinan', html`<input type="number" name="simpan" min="2" max="30" value="${d.simpan}" required>`)}
        <button class="btn btn-primary" type="submit">Simpan</button></form>
        <div class="muted small mt">Salinan lama di luar jumlah ini dipindahkan ke Sampah Drive secara otomatis.</div></div>`);
  }
  CL.acts.cadanganBuat = async (btn) => {
    await withBusy(btn, async () => {
      const r = await api('cadanganSekarang', {}, { write: true });
      toast(r.message, r.success ? 'success' : 'error');
      if (r.success) cadLoad();
    });
  };
  CL.forms.cadSimpan = async (form) => {
    const r = await api('saveConfig', { items: { CADANGAN_SIMPAN: String(new FormData(form).get('simpan')) } }, { write: true });
    if (CL.ok(r)) { toast(r.message); cadLoad(); }
  };

  // ==========================================================================
  // PANDUAN KASIR (di dalam aplikasi, tanpa membuka berkas lain)
  // ==========================================================================
  const LANGKAH = [
    ['Buka shift sebelum melayani', ['Masuk ke menu <b>Shift & Kas</b>, tekan <b>Buka shift</b>.', 'Isi uang tunai di laci saat Anda mulai (kas awal). Hitung dulu, jangan dikira-kira.', 'Membuka shift otomatis mencatat kehadiran Anda di menu Absensi — tidak perlu absen terpisah.', 'Kalau tombol kasir terkunci, artinya shift belum dibuka.']],
    ['Terima cucian pelanggan', ['Buka menu <b>Kasir</b>, pilih tipe order: Self Service, Kiloan Di Tempat, atau Kiloan Antar-Jemput.', 'Ketik nama atau nomor HP pelanggan. Kalau sudah pernah, pilih dari daftar supaya riwayat dan stempelnya ikut.', 'Timbang dulu, lalu isi jumlah kg. Untuk self service, isi jumlah mesin.', 'Centang <b>Tanpa setrika</b> bila pelanggan tidak mau disetrika — alur statusnya otomatis melewati tahap setrika.', 'Untuk antar-jemput, isi alamat dan jarak (km). Ongkir terhitung sendiri; sampai 2 km gratis.', 'Lihat peringatan merah bila pelanggan punya tunggakan. Tanyakan baik-baik sebelum menerima order baru.']],
    ['Foto kondisi barang bila perlu', ['Setelah nota tersimpan, buka notanya di menu <b>Order</b>.', 'Tekan <b>Tambah</b> di bagian “Foto kondisi barang”, potret noda, sobekan, atau warna yang berisiko luntur.', 'Tulis catatan singkat. Foto ini bukti kalau nanti ada komplain.']],
    ['Cetak struk dan label', ['Tekan <b>Cetak struk</b> untuk pelanggan.', 'Tekan <b>Cetak label</b> dan tempelkan pada keranjang atau kantong cucian supaya tidak tertukar.', 'Bisa juga kirim struk berupa gambar ke WhatsApp pelanggan.']],
    ['Pilih mesin saat menimbang', ['Di layar <b>Kasir</b>, setelah jumlah kg diisi, kartu <b>Mesin cuci & pengering</b> menghitung sendiri berapa mesin yang dibutuhkan.', 'Untuk <b>self service</b>: timbang cucian pelanggan lalu isi kolom <b>Timbangan cucian (kg)</b>. Sampai 8 kg dapat 1 mesin; 12 kg jadi 2 mesin. Jumlah mesin di keranjang dan harganya ikut menyesuaikan sendiri.', 'Self service juga boleh langsung memilih pengering, kalau pelanggan sekalian mengeringkan.', 'Ketuk mesin cuci yang dipakai. Kalau cucian 12 kg sementara satu mesin hanya muat 8 kg, pilih dua mesin.', 'Mesin kuning berarti sedang dipakai nota lain — tertulis nomor notanya dan sudah jalan berapa menit.', 'Mesin baru benar-benar tercatat jalan setelah tombol <b>Simpan Transaksi</b> ditekan.']],
    ['Pindahkan ke pengering', ['Setelah selesai dicuci, buka notanya di menu <b>Order</b> lalu tekan <b>Pindahkan ke pengering</b> (bisa juga dari menu Mesin, tombol <b>Ke pengering</b>).', 'Pilih pengeringnya. Mesin cuci otomatis dibebaskan dan status nota naik ke Dikeringkan.', 'Kalau semua pengering penuh, cucian boleh menunggu — jangan menandai status lebih maju dari kenyataan.', 'Kalau mesin macet di tengah jalan, tekan <b>macet / hentikan</b> dan pilih mesin lain — riwayatnya tetap tercatat.']],
    ['Naikkan status sesuai kenyataan', ['Buka nota, tekan tombol biru <b>Lanjut</b> untuk menaikkan status satu tahap.', 'Jangan menandai Selesai sebelum cucian benar-benar siap diambil — pelanggan bisa melihat statusnya lewat QR di struk.', 'Nota belum lunas tidak bisa ditandai Selesai. Catat pelunasannya dulu.']],
    ['Serahkan cucian', ['Saat pelanggan mengambil, buka notanya dan tandai <b>Selesai</b>.', 'Nama Anda tercatat sebagai penyerah, dan nama kasir penerima tetap tersimpan. Jadi bila ada masalah, jelas siapa yang melayani.', 'Pastikan sisa tagihan sudah Rp 0.']],
    ['Tutup shift saat pulang', ['Hitung uang tunai di laci, lalu isi di <b>Tutup shift</b>.', 'Kalau selisih, tulis sebabnya di kolom catatan — jangan dibiarkan kosong.', 'Menutup shift otomatis mencatat jam pulang Anda.']]
  ];
  const TANYA = [
    ['Salah input nota, bagaimana?', 'Minta Owner atau Supervisor membatalkan notanya (tombol <b>Batalkan</b> di detail order). Nota batal tidak dihitung sebagai omzet, stok perlengkapan kembali, dan promo yang sudah terpakai dikembalikan.'],
    ['Internet mati saat menyimpan transaksi', 'Tunggu sebentar lalu ulangi. Sistem mengenali pengiriman ganda, jadi nota tidak akan dobel. Jika muncul tulisan “tersimpan sebelumnya”, berarti nota pertama sudah masuk.'],
    ['Printer tidak mau mencetak', 'Buka menu titik tiga → <b>Atur printer</b>. Pilih “Dialog cetak browser” kalau printer tersambung ke komputer, atau “RawBT” untuk printer Bluetooth di Android.'],
    ['Pelanggan menawar harga', 'Harga hanya bisa diubah Owner di menu Layanan & Harga. Untuk potongan, gunakan kupon atau kartu stempel yang memang berlaku.'],
    ['Lupa PIN', 'Minta Owner menekan <b>Reset PIN</b> di menu Pengguna. Anda akan diberi PIN sementara dan diminta menggantinya saat login.']
  ];
  P.panduan = async function () {
    mount(view(), html`<div class="page-head"><h1>Panduan kasir</h1></div>
      <div class="notice blue small mb">Urutan kerja harian dari membuka shift sampai pulang. Buka halaman ini kapan saja bila ragu.</div>
      <div class="card">${LANGKAH.map((g, i) => html`<details class="acc" ${i === 0 ? 'open' : ''}><summary><b>${i + 1}. ${g[0]}</b></summary>
        <ol class="mt">${g[1].map((x) => html`<li>${raw(x)}</li>`)}</ol></details>`)}</div>
      <div class="card mt"><b>Pertanyaan yang sering muncul</b>
        ${TANYA.map((q) => html`<details class="acc"><summary>${q[0]}</summary><p class="mt">${raw(q[1])}</p></details>`)}</div>
      <div class="card mt"><b>Pantangan</b><ul class="mt">
        <li>Jangan menandai Selesai supaya nota “bersih” padahal cucian belum siap.</li>
        <li>Jangan memakai akun kasir lain. Semua tindakan tercatat atas nama pemilik akun.</li>
        <li>Jangan mengambil uang laci lebih dulu lalu dicatat belakangan.</li>
        <li>Jangan memberi potongan di luar promo yang berlaku.</li></ul></div>`);
  };
})();

// ============================================================================
// pages3: Promo & Kontrak — kartu stempel, hadiah, kupon, kontrak pelanggan
// ============================================================================
(function () {
  'use strict';
  const CL = window.CL, S = CL.S, P = CL.pages;
  const { $, $$, html, raw, rp, num, tgl, tglD, icon, api, toast, modal, closeModal, mount, withBusy } = CL;
  const view = () => document.getElementById('view');
  const skel = (n) => raw('<div class="stack">' + '<div class="skeleton"></div>'.repeat(n || 3) + '</div>');
  const field = (l, inner) => html`<label class="field"><span>${l}</span>${inner}</label>`;
  const opts = (list, sel) => list.map((o) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return html`<option value="${v}" ${String(v) === String(sel) ? 'selected' : ''}>${l}</option>`; });
  const dateInput = (name, v) => html`<input type="date" name="${name}" value="${v ? String(v).slice(0, 10) : ''}" style="width:100%;min-height:46px;padding:10px 14px;border:1.5px solid var(--line);border-radius:12px">`;
  const isOwner = () => S.boot.user.role === 'owner';
  const JENIS_HADIAH = [['GratisCuci', 'Gratis cuci (isi jumlah kg)'], ['GratisOngkir', 'Gratis antar-jemput'], ['Barang', 'Barang (kurangi stok)'], ['Diskon', 'Potongan rupiah']];
  const JENIS_KUPON = [['Nominal', 'Potongan rupiah'], ['Persen', 'Potongan persen'], ['GratisOngkir', 'Gratis ongkir'], ['GratisCuci', 'Gratis cuci (kg)']];
  const JENIS_KONTRAK = [['Diskon', 'Diskon kontrak (hotel/perusahaan)'], ['Deposit', 'Deposit saldo (bayar di muka)'], ['PaketKg', 'Paket jumlah kg']];
  const BADGE = { Aktif: 'ok', Nonaktif: 'gray', Kedaluwarsa: 'danger', Habis: 'danger', 'Belum mulai': 'warn', Berakhir: 'danger' };

  P.promo = async function () {
    S.promo = S.promo || { tab: 'hadiah' };
    const tab = S.promo.tab;
    const tabs = [['hadiah', 'Stempel & hadiah'], ['kupon', 'Kupon'], ['kontrak', 'Kontrak pelanggan']];
    mount(view(), html`<div class="page-head"><h1>Promo & kontrak</h1></div>
      <div class="tabs">${tabs.map(([v, l]) => html`<button class="${tab === v ? 'on' : ''}" data-act="promoTab" data-v="${v}">${l}</button>`)}</div>
      <div id="promoBody">${skel(3)}</div>`);
    if (tab === 'hadiah') return tabHadiah();
    if (tab === 'kupon') return tabKupon();
    return tabKontrak();
  };
  CL.acts.promoTab = (el) => { S.promo.tab = el.dataset.v; P.promo(); };

  // ---------- stempel & hadiah ----------
  async function tabHadiah() {
    const r = await api('listHadiah', {});
    if (!r.success || S.route !== 'promo') return;
    S.hadiahAll = r.data;
    const c = (k, d) => CL.cfg(k, d);
    mount($('#promoBody'), html`
      <div class="notice blue mb small">Tiap nota kiloan dengan pelanggan terdaftar menambah <b>1 stempel</b>. Kasir menukarkannya di layar kasir setelah memilih pelanggan.</div>
      ${isOwner() ? html`<form data-form="saveStempelCfg" class="card mb"><h3>Aturan stempel</h3>
        <label class="check"><input type="checkbox" name="STEMPEL_AKTIF" ${c('STEMPEL_AKTIF', '1') === '1' ? 'checked' : ''}> Kartu stempel aktif</label>
        <label class="check"><input type="checkbox" name="STEMPEL_HANYA_KILOAN" ${c('STEMPEL_HANYA_KILOAN', '1') === '1' ? 'checked' : ''}> Hanya order kiloan yang dapat stempel</label>
        ${field('Belanja minimal per nota agar dapat stempel (Rp)', html`<input type="number" min="0" name="STEMPEL_MIN_BELANJA" value="${c('STEMPEL_MIN_BELANJA', 0)}">`)}
        <button class="btn btn-primary" type="submit">Simpan aturan</button></form>` : ''}
      <div class="row between mb"><h3 style="margin:0">Daftar hadiah</h3>${isOwner() ? html`<button class="btn btn-primary btn-sm" data-act="hadiahForm">${icon('plus')} Hadiah</button>` : ''}</div>
      ${r.data.length ? html`<div class="list">${r.data.map((h) => html`<div class="card ${h.aktif === true ? '' : 'off'}"><div class="row between">
        <div><b>${h.nama}</b><div class="muted small">${labelHadiah(h)}</div></div>
        <div class="right"><div class="brandfont" style="font-size:1.3rem;font-weight:800">${num(h.stempel)}</div><div class="muted small">stempel</div></div></div>
        ${isOwner() ? html`<div class="row mt"><button class="btn btn-sm btn-ghost grow" data-act="hadiahForm" data-id="${h.hadiah_id}">Ubah</button></div>` : ''}</div>`)}</div>`
        : html`<div class="card empty"><b>Belum ada hadiah</b>Tambahkan hadiah supaya stempel pelanggan ada gunanya.</div>`}
      <div class="card mt"><h3>Cek / koreksi stempel pelanggan</h3><p class="muted small">Untuk memindahkan kartu stempel lama ke aplikasi, atau membetulkan salah hitung.</p>
        <div class="row" style="gap:6px;align-items:end">${field('Cari pelanggan', html`<input type="search" id="stpQ" placeholder="nama atau HP…" autocomplete="off">`)}<button class="btn btn-sm" data-act="stpCari" style="margin-bottom:2px">Cari</button></div>
        <div id="stpHasil"></div></div>`);
  }
  const labelHadiah = (h) => h.jenis === 'GratisCuci' ? 'Gratis cuci ' + num(h.nilai) + ' kg'
    : h.jenis === 'GratisOngkir' ? 'Gratis ongkir antar-jemput'
    : h.jenis === 'Barang' ? 'Barang ' + num(h.nilai) + ' pcs' + (h.barang_id ? ' (stok berkurang)' : '')
    : 'Potongan ' + rp(h.nilai);
  CL.forms.saveStempelCfg = async (form) => {
    const fd = new FormData(form);
    const r = await api('saveConfig', { items: { STEMPEL_AKTIF: fd.get('STEMPEL_AKTIF') ? '1' : '0', STEMPEL_HANYA_KILOAN: fd.get('STEMPEL_HANYA_KILOAN') ? '1' : '0', STEMPEL_MIN_BELANJA: String(fd.get('STEMPEL_MIN_BELANJA') || 0) } }, { write: true });
    if (CL.ok(r)) { S.boot.config = r.data; toast('Aturan stempel disimpan.'); }
  };
  CL.acts.hadiahForm = (el) => {
    const h = el.dataset.id ? S.hadiahAll.find((x) => x.hadiah_id === el.dataset.id) : { nama: '', jenis: 'GratisCuci', nilai: 3, barang_id: '', stempel: 10, aktif: true, catatan: '' };
    const brg = (S.brg || []).filter((b) => b.aktif === true);
    modal(el.dataset.id ? 'Ubah hadiah' : 'Hadiah baru', html`<form data-form="saveHadiah" ${el.dataset.id ? raw('data-id="' + CL.esc(el.dataset.id) + '"') : ''}>
      ${field('Nama hadiah', html`<input type="text" name="nama" required value="${h.nama}" placeholder="mis. Gratis cuci 3 kg">`)}
      <div class="grid2">${field('Jenis', html`<select name="jenis">${opts(JENIS_HADIAH, h.jenis)}</select>`)}${field('Butuh berapa stempel', html`<input type="number" name="stempel" min="1" required value="${h.stempel}">`)}</div>
      <div class="grid2">${field('Nilai (kg / rupiah / jumlah barang)', html`<input type="number" name="nilai" min="0" step="any" value="${h.nilai}">`)}${field('Barang (khusus hadiah barang)', html`<select name="barang_id"><option value="">— tidak mengurangi stok —</option>${opts(brg.map((b) => [b.barang_id, b.nama]), h.barang_id)}</select>`)}</div>
      ${el.dataset.id ? html`<label class="check"><input type="checkbox" name="aktif" ${h.aktif === true ? 'checked' : ''}> Aktif</label>` : ''}
      <button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveHadiah = async (form) => {
    const fd = new FormData(form), d = { nama: fd.get('nama'), jenis: fd.get('jenis'), nilai: Number(fd.get('nilai')), barang_id: fd.get('barang_id'), stempel: Number(fd.get('stempel')) };
    if (form.dataset.id) { d.hadiah_id = form.dataset.id; d.aktif = fd.get('aktif') === 'on'; }
    const r = await api('saveHadiah', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.promo(); }
  };
  CL.acts.stpCari = async (btn) => {
    const q = ($('#stpQ') || {}).value || '';
    if (q.trim().length < 2) return toast('Ketik minimal 2 huruf.', 'error');
    await withBusy(btn, async () => {
      const r = await api('listPelanggan', { q: q.trim(), limit: 6 });
      if (!CL.ok(r)) return;
      mount($('#stpHasil'), r.data.length ? html`<div class="pick-list mt">${r.data.map((x) => html`<button data-act="stpPilih" data-id="${x.pelanggan_id}"><span><b>${x.nama}</b><br><small class="muted">${x.hp || '-'}</small></span><span class="muted small">${x.total_transaksi || 0}× cuci</span></button>`)}</div>` : html`<p class="muted small mt">Tidak ketemu.</p>`);
    });
  };
  CL.acts.stpPilih = async (el) => {
    const r = await api('stempelPelanggan', { pelanggan_id: el.dataset.id });
    if (!CL.ok(r)) return;
    const d = r.data;
    mount($('#stpHasil'), html`<div class="card mt"><div class="row between"><div><b>${d.nama}</b><div class="muted small">${d.tunggakan && d.tunggakan.nota ? 'Tunggakan ' + rp(d.tunggakan.total) + ' (' + d.tunggakan.nota + ' nota)' : 'Tidak ada tunggakan'}</div></div><div class="right"><div class="brandfont" style="font-size:1.6rem;font-weight:800">${d.saldo}</div><div class="muted small">stempel</div></div></div>
      <form data-form="koreksiStempel" data-id="${d.pelanggan_id}" class="mt"><div class="grid2">${field('Tambah / kurangi', html`<input type="number" name="jumlah" required placeholder="mis. 5 atau -2">`)}${field('Alasan', html`<input type="text" name="alasan" required placeholder="mis. pindah kartu lama">`)}</div><button class="btn btn-primary btn-sm" type="submit">Simpan koreksi</button></form>
      ${d.riwayat.length ? html`<div class="tbl-wrap mt"><table><tbody>${d.riwayat.slice(0, 10).map((x) => html`<tr><td><b>${x.jenis}</b><div class="muted small">${tgl(x.waktu)}${x.hadiah_nama ? ' · ' + x.hadiah_nama : ''}${x.catatan ? ' · ' + x.catatan : ''}</div></td><td class="num ${num(x.jumlah) < 0 ? 'neg' : 'pos'}"><b>${num(x.jumlah) > 0 ? '+' : ''}${num(x.jumlah)}</b></td></tr>`)}</tbody></table></div>` : ''}</div>`);
  };
  CL.forms.koreksiStempel = async (form) => {
    const fd = new FormData(form);
    const r = await api('koreksiStempel', { pelanggan_id: form.dataset.id, jumlah: Number(fd.get('jumlah')), alasan: fd.get('alasan') }, { write: true });
    if (CL.ok(r)) { toast(r.message); CL.acts.stpPilih({ dataset: { id: form.dataset.id } }); }
  };

  // ---------- kupon ----------
  async function tabKupon() {
    const r = await api('listKupon', {});
    if (!r.success || S.route !== 'promo') return;
    S.kuponAll = r.data;
    mount($('#promoBody'), html`<div class="row between mb"><h3 style="margin:0">Kode kupon</h3><button class="btn btn-primary btn-sm" data-act="kuponForm">${icon('plus')} Kupon</button></div>
      <div class="notice blue mb small">Kasir mengetik kodenya di layar kasir, lalu tekan <b>Pakai</b>. Potongan dihitung server, jadi kode palsu tidak bisa dipakai.</div>
      ${r.data.length ? html`<div class="list">${r.data.map((k) => html`<div class="card ${k.status === 'Aktif' ? '' : 'off'}"><div class="row between">
        <div><b class="mono" style="font-size:1.05rem;letter-spacing:.06em">${k.kode}</b><div class="muted small">${k.nama || labelKupon(k)}</div></div>
        <div class="right"><span class="badge ${BADGE[k.status] || 'gray'}">${k.status}</span><div class="muted small mt">${num(k.dipakai)}${num(k.batas_pakai) > 0 ? '/' + num(k.batas_pakai) : ''} dipakai</div></div></div>
        <div class="muted small mt">${labelKupon(k)}${k.min_belanja > 0 ? ' · min. belanja ' + rp(k.min_belanja) : ''}${k.sampai ? ' · sampai ' + tglD(k.sampai) : ''}${k.pelanggan_id ? ' · khusus 1 pelanggan' : ''}</div>
        <div class="row wrap mt"><button class="btn btn-sm btn-ghost grow" data-act="kuponForm" data-id="${k.kupon_id}">Ubah</button><button class="btn btn-sm btn-ghost" data-act="kuponSalin" data-k="${k.kode}">Salin kode</button></div></div>`)}</div>`
        : html`<div class="card empty"><b>Belum ada kupon</b>Buat kupon untuk promo pembukaan, hari besar, atau ajakan pelanggan lama.</div>`}`);
  }
  const labelKupon = (k) => k.jenis === 'Nominal' ? 'Potongan ' + rp(k.nilai)
    : k.jenis === 'Persen' ? 'Potongan ' + num(k.nilai) + '%' + (num(k.maks_potong) > 0 ? ' (maks ' + rp(k.maks_potong) + ')' : '')
    : k.jenis === 'GratisOngkir' ? 'Gratis ongkir' : 'Gratis cuci ' + num(k.nilai) + ' kg';
  CL.acts.kuponSalin = async (el) => { try { await navigator.clipboard.writeText(el.dataset.k); toast('Kode ' + el.dataset.k + ' tersalin.'); } catch (e) { toast('Kode: ' + el.dataset.k); } };
  CL.acts.kuponForm = (el) => {
    const k = el.dataset.id ? S.kuponAll.find((x) => x.kupon_id === el.dataset.id) : { kode: '', nama: '', jenis: 'Nominal', nilai: 5000, maks_potong: 0, min_belanja: 0, mulai: '', sampai: '', batas_pakai: 0, batas_per_pelanggan: 1, aktif: true };
    modal(el.dataset.id ? 'Ubah kupon' : 'Kupon baru', html`<form data-form="saveKupon" ${el.dataset.id ? raw('data-id="' + CL.esc(el.dataset.id) + '"') : ''}>
      ${el.dataset.id ? '' : field('Kode kupon (kosongkan = dibuatkan acak)', html`<input type="text" name="kode" value="${k.kode}" placeholder="mis. HEMAT5" style="text-transform:uppercase" maxlength="20">`)}
      ${field('Nama / keterangan', html`<input type="text" name="nama" value="${k.nama}" placeholder="mis. Promo pembukaan">`)}
      <div class="grid2">${field('Jenis', html`<select name="jenis">${opts(JENIS_KUPON, k.jenis)}</select>`)}${field('Nilai (rupiah / persen / kg)', html`<input type="number" name="nilai" min="0" step="any" value="${k.nilai}">`)}</div>
      <div class="grid2">${field('Maksimal potongan (Rp, untuk persen)', html`<input type="number" name="maks_potong" min="0" value="${k.maks_potong}">`)}${field('Minimal belanja (Rp)', html`<input type="number" name="min_belanja" min="0" value="${k.min_belanja}">`)}</div>
      <div class="grid2">${field('Mulai berlaku', dateInput('mulai', k.mulai))}${field('Sampai', dateInput('sampai', k.sampai))}</div>
      <div class="grid2">${field('Batas pakai total (0 = tanpa batas)', html`<input type="number" name="batas_pakai" min="0" value="${k.batas_pakai}">`)}${field('Batas per pelanggan (0 = bebas)', html`<input type="number" name="batas_per_pelanggan" min="0" value="${k.batas_per_pelanggan}">`)}</div>
      ${el.dataset.id ? html`<label class="check"><input type="checkbox" name="aktif" ${k.aktif === true ? 'checked' : ''}> Aktif</label>` : ''}
      <button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveKupon = async (form) => {
    const fd = new FormData(form), d = {};
    ['kode', 'nama', 'jenis', 'mulai', 'sampai'].forEach((k) => { if (fd.get(k) != null) d[k] = fd.get(k); });
    ['nilai', 'maks_potong', 'min_belanja', 'batas_pakai', 'batas_per_pelanggan'].forEach((k) => { d[k] = Number(fd.get(k)) || 0; });
    if (form.dataset.id) { d.kupon_id = form.dataset.id; d.aktif = fd.get('aktif') === 'on'; }
    const r = await api('saveKupon', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.promo(); }
  };

  // ---------- kontrak ----------
  async function tabKontrak() {
    const r = await api('listKontrak', {});
    if (!r.success || S.route !== 'promo') return;
    S.kontrakAll = r.data.items; S.paketDeposit = r.data.paket || [];
    mount($('#promoBody'), html`<div class="row between mb"><h3 style="margin:0">Kontrak pelanggan</h3><button class="btn btn-primary btn-sm" data-act="kontrakForm">${icon('plus')} Kontrak</button></div>
      <div class="notice blue mb small">Tiga bentuk: <b>Diskon</b> untuk mitra seperti hotel/perusahaan (otomatis tiap nota), <b>Deposit</b> untuk yang bayar di muka lalu dipotong tiap cuci, dan <b>Paket kg</b> untuk jatah kiloan sebulan.</div>
      ${r.data.items.length ? html`<div class="list">${r.data.items.map((k) => html`<div class="card ${k.status === 'Aktif' ? '' : 'off'}"><div class="row between">
        <div><b>${k.pelanggan_nama}</b><div class="muted small">${k.nama} · ${k.jenis === 'Diskon' ? 'diskon ' + num(k.diskon_persen) + '%' : k.jenis === 'Deposit' ? 'deposit' : 'paket kg'}${k.sampai ? ' · sampai ' + tglD(k.sampai) : ''}</div></div>
        <div class="right"><span class="badge ${BADGE[k.status] || 'gray'}">${k.status}</span>${k.jenis !== 'Diskon' ? html`<div class="brandfont mt" style="font-weight:800">${k.jenis === 'Deposit' ? rp(k.saldo) : num(k.saldo) + ' kg'}</div>` : ''}</div></div>
        <div class="row wrap mt">${k.jenis !== 'Diskon' ? html`<button class="btn btn-sm btn-primary grow" data-act="isiForm" data-id="${k.kontrak_id}">${k.jenis === 'Deposit' ? 'Isi saldo' : 'Tambah jatah kg'}</button>` : ''}
          <button class="btn btn-sm btn-ghost grow" data-act="kontrakForm" data-id="${k.kontrak_id}">Ubah</button>
          <button class="btn btn-sm btn-ghost" data-act="kontrakRiwayat" data-id="${k.pelanggan_id}">Riwayat</button></div></div>`)}</div>`
        : html`<div class="card empty"><b>Belum ada kontrak</b>Buat untuk pelanggan hotel/perusahaan atau yang mau bayar di muka.</div>`}`);
  }
  CL.acts.kontrakForm = (el) => {
    const k = el.dataset.id ? S.kontrakAll.find((x) => x.kontrak_id === el.dataset.id) : null;
    modal(k ? 'Ubah kontrak' : 'Kontrak baru', html`<form data-form="saveKontrak" ${k ? raw('data-id="' + CL.esc(k.kontrak_id) + '" data-pel="' + CL.esc(k.pelanggan_id) + '"') : ''}>
      ${k ? html`<p class="muted">Pelanggan: <b>${k.pelanggan_nama}</b></p>` : html`<div class="field"><span>Pelanggan</span><input type="search" id="ktrQ" placeholder="cari nama atau HP…" autocomplete="off"><div id="ktrHasil"></div><input type="hidden" name="pelanggan_id"></div>`}
      <div class="grid2">${field('Jenis', html`<select name="jenis" ${k ? 'disabled' : ''}>${opts(JENIS_KONTRAK, k ? k.jenis : 'Diskon')}</select>`)}${field('Diskon persen (%)', html`<input type="number" name="diskon_persen" min="0" max="100" step="0.5" value="${k ? k.diskon_persen : 0}">`)}</div>
      ${field('Nama kontrak', html`<input type="text" name="nama" value="${k ? k.nama : ''}" placeholder="mis. Hotel Mawar 15%">`)}
      <div class="grid2">${field('Mulai', dateInput('mulai', k ? k.mulai : ''))}${field('Sampai (kosong = tanpa batas)', dateInput('sampai', k ? k.sampai : ''))}</div>
      ${field('Catatan', html`<input type="text" name="catatan" value="${k ? k.catatan || '' : ''}">`)}
      ${k ? html`<label class="check"><input type="checkbox" name="aktif" ${k.aktif === true ? 'checked' : ''}> Aktif</label>` : ''}
      <p class="muted small">Diskon persen dipakai untuk jenis <b>Diskon</b>. Untuk Deposit dan Paket kg, isi saldonya lewat tombol "Isi saldo" setelah kontrak dibuat.</p>
      <button class="btn btn-primary btn-block" type="submit">Simpan</button></form>`);
    if (!k) {
      const q = $('#ktrQ');
      q.addEventListener('input', CL.debounce(async () => {
        if (q.value.trim().length < 2) return mount($('#ktrHasil'), '');
        const r = await api('listPelanggan', { q: q.value.trim(), limit: 6 });
        if (CL.ok(r, true)) mount($('#ktrHasil'), html`<div class="pick-list mt">${r.data.map((x) => html`<button type="button" data-act="ktrPilih" data-id="${x.pelanggan_id}" data-nama="${x.nama}"><span><b>${x.nama}</b><br><small class="muted">${x.hp || '-'}</small></span></button>`)}</div>`);
      }, 300));
    }
  };
  CL.acts.ktrPilih = (el) => {
    const form = el.closest('form');
    form.querySelector('[name=pelanggan_id]').value = el.dataset.id;
    mount($('#ktrHasil'), html`<div class="notice ok small mt">Pelanggan: <b>${el.dataset.nama}</b></div>`);
    $('#ktrQ').value = el.dataset.nama;
  };
  CL.forms.saveKontrak = async (form) => {
    const fd = new FormData(form), d = { jenis: fd.get('jenis'), nama: fd.get('nama'), diskon_persen: Number(fd.get('diskon_persen')) || 0, mulai: fd.get('mulai'), sampai: fd.get('sampai'), catatan: fd.get('catatan') };
    d.pelanggan_id = form.dataset.pel || fd.get('pelanggan_id');
    if (!d.pelanggan_id) return toast('Pilih pelanggannya dulu.', 'error');
    if (form.dataset.id) { d.kontrak_id = form.dataset.id; d.jenis = S.kontrakAll.find((x) => x.kontrak_id === form.dataset.id).jenis; d.aktif = fd.get('aktif') === 'on'; }
    const r = await api('saveKontrak', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.promo(); }
  };
  CL.acts.isiForm = (el) => {
    const k = S.kontrakAll.find((x) => x.kontrak_id === el.dataset.id);
    const paket = S.paketDeposit || [];
    modal(k.jenis === 'Deposit' ? 'Isi saldo deposit' : 'Tambah jatah kg', html`<form data-form="isiKontrak" data-id="${k.kontrak_id}" data-jenis="${k.jenis}">
      <p class="muted">${k.pelanggan_nama} — ${k.jenis === 'Deposit' ? 'saldo sekarang ' + rp(k.saldo) : 'sisa ' + num(k.saldo) + ' kg'}</p>
      ${k.jenis === 'Deposit' && paket.length ? html`<div class="field"><span>Paket cepat</span><div class="row wrap">${paket.map((x, i) => html`<button type="button" class="btn btn-sm btn-ghost" data-act="isiPaket" data-i="${i}">${x.nama} → ${rp((Number(x.bayar) || 0) + (Number(x.bonus) || 0))}</button>`)}</div></div>` : ''}
      ${k.jenis === 'PaketKg' ? field('Jumlah kg yang dibeli', html`<input type="number" name="jumlah_kg" min="0.1" step="0.1" required>`) : ''}
      <div class="grid2">${field('Uang dibayar sekarang (Rp)', html`<input type="number" name="bayar" min="0" ${k.jenis === 'Deposit' ? 'required' : ''} value="">`)}${k.jenis === 'Deposit' ? field('Bonus saldo (Rp)', html`<input type="number" name="bonus" min="0" value="0">`) : field('Metode', html`<select name="metode">${opts(['Tunai', 'QRIS', 'Transfer'])}</select>`)}</div>
      ${k.jenis === 'Deposit' ? field('Metode', html`<select name="metode">${opts(['Tunai', 'QRIS', 'Transfer'])}</select>`) : ''}
      <input type="hidden" name="rid" value="${CL.uid()}">
      <p class="notice small">Uang yang diterima masuk ke kas shift, tetapi belum dihitung sebagai omzet. Omzet baru tercatat saat saldonya dipakai mencuci.</p>
      <button class="btn btn-primary btn-block" type="submit">Simpan</button></form>`);
  };
  CL.acts.isiPaket = (el) => {
    const x = (S.paketDeposit || [])[Number(el.dataset.i)]; if (!x) return;
    const form = el.closest('form');
    form.querySelector('[name=bayar]').value = Number(x.bayar) || 0;
    const b = form.querySelector('[name=bonus]'); if (b) b.value = Number(x.bonus) || 0;
  };
  CL.forms.isiKontrak = async (form) => {
    const fd = new FormData(form);
    const d = { kontrak_id: form.dataset.id, bayar: Number(fd.get('bayar')) || 0, bonus: Number(fd.get('bonus')) || 0, metode: fd.get('metode'), request_id: fd.get('rid') };
    if (form.dataset.jenis === 'PaketKg') d.jumlah_kg = Number(fd.get('jumlah_kg')) || 0;
    const r = await api('isiKontrak', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.promo(); }
  };
  CL.acts.kontrakRiwayat = async (el) => {
    const r = await api('kontrakPelanggan', { pelanggan_id: el.dataset.id });
    if (!CL.ok(r)) return;
    modal('Riwayat kontrak', r.data.riwayat.length ? html`<div class="tbl-wrap"><table><tbody>${r.data.riwayat.map((m) => html`<tr><td><b>${m.jenis}</b><div class="muted small">${tgl(m.waktu)}${m.nomor_nota ? ' · ' + m.nomor_nota : ''}${m.catatan ? ' · ' + m.catatan : ''}</div></td><td class="num ${num(m.jumlah) < 0 ? 'neg' : 'pos'}"><b>${num(m.jumlah) > 0 ? '+' : ''}${num(m.jumlah)}</b><div class="muted small">→ ${num(m.saldo_setelah)}</div></td></tr>`)}</tbody></table></div>` : html`<p class="muted">Belum ada mutasi.</p>`, { wide: true });
  };
})();

// ============================================================================
// pages4: Pembukuan, Analisis bisnis, Target kasir
// ============================================================================
(function () {
  'use strict';
  const CL = window.CL, S = CL.S, P = CL.pages;
  const { $, $$, html, raw, rp, num, tglD, tglPendek, icon, api, toast, modal, closeModal, mount } = CL;
  const view = () => document.getElementById('view');
  const skel = (n) => raw('<div class="stack">' + '<div class="skeleton"></div>'.repeat(n || 3) + '</div>');
  const field = (l, inner) => html`<label class="field"><span>${l}</span>${inner}</label>`;
  const bulanIni = () => CL.hariIni().slice(0, 7);
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const blnLabel = (ym) => BLN[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4);
  const monthInput = (act, v) => html`<input type="month" value="${v}" data-act="${act}" style="max-width:185px;min-height:40px">`;
  const pct = (v) => (v === null || v === undefined ? '–' : v + '%');
  const arah = (v) => (v > 0 ? html`<span class="pos">▲ ${v}%</span>` : v < 0 ? html`<span class="neg">▼ ${Math.abs(v)}%</span>` : html`<span class="muted">0%</span>`);
  const csv = (name, rows) => {
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  CL.acts.lapTab = (el) => { S.lap.tab = el.dataset.v; P.laporan(); };

  // ---------------- Pembukuan ----------------
  const MODE = [['harian', 'Harian'], ['mingguan', 'Mingguan'], ['bulanan', 'Bulanan'], ['tahunan', 'Tahunan']];
  CL.pembukuanRender = async function () {
    const L = S.lap, body = $('#lapTabBody'); if (!body) return;
    mount(body, html`<div class="row wrap between mb">
        <div class="seg blue">${MODE.map(([v, l]) => html`<button data-act="bukuMode" data-v="${v}" class="${L.mode === v ? 'on' : ''}">${l}</button>`)}</div>
        <div class="row">${L.mode === 'harian' || L.mode === 'mingguan' ? monthInput('bukuBulan', L.bulan) : ''}
          ${L.mode === 'bulanan' ? html`<input type="number" min="2020" max="2100" value="${L.tahun}" data-act="bukuTahun" style="max-width:110px;min-height:40px">` : ''}
          <button class="btn btn-ghost btn-sm" data-act="bukuCsv">${icon('upload')} CSV</button>
          <button class="btn btn-ghost btn-sm" data-act="lapPrint">${icon('print')} Cetak</button></div></div>
      <div id="bukuBody">${skel(3)}</div>`);
    const r = await api('getPembukuan', { mode: L.mode, bulan: L.bulan, tahun: L.tahun });
    if (!r.success) return mount($('#bukuBody'), html`<div class="card empty"><b>Gagal memuat</b>${r.message}</div>`);
    S.buku = r.data;
    const d = r.data, isi = d.baris.filter((b) => b.omzet || b.biaya || b.kas_masuk);
    const t = d.total;
    mount($('#bukuBody'), html`
      <div class="kpis mb"><div class="kpi"><div class="lbl">Omzet</div><div class="val">${rp(t.omzet)}</div><div class="cap">${num(t.nota)} nota</div></div>
        <div class="kpi"><div class="lbl">Kas masuk</div><div class="val">${rp(t.kas_masuk)}</div><div class="cap">tunai ${rp(t.tunai)} · non-tunai ${rp(t.nontunai)}</div></div>
        <div class="kpi amber"><div class="lbl">Biaya</div><div class="val">${rp(t.biaya)}</div><div class="cap">operasional ${rp(t.pengeluaran)} · stok ${rp(t.pembelian)}</div></div>
        <div class="kpi ${t.laba_kotor >= 0 ? '' : 'red'}"><div class="lbl">Laba kotor</div><div class="val ${t.laba_kotor >= 0 ? '' : 'neg'}">${rp(t.laba_kotor)}</div><div class="cap">belum termasuk penyusutan aset</div></div></div>
      ${t.piutang_baru > 0 ? html`<div class="notice mb small">Dari omzet di atas, <b>${rp(t.piutang_baru)}</b> masih berupa piutang (belum diterima uangnya).</div>` : ''}
      ${isi.length ? html`<div class="tbl-wrap"><table class="roles"><thead><tr><th>Periode</th><th class="num">Omzet</th><th class="num">Nota</th><th class="num">Tunai</th><th class="num">Non-tunai</th><th class="num">Piutang</th><th class="num">Biaya</th><th class="num">Laba</th></tr></thead>
        <tbody>${isi.map((b) => html`<tr><td><b>${b.label}</b></td><td class="num">${rp(b.omzet)}</td><td class="num">${num(b.nota)}</td><td class="num">${rp(b.tunai)}</td><td class="num">${rp(b.nontunai)}</td><td class="num">${b.piutang_baru ? rp(b.piutang_baru) : '–'}</td><td class="num">${rp(b.biaya)}</td><td class="num ${b.laba_kotor < 0 ? 'neg' : ''}"><b>${rp(b.laba_kotor)}</b></td></tr>`)}
        <tr style="border-top:2px solid var(--ink,#0F2A1A)"><td><b>TOTAL</b></td><td class="num"><b>${rp(t.omzet)}</b></td><td class="num"><b>${num(t.nota)}</b></td><td class="num">${rp(t.tunai)}</td><td class="num">${rp(t.nontunai)}</td><td class="num">${rp(t.piutang_baru)}</td><td class="num">${rp(t.biaya)}</td><td class="num"><b>${rp(t.laba_kotor)}</b></td></tr></tbody></table></div>`
        : html`<div class="card empty"><b>Belum ada data pada periode ini</b>Pilih periode lain.</div>`}
      <p class="muted small mt">Laba kotor = omzet − pengeluaran − pembelian stok. Penyusutan aset dan titik impas ada di tab Ringkasan & BEP. Isi saldo deposit tidak dihitung sebagai omzet.</p>`);
  };
  CL.lapPembukuan = CL.pembukuanRender;
  CL.acts.bukuMode = (el) => { S.lap.mode = el.dataset.v; CL.pembukuanRender(); };
  CL.acts.bukuBulan = (el) => { if (/^\d{4}-\d{2}$/.test(el.value)) { S.lap.bulan = el.value; CL.pembukuanRender(); } };
  CL.acts.bukuTahun = (el) => { if (/^\d{4}$/.test(el.value)) { S.lap.tahun = el.value; CL.pembukuanRender(); } };
  CL.acts.bukuCsv = () => {
    const d = S.buku; if (!d) return;
    csv('pembukuan-' + d.mode + '-' + (d.mode === 'bulanan' ? d.tahun : d.bulan) + '.csv',
      [['Periode', 'Omzet', 'Nota', 'Tunai', 'Non-tunai', 'Deposit dipakai', 'Piutang baru', 'Pengeluaran', 'Pembelian stok', 'Laba kotor']]
        .concat(d.baris.map((b) => [b.label, b.omzet, b.nota, b.tunai, b.nontunai, b.deposit, b.piutang_baru, b.pengeluaran, b.pembelian, b.laba_kotor]))
        .concat([['TOTAL', d.total.omzet, d.total.nota, d.total.tunai, d.total.nontunai, d.total.deposit, d.total.piutang_baru, d.total.pengeluaran, d.total.pembelian, d.total.laba_kotor]]));
  };

  // ---------------- Analisis bisnis ----------------
  CL.lapAnalisis = async function () {
    const body = $('#lapTabBody');
    mount(body, html`<div class="row between mb">${monthInput('anaBulan', S.lap.bulan)}<button class="btn btn-ghost btn-sm" data-act="lapPrint">${icon('print')} Cetak</button></div><div id="anaBody">${skel(4)}</div>`);
    const r = await api('getAnalisis', { bulan: S.lap.bulan });
    if (!r.success) return mount($('#anaBody'), html`<div class="card empty"><b>Gagal memuat</b>${r.message}</div>`);
    const a = r.data, bar = (v, mx) => html`<div class="bar"><i style="width:${mx > 0 ? Math.round(v / mx * 100) : 0}%"></i></div>`;
    const mxLay = Math.max.apply(null, a.layanan.map((x) => x.omzet).concat([1]));
    const mxHari = Math.max.apply(null, a.hari.map((x) => x.omzet).concat([1]));
    const mxJam = Math.max.apply(null, a.jam.map((x) => x.nota).concat([1]));
    mount($('#anaBody'), html`
      <div class="kpis mb">
        <div class="kpi"><div class="lbl">Omzet ${blnLabel(a.bulan)}</div><div class="val">${rp(a.kini.omzet)}</div><div class="cap">${arah(a.naik.omzet)} dari ${blnLabel(a.bulan_lalu)} (${rp(a.lalu.omzet)})</div></div>
        <div class="kpi"><div class="lbl">Jumlah nota</div><div class="val">${num(a.kini.nota)}</div><div class="cap">${arah(a.naik.nota)} · rata-rata ${rp(a.rata_nota)}/nota</div></div>
        <div class="kpi ${a.kini.laba_kotor >= 0 ? '' : 'red'}"><div class="lbl">Laba kotor</div><div class="val">${rp(a.kini.laba_kotor)}</div><div class="cap">${arah(a.naik.laba)} · margin ${a.kini.omzet > 0 ? Math.round(a.kini.laba_kotor / a.kini.omzet * 100) : 0}%</div></div>
        <div class="kpi blue"><div class="lbl">Pelanggan aktif</div><div class="val">${num(a.pelanggan.aktif)}</div><div class="cap">${num(a.pelanggan.baru)} baru · ${num(a.pelanggan.kembali)} kembali · ${num(a.pelanggan.tidur)} tidur</div></div></div>
      ${a.saran.length ? html`<div class="card mb"><h3>Yang perlu diperhatikan</h3><ul class="stack" style="padding-left:18px;gap:6px">${a.saran.map((x) => html`<li>${x}</li>`)}</ul>
        <p class="muted small mt">Semua kalimat di atas dihitung dari data Anda sendiri bulan ini — bukan perkiraan.</p></div>` : ''}
      <div class="grid2">
        <div class="card"><h3>Layanan penyumbang omzet</h3>${a.layanan.length ? a.layanan.map((x) => html`<div class="mb"><div class="row between small"><b>${x.nama}</b><span>${rp(x.omzet)}</span></div>${bar(x.omzet, mxLay)}<div class="muted small">${num(x.qty)} terjual</div></div>`) : html`<p class="muted">Belum ada data.</p>`}</div>
        <div class="card"><h3>Hari teramai</h3>${a.hari.length ? a.hari.map((x) => html`<div class="mb"><div class="row between small"><b>${x.nama}</b><span>${rp(x.omzet)}</span></div>${bar(x.omzet, mxHari)}</div>`) : html`<p class="muted">Belum ada data.</p>`}</div>
        <div class="card"><h3>Jam tersibuk</h3>${a.jam.length ? a.jam.map((x) => html`<div class="mb"><div class="row between small"><b>${x.jam}:00–${x.jam + 1}:00</b><span>${num(x.nota)} nota</span></div>${bar(x.nota, mxJam)}</div>`) : html`<p class="muted">Belum ada data.</p>`}</div>
        <div class="card"><h3>Pelanggan terbesar</h3>${a.pelanggan.top.length ? html`<div class="tbl-wrap"><table><tbody>${a.pelanggan.top.map((x) => html`<tr><td><b>${x.nama}</b><div class="muted small">${num(x.nota)}× cuci</div></td><td class="num">${rp(x.omzet)}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">Belum ada data.</p>`}</div>
        <div class="card"><h3>Per jenis order</h3>${a.tipe.map((x) => html`<div class="row between small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${x.nama}</span><b>${rp(x.omzet)}</b></div>`)}</div>
        <div class="card"><h3>Per kasir</h3>${a.kasir.map((x) => html`<div class="row between small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${x.nama}</span><b>${rp(x.omzet)}</b></div>`)}</div>
      </div>`);
  };
  CL.acts.anaBulan = (el) => { if (/^\d{4}-\d{2}$/.test(el.value)) { S.lap.bulan = el.value; P.laporan(); } };

  // ---------------- Target kasir ----------------
  P.target = async function () {
    S.tg = S.tg || { bulan: bulanIni(), buka: '', tab: 'target' };
    const owner = S.boot.user.role === 'owner';
    const tabs = [['target', 'Target omzet'], ['bonus', 'Bonus & gaji']];
    mount(view(), html`<div class="page-head"><h1>Target ${owner ? 'omzet' : 'saya'}</h1>${monthInput('tgBulan', S.tg.bulan)}</div>
      <div class="tabs">${tabs.map(([v, l]) => html`<button class="${S.tg.tab === v ? 'on' : ''}" data-act="tgTab" data-v="${v}">${l}</button>`)}</div>
      <div id="tgBody">${skel(3)}</div>`);
    if (S.tg.tab === 'bonus') return CL.bonusRender();
    const r = owner ? await api('listTarget', { bulan: S.tg.bulan }) : await api('targetSaya', { bulan: S.tg.bulan });
    if (S.route !== 'target') return;
    if (!r.success) return mount($('#tgBody'), html`<div class="card empty"><b>Gagal memuat</b>${r.message}</div>`);
    if (!owner) { S.tgData = { kasir: [r.data] }; return mount($('#tgBody'), kartuTarget(r.data, false)); }
    S.tgData = r.data;
    mount($('#tgBody'), html`
      <div class="card mb"><div class="row between"><div><b>Target outlet ${blnLabel(S.tg.bulan)}</b><div class="muted small">Gabungan semua kasir</div></div><button class="btn btn-sm btn-ghost" data-act="tgSet" data-u="">Atur</button></div>
        ${barTarget(r.data.outlet)}</div>
      <h3 class="mb">Per kasir</h3>
      ${r.data.kasir.length ? html`<div class="list">${r.data.kasir.map((k) => kartuTarget(k, true))}</div>` : html`<div class="card empty"><b>Belum ada kasir</b>Tambahkan pengguna dulu di menu Pengguna.</div>`}`);
  };
  const barTarget = (d) => html`${d.target > 0 ? html`<div class="bar ${d.capai_pct >= 100 ? '' : d.selisih < 0 ? 'warn' : ''}"><i style="width:${Math.min(100, d.capai_pct || 0)}%"></i></div>
      <div class="row between small mt"><span>${rp(d.omzet)} dari ${rp(d.target)}</span><b>${pct(d.capai_pct)}</b></div>
      <div class="muted small">Target per hari ${rp(d.target_harian)} · hari ke-${num(d.hari_berjalan)} dari ${num(d.hari_total)} · ${d.selisih >= 0 ? html`<span class="pos">unggul ${rp(d.selisih)}</span>` : html`<span class="neg">tertinggal ${rp(Math.abs(d.selisih))}</span>`} dari jadwal${d.sisa_per_hari > 0 ? ' · perlu ' + CL.rp(d.sisa_per_hari) + '/hari sampai akhir bulan' : ''}</div>`
    : html`<p class="muted small">Target belum ditetapkan. Omzet terkumpul ${rp(d.omzet)} dari ${num(d.nota)} nota.</p>`}`;
  const kartuTarget = (k, owner) => html`<div class="card"><div class="row between">
      <div><b>${k.nama || k.username}</b><div class="muted small">@${k.username} · ${num(k.nota)} nota</div></div>
      <div class="right">${owner ? html`<button class="btn btn-sm btn-ghost" data-act="tgSet" data-u="${k.username}">Atur</button>` : ''}</div></div>
    ${barTarget(k)}
    <div class="row mt"><button class="btn btn-sm btn-ghost grow" data-act="tgRinci" data-u="${k.username}">Lihat per minggu & per hari</button></div></div>`;
  CL.acts.tgTab = (el) => { S.tg.tab = el.dataset.v; P.target(); };
  CL.acts.tgBulan = (el) => { if (/^\d{4}-\d{2}$/.test(el.value)) { S.tg.bulan = el.value; P.target(); } };
  CL.acts.tgSet = (el) => {
    const u = el.dataset.u, d = u ? S.tgData.kasir.find((k) => k.username === u) : S.tgData.outlet;
    modal('Target ' + (u ? d.nama : 'outlet') + ' — ' + blnLabel(S.tg.bulan), html`<form data-form="saveTargetKasir" data-u="${u}">
      ${field('Target omzet bulan ini (Rp)', html`<input type="number" name="t" min="0" step="50000" required value="${d.target || ''}" inputmode="numeric">`)}
      <p class="muted small">Dibagi rata jadi target harian dan mingguan. Isi 0 untuk menghapus target.</p>
      <button class="btn btn-primary btn-block" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveTargetKasir = async (form) => {
    const r = await api('saveTargetKasir', { bulan: S.tg.bulan, username: form.dataset.u, target_omzet: Number(new FormData(form).get('t')) || 0 }, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.target(); }
  };
  CL.acts.tgRinci = (el) => {
    const u = el.dataset.u, d = (S.tgData.kasir || []).find((k) => k.username === u) || S.tgData.outlet;
    const mxH = Math.max.apply(null, d.harian.map((x) => x.omzet).concat([d.target_harian, 1]));
    modal('Rincian ' + (d.nama || 'outlet') + ' — ' + blnLabel(d.bulan), html`
      <h3>Per minggu</h3>
      <div class="tbl-wrap mb"><table class="roles"><thead><tr><th>Minggu</th><th class="num">Target</th><th class="num">Tercapai</th><th class="num">%</th></tr></thead>
        <tbody>${d.mingguan.map((w) => html`<tr><td>${w.label}</td><td class="num">${w.target ? rp(w.target) : '–'}</td><td class="num"><b>${rp(w.omzet)}</b></td><td class="num ${w.capai !== null && w.capai >= 100 ? 'pos' : ''}">${pct(w.capai)}</td></tr>`)}</tbody></table></div>
      <h3>Per hari</h3>
      <div class="stack" style="gap:4px">${d.harian.map((h) => html`<div class="row small" style="gap:8px"><span style="width:28px">${h.hari}</span><div class="bar grow ${h.target && h.omzet >= h.target ? '' : h.lewat && h.target ? 'warn' : ''}"><i style="width:${Math.round(h.omzet / mxH * 100)}%"></i></div><b style="width:90px;text-align:right">${h.omzet ? rp(h.omzet) : '–'}</b></div>`)}</div>
      <p class="muted small mt">Garis target harian ${rp(d.target_harian)}. Hari yang belum lewat tidak ditandai merah.</p>`, { wide: true });
  };
})();

// ============================================================================
// pages5: Mesin, Absensi, Bonus & gaji, peringatan operasional
// ============================================================================
(function () {
  'use strict';
  const CL = window.CL, S = CL.S, P = CL.pages;
  const { $, $$, html, raw, rp, num, tgl, tglD, icon, api, toast, modal, closeModal, mount, withBusy } = CL;
  const view = () => document.getElementById('view');
  const skel = (n) => raw('<div class="stack">' + '<div class="skeleton"></div>'.repeat(n || 3) + '</div>');
  const field = (l, inner) => html`<label class="field"><span>${l}</span>${inner}</label>`;
  const opts = (list, sel) => list.map((o) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return html`<option value="${v}" ${String(v) === String(sel) ? 'selected' : ''}>${l}</option>`; });
  const errBox = (m) => html`<div class="card empty"><b>Gagal memuat</b>${m || ''}<div class="mt"><button class="btn btn-primary" data-act="reload">Coba lagi</button></div></div>`;
  const isSpv = () => ['owner', 'supervisor'].indexOf(S.boot.user.role) >= 0;
  const isOwner = () => S.boot.user.role === 'owner';
  const jam = (menit) => menit >= 60 ? Math.floor(menit / 60) + ' jam ' + (menit % 60) + ' mnt' : num(menit) + ' menit';

  // ---------------- Mesin ----------------
  P.mesin = async function () {
    S.msn = S.msn || { tab: 'status', bulan: CL.hariIni().slice(0, 7) };
    const tabs = [['status', 'Status sekarang'], ['statistik', 'Pemakaian & kejadian']];
    mount(view(), html`<div class="page-head"><h1>Mesin</h1>${isSpv() ? html`<button class="btn btn-primary btn-sm" data-act="mesinForm">${icon('plus')} Mesin</button>` : ''}</div>
      <div class="tabs">${tabs.map(([v, l]) => html`<button class="${S.msn.tab === v ? 'on' : ''}" data-act="msnTab" data-v="${v}">${l}</button>`)}</div>
      <div id="msnBody">${skel(3)}</div>`);
    return S.msn.tab === 'status' ? msnStatus() : msnStatistik();
  };
  CL.acts.msnTab = (el) => { S.msn.tab = el.dataset.v; P.mesin(); };
  async function msnStatus() {
    const r = await api('listMesin', {});
    if (!r.success || S.route !== 'mesin') return;
    S.mesinAll = r.data.items;
    const grup = {};
    r.data.items.forEach((m) => { (grup[m.jenis] = grup[m.jenis] || []).push(m); });
    mount($('#msnBody'), html`${Object.keys(grup).map((j) => html`<h3 class="mb">${j === 'Cuci' ? 'Mesin cuci' : j === 'Kering' ? 'Pengering' : j}</h3>
      <div class="list mb">${grup[j].map((m) => html`<div class="card ${m.aktif === true ? '' : 'off'}"><div class="row between">
        <div><b style="font-size:1.1rem">${m.kode}</b> <span class="muted small">${m.nama || ''}</span>
          <div class="muted small">${m.aktif !== true ? 'Nonaktif' + (m.catatan ? ' — ' + m.catatan : '') : m.sedang_dipakai ? 'Nota ' + m.nota + (m.nota_pelanggan ? ' · ' + m.nota_pelanggan : '') + (m.nota_berat > 0 ? ' · ' + num(m.nota_berat) + ' kg' : '') + ' · jalan ' + jam(m.menit_jalan) : 'Siap dipakai'}${m.kapasitas_kg ? ' · maks ' + num(m.kapasitas_kg) + ' kg' : ''}</div></div>
        <span class="badge ${m.aktif !== true ? 'gray' : m.sedang_dipakai ? 'warn' : 'ok'}">${m.aktif !== true ? 'Nonaktif' : m.sedang_dipakai ? 'Dipakai' : 'Kosong'}</span></div>
        <div class="row wrap mt">${m.sedang_dipakai ? html`${m.jenis === 'Cuci' ? html`<button class="btn btn-sm btn-blue grow" data-act="keKering" data-id="${m.trx_id}">Ke pengering</button>` : ''}<button class="btn btn-sm btn-ghost grow" data-act="msnPindah" data-p="${m.pakai_id}" data-k="${m.kode}">Pindah / hentikan</button><button class="btn btn-sm btn-ghost" data-act="openTrx" data-id="${m.trx_id}">Buka nota</button>` : ''}
          ${isSpv() ? html`<button class="btn btn-sm btn-ghost" data-act="mesinForm" data-id="${m.mesin_id}">Ubah</button>` : ''}</div></div>`)}</div>`)}`);
  }
  async function msnStatistik() {
    const r = await api('statistikMesin', { bulan: S.msn.bulan });
    if (!r.success || S.route !== 'mesin') return;
    const d = r.data, mx = Math.max.apply(null, d.items.map((x) => x.pakai).concat([1]));
    mount($('#msnBody'), html`<div class="row between mb"><input type="month" value="${d.bulan}" data-act="msnBulan" style="max-width:185px;min-height:40px"><span class="muted small">Makin sering dipakai = makin cepat aus. Pakai ini untuk menggilir beban mesin.</span></div>
      <div class="card mb"><h3>Pemakaian ${d.bulan}</h3>
        ${d.items.map((x) => html`<div class="mb"><div class="row between small"><b>${x.kode}</b><span>${num(x.pakai)}× · ${jam(x.menit)}${x.macet ? ' · ' + num(x.macet) + '× macet' : ''}</span></div>
          <div class="bar ${x.macet ? 'warn' : ''}"><i style="width:${Math.round(x.pakai / mx * 100)}%"></i></div></div>`)}</div>
      <div class="card"><h3>Riwayat pindah & macet</h3>${d.kejadian.length ? html`<div class="tbl-wrap"><table><tbody>${d.kejadian.map((k) => html`<tr><td><b>${k.kode}${k.pindah_ke ? ' → ' + k.pindah_ke : ''}</b><div class="muted small">${tgl(k.mulai)} · ${k.nomor_nota || '-'} · ${k.username}</div></td><td class="num"><span class="badge ${k.status === 'Macet' ? 'danger' : 'warn'}">${k.status}</span><div class="muted small">${k.alasan}</div></td></tr>`)}</tbody></table></div>` : html`<p class="muted">Tidak ada kejadian bulan ini.</p>`}</div>`);
  }
  CL.acts.msnBulan = (el) => { if (/^\d{4}-\d{2}$/.test(el.value)) { S.msn.bulan = el.value; P.mesin(); } };
  CL.acts.mesinForm = (el) => {
    const m = el.dataset.id ? S.mesinAll.find((x) => x.mesin_id === el.dataset.id) : { kode: '', jenis: 'Cuci', nama: '', aktif: true, catatan: '', kapasitas_kg: 8 };
    modal(el.dataset.id ? 'Ubah mesin ' + m.kode : 'Mesin baru', html`<form data-form="saveMesin" ${el.dataset.id ? raw('data-id="' + CL.esc(el.dataset.id) + '"') : ''}>
      <div class="grid2">${field('Kode', html`<input type="text" name="kode" required maxlength="8" value="${m.kode}" placeholder="W5" style="text-transform:uppercase">`)}${field('Jenis', html`<select name="jenis">${opts([['Cuci', 'Mesin cuci'], ['Kering', 'Pengering'], ['Setrika', 'Setrika'], ['Lainnya', 'Lainnya']], m.jenis)}</select>`)}</div>
      <div class="grid2">${field('Nama / keterangan', html`<input type="text" name="nama" value="${m.nama || ''}" placeholder="mis. Mesin cuci 8 kg">`)}
        ${field('Kapasitas (kg)', html`<input type="number" name="kapasitas_kg" min="1" max="50" step="0.5" value="${m.kapasitas_kg || 8}" required>`)}</div>
      <p class="muted small">Kapasitas dipakai untuk menghitung berapa mesin yang dibutuhkan saat kasir menimbang cucian.</p>
      ${el.dataset.id ? html`${field('Catatan', html`<input type="text" name="catatan" value="${m.catatan || ''}">`)}<label class="check"><input type="checkbox" name="aktif" ${m.aktif === true ? 'checked' : ''}> Aktif (bisa dipakai)</label>` : ''}
      <button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveMesin = async (form) => {
    const fd = new FormData(form), d = { kode: fd.get('kode'), jenis: fd.get('jenis'), nama: fd.get('nama'), catatan: fd.get('catatan'), kapasitas_kg: Number(fd.get('kapasitas_kg')) || 0 };
    if (form.dataset.id) { d.mesin_id = form.dataset.id; d.aktif = fd.get('aktif') === 'on'; }
    const r = await api('saveMesin', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.mesin(); }
  };
  CL.acts.msnPindah = async (el) => {
    const r = await api('listMesin', {});
    if (!CL.ok(r)) return;
    const bebas = r.data.items.filter((m) => m.aktif === true && !m.sedang_dipakai);
    modal('Pindah dari ' + el.dataset.k, html`<form data-form="pindahMesin" data-p="${el.dataset.p}">
      ${field('Pindah ke mesin', html`<select name="mesin_id_baru"><option value="">— hentikan saja, tidak pindah —</option>${opts(bebas.map((m) => [m.mesin_id, m.kode + ' (' + m.jenis + ')']))}</select>`)}
      ${field('Alasan (wajib)', html`<input type="text" name="alasan" required placeholder="mis. W1 macet di tengah jalan">`)}
      <label class="check"><input type="checkbox" name="macet"> Mesin ${el.dataset.k} bermasalah (catat sebagai macet)</label>
      <label class="check"><input type="checkbox" name="nonaktifkan"> Sekalian nonaktifkan ${el.dataset.k} supaya tidak dipilih lagi</label>
      <button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.pindahMesin = async (form) => {
    const fd = new FormData(form);
    const r = await api('pindahMesin', { pakai_id: form.dataset.p, mesin_id_baru: fd.get('mesin_id_baru'), alasan: fd.get('alasan'), macet: fd.get('macet') === 'on', nonaktifkan: fd.get('nonaktifkan') === 'on' }, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); if (S.route === 'mesin') P.mesin(); else if (CL.acts.openTrx && S.trxOpen) CL.acts.openTrx({ dataset: { id: S.trxOpen } }); }
  };
  // dipakai dari layar kasir & detail order
  CL.acts.pilihMesin = async (el) => {
    const r = await api('listMesin', {});
    if (!CL.ok(r)) return;
    const bebas = r.data.items.filter((m) => m.aktif === true && !m.sedang_dipakai);
    if (!bebas.length) return toast('Semua mesin sedang dipakai.', 'error');
    modal('Jalankan di mesin', html`<form data-form="pakaiMesin" data-id="${el.dataset.id}">
      ${field('Pilih mesin', html`<select name="mesin_id">${opts(bebas.map((m) => [m.mesin_id, m.kode + ' — ' + (m.jenis === 'Cuci' ? 'mesin cuci' : m.jenis === 'Kering' ? 'pengering' : m.jenis)]))}</select>`)}
      <p class="muted small">Kalau mesinnya macet di tengah jalan, buka nota ini lagi lalu tekan "Pindah mesin" — riwayatnya tetap tercatat.</p>
      <button class="btn btn-primary btn-block" type="submit">Jalankan</button></form>`);
  };
  CL.forms.pakaiMesin = async (form) => {
    const r = await api('pakaiMesin', { trx_id: form.dataset.id, mesin_id: new FormData(form).get('mesin_id') }, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); if (S.route === 'mesin') P.mesin(); }
  };

  // ---------------- Absensi ----------------
  P.absensi = async function () {
    S.abs = S.abs || { tanggal: CL.hariIni() };
    mount(view(), html`<div class="page-head"><h1>Absensi</h1><input type="date" value="${S.abs.tanggal}" data-act="absTgl" style="max-width:185px;min-height:40px;padding:8px 12px;border:1.5px solid var(--line);border-radius:12px"></div><div id="absBody">${skel(3)}</div>`);
    const r = await api('listAbsensi', { tanggal: S.abs.tanggal });
    if (!r.success || S.route !== 'absensi') return;
    const d = r.data; S.absData = d;
    mount($('#absBody'), html`
      <div class="stat-row mb"><div class="stat"><div class="l">Sedang bertugas</div><div class="n">${d.online.length}</div></div><div class="stat"><div class="l">Masuk hari ini</div><div class="n">${d.hari.length}</div></div></div>
      <div class="notice blue mb small">Absen tercatat otomatis: jam masuk saat kasir membuka shift, jam pulang saat menutup shift.</div>
      ${d.hari.length ? html`<div class="list">${d.hari.map((a) => html`<div class="card"><div class="row between">
        <div><b>${a.nama}</b> <span class="muted small">@${a.username} · ${a.role}${a.shift ? ' · shift ' + a.shift : ''}</span>
          <div class="muted small">Masuk ${CL.jamMenit(a.masuk)}${a.pulang ? ' · pulang ' + CL.jamMenit(a.pulang) : ''} · ${jam(a.menit_jalan)}${a.catatan ? ' · ' + a.catatan : ''}</div></div>
        <span class="badge ${a.online ? 'ok' : 'gray'}">${a.online ? 'Online' : 'Pulang'}</span></div>
        ${isSpv() ? html`<div class="row mt"><button class="btn btn-sm btn-ghost grow" data-act="absKoreksi" data-id="${a.absen_id}">Koreksi jam</button></div>` : ''}</div>`)}</div>`
        : html`<div class="card empty"><b>Belum ada yang absen</b>Absen tercatat saat kasir membuka shift.</div>`}
      ${d.rekap.length ? html`<div class="card mt"><h3>Rekap ${d.bulan}</h3><div class="tbl-wrap"><table><tbody>${d.rekap.map((x) => html`<tr><td><b>${x.nama}</b><div class="muted small">@${x.username}</div></td><td class="num">${num(x.hari)} hari<div class="muted small">${jam(x.menit)}</div></td></tr>`)}</tbody></table></div></div>` : ''}`);
  };
  CL.acts.absTgl = (el) => { if (el.value) { S.abs.tanggal = el.value; P.absensi(); } };
  CL.acts.absKoreksi = (el) => {
    const a = S.absData.hari.find((x) => x.absen_id === el.dataset.id);
    const v = (x) => (x ? String(x).slice(0, 16) : '');
    modal('Koreksi absensi ' + a.nama, html`<form data-form="absKoreksi" data-id="${a.absen_id}">
      <div class="grid2">${field('Jam masuk', html`<input type="datetime-local" name="masuk" value="${v(a.masuk)}" style="width:100%;min-height:46px;padding:10px 14px;border:1.5px solid var(--line);border-radius:12px">`)}${field('Jam pulang', html`<input type="datetime-local" name="pulang" value="${v(a.pulang)}" style="width:100%;min-height:46px;padding:10px 14px;border:1.5px solid var(--line);border-radius:12px">`)}</div>
      ${field('Catatan', html`<input type="text" name="catatan" value="${a.catatan || ''}" placeholder="mis. lupa tutup shift">`)}
      <button class="btn btn-primary btn-block" type="submit">Simpan</button></form>`);
  };
  CL.forms.absKoreksi = async (form) => {
    const fd = new FormData(form);
    const r = await api('koreksiAbsensi', { absen_id: form.dataset.id, masuk: fd.get('masuk'), pulang: fd.get('pulang'), catatan: fd.get('catatan') }, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.absensi(); }
  };

  // ---------------- Bonus & gaji (tab di halaman Target) ----------------
  CL.bonusRender = async function () {
    const body = $('#tgBody'); if (!body) return;
    mount(body, skel(3));
    const r = await api('bonusKasir', { bulan: S.tg.bulan });
    if (!r.success || S.route !== 'target') return;
    const d = r.data; S.bonus = d;
    const tier = d.tier.map((x) => num(x.kg) + ' kg → ' + rp(x.bonus)).join(' · ');
    mount(body, html`
      <div class="notice blue mb small">Bonus dihitung dari <b>jumlah kg</b> yang dilayani kasir itu sebulan: ${tier || 'belum diatur'}. Dihitung ulang otomatis tiap ada nota baru.</div>
      ${isOwner() ? html`<div class="row wrap mb"><button class="btn btn-sm btn-ghost" data-act="tierForm">Atur jenjang bonus</button><button class="btn btn-sm btn-ghost" data-act="gajiForm">Atur gaji pokok</button></div>` : ''}
      <div class="list">${d.items.map((x) => html`<div class="card"><div class="row between">
        <div><b>${x.nama}</b> <span class="muted small">@${x.username} · ${x.role}</span>
          <div class="muted small">${num(x.kg)} kg · ${num(x.nota)} nota · omzet ${rp(x.omzet)}</div></div>
        <div class="right"><div class="brandfont" style="font-size:1.3rem;font-weight:800">${x.bonus > 0 ? rp(x.bonus) : '–'}</div><div class="muted small">bonus</div></div></div>
        ${x.berikut ? html`<div class="bar mt"><i style="width:${Math.min(100, Math.round(x.kg / x.berikut.kg * 100))}%"></i></div>
          <div class="muted small mt">Kurang <b>${num(x.kurang_kg)} kg</b> lagi untuk ${rp(x.berikut.bonus)}${x.tier ? ' (sekarang di jenjang ' + num(x.tier.kg) + ' kg)' : ''}</div>`
          : html`<div class="muted small mt">${x.tier ? 'Sudah di jenjang tertinggi (' + num(x.tier.kg) + ' kg).' : 'Belum ada jenjang bonus.'}</div>`}
        ${x.gaji_pokok > 0 ? html`<div class="row between small mt" style="border-top:1px solid var(--line);padding-top:8px"><span>Gaji pokok ${rp(x.gaji_pokok)} + bonus ${rp(x.bonus)}</span><b>${rp(x.total_terima)}</b></div>` : ''}</div>`)}</div>
      ${isOwner() ? html`<div class="card mt"><h3>Ringkasan beban gaji ${S.tg.bulan}</h3>
        <div class="row between small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>Gaji pokok</span><b>${rp(d.total.gaji)}</b></div>
        <div class="row between small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>Bonus</span><b>${rp(d.total.bonus)}</b></div>
        <div class="row between" style="padding:8px 0"><b>Total dibayarkan</b><b>${rp(d.total.total)}</b></div>
        ${d.total.persen_omzet !== null ? html`<p class="muted small">Setara ${d.total.persen_omzet}% dari omzet ${rp(d.total.omzet)} bulan ini. Patokan umum usaha jasa: beban upah sehat di bawah 30% omzet.</p>` : ''}
        <p class="muted small">Angka ini belum otomatis masuk pengeluaran. Catat pembayarannya di menu Pembelian & Biaya kategori Gaji supaya ikut terhitung di laba rugi.</p></div>` : ''}`);
  };
  CL.acts.tierForm = () => {
    const t = (S.bonus && S.bonus.tier.length ? S.bonus.tier : [{ kg: 300, bonus: 100000 }]);
    modal('Jenjang bonus per kg', html`<form data-form="saveTier"><p class="muted small">Kasir yang melayani minimal sekian kg dalam sebulan dapat bonus sekian. Jenjang tertinggi yang terlampaui yang dipakai.</p>
      <div id="tierBox">${tierRows(t)}</div>
      <div class="row mt"><button type="button" class="btn btn-sm btn-ghost" data-act="tierTambah">${icon('plus')} Tambah jenjang</button></div>
      <button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  const tierRows = (t) => t.map((r, i) => html`<div class="grid2 tier-row" style="align-items:end">
      ${field('Minimal (kg)', html`<input type="number" class="t-kg" min="1" step="1" value="${r.kg}" required>`)}
      <div class="row" style="gap:6px;align-items:end">${field('Bonus (Rp)', html`<input type="number" class="t-bonus" min="0" step="10000" value="${r.bonus}" required>`)}${t.length > 1 ? html`<button type="button" class="btn btn-sm btn-ghost" data-act="tierHapus" data-i="${i}">✕</button>` : ''}</div></div>`);
  const bacaTier = () => $$('#tierBox .tier-row').map((el) => ({ kg: Number($('.t-kg', el).value) || 0, bonus: Number($('.t-bonus', el).value) || 0 }));
  CL.acts.tierTambah = () => { const t = bacaTier(); t.push({ kg: (Number(t[t.length - 1].kg) || 0) + 100, bonus: (Number(t[t.length - 1].bonus) || 0) + 50000 }); mount($('#tierBox'), tierRows(t)); };
  CL.acts.tierHapus = (el) => { const t = bacaTier(); if (t.length <= 1) return; t.splice(Number(el.dataset.i), 1); mount($('#tierBox'), tierRows(t)); };
  CL.forms.saveTier = async () => {
    const r = await api('saveGajiBonus', { tier: bacaTier() }, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); CL.bonusRender(); }
  };
  CL.acts.gajiForm = () => {
    modal('Gaji pokok per bulan', html`<form data-form="saveGaji"><p class="muted small">Dipakai untuk menghitung total yang Anda bayarkan ke tiap orang (gaji + bonus).</p>
      ${S.bonus.items.map((x) => field(x.nama + ' (@' + x.username + ')', html`<input type="number" name="g_${x.username}" min="0" step="50000" value="${x.gaji_pokok || 0}">`))}
      <button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveGaji = async (form) => {
    const fd = new FormData(form), gaji = {};
    S.bonus.items.forEach((x) => { gaji[x.username] = Number(fd.get('g_' + x.username)) || 0; });
    const r = await api('saveGajiBonus', { gaji }, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); CL.bonusRender(); }
  };
})();
