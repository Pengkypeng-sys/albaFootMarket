/** Data pelanggan terdaftar. Dipakai server (API, kasir) dan klien (daftar pelanggan, kasir). */

export type CustomerType = "umum" | "grosir";

export const customerTypeLabels: Record<CustomerType, string> = { umum: "Umum", grosir: "Grosir" };

export type Customer = {
  id: number;
  name: string;
  phone: string;
  address: string;
  type: CustomerType;
  /** Diskon otomatis di kasir, persen dari total belanja (0–100). */
  discountPct: number;
  note: string;
  /** Jumlah dan nilai transaksi (tidak batal); hanya diisi untuk akun yang boleh melihat semua penjualan. */
  sales: number;
  spent: number;
};

/** Potongan rupiah dari diskon pelanggan; dibulatkan ke rupiah. */
export const customerDiscount = (subtotal: number, c?: Pick<Customer, "discountPct">) => (c ? Math.round((subtotal * c.discountPct) / 100) : 0);

/** Angka nomor HP saja, dengan awalan 0 disamakan ke 62, agar "0812…" dan "+62 812…" dianggap sama. */
export const phoneKey = (phone: string) => phone.replace(/\D/g, "").replace(/^0/, "62");
