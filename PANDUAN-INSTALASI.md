# Panduan Instalasi Cemara Laundry (untuk pemula)

Aplikasi ini terdiri dari **dua bagian** yang dipasang terpisah, dan keduanya **gratis**:

| Bagian | Isi | Tempat |
|---|---|---|
| **Backend** (otak + database) | file `Kode.gs` dan `appsscript.json` | Google Apps Script + Google Sheets (akun Google Anda) |
| **Frontend** (tampilan) | isi file ZIP ini (`index.html`, folder `css`, `js`, `img`, dst.) | GitHub → Vercel |

Alurnya: **A. Backend → B. Hubungkan → C. GitHub → D. Vercel → E. Login pertama → F. Pengaturan lanjutan.**
Siapkan: akun Google, akun GitHub, akun Vercel (boleh masuk pakai akun GitHub). Waktu: ±45 menit.

---

## A. Pasang backend di Google (±10 menit)

1. Buka <https://script.google.com> → **Proyek baru**. Beri nama `Cemara Laundry API`.
2. Di panel kiri, klik **Setelan Proyek (⚙)** → centang **"Tampilkan file manifes appsscript.json di editor"**.
3. Kembali ke **Editor (`< >`)**:
   - Klik file `Kode.gs` → hapus semua isinya → tempel isi file **Kode.gs** yang saya kirim → **Simpan (💾)**.
   - Klik `appsscript.json` → hapus isinya → tempel isi file **appsscript.json** → **Simpan**.
4. Di bagian atas, pilih fungsi **`setupAppEnvironment`** → klik **Jalankan (▶)**.
   - Muncul "Perlu otorisasi" → **Tinjau izin** → pilih akun Google Anda → **Lanjutan** → **Buka Cemara Laundry API (tidak aman)** → **Izinkan**. (Peringatan ini normal: skrip buatan sendiri belum diverifikasi Google.)
5. Setelah selesai, lihat **Log eksekusi** di bawah. Anda akan melihat:
   ```
   🔐 AKUN OWNER (catat sekarang — hanya tampil sekali!)
      Username : owner
      PIN awal : ######
   ```
   **Catat PIN awal itu.** Setup ini aman dijalankan ulang (tidak menimpa data dan PIN).
6. Spreadsheet database otomatis dibuat di Google Drive Anda (nama dan link ada di log).

### Menerbitkan sebagai Web App
1. Klik **Deploy (Terapkan) → Deployment baru → ikon ⚙ → Aplikasi web**.
2. Isi: **Jalankan sebagai: Saya (akun Anda)**, **Yang memiliki akses: Siapa saja**.
3. Klik **Deploy** → salin **URL Aplikasi Web** yang berakhiran **`/exec`**. Simpan dulu.

> ⚠️ Setiap kali Anda mengubah `Kode.gs` di kemudian hari: **Deploy → Kelola deployment → ✏ Edit → Versi: Versi baru → Deploy**. URL `/exec` tidak berubah.
> ⚠️ Jangan menambah orang lain sebagai *editor* proyek Apps Script — editor bisa melihat Properti Skrip (tempat token disimpan).

---

## B. Hubungkan frontend ke backend (1 menit)

Ekstrak file ZIP frontend. Buka `js/config.js` dengan Notepad dan ganti:

```js
GAS_URL: 'https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOYMENT/exec'
```
dengan URL `/exec` Anda tadi. Simpan. (Ini satu-satunya hal yang diisi di file. URL ini bukan rahasia.)

---

## C. Unggah ke GitHub (±15 menit)

### C1. Buat repository
1. Daftar/masuk <https://github.com> → klik **+ → New repository**.
2. Nama: `cemara-laundry`. Pilih **Private** (disarankan; Vercel tetap bisa membacanya). **Jangan** centang README/gitignore. → **Create repository**.

### C2. Cara termudah: GitHub Desktop (tanpa mengetik perintah)
1. Pasang <https://desktop.github.com>, masuk dengan akun GitHub.
2. **File → Add local repository** → pilih **folder hasil ekstrak ZIP** (folder yang **langsung berisi `index.html`**). Jika diminta "bukan repository" → klik **create a repository** → **Create**.
3. Tulis ringkasan `Pertama` → **Commit to main** → **Publish repository** (hilangkan centang "Keep this code private" hanya bila Anda ingin publik).

### C2 (alternatif): lewat terminal
1. Buka folder hasil ekstrak. **Pastikan Anda berada di folder yang langsung berisi `index.html`**:
   - Windows: ketik `cmd` di bilah alamat Explorer folder itu, lalu jalankan `dir`
   - Mac/Linux: `ls`
   - Daftar harus menampilkan **`index.html`** paling awal. Kalau yang tampil hanya satu folder lagi, masuk dulu ke folder itu (`cd namafolder`).
2. Jalankan satu per satu:
   ```
   git init
   git add .
   git commit -m "Pertama"
   git branch -M main
   git remote add origin https://github.com/USERNAME/cemara-laundry.git
   git push -u origin main
   ```
3. Jika diminta sandi: GitHub tidak menerima sandi akun. Buat **Personal Access Token**: GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate → centang `repo` → salin → tempel sebagai sandi.

Buka halaman repository di GitHub: harus terlihat `index.html` langsung di daftar paling atas (bukan di dalam folder lain). Kalau tidak, situs nanti 404.

---

## D. Terbitkan lewat Vercel (±5 menit)

1. Buka <https://vercel.com> → **Sign up with GitHub**.
2. **Add New → Project** → pilih `cemara-laundry` → **Import** (jika tidak muncul: *Adjust GitHub App Permissions* dan beri akses repo).
3. **Framework Preset: Other**. Kosongkan Build Command dan Output Directory. → **Deploy**.
4. Setelah ±1 menit Anda mendapat alamat `https://cemara-laundry-xxxx.vercel.app`. Itulah aplikasi Anda.
5. Update berikutnya: ganti file di folder → di GitHub Desktop **Commit → Push** → Vercel otomatis menerbitkan ulang.
   Setelah mengubah file situs, ubah angka `VERSI` di `sw.js` (mis. `cemara-v2`) agar HP pengguna memuat versi baru.

---

## E. Login pertama

1. Buka alamat Vercel Anda. Masuk: **username `owner`**, **PIN awal** dari log tadi.
2. Aplikasi memaksa Anda membuat **PIN baru pribadi** (6 angka, bukan 123456/tanggal lahir).
3. Menu **Pengguna** → tambah **Supervisor** dan **Kasir** (masing-masing PIN awal; mereka wajib menggantinya saat login pertama).
4. Menu **Pengaturan** → isi nama usaha, alamat, telepon, lebar kertas struk (58/80 mm).
5. Menu **Layanan & Harga** → cek harga (sudah terisi dari poster; bisa diubah kapan saja).
6. Kasir: buka **Shift & Kas** → buka shift → mulai transaksi di **Kasir**.

### Pasang di HP seperti aplikasi (PWA)
- **Android (Chrome):** buka alamat aplikasi → menu ⋮ → **Pasang aplikasi / Tambahkan ke layar utama** (atau menu pengguna → **Pasang aplikasi**).
- **iPhone (Safari):** tombol **Bagikan** → **Tambah ke Layar Utama**.
- Data tetap tersimpan di server; saat offline muncul banner dan transaksi tidak bisa disimpan sampai tersambung.

---

## F. Pengaturan lanjutan

### F1. Cetak struk
Menu pengguna (kanan atas, atau Menu di HP) → **Atur printer**:
- **Dialog cetak browser** – untuk printer USB/komputer kasir. Selalu tersedia.
- **Bluetooth langsung** – printer thermal Bluetooth (BLE), Chrome/Edge di Android/PC.
- **RawBT** – pasang aplikasi RawBT (Android) untuk printer Bluetooth klasik; pilih mode RawBT.
Jika satu cara gagal, sistem otomatis memakai dialog cetak browser. Struk memuat **QR verifikasi**; pelanggan bisa memindainya untuk memastikan struk asli.
Pengaturan ini tersimpan per perangkat.

### F2. WhatsApp otomatis (Fonnte) — opsional
> Fonnte adalah layanan pihak ketiga (ada paket gratis terbatas/berbayar). Tanpa ini, tombol **WhatsApp** di aplikasi tetap bekerja gratis dengan membuka chat WhatsApp untuk dikirim manual.
1. Daftar di <https://fonnte.com>, hubungkan nomor WhatsApp usaha, salin **token** perangkat.
2. Di editor Apps Script jalankan fungsi **`pasangPemicuNotifikasi`** sekali (membuat pemicu kirim tiap 1 menit; perlu izin tambahan, setujui).
3. Di aplikasi (login Owner): menu **Notifikasi WA** → tempel token → **Simpan token**. Token disimpan di Properti Skrip server, **tidak pernah** tampil lagi, tidak ada di Sheets maupun GitHub.
4. Centang **Aktifkan WhatsApp otomatis** dan pilih pesan yang dikirim (cucian siap, struk digital). Atur jeda antar pesan (disarankan 5 detik+ agar nomor aman).
5. Menu **Piutang** → *Antrekan pengingat semua* untuk menagih lewat WhatsApp. Menu **Notifikasi WA** → *Antrekan hingga 20 pesan* untuk mengajak pelanggan "tidur" kembali.
Pelanggan yang di-opt-out tidak dikirimi pesan promosi.

### F3. Impor data pelanggan lama
Menu **Impor data lama** (Owner):
- **Dari Google Sheets lama** (harus di akun Google yang sama): tempel link/ID → **Pindai** (hanya menghitung, belum menulis) → cek hasil → **Jalankan impor**. Sheet lama hanya dibaca, tidak diubah.
- **Dari CSV/Excel**: tempel baris `nama, hp, alamat, catatan` → Pindai → Jalankan.
Aman diulang (tidak menggandakan; kunci = nomor HP yang dinormalisasi `08…`/`62…`). **Ulangi tepat sebelum pindah penuh** untuk menangkap pelanggan baru dari aplikasi lama.
Yang **tidak** ikut: sesi login lama dan akun staf lama (buat ulang di menu Pengguna).

### F4. Halaman publik untuk pelanggan
- `https://alamat-anda/harga.html` — daftar harga (dari data layanan terkini) + tombol WhatsApp. Cocok ditempel di bio/QR di outlet.
- `https://alamat-anda/cek.html` — pelanggan mengetik nomor nota untuk melihat status; QR di struk membuka halaman ini untuk memverifikasi keaslian struk (nama disamarkan).

### F5. Laporan & keuangan
- **Stok**: catat barang & pembelian; barang bertipe "Perlengkapan" terjual di kasir otomatis mengurangi stok; peringatan saat menipis.
- **Pembelian & Biaya**: pembelian stok dan pengeluaran (listrik, air, gaji, sewa…).
- **Aset**: mesin/peralatan dengan penyusutan garis lurus.
- **Laporan & BEP** (Owner): omzet, biaya, laba bersih, titik impas, target omzet, ekspor CSV dan cetak.

### F6. Keamanan & perawatan
- Semua rahasia (kunci sesi, PIN ter-hash, token Fonnte, kunci QR) hanya di **Properti Skrip**; `config.js` hanya berisi URL.
- Lupa PIN Owner → di editor Apps Script jalankan **`resetPinOwner`** (PIN baru muncul di log).
- Curiga akun bocor / semua perlu login ulang → jalankan **`rotasiSecretSesi`**.
- Pengguna keluar-masuk: menu pengguna → **Keluar dari semua perangkat**.
- Cadangan: spreadsheet database ada di Google Drive Anda; **File → Buat salinan** sebulan sekali.

---

## Masalah umum

| Gejala | Penyebab & solusi |
|---|---|
| Situs 404 di Vercel | `index.html` tidak berada di akar repository. Ulangi bagian C dan cek di GitHub. |
| Layar login: "Alamat server belum diisi" | `js/config.js` belum diisi URL `/exec`, atau belum di-commit/push. |
| "Tidak bisa terhubung" saat login | URL salah / deployment belum "Siapa saja" / belum Deploy versi baru setelah mengubah kode. |
| Setelah update kode tidak berubah | Deploy → Kelola deployment → Edit → **Versi baru** → Deploy. |
| Tampilan lama muncul di HP | Naikkan `VERSI` di `sw.js`, push, lalu tutup & buka lagi aplikasi. |
| Bluetooth tidak bisa memilih printer | Pakai Chrome/Edge (bukan Safari/iPhone). Alternatif: mode RawBT atau dialog cetak browser. |
| WhatsApp tidak terkirim | Cek menu **Notifikasi WA**: token tersimpan? "Aktifkan" dicentang? pemicu sudah dipasang? lihat kolom respons pada riwayat antrean. Kuota/langganan Fonnte aktif? |
| Layar kosong/error saat membuka HP lama | Hapus data situs di browser lalu muat ulang. |
| Font tampak berbeda saat offline | Font Google dimuat dari internet; fungsi tetap normal. |

Batas gratis Google Apps Script cukup untuk satu outlet UMKM. Bila nanti outlet bertambah, aplikasi sudah memakai cache dan antrean agar tetap cepat.
