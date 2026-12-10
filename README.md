# Cemara Laundry — Frontend

Aplikasi kasir & manajemen laundry (self service, kiloan, antar-jemput). Frontend statis (HTML/CSS/JS murni) yang berbicara dengan backend Google Apps Script + Google Sheets.

- Mulai di **PANDUAN-INSTALASI.md** (langkah demi langkah untuk pemula).
- Satu-satunya file yang harus Anda ubah: `js/config.js` → isi `GAS_URL`.
- Halaman: `index.html` (aplikasi staf), `harga.html` (publik), `cek.html` (cek status & verifikasi struk).
- PWA: `manifest.webmanifest` + `sw.js`. Naikkan `VERSI` di `sw.js` setiap memperbarui file.
- Deploy: GitHub → Vercel (Framework: Other, tanpa build). `vercel.json` sudah disertakan.
