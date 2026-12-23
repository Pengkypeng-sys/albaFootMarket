/** Peran akun dashboard dan hak aksesnya. Dipakai server (penegakan) dan klien (menu). */

export type Role = "owner" | "kasir" | "kanvasing" | "produksi" | "produk";

export type Perm =
  | "products" // tambah/ubah/hapus produk dan foto
  | "stock" // ubah stok
  | "kasir" // catat transaksi
  | "wholesale" // jual dengan harga grosir
  | "discount" // beri potongan harga di kasir
  | "price" // ketik harga satuan manual di kasir dan slip pesanan (negosiasi B2B)
  | "credit" // jual dengan bayar sebagian/belakangan (piutang)
  | "orders" // kelola pesanan masuk dari website
  | "customers" // lihat dan catat data pelanggan (jenis grosir dan diskon pelanggan hanya bila punya izin grosir/diskon)
  | "costs" // lihat dan isi modal produk, lihat laba
  | "sales_all" // lihat semua transaksi dan ringkasan toko
  | "sales_cancel" // batalkan transaksi
  | "activity" // lihat log aktivitas semua akun
  | "users"; // kelola akun

export const roleLabels: Record<Role, string> = {
  owner: "Pemilik",
  kasir: "Sales toko (kasir)",
  kanvasing: "Sales kanvasing",
  produksi: "Produksi (update stok)",
  produk: "Admin produk (update produk & stok)",
};

export const roles = Object.keys(roleLabels) as Role[];

const grants: Record<Role, readonly Perm[]> = {
  owner: ["products", "stock", "kasir", "wholesale", "discount", "price", "credit", "orders", "customers", "costs", "sales_all", "sales_cancel", "activity", "users"],
  kasir: ["kasir", "orders", "customers"],
  kanvasing: ["kasir", "wholesale", "price", "credit", "orders", "customers"],
  produksi: ["stock"],
  produk: ["products", "stock"],
};

export const can = (role: Role, perm: Perm) => grants[role].includes(perm);

export type SessionUser = { id: number; username: string; name: string; role: Role };
