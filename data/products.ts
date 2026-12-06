/**
 * Katalog produk — tanpa database. Sumber harga: daftar harga Albafroz dari pemilik.
 * Tambah produk: salin satu objek, ganti slug (unik), simpan.
 * `price` kosong = tampil "tanya via WhatsApp".
 * `keywords` dipakai pencarian; tulis kata yang akan diketik pelanggan.
 */

export type CategoryId =
  | "pastry"
  | "sambosa"
  | "kebab"
  | "canai"
  | "onde"
  | "minuman"
  | "camilan"
  | "kurma"
  | "bumbu"
  | "po";

export type Shot = { src: string; alt: string };

export type Product = {
  slug: string;
  name: string;
  category: CategoryId;
  /**
   * Nama keluarga produk dalam satu kategori (mis. "Tortilla" di kategori Pastry). Produk dengan keluarga yang sama
   * tampil satu kartu "Pilih Rasa". Kosong: digabung per kategori bila kategorinya ada di `VARIANT_CATEGORIES`.
   */
  family?: string;
  /** Isi/ukuran per kemasan, mis. "Isi 10". */
  pack?: string;
  /** Rasa/isi sesuai nama produk; kosong bila tidak berlaku (mis. kulit). */
  flavor?: string;
  packSize?: string;
  brand?: string;
  wholesalePrice?: number;
  wholesaleMin?: number;
  summary: string;
  keywords: string;
  /** Harga per kemasan dalam rupiah. */
  price?: number;
  /** Pre-order (musiman Ramadan). */
  preorder?: boolean;
  /** Tampil di beranda dan kulkas (satu per kategori). */
  featured?: boolean;
  image: string;
  imageAlt: string;
  /** Foto tambahan untuk halaman detail; foto utama selalu pertama. */
  more?: Shot[];
  /** Jumlah stok tersedia */
  stock?: number;
};

// Foto kemasan asli: /products/<slug>.jpg. Foto generik (Wikimedia, lisensi di ATRIBUSI.md) hanya untuk produk yang belum punya foto asli.
// TODO: foto asli kebab daging, roti canai milky, dan varian lain yang masih pakai foto generik
const kebabImg = "/products/kebab.jpg";
const canaiImg = "/products/roti-canai.jpg";
const camilanImg = "/products/camilan.jpg";
const kurmaImg = "/products/kurma.jpg";
const bumbuImg = "/products/bumbu-masak.jpg";
// TODO: foto minuman asli
const minumanImg = "/products/minuman.svg";

export const categories: { id: CategoryId | "semua"; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "pastry", label: "Pastry" },
  { id: "sambosa", label: "Sambosa" },
  { id: "kebab", label: "Kebab" },
  { id: "canai", label: "Roti canai" },
  { id: "onde", label: "Onde-onde" },
  { id: "minuman", label: "Minuman" },
  { id: "camilan", label: "Camilan" },
  { id: "kurma", label: "Kurma" },
  { id: "bumbu", label: "Bumbu masak" },
  { id: "po", label: "Pre-order" },
];

export const products: Product[] = [
  {
    slug: "kulit-sambosa-large",
    name: "Kulit Sambosa Large",
    category: "pastry",
    family: "Kulit Sambosa",
    pack: "Isi 50",
    summary: "Ukuran large.",
    price: 45000,
    keywords: "kulit sambosa samosa pastry lembaran large besar",
    featured: true,
    image: "/products/kulit-sambosa-large.jpg",
    imageAlt: "Kemasan kulit sambosa",
  },
  {
    slug: "kulit-sambosa-medium",
    name: "Kulit Sambosa Medium",
    category: "pastry",
    family: "Kulit Sambosa",
    pack: "Isi 50",
    summary: "Ukuran medium.",
    price: 37500,
    keywords: "kulit sambosa samosa pastry lembaran medium sedang",
    image: "/products/kulit-sambosa-medium.jpg",
    imageAlt: "Kemasan kulit sambosa",
  },
  {
    slug: "kulit-sambosa-small",
    name: "Kulit Sambosa Small",
    category: "pastry",
    family: "Kulit Sambosa",
    pack: "Isi 50 (2 pack @ 25 lembar)",
    summary: "Ukuran small.",
    price: 35000,
    keywords: "kulit sambosa samosa pastry lembaran small kecil",
    image: "/products/kulit-sambosa-small.jpg",
    imageAlt: "Kemasan kulit sambosa",
  },
  {
    slug: "sambosa-daging",
    name: "Sambosa Daging",
    category: "sambosa",
    pack: "Isi 10",
    flavor: "Daging",
    summary: "Sambosa frozen isi daging.",
    price: 40000,
    keywords: "sambosa samosa daging sapi beef frozen beku",
    featured: true,
    image: "/products/sambosa-daging.jpg",
    imageAlt: "Sambosa frozen dalam kemasan",
  },
  {
    slug: "sambosa-daging-asap",
    name: "Sambosa Daging Asap",
    category: "sambosa",
    pack: "Isi 10",
    flavor: "Daging asap",
    summary: "Sambosa frozen isi daging asap.",
    price: 30000,
    keywords: "sambosa samosa daging asap smoked beef frozen beku",
    image: "/products/sambosa-daging-asap.jpg",
    imageAlt: "Sambosa frozen dalam kemasan",
  },
  {
    slug: "sambosa-ayam",
    name: "Sambosa Ayam",
    category: "sambosa",
    pack: "Isi 10",
    flavor: "Ayam",
    summary: "Sambosa frozen isi ayam.",
    price: 40000,
    keywords: "sambosa samosa ayam chicken frozen beku",
    image: "/products/sambosa-ayam.jpg",
    imageAlt: "Sambosa frozen dalam kemasan",
  },
  {
    slug: "sambosa-sayur",
    name: "Sambosa Sayur",
    category: "sambosa",
    pack: "Isi 10",
    flavor: "Sayur",
    summary: "Sambosa frozen isi sayur.",
    price: 27500,
    keywords: "sambosa samosa sayur sayuran vegetarian frozen beku",
    image: "/products/sambosa-sayur.jpg",
    imageAlt: "Sambosa frozen dalam kemasan",
  },
  {
    slug: "sambosa-coklat",
    name: "Sambosa Coklat",
    category: "sambosa",
    pack: "Isi 10",
    flavor: "Coklat",
    summary: "Sambosa frozen isi coklat.",
    price: 30000,
    keywords: "sambosa samosa coklat cokelat chocolate manis frozen beku",
    image: "/products/sambosa-coklat.jpg",
    imageAlt: "Sambosa frozen dalam kemasan",
  },
  {
    slug: "sambosa-mozarella",
    name: "Sambosa Mozarella",
    category: "sambosa",
    pack: "Isi 10",
    flavor: "Mozarella",
    summary: "Sambosa frozen isi mozarella.",
    price: 30000,
    keywords: "sambosa samosa mozarella mozzarella keju cheese frozen beku",
    image: "/products/sambosa-mozarella.jpg",
    imageAlt: "Sambosa frozen dalam kemasan",
  },
  {
    slug: "kebab-daging",
    name: "Kebab Daging",
    category: "kebab",
    pack: "Isi 6",
    flavor: "Daging",
    summary: "Kebab frozen isi daging.",
    price: 40000,
    keywords: "kebab daging sapi beef frozen beku",
    featured: true,
    image: kebabImg,
    imageAlt: "Kebab frozen dalam kemasan",
  },
  {
    slug: "kebab-daging-mozarella",
    name: "Kebab Daging Mozarella",
    category: "kebab",
    pack: "Isi 6",
    flavor: "Daging & mozarella",
    summary: "Kebab frozen isi daging dan mozarella.",
    price: 45000,
    keywords: "kebab daging mozarella mozzarella keju cheese frozen beku",
    image: "/products/kebab-mozarella.jpg",
    imageAlt: "Kebab frozen dalam kemasan",
  },
  {
    slug: "roti-canai-original",
    name: "Roti Canai Ori",
    category: "canai",
    pack: "Isi 5",
    flavor: "Ori",
    summary: "Roti canai beku. Tinggal panaskan.",
    price: 30000,
    keywords: "roti canai chane cane prata paratha ori original beku frozen sarapan",
    featured: true,
    image: "/products/roti-canai-original.jpg",
    imageAlt: "Roti canai",
  },
  {
    slug: "roti-canai-susu",
    name: "Roti Canai Milky",
    category: "canai",
    pack: "Isi 5",
    flavor: "Milky",
    summary: "Roti canai beku rasa susu.",
    price: 32500,
    keywords: "roti canai chane cane prata paratha susu milky milk beku frozen",
    image: canaiImg,
    imageAlt: "Roti canai",
  },
  {
    slug: "onde-onde",
    name: "Onde-onde Frozen",
    category: "onde",
    pack: "Isi 10",
    flavor: "Kacang hijau",
    summary: "Isi kacang hijau.",
    price: 25000,
    keywords: "onde onde ondeh kacang hijau ijo wijen frozen beku",
    featured: true,
    image: "/products/onde-onde-asli.jpg",
    imageAlt: "Onde-onde frozen dalam kemasan",
  },
  {
    slug: "kunafa-kataifi-250",
    name: "Kunafa Kataifi 250 g",
    category: "pastry",
    family: "Kunafa Kataifi",
    pack: "250 g",
    summary: "Kunafa kataifi kemasan 250 g.",
    // Harga belum diberi pemilik: tampil "Tanya harga" dan belum bisa dijual di Kasir sampai diisi di Produk & Foto.
    keywords: "kunafa kunafah knafeh kataifi kadayif dessert timur tengah 250g 250 gram",
    image: "/products/foto-segera.svg",
    imageAlt: "Foto Kunafa Kataifi 250 g segera hadir",
  },
  {
    slug: "kunafa-kataifi-500",
    name: "Kunafa Kataifi 500 g",
    category: "pastry",
    family: "Kunafa Kataifi",
    pack: "500 g",
    summary: "Kunafa kataifi kemasan 500 g.",
    // Harga belum diberi pemilik: tampil "Tanya harga" dan belum bisa dijual di Kasir sampai diisi di Produk & Foto.
    keywords: "kunafa kunafah knafeh kataifi kadayif dessert timur tengah 500g 500 gram",
    image: "/products/foto-segera.svg",
    imageAlt: "Foto Kunafa Kataifi 500 g segera hadir",
  },
  {
    slug: "kunafa-kataifi-1000",
    name: "Kunafa Kataifi 1000 g",
    category: "pastry",
    family: "Kunafa Kataifi",
    pack: "1000 g",
    summary: "Kunafa kataifi kemasan 1000 g.",
    // Harga belum diberi pemilik: tampil "Tanya harga" dan belum bisa dijual di Kasir sampai diisi di Produk & Foto.
    keywords: "kunafa kunafah knafeh kataifi kadayif dessert timur tengah 1000g 1000 gram",
    image: "/products/foto-segera.svg",
    imageAlt: "Foto Kunafa Kataifi 1000 g segera hadir",
  },
  {
    slug: "tortilla-16",
    name: "Tortilla 16 cm",
    category: "pastry",
    family: "Tortilla",
    pack: "16 cm",
    summary: "Tortilla diameter 16 cm.",
    // Harga belum diberi pemilik: tampil "Tanya harga" dan belum bisa dijual di Kasir sampai diisi di Produk & Foto.
    keywords: "tortilla tortila wrap kulit kebab burrito 16cm 16 cm",
    image: "/products/foto-segera.svg",
    imageAlt: "Foto Tortilla 16 cm segera hadir",
  },
  {
    slug: "tortilla-19",
    name: "Tortilla 19 cm",
    category: "pastry",
    family: "Tortilla",
    pack: "19 cm",
    summary: "Tortilla diameter 19 cm.",
    // Harga belum diberi pemilik: tampil "Tanya harga" dan belum bisa dijual di Kasir sampai diisi di Produk & Foto.
    keywords: "tortilla tortila wrap kulit kebab burrito 19cm 19 cm",
    image: "/products/foto-segera.svg",
    imageAlt: "Foto Tortilla 19 cm segera hadir",
  },
  {
    slug: "tortilla-22",
    name: "Tortilla 22 cm",
    category: "pastry",
    family: "Tortilla",
    pack: "22 cm",
    summary: "Tortilla diameter 22 cm.",
    // Harga belum diberi pemilik: tampil "Tanya harga" dan belum bisa dijual di Kasir sampai diisi di Produk & Foto.
    keywords: "tortilla tortila wrap kulit kebab burrito 22cm 22 cm",
    image: "/products/foto-segera.svg",
    imageAlt: "Foto Tortilla 22 cm segera hadir",
  },
  {
    slug: "tortilla-25",
    name: "Tortilla 25 cm",
    category: "pastry",
    family: "Tortilla",
    pack: "25 cm",
    summary: "Tortilla diameter 25 cm.",
    // Harga belum diberi pemilik: tampil "Tanya harga" dan belum bisa dijual di Kasir sampai diisi di Produk & Foto.
    keywords: "tortilla tortila wrap kulit kebab burrito 25cm 25 cm",
    image: "/products/foto-segera.svg",
    imageAlt: "Foto Tortilla 25 cm segera hadir",
  },
  {
    slug: "teh-rempah-adheni",
    name: "Teh Rempah Adheni Tea",
    category: "minuman",
    pack: "200 ml",
    flavor: "Teh rempah",
    summary: "Teh rempah.",
    price: 15000,
    keywords: "teh rempah adheni tea minuman botol",
    image: minumanImg,
    imageAlt: "Minuman botol",
  },
  {
    slug: "susu-kurma",
    name: "Susu Kurma",
    category: "minuman",
    pack: "200 ml",
    flavor: "Susu kurma",
    summary: "Susu rasa kurma.",
    price: 15000,
    keywords: "susu kurma milk dates minuman botol",
    image: minumanImg,
    imageAlt: "Minuman botol",
  },
  {
    slug: "kopi-susu-aren",
    name: "Kopi Susu Aren",
    category: "minuman",
    pack: "200 ml",
    flavor: "Kopi susu gula aren",
    summary: "Kopi susu gula aren.",
    price: 15000,
    keywords: "kopi susu aren gula coffee minuman botol",
    image: minumanImg,
    imageAlt: "Minuman botol",
  },
  {
    slug: "banana-choco-milk",
    name: "Banana Choco Milk",
    category: "minuman",
    pack: "200 ml",
    flavor: "Pisang coklat",
    summary: "Susu pisang coklat.",
    price: 15000,
    keywords: "banana choco milk pisang coklat cokelat susu minuman botol",
    image: minumanImg,
    imageAlt: "Minuman botol",
  },
  {
    slug: "aneka-camilan",
    name: "Aneka Camilan",
    category: "camilan",
    summary: "Camilan gurih untuk teman santai.",
    keywords: "camilan snack cemilan keripik oleh-oleh",
    featured: true,
    image: camilanImg,
    imageAlt: "Aneka camilan",
  },
  {
    slug: "kurma",
    name: "Kurma",
    category: "kurma",
    summary: "Kurma manis alami. Cocok untuk berbuka.",
    keywords: "kurma dates buah ramadan berbuka takjil sahur manis",
    featured: true,
    image: kurmaImg,
    imageAlt: "Kurma",
  },
  {
    slug: "bumbu-masak",
    name: "Aneka Bumbu Masak",
    category: "bumbu",
    summary: "Bumbu dan rempah untuk masakan harian.",
    keywords: "bumbu masak rempah dapur kari spices",
    featured: true,
    image: bumbuImg,
    imageAlt: "Aneka bumbu masak",
  },
  {
    slug: "po-ramadan",
    name: "Pre-order Ramadan",
    category: "po",
    summary: "Pesan lebih awal untuk Ramadan.",
    keywords: "po pre order preorder ramadan puasa iftar berbuka takjil",
    preorder: true,
    image: kurmaImg,
    imageAlt: "Kurma untuk Ramadan",
  },
];

/**
 * Kategori yang isinya satu produk dengan pilihan rasa (Sambosa Daging/Ayam/…): digabung satu kartu "Pilih Rasa", bukan
 * satu kartu per varian. Kategori lain (minuman, camilan) berisi produk yang namanya memang berbeda. Kategori campuran
 * seperti Pastry menggabung per keluarga lewat `Product.family` (Kulit Sambosa, Kunafa Kataifi, Tortilla).
 */
export const VARIANT_CATEGORIES: readonly CategoryId[] = ["sambosa", "kebab", "canai"];

/** Kunci penggabungan kartu: keluarga produk, atau kategori bila kategorinya khusus varian; null = tidak digabung. */
export function groupKey(p: Product): string | null {
  if (p.family) return `${p.category}/${p.family}`;
  return VARIANT_CATEGORIES.includes(p.category) ? p.category : null;
}

/** Judul kartu kelompok: nama keluarga, atau nama kategori. */
export function groupTitle(p: Product): string {
  return p.family ?? categories.find((c) => c.id === p.category)?.label ?? p.name;
}

/** Satu kartu di daftar produk: produk tunggal, atau kelompok varian (`group`) dengan `product` sebagai wakilnya. */
export type Listing = { product: Product; group?: Product[] };

/** Ringkas daftar menjadi kartu: produk sekeluarga digabung satu kartu di posisi kemunculan pertama. */
export function groupVariants(list: Product[]): Listing[] {
  const out: Listing[] = [];
  const byKey = new Map<string, Listing>();
  for (const p of list) {
    const key = groupKey(p);
    if (key === null) {
      out.push({ product: p });
      continue;
    }
    const seen = byKey.get(key);
    if (seen) seen.group = [...(seen.group ?? [seen.product]), p];
    else {
      const l: Listing = { product: p };
      byKey.set(key, l);
      out.push(l);
    }
  }
  return out;
}

/**
 * Label pilihan varian: rasa bila ada, selain itu bagian nama yang membedakan dari saudaranya
 * ("Kulit Sambosa Large" -> "Large", "Tortilla 16 cm" -> "16 cm").
 */
export function variantLabel(p: Product, siblings: Product[]): string {
  if (p.flavor) return p.flavor;
  const words = p.name.split(" ");
  let n = 0;
  while (n < words.length - 1 && siblings.every((s) => s.name.split(" ")[n]?.toLowerCase() === words[n].toLowerCase())) n++;
  return words.slice(n).join(" ") || p.pack || p.name;
}

export function getProduct(slug: string) {
  return products.find((p) => p.slug === slug);
}

export function shotsOf(p: Product): Shot[] {
  return [{ src: p.image, alt: p.imageAlt }, ...(p.more ?? [])];
}

/** Ganti lebar gambar Unsplash. Foto lokal (/products/…) dikembalikan apa adanya. */
export const thumb = (src: string, w: number) => src.replace("w=1200", `w=${w}`);

/** Cocokkan semua kata ketikan dengan nama, ringkasan, atau keywords. */
export function searchProducts(q: string, list: Product[] = products) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return list;
  return list.filter((p) => {
    const hay = `${p.name} ${p.pack ?? ""} ${p.summary} ${p.keywords}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export function formatRp(n: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
}

/** Harga satuan di kasir: grosir bila diminta, produk punya harga grosir, dan jumlah mencapai minimum grosir. */
export function unitPrice(p: Product, qty: number, wholesale: boolean) {
  const w = p.wholesalePrice;
  return wholesale && w && qty >= (p.wholesaleMin ?? 1) ? w : (p.price ?? 0);
}
