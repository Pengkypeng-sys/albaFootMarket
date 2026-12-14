/** Pesanan dari website (keranjang). Dipakai server dan dashboard. */

export const ORDER_STATUSES = ["baru", "diproses", "siap", "dikirim", "selesai", "batal"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const orderLabels: Record<OrderStatus, string> = {
  baru: "Baru",
  diproses: "Diproses",
  siap: "Siap diambil/dikirim",
  dikirim: "Dikirim",
  selesai: "Selesai",
  batal: "Batal",
};

export type OrderItem = { slug: string; name: string; pack?: string; qty: number; /** Harga eceran saat dipesan; kosong = dikonfirmasi admin. */ price?: number };

export type Order = {
  /** Nomor pesanan, mis. PSN-261118-001. */
  id: string;
  /** Kode yang dibuat browser pembeli dan tercantum di pesan WhatsApp. */
  ref?: string;
  at: string;
  name: string;
  phone: string;
  delivery: "antar" | "ambil";
  address: string;
  note: string;
  status: OrderStatus;
  /** Memuat produk pre-order. */
  preorder: boolean;
  /** Tanggal ambil/kirim yang dijanjikan (YYYY-MM-DD), kosong bila belum ada. */
  pickupDate: string;
  /** Uang muka (DP) yang sudah diterima, Rp. */
  deposit: number;
  /** Perkiraan total setelah `discount`; item tanpa harga tidak dihitung. Harga eceran, kecuali pesanan staf untuk pelanggan grosir. */
  totalEst: number;
  /** Diskon pelanggan (Rp) yang sudah dikurangkan dari `totalEst`; 0 untuk pesanan website. */
  discount: number;
  /** Pelanggan terdaftar yang dipilih staf; kosong untuk pesanan website. */
  customerId?: number;
  /** Jumlah item yang harganya belum ada. */
  unpriced: number;
  saleId?: string;
  source: "web" | "staff";
  items: OrderItem[];
  updatedAt: string;
  updatedBy: string;
};

/** Nama kolom umpan (tersembunyi) di form pesanan; dipakai form di browser dan server (app/api/orders). Pengunjung tidak pernah mengisinya. */
export const HONEYPOT_FIELD = "pesan_ekstra_1";
