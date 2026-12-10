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
    S.lap = S.lap || { bulan: bulanIni() };
    mount(view(), html`<div class="page-head"><h1>Laporan & BEP</h1>${monthInput('lapBulan', S.lap.bulan)}</div>${skel(4)}`);
    const r = await api('getLaporan', { bulan: S.lap.bulan }); if (!here('laporan')) return;
    if (!r.success) return mount(view(), errBox(r.message));
    const d = r.data; S.lapData = d;
    const pct = (v) => (v === null || v === undefined ? '–' : v + '%');
    mount(view(), html`<div class="page-head"><h1>Laporan & BEP</h1><div class="row">${monthInput('lapBulan', S.lap.bulan)}<button class="btn btn-ghost btn-sm" data-act="lapCsv">${icon('upload')} CSV</button><button class="btn btn-ghost btn-sm" data-act="lapPrint">${icon('print')} Cetak</button></div></div>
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
})();
