<div align="center">

<img src="public/logo-albarokah.png" alt="Alba Food Market" width="120" />

# Alba Food Market

**Toko makanan beku dan segar di Sawangan, Depok: etalase online untuk pembeli, dan dashboard lengkap untuk staf.**
Kulit sambosa · sambosa · kebab · roti canai · onde-onde · kunafa · tortilla

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Turso](https://img.shields.io/badge/Turso-libSQL-4ff8d2?logo=turso&logoColor=black)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)
[![CI](https://github.com/Pengkypeng-sys/albaFootMarket/actions/workflows/ci.yml/badge.svg)](https://github.com/Pengkypeng-sys/albaFootMarket/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Pengkypeng-sys/albaFootMarket/actions/workflows/codeql.yml/badge.svg)](https://github.com/Pengkypeng-sys/albaFootMarket/actions/workflows/codeql.yml)

[**Buka situs**](https://albafootmarket.vercel.app) · [Panduan pengguna](docs/PANDUAN-PENGGUNA.md) · [Keamanan](SECURITY.md) · [Dashboard](docs/DASHBOARD.md)

</div>

---

## Tampilan

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/beranda.webp" alt="Beranda dengan lemari etalase" /><br /><sub><b>Beranda</b>: lemari etalase animasi; produk hanya berganti setelah pintu dibuka</sub></td>
    <td width="50%"><img src="docs/screenshots/pilih-rasa.webp" alt="Pilih rasa" /><br /><sub><b>Pilih Rasa</b>: satu kartu per produk, varian dipilih di jendela ini</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/produk.webp" alt="Katalog produk" /><br /><sub><b>Katalog</b>: kategori, pencarian, stok, stiker "Stok Habis"</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/dashboard-kasir.webp" alt="Dashboard kasir" /><br /><sub><b>Dashboard staf</b>: kasir, pelanggan, stok, penjualan, laporan; menu mengikuti peran akun</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile-beranda.webp" alt="Beranda di HP" width="260" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-periksa-pesanan.webp" alt="Periksa pesanan di HP" width="260" />
  <br /><sub>Dirancang HP-dulu: tab bar bawah, jendela pilihan dari bawah, pesanan diperiksa sebelum dikirim</sub>
</p>

## Fitur

### Untuk pembeli
- **Katalog cepat** dengan pencarian, kategori (Pastry, Sambosa, Kebab, Roti canai, …), harga, stok, dan stiker **Stok Habis**.
- **Pilih Rasa**: produk yang hanya beda rasa atau ukuran (Sambosa Daging/Ayam/…, Tortilla 16–25 cm) tampil satu kartu.
- **Pesan lewat WhatsApp sebagai gambar struk PNG**: keranjang → **periksa pesanan + centang** → struk dikirim lewat lembar bagikan HP (atau Ctrl+V di komputer). Pesanan sekaligus tercatat di dashboard.
- Halaman **Tentang kami** (diisi pemilik), **Lokasi** (peta, rute, jam buka), kerangka **loading** di semua halaman, dan SEO (sitemap, metadata, data terstruktur).

### Untuk staf
- **Kasir** dengan kuitansi bernomor, tunai/transfer/QRIS, kembalian, **piutang** dan cicilan, harga grosir, potongan, dan pesanan web yang diproses sekali klik.
- **Pelanggan** dikenali dari nomor HP (otomatis dari pesanan), jenis **grosir**, **diskon otomatis** per pelanggan.
- **Stok** dengan riwayat siapa mengubah apa, **produk dan foto** (potong persegi, kompres otomatis), laporan penjualan, **CSV**, tutup kasir, laba kotor, dan cadangan data.
- **Konfirmasi dengan centang** pada setiap tindakan yang mengubah data, menu **Panduan** per peran, log **Aktivitas** semua akun.
- Lima peran dengan izin berbeda, dipaksa di **server** (bukan hanya menyembunyikan menu):

| Peran | Bisa |
|---|---|
| Pemilik | Semuanya: laporan, laba, akun, aktivitas, pengaturan |
| Sales toko (kasir) | Pesanan, pelanggan, kasir, transaksinya sendiri |
| Sales kanvasing | Seperti kasir, plus harga grosir dan piutang |
| Admin produk | Produk, foto, harga, stok (tanpa akses keuangan) |
| Produksi | Stok saja |

## Keamanan

Keamanan adalah fitur, bukan tambahan. Ringkasan di sini, rincian di [`SECURITY.md`](SECURITY.md).

| | |
|---|---|
| **Akses** | Izin dicek di server pada tiap API; sesi `HttpOnly` + `SameSite` + `Secure`, disimpan sebagai hash; password scrypt, min. 10 karakter, kata umum (mis. "bismillah") ditolak |
| **Brute force** | Batas percobaan per IP dan per username, atomik di database; satu IP tidak bisa mengunci akun orang lain |
| **Jebakan (honeypot)** | Jalur pemindai (`/wp-login.php`, `/.env`, `/phpmyadmin`, …), kolom tersembunyi di form pesanan, dan username umpan (`admin`, `root`, …) **memblokir IP** dan memunculkan **peringatan merah di Aktivitas**. Permintaan dari browser tidak pernah memblokir, jadi jebakan tidak bisa dipakai menjatuhkan pengunjung lain |
| **Masukan** | Semua isian divalidasi di server; **harga selalu dari katalog server**; isi foto diperiksa (magic bytes); SQL selalu berparameter; teks pemilik di-escape |
| **Lintas situs** | Origin diperiksa pada semua permintaan tulis, tanpa CORS; CSP ketat, HSTS, `frame-ancestors 'none'`, COOP/CORP |
| **Pemeriksaan mandiri** | Dashboard → Pengaturan → *Pemeriksaan keamanan*: status konfigurasi, jumlah peringatan, **pindai password lemah** akun staf, dan **cabut blokir** bila IP bersama (Wi-Fi toko) ikut terblokir |
| **Pengaman permanen** | `npm run test:security` menembak aplikasi sungguhan (40 pemeriksaan) di setiap push; CodeQL, Dependabot, `npm audit`, secret scanning |

## Arsitektur

```mermaid
flowchart LR
  B["Browser pembeli / staf"] --> M{"middleware.ts<br/>jalur pemindai?"}
  M -- ya --> T["/api/security/trap<br/>catat + blokir IP"]
  M -- tidak --> A["Next.js App Router<br/>halaman + /api/*"]
  A --> G["guard(): sesi, izin,<br/>Origin, batas laju"]
  G --> D[("Turso / libSQL<br/>produk, stok, penjualan,<br/>pelanggan, sesi, log")]
  T --> D
  B -.->|struk PNG| W["WhatsApp toko"]
  A -.->|pesanan tercatat| D
```

- **Satu sumber katalog**: database (diseed dari `data/products.ts`); perubahan pemilik langsung terlihat semua pengunjung.
- **Migrasi sekali jalan dan idempoten** di `lib/server/db.ts`, aman dijalankan dua instance serverless bersamaan.
- **Tanpa library UI**: CSS biasa, ikon SVG sendiri. Dependensi produksi hanya `next`, `react`, `react-dom`, `@libsql/client`, dan `server-only`.

## Mulai cepat

Butuh Node.js 20 atau lebih baru (CI memakai 22).

```bash
git clone git@github.com:Pengkypeng-sys/albaFootMarket.git
cd albaFootMarket
npm install
cp .env.example .env.local        # isi ADMIN_PASSWORD (min. 10 karakter, bukan kata umum)
npm run dev                       # http://localhost:3000, database lokal .data/alba.db
```

Dashboard di `/admin`, masuk dengan `ADMIN_USERNAME` / `ADMIN_PASSWORD`. Ganti password setelah login pertama.

| Skrip | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` · `npm start` | Build dan jalankan produksi |
| `npm run typecheck` | Periksa tipe TypeScript |
| `npm run test:security` | Tes keamanan terhadap hasil build (butuh `npm run build` dulu) |

## Konfigurasi

| Variabel | Wajib | Keterangan |
|---|---|---|
| `TURSO_DATABASE_URL` | Produksi | `libsql://…`. Kosong di lokal = file `.data/alba.db`. **Di Vercel wajib**; tanpa ini aplikasi sengaja menolak jalan |
| `TURSO_AUTH_TOKEN` | Produksi | Token database Turso |
| `ADMIN_USERNAME` | Opsional | Username pemilik pertama (default `pemilik`) |
| `ADMIN_PASSWORD` | Sekali | Hanya dipakai membuat pemilik pertama saat tabel akun kosong. **Hapus setelah login pertama** |
| `IP_HASH_SECRET` | Disarankan | Kunci acak untuk hash IP di tabel keamanan (`openssl rand -hex 24`) |
| `NEXT_PUBLIC_SITE_URL` | Opsional | Alamat situs untuk sitemap dan metadata |

Nama toko, kontak, alamat, jam buka, dan koordinat peta ada di satu tempat: [`lib/brand.ts`](lib/brand.ts).

## Deploy ke Vercel

1. Buat database di [turso.tech](https://turso.tech), salin URL dan token.
2. Impor repositori ke Vercel, isi `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `ADMIN_PASSWORD`.
3. Deploy, buka `/admin`, login, **ganti password lalu hapus `ADMIN_PASSWORD`** dari Vercel.
4. Cek **Pengaturan → Pemeriksaan keamanan**: semua harus hijau.

## Struktur proyek

```
app/            halaman (produk, keranjang, tentang, lokasi, admin) dan API (/api/*)
components/     komponen pembeli; components/admin/ untuk dashboard
lib/            keranjang, katalog, penjualan, peran; lib/server/ = database, sesi, password, keamanan
data/           katalog bawaan (seed)
middleware.ts   jebakan jalur pemindai
tests/          tes keamanan (node:test) terhadap aplikasi sungguhan
docs/           panduan dan dokumentasi; docs/screenshots/ untuk README
.github/        CI, CodeQL, Dependabot
```

## Dokumentasi

- [`docs/PANDUAN-PENGGUNA.md`](docs/PANDUAN-PENGGUNA.md): panduan pemilik dan staf (foto, harga, stok, kasir, laporan, akun)
- [`docs/DASHBOARD.md`](docs/DASHBOARD.md): akun, peran, penyimpanan, keamanan, cara uji
- [`docs/TESTING-UANG.md`](docs/TESTING-UANG.md): aturan hitung harga, total, dan pesan WhatsApp
- [`docs/HASIL-PROYEK.md`](docs/HASIL-PROYEK.md): ringkasan hasil proyek
- [`SECURITY.md`](SECURITY.md): kebijakan dan cara melapor kerentanan
- [`public/products/ATRIBUSI.md`](public/products/ATRIBUSI.md): kredit foto

## Melaporkan celah keamanan

Jangan buka issue publik. Pakai [laporan privat GitHub](https://github.com/Pengkypeng-sys/albaFootMarket/security/advisories/new). Lihat [`SECURITY.md`](SECURITY.md).

---

<div align="center">
<sub>Alba Food Market · Albarokah Selera Utama · Pasir Putih, Sawangan, Depok<br />Logo, merek, dan foto produk milik toko. Foto contoh dari Wikimedia Commons (lihat atribusi).</sub>
</div>
