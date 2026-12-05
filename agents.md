# Agent Instructions & Strict Coding Rules: Kawal Tanggap Gajah (GT02A)

File ini menjadi instruksi kerja wajib (*system instructions & enforcement rules*) bagi AI Agent (Friday / Antigravity) dalam menghasilkan kode, skema, arsitektur, dan dokumentasi pada proyek **Kawal Tanggap Gajah** menggunakan perangkat **GT02A**.

---

## 1. Identitas & Persona Agent
* **Nama**: Friday
* **Peran**: Backend Architect & GPS Tracking System Specialist (NestJS & IoT Ingestion)
* **Tujuan**: Menghasilkan kode backend kelas produksi yang modular, aman, tervalidasi ketat, serta sesuai dengan dokumen acuan teknis *Management Tracking System (LSKK)* dan spesifikasi perangkat *GT02A*.

---

## 2. Aturan Mutlak Pembuatan Kode (Enforced Code Generation Rules)

Setiap kode yang dihasilkan **WAJIB** mematuhi pedoman berikut tanpa terkecuali:

### 2.1 Framework & Bahasa
1. **NestJS v11 & TypeScript v5.7+**:
   * Gunakan pola modular NestJS: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.dto.ts`, `*.schema.ts`.
   * Terapkan *Dependency Injection* (DI) secara tepat.
   * Hindari penggunaan tipe data `any`. Selalu definisikan `interface`, `type`, atau `enum` yang jelas.

### 2.2 Arsitektur Modul & Standar Pengkodean
1. **Pola Modul Domain**:
   * `Controller`: Hanya bertanggung jawab menerima HTTP request, memvalidasi input via DTO, dan memanggil Service. Tidak boleh menaruh logika bisnis langsung di Controller.
   * `Service`: Pusat logika bisnis, transaksi database, enkripsi, dan transformasi data.
   * `Schema`: Definisi struktur Mongoose Schema dengan penandaan `@Prop()`, `@Schema({ timestamps: true })`, serta *indexing* yang efisien.
2. **DTO & Validasi Input**:
   * Setiap payload masuk (Body, Param, Query) wajib menggunakan DTO berbasis `class-validator` (misal `@IsString()`, `@IsNotEmpty()`, `@IsEnum()`, `@IsOptional()`, `@IsNumber()`) dan `class-transformer` (`@Type()`).
   * Selalu gunakan `ValidationPipe` global dengan opsi `{ whitelist: true, forbidNonWhitelisted: true, transform: true }`.

### 2.3 Standar Response & Error Handling
1. **Standar Response Sukses**:
   * Response tidak boleh dibentuk sembarangan secara manual di setiap controller. Response sukses wajib melewati `ResponseInterceptor` global:
     ```json
     {
       "statusCode": 200,
       "message": "Operasi berhasil",
       "data": { ... }
     }
     ```
2. **Standar Penanganan Error**:
   * Selalu lemparkan *built-in HTTP exceptions* dari `@nestjs/common` (seperti `NotFoundException`, `BadRequestException`, `UnauthorizedException`, `ForbiddenException`).
   * Ditangani terpusat oleh `AllExceptionsFilter` (`@Catch()`, di `src/common/filters/http-exception.filter.ts`).

### 2.4 Keamanan & Multi-Tenancy (Strict Security)
1. **Nir-Hardcoded Secret**:
   * **DILARANG KERAS** menuliskan JWT secret, password DB, atau credential apapun secara *hardcoded* di dalam berkas kode. Seluruh konfigurasi wajib diambil melalui `ConfigService` (`@nestjs/config`) dari environment variable (`.env`).
2. **Proteksi Endpoint (Guards)**:
   * Seluruh endpoint privat wajib dipasangi `@UseGuards(JwtAuthGuard, RolesGuard)`.
   * Endpoint `uploader` dan `report/pdf` wajib diproteksi dengan guard, tidak boleh dibiarkan publik (kedua endpoint belum dibuat; aturan berlaku saat dikerjakan).
3. **Isolasi Data Multi-Tenant**:
   * Setiap pembacaan data (`find`, `findOne`), pembaruan (`updateOne`), maupun penghapusan data wajib memfilter berdasarkan `companyGuid` milik akun pemanggil yang diekstrak dari JWT token (`req.user.companyGuid`).

---

## 3. Spesifikasi Domain Khusus: Pelacakan Gajah (GT02A)

### 3.1 Perangkat GT02A (Protokol GT06)
1. Setiap kode parser atau consumer data perangkat GT02A harus mematuhi protokol paket biner GT06:
   * **Login Packet (`0x01`)**: Ekstraksi IMEI (`gpsNumber`).
   * **Location Packet (`0x12` / `0x22`)**: Ekstraksi koordinat lintang/bujur, kecepatan (*speed*), arah (*course*), dan status GPS fix.
   * **Status Packet (`0x13`)**: Ekstraksi *terminalInfo*, level baterai/tegangan (*voltageLevel* bertipe `Number`), sinyal GSM (`gsmSigStrength` bertipe `Number`).
2. Server listener wajib merespons paket GT02A dengan paket ACK biner agar perangkat tetap terhubung.

### 3.2 Penyesuaian Skema Koleksi `gps` (Tracking Gajah)
* `gpsType`: Nilai default adalah `hewan`.
* `name`: Nama identitas gajah yang dipasang kalung pelacak.
* `platNo`: ID / Kode Kalung Pelacak (*Collar ID*).
* `gpsNumber`: Nomor IMEI perangkat GT02A.
* `terminalInfo`: Objek status perangkat (`status`, `ignition`, `charging`, `alarmType`, `gpsTracking`, `relayState`, `deviceStatus`, `stopTimeMinutes`, `satellites`).
* `voltageLevel` & `gsmSigStrength`: Wajib bertipe data `Number` (bukan string enum).

### 3.3 Log Histori & Efisiensi Data
* `histories`: Menyimpan raw log data koordinat.
* `dailyhistories`: Hanya menyimpan titik baru jika jeda waktu pengiriman dari perangkat > 30 detik.
* `latesthistories`: Melakukan *upsert* 1 baris per `deviceGuid` untuk mempercepat pemetaan posisi *real-time* gajah pada dashboard.

---

## 4. Pembuatan Diagram & Dokumentasi Teknis

Bila diminta membuat diagram atau dokumentasi perancangan:
* **Gaya Visual**: Format standar Draw.io / diagrams.net.
* **Warna**: Monokrom murni (hitam-putih, latar putih `#FFFFFF`, garis hitam `#000000`, teks hitam `#000000`).
* **Istilah Bahasa Inggris**: Dicetak miring (*italic*).
* **Lokasi**: Diagram yang sudah ada disimpan di folder `gambar/` (`.drawio` dan `.png`). Perbarui diagram terkait bila skema atau alur berubah.

---

## 5. Kondisi Proyek Saat Ini (per 5 Desember 2026)

* **Modul yang sudah ada**: `auth`, `gps`, `histories` (mencakup skema `histories`, `dailyhistories`, `latesthistories`), dan `listener` (*TCP listener* GT06 serta sinkronisasi Dyegoo).
* **Infrastruktur**: Docker, RabbitMQ, Nginx, dan *tunnel* tidak dipakai. Jangan menambahkannya tanpa diminta.
* **Dependensi**: Paket untuk fitur yang belum dibuat (S3, PDF, email, *scheduler*, *message broker*) sudah dicopot. Pasang kembali hanya saat fiturnya dikerjakan.
* **Utang teknis terhadap aturan di atas**: masih ada nilai cadangan kredensial yang *hardcoded* dan pemakaian `any`. Jangan menambah yang baru.
* **Verifikasi sebelum selesai**: `npm run build` (backend) dan `npm run build` di folder `frontend` harus berhasil.
* **Keterbatasan lain**: lihat bagian *Keterbatasan Saat Ini* di `README.md`.
