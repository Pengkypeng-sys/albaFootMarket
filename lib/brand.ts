/**
 * Data usaha. Sumber: data yang diberikan pemilik. Ubah di sini; semua komponen membaca dari file ini.
 *
 * Tiga nama yang dipakai, jangan dicampur:
 * - `name`: nama toko ("Alba Food Market"), sama dengan domain, WhatsApp, dan Instagram. Tampil di header, kuitansi,
 *   judul halaman, dan teks pesanan WhatsApp (format pesan ini dibaca balik oleh Kasir, jadi jangan diubah sembarangan).
 * - `company`: nama perusahaan pada logo ("Albarokah Selera Utama"). Tampil di footer, kuitansi, dan data terstruktur Google.
 * - Albafroz: merek produk sendiri (label di kartu produk), bukan nama toko.
 */

export const contact = {
  name: "Alba Food Market",
  company: "Albarokah Selera Utama",
  tagline: "Your Everyday Food Supplies. Fresh, Frozen & Healthy Food.",
  /** Format wa.me (tanpa +). */
  whatsapp: "628170055121",
  phone: "0817-0055-121",
  phoneIntl: "+62 817-0055-121",
  instagram: "https://www.instagram.com/albafoodmarket",
  instagramHandle: "@albafoodmarket",
  website: "https://www.albafroz.com/",
  address:
    "Perumahan Koperasi BUGN, Jl. Pasir Kaliki 4 Blok B4 No.70 & 72, Pasir Putih, Sawangan, Depok 16519",
  addressShort: "Pasir Kaliki 4 Blok B4 No.70 & 72, Sawangan, Depok",
  /** Titik toko di Google Maps ("Alba Food"); dipakai peta dan tombol Rute agar tepat. */
  maps: { lat: -6.4190374, lng: 106.7786997, url: "https://maps.app.goo.gl/R9pHhzniniBMZUwY9" },
  hours: {
    /** 1 = Senin … 6 = Sabtu. Minggu tutup. */
    openDays: [1, 2, 3, 4, 5, 6],
    openHour: 9,
    closeHour: 17,
    label: "Senin–Sabtu · 09.00–17.00 WIB",
    closedNote: "Minggu tutup",
  },
  services: ["Belanja di toko", "Antar", "Pre-order"],
  payments: ["Tunai", "Kartu debit", "NFC"],
} as const;

/** Rekening untuk pembayaran transfer. Tampil di gambar struk/kuitansi dan teks WhatsApp. */
export const banks = [
  { bank: "Bank BSI", number: "7326456254", holder: "PT ALBAROKAH SELERA UTAMA" },
  { bank: "Bank BCA", number: "7150558772", holder: "Narimah" },
] as const;

/** Blok teks rekening untuk WhatsApp (tebal dengan tanda bintang). */
export function bankText(): string {
  return [
    "*Pembayaran via transfer*",
    ...banks.map((b, i) => `${i + 1}. ${b.bank}\n    No. Rek: *${b.number}*\n    A/N: ${b.holder}`),
  ].join("\n");
}

export const partners = [
  { handle: "@halastudios", url: "https://www.instagram.com/halastudios" },
  { handle: "@hayhoney.co", url: "https://www.instagram.com/hayhoney.co" },
] as const;

export function waLink(text: string) {
  return `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(text)}`;
}

const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export interface OpenStatus {
  open: boolean;
  text: string;
}

/** Status buka/tutup dihitung dalam WIB (Asia/Jakarta), apa pun zona waktu pengunjung. */
export function openStatus(now: Date = new Date()): OpenStatus {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    parts.find((p) => p.type === "weekday")!.value,
  );
  const hour = Number(parts.find((p) => p.type === "hour")!.value) % 24;
  const { openDays, openHour, closeHour } = contact.hours;
  const isOpenDay = (openDays as readonly number[]).includes(wd);

  if (isOpenDay && hour >= openHour && hour < closeHour) {
    return { open: true, text: `Buka · tutup ${String(closeHour).padStart(2, "0")}.00` };
  }
  const openAt = `${String(openHour).padStart(2, "0")}.00`;
  if (isOpenDay && hour < openHour) return { open: false, text: `Tutup · buka ${openAt}` };
  let next = (wd + 1) % 7;
  while (!(openDays as readonly number[]).includes(next)) next = (next + 1) % 7;
  const label = next === (wd + 1) % 7 ? "besok" : dayNames[next];
  return { open: false, text: `Tutup · buka ${label} ${openAt}` };
}
