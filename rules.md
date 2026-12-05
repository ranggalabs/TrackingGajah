# Standard Rules & Spesifikasi Backend: Kawal Tanggap Gajah (GT02A)

Dokumen ini merupakan aturan acuan pengkodean, arsitektur, dan integrasi teknis sistem pelacakan (*Tracking System*) untuk perangkat **GT02A** (GPS Tracker) dengan target pemantauan gajah (*gpsType: hewan*). Aturan ini diselaraskan dengan standar *Dokumen Teknis Rinci Backend - Management Tracking System (LSKK)*.

> **Cara membaca:** dokumen ini adalah **standar target**. Bagian bertanda *Status* menjelaskan apa yang sudah ada di kode per 5 Desember 2026.

---

## 1. Tech Stack & Environment Standard

Pengembangan backend wajib mengacu pada teknologi resmi berikut:

### 1.1 Sudah Dipakai
* **Framework**: NestJS (`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`) v11.x
* **Bahasa**: TypeScript v5.7.x (Strict Mode diaktifkan)
  * *Status*: Strict Mode belum aktif penuh (`strictNullChecks` dan `noImplicitAny` masih `false` di `tsconfig.json`).
* **Database & ODM**: MongoDB dengan Mongoose / `@nestjs/mongoose`
* **Autentikasi & Otorisasi**: Passport JWT (`@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`, `bcrypt`)
* **Validasi Data**: `class-validator` + `class-transformer`
* **Dokumentasi API**: `@nestjs/swagger` + `express-basic-auth`
* **Scheduler / Cron**: `@nestjs/schedule` (pencadangan harian)

### 1.2 Rencana (Belum Diimplementasikan)
Paket berikut belum dipakai kode sehingga dicopot dari `package.json`. Pasang kembali saat fiturnya dikerjakan.
* **Message Broker**: RabbitMQ (`amqplib` + `amqp-connection-manager`)
* **Penyimpanan Berkas**: AWS S3 SDK v3 (`@aws-sdk/client-s3` + `@aws-sdk/lib-storage`, `multer`)
* **Ekspor Laporan (PDF)**: Puppeteer + Handlebars
* **Layanan Email**: Resend API

Docker, Nginx, dan *tunnel* tidak dipakai pada proyek ini.

---

## 2. Struktur Modul & Pola Arsitektur

### 2.1 Arsitektur Modul (`src/app/`)
Setiap fitur harus dipisahkan ke dalam modul domain mandiri:
* `auth`: Registrasi, aktivasi OTP email, login, refresh token, manajemen profil.
* `gps`: Entitas alat pelacak (GT02A) dan subjek yang dipantau (gajah).
* `histories`: Log seluruh titik koordinat dan status telemetri yang diterima.
* `daily-histories`: Riwayat pergerakan harian (difilter dengan interval waktu > 30 detik untuk efisiensi penyimpanan).
* `latest-histories`: Posisi terkini (1 record per `deviceGuid`, operasi *upsert*).
* `report`: Pembuatan rekapitulasi data dan ekspor PDF rute/aktivitas.
* `uploader`: Penanganan berkas gambar/foto ke cloud storage.
* `geolocation`: Layanan *reverse-geocoding* alamat dari koordinat (OpenCage / Nominatim).
* `heart-beat`: Pemantauan status online/koneksi perangkat dan worker.
* `cronjob`: Penjadwalan *maintenance*, rekap odometer harian, dan *health check*.

*Status*:

| Modul | Kondisi |
| :--- | :--- |
| `auth` | Sebagian: registrasi, login, dan profil. OTP dan *refresh token* belum ada. |
| `gps` | Sudah ada. |
| `histories` | Sudah ada. |
| `daily-histories`, `latest-histories` | Berupa skema dan koleksi di dalam modul `histories`, bukan modul terpisah. |
| `listener` | Sudah ada (tambahan): *TCP listener* GT06 dan sinkronisasi Dyegoo. |
| `report`, `uploader`, `geolocation`, `heart-beat`, `cronjob` | Belum dibuat. |

### 2.2 Pola Komponen per Modul
Setiap modul domain wajib menerapkan pola baku:
```text
[Module]
  ├── [Controller]   --> Menerima request HTTP, validasi DTO, panggil service
  ├── [Service]      --> Logika bisnis inti dan agregasi data
  ├── [Schema]       --> Definisi Mongoose Schema & Indexing MongoDB
  ├── [DTO]          --> Data Transfer Object dengan class-validator
  ├── [Guard]        --> Proteksi JWT & pemeriksaan Role
  └── [Interfaces]   --> Types, Enum, dan Interface TypeScript
```

### 2.3 Cross-Cutting Concern (Wajib Global)
* **Response Interceptor**: Standarisasi format response sukses global (`statusCode`, `message`, `data`).
* **Exception Filter**: Menangkap error secara global (`@Catch()`) dan menghasilkan format payload error standar.
* **Logging Middleware**: Pencatatan riwayat request HTTP masuk (`method`, `url`, `ip`, `responseTime`).
* **Validation Pipe**: Wajib diset global dengan opsi `{ whitelist: true, forbidNonWhitelisted: true, transform: true }`.

---

## 3. Spesifikasi Integrasi Perangkat GT02A

### 3.1 Karakteristik Perangkat GT02A
* Perangkat: GPS Tracker GT02A (akurasi tinggi, GSM/GPRS + GPS).
* Subjek Pemantauan: Gajah (*gpsType: hewan*).
* Komunikasi Protokol: Menggunakan format frame protokol biner **GT06**.

### 3.2 Paket Data Protokol GT06 (Biner)
* **Login Packet (`0x01`)**:
  * Dikirim pertama kali saat koneksi TCP terbentuk.
  * Memuat nomor IMEI perangkat (disimpan sebagai `gpsNumber`).
* **Location Packet (`0x12` / `0x22`)**:
  * Membawa koordinat *latitude*, *longitude*, *speed*, arah/*course*, status sinyal satelit, dan status GPS fix.
* **Status / Heartbeat Packet (`0x13`)**:
  * Membawa informasi level tegangan/baterai (`voltageLevel`), kekuatan sinyal GSM (`gsmSigStrength`), dan *terminalInfo*.
* **Mekanisme Response Server**:
  * Server worker wajib mengembalikan *acknowledgement packet* (ACK) sesuai nomor serial paket agar perangkat tidak memutuskan koneksi.
  * *Status*: ACK dikirim untuk *Login Packet* dan *Heartbeat Packet*; *Location Packet* diproses tanpa balasan.

---

## 4. Skema Database MongoDB

### 4.1 Koleksi `users`
* `guid` (String, UUID/ULID, Unique, Index)
* `email` (String, Unique, Index)
* `password` (String, hashed bcrypt)
* `name` (String)
* `phoneNumber` (String)
* `companyGuid` (String, Index)
* `role` (Enum: `admin` | `user`)
* `isActivate` (Boolean)
* `otp` (String, nullable)
* `otpExpiry` (Date, nullable)
* `refreshToken` (String, nullable)
* `timestamps`
* *Status*: skema juga memiliki `address` dan `imageProfile`.

### 4.2 Koleksi `gps` (Target: Gajah / GT02A)
* `guid` (String, Unique, Index)
* `deviceGuid` (String, Unique, Index)
* `userGuid` (String, Index)
* `companyGuid` (String, Index)
* `name` (String, Nama/Identitas Gajah)
* `platNo` (String, Kode Collar / ID Kalung Pelacak Gajah)
* `gpsNumber` (String, IMEI perangkat GT02A, Unique, Index)
* `gpsType` (Enum: `hewan` | `kendaraan` | `manusia` | `other`, diset default: `hewan`)
* `terminalInfo`:
  * `status` (Boolean)
  * `charging` (Boolean)
  * `alarmType` (String / Number)
  * `gpsTracking` (Boolean)
  * `relayState` (Boolean)
* `voltageLevel` (Number)
* `gsmSigStrength` (Number)
* `latitude` (Number)
* `longitude` (Number)
* `odoMeter` (Number)
* `speed` (Number)
* `timestamps`
* *Status*: skema juga memiliki `course`, `lastFixTime`, `lastSyncTime`, serta `terminalInfo.ignition`, `deviceStatus`, `stopTimeMinutes`, dan `satellites`.

### 4.3 Koleksi `histories` & `dailyhistories`
* `deviceGuid` (String, Index)
* `platNo` (String)
* `gpsType` (String)
* `latitude` (Number)
* `longitude` (Number)
* `speed` (Number)
* `course` (Number)
* `satCnt` (Number)
* `voltageLevel` (Number)
* `gsmSigStrength` (Number)
* `fixTime` (Date)
* `parseTime` (Date)
* `dateTime` (Date)
* `timestamps`
* *Aturan Khusus*:
  * `dailyhistories`: Hanya mencatat baris baru jika jeda waktu pengiriman > 30 detik.
  * `latesthistories`: Menampung tepat 1 baris per `deviceGuid` dengan mekanisme *upsert*.
* *Status*: di kode, kolom `gpsType` bernama `vehicleType`. Skema juga memiliki `terminalInfo`, `dataType`, `isStop`, `stopTimeMinute`, `distanceMeters`, `mcc`, `mnc`, `lac`, dan `cellId`. `latesthistories` memakai struktur yang sama.

---

## 5. Standar Keamanan & Best Practices

1. **Rahasia Kredensial**:
   * Dilarang mencantumkan hardcoded JWT secret, kunci API, atau password database di kode sumber.
   * Wajib memuat seluruh konfigurasi melalui `@nestjs/config` dan berkas `.env`.
2. **Proteksi Endpoint**:
   * Semua endpoint mutasi dan pembacaan data wajib diproteksi oleh `JwtAuthGuard` dan `RolesGuard`.
   * Endpoint `uploader` dan `report/pdf` wajib diproteksi, tidak boleh dibiarkan publik tanpa guard.
3. **Isolasi Multi-Tenant**:
   * Setiap query pencarian, pembacaan, dan manipulasi data pada modul `gps`, `histories`, dan `report` wajib memvalidasi `companyGuid` dari user yang sedang login untuk mencegah kebocoran data antar-entitas.

*Status*: standar keamanan di atas belum terpenuhi seluruhnya. Lihat bagian *Keterbatasan Saat Ini* di `README.md`.
