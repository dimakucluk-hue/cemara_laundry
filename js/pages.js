// ============================================================================
// pages.js — semua halaman: dashboard, kasir (POS), order, pelanggan, shift,
//            layanan, karyawan, pengguna, pengaturan
// ============================================================================
(function () {
  'use strict';
  const CL = window.CL, S = CL.S, P = CL.pages;
  const { $, $$, html, raw, rp, rpC, num, tgl, tglD, tglPendek, icon, api, toast, ok, modal, closeModal, mount, withBusy } = CL;

  const view = () => document.getElementById('view');
  const role = () => S.boot.user.role;
  const isSpv = () => role() !== 'kasir';
  const isOwner = () => role() === 'owner';
  const skel = (n) => raw('<div class="stack">' + '<div class="skeleton"></div>'.repeat(n || 3) + '</div>');
  const errBox = (msg) => html`<div class="card empty"><b>Gagal memuat</b>${msg || ''}<div class="mt"><button class="btn btn-primary" data-act="reload">Coba lagi</button></div></div>`;
  const field = (label, inner, cls) => html`<label class="field ${cls || ''}"><span>${label}</span>${inner}</label>`;
  const opts = (list, sel) => list.map((o) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return html`<option value="${v}" ${String(v) === String(sel) ? 'selected' : ''}>${l}</option>`; });
  const setPath = (obj, path, v) => { const k = path.split('.'); let o = obj; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = v; };
  const TIPE = ['Kiloan Di Tempat', 'Kiloan Antar-Jemput', 'Self Service'];
  const STATUS_BADGE = { Diterima: 'gray', Dicuci: 'blue', Dikeringkan: 'blue', Disetrika: 'blue', Siap: 'ok', Diantar: 'warn', Selesai: 'ok', Batal: 'danger' };
  const badgeOrder = (t) => html`<span class="badge ${t.batal ? 'danger' : STATUS_BADGE[t.status_order] || 'gray'}">${t.batal ? 'Batal' : t.status_order}</span>`;
  const badgeBayar = (t) => html`<span class="badge ${t.status_bayar === 'Lunas' ? 'ok' : t.status_bayar === 'DP' ? 'warn' : 'danger'}">${t.status_bayar}</span>`;
  const badgeTipe = (t) => html`<span class="badge ${t === 'Self Service' ? 'blue' : ''}">${t}</span>`;
  const telat = (t) => t.estimasi_selesai && !t.batal && ['Siap', 'Diantar', 'Selesai'].indexOf(t.status_order) < 0 && Date.parse(t.estimasi_selesai) < Date.now();
  const durasiLabel = (j) => (!j ? '' : j >= 24 ? j / 24 + ' hari' : j + ' jam');

  // ==========================================================================
  // DASHBOARD
  // ==========================================================================
  const COLORS = { 'Kiloan Di Tempat': '#2E9E3E', 'Kiloan Antar-Jemput': '#0B5D2A', 'Self Service': '#1565D8' };

  function svgBars(seri) {
    const Wd = 700, Ht = 260, pl = 46, pb = 30, pt = 14, pr = 8, n = seri.length;
    const max = Math.max(1, ...seri.map((s) => s.omzet)), bw = (Wd - pl - pr) / n;
    const grid = [0, 0.25, 0.5, 0.75, 1].map((p) => { const y = pt + (Ht - pt - pb) * (1 - p); return `<line x1="${pl}" x2="${Wd - pr}" y1="${y}" y2="${y}" stroke="#DCE8DF"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="#5C7364">${rpC(max * p)}</text>`; }).join('');
    const every = n > 21 ? 5 : n > 12 ? 2 : 1;
    const bars = seri.map((s, i) => {
      const h = (s.omzet / max) * (Ht - pt - pb), x = pl + i * bw + bw * 0.14, y = Ht - pb - h, last = i === n - 1;
      const lbl = i % every === 0 || last ? `<text x="${x + bw * 0.36}" y="${Ht - 10}" text-anchor="middle" font-size="11" fill="#5C7364">${CL.esc(tglPendek(s.tanggal))}</text>` : '';
      return `<g class="b" data-i="${i}" tabindex="0"><rect x="${x}" y="${y}" width="${bw * 0.72}" height="${Math.max(2, h)}" rx="5" fill="${last ? '#1565D8' : '#2E9E3E'}"/><title>${CL.esc(tglPendek(s.tanggal))}: ${CL.esc(rp(s.omzet))} (${s.trx} transaksi)</title><rect x="${pl + i * bw}" y="${pt}" width="${bw}" height="${Ht - pt - pb}" fill="transparent"/></g>${lbl}`;
    }).join('');
    return raw(`<svg class="svgchart" viewBox="0 0 ${Wd} ${Ht}" width="100%" role="img" aria-label="Grafik batang omzet harian">${grid}${bars}</svg>`);
  }
  function svgDonut(komp, sel) {
    const tot = komp.reduce((a, k) => a + k.omzet, 0), R = 54, C = 2 * Math.PI * R;
    let off = 0;
    const segs = tot > 0 ? komp.map((k, i) => { const len = (k.omzet / tot) * C; const el = `<circle data-seg="${i}" cx="70" cy="70" r="${R}" fill="none" stroke="${COLORS[k.tipe]}" stroke-width="${sel === i ? 26 : 20}" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)" style="cursor:pointer;transition:stroke-width .15s"/>`; off += len; return el; }).join('') : `<circle cx="70" cy="70" r="${R}" fill="none" stroke="#E6F4EA" stroke-width="20"/>`;
    const k = sel != null ? komp[sel] : null;
    const center = k ? `<text x="70" y="64" text-anchor="middle" font-size="11" font-weight="800" fill="#12301D">${CL.esc(k.tipe.replace('Kiloan ', ''))}</text><text x="70" y="82" text-anchor="middle" font-size="12" font-weight="800" fill="#0B5D2A">${tot ? Math.round((k.omzet / tot) * 100) : 0}%</text>` : `<text x="70" y="66" text-anchor="middle" font-size="11" fill="#5C7364">Total</text><text x="70" y="84" text-anchor="middle" font-size="13" font-weight="800" fill="#0B5D2A">${CL.esc(rpC(tot))}</text>`;
    return raw(`<svg viewBox="0 0 140 140" width="150" height="150" role="img" aria-label="Komposisi omzet per tipe order">${segs}${center}</svg>`);
  }

  async function drawChart() {
    const box = $('#chartBox'); if (!box || !S.dash) return;
    if (S.chart3d) { S.chart3d.destroy(); S.chart3d = null; }
    const cap = $('#chartCap');
    const seri = S.dash.seri, best = seri.reduce((a, s) => (s.omzet > a.omzet ? s : a), seri[0]), total = seri.reduce((a, s) => a + s.omzet, 0);
    if (cap) cap.textContent = best.omzet > 0 ? `Hari terbaik: ${tglPendek(best.tanggal)} (${rp(best.omzet)}). Rata-rata ${rp(total / seri.length)} per hari.` : 'Belum ada transaksi pada rentang ini.';
    if (S.view3d) {
      try {
        const mod = await import('./chart3d.js');
        if (!$('#chartBox')) return;
        const c = mod.create(box, seri, { rp, tgl: tglPendek });
        if (c) { S.chart3d = c; return; }
      } catch (e) { console.warn('Grafik 3D tidak tersedia, memakai 2D.', e); }
      S.view3d = false; const b = $('[data-act="chartMode"][data-v="3d"]'); if (b) b.classList.remove('on'); const b2 = $('[data-act="chartMode"][data-v="2d"]'); if (b2) b2.classList.add('on');
    }
    mount(box, svgBars(seri));
  }

  // Ringkasan bisnis bulan berjalan, ditulis sebagai kalimat biasa.
  function ringkasBisnis(r) {
    if (!r) return '';
    const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const namaBulan = BLN[Number(r.bulan.slice(5, 7)) - 1] + ' ' + r.bulan.slice(0, 4);
    const kalimat = [];
    if (r.naik_pct !== null && r.naik_pct > 300) kalimat.push(html`Omzet bulan ini <b class="pos">jauh di atas</b> bulan lalu (${rp(r.omzet_lalu)}) — bulan lalu datanya masih sedikit, jadi persentasenya belum berarti.`);
    else if (r.naik_pct !== null) kalimat.push(r.naik_pct >= 0
      ? html`Omzet bulan ini <b class="pos">naik ${num(r.naik_pct)}%</b> dibanding bulan lalu (${rp(r.omzet_lalu)}).`
      : html`Omzet bulan ini <b class="neg">turun ${num(Math.abs(r.naik_pct))}%</b> dibanding bulan lalu (${rp(r.omzet_lalu)}).`);
    else if (r.omzet > 0) kalimat.push(html`Bulan lalu belum ada data pembanding.`);
    if (r.target > 0) kalimat.push(r.rata_harian >= r.target_harian
      ? html`Rata-rata ${rp(r.rata_harian)}/hari — <b class="pos">di atas</b> target harian ${rp(r.target_harian)}.`
      : html`Rata-rata ${rp(r.rata_harian)}/hari, target harian ${rp(r.target_harian)}. Perlu <b>${rp(r.sisa_per_hari)}/hari</b> sampai akhir bulan untuk mengejar.`);
    else kalimat.push(html`Target bulanan belum diisi. <button class="btn btn-sm btn-ghost" data-act="nav" data-v="target">Atur target</button>`);
    if (r.biaya > 0) kalimat.push(html`Dari omzet ${rp(r.omzet)}, biaya tetap ${rp(r.biaya_tetap)} dan biaya tidak tetap ${rp(r.biaya_variabel)}, sisa <b class="${r.laba >= 0 ? 'pos' : 'neg'}">${rp(r.laba)}</b>${r.margin_pct !== null ? ' (' + num(r.margin_pct) + '% dari omzet)' : ''}.`);
    if (r.piutang > 0) kalimat.push(html`Sebanyak ${rp(r.piutang)} dari omzet itu <b>belum diterima uangnya</b>.`);
    return html`<div class="card mb"><div class="row between"><h3 style="margin:0">Ringkasan ${namaBulan}</h3><button class="btn btn-sm btn-ghost" data-act="nav" data-v="laporan">Analisis lengkap ${icon('chev')}</button></div>
      <div class="stat-row mt mb"><div class="stat"><div class="l">Omzet</div><div class="n">${rp(r.omzet)}</div></div>
        <div class="stat"><div class="l">Biaya</div><div class="n">${rp(r.biaya)}</div></div>
        <div class="stat"><div class="l">Sisa (laba kotor)</div><div class="n ${r.laba >= 0 ? '' : 'neg'}">${rp(r.laba)}</div></div>
        <div class="stat"><div class="l">Rata-rata per nota</div><div class="n">${rp(r.rata_nota)}</div></div></div>
      ${r.target > 0 ? html`<div class="bar ${r.capai_pct >= 100 ? '' : 'warn'}"><i style="width:${Math.min(100, r.capai_pct || 0)}%"></i></div>
        <div class="row between small mt mb"><span>${rp(r.omzet)} dari target ${rp(r.target)}</span><b>${num(r.capai_pct)}% · hari ke-${num(r.hari_berjalan)}/${num(r.hari_total)}</b></div>` : ''}
      <ul class="stack" style="padding-left:18px;gap:6px;margin:0">${kalimat.map((k) => html`<li>${k}</li>`)}</ul></div>`;
  }

  // Peringatan operasional: cucian siap lama tak diambil, nota belum lunas, antrean menumpuk.
  function perhatianBox(w) {
    if (!w) return '';
    const kartu = [];
    if (w.siap_lama_n) kartu.push(html`<div class="notice mb"><b>⚠️ ${num(w.siap_lama_n)} cucian sudah siap tapi belum diambil</b> (lebih dari ${num(w.jam_batas)} jam)
      <div class="small mt">${w.siap_lama.slice(0, 4).map((x) => x.nomor_nota + ' — ' + x.pelanggan_nama + ' (' + num(x.jam) + ' jam' + (x.sisa > 0 ? ', sisa ' + CL.rp(x.sisa) : '') + ')').join(' · ')}</div>
      <div class="row mt"><button class="btn btn-sm" data-act="nav" data-v="order">Buka daftar order</button></div></div>`);
    if (w.belum_lunas_n) kartu.push(html`<div class="notice danger mb"><b>⛔ ${num(w.belum_lunas_n)} nota belum lunas — total ${CL.rp(w.belum_lunas_total)}</b>
      <div class="small mt">${w.belum_lunas.slice(0, 4).map((x) => x.nomor_nota + ' — ' + x.pelanggan_nama + ' (' + CL.rp(x.sisa) + ')').join(' · ')}</div>
      <div class="row mt"><button class="btn btn-sm" data-act="nav" data-v="piutang">Buka piutang</button></div></div>`);
    const antri = (w.antre && (Number(w.antre.Diterima) || 0) + (Number(w.antre.Dicuci) || 0) + (Number(w.antre.Dikeringkan) || 0) + (Number(w.antre.Disetrika) || 0)) || 0;
    if (antri >= 10) kartu.push(html`<div class="notice blue mb"><b>ℹ️ ${num(antri)} cucian masih dalam proses</b> — antrean mulai menumpuk, cek pembagian mesin dan tenaga.</div>`);
    return kartu;
  }

  P.dashboard = async function (silent) {
    const v = view();
    if (!silent) mount(v, html`<div class="page-head"><h1>Beranda</h1></div>${skel(3)}`);
    const r = await api('getDashboard', { rentang: S.dashRange || 14 });
    if (S.route !== 'dashboard') return;
    if (!r.success) { if (!silent) mount(v, errBox(r.message)); return; }
    const D = (S.dash = r.data), kasir = !isSpv();
    if (S.view3d === undefined) S.view3d = !kasir && window.matchMedia('(min-width: 900px)').matches;
    const pct = D.perubahan_pct;
    const capOmzet = pct === null ? html`<span class="cap">Belum ada pembanding dari kemarin</span>` : pct >= 0 ? html`<span class="cap up">▲ Naik ${num(pct)}% dari kemarin</span>` : html`<span class="cap down">▼ Turun ${num(Math.abs(pct))}% dari kemarin</span>`;
    const sh = S.boot.shift_aktif;
    const q = D.antrean, qTot = Object.values(q).reduce((a, b) => a + b, 0), maxTop = Math.max(1, ...D.terlaris.map((x) => x.omzet));
    const totKomp = D.komposisi.reduce((a, k) => a + k.omzet, 0);
    mount(v, html`
      <div class="page-head"><div><h1>${kasir ? 'Beranda Saya' : 'Beranda'}</h1><div class="muted small">${tglD(new Date())}${kasir ? ' · hanya transaksi Anda hari ini' : ''}</div></div>
        <button class="btn btn-primary" data-act="nav" data-v="kasir">${icon('plus')} Transaksi Baru</button></div>
      ${kasir && !sh ? html`<div class="notice mb">Anda belum membuka shift. <button class="btn btn-sm btn-primary" data-act="nav" data-v="shift">Buka shift</button></div>` : ''}
      ${perhatianBox(D.perhatian)}
      ${ringkasBisnis(D.ringkas)}
      <div class="kpis">
        <div class="kpi"><div class="lbl">${kasir ? 'Omzet saya hari ini' : 'Omzet hari ini'}</div><div class="val">${rp(D.omzet_hari)}</div>${capOmzet}</div>
        <div class="kpi blue"><div class="lbl">Transaksi hari ini</div><div class="val">${D.trx_hari}</div><span class="cap">${num(D.kg_hari)} kg cucian kiloan</span></div>
        <div class="kpi"><div class="lbl">Uang masuk hari ini</div><div class="val">${rp(D.kas_masuk_hari)}</div><span class="cap">Pembayaran yang sudah diterima</span></div>
        ${!kasir ? html`
          <div class="kpi amber"><div class="lbl">Belum dibayar pelanggan</div><div class="val">${rp(D.piutang)}</div><span class="cap">Piutang dari semua order aktif</span></div>
          <div class="kpi blue"><div class="lbl">Omzet bulan ini</div><div class="val">${rp(D.omzet_bulan)}</div><span class="cap">${D.trx_bulan} transaksi</span></div>
          <button class="kpi ${D.tidur > 0 ? 'red' : ''}" style="border:0;text-align:left;cursor:pointer" data-act="goTidur"><div class="lbl">Pelanggan perlu dihubungi</div><div class="val">${D.tidur}</div><span class="cap">${D.tidur > 0 ? 'Sudah lama tidak cuci — ketuk untuk lihat' : 'Semua pelanggan aktif 👍'}</span></button>` : ''}
      </div>
      <div class="dash-grid">
        <div class="stack">
          ${!kasir ? html`<div class="card">
            <div class="card-head"><h3>Omzet ${D.rentang} hari terakhir</h3>
              <div class="row">
                <select data-act="chartRange" aria-label="Rentang hari" style="width:auto;min-height:36px;padding:4px 10px">${opts([[7, '7 hari'], [14, '14 hari'], [30, '30 hari']], D.rentang)}</select>
                <div class="seg" style="padding:3px"><button data-act="chartMode" data-v="3d" class="${S.view3d ? 'on' : ''}">3D</button><button data-act="chartMode" data-v="2d" class="${S.view3d ? '' : 'on'}">2D</button></div>
              </div></div>
            <div id="chartBox" class="chart-box" style="height:300px"></div>
            <div class="chart-hint" id="chartCap"></div>
            <div class="chart-hint">${S.view3d ? 'Geser untuk memutar · ketuk batang untuk melihat detail.' : 'Arahkan atau ketuk batang untuk melihat detail.'} Batang biru = hari ini.</div>
          </div>` : ''}
          <div class="card"><div class="card-head"><h3>Antrean cucian</h3><span class="badge ${D.terlambat > 0 ? 'danger' : 'ok'}">${D.terlambat > 0 ? D.terlambat + ' terlambat' : 'Tepat waktu'}</span></div>
            ${qTot === 0 ? html`<div class="empty" style="padding:14px"><b>Tidak ada cucian dalam proses</b>Semua order sudah selesai.</div>` : html`<div class="queue">${Object.keys(q).map((k) => html`<div class="q" data-act="goOrder" data-v="${k}"><b>${q[k]}</b><span>${k}</span></div>`)}</div>`}
          </div>
        </div>
        <div class="stack">
          <div class="card"><div class="card-head"><h3>Komposisi omzet</h3></div>
            <div class="donut-wrap"><div id="donut">${svgDonut(D.komposisi, null)}</div>
              <div class="legend">${D.komposisi.map((k, i) => html`<div class="it" data-seg="${i}"><i style="background:${COLORS[k.tipe]}"></i><span>${k.tipe}<br><small class="muted">${rp(k.omzet)} · ${totKomp ? Math.round((k.omzet / totKomp) * 100) : 0}%</small></span></div>`)}</div></div>
            <div class="chart-hint">Arahkan/ketuk irisan untuk detail. Periode ${D.rentang} hari.</div></div>
          <div class="card"><div class="card-head"><h3>Layanan terlaris</h3></div>
            ${D.terlaris.length === 0 ? html`<div class="empty" style="padding:14px">Belum ada data.</div>` : html`<div class="bar-list">${D.terlaris.map((x) => html`<div class="item"><div class="top"><span>${x.nama}</span><span>${rp(x.omzet)}</span></div><div class="bar"><i style="width:${Math.max(4, (x.omzet / maxTop) * 100)}%"></i></div></div>`)}</div>`}</div>
        </div>
      </div>`);
    S.donutKomp = D.komposisi;
    if (!kasir) drawChart();
  };

  CL.acts.chartRange = (el) => { S.dashRange = Number(el.value); P.dashboard(); };
  CL.acts.chartMode = (el) => { S.view3d = el.dataset.v === '3d'; $$('[data-act="chartMode"]').forEach((b) => b.classList.toggle('on', b === el)); drawChart(); };
  CL.acts.goTidur = () => { S.pel = { tab: 'tidur', q: '' }; CL.go('pelanggan'); };
  CL.acts.goOrder = (el) => { S.ord = { f: 'aktif', q: '', status: el.dataset.v }; CL.go('order'); };
  function donutHover(i) {
    const d = $('#donut'); if (!d || !S.donutKomp) return;
    mount(d, svgDonut(S.donutKomp, i));
    $$('.legend .it').forEach((x) => x.classList.toggle('on', Number(x.dataset.seg) === i));
  }
  CL.onHover = (e) => { const s = e.target.closest('[data-seg]'); if (s && S.route === 'dashboard') donutHover(Number(s.dataset.seg)); };
  CL.acts.seg = (el) => donutHover(Number(el.dataset.seg));
  document.addEventListener('click', (e) => { const g = e.target.closest('g.b'); if (g && S.dash) { const s = S.dash.seri[Number(g.dataset.i)]; const c = $('#chartCap'); if (c && s) c.textContent = `${tglPendek(s.tanggal)}: ${rp(s.omzet)} dari ${s.trx} transaksi.`; } });

  // ==========================================================================
  // KASIR / POS
  // ==========================================================================
  const posNew = (tipe) => ({ tipe: tipe || 'Kiloan Di Tempat', pel: null, baru: false, np: { nama: '', hp: '', alamat: '' }, q: '', hasil: [], items: [], jarak: '', alamat: '', kurir: '', jadwal: '', ongkirManual: '', diskon: '', catatan: '', tanpaSetrika: false, mesin: [], berat: '', metode: 'Tunai', mode: 'lunas', promo: null, kupon: '', kuponInfo: null, hadiahId: '', hadiahNama: '', custom: '', diterima: '', rid: null });
  const layananById = (id) => S.boot.layanan.find((l) => l.layanan_id === id);

  function posCalc() {
    const p = S.pos, lines = [], notes = [];
    let sub = 0, berat = 0;
    p.items.forEach((it) => {
      const l = layananById(it.layanan_id); if (!l) return;
      let q = parseFloat(it.qty); if (!(q > 0)) q = 0;
      if (l.satuan === 'kg') {
        q = Math.round(q * 10) / 10;
        if (Number(l.min_kg) > 0 && q > 0 && q < Number(l.min_kg)) { notes.push(`${l.nama}: minimal ${l.min_kg} kg, ditagih ${l.min_kg} kg`); q = Number(l.min_kg); }
        berat += q;
      } else q = Math.round(q);
      const s = Math.round(q * Number(l.harga)); sub += s; lines.push({ l, q, s });
    });
    let ongkir = 0, ongkirNote = '';
    if (p.tipe === 'Kiloan Antar-Jemput') {
      const j = parseFloat(p.jarak);
      if (p.jarak === '' || isNaN(j)) ongkirNote = 'Isi jarak untuk menghitung ongkir.';
      else { const h = CL.hitungOngkir(j); ongkir = h.tarif; ongkirNote = `Jarak ${num(j)} km (${CL.labelOngkir(h.i)}) → ${h.tarif > 0 ? 'ongkir ' + rp(h.tarif) : 'GRATIS ongkir'}`; }
      if (isSpv() && p.ongkirManual !== '') { ongkir = Math.max(0, Number(p.ongkirManual) || 0); ongkirNote += ' · diubah manual'; }
    }
    const diskon = Math.min(sub, Math.max(0, Math.round(Number(p.diskon) || 0)));
    const total = sub + ongkir - diskon;
    if (p.tipe === 'Self Service') { const b = parseFloat(p.berat); if (b > 0) berat = Math.round(b * 10) / 10; }
    const selfWajib = p.tipe === 'Self Service' && !lines.some((x) => x.l.butuh_proses === true);
    const mode = selfWajib ? 'lunas' : p.mode;
    let bayar = 0;
    if (mode === 'lunas') bayar = total; else if (mode === 'dp') bayar = Math.min(total, Math.ceil(total / 2 / 1000) * 1000);
    else if (mode === 'custom') bayar = Math.min(total, Math.max(0, parseInt(p.custom, 10) || 0));
    return { lines, sub, berat, ongkir, ongkirNote, diskon, total, bayar, sisa: total - bayar, notes, selfWajib, mode };
  }

  P.kasir = function () {
    if (!S.pos) S.pos = posNew();
    mount(view(), html`
      <div class="page-head"><h1>Kasir</h1><button class="btn btn-ghost btn-sm" data-act="posReset">Kosongkan</button></div>
      <div id="posShiftWarn"></div>
      <div class="pos">
        <div class="stack">
          <div class="card"><div id="posTipe"></div></div>
          <div class="card" id="posPel"></div>
          <div class="card" id="posPromo"></div>
          <div class="card" id="posCat"></div>
          <div class="card" id="posMesin"></div>
          <div class="card" id="posAJ" hidden></div>
        </div>
        <div class="pos-side stack">
          <div class="card" id="posCart"></div>
          <div class="card" id="posPay"></div>
        </div>
      </div>
      <div class="sticky-pay" id="posBar"></div>`);
    posAll();
  };
  function posAll() { posShiftWarn(); posTipe(); posPelRender(); posPromoRender(); posCat(); posMesinRender(); posAJ(); posCart(); posPay(); posRefresh(); muatMesin(); }

  // ==========================================================================
  // PILIH MESIN LANGSUNG DI LAYAR KASIR
  // Alur nyata: cucian ditimbang -> berat dicatat -> kalau lebih dari kapasitas
  // satu mesin, kasir memilih dua mesin -> setelah selesai dipindah ke pengering.
  // ==========================================================================
  const JENIS_LBL = { Cuci: 'Mesin cuci', Kering: 'Pengering', Setrika: 'Setrika', Lainnya: 'Lainnya' };
  const mesinList = (jenis) => (S.mesinAll || []).filter((m) => m.jenis === jenis);
  const mesinBebas = (jenis) => mesinList(jenis).filter((m) => m.aktif === true && !m.sedang_dipakai);
  const kapasitas = (jenis) => { const l = mesinList(jenis); return l.length ? Math.max.apply(null, l.map((m) => Number(m.kapasitas_kg) || 0).concat([1])) : (jenis === 'Kering' ? 10 : 8); };
  const butuhMesin = (berat, jenis) => Math.max(1, Math.ceil((Number(berat) || 0) / Math.max(1, kapasitas(jenis))));
  // Self service dijual per mesin, jatahnya dihitung dari timbangan:
  // sampai 8 kg = 1 mesin, lebih dari itu bertambah satu tiap kelipatan.
  const kapSelf = () => Math.max(1, Number(CL.cfg('JATAH_KG_PER_MESIN', 8)) || 8);
  const jatahSelf = (berat) => Math.max(1, Math.ceil((Number(berat) || 0) / kapSelf()));
  // Aturannya sama untuk semua jenis order: sampai 8 kg satu mesin, lebih dari
  // itu bertambah satu mesin tiap kelipatan.
  const perluMesin = () => { const c = posCalc(); return c.berat > 0 ? jatahSelf(c.berat) : 0; };

  async function muatMesin(paksa) {
    if (S.mesinLoading) return;
    if (!paksa && S.mesinAt && Date.now() - S.mesinAt < 20000) return;
    S.mesinLoading = true;
    const r = await api('listMesin', {});
    S.mesinLoading = false;
    S.mesinErr = r.success ? '' : (r.message || 'Daftar mesin gagal dimuat.');
    if (r.success) { S.mesinAll = r.data.items; S.mesinAt = Date.now(); }
    if (S.route === 'kasir') posMesinRender();
  }
  // Segarkan berkala hanya selama layar kasir terbuka dan tab sedang dilihat,
  // supaya status mesin tidak basi tanpa memboroskan kuota eksekusi.
  setInterval(() => { if (S.route === 'kasir' && document.visibilityState === 'visible' && document.getElementById('posMesin')) muatMesin(true); }, 60000);

  function mesinChip(m, dipilih, act) {
    const dipakai = !!m.sedang_dipakai, mati = m.aktif !== true;
    const kelas = 'msn-chip' + (dipilih ? ' on' : '') + (dipakai ? ' busy' : '') + (mati ? ' off' : '');
    const info = mati ? 'Nonaktif' : dipakai ? (m.nota || 'dipakai') + ' · ' + num(m.menit_jalan) + ' mnt' : 'Kosong';
    return html`<button type="button" class="${kelas}" ${act && !dipakai && !mati ? raw('data-act="' + act + '" data-id="' + CL.esc(m.mesin_id) + '"') : 'disabled'}
      title="${(m.nama || m.kode) + (m.kapasitas_kg ? ' · maks ' + m.kapasitas_kg + ' kg' : '')}">
      <span class="k">${m.kode}</span><span class="s">${info}</span>${m.kapasitas_kg ? html`<span class="c">maks ${num(m.kapasitas_kg)} kg</span>` : ''}</button>`;
  }
  function posMesinRender() {
    const el = $('#posMesin'); if (!el) return;
    const p = S.pos;
    if (!S.mesinAll) {
      return mount(el, html`<div class="card-head"><h3>Mesin cuci & pengering</h3>
          <button class="btn btn-sm btn-ghost" data-act="posMesinSegar">Muat ulang</button></div>
        ${S.mesinErr ? html`<div class="notice small">Daftar mesin belum bisa dimuat: ${S.mesinErr}<div class="muted small mt">Kalau tulisannya "aksi tidak dikenal", berarti Apps Script-nya belum di-<i>deploy</i> versi baru.</div></div>` : skel(1)}`);
    }
    const cuci = mesinList('Cuci'), kering = mesinList('Kering');
    if (!cuci.length && !kering.length) {
      return mount(el, html`<div class="card-head"><h3>Mesin cuci & pengering</h3>
          <button class="btn btn-sm btn-ghost" data-act="posMesinSegar">Muat ulang</button></div>
        <div class="notice small">Belum ada mesin terdaftar. Buka menu <b>Mesin</b> lalu tambahkan W1–W4 dan D1–D4, atau jalankan <code>setupAppEnvironment</code> sekali di Apps Script.</div>`);
    }
    const self = p.tipe === 'Self Service';
    const berat = posCalc().berat, perlu = perluMesin(), bebas = mesinBebas('Cuci').length;
    const bisa = mesinBebas('Cuci').concat(self ? mesinBebas('Kering') : []);
    p.mesin = p.mesin.filter((id) => bisa.some((m) => m.mesin_id === id));
    const dipilihCuci = p.mesin.filter((id) => (S.mesinAll.find((m) => m.mesin_id === id) || {}).jenis === 'Cuci').length;
    mount(el, html`<div class="card-head"><h3>Mesin cuci & pengering</h3>
        <button class="btn btn-sm btn-ghost" data-act="posMesinSegar">Segarkan</button></div>
      ${berat > 0 ? html`<div class="notice ${dipilihCuci >= perlu ? 'blue' : ''} mb small">Timbangan <b>${num(berat)} kg</b>, jatah ${num(kapSelf())} kg per mesin →
        butuh <b>${perlu} mesin cuci</b>. Dipilih ${dipilihCuci} mesin cuci${self && p.mesin.length > dipilihCuci ? ' + ' + (p.mesin.length - dipilihCuci) + ' pengering' : ''}.${bebas < perlu ? ' Mesin kosong hanya ' + bebas + ' — tunggu atau bagi jadi dua nota.' : ''}</div>`
        : html`<div class="muted small mb">${self ? 'Timbang cucian pelanggan dan isi kolom Timbangan di keranjang — jatah mesinnya dihitung sendiri.' : 'Timbang dulu dan isi jumlah kg di keranjang, nanti jumlah mesin yang dibutuhkan dihitung sendiri.'}</div>`}
      <div class="muted small" style="font-weight:800;margin:4px 0">Mesin cuci — ketuk untuk memilih</div>
      <div class="msn-grid">${cuci.map((m) => mesinChip(m, p.mesin.indexOf(m.mesin_id) >= 0, 'posMesinPilih'))}</div>
      ${p.mesin.length ? html`<div class="notice ok small mt">Akan dijalankan saat transaksi disimpan: <b>${p.mesin.map((id) => (S.mesinAll.find((m) => m.mesin_id === id) || {}).kode).join(' + ')}</b>
        <button class="btn btn-sm btn-ghost" data-act="posMesinKosong">Batal pilih</button></div>` : ''}
      <div class="muted small" style="font-weight:800;margin:10px 0 4px">Pengering — ${self ? 'ketuk kalau pelanggan sekalian mengeringkan' : 'dipilih nanti setelah cucian selesai dicuci'}</div>
      <div class="msn-grid">${kering.map((m) => mesinChip(m, p.mesin.indexOf(m.mesin_id) >= 0, self ? 'posMesinPilih' : ''))}</div>
      <div class="muted small mt">${self ? 'Pengering yang dipilih langsung ikut jalan saat transaksi disimpan.' : 'Kalau semua pengering terpakai, cucian bisa menunggu — status nota tetap "Dicuci" sampai Anda memindahkannya.'}</div>`);
  }
  // Timbangan diubah -> jumlah "mesin" di keranjang ikut disesuaikan.
  function selfSesuaikanMesin() {
    const p = S.pos; if (p.tipe !== 'Self Service') return;
    const berat = parseFloat(p.berat);
    if (!(berat > 0)) return;
    const jatah = jatahSelf(berat);
    let diubah = false;
    p.items.forEach((it) => {
      const l = layananById(it.layanan_id);
      if (l && l.satuan === 'mesin' && Number(it.qty) !== jatah) { it.qty = String(jatah); diubah = true; }
    });
    if (diubah) posLines();
    if (p.mesin.length > jatah * 2) p.mesin = p.mesin.slice(0, jatah * 2);
  }
  function posJatahInfo() {
    const el = $('#posJatah'); if (!el) return;
    const p = S.pos, berat = parseFloat(p.berat), kap = kapSelf();
    if (!(berat > 0)) return mount(el, html`Sampai ${num(kap)} kg dapat 1 mesin. Lebih dari itu, tiap kelipatan ${num(kap)} kg menambah 1 mesin.`);
    const jatah = jatahSelf(berat);
    mount(el, html`<b class="ok-text">${num(berat)} kg → jatah ${jatah} mesin</b> (${num(kap)} kg per mesin).
      ${jatah > 1 ? html`Jumlah mesin di keranjang sudah disesuaikan menjadi ${jatah}.` : ''}
      ${berat > kap * jatah - kap && jatah > 1 ? '' : ''}`);
  }

  CL.acts.posMesinSegar = async (btn) => { await withBusy(btn, async () => { await muatMesin(true); }); };
  CL.acts.posMesinKosong = () => { S.pos.mesin = []; posMesinRender(); };
  CL.acts.posMesinPilih = (el) => {
    const p = S.pos, id = el.dataset.id, i = p.mesin.indexOf(id);
    if (i >= 0) p.mesin.splice(i, 1);
    else {
      const jenis = (S.mesinAll.find((m) => m.mesin_id === id) || {}).jenis;
      const berat = posCalc().berat, perlu = perluMesin();
      const dipilihJenis = p.mesin.filter((x) => (S.mesinAll.find((m) => m.mesin_id === x) || {}).jenis === jenis).length;
      if (berat > 0 && perlu > 0 && dipilihJenis >= perlu
        && !confirm('Berat ' + num(berat) + ' kg sebenarnya cukup dengan ' + perlu + ' ' + (jenis === 'Kering' ? 'pengering' : 'mesin cuci') + '. Tetap tambah satu lagi?')) return;
      p.mesin.push(id);
    }
    posMesinRender();
  };
  function posShiftWarn() {
    const el = $('#posShiftWarn'); if (!el) return;
    mount(el, role() === 'kasir' && !S.boot.shift_aktif ? html`<div class="notice mb">⚠️ Shift belum dibuka — transaksi tidak bisa disimpan. <button class="btn btn-sm btn-primary" data-act="nav" data-v="shift">Buka shift sekarang</button></div>` : '');
  }
  function posTipe() {
    mount($('#posTipe'), html`<div class="seg">${TIPE.map((t) => html`<button data-act="posTipe" data-v="${t}" class="${S.pos.tipe === t ? 'on' : ''}">${t.replace('Kiloan ', 'Kiloan ')}</button>`)}</div>
      <div class="muted small mt">${{ 'Kiloan Di Tempat': 'Pelanggan datang & mengambil sendiri. Minimal 3 kg.', 'Kiloan Antar-Jemput': 'Dijemput & diantar kurir. Minimal 5 kg. Gratis ongkir di bawah 2 km.', 'Self Service': 'Pelanggan mencuci sendiri (1 mesin maks 8 kg). Dibayar di muka.' }[S.pos.tipe]}</div>`);
  }
  function posPelRender() {
    const p = S.pos, el = $('#posPel');
    const head = html`<div class="card-head"><h3>Pelanggan</h3>${p.tipe === 'Self Service' ? html`<span class="badge gray">boleh dikosongkan</span>` : ''}</div>`;
    if (p.pel) return mount(el, html`${head}<div class="sel-chip"><div><b>${p.pel.nama}</b><div class="muted small">${p.pel.hp || 'tanpa HP'}${p.pel.alamat ? ' · ' + p.pel.alamat : ''}</div></div><button class="btn btn-sm btn-ghost" data-act="posPelClear">Ganti</button></div>`);
    if (p.baru) return mount(el, html`${head}
      <div class="grid2">${field('Nama', html`<input type="text" data-bind="pos.np.nama" value="${p.np.nama}" placeholder="Nama pelanggan" autocomplete="off">`)}${field('No. HP / WhatsApp', html`<input type="tel" inputmode="tel" data-bind="pos.np.hp" value="${p.np.hp}" placeholder="08xxxxxxxxxx" autocomplete="off">`)}</div>
      ${field('Alamat (opsional)', html`<input type="text" data-bind="pos.np.alamat" value="${p.np.alamat}" placeholder="Untuk antar-jemput">`)}
      <button class="btn btn-ghost btn-sm" data-act="posPelBatal">← Cari pelanggan lama</button>`);
    mount(el, html`${head}
      <input type="search" id="posQ" data-bind="pos.q" value="${p.q}" placeholder="Cari nama atau nomor HP…" autocomplete="off">
      <div id="posPelRes"></div>
      <div class="row mt wrap"><button class="btn btn-sm btn-primary" data-act="posPelBaru">${icon('plus')} Pelanggan baru</button>${p.tipe === 'Self Service' ? html`<span class="muted small">atau lanjut tanpa nama (pelanggan umum)</span>` : ''}</div>`);
    posPelRes();
  }
  function posPelRes() {
    const el = $('#posPelRes'); if (!el) return; const p = S.pos;
    if (p.q.trim().length < 2) return mount(el, '');
    mount(el, p.hasil.length ? html`<div class="pick-list">${p.hasil.map((x, i) => html`<button data-act="posPelPilih" data-i="${i}"><span><b>${x.nama}</b><br><small class="muted">${x.hp || '-'}</small></span><span class="muted small">${x.total_transaksi || 0}× cuci</span></button>`)}</div>` : html`<div class="muted small mt">Tidak ketemu. Tambahkan sebagai pelanggan baru.</div>`);
  }
  const searchPel = CL.debounce(async () => {
    const p = S.pos; const q = p.q.trim(); if (q.length < 2) { posPelRes(); return; }
    const r = await api('listPelanggan', { q, limit: 8 });
    if (S.pos.q.trim() === q && r.success) { S.pos.hasil = r.data; posPelRes(); }
  }, 300);
  function posCat() {
    const p = S.pos, all = S.boot.layanan.filter((l) => l.aktif === true);
    const grp = [[p.tipe, all.filter((l) => l.kategori === p.tipe)], ['Perlengkapan', all.filter((l) => l.kategori === 'Perlengkapan')]];
    mount($('#posCat'), html`<div class="card-head"><h3>Pilih layanan</h3></div>
      ${grp.map(([nm, ls]) => ls.length ? html`<div class="muted small mb" style="font-weight:800;margin-top:6px">${nm === p.tipe ? nm : 'Perlengkapan (tambahan)'}</div>
        <div class="svc-grid">${ls.map((l) => html`<button class="svc ${p.items.some((i) => i.layanan_id === l.layanan_id) ? 'in' : ''}" data-act="posAdd" data-id="${l.layanan_id}">
          <span class="nm">${l.nama}</span><span class="price ${l.kategori === 'Self Service' ? 'blue' : ''}">${rp(l.harga)}${l.satuan === 'kg' ? '/kg' : ''}</span>
          <span class="meta">${[l.satuan !== 'kg' ? 'per ' + l.satuan : '', Number(l.min_kg) > 0 ? 'min ' + l.min_kg + ' kg' : '', durasiLabel(Number(l.durasi_jam))].filter(Boolean).join(' · ')}</span></button>`)}</div>` : '')}`);
  }
  function posAJ() {
    const p = S.pos, el = $('#posAJ'); el.hidden = p.tipe !== 'Kiloan Antar-Jemput';
    if (el.hidden) return mount(el, '');
    mount(el, html`<div class="card-head"><h3>Antar-jemput</h3></div>
      <div class="grid2">${field('Jarak (km)', html`<input type="number" inputmode="decimal" step="0.1" min="0" data-bind="pos.jarak" value="${p.jarak}" placeholder="mis. 2.5">`)}
      ${field('Kurir', html`<select data-bind="pos.kurir"><option value="">Belum ditentukan</option>${opts(S.boot.kurir.map((k) => [k.karyawan_id, k.nama + (k.jabatan ? ' (' + k.jabatan + ')' : '')]), p.kurir)}</select>`)}</div>
      ${field('Alamat jemput / antar', html`<input type="text" data-bind="pos.alamat" value="${p.alamat}" placeholder="Alamat lengkap">`)}
      ${field('Jadwal jemput (opsional)', html`<input type="datetime-local" data-bind="pos.jadwal" value="${p.jadwal}">`)}
      ${isSpv() ? field('Ongkir manual (opsional, Supervisor/Owner)', html`<input type="number" inputmode="numeric" min="0" data-bind="pos.ongkirManual" value="${p.ongkirManual}" placeholder="kosongkan = otomatis">`) : ''}
      <div class="notice blue" id="posOngkirNote"></div>`);
  }
  function posCart() {
    const p = S.pos;
    mount($('#posCart'), html`<div class="card-head"><h3>Keranjang</h3><span class="badge" id="posCount"></span></div>
      <div id="posLines"></div>
      ${p.tipe === 'Self Service' ? html`<div class="timbang-box">
        ${field('Timbangan cucian (kg)', html`<input type="number" inputmode="decimal" min="0" step="0.1" data-bind="pos.berat" value="${p.berat}" placeholder="mis. 12">`)}
        <div id="posJatah" class="muted small"></div></div>` : ''}
      ${isSpv() ? field('Diskon (Rp) — Supervisor/Owner', html`<input type="number" inputmode="numeric" min="0" data-bind="pos.diskon" value="${p.diskon}" placeholder="0">`) : ''}
      ${CL.alurTipe(p.tipe).indexOf('Disetrika') >= 0 ? html`<label class="check"><input type="checkbox" data-bind="pos.tanpaSetrika" ${p.tanpaSetrika ? 'checked' : ''}> Tanpa setrika (lipat saja)</label>` : ''}
      ${field('Catatan (opsional)', html`<input type="text" data-bind="pos.catatan" value="${p.catatan}" placeholder="mis. noda di kemeja putih, pisahkan warna">`)}
      <div id="posTotals"></div>`);
    posLines();
  }
  function posLines() {
    const p = S.pos, c = posCalc();
    mount($('#posLines'), p.items.length ? html`${p.items.map((it, i) => { const l = layananById(it.layanan_id); if (!l) return ''; const line = c.lines.find((x) => x.l === l);
      return html`<div class="cart-line"><div><div class="nm">${l.nama}</div><div class="muted small">${rp(l.harga)} / ${l.satuan}</div></div>
        <div class="sub" data-sub="${i}">${rp(line ? line.s : 0)}</div>
        <div class="qty"><button data-act="posQty" data-i="${i}" data-d="-1" aria-label="Kurangi">−</button><input type="number" inputmode="decimal" min="0" step="${l.satuan === 'kg' ? '0.1' : '1'}" data-bind="pos.items.${i}.qty" value="${it.qty}" aria-label="Jumlah ${l.nama}"><button data-act="posQty" data-i="${i}" data-d="1" aria-label="Tambah">+</button><span class="muted small">${l.satuan}</span></div>
        <button class="btn btn-sm btn-danger" data-act="posDel" data-i="${i}" style="justify-self:end">Hapus</button></div>`; })}` : html`<div class="empty" style="padding:18px"><b>Keranjang kosong</b>Ketuk layanan di sebelah untuk menambah.</div>`);
  }
  const depositSaldo = () => { const d = S.pos.promo; if (!d || !d.kontrak) return 0; const k = d.kontrak.filter((x) => x.jenis === 'Deposit')[0]; return k ? Number(k.saldo) || 0 : 0; };
  function posPay() {
    const p = S.pos, c = posCalc();
    const modes = [['lunas', 'Lunas'], ['dp', 'DP 50%'], ['nanti', 'Bayar nanti'], ['custom', 'Sebagian']];
    mount($('#posPay'), html`<div class="card-head"><h3>Pembayaran</h3></div>
      ${c.selfWajib ? html`<div class="notice blue mb">Self service dibayar lunas di muka.</div>` : html`<div class="seg mb" style="flex-wrap:wrap">${modes.map(([v, l]) => html`<button data-act="posMode" data-v="${v}" class="${p.mode === v ? 'on' : ''}">${l}</button>`)}</div>`}
      ${!c.selfWajib && p.mode === 'custom' ? field('Jumlah dibayar sekarang (Rp)', html`<input type="number" inputmode="numeric" min="0" data-bind="pos.custom" value="${p.custom}">`) : ''}
      <div class="muted small" style="font-weight:800;margin-bottom:6px">Metode</div>
      <div class="seg mb blue">${['Tunai', 'QRIS', 'Transfer'].concat(depositSaldo() > 0 ? ['Deposit'] : []).map((m) => html`<button data-act="posMetode" data-v="${m}" class="${p.metode === m ? 'on' : ''}">${m}</button>`)}</div>
      ${p.metode === 'Deposit' ? html`<div class="notice blue mb small">Saldo deposit ${rp(depositSaldo())}. Yang dibayar sekarang dipotong dari saldo.</div>` : ''}
      <div id="posTunai"></div>
      <div id="posPaySum"></div>
      <button class="btn btn-primary btn-lg btn-block mt" data-act="posSubmit" id="posSubmit">Simpan Transaksi</button>`);
  }
  // Perbarui angka tanpa merender ulang input yang sedang diketik
  function posRefresh() {
    const p = S.pos, c = posCalc();
    $$('[data-sub]').forEach((el) => { const line = c.lines[Number(el.dataset.sub)]; el.textContent = rp(line ? line.s : 0); });
    const n = $('#posCount'); if (n) n.textContent = p.items.length + ' item';
    const t = $('#posTotals');
    if (t) mount(t, html`${c.notes.map((x) => html`<div class="notice mb small">⚠️ ${x}</div>`)}
      <div class="sum-row"><span>Subtotal${c.berat > 0 ? ' (' + num(c.berat) + ' kg)' : ''}</span><b>${rp(c.sub)}</b></div>
      ${p.tipe === 'Kiloan Antar-Jemput' ? html`<div class="sum-row"><span>Ongkir</span><b>${c.ongkir > 0 ? rp(c.ongkir) : 'Gratis'}</b></div>` : ''}
      ${c.diskon > 0 ? html`<div class="sum-row"><span>Diskon</span><b>−${rp(c.diskon)}</b></div>` : ''}
      <div class="sum-row total"><span>TOTAL</span><span>${rp(c.total)}</span></div>`);
    const on = $('#posOngkirNote'); if (on) on.textContent = c.ongkirNote;
    const tn = $('#posTunai');
    if (tn && p.metode === 'Tunai' && c.bayar > 0) {
      if (!tn.firstChild) mount(tn, html`${field('Uang diterima (Rp) — opsional, untuk hitung kembalian', html`<input type="number" inputmode="numeric" min="0" data-bind="pos.diterima" value="${p.diterima}" placeholder="mis. 50000">`)}<div id="posKembali"></div>`);
      const dtr = parseInt(p.diterima, 10) || 0, kb = $('#posKembali');
      if (kb) mount(kb, dtr > 0 ? (dtr >= c.bayar ? html`<div class="notice blue mb">Kembalian: <b>${rp(dtr - c.bayar)}</b></div>` : html`<div class="notice danger mb">Uang kurang ${rp(c.bayar - dtr)}</div>`) : '');
    } else if (tn) mount(tn, '');
    const ps = $('#posPaySum');
    if (ps) mount(ps, html`<div class="sum-row"><span>Dibayar sekarang</span><b>${rp(c.bayar)}</b></div><div class="sum-row"><span>Sisa tagihan</span><b style="color:${c.sisa > 0 ? 'var(--danger)' : 'var(--g7)'}">${rp(c.sisa)}</b></div>`);
    const bar = $('#posBar');
    if (bar) mount(bar, p.items.length ? html`<button class="btn btn-primary btn-lg btn-block" data-act="posScroll" style="box-shadow:var(--shadow-lg)">${p.items.length} item · ${rp(c.total)} — Lanjut bayar ↓</button>` : '');
    const sb = $('#posSubmit'); if (sb) sb.disabled = !p.items.length;
    if ($('#posMesin') && S.mesinAll) posMesinRender();
    posJatahInfo();
  }

  CL.acts.posReset = async () => { if (S.pos.items.length && !(await CL.confirm('Kosongkan transaksi ini?', 'Ya, kosongkan', true))) return; S.pos = posNew(S.pos.tipe); P.kasir(); };
  CL.acts.posTipe = (el) => {
    const t = el.dataset.v, p = S.pos; if (t === p.tipe) return;
    const before = p.items.length;
    p.tipe = t; p.items = p.items.filter((i) => { const l = layananById(i.layanan_id); return l && (l.kategori === t || l.kategori === 'Perlengkapan'); });
    if (before > p.items.length) toast('Layanan yang tidak cocok dengan tipe ini dihapus dari keranjang.', 'info');
    if (t === 'Self Service') p.mode = 'lunas';
    posAll();
  };
  CL.acts.posPelPilih = (el) => { const x = S.pos.hasil[Number(el.dataset.i)]; if (!x) return; S.pos.pel = x; if (!S.pos.alamat) S.pos.alamat = x.alamat || ''; S.pos.hasil = []; S.pos.q = ''; posPelRender(); posAJ(); posRefresh(); muatPromo(x.pelanggan_id); };
  async function muatPromo(pelangganId) {
    S.pos.promo = null; posPromoRender();
    if (!pelangganId) return;
    const r = await api('stempelPelanggan', { pelanggan_id: pelangganId });
    if (CL.ok(r, true) && S.pos.pel && S.pos.pel.pelanggan_id === pelangganId) { S.pos.promo = r.data; posPromoRender(); posPay(); posRefresh(); }
  }
  function posPromoRender() {
    const el = $('#posPromo'); if (!el) return;
    const p = S.pos, d = p.promo;
    const kontrak = (d && d.kontrak) || [];
    const dep = kontrak.filter((k) => k.jenis === 'Deposit')[0], pak = kontrak.filter((k) => k.jenis === 'PaketKg')[0], dis = kontrak.filter((k) => Number(k.diskon_persen) > 0)[0];
    mount(el, html`<div class="card-head"><h3>Promo & kontrak</h3>${d ? html`<span class="badge ok">${d.saldo} stempel</span>` : ''}</div>
      ${!p.pel ? html`<p class="muted small">Pilih pelanggan dulu untuk memakai stempel, kupon, atau kontrak.</p>` : html`
        ${d && d.tunggakan && d.tunggakan.nota > 0 ? html`<div class="notice ${d.tunggakan.lewat ? 'danger' : ''} mb"><b>${d.tunggakan.lewat ? '⛔ Tunggakan lewat ' + num(d.tunggakan.batas) + ' hari' : '⚠️ Masih ada tagihan'}</b>
          <div>${p.pel.nama} punya ${d.tunggakan.nota} nota belum lunas, total <b>${rp(d.tunggakan.total)}</b>. Nota tertua ${num(d.tunggakan.umur_hari)} hari lalu.</div>
          <div class="small mt">${d.tunggakan.daftar.map((x) => x.nomor_nota + ' (' + rp(x.sisa) + ', ' + num(x.umur_hari) + ' hari)').join(' · ')}</div>
          <div class="row mt"><button type="button" class="btn btn-sm" data-act="bukaPiutang">Buka daftar piutang</button></div></div>` : ''}
        <div class="row wrap mb">${dis ? html`<span class="badge blue">Diskon ${num(dis.diskon_persen)}% — ${dis.nama}</span>` : ''}
          ${dep ? html`<span class="badge ok">Deposit ${rp(dep.saldo)}</span>` : ''}
          ${pak ? html`<span class="badge warn">Sisa paket ${num(pak.saldo)} kg</span>` : ''}</div>
        ${dis || pak ? html`<p class="muted small mb">Diskon kontrak dan paket kg dipotong otomatis saat disimpan.</p>` : ''}
        ${p.hadiahId ? html`<div class="notice ok mb small">🎁 Tukar hadiah: <b>${p.hadiahNama}</b> <button class="btn btn-sm btn-ghost" data-act="posHadiahBatal">Batal</button></div>`
          : (d && d.hadiah.some((h) => h.cukup) ? html`<button class="btn btn-sm btn-primary mb" data-act="posHadiah">🎁 Tukar hadiah stempel</button>` : (d ? html`<p class="muted small mb">Belum ada hadiah yang bisa ditukar. Hadiah terdekat: ${d.hadiah.length ? d.hadiah[0].nama + ' (' + num(d.hadiah[0].stempel) + ' stempel)' : '—'}.</p>` : ''))}
        <div class="row" style="gap:6px;align-items:end">${field('Kode kupon', html`<input type="text" id="posKupon" value="${p.kupon}" placeholder="mis. HEMAT5" autocomplete="off" style="text-transform:uppercase">`)}<button class="btn btn-sm" data-act="posCekKupon" style="margin-bottom:2px">Pakai</button></div>
        ${p.kuponInfo ? html`<div class="notice ok small mt">✔ ${p.kuponInfo}</div>` : ''}`}`);
  }
  CL.acts.bukaPiutang = () => CL.go('piutang');
  CL.acts['go-mesin'] = () => { CL.closeModal(true); CL.go('mesin'); };
  CL.acts.posHadiahBatal = () => { S.pos.hadiahId = ''; S.pos.hadiahNama = ''; posPromoRender(); };
  CL.acts.posHadiah = () => {
    const d = S.pos.promo; if (!d) return;
    modal('Tukar hadiah — ' + d.saldo + ' stempel', html`<div class="list">${d.hadiah.map((h) => html`<button class="item-card ${h.cukup ? '' : 'off'}" ${h.cukup ? raw('data-act="posHadiahPilih" data-id="' + CL.esc(h.hadiah_id) + '" data-nama="' + CL.esc(h.nama) + '"') : 'disabled'}>
      <div class="l1"><span>${h.nama}</span><span>${num(h.stempel)} stempel</span></div><div class="muted small">${h.cukup ? 'Bisa ditukar sekarang' : 'Kurang ' + (num(h.stempel) - d.saldo) + ' stempel lagi'}</div></button>`)}</div>`);
  };
  CL.acts.posHadiahPilih = (el) => { S.pos.hadiahId = el.dataset.id; S.pos.hadiahNama = el.dataset.nama; closeModal(true); posPromoRender(); toast('Hadiah dipakai saat transaksi disimpan.'); };
  CL.acts.posCekKupon = async (btn) => {
    const inp = $('#posKupon'), kode = (inp ? inp.value : '').trim();
    S.pos.kupon = kode; S.pos.kuponInfo = null;
    if (!kode) { posPromoRender(); return; }
    const c = posCalc();
    await withBusy(btn, async () => {
      const r = await api('cekKupon', { kode, pelanggan_id: S.pos.pel ? S.pos.pel.pelanggan_id : '', subtotal: c.sub, ongkir: c.ongkir, items: c.lines.map((x) => ({ layanan_id: x.l.layanan_id, qty: x.q, harga: x.l.harga, satuan: x.l.satuan, kategori: x.l.kategori })) });
      if (r.success) { S.pos.kuponInfo = r.message; toast(r.message); } else { S.pos.kupon = ''; toast(r.message, 'error'); }
      posPromoRender();
    });
  };
  CL.acts.posPelClear = () => { S.pos.pel = null; posPelRender(); };
  CL.acts.posPelBaru = () => { S.pos.baru = true; S.pos.np.nama = S.pos.q && !/\d{5,}/.test(S.pos.q) ? S.pos.q : ''; S.pos.np.hp = /\d{5,}/.test(S.pos.q) ? S.pos.q : ''; posPelRender(); };
  CL.acts.posPelBatal = () => { S.pos.baru = false; posPelRender(); };
  CL.acts.posAdd = (el) => {
    const p = S.pos, ex = p.items.find((i) => i.layanan_id === el.dataset.id);
    if (ex) { const l = layananById(ex.layanan_id); ex.qty = String(Math.round((parseFloat(ex.qty) + (l.satuan === 'kg' ? 0.5 : 1)) * 10) / 10); }
    else { const l = layananById(el.dataset.id); p.items.push({ layanan_id: l.layanan_id, qty: l.satuan === 'kg' ? String(Number(l.min_kg) || 1) : '1' }); }
    posCat(); posCart(); posPay(); posRefresh();
  };
  CL.acts.posQty = (el) => { const it = S.pos.items[Number(el.dataset.i)], l = layananById(it.layanan_id), d = Number(el.dataset.d) * (l.satuan === 'kg' ? 0.5 : 1); it.qty = String(Math.max(0, Math.round((parseFloat(it.qty || 0) + d) * 10) / 10)); posLines(); posRefresh(); };
  CL.acts.posDel = (el) => { S.pos.items.splice(Number(el.dataset.i), 1); posCat(); posCart(); posPay(); posRefresh(); };
  CL.acts.posMode = (el) => { S.pos.mode = el.dataset.v; posPay(); posRefresh(); };
  CL.acts.posMetode = (el) => { S.pos.metode = el.dataset.v; posPay(); posRefresh(); };
  CL.acts.posScroll = () => { const e = $('#posPay'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  CL.acts.nav = (el) => CL.go(el.dataset.v);

  CL.acts.posSubmit = async (btn) => {
    const p = S.pos, c = posCalc();
    if (role() === 'kasir' && !S.boot.shift_aktif) return toast('Buka shift dulu sebelum menyimpan transaksi.', 'error');
    if (!p.items.length) return toast('Tambahkan minimal satu layanan.', 'error');
    if (c.lines.some((x) => !(x.q > 0))) return toast('Ada layanan dengan jumlah 0. Isi jumlahnya atau hapus.', 'error');
    const pay = { tipe_order: p.tipe, items: c.lines.map((x) => ({ layanan_id: x.l.layanan_id, qty: x.q })), catatan: p.catatan, bayar: { jumlah: c.bayar, metode: p.metode } };
    if (p.pel) pay.pelanggan_id = p.pel.pelanggan_id;
    if (p.kupon) pay.kupon_kode = p.kupon;
    if (p.tanpaSetrika) pay.tanpa_setrika = true;
    if (p.mesin.length) pay.mesin_ids = p.mesin.slice();
    if (p.tipe === 'Self Service' && parseFloat(p.berat) > 0) pay.berat_timbang = parseFloat(p.berat);
    if (p.hadiahId) pay.hadiah_id = p.hadiahId;
    if (p.metode === 'Deposit' && c.bayar > depositSaldo()) return toast('Saldo deposit tidak cukup. Kurangi jumlah bayar atau pilih metode lain.', 'error');
    else if (p.baru || p.np.nama || p.np.hp) pay.pelanggan = { nama: p.np.nama, hp: p.np.hp, alamat: p.np.alamat };
    if (p.tipe !== 'Self Service') { if (!p.pel && !(p.np.nama.trim() && p.np.hp.trim())) return toast('Pilih pelanggan, atau isi nama dan nomor HP pelanggan baru.', 'error'); }
    if (p.tipe === 'Kiloan Antar-Jemput') {
      if (p.jarak === '' || isNaN(parseFloat(p.jarak))) return toast('Isi jarak antar-jemput (km).', 'error');
      if (!p.alamat.trim()) return toast('Isi alamat jemput/antar.', 'error');
      Object.assign(pay, { jarak_km: parseFloat(p.jarak), alamat_antar: p.alamat, kurir_id: p.kurir, jadwal: p.jadwal ? p.jadwal.replace('T', ' ') : '' });
      if (isSpv() && p.ongkirManual !== '') pay.ongkir_manual = Number(p.ongkirManual);
    }
    if (isSpv() && c.diskon > 0) pay.diskon = c.diskon;
    pay.request_id = p.rid || (p.rid = CL.uid());
    await withBusy(btn, async () => {
      const r = await api('saveTransaksi', pay, { write: true });
      if (!r.success) { if (!r.network) p.rid = null; CL.toast(r.message || 'Gagal menyimpan.', 'error'); return; }
      CL.trxCache[r.data.trx_id] = r.data;
      S.pos = posNew(p.tipe); P.kasir(); CL.refreshShift && CL.refreshShift(); muatMesin(true);
      trxDoneModal(r.data);
    });
  };
  CL.trxCache = {};
  function trxDoneModal(t) {
    const wa = t.pelanggan_hp ? CL.waLink(t.pelanggan_hp, CL.waStruk(t)) : '';
    modal('Transaksi tersimpan ✓', html`
      ${t.dibulatkan && t.dibulatkan.length ? html`<div class="notice mb small">Berat dibulatkan ke minimum: ${t.dibulatkan.join('; ')}</div>` : ''}
      ${t.mesin_mulai && t.mesin_mulai.length ? html`<div class="notice ok mb small">🌀 Mesin <b>${t.mesin_mulai.join(' + ')}</b> mulai jalan untuk nota ini. Setelah selesai dicuci, buka notanya lalu tekan <b>Pindahkan ke pengering</b>.</div>` : ''}
      ${t.mesin_gagal && t.mesin_gagal.length ? html`<div class="notice mb small">⚠️ ${t.mesin_gagal.join(' ')} Nota tetap tersimpan — pilih mesin lain dari detail order.</div>` : ''}
      <div class="receipt-prev">${CL.strukHtml(t)}</div>
      <div class="row wrap mt"><button class="btn btn-primary grow" data-act="cetak" data-id="${t.trx_id}">${icon('print')} Cetak struk</button>
        <button class="btn btn-ghost grow" data-act="cetakLabel" data-id="${t.trx_id}">${icon('tag')} Cetak label</button>
        <button class="btn btn-ghost grow" data-act="strukPratinjau" data-id="${t.trx_id}">Struk gambar</button>
        ${t.pelanggan_hp ? html`<button class="btn btn-wa grow" data-act="strukGambar" data-id="${t.trx_id}">${icon('wa')} Kirim struk (gambar)</button>` : ''}
        ${wa ? html`<a class="btn btn-ghost grow" href="${wa}" target="_blank" rel="noopener">${icon('wa')} Kirim teks</a>` : ''}</div>
      <button class="btn btn-ghost btn-block mt" data-act="closeModal">Selesai — transaksi baru</button>`, { wide: false });
  }
  CL.acts.cetak = (el) => { const t = CL.trxCache[el.dataset.id]; if (t) CL.cetak(t); };

  // ==========================================================================
  // ORDER (daftar transaksi)
  // ==========================================================================
  const ORD_FILTERS = [['aktif', 'Aktif'], ['hari', 'Hari ini'], ['belum', 'Belum lunas'], ['semua', 'Semua']];
  P.order = function () {
    S.ord = S.ord || { f: 'aktif', q: '' };
    mount(view(), html`<div class="page-head"><h1>Order</h1><button class="btn btn-primary btn-sm" data-act="nav" data-v="kasir">${icon('plus')} Baru</button></div>
      <input type="search" data-bind="ord.q" value="${S.ord.q}" placeholder="Cari nota, nama, atau HP…" class="mb" autocomplete="off">
      <div class="chip-row mb" id="ordChips"></div><div id="orderList">${skel(3)}</div>`);
    ordChips(); loadOrders();
  };
  function ordChips() { mount($('#ordChips'), html`${ORD_FILTERS.map(([k, l]) => html`<button class="chip ${S.ord.f === k ? 'on' : ''}" data-act="ordFilter" data-v="${k}">${l}</button>`)}${S.ord.status ? html`<button class="chip on" data-act="ordClearStatus">Status: ${S.ord.status} ✕</button>` : ''}`); }
  CL.acts.ordFilter = (el) => { S.ord.f = el.dataset.v; S.ord.status = ''; ordChips(); loadOrders(); };
  CL.acts.ordClearStatus = () => { S.ord.status = ''; ordChips(); loadOrders(); };
  async function loadOrders() {
    const o = S.ord, req = { q: o.q, limit: 200 };
    if (o.f === 'aktif') req.hanya_aktif = true; else if (o.f === 'hari') { req.dari = CL.hariIni(); req.sampai = CL.hariIni(); } else if (o.f === 'belum') req.dari = CL.hariLalu(90);
    if (o.status) req.status_order = o.status;
    const r = await api('listTransaksi', req), box = $('#orderList'); if (!box || S.route !== 'order') return;
    if (!r.success) return mount(box, errBox(r.message));
    let rows = r.data; if (o.f === 'belum') rows = rows.filter((t) => !t.batal && t.status_bayar !== 'Lunas');
    mount(box, rows.length ? html`<div class="list">${rows.map((t) => html`<button class="item-card" data-act="openTrx" data-id="${t.trx_id}">
      <div class="l1"><span>${t.pelanggan_nama}</span><span>${rp(t.total)}</span></div>
      <div class="muted small">${t.nomor_nota} · ${tgl(t.tanggal)}</div>
      <div class="l2">${badgeOrder(t)}${badgeBayar(t)}${badgeTipe(t.tipe_order)}${t.berat_kg > 0 ? html`<span class="badge gray">${num(t.berat_kg)} kg</span>` : ''}${telat(t) ? html`<span class="badge danger">Terlambat</span>` : ''}${t.sisa > 0 && !t.batal ? html`<span class="badge warn">Sisa ${rp(t.sisa)}</span>` : ''}</div></button>`)}</div>` : html`<div class="card empty"><b>Tidak ada order</b>Coba ubah filter atau kata kunci.</div>`);
  }
  CL.acts.openTrx = async (el) => {
    S.dirtyOrders = true;
    modal('Detail order', skel(2), { wide: true, noFocus: true });
    const r = await api('getTransaksi', { trx_id: el.dataset.id });
    if (!r.success) { closeModal(true); return CL.ok(r); }
    trxModal(r.data);
  };
  CL.onModalClose = () => { if (S.route === 'order' && S.dirtyOrders) { S.dirtyOrders = false; loadOrders(); } };

  function trxModal(t) {
    CL.trxCache[t.trx_id] = t;
    const flow = CL.alurNota(t);
    const idx = flow.indexOf(t.status_order), next = flow[idx + 1];
    const wa = t.pelanggan_hp ? CL.waLink(t.pelanggan_hp, CL.waStruk(t)) : '', waSiap = t.pelanggan_hp ? CL.waLink(t.pelanggan_hp, CL.waSiap(t)) : '';
    const body = html`
      <div class="row wrap between"><div><b style="font-size:1.1rem">${t.nomor_nota}</b><div class="muted small">${tgl(t.tanggal)} · kasir ${t.kasir}</div></div><div class="row">${badgeOrder(t)}${badgeBayar(t)}</div></div>
      ${t.batal ? html`<div class="notice danger mt">Dibatalkan: ${t.alasan_batal}</div>` : ''}
      ${!t.batal ? html`<div class="steps">${flow.map((s, i) => html`<i class="${i < idx ? 'done' : i === idx ? 'now' : ''}" title="${s}"></i>`)}</div><div class="step-labels"><span>Diterima</span><span>${flow[Math.floor(flow.length / 2)]}</span><span>Selesai</span></div>` : ''}
      <dl class="kv mt"><dt>Pelanggan</dt><dd>${t.pelanggan_nama}${t.pelanggan_hp ? ' · ' + t.pelanggan_hp : ''}</dd><dt>Tipe</dt><dd>${t.tipe_order}</dd>
        ${t.estimasi_selesai ? html`<dt>Estimasi selesai</dt><dd style="${telat(t) ? 'color:var(--danger)' : ''}">${tgl(t.estimasi_selesai)}${telat(t) ? ' (terlambat)' : ''}</dd>` : ''}
        ${t.tipe_order === 'Kiloan Antar-Jemput' ? html`<dt>Alamat</dt><dd>${t.alamat_antar} (${num(t.jarak_km)} km)</dd><dt>Kurir</dt><dd>${t.kurir_nama || 'Belum ditentukan'}</dd>${t.jadwal ? html`<dt>Jadwal</dt><dd>${t.jadwal}</dd>` : ''}` : ''}
        ${t.catatan ? html`<dt>Catatan</dt><dd>${t.catatan}</dd>` : ''}</dl>
      <div class="tbl-wrap mt"><table><thead><tr><th>Layanan</th><th class="num">Jml</th><th class="num">Subtotal</th></tr></thead><tbody>
        ${t.items.map((i) => html`<tr><td>${i.nama}<div class="muted small">${rp(i.harga)}/${i.satuan}</div></td><td class="num">${num(i.qty)} ${i.satuan}</td><td class="num">${rp(i.subtotal)}</td></tr>`)}
        ${t.ongkir > 0 ? html`<tr><td>Ongkir</td><td></td><td class="num">${rp(t.ongkir)}</td></tr>` : ''}${t.diskon > 0 ? html`<tr><td>Diskon</td><td></td><td class="num">−${rp(t.diskon)}</td></tr>` : ''}
        <tr><td><b>Total</b></td><td></td><td class="num"><b>${rp(t.total)}</b></td></tr></tbody></table></div>
      <div class="mt"><b>Pembayaran</b>${t.pembayaran.length ? html`<div class="list mt">${t.pembayaran.map((p) => html`<div class="row between small"><span>${tgl(p.tanggal)} · ${p.metode}${p.catatan ? ' · ' + p.catatan : ''}</span><b>${rp(p.jumlah)}</b></div>`)}</div>` : html`<div class="muted small">Belum ada pembayaran.</div>`}
        <div class="sum-row"><span>Sisa tagihan</span><b style="color:${t.sisa > 0 ? 'var(--danger)' : 'var(--g7)'}">${rp(t.sisa)}</b></div></div>
      ${!t.batal && t.sisa > 0 ? html`<form data-form="trxBayar" class="card flat mt" data-id="${t.trx_id}"><b>Catat pembayaran</b>
        <div class="grid2 mt">${field('Jumlah (Rp)', html`<input type="number" name="jumlah" inputmode="numeric" min="1" max="${t.sisa}" value="${t.sisa}" required>`)}${field('Metode', html`<select name="metode">${opts(['Tunai', 'QRIS', 'Transfer'])}</select>`)}</div>
        <button class="btn btn-primary btn-block" type="submit">Simpan pembayaran</button></form>` : ''}
      ${t.status_order !== 'Selesai' && !t.batal ? html`<div class="mt" id="mesinBox">${skel(1)}</div>` : ''}
      <div class="mt" id="fotoBox">${skel(1)}</div>
      <div class="muted small mt">Diterima oleh <b>${t.kasir}</b>${t.kasir_serah ? ' · diserahkan oleh <b>' + CL.esc(t.kasir_serah) + '</b>' + (t.waktu_serah ? ' (' + CL.esc(CL.tgl(t.waktu_serah)) + ')' : '') : ''}</div>
      ${!t.batal && next ? html`<div class="mt">${next === 'Selesai' && t.sisa > 0 ? html`<button class="btn btn-block" disabled>Lunasi dulu sebelum menandai Selesai</button>` : html`<button class="btn btn-blue btn-lg btn-block" data-act="trxStatus" data-id="${t.trx_id}" data-v="${next}">Lanjut: ${next} ${icon('chev')}</button>`}</div>` : ''}
      <div class="row wrap mt"><button class="btn btn-ghost grow" data-act="cetak" data-id="${t.trx_id}">${icon('print')} Cetak</button>
        <button class="btn btn-ghost grow" data-act="cetakLabel" data-id="${t.trx_id}">${icon('tag')} Label</button>
        ${wa ? html`<a class="btn btn-wa grow" href="${wa}" target="_blank" rel="noopener">${icon('wa')} Struk WA</a>` : ''}
        ${waSiap && ['Siap', 'Diantar'].indexOf(t.status_order) >= 0 ? html`<a class="btn btn-wa grow" href="${waSiap}" target="_blank" rel="noopener">${icon('wa')} Kabari: cucian siap</a>` : ''}
        ${!t.batal && (isOwner() || (isSpv() && t.status_order !== 'Selesai')) ? html`<button class="btn btn-danger grow" data-act="trxBatal" data-id="${t.trx_id}" data-selesai="${t.status_order === 'Selesai' ? '1' : ''}">Batalkan</button>` : ''}</div>`;
    const m = CL.modalBody(); if (m) mount(m, body); else modal('Detail order', body, { wide: true, noFocus: true });
    fotoLoad(t); mesinNotaRender(t);
  }

  // ---------- status mesin untuk satu nota (di detail order) ----------
  async function mesinNotaRender(t) {
    const box = $('#mesinBox'); if (!box) return;
    await muatMesin(true);
    const el = $('#mesinBox'); if (!el || !S.mesinAll) return;
    const dipakai = S.mesinAll.filter((m) => m.trx_id === t.trx_id && m.sedang_dipakai);
    const cuci = dipakai.filter((m) => m.jenis === 'Cuci'), kering = dipakai.filter((m) => m.jenis === 'Kering');
    const bebasK = mesinBebas('Kering'), bebasC = mesinBebas('Cuci');
    mount(el, html`<div class="row between"><b>Mesin</b><button class="btn btn-sm btn-ghost" data-act="go-mesin">Lihat semua mesin</button></div>
      ${dipakai.length ? html`<div class="row wrap mt" style="gap:6px">${dipakai.map((m) => html`<span class="badge ${m.jenis === 'Cuci' ? 'blue' : 'warn'}">${m.kode} · ${JENIS_LBL[m.jenis]} · ${num(m.menit_jalan)} mnt</span>`)}</div>`
        : html`<div class="muted small mt">Belum dijalankan di mesin mana pun.</div>`}
      <div class="row wrap mt">
        ${cuci.length ? html`<button class="btn btn-sm btn-blue grow" data-act="keKering" data-id="${t.trx_id}" ${bebasK.length ? '' : 'disabled'}>${icon('box')} Pindahkan ke pengering${bebasK.length ? '' : ' (pengering penuh)'}</button>` : ''}
        ${!dipakai.length && bebasC.length ? html`<button class="btn btn-sm btn-ghost grow" data-act="posJalankan" data-id="${t.trx_id}" data-jenis="Cuci">${icon('box')} Jalankan di mesin cuci</button>` : ''}
        ${!cuci.length && !kering.length && bebasK.length ? html`<button class="btn btn-sm btn-ghost grow" data-act="posJalankan" data-id="${t.trx_id}" data-jenis="Kering">Langsung ke pengering</button>` : ''}
        ${dipakai.map((m) => html`<button class="btn btn-sm btn-ghost" data-act="msnPindah" data-p="${m.pakai_id}" data-k="${m.kode}">${m.kode} macet / hentikan</button>`)}</div>`);
  }

  // Pilih satu atau beberapa mesin untuk nota yang sudah ada.
  CL.acts.posJalankan = async (el) => {
    await muatMesin(true);
    const jenis = el.dataset.jenis || 'Cuci', id = el.dataset.id, t = CL.trxCache[id];
    const bebas = mesinBebas(jenis);
    if (!bebas.length) return toast('Semua ' + JENIS_LBL[jenis].toLowerCase() + ' sedang dipakai.', 'error');
    S.pilihMsn = [];
    const perlu = t ? butuhMesin(t.berat_kg, jenis) : 1;
    modal('Jalankan di ' + JENIS_LBL[jenis].toLowerCase(), html`
      ${t && t.berat_kg > 0 ? html`<p class="muted small">Berat ${num(t.berat_kg)} kg · kapasitas ${num(kapasitas(jenis))} kg per mesin → disarankan <b>${perlu} mesin</b>.</p>` : ''}
      <div class="msn-grid" id="msnPilihGrid">${bebas.map((m) => mesinChip(m, false, 'msnPilihToggle'))}</div>
      <div class="muted small mt" id="msnPilihInfo">Ketuk mesin yang dipakai. Bisa lebih dari satu.</div>
      <button class="btn btn-primary btn-block mt" data-act="msnPilihSimpan" data-id="${id}" data-jenis="${jenis}" disabled>Jalankan</button>`);
  };
  // Pemilihan mesin di dalam modal (bisa lebih dari satu mesin).
  CL.acts.msnPilihToggle = (el) => {
    const id = el.dataset.id, i = S.pilihMsn.indexOf(id);
    if (i >= 0) S.pilihMsn.splice(i, 1); else S.pilihMsn.push(id);
    el.classList.toggle('on', S.pilihMsn.indexOf(id) >= 0);
    const kode = S.pilihMsn.map((x) => (S.mesinAll.find((m) => m.mesin_id === x) || {}).kode).filter(Boolean);
    const info = $('#msnPilihInfo'); if (info) info.textContent = kode.length ? 'Dipilih: ' + kode.join(' + ') : 'Ketuk mesin yang dipakai. Bisa lebih dari satu.';
    $$('[data-act="msnPilihSimpan"],[data-act="keKeringSimpan"]').forEach((b) => { b.disabled = !S.pilihMsn.length; });
  };
  CL.acts.msnPilihSimpan = async (btn) => {
    const id = btn.dataset.id, jenis = btn.dataset.jenis, ids = S.pilihMsn.slice();
    if (!ids.length) return;
    await withBusy(btn, async () => {
      const r = jenis === 'Kering' && CL.trxCache[id] && S.mesinAll.some((m) => m.trx_id === id && m.sedang_dipakai && m.jenis === 'Cuci')
        ? await api('lanjutKering', { trx_id: id, mesin_ids: ids }, { write: true })
        : await api('pakaiMesinBanyak', { trx_id: id, mesin_ids: ids }, { write: true });
      toast(r.message, r.success ? 'success' : 'error');
      if (!r.success) return;
      closeModal(true);
      if (r.data && r.data.trx) { CL.trxCache[r.data.trx.trx_id] = r.data.trx; trxModal(r.data.trx); }
      else { await muatMesin(true); const t = CL.trxCache[id]; if (t) mesinNotaRender(t); }
      if (S.route === 'mesin') P.mesin();
    });
  };
  // Cuci selesai -> pilih pengering. Pemakaian mesin cuci ditutup otomatis.
  CL.acts.keKering = async (el) => {
    await muatMesin(true);
    const id = el.dataset.id, t = CL.trxCache[id], bebas = mesinBebas('Kering');
    if (!bebas.length) return toast('Semua pengering sedang dipakai. Tunggu salah satunya selesai.', 'error');
    S.pilihMsn = [];
    const cuci = S.mesinAll.filter((m) => m.trx_id === id && m.sedang_dipakai && m.jenis === 'Cuci');
    const perlu = t ? butuhMesin(t.berat_kg, 'Kering') : 1;
    modal('Pindahkan ke pengering', html`
      <p class="muted small">Mesin cuci <b>${cuci.map((m) => m.kode).join(' + ') || '—'}</b> akan ditutup sebagai selesai, lalu pengering yang Anda pilih mulai jalan. Status nota naik ke <b>Dikeringkan</b>.</p>
      ${t && t.berat_kg > 0 ? html`<p class="muted small">Berat ${num(t.berat_kg)} kg · kapasitas pengering ${num(kapasitas('Kering'))} kg → disarankan <b>${perlu} pengering</b>.</p>` : ''}
      <div class="msn-grid">${bebas.map((m) => mesinChip(m, false, 'msnPilihToggle'))}</div>
      <div class="muted small mt" id="msnPilihInfo">Ketuk pengering yang dipakai.</div>
      <button class="btn btn-primary btn-block mt" data-act="keKeringSimpan" data-id="${id}" disabled>Pindahkan sekarang</button>`);
  };
  CL.acts.keKeringSimpan = async (btn) => {
    const ids = S.pilihMsn.slice(); if (!ids.length) return;
    await withBusy(btn, async () => {
      const r = await api('lanjutKering', { trx_id: btn.dataset.id, mesin_ids: ids }, { write: true });
      toast(r.message, r.success ? 'success' : 'error');
      if (!r.success) return;
      closeModal(true);
      S.dirtyOrders = true;
      if (r.data && r.data.trx) { CL.trxCache[r.data.trx.trx_id] = r.data.trx; trxModal(r.data.trx); }
      if (S.route === 'mesin') P.mesin();
    });
  };

  // ---------- foto kondisi barang ----------
  async function fotoLoad(t) {
    const box = $('#fotoBox'); if (!box) return;
    const r = await api('listFoto', { trx_id: t.trx_id });
    if (!$('#fotoBox')) return;
    const list = r.success ? r.data : [];
    mount($('#fotoBox'), html`<div class="row between"><b>Foto kondisi barang${list.length ? ' (' + list.length + ')' : ''}</b>
        ${!t.batal ? html`<label class="btn btn-sm btn-ghost" style="cursor:pointer">${icon('camera')} Tambah
          <input type="file" accept="image/*" capture="environment" hidden data-foto="${t.trx_id}"></label>` : ''}</div>
      ${list.length ? html`<div class="foto-strip mt">${list.map((f) => html`<figure><a href="${f.url}" target="_blank" rel="noopener"><img src="${f.url}" alt="Foto ${f.nomor_nota}" loading="lazy"></a>
        <figcaption>${f.catatan || 'Tanpa catatan'}<br>${f.username}${isSpv() || isOwner() ? html` · <a href="#" data-act="fotoHapus" data-id="${f.foto_id}" data-trx="${t.trx_id}">hapus</a>` : ''}</figcaption></figure>`)}</div>`
        : html`<div class="muted small">Belum ada foto. Foto berguna sebagai bukti kondisi awal (noda, sobek, warna luntur) bila nanti ada komplain.</div>`}`);
  }
  // Kompres di HP dulu supaya hemat kuota & cepat terkirim.
  function kecilkanFoto(file, maksSisi) {
    return new Promise(function (res, rej) {
      const fr = new FileReader();
      fr.onerror = () => rej(new Error('Gagal membaca foto.'));
      fr.onload = function () {
        const img = new Image();
        img.onerror = () => rej(new Error('Berkas ini bukan gambar.'));
        img.onload = function () {
          const sk = Math.min(1, maksSisi / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.round(img.width * sk); cv.height = Math.round(img.height * sk);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          res(cv.toDataURL('image/jpeg', 0.72));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  document.addEventListener('change', async function (e) {
    const inp = e.target.closest ? e.target.closest('input[data-foto]') : null;
    if (!inp || !inp.files || !inp.files[0]) return;
    const trxId = inp.dataset.foto, file = inp.files[0];
    inp.value = '';
    const t = CL.trxCache[trxId]; if (!t) return;
    CL.toast('Menyiapkan foto…', 'info');
    let data;
    try { data = await kecilkanFoto(file, 1280); } catch (err) { return CL.toast(err.message, 'error'); }
    const catatan = window.prompt('Catatan kondisi (boleh dikosongkan):', '') || '';
    const r = await api('uploadFoto', { trx_id: trxId, foto: data, catatan: catatan }, { write: true });
    CL.toast(r.message, r.success ? 'success' : 'error');
    if (r.success) fotoLoad(t);
  });
  CL.acts.fotoHapus = async (el) => {
    if (!confirm('Hapus foto ini?')) return;
    const r = await api('hapusFoto', { foto_id: el.dataset.id }, { write: true });
    CL.toast(r.message, r.success ? 'success' : 'error');
    const t = CL.trxCache[el.dataset.trx]; if (r.success && t) fotoLoad(t);
  };
  CL.acts.trxStatus = async (btn) => {
    await withBusy(btn, async () => { const r = await api('updateStatus', { trx_id: btn.dataset.id, status: btn.dataset.v }, { write: true }); if (CL.ok(r)) { toast(r.message); trxModal(r.data); } });
  };
  CL.forms.trxBayar = async (form, btn) => {
    const fd = new FormData(form), id = form.dataset.id;
    S.payRid = S.payRid || {}; const key = id + ':' + fd.get('jumlah') + ':' + fd.get('metode'); S.payRid[key] = S.payRid[key] || CL.uid();
    const r = await api('savePembayaran', { trx_id: id, jumlah: Number(fd.get('jumlah')), metode: fd.get('metode'), request_id: S.payRid[key] }, { write: true });
    if (CL.ok(r)) { toast(r.message); delete S.payRid[key]; trxModal(r.data); CL.refreshShift && CL.refreshShift(); }
  };
  CL.acts.trxBatal = (el) => {
    modal('Batalkan transaksi', html`<form data-form="trxBatal" data-id="${el.dataset.id}"><p class="muted">Transaksi yang dibatalkan tidak masuk omzet. Jika sudah ada pembayaran, kembalikan uang pelanggan secara manual. Stok perlengkapan yang terjual di nota ini dikembalikan otomatis.</p>${el.dataset.selesai ? html`<p class="notice">Nota ini sudah berstatus <b>Selesai</b> dan cucian kemungkinan sudah diambil pelanggan. Pastikan ini memang salah input sebelum melanjutkan.</p>` : ''}${field('Alasan pembatalan', html`<input type="text" name="alasan" required placeholder="mis. salah input / pelanggan batal">`)}<button class="btn btn-danger btn-block" type="submit">Ya, batalkan transaksi</button></form>`);
  };
  CL.forms.trxBatal = async (form) => {
    const r = await api('batalTransaksi', { trx_id: form.dataset.id, alasan: new FormData(form).get('alasan') }, { write: true });
    if (CL.ok(r)) { toast(r.message); S.dirtyOrders = true; trxModal(r.data); }
  };

  // ==========================================================================
  // PELANGGAN
  // ==========================================================================
  P.pelanggan = async function () {
    S.pel = S.pel || { tab: 'semua', q: '' };
    mount(view(), html`<div class="page-head"><h1>Pelanggan</h1><button class="btn btn-primary btn-sm" data-act="pelForm">${icon('plus')} Baru</button></div><div id="pelBody">${skel(3)}</div>`);
    pelLoad();
  };
  async function pelLoad() {
    const [all, tidur] = await Promise.all([api('listPelanggan', { q: S.pel.q, limit: 150 }), api('getPelangganTidur', {})]);
    if (S.route !== 'pelanggan') return;
    const box = $('#pelBody'); if (!box) return;
    if (!all.success) return mount(box, errBox(all.message));
    const td = tidur.success ? tidur.data : [];
    S.pelData = { all: all.data, tidur: td };
    mount(box, html`<div class="seg mb"><button data-act="pelTab" data-v="semua" class="${S.pel.tab === 'semua' ? 'on' : ''}">Semua pelanggan</button><button data-act="pelTab" data-v="tidur" class="${S.pel.tab === 'tidur' ? 'on' : ''}">Perlu dihubungi${td.length ? ' (' + td.length + ')' : ''}</button></div><div id="pelList"></div>`);
    pelList();
  }
  function pelList() {
    const el = $('#pelList'); if (!el || !S.pelData) return;
    if (S.pel.tab === 'tidur') {
      const td = S.pelData.tidur;
      return mount(el, html`<div class="notice blue mb small">Pelanggan yang sudah ${CL.cfg('HARI_TIDUR', 30)} hari atau lebih tidak cuci. Kirim ajakan lewat WhatsApp, lalu tandai sudah dihubungi supaya tidak muncul lagi selama ${CL.cfg('HARI_JEDA_HUBUNGI', 14)} hari.</div>
        ${td.length ? html`<div class="list">${td.map((p) => html`<div class="card"><div class="row between"><div><b>${p.nama}</b><div class="muted small">${p.hp} · ${p.total_transaksi}× cuci · belanja ${rp(p.total_belanja)}</div></div><span class="badge ${p.level === 'merah' ? 'danger' : 'warn'}">${p.hari} hari</span></div>
          <div class="muted small mt">Terakhir cuci: ${tglD(p.trx_terakhir)}</div>
          <div class="row wrap mt"><a class="btn btn-wa btn-sm grow" href="${CL.waLink(p.hp, CL.waTidur(p))}" target="_blank" rel="noopener">${icon('wa')} Ajak kembali</a><button class="btn btn-sm btn-primary grow" data-act="kuponKembali" data-id="${p.pelanggan_id}">🎟️ Buat kupon</button><button class="btn btn-sm btn-ghost grow" data-act="tidurDone" data-id="${p.pelanggan_id}">${icon('check')} Sudah dihubungi</button></div></div>`)}</div>` : html`<div class="card empty"><b>Tidak ada yang perlu dihubungi</b>Semua pelanggan masih aktif. 🎉</div>`}`);
    }
    const q = S.pel.q; const rows = S.pelData.all;
    mount(el, html`<input type="search" data-bind="pel.q" value="${q}" placeholder="Cari nama atau HP…" class="mb" autocomplete="off">
      ${rows.length ? html`<div class="list">${rows.map((p) => html`<button class="item-card" data-act="pelForm" data-id="${p.pelanggan_id}"><div class="l1"><span>${p.nama}</span><span class="muted small">${p.total_transaksi || 0}× cuci</span></div>
        <div class="muted small">${p.hp || 'tanpa HP'}${p.trx_terakhir ? ' · terakhir ' + tglD(p.trx_terakhir) : ''}</div>${p.opt_out === true ? html`<div class="l2"><span class="badge gray">Tidak diingatkan</span></div>` : ''}</button>`)}</div>` : html`<div class="card empty"><b>Belum ada pelanggan</b>Pelanggan baru otomatis tersimpan saat membuat transaksi.</div>`}`);
  }
  CL.acts.pelTab = (el) => { S.pel.tab = el.dataset.v; $$('#pelBody .seg button').forEach((b) => b.classList.toggle('on', b === el)); pelList(); };
  CL.acts.kuponKembali = async (btn) => {
    await withBusy(btn, async () => {
      const r = await api('buatKuponKembali', { pelanggan_id: btn.dataset.id }, { write: true });
      if (!CL.ok(r)) return;
      const d = r.data;
      modal('Kupon ' + d.kupon.kode, html`<p>Kupon potongan <b>${rp(d.kupon.nilai)}</b> khusus untuk pelanggan ini, berlaku sampai <b>${CL.tglD(d.kupon.sampai)}</b> dan hanya bisa dipakai sekali.</p>
        <div class="cmd-box"><p style="white-space:pre-wrap">${d.pesan}</p></div>
        <div class="row wrap mt">${d.hp ? html`<a class="btn btn-wa grow" target="_blank" rel="noopener" href="${CL.waLink(d.hp, d.pesan)}">${icon('wa')} Kirim WhatsApp</a>` : ''}<button class="btn btn-ghost" data-act="kuponSalin" data-k="${d.kupon.kode}">Salin kode</button></div>`);
    });
  };
  CL.acts.tidurDone = async (btn) => { await withBusy(btn, async () => { const r = await api('tandaiDihubungi', { pelanggan_id: btn.dataset.id }, { write: true }); if (CL.ok(r)) { toast(r.message); pelLoad(); } }); };
  CL.acts.pelForm = (el) => {
    const p = el.dataset.id ? S.pelData.all.find((x) => x.pelanggan_id === el.dataset.id) : null;
    modal(p ? 'Data pelanggan' : 'Pelanggan baru', html`<form data-form="savePelanggan" ${p ? raw('data-id="' + CL.esc(p.pelanggan_id) + '"') : ''}>
      ${field('Nama', html`<input type="text" name="nama" required value="${p ? p.nama : ''}">`)}${field('No. HP / WhatsApp', html`<input type="tel" name="hp" inputmode="tel" value="${p ? p.hp : ''}" placeholder="08xxxxxxxxxx">`)}
      ${field('Alamat', html`<input type="text" name="alamat" value="${p ? p.alamat : ''}">`)}${field('Catatan', html`<input type="text" name="catatan" value="${p ? p.catatan : ''}">`)}
      ${p ? html`<label class="check"><input type="checkbox" name="opt_out" ${p.opt_out === true ? 'checked' : ''}> Jangan kirim pengingat "ajak kembali"</label>` : ''}
      <button class="btn btn-primary btn-block" type="submit">Simpan</button>
      ${p ? html`<button type="button" class="btn btn-ghost btn-block mt" data-act="pelOrders" data-hp="${p.hp}" data-nama="${p.nama}">Lihat riwayat order</button>` : ''}</form>`);
  };
  CL.acts.pelOrders = (el) => { closeModal(true); S.ord = { f: 'semua', q: el.dataset.hp || el.dataset.nama }; CL.go('order'); };
  CL.forms.savePelanggan = async (form) => {
    const fd = new FormData(form), d = { nama: fd.get('nama'), hp: fd.get('hp'), alamat: fd.get('alamat'), catatan: fd.get('catatan') };
    if (form.dataset.id) { d.pelanggan_id = form.dataset.id; d.opt_out = fd.get('opt_out') === 'on'; }
    const r = await api('savePelanggan', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); if (S.route === 'pelanggan') pelLoad(); }
  };

  // ==========================================================================
  // SHIFT
  // ==========================================================================
  function guessShift() {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':'), m = Number(parts[0]) * 60 + Number(parts[1]);
    let list = []; try { list = JSON.parse(CL.cfg('SHIFT_LIST', '[]')); } catch (e) {}
    list = list.filter((s) => s.aktif !== false);
    const f = list.find((s) => { const [a, b] = [s.mulai, s.selesai].map((x) => { const q = x.split(':'); return Number(q[0]) * 60 + Number(q[1]); }); return a <= b ? m >= a && m < b : m >= a || m < b; });
    return { list, guess: f ? f.nama : list[0] && list[0].nama };
  }
  P.shift = async function () {
    mount(view(), html`<div class="page-head"><h1>Shift</h1></div>${skel(2)}`);
    const r = await api('getShiftAktif', {}); if (S.route !== 'shift') return;
    if (!r.success) return mount(view(), errBox(r.message));
    S.boot.shift_aktif = r.data; CL.updateChrome && CL.updateChrome();
    const d = r.data, g = guessShift();
    let hist = null; if (isSpv()) { const h = await api('listShift', { dari: CL.hariLalu(30) }); hist = h.success ? h.data : []; }
    if (S.route !== 'shift') return;
    mount(view(), html`<div class="page-head"><h1>Shift</h1></div><div class="stack">
      ${!d ? html`<div class="card"><h3>Buka shift</h3><p class="muted">Hitung uang tunai di laci, lalu masukkan sebagai kas awal.</p>
        <form data-form="bukaShift">${field('Shift', html`<select name="shift_nama">${opts(g.list.map((s) => [s.nama, s.nama + ' (' + s.mulai + '–' + s.selesai + ')']), g.guess)}</select>`)}${field('Kas awal di laci (Rp)', html`<input type="number" name="kas_awal" inputmode="numeric" min="0" required value="0">`)}<button class="btn btn-primary btn-lg btn-block" type="submit">Buka shift</button></form></div>`
        : html`<div class="card"><div class="row between"><div><h3>Shift ${d.shift.shift_nama} sedang berjalan</h3><div class="muted small">Dibuka ${tgl(d.shift.buka_waktu)} · ${d.shift.kasir_nama}</div></div><span class="badge ok">Terbuka</span></div>
          <div class="kpis mt"><div class="kpi"><div class="lbl">Transaksi</div><div class="val">${d.ringkas.jumlah_transaksi}</div><span class="cap">Omzet ${rp(d.ringkas.omzet)}</span></div>
          <div class="kpi blue"><div class="lbl">Uang masuk</div><div class="val">${rp(d.ringkas.kas_masuk_total)}</div><span class="cap">${Object.keys(d.ringkas.per_metode).map((k) => k + ' ' + rpC(d.ringkas.per_metode[k])).join(' · ') || 'Belum ada'}</span></div>
          <div class="kpi amber"><div class="lbl">Seharusnya di laci</div><div class="val">${rp(d.ringkas.kas_seharusnya)}</div><span class="cap">Kas awal ${rp(d.shift.kas_awal)} + tunai ${rp(d.ringkas.tunai)}</span></div></div></div>
          <div class="card"><h3>Tutup shift</h3><p class="muted">Hitung uang tunai yang ada di laci sekarang. Sistem membandingkannya dengan yang seharusnya.</p>
          <form data-form="tutupShift">${field('Uang tunai di laci sekarang (Rp)', html`<input type="number" name="kas_akhir" inputmode="numeric" min="0" required>`)}${field('Catatan (opsional)', html`<input type="text" name="catatan" placeholder="mis. selisih karena uang kembalian">`)}<button class="btn btn-danger btn-lg btn-block" type="submit">Tutup shift</button></form></div>`}
      ${hist ? html`<div class="card"><h3>Riwayat shift (30 hari)</h3>${hist.length ? html`<div class="tbl-wrap"><table><thead><tr><th>Tanggal</th><th>Shift</th><th>Kasir</th><th class="num">Kas awal</th><th class="num">Kas akhir</th><th class="num">Selisih</th><th>Status</th></tr></thead><tbody>
        ${hist.map((s) => html`<tr><td>${tglD(s.tanggal)}</td><td>${s.shift_nama}</td><td>${s.kasir_nama}</td><td class="num">${rp(s.kas_awal)}</td><td class="num">${s.status === 'Tutup' ? rp(s.kas_akhir) : '-'}</td><td class="num" style="color:${Number(s.selisih) < 0 ? 'var(--danger)' : Number(s.selisih) > 0 ? 'var(--warn)' : 'var(--g7)'};font-weight:800">${s.status === 'Tutup' ? (Number(s.selisih) > 0 ? '+' : '') + rp(s.selisih) : '-'}</td><td><span class="badge ${s.status === 'Buka' ? 'ok' : 'gray'}">${s.status}</span></td></tr>`)}</tbody></table></div>` : html`<div class="muted">Belum ada riwayat.</div>`}</div>` : ''}</div>`);
  };
  CL.forms.bukaShift = async (form) => {
    const fd = new FormData(form), r = await api('bukaShift', { shift_nama: fd.get('shift_nama'), kas_awal: Number(fd.get('kas_awal')) }, { write: true });
    if (CL.ok(r)) { toast(r.message); S.boot.shift_aktif = r.data; CL.updateChrome(); P.shift(); }
  };
  CL.forms.tutupShift = async (form) => {
    const fd = new FormData(form);
    if (!(await CL.confirm('Tutup shift sekarang? Setelah ditutup, Anda tidak bisa membuat transaksi sampai membuka shift lagi.', 'Ya, tutup shift'))) return;
    const r = await api('tutupShift', { kas_akhir: Number(fd.get('kas_akhir')), catatan: fd.get('catatan') }, { write: true });
    if (!CL.ok(r)) return;
    S.boot.shift_aktif = null; CL.updateChrome();
    const sel = r.data.selisih;
    modal('Shift ditutup', html`<div class="notice ${sel === 0 ? 'blue' : sel < 0 ? 'danger' : ''}" style="text-align:center"><div class="small">Selisih kas</div><div style="font-size:1.6rem;font-weight:800">${sel > 0 ? '+' : ''}${rp(sel)}</div>${sel === 0 ? 'Pas! 👍' : sel < 0 ? 'Uang di laci KURANG dari seharusnya.' : 'Uang di laci LEBIH dari seharusnya.'}</div>
      <dl class="kv mt"><dt>Kas awal</dt><dd>${rp(r.data.shift.kas_awal)}</dd><dt>Tunai masuk</dt><dd>${rp(r.data.ringkas.tunai)}</dd><dt>Seharusnya</dt><dd>${rp(r.data.ringkas.kas_seharusnya)}</dd><dt>Dihitung</dt><dd>${rp(r.data.shift.kas_akhir)}</dd><dt>Transaksi</dt><dd>${r.data.ringkas.jumlah_transaksi} (omzet ${rp(r.data.ringkas.omzet)})</dd></dl>
      <button class="btn btn-primary btn-block mt" data-act="closeModal">Selesai</button>`, { noFocus: true });
    P.shift();
  };

  // ==========================================================================
  // LAYANAN
  // ==========================================================================
  const KAT = ['Self Service', 'Kiloan Antar-Jemput', 'Kiloan Di Tempat', 'Perlengkapan'], SAT = ['kg', 'mesin', 'kali', 'item', 'sachet'];
  P.layanan = async function () {
    mount(view(), html`<div class="page-head"><h1>Layanan & Harga</h1>${isOwner() ? html`<button class="btn btn-primary btn-sm" data-act="layForm">${icon('plus')} Layanan</button>` : ''}</div>${skel(3)}`);
    const r = await api('listLayanan', {}); if (S.route !== 'layanan') return;
    if (!r.success) return mount(view(), errBox(r.message));
    S.layAll = r.data;
    mount(view(), html`<div class="page-head"><h1>Layanan & Harga</h1>${isOwner() ? html`<button class="btn btn-primary btn-sm" data-act="layForm">${icon('plus')} Layanan</button>` : ''}</div>
      ${!isOwner() ? html`<div class="notice blue mb small">Hanya Owner yang dapat mengubah harga.</div>` : html`<div class="notice blue mb small">Harga di sini langsung dipakai kasir pada transaksi berikutnya. Harga transaksi lama tidak berubah.</div>`}
      <div class="stack">${KAT.map((k) => { const ls = r.data.filter((l) => l.kategori === k); return ls.length ? html`<div class="card"><h3>${k}</h3><div class="tbl-wrap"><table><tbody>${ls.map((l) => html`<tr class="${l.aktif === true ? '' : 'off'}"><td><b>${l.nama}</b><div class="muted small">${[l.satuan, Number(l.min_kg) > 0 ? 'min ' + l.min_kg + ' kg' : '', durasiLabel(Number(l.durasi_jam))].filter(Boolean).join(' · ')}${l.aktif === true ? '' : ' · NONAKTIF'}</div></td><td class="num"><b>${rp(l.harga)}</b>${l.satuan === 'kg' ? '/kg' : ''}</td>${isOwner() ? html`<td class="num"><button class="btn btn-sm btn-ghost" data-act="layForm" data-id="${l.layanan_id}">Ubah</button></td>` : ''}</tr>`)}</tbody></table></div></div>` : ''; })}</div>`);
  };
  CL.acts.layForm = (el) => {
    const l = el.dataset.id ? S.layAll.find((x) => x.layanan_id === el.dataset.id) : { kategori: 'Kiloan Di Tempat', satuan: 'kg', harga: '', min_kg: 0, durasi_jam: 0, butuh_proses: true, aktif: true, urutan: 99, nama: '' };
    modal(el.dataset.id ? 'Ubah layanan' : 'Layanan baru', html`<form data-form="saveLayanan" ${el.dataset.id ? raw('data-id="' + CL.esc(el.dataset.id) + '"') : ''}>
      <div class="grid2">${field('Kategori', html`<select name="kategori">${opts(KAT, l.kategori)}</select>`)}${field('Satuan', html`<select name="satuan">${opts(SAT, l.satuan)}</select>`)}</div>
      ${field('Nama layanan', html`<input type="text" name="nama" required value="${l.nama}">`)}
      <div class="grid3">${field('Harga (Rp)', html`<input type="number" name="harga" inputmode="numeric" min="0" required value="${l.harga}">`)}${field('Minimum kg', html`<input type="number" name="min_kg" step="0.1" min="0" value="${l.min_kg}">`)}${field('Durasi (jam)', html`<input type="number" name="durasi_jam" min="0" value="${l.durasi_jam}">`)}</div>
      ${field('Urutan tampil', html`<input type="number" name="urutan" min="1" value="${l.urutan}">`)}
      <label class="check"><input type="checkbox" name="butuh_proses" ${l.butuh_proses === true ? 'checked' : ''}> Perlu diproses staf (status order berjalan)</label>
      <label class="check"><input type="checkbox" name="aktif" ${l.aktif === true ? 'checked' : ''}> Aktif (tampil di kasir)</label>
      <button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveLayanan = async (form) => {
    const fd = new FormData(form), d = { kategori: fd.get('kategori'), satuan: fd.get('satuan'), nama: fd.get('nama'), harga: Number(fd.get('harga')), min_kg: Number(fd.get('min_kg')), durasi_jam: Number(fd.get('durasi_jam')), urutan: Number(fd.get('urutan')), butuh_proses: fd.get('butuh_proses') === 'on', aktif: fd.get('aktif') === 'on' };
    if (form.dataset.id) d.layanan_id = form.dataset.id;
    const r = await api('saveLayanan', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); await CL.refreshBoot(); P.layanan(); }
  };

  // ==========================================================================
  // KARYAWAN
  // ==========================================================================
  P.karyawan = async function () {
    mount(view(), html`<div class="page-head"><h1>Karyawan</h1><button class="btn btn-primary btn-sm" data-act="kryForm">${icon('plus')} Karyawan</button></div>${skel(2)}`);
    const r = await api('listKaryawan', {}); if (S.route !== 'karyawan') return;
    if (!r.success) return mount(view(), errBox(r.message));
    S.kryAll = r.data;
    mount(view(), html`<div class="page-head"><h1>Karyawan</h1><button class="btn btn-primary btn-sm" data-act="kryForm">${icon('plus')} Karyawan</button></div>
      <div class="notice blue mb small">Daftar ini dipakai untuk memilih kurir antar-jemput. Akun login kasir/supervisor dikelola Owner di menu Pengguna.</div>
      ${r.data.length ? html`<div class="list">${r.data.map((k) => html`<button class="item-card" data-act="kryForm" data-id="${k.karyawan_id}"><div class="l1"><span>${k.nama}</span><span class="badge ${k.aktif === true ? 'ok' : 'gray'}">${k.aktif === true ? 'Aktif' : 'Nonaktif'}</span></div><div class="muted small">${k.jabatan || '-'} · ${k.hp || 'tanpa HP'}</div></button>`)}</div>` : html`<div class="card empty"><b>Belum ada karyawan</b>Tambahkan kurir agar bisa dipilih saat antar-jemput.</div>`}`);
  };
  CL.acts.kryForm = (el) => {
    const k = el.dataset.id ? S.kryAll.find((x) => x.karyawan_id === el.dataset.id) : { nama: '', jabatan: 'Kurir', hp: '', aktif: true };
    modal(el.dataset.id ? 'Ubah karyawan' : 'Karyawan baru', html`<form data-form="saveKaryawan" ${el.dataset.id ? raw('data-id="' + CL.esc(el.dataset.id) + '"') : ''}>${field('Nama', html`<input type="text" name="nama" required value="${k.nama}">`)}<div class="grid2">${field('Jabatan', html`<input type="text" name="jabatan" value="${k.jabatan}" placeholder="Kurir / Kasir / Operator">`)}${field('No. HP', html`<input type="tel" name="hp" inputmode="tel" value="${k.hp}">`)}</div><label class="check"><input type="checkbox" name="aktif" ${k.aktif === true ? 'checked' : ''}> Aktif</label><button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveKaryawan = async (form) => {
    const fd = new FormData(form), d = { nama: fd.get('nama'), jabatan: fd.get('jabatan'), hp: fd.get('hp'), aktif: fd.get('aktif') === 'on' };
    if (form.dataset.id) d.karyawan_id = form.dataset.id;
    const r = await api('saveKaryawan', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); await CL.refreshBoot(); P.karyawan(); }
  };

  // ==========================================================================
  // PENGGUNA (Owner)
  // ==========================================================================
  const ROLE_LBL = { owner: 'Owner', supervisor: 'Supervisor', kasir: 'Kasir' };
  P.pengguna = async function () {
    mount(view(), html`<div class="page-head"><h1>Pengguna</h1></div>${skel(2)}`);
    const r = await api('listUsers', {}); if (S.route !== 'pengguna') return;
    if (!r.success) return mount(view(), errBox(r.message));
    S.usrAll = r.data;
    mount(view(), html`<div class="page-head"><h1>Pengguna</h1><button class="btn btn-primary btn-sm" data-act="usrForm">${icon('plus')} Pengguna</button></div>
      <div class="notice blue mb small">Setiap orang punya akun sendiri (username + PIN 6 angka) agar semua transaksi tercatat atas nama pelakunya. Jangan berbagi PIN.</div>
      <div class="list">${r.data.map((u) => html`<div class="card"><div class="row between"><div class="row"><div class="avatar">${CL.initials(u.nama)}</div><div><b>${u.nama}</b><div class="muted small">@${u.username} · login terakhir ${u.login_terakhir ? tgl(u.login_terakhir) : 'belum pernah'}</div></div></div><div class="row"><span class="badge ${u.role === 'owner' ? 'blue' : ''}">${ROLE_LBL[u.role]}</span>${u.aktif === true ? '' : html`<span class="badge gray">Nonaktif</span>`}</div></div>
        <div class="row wrap mt"><button class="btn btn-sm btn-ghost grow" data-act="usrForm" data-id="${u.user_id}">Ubah</button><button class="btn btn-sm btn-ghost grow" data-act="usrPin" data-id="${u.user_id}">Reset PIN</button></div></div>`)}</div>`);
  };
  CL.acts.usrForm = (el) => {
    const u = el.dataset.id ? S.usrAll.find((x) => x.user_id === el.dataset.id) : null;
    modal(u ? 'Ubah pengguna' : 'Pengguna baru', html`<form data-form="saveUser" ${u ? raw('data-id="' + CL.esc(u.user_id) + '"') : ''}>
      ${!u ? field('Username (huruf kecil/angka, tanpa spasi)', html`<input type="text" name="username" required pattern="[a-z0-9._\\-]{3,20}" autocapitalize="none" autocomplete="off" placeholder="mis. kasir2">`) : html`<div class="muted mb">@${u.username}</div>`}
      ${field('Nama lengkap', html`<input type="text" name="nama" required value="${u ? u.nama : ''}">`)}${field('Peran', html`<select name="role">${opts([['kasir', 'Kasir'], ['supervisor', 'Supervisor'], ['owner', 'Owner']], u ? u.role : 'kasir')}</select>`)}
      ${!u ? field('PIN awal (6 angka)', html`<input type="password" name="pin" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required autocomplete="new-password"><small class="muted">Pengguna wajib menggantinya saat login pertama.</small>`) : ''}
      ${u ? html`<label class="check"><input type="checkbox" name="aktif" ${u.aktif === true ? 'checked' : ''}> Akun aktif</label>` : ''}
      <button class="btn btn-primary btn-block mt" type="submit">Simpan</button></form>`);
  };
  CL.forms.saveUser = async (form) => {
    const fd = new FormData(form), d = { nama: fd.get('nama'), role: fd.get('role') };
    if (form.dataset.id) { d.user_id = form.dataset.id; d.aktif = fd.get('aktif') === 'on'; } else { d.username = fd.get('username'); d.pin = fd.get('pin'); }
    const r = await api('saveUser', d, { write: true });
    if (CL.ok(r)) { toast(r.message); closeModal(true); P.pengguna(); }
  };
  CL.acts.usrPin = (el) => {
    const u = S.usrAll.find((x) => x.user_id === el.dataset.id);
    modal('Reset PIN — ' + u.nama, html`<form data-form="resetPin" data-id="${u.user_id}"><p class="muted">PIN baru dibuat Owner, lalu pengguna wajib menggantinya saat login. Semua sesi lama pengguna ini dikeluarkan.</p>${field('PIN baru (6 angka)', html`<input type="password" name="pin" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required autocomplete="new-password">`)}<button class="btn btn-primary btn-block" type="submit">Reset PIN</button></form>`);
  };
  CL.forms.resetPin = async (form) => { const r = await api('resetPin', { user_id: form.dataset.id, pin: new FormData(form).get('pin') }, { write: true }); if (CL.ok(r)) { toast(r.message); closeModal(true); } };

  // ==========================================================================
  // PENGATURAN (Owner)
  // ==========================================================================
  const tarifRows = (t) => t.map((r, i) => html`<div class="grid2 tarif-row" style="align-items:end" data-i="${i}">
      ${field(r.sd === null ? 'Jarak terjauh' : (i === 0 ? 'Sampai dengan (km)' : 'Sampai dengan (km)'), r.sd === null ? html`<input type="text" value="lebih jauh dari itu" disabled>` : html`<input type="number" step="0.1" min="0.1" class="t-sd" value="${r.sd}" required>`)}
      <div class="row" style="gap:6px;align-items:end">${field('Ongkir (Rp)', html`<input type="number" min="0" step="500" class="t-tarif" value="${r.tarif}" required>`)}
      ${t.length > 2 && r.sd !== null ? html`<button type="button" class="btn btn-sm btn-ghost" data-act="tarifHapus" data-i="${i}" aria-label="Hapus baris">✕</button>` : ''}</div></div>`);
  const bacaTarif = () => $$('#tarifBox .tarif-row').map((el) => { const sd = $('.t-sd', el); return { sd: sd ? Number(sd.value) : null, tarif: Math.max(0, Number($('.t-tarif', el).value) || 0) }; });
  CL.acts.tarifTambah = () => { const t = bacaTarif(), akhir = t.pop(), sblm = t.length ? Number(t[t.length - 1].sd) || 0 : 0; t.push({ sd: sblm + 3, tarif: akhir.tarif }); t.push(akhir); mount($('#tarifBox'), tarifRows(t)); };
  CL.acts.tarifHapus = (el) => { const t = bacaTarif(); if (t.length <= 2) return; t.splice(Number(el.dataset.i), 1); mount($('#tarifBox'), tarifRows(t)); };

  P.pengaturan = function () {
    let shifts = []; try { shifts = JSON.parse(CL.cfg('SHIFT_LIST', '[]')); } catch (e) {}
    const c = (k, d) => CL.cfg(k, d);
    mount(view(), html`<div class="page-head"><h1>Pengaturan</h1></div>
      <form data-form="saveConfig" class="stack">
        <div class="card"><h3>Identitas usaha (tampil di struk)</h3>${field('Nama usaha', html`<input type="text" name="NAMA_USAHA" value="${c('NAMA_USAHA', '')}">`)}${field('Alamat', html`<input type="text" name="ALAMAT" value="${c('ALAMAT', '')}">`)}<div class="grid2">${field('Telepon', html`<input type="text" name="TELEPON" value="${c('TELEPON', '')}">`)}${field('Lebar kertas struk', html`<select name="LEBAR_STRUK">${opts([['58', '58 mm'], ['80', '80 mm']], c('LEBAR_STRUK', '58'))}</select>`)}</div>${field('Catatan kaki struk', html`<input type="text" name="FOOTER_STRUK" value="${c('FOOTER_STRUK', '')}">`)}</div>
        <div class="card"><h3>Ongkir antar-jemput</h3><p class="muted small">Tarif bertingkat menurut jarak. Baris dibaca dari atas: jarak yang <b>sama dengan atau kurang dari</b> batas memakai tarif baris itu. Baris terakhir berlaku untuk jarak yang lebih jauh.</p>
          <div id="tarifBox">${tarifRows(CL.tarifOngkir())}</div>
          <div class="row mt"><button type="button" class="btn btn-sm btn-ghost" data-act="tarifTambah">${icon('plus')} Tambah baris</button></div></div>
        <div class="card"><h3>Pengingat pelanggan tidur</h3><div class="grid3">${field('Kuning setelah (hari)', html`<input type="number" min="1" name="HARI_TIDUR" value="${c('HARI_TIDUR', 30)}">`)}${field('Merah setelah (hari)', html`<input type="number" min="1" name="HARI_TIDUR_MERAH" value="${c('HARI_TIDUR_MERAH', 60)}">`)}${field('Jeda setelah dihubungi (hari)', html`<input type="number" min="1" name="HARI_JEDA_HUBUNGI" value="${c('HARI_JEDA_HUBUNGI', 14)}">`)}</div></div>
        <div class="card"><h3>Shift</h3><p class="muted small">Aktifkan shift Malam saat sudah dibuka.</p>${shifts.map((s, i) => html`<div class="grid3" style="align-items:end"><label class="check"><input type="checkbox" name="sh_aktif_${i}" ${s.aktif !== false ? 'checked' : ''}> ${s.nama}</label>${field('Mulai', html`<input type="text" name="sh_mulai_${i}" value="${s.mulai}" pattern="[0-2][0-9]:[0-5][0-9]">`)}${field('Selesai', html`<input type="text" name="sh_selesai_${i}" value="${s.selesai}" pattern="[0-2][0-9]:[0-5][0-9]">`)}</div>`)}</div>
        <div class="card"><h3>Template WhatsApp</h3><p class="muted small">Kata dalam kurung kurawal diganti otomatis: {nama} {usaha} {nota} {total} {status_bayar} {estimasi} {info} {hari}</p>
          ${field('Struk digital', html`<textarea name="TPL_WA_STRUK">${c('TPL_WA_STRUK', '')}</textarea>`)}${field('Cucian siap', html`<textarea name="TPL_WA_SIAP">${c('TPL_WA_SIAP', '')}</textarea>`)}${field('Ajak kembali (pelanggan tidur)', html`<textarea name="TPL_WA_TIDUR">${c('TPL_WA_TIDUR', '')}</textarea>`)}</div>
        <button class="btn btn-primary btn-lg" type="submit">Simpan pengaturan</button></form>`);
  };
  CL.forms.saveConfig = async (form) => {
    const fd = new FormData(form); let shifts = []; try { shifts = JSON.parse(CL.cfg('SHIFT_LIST', '[]')); } catch (e) {}
    shifts = shifts.map((s, i) => ({ nama: s.nama, mulai: fd.get('sh_mulai_' + i) || s.mulai, selesai: fd.get('sh_selesai_' + i) || s.selesai, aktif: fd.get('sh_aktif_' + i) === 'on' }));
    const items = { SHIFT_LIST: JSON.stringify(shifts) };
    ['NAMA_USAHA', 'ALAMAT', 'TELEPON', 'LEBAR_STRUK', 'FOOTER_STRUK', 'HARI_TIDUR', 'HARI_TIDUR_MERAH', 'HARI_JEDA_HUBUNGI', 'TPL_WA_STRUK', 'TPL_WA_SIAP', 'TPL_WA_TIDUR'].forEach((k) => { items[k] = String(fd.get(k) == null ? '' : fd.get(k)); });
    const tarif = bacaTarif();
    if (tarif.some((r) => r.sd !== null && !(r.sd > 0))) return toast('Batas jarak harus lebih dari 0 km.', 'error');
    items.ONGKIR_TARIF = JSON.stringify(tarif);
    const r = await api('saveConfig', { items }, { write: true });
    if (CL.ok(r)) { S.boot.config = r.data; toast(r.message); }
  };

  // ==========================================================================
  // MENU LAINNYA (untuk HP)
  // ==========================================================================
  P.more = function () {
    const items = [['shift', 'clock', 'Shift & kas'], ['piutang', 'wallet', 'Piutang'], ['mesin', 'box', 'Mesin'], ['target', 'chart', 'Target'], ['absensi', 'clock', 'Absensi'], ['promo', 'tag', 'Promo & kontrak'], ['layanan', 'tag', 'Layanan & harga'], ['stok', 'box', 'Stok'], ['keuangan', 'wallet', 'Pembelian & biaya'], ['laporan', 'chart', 'Laporan'], ['aset', 'box', 'Aset'], ['notifikasi', 'wa', 'Notifikasi WhatsApp'], ['impor', 'upload', 'Impor data lama'], ['karyawan', 'truck', 'Karyawan'], ['pengguna', 'shield', 'Pengguna'], ['pengaturan', 'cog', 'Pengaturan']].filter((x) => CL.canSee(x[0]));
    mount(view(), html`<div class="page-head"><h1>Menu</h1></div><div class="list">${items.map((x) => html`<button class="item-card" data-act="nav" data-v="${x[0]}"><div class="l1"><span class="row">${icon(x[1])} ${x[2]}</span>${icon('chev')}</div></button>`)}
      <button class="item-card" data-act="printerForm"><div class="l1"><span class="row">${icon('print')} Atur printer</span>${icon('chev')}</div></button>
      <button class="item-card" data-act="pinForm"><div class="l1"><span class="row">${icon('shield')} Ganti PIN</span>${icon('chev')}</div></button>
      <button class="item-card" data-act="logout"><div class="l1"><span class="row" style="color:var(--danger)">${icon('out')} Keluar</span></div></button></div>`);
  };

  // ==========================================================================
  // INPUT TERIKAT (data-bind)
  // ==========================================================================
  const reloadOrders = CL.debounce(() => loadOrders(), 400);
  CL.onInput = function (e) {
    const t = e.target, b = t.dataset && t.dataset.bind; if (!b) return;
    const v = t.type === 'checkbox' ? t.checked : t.value;
    const root = b.split('.')[0];
    if (root === 'pos') {
      setPath(S, b, v);
      if (b === 'pos.q') return searchPel();
      if (b === 'pos.tanpaSetrika') { S.pos.tanpaSetrika = el.checked; return; }
      if (b === 'pos.kurir' || b === 'pos.jadwal' || b.startsWith('pos.np.') || b === 'pos.alamat' || b === 'pos.catatan') return;
      if (b === 'pos.berat') { selfSesuaikanMesin(); return posRefresh(); }
      if (b === 'pos.jarak' || b === 'pos.ongkirManual' || b === 'pos.diskon' || b.startsWith('pos.items.') || b === 'pos.custom' || b === 'pos.diterima') return posRefresh();
    } else if (root === 'ord') { S.ord.q = v; reloadOrders(); }
    else if (root === 'pel') { S.pel.q = v; clearTimeout(S.pelT); S.pelT = setTimeout(async () => { const r = await api('listPelanggan', { q: v, limit: 150 }); if (r.success && S.pelData) { S.pelData.all = r.data; pelList(); const i = $('[data-bind="pel.q"]'); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } } }, 350); }
  };
})();
