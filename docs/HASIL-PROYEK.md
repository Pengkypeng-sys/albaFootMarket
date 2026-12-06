# Alba Food Market: Hasil Proyek

Website katalog dan pemesanan untuk Alba Food Market, Sawangan, Depok. Terakhir diperbarui 17 Nov 2026.

- **Stack:** Next.js 15 (App Router), React 19, TypeScript, CSS biasa (situs publik di `app/globals.css`, dashboard di `components/admin/admin.css`), database Turso (libSQL) lewat route handler `app/api/*`. Tanpa Tailwind.
- **Pesanan pembeli:** keranjang di `localStorage` perangkat pembeli, checkout berupa pesan WhatsApp. Katalog, stok, dan harga dibaca dari database.
- **Status git:** semua perubahan belum di-commit. Satu-satunya commit lama: `267778c`.

## 1. Halaman

| Rute | Isi |
|---|---|
| `/` | Pencarian, kulkas animasi (carousel produk unggulan), kategori (geser), produk unggulan, info toko, banner WhatsApp |
| `/produk` | Katalog, filter kategori (`?kategori=`), pencarian (`?q=`) |
| `/produk/[slug]` | Detail: label kategori, rasa, kotak harga merah + isi kemasan, galeri, tombol tambah, produk lain |
| `/lokasi` | Rute, kontak, peta |
| `/keranjang` | Daftar belanja, total, form pemesan, kirim ke WhatsApp |
| `/admin` | Dashboard staf dengan login per akun: Kasir, Penjualan, Stok, Produk & Foto, Akun Staf (lihat bagian 4) |

Halaman lama (reseller, albafroz, tentang, faq) sudah dihapus dari proyek. Masih ada di commit `267778c`.

## 2. Fitur utama

### Katalog dan pencarian
- 24 produk di `data/products.ts`: kulit sambosa (3), sambosa (6), kebab (2), roti canai (2), onde-onde, minuman (4), camilan, kurma, bumbu masak, pre-order Ramadan.
- Pencarian mencocokkan nama, ringkasan, dan kata kunci, dengan saran otomatis.
- Rasa/isi tampil di halaman detail (field `flavor`). Hanya produk yang punya rasa yang menampilkannya.

### Keranjang dan uang
- Harga dibaca dari `data/products.ts` saat render. `localStorage` (`alba-cart-v1`) hanya menyimpan `{slug, qty}`.
- Subtotal per baris dan total. Produk tanpa harga **tidak dihitung nol**: ditulis "+ N item harga dikonfirmasi lewat WhatsApp".
- Pesan WhatsApp memuat daftar barang, qty × harga = subtotal, total, nama, ambil/antar, alamat (bila antar), catatan.
- Drawer keranjang: header dan footer tetap, hanya daftar yang scroll, scroll halaman dikunci, garis merah di tepi (atas di HP, kiri di desktop).
- Uji uang: `docs/TESTING-UANG.md`.

### Tampilan
- Dasar krem hangat, satu warna aksen merah `#d90700`, hijau hanya untuk status buka/berhasil/WhatsApp.
- Latar foto per kategori memakai warna hangat (`data-cat` → `--tone`).
- Kartu produk: bayangan hangat berlapis, harga merah, stepper `+` merah dan `−` merah muda.
- Tab bar HP: Produk, Lokasi, Beranda (tombol merah menonjol di tengah), Keranjang, WhatsApp.
- Rail geser (scroll-snap) dengan tombol panah di desktop.
- Kulkas: carousel satu produk, bisa digeser/diswipe, tombol "Buka Etalase / Tutup Etalase".
- Hormati `prefers-reduced-motion`. Efek hover hanya untuk perangkat berkursor.

### Info toko
- Jam buka dihitung dalam WIB, apa pun zona waktu pengunjung (`lib/brand.ts`, `openStatus`).
- Ulasan Google Maps dan rating **sudah dihapus** di mana pun. Jangan dipasang lagi tanpa data nyata.

## 3. Data bisnis (sumber: `lib/brand.ts`)

- Alamat: Perumahan Koperasi BUGN, Jl. Pasir Kaliki 4 Blok B4 No.70 & 72, Pasir Putih, Sawangan, Depok 16519
- WhatsApp: 0817-0055-121 (`628170055121`)
- Jam: Senin–Sabtu 09.00–17.00 WIB, Minggu tutup
- Instagram: @albafoodmarket
- Layanan: belanja di toko, antar, pre-order. Pembayaran: tunai, kartu debit, NFC.

Yang **sengaja tidak ditampilkan** karena tidak ada buktinya: pengiriman same-day/Paxel/ongkir, minimal order, suhu −18°C, "anti-sobek", testimoni, program reseller. Harga grosir tidak ditampilkan ke pembeli; kartu produk hanya memberi label "Grosir" bila pemilik mengisi harga grosir.

## 4. Dashboard `/admin`

Alat staf dengan login per akun dan data di database online: perubahan harga, foto, stok, dan produk langsung terlihat oleh pembeli dan semua perangkat.

- **Peran:** Pemilik (semua), Sales toko (pesanan, kasir, transaksinya sendiri), Sales kanvasing (seperti Sales toko, plus harga grosir dan piutang), Produksi (hanya stok). Izin ditegakkan di server.
- **Pesanan website:** pesanan dari keranjang tercatat otomatis (harga dari server, dibatasi per IP), berstatus Baru sampai Selesai/Batal, ada DP, tanggal ambil, filter Pre-order, tautan WhatsApp pelanggan, dan "Proses ke Kasir". Stok tidak dikunci oleh pesanan.
- **Kasir:** nama/HP/alamat pembeli, antar atau ambil, Tunai/Transfer/QRIS, uang diterima dan kembalian, potongan harga (pemilik), bayar sebagian atau belakangan = piutang (pemilik, sales kanvasing). Simpan → kuitansi `AFM-YYMMDD-001` (urut per hari, WIB, dari server) yang memuat potongan, pembayaran, dan sisa tagihan. Harga dari katalog server, stok dicek dan dikurangi atomik. Unduh kuitansi sebagai PNG atau kirim gambarnya ke WhatsApp.
- **Penjualan:** omzet, piutang, potongan, uang masuk per metode, produk terlaris, riwayat; filter tanggal, kasir/sales, metode, status; pelunasan/cicilan; ekspor CSV; Laporan Tutup Kasir cetak; pemilik membatalkan transaksi dengan alasan (jejak tetap tersimpan, stok kembali) dan melihat laba kotor.
- **Stok:** ubah per produk, berkurang otomatis saat terjual, merah bila ≤ 5, tampil ke pembeli, dengan **riwayat** siapa/kapan/dari-ke berapa. Katalog awal tidak punya angka stok contoh: stok "belum diatur" tidak tampil ke pembeli dan tidak membatasi pesanan sampai pemilik mengisinya. Panduan pemakaian: `docs/PANDUAN-PENGGUNA.md`.
- **Produk & Foto (pemilik):** tambah/ubah/hapus produk, harga, harga grosir dan minimalnya, modal per pack (privat), foto utama + sampai 7 foto tambahan (galeri di halaman produk).
- **Akun Staf (pemilik):** buat akun, ganti peran, atur ulang password, hapus.

Batasan: belum diuji di hosting produksi (semua uji memakai file database lokal); belum ada pesanan lapangan sales kanvasing, harga per pelanggan, tanggal jatuh tempo piutang, atau stok per lokasi; foto lama tidak dibersihkan otomatis. Detail dan cara uji: `docs/DASHBOARD.md`.

## 5. Struktur proyek

```
app/            halaman, layout, sitemap, robots, globals.css
  admin/        dashboard
  api/          auth, users, catalog, products, stock, stock-log, sales, orders, costs, photos
components/     Shell, ProductCard, Fridge, Rail, CartDrawer, CartLines, Stepper, ...
  admin/        Admin.tsx, ProductManager.tsx, UsersManager.tsx, Receipt.tsx, ...
lib/            brand.ts (data usaha), cart.tsx (keranjang), catalog.tsx + sales.tsx (klien API), auth.ts, roles.ts (peran dan izin), photos.ts, api.ts, fly.ts
  server/       db.ts (Turso, skema, seed), auth.ts (sesi), password.ts
data/           products.ts (katalog bawaan, di-seed ke database sekali)
docs/           TESTING-UANG.md, DASHBOARD.md, HASIL-PROYEK.md
public/products foto produk + ATRIBUSI.md (kredit foto)
```

## 6. Menjalankan

```bash
npm install
npm run dev            # http://localhost:3000
npm run build && npm start
npx tsc --noEmit       # cek tipe
```

Jalankan **satu** dev server saja per proyek. Dua server berbagi folder `.next` pernah menyebabkan ChunkLoadError.

## 7. Foto

Foto produk adalah foto stok dari Wikimedia Commons, kredit di `public/products/ATRIBUSI.md`.
- "Kulit Sambosa" memakai foto tumpukan tortilla sebagai pendekatan.
- Minuman memakai ikon botol (`minuman.svg`).
- Satu foto per keluarga produk. Foto kemasan asli per varian jauh lebih baik. Ada `// TODO` di `data/products.ts`.

## 8. Yang masih perlu keputusan atau data dari pemilik

1. **Nomor WhatsApp:** dikonfirmasi pemilik: 0817-0055-121 (`lib/brand.ts`, dipakai semua tombol). Nomor "0822 9901 9901" di flyer dan 0896-2214-8082 di `prompt-website-alba-food.md` tidak dipakai.
2. **Foto asli:** kemasan per varian, minuman, dan kulit sambosa.
3. **Bahan/komposisi** per produk: belum ada datanya, jadi belum ditampilkan. Tidak diarang.
4. **Harga** camilan, kurma, bumbu, PO: sekarang "Tanya harga".
5. **Domain sementara:** dikonfirmasi pemilik: `https://albafootmarket.vercel.app` (ejaan "foot" disengaja). Domain `.com` pelanggan nanti cukup lewat `NEXT_PUBLIC_SITE_URL`, tanpa ubah kode.
6. **Favicon, ikon, dan logo:** logo Albarokah Selera Utama dari pemilik dipasang di header, sidebar dashboard, login, kuitansi, dan ikon tab (`app/icon.png`, `app/apple-icon.png`).
7. **Build produksi (`npm run build`):** diuji sukses, 35 halaman statis ter-generate tanpa error (terakhir 26 Nov 2026).
8. **Nama toko dan perusahaan:** toko "Alba Food Market", perusahaan "Albarokah Selera Utama" (dari logo). Pembagian ini asumsi pengembang; bila nama usaha yang benar hanya satu, ubah `contact.name` dan `contact.company` di `lib/brand.ts`. Lihat README, bagian "Nama dan merek".
