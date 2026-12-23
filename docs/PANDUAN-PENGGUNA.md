# Panduan Pengguna Dashboard Alba Food Market

Untuk pemilik dan staf. Buka `/admin` di alamat website, login dengan akun masing-masing. Menu yang tampil mengikuti peran akun.

| Peran | Menu |
|---|---|
| Pemilik | Ringkasan, Pesanan, Pelanggan, Produk & Foto, Kasir, Penjualan, Stok, Akun Staf, Aktivitas, Pengaturan, Tentang Toko |
| Sales toko | Pesanan, Pelanggan, Kasir, Penjualan (transaksinya sendiri) |
| Sales kanvasing | Seperti Sales toko, plus **Harga grosir** dan **Dibayar** (piutang) di Kasir |
| Produksi | Stok (dengan riwayat) |
| Admin produk | Produk & Foto, Stok |

Semua peran juga punya menu **Panduan** di dashboard: isinya versi ringkas dari dokumen ini, hanya bagian yang relevan dengan peran akun yang sedang masuk (`components/admin/Panduan.tsx`).

Akun pemilik pertama dibuat dari `ADMIN_USERNAME` dan `ADMIN_PASSWORD` saat pemasangan. Ganti password-nya setelah login pertama.

**Konfirmasi dengan centang.** Setiap tindakan yang mengubah data (simpan atau hapus produk, ubah stok, simpan pelanggan, buat atau ubah akun, ganti password, ubah status atau DP pesanan, catat pembayaran, batalkan transaksi atau pesanan, ubah QRIS atau halaman Tentang, simpan transaksi di Kasir) menampilkan ringkasan perubahan lebih dulu. Tombol lanjut baru aktif setelah kotak **"Saya sudah memeriksa data di atas dan sudah benar"** dicentang; tindakan berbahaya (hapus, batalkan) diberi peringatan merah, dan pembatalan transaksi meminta alasan. Di menu **Stok**, **+ / −** hanya mengubah angka sementara sampai **Simpan** ditekan. Komponennya `components/admin/Confirm.tsx` (`useConfirm`); tindakan baru di dashboard sebaiknya memakainya juga.

**Halaman awal dan refresh.** Setelah login, dashboard langsung membuka halaman kerja sesuai peran: pemilik ke **Ringkasan**, Sales toko dan Sales kanvasing ke **Kasir**, Produksi ke **Stok**. Halaman yang sedang dibuka tidak hilang saat browser di-refresh, dan alamatnya (misalnya `/admin#terjual`) bisa di-bookmark. Jumlah pesanan baru tampil di judul tab browser, misalnya "(2) Dashboard", jadi terlihat walau dashboard terbuka di tab lain. Daftar pesanan diperbarui otomatis tiap 30 detik.

## 0. Cara pembeli memesan (untuk dijelaskan ke pelanggan)

1. Buka website, pilih produk, tekan **Tambah ke keranjang** (pilih rasa/varian bila ada).
2. Buka **Keranjang**, isi **Nama**, **No. HP**, pilih **Pesan antar** (isi alamat) atau **Ambil di toko**, tambahkan catatan bila perlu.
3. Tekan **Kirim pesanan via WhatsApp**. Muncul jendela **Periksa pesanan Anda** berisi barang, total, nama, HP, dan alamat. Periksa, **centang "Saya sudah memeriksa pesanan…"**, lalu **Kirim via WhatsApp** (tombolnya baru aktif setelah dicentang; **Kembali, ubah dulu** untuk memperbaiki). Website lalu membuat struk pesanan berbentuk gambar.
   - **Di HP**: muncul lembar bagikan. Pilih **WhatsApp**, pilih chat Alba Food Market, lalu kirim.
   - **Di komputer**: gambar disalin dan WhatsApp toko terbuka. Tekan **Ctrl+V** di kolom pesan, lalu kirim. Bila gambar tidak bisa disalin, gambar terunduh; lampirkan sendiri di chat.
4. Admin membalas lewat WhatsApp untuk konfirmasi ongkir dan pembayaran. Pembayaran tidak dilakukan di website.

## 0b. Pelanggan, grosir, dan diskon (Pemilik, Sales toko, Sales kanvasing)

Menu **Pelanggan** menyimpan nama, HP, alamat, catatan, **jenis** (Umum atau Grosir), **diskon otomatis (%)**, dan **Tempo bayar / TOP (hari)**.

- **Tempo bayar (TOP)** untuk pelanggan B2B yang membayar belakangan, mis. `7` = seminggu (0 = bayar langsung). Hanya akun dengan izin piutang (Pemilik, Sales kanvasing) yang bisa mengisinya. Di Kasir, pilih pelanggan itu: kolom **Dibayar** otomatis 0, seluruh tagihan menjadi **piutang** dengan **jatuh tempo** (tanggal transaksi + hari TOP, dihitung server), semua akun kasir boleh menyimpannya. Jatuh tempo tampil di jendela konfirmasi, kuitansi (layar, PNG, WhatsApp), dan daftar Penjualan (tanda **Lewat tempo** merah bila terlambat). Di menu **Pelanggan** tiap pelanggan menampilkan **piutang** dan badge **Lewat tempo** (hanya untuk akun yang boleh melihat semua penjualan), plus kartu **Piutang pelanggan**. Pembayaran dicatat dari Penjualan → **Bayar** seperti piutang biasa.

- **Otomatis**: setiap pesanan yang punya nomor HP mendaftarkan pembelinya. Pelanggan dikenali dari **nomor HP**, bukan nama, karena nama bisa sama. `0812…` dan `+62 812…` dianggap nomor yang sama. Pelanggan yang sudah ada tidak diubah (hanya alamat kosong yang diisi). Pesanan tanpa HP tidak mendaftarkan siapa pun.
- **Manual**: isi form **Tambah pelanggan**. Satu nomor HP hanya untuk satu pelanggan; nomor yang sudah ada ditolak dan menyebut nama pemiliknya.
- **Jenis Grosir** (Pemilik, Sales kanvasing) membuat Kasir otomatis memakai harga grosir untuk pelanggan itu. **Diskon %** (hanya Pemilik) dipotong dari total belanja. Sales toko hanya bisa menambah pelanggan Umum tanpa diskon.
- **Ubah**: klik **Ubah** pada pelanggan, edit, lalu **Simpan perubahan**. **Hapus** hanya Pemilik; transaksi lamanya tetap ada.
- **Cari** dengan nama atau HP, dan saring per jenis. Pemilik juga melihat jumlah transaksi dan total belanja tiap pelanggan.
- Harga grosir hanya berlaku pada produk yang punya **Harga grosir** (lihat bagian 2). Produk lain tetap harga biasa walau pelanggannya grosir.

## 1. Mengganti foto produk (Pemilik)

1. Menu **Produk & Foto**, cari produk, klik **Ubah**.
2. **📁 Upload Foto dari HP / Komputer** untuk foto utama. Foto otomatis dikecilkan di browser (sisi terpanjang 1000 px, maksimal 500 KB, JPEG).
3. Foto tambahan (maksimal 7) muncul sebagai galeri di halaman produk. Tombol **★** menjadikan foto tambahan sebagai foto utama, **✕** menghapusnya.
4. **Simpan**. Pembeli melihat foto baru dalam kira-kira 1 menit, tanpa perlu login.

**Produk satu nama, beda rasa atau ukuran.** Di daftar produk, produk sekeluarga tampil sebagai **satu kartu** ("Pilih Rasa") yang membuka pilihan varian: Sambosa (per rasa), Kebab, Roti canai, dan di kategori **Pastry**: Kulit Sambosa (Large/Medium/Small), Kunafa Kataifi (250/500/1000 g), dan Tortilla (16/19/22/25 cm). Di form produk, kolom **Nama kelompok kartu** menentukan keluarganya: produk satu kategori dengan nama kelompok yang sama digabung (isi **Rasa** bila beda rasa, atau beri nama berakhiran ukuran, mis. "Tortilla 30 cm" dengan kelompok "Tortilla"). Kategori Sambosa, Kebab, dan Roti canai tidak perlu nama kelompok. Minuman, camilan, kurma, dan bumbu tetap satu kartu per produk karena namanya berbeda.

## 2. Mengubah harga dan harga grosir (Pemilik)

1. **Produk & Foto**, klik **Edit & ganti foto** pada produk.
2. Isi **Harga** (eceran). Produk tanpa harga tampil "Tanya via WA" dan tidak bisa dijual di Kasir.
3. Bila produk punya harga grosir, isi **Harga grosir (Rp)** (harus lebih rendah dari harga satuan) dan **Minimal grosir (pack)**. Minimal dikosongkan = harga grosir berlaku dari 1 pack. Kosongkan keduanya bila tidak ada harga grosir. Pembeli di website hanya melihat label "Grosir" pada produk itu, bukan harganya. Harga grosir hanya dipakai di Kasir.
4. **Simpan**. Harga di Kasir selalu diambil dari katalog di server, jadi harga lama tidak bisa terpakai.
5. Isi **Modal per pack** bila ingin laba tampil di menu Penjualan (hanya pemilik yang melihat). Modal yang diubah hanya berlaku untuk transaksi berikutnya; transaksi lama tetap memakai modal saat itu.

## 3. Mengatur stok

Stok **belum diatur** artinya toko belum menghitung stok produk itu. Pembeli tidak melihat angka stok dan pesanan tidak dibatasi. Angka stok baru muncul dan dipakai setelah diisi.

- Menu **Stok** (Pemilik, Produksi): ketik angka lalu tekan **Enter** (atau pindah kolom) untuk menyimpan, atau pakai **−** / **+**. Kosongkan kolom atau klik **Lepas** untuk kembali ke "belum diatur". Tombol **Menipis atau habis** dan **Belum diatur** di atas daftar menyaring produk yang perlu diperhatikan.
- Stok berkurang otomatis setiap transaksi Kasir. Stok 0 tampil **Habis** dan tidak bisa dipesan.
- Merah bila stok 5 atau kurang. Ringkasan memuat daftar stok menipis.
- Klik **Riwayat** pada produk (atau "Lihat riwayat semua perubahan stok") untuk melihat siapa mengubah stok, kapan, dari berapa ke berapa, dan sebabnya (diubah manual, terjual, transaksi dibatalkan, form produk).
- Membatalkan transaksi (Pemilik) mengembalikan stok, hanya untuk produk yang stoknya sudah diatur.
- Produk pre-order tidak dibatasi stok.

## 4. Pesanan dari website

Pembeli yang menekan **Kirim pesanan via WhatsApp** di keranjang otomatis tercatat di menu **Pesanan** (angka merah di menu = pesanan baru). Pembeli wajib mengisi nama, dan alamat bila memilih antar. Pembeli yang mengisi nomor HP otomatis terdaftar di menu **Pelanggan** (jenis Umum, tanpa diskon). Pesanan datang ke WhatsApp toko sebagai **gambar struk PNG** berisi barang, harga, total, dan data pembeli, bukan teks.

1. Buka **Pesanan**. Pesan WhatsApp dari pelanggan tetap masuk seperti biasa; balas lewat tautan nomor HP-nya.
2. Atur **status** (Baru, Diproses, Siap diambil/dikirim, Dikirim, Selesai, Batal) sesuai perkembangan.
3. Isi **Uang muka / DP** dan **Tanggal ambil/kirim** bila perlu (berguna untuk pre-order), lalu **Simpan**. Filter **Pre-order** menampilkan semua pemesan PO.
4. **Proses ke Kasir** memuat pesanan ke Kasir. DP otomatis dihitung sebagai pembayaran sebelumnya, jadi hanya sisanya yang ditagih. Saat transaksi disimpan, pesanan menjadi **Selesai**.
5. Pesan WhatsApp teks yang tidak masuk otomatis: buka **Tempel pesan WhatsApp**, tempel seluruh pesan, klik **Catat pesanan**. Pesan yang sama tidak tercatat dua kali.
6. Pesanan **tidak mengunci stok**. Stok baru berkurang saat pesanan diproses di Kasir.

## 5. Kasir

1. Menu **Kasir**. Cari produk, tekan **+** untuk jumlah, atau **ketik angkanya langsung** di kotak jumlah (mis. 15; tidak bisa melebihi stok). Panel **Detail Transaksi** menampilkan daftar belanjaan dengan harganya; **✕** menghapus satu barang dan **Kosongkan semua** mengosongkan seluruh isian (ada konfirmasi).
2. Isi nama dan HP pembeli (boleh kosong), pilih beli di toko/ambil/antar (alamat bila antar), cara bayar (Tunai / Transfer / QRIS), catatan.
3. **Tunai**: tekan **Uang pas** atau salah satu pecahan yang disarankan (misalnya Rp 50.000, Rp 100.000), atau ketik **Uang diterima** sendiri; kembalian muncul otomatis. Uang kurang dari tagihan tidak bisa disimpan.
   **QRIS**: tekan **Tampilkan QR toko**, pembeli scan dan mengetik nominal yang tampil. Pastikan uang sudah masuk (notifikasi di HP toko) sebelum menekan **Simpan transaksi**. Sistem belum memeriksa pembayaran QRIS secara otomatis.
4. **Pelanggan terdaftar**: pilih dari daftar untuk mengisi nama, HP, dan alamat. Pelanggan **grosir** otomatis dapat harga grosir, dan **diskon %** pelanggan dipotong dari total belanja, walau akun Sales toko tidak punya kolom grosir atau potongan. Tekan **Lepas** bila salah pilih. **Slip pesanan** dari Kasir memakai harga grosir dan diskon pelanggan yang sama dengan transaksi, dan pesanan itu membawa pelanggannya saat diproses. Pesanan website tidak memilih pelanggan grosir atau berdiskon otomatis; bila nomor HP-nya cocok, Kasir memberi peringatan dan Anda memilihnya sendiri bila memang orangnya.
5. **Pemilik**: kolom **Potongan (Rp)**; bila ada diskon pelanggan juga, yang lebih besar dipakai (tidak dijumlahkan). Sales toko tidak punya kolom ini.
   **Harga manual (B2B/negosiasi)**: **Pemilik dan Sales kanvasing** melihat kolom harga kecil di tiap barang belanjaan. Ketik harga satuan per pack, mis. `38000`; kosongkan untuk kembali ke harga otomatis. Kolom bertepi kuning = harga manual, dan konfirmasi menandainya "harga manual". Harga manual ikut ke slip pesanan dan terbawa saat pesanan diproses. Server mencatatnya di **Aktivitas** (harga katalog → harga manual). Sales toko tidak punya kolom ini; pelanggan grosir terdaftar tetap otomatis mendapat harga grosir.
   **Slip pesanan (belum bayar)**: bila pembeli belum membayar, jangan **Simpan transaksi** (itu langsung LUNAS). Isi nama, HP, dan **Pengambilan** (Ambil di toko atau Antar, alamat bila antar), lalu tekan **Buat slip pesanan (belum bayar)**. Pesanan tercatat di tab **Pesanan** (stok belum berkurang, belum masuk omzet), lalu muncul jendela dengan gambar slip PNG. Di HP, **Kirim WhatsApp (PNG)** membuka lembar bagikan dan mengirim gambarnya; di komputer, gambar diunduh lalu chat pembeli terbuka dan Anda tinggal melampirkannya (pesannya berisi rekening dan tautan slip). Ada juga **Unduh PNG** dan **Salin tautan**. Slip memakai harga grosir dan diskon pelanggan bila pelanggan terdaftar dipilih (harga eceran untuk pembeli umum); potongan manual dan ongkir dihitung nanti. Saat pembeli membayar, buka tab **Pesanan** → **Proses** → Kasir terisi → simpan transaksi seperti biasa.
   **Ongkir**: pilih **Pengambilan = Antar**, lalu isi kolom **Ongkir (Rp)** (maksimal Rp 5.000.000; semua akun kasir boleh). Ongkir ditambahkan ke tagihan setelah potongan, tampil di kuitansi, dan ikut menjadi piutang bila belum dibayar. Ongkir **tidak masuk omzet maupun laba** (uangnya diteruskan ke kurir); jumlahnya tampil terpisah di Penjualan dan CSV.
6. **Pemilik dan Sales kanvasing**: kolom **Dibayar**. Isi lebih kecil dari tagihan = sisanya **piutang**; kosong = lunas. Centang **Harga grosir** untuk harga grosir (hanya bila jumlahnya mencapai minimum).
7. Pesanan dari website otomatis tercatat di menu **Pesanan** (gambar struk PNG di WhatsApp hanya untuk dibaca; tidak bisa ditempel). Pesan **teks** WhatsApp lama yang belum tercatat: buka **Tempel pesan WhatsApp**, tempel seluruh pesan, klik **Isi kasir**, periksa, lalu simpan.
8. Menekan **Simpan transaksi** membuka jendela **Konfirmasi transaksi**: periksa data pembeli (isian yang kosong bertanda kuning **Kosong**, alamat dan ongkir yang kosong untuk pesanan antar lebih mencolok), barang dan total, **pilih atau ganti metode bayar** (Tunai / Transfer / QRIS), lalu tekan **Simpan transaksi** lagi. Untuk Transfer dan QRIS, centang dulu **Uang ... sudah masuk**; tombol simpan baru aktif setelah itu (QRIS punya tombol **Tampilkan QR toko** di jendela ini). **Kembali** menutup jendela tanpa menyimpan. Setelah disimpan terbit kuitansi bernomor `AFM-YYMMDD-001` (urut per hari) yang memuat potongan, pembayaran, kembalian, dan sisa tagihan. Dari kuitansi: **Unduh PNG** (gambar kuitansi) atau **Kirim WhatsApp** (gambar kuitansi, bukan teks).
9. Jumlah melebihi stok ditolak dengan pesan "Stok ... tinggal N".

## 6. Laporan penjualan, piutang, dan Excel/CSV

1. Menu **Penjualan**. Tombol periode cepat (**Hari ini**, **7 hari terakhir**, **Bulan ini**, **Semua tanggal**) mengisi tanggal sekaligus. Filter lain: rentang tanggal manual, kasir/sales, metode bayar, status (lunas, piutang, batal). Di Ringkasan, kartu **Piutang** langsung membuka Penjualan yang sudah disaring ke piutang.
2. Tampil omzet, jumlah transaksi, barang terjual, piutang, potongan, uang masuk per metode, rekap produk, dan riwayat. Pemilik juga melihat **Laba Kotor** (dari transaksi yang semua barangnya sudah punya modal).
3. **Piutang**: klik **Bayar sisa …** pada transaksi bertanda PIUTANG, isi jumlah dan metode. Boleh dicicil sampai lunas.
4. **Batalkan** (Pemilik): isi alasan. Transaksi tetap tersimpan dengan tanda BATAL, stok kembali, dan tidak dihitung di omzet. **Uang yang sudah diterima harus dikembalikan sendiri**; sistem tidak mengurusnya.
5. **Ekspor CSV** mengunduh daftar yang sedang tampil. Buka dengan Excel atau Google Sheets. Nilai tingkat transaksi (total, dibayar, sisa) hanya di baris pertama tiap transaksi agar tidak terhitung ganda.
6. **Laporan Tutup Kasir** membuat ringkasan periode yang dipilih (omzet, uang masuk per metode, piutang, per kasir, produk terjual) dan bisa dicetak. Untuk laporan harian, tekan **Hari ini** lalu buka laporannya.
7. Pemilik melihat semua transaksi. Akun lain hanya melihat miliknya.

## 7. Akun staf (Pemilik)

Menu **Akun Staf**: buat akun baru, pilih peran, atur ulang password, ganti peran, atau hapus. Beri tiap orang akun sendiri agar transaksi tercatat atas namanya.

## 7b. Memantau akun lain (Pemilik)

Menu **Aktivitas** menampilkan apa yang dilakukan tiap akun, terbaru di atas, dikelompokkan per hari (waktu WIB) dan diperbarui otomatis tiap 30 detik.

- Kartu di atas: **Semua akun** dan satu kartu per akun, berisi peran, kapan terakhir aktif, dan jumlah tindakan hari ini. Klik kartu untuk melihat satu akun saja; klik lagi untuk kembali.
- Penyaring jenis: **Penjualan** (transaksi baru, pembayaran lanjutan, pembatalan), **Stok & produk** (ubah stok, simpan atau hapus produk, ubah modal), **Pesanan**, **Akun & keamanan** (masuk, gagal masuk, buat/ubah/hapus akun, ganti password, ubah QRIS).
- Label **merah** menandai hal yang perlu dicek: gagal masuk, pembatalan transaksi, hapus produk, hapus akun.
- **Muat lebih banyak** menampilkan catatan yang lebih lama. Catatan disimpan 180 hari.
- Yang dicatat hanya tindakan yang berhasil, dengan ringkasannya (nomor transaksi, nominal, perubahan stok atau harga). Password tidak pernah dicatat. Pesanan yang masuk dari website oleh pembeli umum tidak dicatat di sini (ada di menu Pesanan).
- Gagal masuk hanya tercatat bila username-nya ada. Percobaan dengan username yang tidak dikenal tidak masuk log.

## 8. Ganti password

Hanya **Pemilik** yang bisa mengganti password. Menu **Pengaturan** tidak tampil untuk Sales toko, Sales kanvasing, dan Produksi.

Menu **Pengaturan > Ganti password**: pilih **Akun**.

- **Akun saya**: isi password lama dan password baru (minimal 10 karakter, bukan kata umum), **Simpan**.
- **Akun lain**: isi password baru saja, **Simpan**. Password lama akun itu tidak diperlukan. Akun tersebut keluar dari semua perangkat dan harus masuk lagi dengan password baru.

Staf yang lupa atau ingin mengganti password harus meminta pemilik.

**QRIS toko (Pemilik):** di Pengaturan, bagian **QRIS toko**, klik **Unggah QR** lalu pilih gambar QRIS dari bank atau dompet digital Anda. **Ganti QR** untuk mengganti, **Hapus** untuk menghapus. Tanpa gambar ini, Kasir hanya menampilkan pemberitahuan bahwa QR belum diunggah.

## 8b. Halaman "Tentang kami" (Pemilik)

Website punya halaman **Tentang** (`/tentang`, ada di menu atas dan footer). Sebelum Anda mengisinya, yang tampil adalah **contoh** dari pengembang.

1. Menu **Tentang Toko**: isi **Judul**, **Kalimat pembuka**, **Cerita toko** (pisahkan paragraf dengan baris kosong), dan **Keunggulan toko** (maksimal 6 kotak).
2. **Simpan**. Halaman di website langsung berubah; **Lihat halamannya** membukanya.
3. **Kembalikan ke contoh** menghapus tulisan Anda. Alamat, jam buka, dan layanan di halaman itu otomatis dari data toko.
4. Tulisan hanya teks biasa (kode HTML tidak dijalankan).

## 8c. Stiker "Stok Habis"

Produk yang stoknya diatur dan mencapai 0 tampil dengan foto diredupkan dan **stiker "Stok Habis"** di kartu produk dan di halaman detail, tombol pesannya nonaktif. Isi stok lagi di menu **Stok** agar stiker hilang. Produk yang stoknya "belum diatur" dan produk pre-order tidak pernah berstiker.

## 8d. Pemeriksaan keamanan dan peringatan (Pemilik)

Menu **Pengaturan → Pemeriksaan keamanan** memeriksa hal-hal yang sering terlupa:

- **ADMIN_PASSWORD sudah dihapus dari hosting?** Bila belum (tanda ✗), hapus di Vercel: Settings, Environment Variables.
- **Peringatan 24 jam dan IP diblokir.** Situs memasang **jebakan** yang tidak pernah disentuh pengunjung biasa: jalur yang dicari pemindai, kolom tersembunyi di form pesanan, dan username umpan seperti `admin`. Yang menyentuhnya diblokir dari login dan pesanan, dan muncul **peringatan merah di menu Aktivitas**. Bila Wi-Fi toko atau jaringan operator ikut terblokir, tekan **Cabut blokir**.
- **Periksa password staf**: mencoba belasan tebakan paling umum (mis. "bismillah", username sendiri, 12345678) pada setiap akun. Akun yang ketahuan harus diatur ulang di **Akun Staf**. Password baru minimal 10 karakter dan bukan kata umum.

Lakukan pemeriksaan ini setiap kali menambah akun, dan rutin sebulan sekali.

## 9. Cadangan data (Pemilik)

**Pengaturan > Unduh Backup Lengkap (.JSON)** berisi transaksi (beserta pembayaran dan modal per barang), pesanan, dan stok. Karena memuat modal, simpan berkas ini sendiri dan jangan dibagikan. Produk, foto, dan riwayat stok tidak ikut berkas ini. Cadangkan database lewat dasbor Turso. Unduh backup berkala dan simpan di tempat lain.

## 9b. Memasang website online (Pemilik / pengembang)

1. Buat database di turso.tech, salin **URL** dan **token**-nya.
2. Push kode ke GitHub, lalu impor repo itu di Vercel.
3. Di Vercel, **Settings > Environment Variables**, isi `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, dan `ADMIN_PASSWORD` (minimal 10 karakter, bukan kata umum; `ADMIN_USERNAME` bila tidak mau `pemilik`). Tanpa `TURSO_DATABASE_URL`, aplikasi sengaja menolak jalan di Vercel.
4. Deploy, buka `/admin`, login, lalu **ganti password** di Pengaturan dan **hapus `ADMIN_PASSWORD`** dari Vercel.
5. Database online mulai kosong: katalog dan foto terisi otomatis, tetapi stok, penjualan, dan akun dari komputer lokal tidak ikut.
6. Coba satu pesanan dari HP: kirim pesanan, cek muncul di **Pesanan**, lalu batalkan.

## 10. Bila ada masalah

- Perubahan belum terlihat oleh pembeli: tunggu sekitar 1 menit, lalu muat ulang halaman.
- Lupa password: Pemilik mengatur ulang di **Akun Staf**. Bila pemilik yang lupa, ubah lewat database atau hubungi pengembang.
- Transaksi ditolak: baca pesan merahnya. Penyebab umum: stok kurang, produk belum berharga, atau akun tidak berhak memakai harga grosir, potongan, atau bayar belakangan.

## Batasan yang perlu diketahui

- Checkout pembeli adalah pesan WhatsApp, bukan pembayaran online. Pesanan website tercatat di dashboard, tetapi pembayarannya tetap dicatat manual oleh staf.
- Piutang dicatat per transaksi; belum ada tanggal jatuh tempo atau pengingat tagihan.
- Stok satu angka per produk; belum ada stok terpisah toko dan mobil kanvasing.
- Cetak ke printer thermal belum diuji di perangkat fisik.
- Foto produk di website: sambosa, kebab mozarella, roti canai ori, onde-onde, dan kulit sambosa sudah foto kemasan asli. Kebab daging, roti canai milky, minuman, camilan, kurma, dan bumbu masih foto contoh sampai fotonya ada (ganti di **Produk & Foto**).
- Struk pesanan PNG dikirim lewat lembar bagikan HP atau ditempel manual di komputer. Nomor tujuan tidak terisi otomatis di HP, dan jalur ini belum diuji di HP asli.
- Pelanggan dikenali dari nomor HP. Pesanan tanpa nomor HP tidak mendaftarkan pelanggan.
