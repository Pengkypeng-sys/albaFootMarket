import type { InStatement } from "@libsql/client";
import { categories, formatRp, type CategoryId, type Product, type Shot } from "@/data/products";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { logStock, setStock, stockNow } from "@/lib/server/stock";
import { logActivity } from "@/lib/server/activity";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Nama properti bawaan JavaScript: bila dipakai sebagai kunci objek di dashboard bisa merusak ringkasan. */
const RESERVED_SLUGS = new Set(["constructor", "prototype"]);
const MAX_MORE = 7;

const validCategory = (c: unknown): c is CategoryId => categories.some((x) => x.id === c && x.id !== "semua");

/**
 * Foto boleh berasal dari aset situs, foto unggahan sendiri, atau gambar Unsplash. Alamat lain ditolak: gambar dari server pihak
 * ketiga bisa dipakai melacak pengunjung, dan CSP (next.config.ts) juga hanya mengizinkan sumber ini. Pola ketat, tanpa "." atau "%".
 */
const LOCAL_SRC = /^\/(?:products|hero)\/[a-z0-9][a-z0-9_-]*(?:\.[a-z0-9]+)?$/i;
const PHOTO_SRC = /^\/api\/photos\/[a-f0-9]{24}$/;
const validSrc = (s: unknown): s is string => {
  if (typeof s !== "string" || s.length >= 500) return false;
  if (LOCAL_SRC.test(s) || PHOTO_SRC.test(s)) return true;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && u.hostname === "images.unsplash.com" && !u.username && !u.password;
  } catch {
    return false;
  }
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const money = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 1_000_000_000 ? Math.round(v) : undefined);

/** Ambil hanya field yang dikenal; nilai tidak valid ditolak dengan pesan. */
function clean(slug: string, raw: Record<string, unknown>): Product | string {
  const name = text(raw.name, 120);
  if (!name) return "Nama produk tidak boleh kosong.";
  if (!validCategory(raw.category)) return "Kategori tidak valid.";
  if (!validSrc(raw.image)) return "Foto utama tidak valid.";

  const more: Shot[] = [];
  if (Array.isArray(raw.more)) {
    if (raw.more.length > MAX_MORE) return `Foto tambahan maksimal ${MAX_MORE}.`;
    for (const s of raw.more) {
      const shot: Record<string, unknown> = s && typeof s === "object" ? s : {};
      if (!validSrc(shot.src)) return "Foto tambahan tidak valid.";
      more.push({ src: shot.src, alt: text(shot.alt, 200) || name });
    }
  }

  const product: Product = {
    slug,
    name,
    category: raw.category,
    summary: text(raw.summary, 600),
    keywords: text(raw.keywords, 300) || name.toLowerCase(),
    image: raw.image,
    imageAlt: text(raw.imageAlt, 200) || name,
  };
  const flavor = text(raw.flavor, 120);
  const pack = text(raw.pack, 60);
  // Nilai yang diisi tetapi tidak valid ditolak, bukan dibuang diam-diam (harga hilang membuat produk jadi "Tanya via WA").
  for (const [label, v] of [["Harga", raw.price], ["Harga grosir", raw.wholesalePrice], ["Minimal beli grosir", raw.wholesaleMin]] as const) {
    if (v !== undefined && v !== null && v !== "" && money(v) === undefined) return `${label} tidak valid.`;
  }
  const price = money(raw.price);
  const wholesalePrice = money(raw.wholesalePrice);
  const wholesaleMin = money(raw.wholesaleMin);
  if (price && wholesalePrice && wholesalePrice >= price) return "Harga grosir harus lebih rendah dari harga satuan.";
  if (flavor) product.flavor = flavor;
  if (pack) product.pack = pack;
  if (price) product.price = price;
  if (wholesalePrice) product.wholesalePrice = wholesalePrice;
  if (wholesaleMin) product.wholesaleMin = wholesaleMin;
  const family = text(raw.family, 60);
  if (family) product.family = family;
  if (raw.preorder === true) product.preorder = true;
  if (raw.featured === true) product.featured = true;
  if (more.length) product.more = more;
  if (typeof raw.brand === "string" && raw.brand.trim()) product.brand = raw.brand.trim().slice(0, 60);
  if (typeof raw.packSize === "string" && raw.packSize.trim()) product.packSize = raw.packSize.trim().slice(0, 60);
  if (typeof raw.stock === "number" && Number.isFinite(raw.stock)) product.stock = Math.min(1_000_000, Math.max(0, Math.floor(raw.stock)));
  return product;
}

/** Tambah (`isNew: true`, slug tidak boleh kembar) atau ubah produk. Body: `{ product, isNew?, stock? }`. */
export async function PUT(req: Request, { params }: Ctx) {
  const user = await guard(req, "products");
  if (user instanceof Response) return user;
  const { slug } = await params;
  if (!SLUG.test(slug) || slug.length > 80 || RESERVED_SLUGS.has(slug)) return fail(400, "Slug tidak valid.");

  const body = await readJson(req);
  if (!body || typeof body.product !== "object" || body.product === null) return fail(400, "Data produk tidak ada.");
  const product = clean(slug, body.product as Record<string, unknown>);
  if (typeof product === "string") return fail(400, product);

  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    const old = (await tx.execute({ sql: "SELECT data FROM products WHERE slug = ?", args: [slug] })).rows[0];
    const existing = old !== undefined;
    if (body.isNew === true && existing) {
      await tx.rollback();
      return fail(409, "Produk dengan nama ini sudah ada.");
    }
    if (body.isNew !== true && !existing) {
      await tx.rollback();
      return fail(404, "Produk tidak ditemukan.");
    }

    const before = existing ? await stockNow(tx, slug) : undefined;
    await tx.execute(
      existing
        ? { sql: "UPDATE products SET data = ? WHERE slug = ?", args: [JSON.stringify(product), slug] }
        : {
            sql: "INSERT INTO products (slug, position, data) VALUES (?, (SELECT COALESCE(MIN(position), 0) - 1 FROM products), ?)",
            args: [slug, JSON.stringify(product)],
          },
    );
    if (typeof body.stock === "number" && Number.isFinite(body.stock)) {
      await setStock(tx, slug, Math.min(1_000_000, Math.max(0, Math.floor(body.stock))));
    } else if (body.stock === null) {
      await tx.execute({ sql: "DELETE FROM stock WHERE slug = ?", args: [slug] });
    }
    if (body.stock !== undefined) await logStock(tx, slug, user.name, before, await stockNow(tx, slug, product), "produk");
    await tx.commit();
    const prev = old ? (JSON.parse(String(old.data)) as Product) : undefined;
    const price = (p?: number) => (p ? formatRp(p) : "-");
    const changes = !prev
      ? "produk baru"
      : [
          prev.price !== product.price && `harga ${price(prev.price)} → ${price(product.price)}`,
          prev.wholesalePrice !== product.wholesalePrice && "harga grosir",
          prev.image !== product.image && "foto",
          body.stock !== undefined && "stok",
        ]
          .filter(Boolean)
          .join(", ") || "data produk";
    await logActivity(user, "product_save", `${product.name} · ${changes}`);
    return ok({ product });
  } catch (err) {
    await tx.rollback();
    throw err;
  } finally {
    tx.close();
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  const user = await guard(req, "products");
  if (user instanceof Response) return user;
  const { slug } = await params;
  const db = await getDb();
  const old = (await db.execute({ sql: "SELECT data FROM products WHERE slug = ?", args: [slug] })).rows[0];
  await db.batch(
    [
      { sql: "DELETE FROM products WHERE slug = ?", args: [slug] },
      { sql: "DELETE FROM stock WHERE slug = ?", args: [slug] },
      { sql: "DELETE FROM product_costs WHERE slug = ?", args: [slug] },
    ],
    "write",
  );
  if (old) await logActivity(user, "product_delete", (JSON.parse(String(old.data)) as Product).name);
  return ok();
}
