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
  /** Tempo bayar (TOP) dalam hari, mis. 7 = seminggu; 0 = bayar langsung. Pelanggan bertempo boleh dicatat piutang oleh semua akun kasir. */
  termDays: number;
  /** Sisa tagihan belum dibayar dan bagian yang sudah lewat jatuh tempo; hanya diisi untuk akun yang boleh melihat semua penjualan. */
  owed: number;
  overdue: number;
  /** Jumlah dan nilai transaksi (tidak batal); hanya diisi untuk akun yang boleh melihat semua penjualan. */
  sales: number;
  spent: number;
};

/** Potongan rupiah dari diskon pelanggan; dibulatkan ke rupiah. */
export const customerDiscount = (subtotal: number, c?: Pick<Customer, "discountPct">) => (c ? Math.round((subtotal * c.discountPct) / 100) : 0);

/** Tanggal WIB (YYYY-MM-DD) `days` hari setelah `from`; dipakai server (jatuh tempo) dan kasir (tampilan). */
export const wibDate = (days = 0, from = new Date()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(new Date(from.getTime() + days * 86_400_000));

/** Angka nomor HP saja, dengan awalan 0 disamakan ke 62, agar "0812…" dan "+62 812…" dianggap sama. */
export const phoneKey = (phone: string) => phone.replace(/\D/g, "").replace(/^0/, "62");
