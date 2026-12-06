/** Jenis tindakan akun yang dicatat di log aktivitas (dipakai server untuk mencatat dan klien untuk menampilkan). */
export const ACTIONS = {
  login: "Masuk",
  login_gagal: "Gagal masuk",
  sale: "Transaksi baru",
  sale_pay: "Pembayaran lanjutan",
  sale_cancel: "Batalkan transaksi",
  stock: "Ubah stok",
  product_save: "Simpan produk",
  product_delete: "Hapus produk",
  cost: "Ubah modal",
  order_new: "Catat pesanan",
  order_edit: "Ubah pesanan",
  user_add: "Buat akun",
  user_edit: "Ubah akun",
  user_delete: "Hapus akun",
  customer_save: "Simpan pelanggan",
  customer_delete: "Hapus pelanggan",
  password: "Ganti password",
  qris: "Ubah QRIS",
  about: "Ubah halaman Tentang",
  security: "Peringatan keamanan",
} as const;

export type ActionKey = keyof typeof ACTIONS;

export const GROUPS: { id: string; label: string; actions: ActionKey[] }[] = [
  { id: "sales", label: "Penjualan", actions: ["sale", "sale_pay", "sale_cancel"] },
  { id: "stock", label: "Stok & produk", actions: ["stock", "product_save", "product_delete", "cost"] },
  { id: "orders", label: "Pesanan", actions: ["order_new", "order_edit"] },
  { id: "customers", label: "Pelanggan", actions: ["customer_save", "customer_delete"] },
  { id: "account", label: "Akun & keamanan", actions: ["login", "login_gagal", "user_add", "user_edit", "user_delete", "password", "qris", "about"]},
  { id: "security", label: "Keamanan", actions: ["security"] },
];

/** Tindakan yang perlu perhatian pemilik: dibatalkan, dihapus, atau percobaan masuk yang gagal. */
export const ALERT_ACTIONS: readonly ActionKey[] = ["security", "login_gagal", "sale_cancel", "product_delete", "user_delete"];

export type ActivityEntry = { id: number; at: string; userId: number | null; userName: string; role: string; action: ActionKey; detail: string };

export type ActivityAccount = { id: number; name: string; username: string; role: string; lastAt: string | null; lastLogin: string | null; today: number };
