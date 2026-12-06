# Kebijakan Keamanan

## Melaporkan kerentanan

Temukan celah? **Jangan** membukanya di Issues publik. Laporkan lewat
[GitHub Security Advisories](https://github.com/Pengkypeng-sys/albaFootMarket/security/advisories/new)
(laporan privat). Sertakan langkah mereproduksi, dampak, dan versi/commit bila ada.

- Kami membalas dalam 3 hari kerja dan memperbaiki celah serius secepatnya.
- Mohon beri waktu perbaikan sebelum dipublikasikan.
- Uji hanya pada akun dan data milik sendiri. Jangan mengakses data pelanggan, merusak layanan, atau memindai massal situs produksi.

## Cakupan

Situs `albafootmarket.vercel.app`, API di `/api/*`, dan dashboard `/admin`.

## Lapisan pengamanan

| Lapisan | Isi |
|---|---|
| Akses | Login per akun, peran dan izin diperiksa **di server** pada setiap API; cookie sesi `HttpOnly`, `SameSite=Lax`, `Secure`; sesi disimpan sebagai hash |
| Password | scrypt, minimal 10 karakter, ditolak bila kata umum atau memuat username |
| Brute force | Batas percobaan login per IP dan per username (atomik, di database); IP yang melewati batas tidak menambah hitungan username |
| Perangkap | Jalur pemindai (`/wp-login.php`, `/.env`, …), kolom tersembunyi di form pesanan, dan username umpan menambah skor IP; skor penuh = IP diblokir 24 jam (7 hari bila kembali) dan peringatan merah muncul di dashboard. IPv6 dihitung per /64; permintaan dari browser tidak pernah memblokir; pemilik bisa mencabut blokir; pencatatan dibatasi 60 peringatan per jam agar tidak bisa dibanjiri |
| Masukan | Semua isian divalidasi dan dibatasi di server; harga selalu dari katalog server; isi foto diperiksa (magic bytes); SQL selalu berparameter |
| Tampilan | React meng-escape semua teks; CSP ketat, `frame-ancestors 'none'`, HSTS, COOP/CORP |
| Permintaan lintas situs | Origin diperiksa pada semua permintaan tulis; tidak ada CORS |
| Rantai pasok | Dependabot, CodeQL, `npm audit` di CI, secret scanning dengan push protection |
| Pengujian | `npm run test:security` menembak aplikasi sungguhan; dijalankan di CI pada setiap push |

## Praktik untuk pemilik dan pengembang

1. Hapus `ADMIN_PASSWORD` dari environment hosting setelah login pertama (dashboard: Pengaturan, Pemeriksaan keamanan).
2. Beri tiap orang akun sendiri dengan password unik; jalankan **Periksa password staf** secara berkala.
3. Jangan pernah menempel token atau password di chat, issue, atau commit. Token GitHub: pakai fine-grained, satu repositori, masa berlaku pendek; cabut setelah dipakai.
4. Jangan menaruh berkas rahasia atau data pelanggan di repositori ini (publik).
5. Lihat menu **Aktivitas** secara rutin; entri merah = peringatan keamanan.
