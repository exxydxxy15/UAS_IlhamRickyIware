# Dokumentasi API Koperasi Tumbuh Bersama

Base URL demo: `http://127.0.0.1:8011`

Semua endpoint memakai session PHP. Login lebih dulu dan biarkan cookie jar Postman menyimpan cookie `laravel_session`. Kirim `Accept: application/json` dan `Content-Type: application/json` untuk request JSON. API tetap divalidasi Laravel; input tidak valid menghasilkan `422`.

## Login dan session

### `POST /api/login`

```json
{"username":"admin","password":"password"}
```

Gunakan `kasir` / `password` untuk akun petugas kasir.

### `GET /api/session`

Mengembalikan user aktif; `401` jika belum login.

### `POST /api/logout`

Mengakhiri session aktif.

## Dashboard

### `GET /api/dashboard`

Mengembalikan jumlah produk, stok habis/menipis, nilai persediaan, omzet hari ini, tren omzet 6 bulan, transaksi terbaru, serta daftar barang yang perlu di-restock.

## Barang dan stok

### `GET /api/products?search=pulpen&category=Alat%20tulis&stock=menipis`

- `search`: mencari SKU, nama, atau kategori.
- `category`: memfilter kategori.
- `stock`: `tersedia`, `menipis`, atau `habis`.
- `available=1`: hanya barang yang stoknya dapat dijual.

Status `menipis` memakai batas minimum barang itu sendiri (`stock <= minimum_stock`). Barang stok nol tetap tampil dengan status `habis`, namun tidak bisa dijual.

### `POST /api/products`

```json
{
  "name":"Pulpen Biru",
  "category":"Alat tulis",
  "price":5000,
  "stock":20,
  "minimum_stock":5
}
```

SKU dibuat otomatis. Stok awal dicatat dalam riwayat pergerakan stok.

### `GET /api/products/{id}`

Melihat informasi barang, riwayat transaksi jual/batal, dan pergerakan stok.

### `GET /api/products/{id}/history`

Riwayat kapan barang terjual, jumlah, nilai, dan apakah transaksi terkait dibatalkan.

### `PUT /api/products/{id}`

Memperbarui nama, kategori, harga, atau batas minimum:

```json
{
  "name":"Pulpen Biru",
  "category":"Alat tulis",
  "price":5500,
  "minimum_stock":8
}
```

Stok tidak diedit langsung; gunakan endpoint restock agar jejak stok tetap lengkap.

### `POST /api/products/{id}/restock`

```json
{"quantity":12,"note":"Barang masuk dari pemasok"}
```

### `GET /api/stock/low`

Daftar barang dengan stok di bawah atau sama dengan batas minimum masing-masing, termasuk stok habis.

## Penjualan dan riwayat

### `GET /api/sales?status=selesai`

Daftar hingga 100 transaksi terbaru. Filter status opsional: `selesai` atau `dibatalkan`.

### `POST /api/sales`

```json
{
  "items":[
    {"product_id":1,"quantity":2},
    {"product_id":3,"quantity":1}
  ]
}
```

Harga dan total dihitung dari data barang di server. Transaksi ditolak jika barang habis atau jumlah melebihi stok. Jika transaksi berhasil, stok langsung berkurang.

### `GET /api/sales/{id}`

Rincian transaksi dan barang yang dibeli.

### `PUT /api/sales/{id}/cancel`

```json
{"reason":"Kasir salah memasukkan barang"}
```

Transaksi tidak dihapus. Pembatalan dicatat, stok dikembalikan, dan transaksi yang sudah dibatalkan tidak dapat dibatalkan ulang.

## Rekomendasi AI

### `POST /api/ai/suggest`

```json
{"need":"Besok praktikum, saya butuh perlengkapan penting","budget":30000}
```

AI hanya dapat memilih produk yang ada dan stoknya tersedia. Server memvalidasi ulang harga, jumlah stok, dan total agar rekomendasi tidak melebihi anggaran. Pilihan masih bisa diubah petugas sebelum penjualan disimpan.

Jika AI belum dikonfigurasi atau tidak dapat dihubungi, endpoint mengembalikan `fallback: true` beserta barang yang dapat dicari manual (`503`/`502`). Penjualan manual tetap dapat dilakukan.
Pertanyaan yang tidak berkaitan dengan barang, stok, harga, belanja, atau transaksi koperasi ditolak dengan status `422` dan `out_of_scope: true`.

Contoh penolakan:

```json
{
  "message": "Pertanyaan di luar cakupan. Asisten ini hanya membantu soal barang, stok, harga, belanja, dan transaksi koperasi.",
  "out_of_scope": true
}
```

Konfigurasi opsional di `.env`:

```dotenv
OMNI_API_KEY=isi_api_key
OMNI_MODEL=auto
OMNI_BASE_URL=https://omni.ib-center.com/v1
```

## Akun demo

- Pengurus: `admin` / `password`
- Petugas: `kasir` / `password`

Ganti kata sandi demo sebelum aplikasi digunakan di lingkungan nyata.
