# DriveKas — Aplikasi Keuangan Driver Online & Offline

Aplikasi web modern untuk mencatat dan memantau pendapatan driver **GoCar, Grab, dan Offline**, lengkap dengan pengeluaran harian, riwayat servis kendaraan, grafik interaktif, serta kalkulator **Order Offline** berbasis peta satelit.

## Fitur Utama

- **Beranda Modern**: Ringkasan KPI bulanan (Penerimaan Order, Pengeluaran Harian, Biaya Servis, Pendapatan Bersih), rasio efisiensi per KM, carousel promo/ringkasan, dan kartu rute destinasi teratas.
- **Aktivitas Order**: Pencatatan, pencarian, filter platform & bulan, edit/hapus transaksi order dengan perhitungan otomatis `Penerimaan Bersih = Tarif Bruto - Potongan + Tip`.
- **Biaya & Perawatan**: Log pengeluaran harian berdasarkan kategori dan pelacak servis/ganti oli kendaraan (`Servis berikutnya`).
- **Order Offline (Peta Satelit)**:
  - 3 titik interaktif: **Titik Mulai**, **Titik Jemput**, dan **Titik Tujuan** (cari alamat, tombol GPS, atau ketuk/geser langsung di peta satelit ArcGIS World Imagery).
  - Rute jalan & jarak otomatis via **OSRM** (dengan fallback estimasi jarak lurus ×1,25).
  - Tarif otomatis **Rp 7.500 / KM** (dapat diubah langsung) dengan pilihan mode **Jemput + Antar** atau **Antar Saja**.
  - Pilihan estimasi tarif tol **Golongan I (2026)** Jabodetabek/Banten + tol manual & parkir.
  - Tombol **Buka Google Maps** (navigasi/cek lalu lintas real-time), **Salin Quote WA**, dan **Simpan ke Aktivitas**.
- **Profil & Backup**: Ringkasan kumulatif, **Tier Performa**, ekspor **CSV**, backup/restore **JSON**, dan tombol reset ke data Excel awal.

## Struktur Folder Modular

```text
drivekas-app/
├── manifest.webmanifest        # Konfigurasi PWA agar bisa diinstal di HP/PC
├── sw.js                       # Service Worker PWA (cache & dukungan instalasi)
├── index.html                  # Struktur utama HTML & tampilan
├── css/
│   └── styles.css              # Styling kustom, gradasi, kartu & animasi
├── js/
│   ├── data.js                 # Data awal Excel, tarif tol Gol. I & preset titik
│   ├── state.js                # Manajemen state, localStorage, formatter & ekspor CSV
│   ├── charts.js               # Grafik Chart.js (tren harian, layanan, biaya)
│   ├── offline-map.js          # Peta satelit Leaflet, rute OSRM & kalkulator Rp 7.500/KM
│   └── app.js                  # Navigasi, render halaman, modal & event listener
├── assets/
│   ├── img/
│   │   ├── logo.png            # Logo Go Exspress Sangkura (512×512, tema Navy–Oranye)
│   │   ├── logo-192.png        # Ikon aplikasi / header (192×192)
│   │   └── favicon.png         # Favicon browser (64×64)
│   └── data/
│       └── driver_seed.json    # Salinan data bersih hasil ekspor Excel
├── .gitignore
└── README.md
```

## Cara Upload ke GitHub & Aktifkan GitHub Pages

1. Buat repository baru di GitHub (misalnya `drivekas-app`).
2. Ekstrak file ZIP ini, lalu upload seluruh isi folder `drivekas-app/` ke repository tersebut (bisa lewat tombol **Add file → Upload files** di web GitHub, atau via Git CLI):
   ```bash
   git init
   git add .
   git commit -m "Initial commit: DriveKas modular web app"
   git branch -M main
   git remote add origin https://github.com/USERNAME/drivekas-app.git
   git push -u origin main
   ```
3. Di repository GitHub, buka **Settings → Pages**.
4. Pada bagian **Source**, pilih **Deploy from a branch** → pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
5. Tunggu 1–2 menit, aplikasi Anda langsung aktif online dan bisa dibuka dari HP maupun laptop!
6. Buka tautan GitHub Pages di Chrome Android/Desktop, lalu ketuk **⋮ → Instal aplikasi** (sudah dilengkapi `manifest.webmanifest`, `sw.js`, dan ikon maskable agar dapat diinstal penuh seperti aplikasi native).

## Catatan

- Semua data transaksi yang Anda tambah/ubah disimpan secara lokal di `localStorage` browser perangkat Anda.
- Gunakan fitur **Unduh Backup JSON** di menu **Profil** secara berkala untuk menyimpan cadangan data.
- Estimasi tol pada menu **Order Offline** menggunakan referensi tarif Golongan I (2026); selalu verifikasi tarif tol/lalu lintas real-time melalui tombol **Buka Google Maps**.
