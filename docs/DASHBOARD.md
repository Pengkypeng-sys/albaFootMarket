# Dashboard `/admin`

Alat staf toko: pesanan masuk dari website, kasir, kuitansi, daftar penjualan dan piutang, stok dengan riwayat, kelola produk dan foto, akun staf. Login per akun, data tersimpan di database online (Turso), jadi perubahan langsung terlihat oleh semua pembeli dan semua perangkat.

## Penyimpanan

- Database Turso (libSQL). Dev lokal tanpa `TURSO_DATABASE_URL` memakai file `.data/alba.db` (tidak masuk git).
- Skema dibuat otomatis saat pertama dipakai. Katalog bawaan dari `data/products.ts` dimasukkan sekali (flag `seeded`); setelah itu sumber katalog adalah database, bukan file kode.
- Tabel: `products`, `stock`, `stock_log` (riwayat stok), `sales` + `sale_items` + `sale_payments` (pembayaran, DP, pelunasan), `orders` + `order_items` (pesanan website), `product_costs` (modal, privat), `users`, `sessions`, `photos`, `meta`.
- Database lama dimigrasi otomatis saat server pertama kali menyala (kolom baru ditambahkan, transaksi lama dianggap lunas). Cadangkan file `.data/alba.db` (atau database Turso) sebelum memperbarui versi. Dev server harus dimulai ulang agar migrasi berjalan.
- Foto unggahan disimpan sebagai BLOB di tabel `photos` dan disajikan lewat `/api/photos/<id>` (cache permanen). Foto dikompres di browser (sisi terpanjang 1000 px, JPEG, maksimal 500 KB).
- Hanya keranjang pembeli yang masih di `localStorage` perangkat pembeli (`alba-cart-v1`).
- Cadangan: tab Pengaturan > Unduh Backup (pemilik) berisi transaksi (beserta pembayaran), pesanan, dan stok. Produk, foto, modal, dan riwayat stok belum ikut cadangan JSON; cadangkan database Turso lewat dasbor Turso.

## Akun dan peran

Akun pemilik pertama dibuat dari `ADMIN_USERNAME` / `ADMIN_PASSWORD` (env) saat tabel `users` masih kosong. Tidak ada password bawaan. Setelah login pertama, ganti password di Pengaturan dan hapus `ADMIN_PASSWORD` dari env.

| Peran | Menu | Bisa |
|---|---|---|
| Pemilik | semua | semuanya: potongan harga, piutang, batalkan transaksi, modal dan laba, kelola akun, pantau aktivitas semua akun, ganti password akun mana pun |
| Sales toko (kasir) | Pesanan, Kasir, Penjualan | proses pesanan, catat transaksi tunai/transfer/QRIS, lihat transaksinya sendiri |
| Sales kanvasing | Pesanan, Kasir, Penjualan | seperti Sales toko, plus harga grosir dan penjualan bayar sebagian/belakangan (piutang) |
| Produksi | Stok | hanya ubah stok dan lihat riwayat stok |

Izin dipetakan di `lib/roles.ts` dan ditegakkan di server (`lib/server/auth.ts`, `guard`). Menyembunyikan menu hanya kenyamanan; API menolak aksi di luar izin (403).

**Pelanggan** (menu Pelanggan, izin `customers`: pemilik, Sales toko, Sales kanvasing): data nama, HP, alamat, catatan, **jenis** (Umum/Grosir) dan **diskon otomatis (%)**. Menandai grosir butuh izin grosir, mengisi diskon butuh izin diskon (selain itu ditolak 403); hapus hanya pemilik (transaksi lamanya tetap, tidak lagi terhubung). Di Kasir, pilih pelanggan: nama/HP/alamat terisi, pelanggan grosir otomatis dapat harga grosir (walau akun kasirnya tak punya izin grosir), dan diskon pelanggan dihitung dari total belanja; bila ada potongan manual, yang lebih besar dipakai. Slip pesanan dari Kasir: tombol **Buat slip pesanan** di `Kasir.tsx` memakai `POST /api/orders` (staf dengan izin `orders`, `source="staff"`, `ref` dibuat `newOrderRef()`), membuat PNG dengan `orderSlipImage(order, "baru")`, mengunggahnya lewat `uploadSlip("order", ref)` dan membuka `OrderSlipReady` (tautan + WhatsApp ke pembeli). Tidak membuat transaksi, tidak mengurangi stok; transaksi baru terbit saat pesanan diproses (Pesanan → Proses → Kasir). Ongkir: `POST /api/sales` menerima `shipping` (bilangan bulat 0..Rp 5.000.000, hanya bila `delivery="antar"`); `total = barang − potongan + ongkir` sehingga piutang dan pembayaran otomatis memuatnya, sedangkan omzet/laba/CSV memakai `goodsOf(sale)` = `total − shipping` dan ongkir dilaporkan terpisah. Perhitungan diulang di server (`POST /api/sales` dengan `customerId`), jadi klien tidak bisa memalsukannya. Setiap pesanan (web maupun dicatat staf) yang punya nomor HP otomatis mendaftarkan pembelinya sebagai pelanggan Umum tanpa diskon; pelanggan dikenali dari **nomor HP** ("0812…" dan "+62 812…" dianggap sama), bukan nama, karena nama bisa sama. Satu nomor satu pelanggan (menambah/mengubah dengan nomor yang sudah dipakai ditolak 409); pelanggan yang sudah ada tidak diubah, hanya alamat yang masih kosong diisi. Pesanan tanpa nomor HP tidak mendaftarkan siapa pun. Di Kasir, pesanan dicocokkan ke pelanggan lewat nomor HP. Jumlah transaksi dan total belanja per pelanggan (kolom `sales.customer_id`) tampil hanya untuk pemilik. Tabel `customers`, API `/api/customers`.

**Tentang Toko** (pemilik, izin `users`): isi halaman publik `/tentang` disimpan di tabel `meta` (kunci `about`, JSON) lewat `GET/PUT /api/about`; tanpa isi, `lib/about.ts` (`exampleAbout`) dipakai sebagai contoh. Teks dirender sebagai teks (React meng-escape HTML) dan dipangkas di server. **Panduan** (semua peran): `components/admin/Panduan.tsx`, isi per peran; ubah di sana bila fitur berubah. **Stiker Stok Habis**: kartu produk dan galeri detail memakai `useSales().metaOf(slug).isOutOfStock` (stok diatur dan 0).

**Keamanan berlapis (perangkap).** `middleware.ts` mengalihkan jalur yang hanya dicari pemindai (WordPress, phpMyAdmin, `.env`, `.git`, cadangan database, dst.) ke `/api/security/trap`; kolom tersembunyi `pesan_ekstra_1` di form pesanan dan username umpan (`admin`, `root`, … yang tidak ada) di login juga menambah skor. Skor per IP (`security_bans`, hash HMAC; IPv6 per /64) mencapai 3 = login dan pesanan publik dari IP itu ditolak 24 jam (7 hari bila kembali), dan peringatan merah muncul di **Aktivitas** (maks. 60 per jam). Bobot: jalur pemindai 3 (langsung), kolom umpan dan username umpan 1 (tiga kali). **Permintaan dari browser (Sec-Fetch-*, Referer, Origin) tidak pernah memblokir**, supaya halaman jahat tidak bisa memakai `<img>` untuk memblokir pengunjung lain. Pemilik: **Pengaturan → Pemeriksaan keamanan** menampilkan status konfigurasi, jumlah peringatan/blokir, tombol **Cabut blokir**, dan **Periksa password staf** (mencoba belasan tebakan umum per akun). Tes: `npm run test:security` (lihat `tests/security.test.mjs`) dan CI `.github/workflows/ci.yml`.

**Struk PNG (`/api/slips`, halaman publik `/struk/[id]`).** Gambar struk disimpan di server dengan ID acak 96-bit supaya WhatsApp bisa menampilkan pratinjau. Kuitansi (`kind=sale`) hanya bisa dibuat staf untuk **transaksinya sendiri** (pemilik: semua); transaksi orang lain dijawab 404 persis seperti ID yang tidak ada, karena halaman `/struk/[id]` bersifat publik dan memuat nama pembeli dan total. Struk pesanan publik (`kind=order`) wajib dari IP yang sama dengan pemesan, dalam 15 menit, satu gambar per pesanan, dan total penyimpanannya dibatasi 300 MB (penuh = 503; pemesanan tetap jalan, hanya tautan pratinjau yang tidak dibuat). Struk berisi nama, HP, dan alamat pembeli dan disimpan 30 hari (kuitansi 90 hari).

Keamanan:
- Password di-hash scrypt. Sesi: cookie `httpOnly`, `sameSite=lax`, `secure` di produksi, berlaku 30 hari, token disimpan sebagai hash.
- Login dibatasi 5 kali salah per 10 menit per IP+username (penghitung di memori proses; pada hosting serverless batas ini hanya mengurangi, tidak menjamin).
- Permintaan tulis ditolak bila header `Origin` bukan situs sendiri.
- Ganti atau atur ulang password mencabut sesi lama. Harus selalu ada minimal satu akun pemilik; akun sendiri tidak bisa dihapus.
- Halaman `/admin` `noindex` dan tidak ada di sitemap.

## Fitur

- **Pesanan**: pesanan dari keranjang website tercatat otomatis saat pembeli menekan "Kirim pesanan via WhatsApp" (harga dihitung server, bukan dari browser; dibatasi 5 pesanan per IP per 10 menit lewat database). Daftar per status (Baru, Diproses, Siap, Dikirim, Selesai, Batal), filter Pre-order, uang muka (DP), tanggal ambil/kirim, tautan WhatsApp pelanggan. "Proses ke Kasir" memuat pesanan ke Kasir; DP otomatis dihitung sebagai pembayaran sebelumnya; saat transaksi disimpan pesanan menjadi Selesai. Pesan WhatsApp yang tidak masuk otomatis bisa ditempel dan dicatat (kode pesanan yang sama tidak dicatat dua kali). Stok tidak dikunci oleh pesanan; stok baru berkurang saat diproses di Kasir.
- **Kasir**: pilih produk dan jumlah, nama dan HP pembeli, beli di toko/ambil/antar (dengan alamat), cara bayar (Tunai/Transfer/QRIS), catatan, atau tempel pesan WhatsApp. Tunai: isi uang diterima, kembalian dihitung. Pemilik: potongan harga. Pemilik dan Sales kanvasing: "Dibayar" lebih kecil dari tagihan = piutang (kosong = lunas), dan centang **Harga grosir** (produk yang punya harga grosir dan jumlahnya mencapai minimum grosir). Semua perhitungan dilakukan di server; akun tanpa izin ditolak (403). Simpan membuat kuitansi bernomor `AFM-YYMMDD-001` (urut per hari, WIB). Harga, nama, dan modal diambil dari server. Stok dicek dan dikurangi dalam satu transaksi database; stok kurang ditolak.
- **Kuitansi**: unduh sebagai gambar PNG atau kirim gambar kuitansi lewat WhatsApp (bukan teks); memuat potongan, tiap pembayaran, uang diterima, kembalian, dan sisa tagihan. Transaksi batal ditandai DIBATALKAN.
- **Penjualan**: omzet (tanpa transaksi batal), jumlah transaksi, barang terjual, piutang, potongan, uang masuk per metode, rekap produk, riwayat. Filter rentang tanggal, kasir/sales, metode bayar, dan status (lunas/piutang/batal). "Bayar sisa" untuk pelunasan atau cicilan. Pemilik: **Batalkan** transaksi dengan alasan (transaksi tetap tersimpan, stok kembali, omzet tidak menghitungnya; uang yang sudah diterima dikembalikan manual) dan **Laba Kotor** dari modal produk. Ekspor CSV (UTF-8, siap Excel) dan **Laporan Tutup Kasir** yang bisa dicetak (A4). Pemilik melihat semua transaksi; akun lain hanya miliknya.
- **Stok**: ubah stok per produk (tersimpan saat Enter atau pindah kolom), berkurang otomatis saat dijual, merah bila ≤ 5. **Riwayat stok** mencatat siapa mengubah, kapan, dari berapa ke berapa, dan sebabnya (manual, terjual, batal, form produk). Stok yang belum diatur pemilik (semua produk di awal) tidak dilacak: tidak tampil ke pembeli dan pesanan tidak dibatasi, sampai angkanya diisi. Panduan langkah demi langkah: `PANDUAN-PENGGUNA.md`.
- **Produk & Foto** (pemilik): tambah/ubah/hapus produk, harga, harga grosir dan minimalnya, stok, **modal per pack** (privat, tidak ada di katalog publik), produk unggulan, satu foto utama dan sampai 7 foto tambahan (jadi galeri di halaman produk; tombol ★ menjadikan foto tambahan sebagai foto utama).
- **Akun Staf** (pemilik): buat akun, ganti peran, atur ulang password, hapus.
- **Aktivitas** (pemilik): log tindakan semua akun, tabel `activity_log` (`lib/server/activity.ts`, `GET /api/activity`, izin `activity`). Dicatat setelah tindakan berhasil: masuk dan gagal masuk (hanya untuk username yang ada, dengan IP), transaksi baru, pembayaran lanjutan, pembatalan, ubah stok (hanya bila angkanya berubah), simpan dan hapus produk, ubah modal, pesanan yang dicatat atau diubah staf, buat/ubah/hapus akun, ganti password, ubah QRIS. Password tidak pernah masuk log. Kegagalan mencatat tidak membatalkan tindakannya (hanya muncul di log server). Catatan lebih dari 180 hari dihapus saat ada yang login. Tampilan: kartu per akun (terakhir aktif, tindakan hari ini), penyaring jenis, label merah untuk gagal masuk, pembatalan, hapus produk, dan hapus akun, dikelompokkan per hari WIB.
- **Ganti password**: hanya pemilik (Pengaturan hanya tampil untuk pemilik). Pemilik mengganti password sendiri (password lama wajib, `POST /api/auth/password`) atau mengatur ulang password akun mana pun tanpa password lama (`PATCH /api/users/[id]`); sesi akun itu dicabut.
- **Konfirmasi transaksi** (Kasir): tombol Simpan transaksi membuka ringkasan untuk memeriksa barang dan total serta memilih metode bayar. Transfer dan QRIS meminta centang bahwa uang sudah masuk sebelum bisa disimpan. Ini pengaman manusia, bukan verifikasi otomatis.
- **QRIS toko** (Pengaturan, pemilik): unggah gambar QRIS dari bank atau dompet digital. Di Kasir, saat metode QRIS dipilih, tombol **Tampilkan QR toko** membuka QR besar beserta nominal yang harus dibayar. Ini QRIS statis: pembeli mengetik nominal sendiri, dan pembayaran **tidak terverifikasi otomatis**; kasir memastikan lewat notifikasi di HP. Verifikasi otomatis memerlukan QRIS dinamis dari payment gateway (belum dibuat).
- **Ringkasan** (pemilik): pendapatan, transaksi, produk terjual, status stok, pesanan website baru, piutang, grafik 7 hari, produk terlaris, uang masuk per metode.

## Cara uji cepat

1. `ADMIN_PASSWORD=... npm run dev`, buka `/admin`, login sebagai `pemilik`.
2. Akun Staf: buat `kasir1` (Sales toko) dan `produksi1` (Produksi).
3. Produk & Foto: tambah produk, unggah foto utama dan dua foto tambahan, simpan. Buka `/produk/<slug>` di perangkat lain: galeri tampil tanpa login.
4. Login sebagai `kasir1`: menu Pesanan, Kasir, Penjualan, Pengaturan (tanpa kolom potongan/piutang). Kasir: Sambosa Daging ×2, QRIS, simpan: kuitansi `AFM-…-001`, stok berkurang 2 di halaman publik. Di website, isi keranjang lalu kirim: pesanan muncul di tab Pesanan.
5. Login sebagai `produksi1`: hanya menu Stok. Ubah stok, cek di halaman publik.
6. Login sebagai pemilik: Penjualan, batalkan transaksi dengan alasan, stok kembali dan riwayat stok mencatatnya.

Terakhir diuji (19 Nov 2026) di Chromium headless (desktop 1440 px dan HP 390 px, tanpa scroll samping) pada build produksi dan database sementara: 30 pemeriksaan alur UI (login, semua menu, piutang > cicilan, laporan cetak, kasir dengan kembalian, pesanan > kasir, riwayat stok, simpan produk, logout) lulus; sebelumnya 101 skenario API (izin per peran, validasi, balapan, migrasi database lama) lulus. Cetak ke printer fisik dan perangkat fisik belum diuji. Hosting produksi (Turso + Vercel) belum diuji: semua uji memakai file database lokal.

## Batasan yang diketahui

- Foto yang diganti atau dihapus dari produk tetap tersimpan di tabel `photos` (tidak ada pembersihan otomatis).
- Pembeli melihat perubahan dalam sampai 60 detik atau saat membuka kembali tab (katalog dimuat ulang berkala).
- Katalog dimuat di browser setelah halaman terbuka; sebelum itu tampil katalog bawaan dari kode. Halaman produk hasil tambahan dashboard dirender saat diminta, tanpa metadata SEO khusus.
- Piutang dicatat per transaksi (sisa tagihan, cicilan); belum ada tanggal jatuh tempo, pengingat tagihan, harga per pelanggan, atau akun pelanggan. Pesanan lapangan sales kanvasing belum ada.
- Stok satu angka per produk; belum ada stok terpisah per lokasi (toko, mobil kanvasing) atau perpindahan stok antar lokasi.
- Batas pesanan per IP dan batas gagal login memakai IP dari header hosting (`x-vercel-forwarded-for`, `x-real-ip`, atau entri terakhir `x-forwarded-for`). Di Vercel ini akurat; di hosting lain pastikan proxy menimpa header tersebut.
- Login: 8 gagal per IP atau 30 gagal per username dalam 10 menit mengunci sementara (disimpan di database, tabel `login_fails`). Password minimal 10 karakter, ditolak bila kata umum (mis. "bismillah"), angka urut, atau memuat username/nama akun (`checkPassword`, `lib/server/password.ts`). Hitungan IP didahulukan di login agar satu IP tidak bisa mengunci akun orang lain. Pesanan publik tidak memakai CAPTCHA; pemilik bisa menghapus pesanan palsu dengan status Batal.
- `/api/catalog` bersifat publik dan memuat harga grosir serta jumlah terjual per produk (label "Grosir" di web memakai data yang sama).
