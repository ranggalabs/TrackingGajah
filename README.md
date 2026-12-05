# 🐘 Kawal Tanggap Gajah (GT02A / Protokol GT06)

Sistem Informasi Pelacakan dan Analitik Pergerakan Gajah Sumatera (**Kawal Tanggap Gajah**) berbasis perangkat **GPS Tracker GT02A (`XY03D-1-09404`)**, **Protokol Biner GT06**, **NestJS 11**, **MongoDB Atlas**, dan **React + Vite + Leaflet** dengan antarmuka **Soft Neumorphic & Electric Blue Gradient**.

---

## ✨ Fitur Utama

1. **Penerimaan & Sinkronisasi Data Ganda (*Dual-Mode Ingestion*)**:
   * **GT06 Binary TCP Socket Listener (`Port 7018`)**: Menerima paket biner langsung dari perangkat GT02A mencakup *Login Packet* (`0x01`), *Location Packet* (`0x12`/`0x22`), dan *Heartbeat/Status Packet* (`0x13`). *Login* dan *Heartbeat* dibalas *Acknowledgement* (`ACK`) dengan CRC-ITU.
   * **Dyegoo Cloud Auto-Sync Bridge**: Sinkronisasi otomatis posisi *real-time* (`GetTracking`) serta impor riwayat perjalanan (`GetDevicesHistory`) langsung dari server perangkat fisik tanpa memerlukan konfigurasi SMS berulang atau *port-forwarding* manual.

2. **Visualisasi Peta Rute & *Interactive Route Playback Player***:
   * Menampilkan garis jejak perjalanan (*route polyline*) lengkap dengan penanda **Titik Awal (`S` Hijau)**, **Titik Waypoint Kecepatan (Biru & Oranye)**, serta **Posisi Akhir/Terkini (🐘 Biru Gradien)**.
   * **Pemutar Ulang Perjalanan (*Route Playback*)**: Animasi pergerakan *marker* menyusuri rute berdasarkan urutan waktu dengan tombol *Play/Pause*, *Time Scrubber Slider*, dan pengatur kecepatan putar (`1x`, `2x`, `5x`, `10x`).
   * **Filter Tanggal**: Menampilkan perjalanan pada tanggal tertentu atau seluruh riwayat.

3. **Pengolahan Data & Analitik Matematis Harian**:
   * **Jarak Tempuh Harian (`km`) dengan Rumus *Haversine***: Menghitung akumulasi jarak tempuh dari rangkaian titik koordinat lintang dan bujur.
   * **Luas Area Jelajah (*Home Range / Bounding Box*)**: Mengestimasi luas cakupan wilayah pergerakan harian dalam satuan **Hektar (`Ha`)** dan **$\text{km}^2$**.
   * **Statistik Kecepatan & Durasi**: Menghitung kecepatan rata-rata saat bergerak (*Average Moving Speed*), kecepatan puncak (*Max Speed*), serta durasi aktif bergerak vs diam.
   * **Rasio Kualitas Sinyal (`GPS Satelit` vs `LBS BTS`)**: Mengukur persentase titik koordinat yang dikunci oleh satelit GPS murni (`dataType = 1`) dibandingkan triangulasi menara BTS (`dataType = 2`).

4. **Keamanan, Multi-Tenancy, & Ekspor Laporan Skripsi**:
   * Autentikasi berbasis **JWT (`Passport-JWT`)**, enkripsi kata sandi `bcrypt`, dan isolasi data *multi-tenant* (`companyGuid`). Sesi dashboard disimpan di *cookie httpOnly*; akun dikelola admin dan setiap percobaan login dicatat.
   * Fitur **Ekspor CSV (Excel)** untuk tabel rekapitulasi analitik harian maupun log titik koordinat harian.

---

## 🏗️ Arsitektur & Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Backend Framework** | NestJS v11 + TypeScript v5.7 |
| **Database & ODM** | MongoDB Atlas + Mongoose v8 |
| **TCP Listener & Parser** | Node.js `net.Server` (Protokol Biner GT06 + CRC16 ITU-T) |
| **Frontend Framework** | React 18 + Vite 6 + TypeScript |
| **Peta Geospasial** | Leaflet + React-Leaflet (pilihan peta: Standar OpenStreetMap; Polos, Seimbang, Satelit dari Esri) |
| **Desain UI/UX** | Tailwind CSS + Soft Neumorphic UI Kit |
| **Validasi & Dokumentasi** | `class-validator`, `class-transformer`, Swagger OpenAPI (`/v1/docs`) |

Proyek ini **tidak memakai Docker, RabbitMQ, Nginx, maupun *tunnel***. Jalur Dyegoo tidak memerlukan *tunnel*. Bila perangkat GT02A fisik ingin mengirim data langsung ke port `7018`, komputer ini harus bisa dijangkau perangkat dari jaringan seluler, dan penyiapannya tidak disertakan dalam proyek.

```text
+-----------------------------------------------------------------------+
| Perangkat Fisik GPS Tracker GT02A (XY03D-1-09404)                     |
+-------------------+-----------------------------------+---------------+
                    |                                   |
      [Paket Biner GT06 via TCP]             [Dyegoo Cloud Bridge]
                    |                                   |
                    v                                   v
+-------------------+-----------------------------------+---------------+
| Backend NestJS 11 (Port 3000 & TCP Port 7018)                         |
|  ├── Gt02aListenerService & Gt06Parser (0x01, 0x12, 0x13 + ACK)       |
|  ├── DyegooSyncService (Live Position & History Importer)             |
|  ├── HistoriesService (Haversine Distance & Daily Analytics Engine)   |
|  └── AuthModule & GpsModule (JWT Guard, Multi-Tenancy)                |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
                      [MongoDB Atlas Cloud Cluster]
             (users, gps, histories, dailyhistories, latesthistories)
                                    |
                                    v
+-----------------------------------+-----------------------------------+
| Frontend Dashboard React + Vite + Leaflet (Port 5173)                 |
|  ├── Login & Register Page (Foto Gajah Bergantian + Form)             |
|  ├── Interactive Route Map & Route Playback Player (1x - 10x)         |
|  ├── Daily Analytics Charts (Speed Profile, Daily Distance, GPS Fix%) |
|  └── One-Click CSV Exporter for Thesis Analysis                       |
+-----------------------------------------------------------------------+
```

Diagram perancangan (ERD, diagram konteks, DFD, skema relasi, *use case*, *activity*, *sequence*, dan *class diagram*) ada di folder [`gambar/`](gambar/). Setiap diagram tersedia sebagai `.png` dan `.drawio` (bisa diedit di [app.diagrams.net](https://app.diagrams.net/)).

---

## 📂 Struktur Direktori

```text
TrackingGajah/
├── src/
│   ├── main.ts                                 # Entry point NestJS, ValidationPipe, & Swagger
│   ├── app.module.ts                           # Root module & koneksi MongoDB
│   ├── common/                                 # Interceptor, ExceptionFilter, Guards, Middleware
│   └── app/
│       ├── auth/                               # Modul autentikasi JWT (/v1/users)
│       ├── gps/                                # Modul manajemen perangkat pelacak (/v1/gps)
│       ├── histories/                          # Modul riwayat & analitik Haversine (/v1/histories)
│       ├── listener/                           # TCP Listener GT06 (Port 7018) & DyegooSyncService
│       └── users/                              # Skema Mongoose pengguna
├── frontend/
│   ├── index.html                              # Halaman induk dashboard
│   ├── src/
│   │   ├── App.tsx                             # Dashboard utama, analitik, & Route Playback
│   │   ├── components/
│   │   │   ├── LoginPage.tsx                   # Halaman Login & Registrasi (kiri foto, kanan form)
│   │   │   ├── PhotoCarousel.tsx               # Foto gajah berganti tiap 5 detik di halaman login
│   │   │   └── ElephantMap.tsx                 # Komponen peta Leaflet, rute polyline, & marker
│   │   ├── assets/login/                       # Foto (versi diperkecil) & logo halaman login
│   │   ├── types/index.ts                      # Definisi tipe data TypeScript
│   │   └── index.css                           # Styling Neumorphic
│   └── vite.config.ts                          # Konfigurasi Vite & proxy API /v1
├── gambar/                                     # Diagram perancangan (.png & .drawio)
├── image/                                      # Foto & logo asli (ukuran penuh)
├── test/
│   └── gt02a-simulator.ts                      # Simulator pengiriman paket biner GT06
├── .env.example                                # Contoh konfigurasi environment variables
├── start-all.bat                               # Launcher 1-klik (Backend + Frontend + Browser)
├── rules.md                                    # Dokumen spesifikasi standar teknis backend
└── agents.md                                   # Aturan arsitektur & standar kode proyek
```

---

## 🚀 Cara Instalasi & Menjalankan Sistem

**Prasyarat:** Node.js 20.19 atau lebih baru dan database MongoDB (Atlas atau lokal). Docker tidak diperlukan.

### 1. Konfigurasi Environment (`.env`)
Salin berkas `.env.example` menjadi `.env`, lalu sesuaikan `MONGODB_URI` dan kredensial perangkat:

```powershell
copy .env.example .env
```

> Backend membaca `.env` lebih dulu, lalu memakai `.env.example` sebagai cadangan untuk kunci yang belum diisi. Jangan menaruh rahasia asli di `.env.example` karena berkas itu ikut ter-*commit*.

| Variabel | Kegunaan |
| :--- | :--- |
| `PORT`, `APP_PREFIX` | Port REST API (`3000`) dan awalan URL (`v1`). *Proxy* Vite mengarah ke port `3000`. |
| `MONGODB_URI` | Alamat koneksi database. |
| `JWT_SECRET`, `JWT_EXPIRATION` | Kunci dan masa berlaku token. |
| `SWAGGER_USER`, `SWAGGER_PASSWORD` | *Basic auth* untuk halaman dokumentasi API. |
| `GT02A_TCP_PORT` | Port *TCP listener* perangkat (`7018`). |
| `DYEGOO_ENABLED` | Isi `false` untuk mematikan sinkronisasi Dyegoo. |
| `DYEGOO_DEVICE_SN`, `DYEGOO_DEVICE_IMEI`, `DYEGOO_DEVICE_ID`, `DYEGOO_USER_ID` | Identitas perangkat dan akun di Dyegoo. |
| `DYEGOO_PASSWORD` | Kata sandi akun Dyegoo (rahasia). |
| `DYEGOO_POLL_INTERVAL_MS` | Jeda sinkronisasi otomatis dalam milidetik. |

Kunci lain yang mungkin ada di `.env` (`RABBITMQ_*`, `REFRESH_TOKEN_*`, `OPENCAGE_API_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `AWS_*`) disiapkan untuk fitur yang belum dibuat dan **belum dibaca oleh kode**.

### 2. Instal Dependensi (sekali di awal)

```powershell
npm install
cd frontend
npm install
cd ..
```

### 3. Menjalankan dengan 1x Klik (Khusus Windows)
Klik 2x pada berkas **`start-all.bat`**. Skrip ini akan otomatis:
1. Menjalankan **Backend NestJS** (`http://localhost:3000/v1` & TCP Listener `Port 7018`).
2. Menjalankan **Frontend React + Vite** (`http://localhost:5173`).
3. Membuka browser secara otomatis ke halaman Login dashboard.

### 4. Menjalankan Secara Manual via Terminal

**Terminal 1 — Backend NestJS:**
```powershell
npm run start:dev
```

**Terminal 2 — Frontend React + Vite:**
```powershell
cd frontend
npm run dev
```

Buka **`http://localhost:5173`** di browser Anda.

### 5. Memeriksa *Build*

```powershell
npm run build
cd frontend
npm run build
```

### 6. Simulator Perangkat (Tanpa Alat Fisik)

Saat backend sedang berjalan, buka terminal lain:

```powershell
npx ts-node test/gt02a-simulator.ts
```

> ⚠️ Simulator memakai **IMEI kalung asli** dan menulis koordinat contoh serta status baterai/sinyal contoh ke database yang sedang tersambung. Gunakan database uji agar data penelitian tidak tercampur.

---

## 🔑 Akun Demo Default

Saat pertama kali dijalankan, sistem otomatis menyiapkan akun berikut:

| Jenis Akun | Email / ID Login | Password |
| :--- | :--- | :--- |
| **Akun Perangkat GT02A** | `28044909404` *(atau `355228044909404`)* | Tidak dicantumkan di sini; tanyakan pemilik proyek |
| **Akun Administrator** | `admin@trackinggajah.com` | `password123` |

> ⚠️ Akun bawaan ini hanya untuk demo di komputer lokal. Jangan dipakai pada server yang bisa diakses publik.

---

## 📡 Daftar Endpoint REST API Utama

Dokumentasi interaktif Swagger tersedia di: **`http://localhost:3000/v1/docs`** (memakai `SWAGGER_USER` dan `SWAGGER_PASSWORD`).

| Method | Endpoint | Proteksi | Deskripsi |
| :---: | :--- | :---: | :--- |
| `POST` | `/v1/users/logout` | Publik | Keluar dan menghapus cookie sesi |
| `GET` | `/v1/users/accounts` | Admin | Daftar pengguna organisasi |
| `POST` | `/v1/users/accounts` | Admin | Menambah pengguna |
| `PATCH` | `/v1/users/accounts/:guid/status` | Admin | Mengaktifkan atau menonaktifkan pengguna |
| `GET` | `/v1/users/login-history` | Admin | 50 riwayat login terakhir |
| `POST` | `/v1/users/login` | Publik | Login dengan Email atau ID Alat & mendapatkan JWT |
| `GET` | `/v1/users/profile` | JWT | Mendapatkan profil pengguna aktif |
| `GET` | `/v1/gps/all/paginate` | JWT | Daftar perangkat pelacak milik organisasi (`companyGuid`) |
| `GET` | `/v1/gps/:id` | JWT | Rincian satu perangkat |
| `POST` | `/v1/gps` | JWT | Mendaftarkan unit perangkat GT02A baru |
| `POST` | `/v1/gps/backup` | Admin | Mencadangkan riwayat lokasi ke koleksi `historybackups` |
| `DELETE` | `/v1/gps/:id` | JWT | Menghapus data perangkat pelacak |
| `GET` | `/v1/histories/analytics/:deviceGuid` | JWT | Analitik harian (Jarak *Haversine*, Kecepatan, Luas Jelajah, GPS vs LBS) |
| `GET` | `/v1/histories/raw/:deviceGuid?date=YYYY-MM-DD` | JWT | Daftar titik koordinat rute berdasarkan filter tanggal |
| `GET` | `/v1/histories/daily/:deviceGuid?date=YYYY-MM-DD` | JWT | Rute harian (saat ini dibaca dari koleksi `histories`) |
| `GET` | `/v1/histories/last/:deviceGuid` | JWT | Posisi *real-time* terakhir dari koleksi `latesthistories` |

---

## 📐 Rumus Pengolahan Data Analitik

### 1. Perhitungan Jarak Tempuh (*Haversine Formula*)
Jarak permukaan bumi ($d$) antara dua titik koordinat berurutan $(\phi_1, \lambda_1)$ dan $(\phi_2, \lambda_2)$ dengan jari-jari bumi $R = 6.371\,\text{km}$:

$$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cdot\cos(\phi_2)\cdot\sin^2\left(\frac{\Delta\lambda}{2}\right)$$

$$c = 2 \cdot \text{atan2}\left(\sqrt{a}, \sqrt{1-a}\right), \quad d = R \cdot c$$

### 2. Estimasi Luas Area Jelajah (*Bounding Box Home Range*)
Dihitung dari selisih lintang $(\phi_{\max} - \phi_{\min})$ dan bujur $(\lambda_{\max} - \lambda_{\min})$ harian yang dikonversi ke satuan kilometer persegi ($\text{km}^2$) serta Hektar ($1\,\text{km}^2 = 100\,\text{Ha}$).

---

## ▲ Deploy ke Vercel (mode demo)

Satu project Vercel untuk frontend dan backend (`vercel.json` di root).

1. Di *Project Settings*: **Root Directory** dikosongkan, **Framework Preset** *Other*, tanpa *override* perintah build.
2. Isi *Environment Variables*: `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRATION`, `NODE_ENV=production`, `APP_PREFIX=v1`, `DYEGOO_*`, dan `CRON_SECRET`.
3. Di MongoDB Atlas, izinkan akses dari IP Vercel (IP berubah-ubah).

Perbedaan dengan mode server biasa:

* Tidak ada TCP listener port 7018, jadi alat tidak bisa mengirim langsung.
* Posisi diambil dari Dyegoo hanya saat dashboard dibuka (paling sering tiap 10 detik).
* Cron harian (16.00 UTC / 23.00 WIB, waktunya bisa bergeser dalam satu jam) menambah riwayat 3 hari terakhir tanpa menghapus, lalu mencadangkan.
* Swagger tidak tersedia.

## 🚧 Keterbatasan Saat Ini

**Data riwayat**
* Impor riwayat Dyegoo memakai rentang tanggal tetap, **1 November 2026 sampai 31 Desember 2026** (`src/app/listener/dyegoo-sync.service.ts`).
* Impor itu **menghapus seluruh `histories` perangkat** lalu menggantinya dengan hasil impor. Ini terjadi hanya saat backend menyala, bila `histories` perangkat berisi 500 titik atau kurang. Sebelum menghapus, riwayat disalin otomatis ke koleksi `historybackups`; pemulihannya belum punya tombol.
* Riwayat juga dicadangkan otomatis setiap pukul 23.00 WIB (`@nestjs/schedule`). Bila backend mati pada jam itu, pencadangan disusulkan saat menyala lagi. Cadangan berumur lebih dari 60 hari dihapus otomatis setelah cadangan harian baru berhasil.
* Koleksi `dailyhistories` sudah diisi oleh *TCP listener*, tetapi belum dibaca oleh endpoint mana pun. Impor Dyegoo tidak mengisinya.

**Keamanan**
* Pembatasan akses berdasarkan *role* baru diterapkan pada pengelolaan pengguna; modul lain belum.
* Percobaan login belum dibatasi jumlahnya (*rate limit*).
* Pengerasan keamanan belum selesai. Jangan membuka REST API (port `3000`) atau dashboard ke internet publik.

**Lain-lain**
* `npm run start:prod` belum bisa dipakai: hasil *build* berada di `dist/src/main.js`, sedangkan skrip menunjuk `dist/main`.
* `npm test` belum memiliki berkas tes.
* Fitur `report`, `uploader`, `geolocation`, `heart-beat`, `cronjob`, OTP, dan *refresh token* pada [`rules.md`](rules.md) belum dibuat.
