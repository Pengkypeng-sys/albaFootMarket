# Panduan Pengguna Dashboard Alba Food Market

Untuk pemilik dan staf. Buka `/admin` di alamat website, login dengan akun masing-masing. Menu yang tampil mengikuti peran akun.

| Peran | Menu |
|---|---|
| Pemilik | Ringkasan, Pesanan, Produk & Foto, Kasir, Penjualan, Stok, Akun Staf, Aktivitas, Pengaturan |
| Sales toko | Pesanan, Kasir, Penjualan (transaksinya sendiri) |
| Sales kanvasing | Seperti Sales toko, plus **Harga grosir** dan **Dibayar** (piutang) di Kasir |
| Produksi | Stok (dengan riwayat) |

Akun pemilik pertama dibuat dari `ADMIN_USERNAME` dan `ADMIN_PASSWORD` saat pemasangan. Ganti password-nya setelah login pertama.

**Halaman awal dan refresh.** Setelah login, dashboard langsung membuka halaman kerja sesuai peran: pemilik ke **Ringkasan**, Sales toko dan Sales kanvasing ke **Kasir**, Produksi ke **Stok**. Halaman yang sedang dibuka tidak hilang saat browser di-refresh, dan alamatnya (misalnya `/admin#terjual`) bisa di-bookmark. Jumlah pesanan baru tampil di judul tab browser, misalnya "(2) Dashboard", jadi terlihat walau dashboard terbuka di tab lain. Daftar pesanan diperbarui otomatis tiap 30 detik.

## 1. Mengganti foto produk (Pemilik)

1. Menu **Produk & Foto**, cari produk, klik **Ubah**.
2. **📁 Upload Foto dari HP / Komputer** untuk foto utama. Foto otomatis dikecilkan di browser (sisi terpanjang 1000 px, maksimal 500 KB, JPEG).
3. Foto tambahan (maksimal 7) muncul sebagai galeri di halaman produk. Tombol **★** menjadikan foto tambahan sebagai foto utama, **✕** menghapusnya.
4. **Simpan**. Pembeli melihat foto baru dalam kira-kira 1 menit, tanpa perlu login.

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

Pembeli yang menekan **Kirim pesanan via WhatsApp** di keranjang otomatis tercatat di menu **Pesanan** (angka merah di menu = pesanan baru). Pembeli wajib mengisi nama, dan alamat bila memilih antar.

1. Buka **Pesanan**. Pesan WhatsApp dari pelanggan tetap masuk seperti biasa; balas lewat tautan nomor HP-nya.
2. Atur **status** (Baru, Diproses, Siap diambil/dikirim, Dikirim, Selesai, Batal) sesuai perkembangan.
3. Isi **Uang muka / DP** dan **Tanggal ambil/kirim** bila perlu (berguna untuk pre-order), lalu **Simpan**. Filter **Pre-order** menampilkan semua pemesan PO.
4. **Proses ke Kasir** memuat pesanan ke Kasir. DP otomatis dihitung sebagai pembayaran sebelumnya, jadi hanya sisanya yang ditagih. Saat transaksi disimpan, pesanan menjadi **Selesai**.
5. Pesan WhatsApp yang tidak masuk otomatis: buka **Tempel pesan WhatsApp**, tempel seluruh pesan, klik **Catat pesanan**. Pesan yang sama tidak tercatat dua kali.
6. Pesanan **tidak mengunci stok**. Stok baru berkurang saat pesanan diproses di Kasir.

## 5. Kasir

1. Menu **Kasir**. Cari produk, tekan **+** untuk jumlah. Panel **Detail Transaksi** menampilkan daftar belanjaan dengan harganya; **✕** menghapus satu barang dan **Kosongkan semua** mengosongkan seluruh isian (ada konfirmasi).
2. Isi nama dan HP pembeli (boleh kosong), pilih beli di toko/ambil/antar (alamat bila antar), cara bayar (Tunai / Transfer / QRIS), catatan.
3. **Tunai**: tekan **Uang pas** atau salah satu pecahan yang disarankan (misalnya Rp 50.000, Rp 100.000), atau ketik **Uang diterima** sendiri; kembalian muncul otomatis. Uang kurang dari tagihan tidak bisa disimpan.
   **QRIS**: tekan **Tampilkan QR toko**, pembeli scan dan mengetik nominal yang tampil. Pastikan uang sudah masuk (notifikasi di HP toko) sebelum menekan **Simpan transaksi**. Sistem belum memeriksa pembayaran QRIS secara otomatis.
4. **Pemilik**: kolom **Potongan (Rp)**. Sales toko tidak punya kolom ini.
5. **Pemilik dan Sales kanvasing**: kolom **Dibayar**. Isi lebih kecil dari tagihan = sisanya **piutang**; kosong = lunas. Centang **Harga grosir** untuk harga grosir (hanya bila jumlahnya mencapai minimum).
6. Pesanan dari WhatsApp yang belum tercatat: buka **Tempel pesan WhatsApp**, tempel seluruh pesan, klik **Isi kasir**, periksa, lalu simpan.
7. Menekan **Simpan transaksi** membuka jendela **Konfirmasi transaksi**: periksa barang dan total, **pilih atau ganti metode bayar** (Tunai / Transfer / QRIS), lalu tekan **Simpan transaksi** lagi. Untuk Transfer dan QRIS, centang dulu **Uang ... sudah masuk**; tombol simpan baru aktif setelah itu (QRIS punya tombol **Tampilkan QR toko** di jendela ini). **Kembali** menutup jendela tanpa menyimpan. Setelah disimpan terbit kuitansi bernomor `AFM-YYMMDD-001` (urut per hari) yang memuat potongan, pembayaran, kembalian, dan sisa tagihan. Dari kuitansi: **Cetak / PDF** atau **Kirim WhatsApp**.
8. Jumlah melebihi stok ditolak dengan pesan "Stok ... tinggal N".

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

- **Akun saya**: isi password lama dan password baru (minimal 8 karakter), **Simpan**.
- **Akun lain**: isi password baru saja, **Simpan**. Password lama akun itu tidak diperlukan. Akun tersebut keluar dari semua perangkat dan harus masuk lagi dengan password baru.

Staf yang lupa atau ingin mengganti password harus meminta pemilik.

**QRIS toko (Pemilik):** di Pengaturan, bagian **QRIS toko**, klik **Unggah QR** lalu pilih gambar QRIS dari bank atau dompet digital Anda. **Ganti QR** untuk mengganti, **Hapus** untuk menghapus. Tanpa gambar ini, Kasir hanya menampilkan pemberitahuan bahwa QR belum diunggah.

## 9. Cadangan data (Pemilik)

**Pengaturan > Unduh Backup Lengkap (.JSON)** berisi transaksi (beserta pembayaran dan modal per barang), pesanan, dan stok. Karena memuat modal, simpan berkas ini sendiri dan jangan dibagikan. Produk, foto, dan riwayat stok tidak ikut berkas ini. Cadangkan database lewat dasbor Turso. Unduh backup berkala dan simpan di tempat lain.

## 10. Bila ada masalah

- Perubahan belum terlihat oleh pembeli: tunggu sekitar 1 menit, lalu muat ulang halaman.
- Lupa password: Pemilik mengatur ulang di **Akun Staf**. Bila pemilik yang lupa, ubah lewat database atau hubungi pengembang.
- Transaksi ditolak: baca pesan merahnya. Penyebab umum: stok kurang, produk belum berharga, atau akun tidak berhak memakai harga grosir, potongan, atau bayar belakangan.

## Batasan yang perlu diketahui

- Checkout pembeli adalah pesan WhatsApp, bukan pembayaran online. Pesanan website tercatat di dashboard, tetapi pembayarannya tetap dicatat manual oleh staf.
- Piutang dicatat per transaksi; belum ada tanggal jatuh tempo atau pengingat tagihan.
- Stok satu angka per produk; belum ada stok terpisah toko dan mobil kanvasing.
- Cetak ke printer thermal belum diuji di perangkat fisik.
- Foto dan harga di website saat ini masih contoh sampai domain dan data asli dimasukkan.
