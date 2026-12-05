# Alba Food Market

Website katalog Alba Food Market, Sawangan, Depok. Next.js 15 (App Router), TypeScript, CSS biasa, database Turso (libSQL). Pembeli checkout lewat WhatsApp; staf memakai dashboard dengan login per akun.

```bash
npm install
cp .env.example .env.local   # isi ADMIN_PASSWORD untuk akun pemilik pertama
npm run dev                  # tanpa TURSO_DATABASE_URL memakai file lokal .data/alba.db
npm run build && npm start
npx tsc --noEmit
```

## Nama dan merek

Tiga nama, semuanya diatur di `lib/brand.ts` (jangan menulis nama langsung di komponen):

- **Alba Food Market** (`contact.name`): nama toko. Sama dengan domain, WhatsApp, dan Instagram. Tampil di header, kuitansi, dan judul halaman.
- **Albarokah Selera Utama** (`contact.company`): nama perusahaan pada logo. Tampil di footer, kuitansi, laporan tutup kasir, dan data terstruktur Google (`legalName`).
- **Albafroz**: merek produk sendiri (label di kartu produk), bukan nama toko.

Logo: `public/logo-mark.png` (lambang) dan `public/logo-albarokah.png` (lambang dengan tulisan). Ikon tab dan layar utama HP: `app/icon.png`, `app/apple-icon.png`. Teks pesan WhatsApp "Halo Alba Food Market, ..." sengaja dibiarkan karena format pesan pesanan dibaca balik oleh Kasir.

## Halaman

- `/` beranda: pencarian, kulkas animasi, kategori, produk, info toko
- `/produk`, `/produk/[slug]`: katalog (`?q=`, `?kategori=`) dan detail
- `/lokasi`: rute, kontak, peta
- `/keranjang`: keranjang dan checkout WhatsApp
- `/admin`: dashboard staf (kasir + kuitansi, penjualan, stok, produk & foto, akun); menu mengikuti peran akun

## File kunci

- `lib/brand.ts`: kontak, alamat, jam buka (WIB), `waLink`
- `data/products.ts`: katalog produk
- `lib/cart.tsx`: keranjang; `lib/catalog.tsx`, `lib/sales.tsx`: katalog, stok, penjualan (data dari `/api/*`); `lib/server/`: database, sesi, hash password
- `components/Shell.tsx`: header, footer, tab bar HP
- `app/fonts/`: font Plus Jakarta Sans (lisensi SIL OFL) disimpan di repo supaya build tidak bergantung pada Google Fonts
- `components/admin/admin.css`: seluruh gaya dashboard (tema "buku kas toko"); ikon SVG dashboard di `components/admin/icons.tsx`

## Dokumentasi

- `docs/HASIL-PROYEK.md`: ringkasan lengkap hasil proyek dan hal yang belum final
- `docs/PANDUAN-PENGGUNA.md`: panduan pengguna dashboard (foto, harga, stok, kasir, laporan, akun, backup)
- `docs/DASHBOARD.md`: akun, peran, penyimpanan, cara pakai dan uji dashboard
- `docs/TESTING-UANG.md`: uji harga, total, dan pesan WhatsApp
- `public/products/ATRIBUSI.md`: kredit foto

## Belum final

Cari `TODO`:

- foto kemasan asli per varian dan foto minuman
- domain produksi di `app/layout.tsx`, `app/sitemap.ts`, `app/robots.ts`
