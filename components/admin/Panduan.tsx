"use client";

import { roleLabels, type Role } from "@/lib/roles";

/** Satu langkah/butir panduan. `roles` kosong = tampil untuk semua peran yang melihat bagiannya. `**tebal**` untuk nama tombol/menu. */
type Item = { text: string; roles?: Role[] };
type Section = { id: string; title: string; roles: Role[]; intro?: string; items: Item[] };

const ALL: Role[] = ["owner", "kasir", "kanvasing", "produksi", "produk"];
const SELL: Role[] = ["owner", "kasir", "kanvasing"];

/** Isi panduan. Ubah di sini bila fitur dashboard berubah; menu dan izin mengikuti `lib/roles.ts`. */
const sections: Section[] = [
  {
    id: "mulai",
    title: "Mulai dan keluar",
    roles: ALL,
    items: [
      { text: "Masuk di alamat `/admin` dengan username dan password akun Anda. Setiap orang punya akun sendiri agar pekerjaannya tercatat atas namanya." },
      { text: "Menu di kiri mengikuti peran akun. Di HP, buka menu dengan tombol di kiri atas." },
      { text: "Halaman yang sedang dibuka tidak hilang saat browser di-refresh." },
      { text: "**Setiap tindakan yang mengubah data** (simpan, tambah, ubah, hapus, batalkan, catat pembayaran) menampilkan jendela **ringkasan** dulu. Periksa isinya, **centang \"Saya sudah memeriksa…\"**, baru tombol aktif. **Batal** menutup tanpa mengubah apa pun. Untuk stok, tombol **+ / −** hanya mengubah angka sementara; tekan **Simpan** untuk konfirmasi." },
      { text: "Selesai bekerja, tekan **Keluar akun** di kiri bawah, terutama di perangkat bersama." },
      { text: "Lupa password atau ingin menggantinya: minta **Pemilik** mengatur ulang di menu **Pengaturan**. Staf tidak bisa mengganti sendiri.", roles: ["kasir", "kanvasing", "produksi", "produk"] },
    ],
  },
  {
    id: "ringkasan",
    title: "Ringkasan",
    roles: ["owner"],
    intro: "Gambaran toko hari ini.",
    items: [
      { text: "Kartu atas: omzet, jumlah transaksi, uang masuk, **Piutang**, dan pesanan baru. Klik kartu **Piutang** untuk langsung melihat transaksi yang belum lunas." },
      { text: "Daftar **stok menipis** (5 atau kurang) agar tahu apa yang perlu diproduksi." },
      { text: "Transaksi terakhir bisa diklik untuk membuka kuitansinya." },
    ],
  },
  {
    id: "pesanan",
    title: "Pesanan dari website",
    roles: SELL,
    intro: "Pembeli memesan dari keranjang website, lalu mengirim struk pesanan berbentuk gambar PNG ke WhatsApp toko. Pesanannya otomatis tercatat di sini.",
    items: [
      { text: "Angka merah di menu **Pesanan** = pesanan baru. Daftar diperbarui tiap 30 detik." },
      { text: "Balas pembeli lewat WhatsApp: klik nomor HP-nya. Konfirmasi ongkir dan pembayaran di sana; pembayaran tidak terjadi di website." },
      { text: "Atur **status**: Baru, Diproses, Siap diambil/dikirim, Dikirim, Selesai, Batal." },
      { text: "Isi **Uang muka / DP** dan **Tanggal ambil/kirim** bila perlu (berguna untuk pre-order), lalu **Simpan**." },
      { text: "**Proses ke Kasir** memuat pesanan ke Kasir. DP otomatis dihitung sudah dibayar, jadi hanya sisanya yang ditagih. Setelah transaksi disimpan, pesanan menjadi **Selesai**." },
      { text: "Pesanan **tidak mengunci stok**; stok baru berkurang saat diproses di Kasir." },
      { text: "Pesan teks WhatsApp yang tidak masuk otomatis: **Tempel pesan WhatsApp**, tempel seluruh pesan, **Catat pesanan**." },
      { text: "Setiap pesanan yang berisi nomor HP otomatis mendaftarkan pembelinya di menu **Pelanggan**." },
    ],
  },
  {
    id: "pelanggan",
    title: "Pelanggan, grosir, dan diskon",
    roles: SELL,
    intro: "Daftar pembeli. Dikenali dari nomor HP, bukan nama, karena nama bisa sama. 0812… dan +62 812… dianggap nomor yang sama.",
    items: [
      { text: "Pelanggan masuk **otomatis** dari pesanan website yang punya nomor HP (jenis Umum, tanpa diskon). Pesanan tanpa HP tidak mendaftarkan siapa pun." },
      { text: "Tambah manual lewat form **Tambah pelanggan**. Satu nomor HP hanya untuk satu pelanggan; nomor yang sudah ada ditolak dan menyebut nama pemiliknya." },
      { text: "**Ubah** untuk mengedit, lalu **Simpan perubahan**. Cari dengan nama atau HP; saring per jenis." },
      { text: "Jenis **Grosir** membuat Kasir otomatis memakai harga grosir untuk pelanggan itu (hanya untuk produk yang punya harga grosir).", roles: ["owner", "kanvasing"] },
      { text: "Kolom **Diskon otomatis (%)** dipotong dari total belanja di Kasir.", roles: ["owner"] },
      { text: "Anda hanya bisa menambah pelanggan **Umum** tanpa diskon. Minta Pemilik atau Sales kanvasing bila pelanggan perlu dijadikan grosir atau diberi diskon.", roles: ["kasir"] },
      { text: "Jenis Grosir dan diskon hanya bisa diatur Pemilik atau Sales kanvasing; diskon % hanya Pemilik.", roles: ["kanvasing"] },
      { text: "**Tempo bayar / TOP (hari)** untuk pelanggan B2B yang membayar belakangan (mis. 7 = seminggu). Di Kasir, pelanggan itu otomatis jadi piutang dengan jatuh tempo, dan daftar pelanggan menampilkan piutang serta tanda Lewat tempo.", roles: ["owner", "kanvasing"] },
      { text: "**Hapus** pelanggan hanya oleh Pemilik; transaksi lamanya tetap ada. Pemilik juga melihat jumlah transaksi dan total belanja tiap pelanggan.", roles: ["owner"] },
    ],
  },
  {
    id: "kasir",
    title: "Kasir (mencatat penjualan)",
    roles: SELL,
    items: [
      { text: "Cari produk, tekan **+** untuk jumlah. Panel **Detail Transaksi** di kanan menampilkan belanjaan dan harganya; **✕** menghapus satu barang, **Kosongkan semua** mengosongkan isian." },
      { text: "**Pelanggan terdaftar**: pilih dari daftar untuk mengisi nama, HP, dan alamat. Pelanggan grosir otomatis dapat harga grosir, dan diskon % pelanggan dipotong dari total. **Lepas** bila salah pilih. Slip pesanan juga memakai harga dan diskon pelanggan ini." },
      { text: "Pelanggan dengan **Tempo bayar** (TOP) otomatis dicatat sebagai piutang: kolom Dibayar terisi 0 dan jatuh tempo muncul di konfirmasi. Isi Dibayar bila pembeli memberi uang muka." },
      { text: "Nama dan HP pembeli boleh kosong untuk pembeli umum. Pilih beli di toko, ambil, atau antar (isi alamat)." },
      { text: "**Tunai**: tekan **Uang pas** atau pecahan yang disarankan, atau ketik **Uang diterima**. Kembalian muncul otomatis. Uang kurang dari tagihan tidak bisa disimpan." },
      { text: "**QRIS**: tekan **Tampilkan QR toko**, pembeli scan lalu membayar. Pastikan uang sudah masuk di HP toko sebelum menyimpan; sistem tidak memeriksanya otomatis." },
      { text: "**Transfer**: pastikan uang sudah masuk ke rekening, lalu centang konfirmasinya." },
      { text: "**Harga manual**: di tiap barang belanjaan ada kolom kecil untuk mengetik harga satuan (mis. harga B2B hasil negosiasi). Kosongkan untuk kembali ke harga otomatis. Perubahan tercatat di Aktivitas.", roles: ["owner", "kanvasing"] },
      { text: "Pembeli belum bayar? Jangan **Simpan transaksi** (langsung LUNAS). Isi nama, HP, dan Pengambilan, lalu tekan **Buat slip pesanan (belum bayar)** dan kirim gambar PNG-nya lewat WhatsApp (di komputer: gambar diunduh, lampirkan di chat yang terbuka). Saat pembeli bayar, buka tab **Pesanan**, tekan **Proses**, lalu simpan transaksi.", roles: SELL },
      { text: "Pilih **Pengambilan = Antar** untuk mengisi **Ongkir (Rp)**. Ongkir ditambahkan ke tagihan dan tampil di kuitansi, tetapi tidak dihitung sebagai omzet atau laba.", roles: SELL },
      { text: "Kolom **Potongan (Rp)** untuk memberi potongan harga. Bila pelanggan juga berdiskon, yang lebih besar dipakai (tidak dijumlahkan).", roles: ["owner"] },
      { text: "Centang **Harga grosir** untuk pembeli grosir (berlaku bila jumlahnya mencapai minimum grosir produk).", roles: ["owner", "kanvasing"] },
      { text: "Kolom **Dibayar**: isi lebih kecil dari tagihan = sisanya menjadi **piutang**; kosong = lunas.", roles: ["owner", "kanvasing"] },
      { text: "Anda tidak punya kolom potongan, harga grosir manual, atau piutang. Hubungi Pemilik bila pembeli butuh itu.", roles: ["kasir"] },
      { text: "**Simpan transaksi** membuka jendela konfirmasi: periksa barang dan total, pilih atau ganti metode bayar, lalu **Simpan transaksi** lagi. Terbit kuitansi bernomor `AFM-YYMMDD-001`; dari sana bisa **Cetak / PDF** atau **Kirim WhatsApp**." },
      { text: "Jumlah melebihi stok ditolak dengan pesan \"Stok … tinggal N\"." },
    ],
  },
  {
    id: "penjualan",
    title: "Penjualan, piutang, dan laporan",
    roles: SELL,
    items: [
      { text: "Pakai tombol **Hari ini**, **7 hari terakhir**, **Bulan ini**, atau atur tanggal sendiri. Filter lain: kasir, metode bayar, status (lunas, piutang, batal)." },
      { text: "Anda hanya melihat transaksi yang Anda catat sendiri.", roles: ["kasir", "kanvasing"] },
      { text: "Pemilik melihat semua transaksi, dan **Laba Kotor** bila modal produk sudah diisi.", roles: ["owner"] },
      { text: "**Piutang**: klik **Bayar sisa …** pada transaksi bertanda PIUTANG, isi jumlah dan metode. Boleh dicicil sampai lunas." },
      { text: "**Batalkan** (Pemilik): isi alasan. Transaksi tetap tersimpan bertanda BATAL, stok kembali. Uang yang sudah diterima harus dikembalikan sendiri.", roles: ["owner"] },
      { text: "**Ekspor CSV** mengunduh daftar yang tampil (buka di Excel). **Laporan Tutup Kasir** membuat ringkasan periode yang bisa dicetak; untuk laporan harian, pilih **Hari ini**." },
    ],
  },
  {
    id: "stok",
    title: "Stok",
    roles: ["owner", "produksi", "produk"],
    intro: "Stok \"belum diatur\" berarti toko belum menghitung stok produk itu: pembeli tidak melihat angkanya dan pesanan tidak dibatasi.",
    items: [
      { text: "Ketik angka lalu tekan **Enter**, atau pakai **−** / **+**, untuk menyimpan. **Lepas** atau kosongkan kolom untuk kembali ke \"belum diatur\"." },
      { text: "Stok berkurang otomatis setiap transaksi Kasir. Stok 0 tampil **Habis** dan tidak bisa dipesan. Merah bila 5 atau kurang." },
      { text: "Tombol **Menipis atau habis** dan **Belum diatur** menyaring produk yang perlu diperhatikan." },
      { text: "**Riwayat** menampilkan siapa mengubah stok, kapan, dari berapa ke berapa, dan sebabnya." },
      { text: "Produk pre-order tidak dibatasi stok." },
    ],
  },
  {
    id: "produk",
    title: "Produk dan foto",
    roles: ["owner", "produk"],
    items: [
      { text: "**Produk & Foto**, cari produk, klik **Ubah**. Tambah produk baru dari tombol di atas daftar." },
      { text: "**Foto**: unggah foto utama dari HP atau komputer (otomatis dikecilkan, maksimal 500 KB). Foto tambahan (maksimal 7) jadi galeri; **★** menjadikannya foto utama, **✕** menghapus. Foto landscape (4:3) paling pas." },
      { text: "**Harga** eceran. Produk tanpa harga tampil \"Tanya via WA\" dan tidak bisa dijual di Kasir." },
      { text: "**Harga grosir** (lebih rendah dari harga satuan) dan **Minimal grosir (pack)**. Pembeli di website hanya melihat label \"Grosir\", bukan harganya. Tanpa harga grosir, pelanggan grosir tetap kena harga biasa." },
      { text: "**Modal per pack** (privat) agar laba tampil di Penjualan. Modal yang diubah hanya berlaku untuk transaksi berikutnya.", roles: ["owner"] },
      { text: "Produk sekeluarga tampil di website sebagai **satu kartu** dengan tombol **Pilih Rasa**: Sambosa, Kebab, Roti canai, dan di kategori **Pastry** Kulit Sambosa, Kunafa Kataifi, serta Tortilla. Untuk produk baru: pilih **kategori** yang sama, isi **Rasa** (bila beda rasa) atau beri nama berakhiran ukuran (mis. \"Tortilla 30 cm\"), dan isi **Nama kelompok kartu** (mis. \"Tortilla\") bila kategorinya Pastry. Minuman, camilan, dan produk lain tetap satu kartu per produk." },
      { text: "Perubahan terlihat pembeli dalam sekitar 1 menit." },
      { text: "Saat stok produk 0, kartu dan foto produk di website diberi **stiker \"Stok Habis\"** dan tombol pesan dinonaktifkan. Isi stok lagi di menu **Stok** agar stiker hilang." },
    ],
  },
  {
    id: "akun",
    title: "Akun staf",
    roles: ["owner"],
    items: [
      { text: "**Akun Staf**: buat akun (nama, username huruf kecil, peran, password minimal 10 karakter dan bukan kata umum seperti \"bismillah\"), ganti peran, atur ulang password, atau hapus." },
      { text: "Peran: **Sales toko** (Pesanan, Pelanggan, Kasir, Penjualan sendiri), **Sales kanvasing** (plus harga grosir dan piutang), **Produksi** (hanya Stok), **Admin produk** (Produk & Foto dan Stok)." },
      { text: "Beri tiap orang akun sendiri. Mengganti peran atau password mengeluarkan akun itu dari semua perangkat." },
    ],
  },
  {
    id: "aktivitas",
    title: "Aktivitas akun",
    roles: ["owner"],
    items: [
      { text: "Log tindakan semua akun, terbaru di atas. Klik kartu akun untuk melihat satu akun saja." },
      { text: "Label **merah** perlu dicek: gagal masuk, pembatalan transaksi, hapus produk, hapus akun, hapus pelanggan." },
      { text: "Yang dicatat hanya tindakan yang berhasil. Password tidak pernah dicatat. Catatan disimpan 180 hari." },
    ],
  },
  {
    id: "tentang",
    title: "Tentang toko (halaman di website)",
    roles: ["owner"],
    intro: "Halaman **Tentang kami** di website menceritakan toko Anda. Sebelum Anda mengisinya, yang tampil adalah CONTOH dari pengembang.",
    items: [
      { text: "Menu **Tentang Toko**: isi **Judul**, **Kalimat pembuka**, **Cerita toko** (pisahkan paragraf dengan baris kosong), dan **Keunggulan toko** (maksimal 6 kotak berjudul dan keterangan)." },
      { text: "Tekan **Simpan**; halaman di website langsung berubah. **Lihat halamannya** membukanya di tab baru." },
      { text: "**Kembalikan ke contoh** menghapus tulisan Anda dan memakai contoh lagi." },
      { text: "Alamat, jam buka, dan layanan di halaman itu otomatis dari data toko, bukan dari form ini." },
    ],
  },
  {
    id: "keamanan",
    title: "Pemeriksaan keamanan dan peringatan",
    roles: ["owner"],
    intro: "Situs memasang jebakan yang tidak pernah disentuh pengunjung biasa. Yang menyentuhnya diblokir dan muncul sebagai peringatan merah.",
    items: [
      { text: "**Pengaturan → Pemeriksaan keamanan**: ✓ hijau = aman, ✗ merah = perlu dibereskan (mis. `ADMIN_PASSWORD` belum dihapus dari hosting)." },
      { text: "**Peringatan keamanan** muncul merah di menu **Aktivitas**: ada yang mencoba jalur pemindai, mengisi kolom tersembunyi, atau menebak username umpan seperti `admin`. IP-nya otomatis diblokir dari login dan pesanan." },
      { text: "Wi-Fi toko atau jaringan operator ikut terblokir? Tekan **Cabut blokir** di kartu itu." },
      { text: "**Periksa password staf** mencoba belasan tebakan umum (mis. \"bismillah\") pada tiap akun. Akun yang ketahuan: atur ulang di **Akun Staf**." },
    ],
  },
  {
    id: "pengaturan",
    title: "Pengaturan, QRIS, dan cadangan",
    roles: ["owner"],
    items: [
      { text: "**Ganti password**: pilih **Akun saya** (isi password lama dan baru) atau akun lain (cukup password baru; akun itu keluar dari semua perangkat)." },
      { text: "**QRIS toko**: **Unggah QR** dengan gambar QRIS dari bank atau dompet digital Anda. Tanpa ini, Kasir hanya memberi tahu bahwa QR belum diunggah." },
      { text: "**Unduh Backup Lengkap (.JSON)** berisi transaksi, pesanan, dan stok. Karena memuat modal, simpan sendiri dan jangan dibagikan. Unduh berkala dan simpan di tempat lain." },
      { text: "Setelah login pertama, ganti password pemilik dan hapus `ADMIN_PASSWORD` dari pengaturan hosting." },
    ],
  },
  {
    id: "masalah",
    title: "Bila ada masalah",
    roles: ALL,
    items: [
      { text: "Perubahan belum terlihat pembeli: tunggu sekitar 1 menit, lalu muat ulang halaman." },
      { text: "Transaksi ditolak: baca pesan merahnya. Penyebab umum: stok kurang, produk belum berharga, atau akun tidak berhak memakai harga grosir, potongan, atau bayar belakangan.", roles: SELL },
      { text: "\"Terlalu banyak percobaan\" saat masuk: tunggu 10 menit lalu coba lagi." },
      { text: "Lupa password: minta Pemilik mengatur ulang di **Akun Staf** atau **Pengaturan**.", roles: ["kasir", "kanvasing", "produksi", "produk"] },
      { text: "Lupa password pemilik: ubah lewat database atau hubungi pengembang.", roles: ["owner"] },
    ],
  },
];

/** Teks dengan `**tebal**` dan `` `kode` `` sederhana menjadi elemen React. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
        part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : part,
      )}
    </>
  );
}

const summary: Record<Role, string> = {
  owner: "Anda Pemilik: bisa semua menu, mengatur harga dan foto, melihat laba, memantau aktivitas, dan mengelola akun.",
  kasir: "Anda Sales toko: memproses pesanan, mencatat penjualan di Kasir, mengelola pelanggan, dan melihat transaksi Anda sendiri.",
  kanvasing: "Anda Sales kanvasing: seperti Sales toko, plus harga grosir, harga satuan manual (B2B), dan penjualan bayar sebagian atau belakangan (piutang).",
  produksi: "Anda bagian Produksi: mengatur stok produk dan melihat riwayat perubahannya.",
  produk: "Anda Admin produk: mengubah produk, harga, dan foto, serta mengatur stok. Modal dan laba hanya dilihat Pemilik.",
};

/** Panduan pemakaian dashboard, hanya bagian yang relevan dengan peran akun yang sedang masuk. */
export function Panduan({ role }: { role: Role }) {
  const mine = sections.filter((s) => s.roles.includes(role));
  return (
    <div className="dash-card">
      <h3>Panduan penggunaan</h3>
      <p className="muted" style={{ margin: "0 0 1rem" }}>
        {roleLabels[role]}. {summary[role]}
      </p>
      <div className="pn-list">
        {mine.map((s, i) => (
          <details key={s.id} className="pn-sec" open={i === 0}>
            <summary>{s.title}</summary>
            {s.intro ? <p className="pn-intro">{s.intro}</p> : null}
            <ul>
              {s.items
                .filter((it) => !it.roles || it.roles.includes(role))
                .map((it) => (
                  <li key={it.text}>
                    <Rich text={it.text} />
                  </li>
                ))}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
}
