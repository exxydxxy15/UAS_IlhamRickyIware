# Koperasi Tumbuh Bersama

Aplikasi koperasi sekolah untuk mencatat inventaris, penjualan kasir, restock, dan riwayat barang. Dibangun dengan **Laravel 10** dan session PHP, untuk demo UAS NIM **25781062**.

## Jalankan demo

Kebutuhan: PHP 8.1+, Composer, ekstensi PDO SQLite (mode demo), atau MySQL/MariaDB.

```bash
composer install
touch database/database.sqlite
php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve --host=127.0.0.1 --port=8011
```

`migrate:fresh` akan membangun ulang tabel dan mengisi data demo. Setelah itu buka [http://127.0.0.1:8011](http://127.0.0.1:8011).

**Akun demo**

- Pengurus: `admin` / `password`
- Petugas kasir: `kasir` / `password`

## Uji API dengan Postman

Import collection [Koperasi.postman_collection.json](postman/Koperasi.postman_collection.json) dan jalankan request berurutan. Cookie session dan ID data dikelola otomatis oleh collection. Detail endpoint dan contoh payload ada di [ENDPOINT.md](ENDPOINT.md).

## Fitur sesuai studi kasus

- Data barang: nama, SKU, kategori, harga, stok, dan batas minimum per barang.
- Pencarian barang berdasarkan nama/kategori. Barang habis tetap terlihat tetapi ditolak saat dijual.
- Kasir memilih barang dan jumlah; stok dicek dan langsung dikurangi secara atomik.
- Pembatalan tidak menghapus transaksi; stok dikembalikan dan alasan serta riwayat tetap tersimpan.
- Daftar restock menandai stok yang sama dengan/di bawah batas minimum tiap barang.
- Riwayat penjualan per barang dan riwayat pergerakan stok.
- Rekomendasi AI mempertimbangkan kebutuhan dan anggaran, hanya menggunakan barang yang ada serta stok tersedia. Pertanyaan di luar domain koperasi ditolak. Jika AI gagal/belum diatur, penjualan manual tetap dapat berjalan.
- Login session untuk pengurus/kasir; pembeli tidak menggunakan aplikasi.

Fitur simpan-pinjam, bagi hasil, dan barcode tidak dimasukkan karena transkrip kasus menyatakan fokus saat ini adalah pengelolaan barang.

## Database dan AI

SQLite dipakai di `.env` lokal agar demo cepat dijalankan. Untuk MySQL/MariaDB, buat database `koperasi`, atur `DB_CONNECTION=mysql`, `DB_DATABASE`, `DB_USERNAME`, dan `DB_PASSWORD` di `.env`, lalu jalankan `php artisan migrate:fresh --seed`.

AI bersifat opsional. Isi `OMNI_API_KEY` di `.env`; model OmniRoute memakai `auto` dan URL bawaan `https://omni.ib-center.com/v1`. Jika key ditolak, panel chat menampilkan penyebab dan barang yang bisa dipilih manual. Jangan commit file `.env`.

## Pengujian

```bash
php artisan test
```

Jalankan ulang collection Postman untuk demo alur login, inventaris, penjualan, pembatalan, dan fallback AI.
