# SIM Kurikulum — MA Al Ikhlas Kabupaten Karawang

Aplikasi **Sistem Kontrol, Evaluasi, dan Analisis Kinerja Program Kerja Bidang Kurikulum** (Semester Genap TA 2026/2027).

## Stack

- **Nuxt 3** (Vue 3)
- **TailwindCSS** (`@nuxtjs/tailwindcss`)
- **Prisma ORM**
- **MariaDB** (MySQL-compatible)

## Prasyarat

- Node.js 18+
- MariaDB/MySQL berjalan lokal

## Setup

1. Install dependency:

   ```bash
   npm install
   ```

2. Salin/atur environment database di `.env`:

   ```env
   DATABASE_URL="mysql://root:123@localhost:3306/sim_kurikulum_ma_al_ikhlas"
   ```

3. Buat database di MariaDB (jika belum ada):

   ```sql
   CREATE DATABASE sim_kurikulum_ma_al_ikhlas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

4. Generate Prisma Client dan push schema:

   ```bash
   npm run db:generate
   npm run db:push
   ```

5. (Opsional) Seed data awal 7 program kerja:

   ```bash
   npm run db:seed
   ```

   > Catatan: API juga akan melakukan seed otomatis saat tabel masih kosong.

6. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

Aplikasi berjalan di `http://localhost:3000`.

## Fitur

- Dashboard KPI + grafik perbandingan ganjil/genap (Chart.js)
- Matriks kinerja program kerja (filter, pencarian, update progres)
- Matriks jadwal/beban kerja bulanan (toggle bulan aktif)
- Evaluasi komparasi ganjil-genap + status tindak lanjut
- Ekspor CSV dan cetak laporan resmi
- Data tersimpan di MariaDB (bukan localStorage)
