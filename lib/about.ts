/** Isi halaman "Tentang kami". Pemilik mengubahnya di dashboard (menu Tentang Toko); sebelum itu tampil contoh di bawah. */

export type AboutValue = { title: string; text: string };

export type About = {
  title: string;
  /** Satu-dua kalimat pembuka. */
  intro: string;
  /** Cerita toko; paragraf dipisah baris kosong. */
  story: string;
  values: AboutValue[];
};

export const ABOUT_LIMITS = { title: 80, intro: 300, story: 3000, values: 6, valueTitle: 60, valueText: 300 } as const;

/** Contoh isi. Hanya memuat hal yang sudah tertera di kemasan dan data toko; pemilik mengganti dengan ceritanya sendiri. */
export const exampleAbout: About = {
  title: "Tentang Alba Food Market",
  intro: "Toko makanan beku dan segar di Sawangan, Depok. Sambosa, kebab, roti canai, onde-onde, dan kulit sambosa siap goreng untuk keluarga dan usaha Anda.",
  story:
    "Alba Food Market dikelola oleh Albarokah Selera Utama di Depok. Kami membuat dan menjual makanan beku yang praktis: tinggal goreng atau panggang.\n\n" +
    "Produk kami dibuat sendiri di Depok dan dikemas dengan label halal. Selain untuk dimakan sendiri, banyak pelanggan kami membeli kulit sambosa dan produk beku untuk dijual lagi, jadi kami menyediakan harga grosir untuk pembelian dalam jumlah tertentu.\n\n" +
    "Pesan lewat website lalu kirim ke WhatsApp kami, atau datang langsung ke toko. Kami juga melayani pesan antar.",
  values: [
    { title: "Praktis", text: "Produk beku siap goreng atau panggang, simpan di freezer sampai 6 bulan." },
    { title: "Halal", text: "Kemasan berlabel halal dan dibuat langsung oleh kami di Depok." },
    { title: "Harga grosir", text: "Tersedia harga khusus untuk reseller dan pembelian dalam jumlah besar." },
    { title: "Mudah dipesan", text: "Pesan lewat website, kirim ke WhatsApp, ambil di toko atau minta diantar." },
  ],
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Rapikan isian dari klien. Mengembalikan `{ error }` bila judul kosong atau bentuknya salah. */
export function readAbout(body: Record<string, unknown> | null): About | { error: string } {
  const title = str(body?.title, ABOUT_LIMITS.title);
  if (!title) return { error: "Judul tidak boleh kosong." };
  const rawValues = Array.isArray(body?.values) ? body.values.slice(0, ABOUT_LIMITS.values) : [];
  const values = rawValues
    .map((v): AboutValue => {
      const o: Record<string, unknown> = v && typeof v === "object" ? v : {};
      return { title: str(o.title, ABOUT_LIMITS.valueTitle), text: str(o.text, ABOUT_LIMITS.valueText) };
    })
    .filter((v) => v.title);
  return { title, intro: str(body?.intro, ABOUT_LIMITS.intro), story: str(body?.story, ABOUT_LIMITS.story), values };
}
