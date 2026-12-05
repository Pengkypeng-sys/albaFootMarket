import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { logStock, stockNow } from "@/lib/server/stock";
import { logActivity } from "@/lib/server/activity";
import type { Product } from "@/data/products";

export const dynamic = "force-dynamic";

const MAX_STOCK = 1_000_000;

/**
 * Atur stok produk dan catat riwayatnya. Body `{ qty: number, note? }`, atau `{ qty: null }` untuk menghapus angka stok
 * (kembali ke stok awal katalog, atau "belum diatur" bila katalog tidak punya angka).
 */
export async function PUT(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await guard(req, "stock");
  if (user instanceof Response) return user;
  const { slug } = await params;

  const body = await readJson(req);
  const qty = body?.qty;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 120) : "";
  if (qty !== null && !(typeof qty === "number" && Number.isFinite(qty) && qty <= MAX_STOCK)) return fail(400, "Jumlah stok tidak valid.");

  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    const prod = (await tx.execute({ sql: "SELECT data FROM products WHERE slug = ?", args: [slug] })).rows[0];
    if (!prod) {
      await tx.rollback();
      return fail(404, "Produk tidak ditemukan.");
    }
    const before = await stockNow(tx, slug);
    if (qty === null) {
      await tx.execute({ sql: "DELETE FROM stock WHERE slug = ?", args: [slug] });
    } else {
      await tx.execute({
        sql: "INSERT INTO stock (slug, qty) VALUES (?, ?) ON CONFLICT(slug) DO UPDATE SET qty = excluded.qty",
        args: [slug, Math.max(0, Math.floor(qty))],
      });
    }
    const after = await stockNow(tx, slug);
    await logStock(tx, slug, user.name, before, after, "manual", note);
    await tx.commit();
    if (before !== after) {
      const name = (JSON.parse(String(prod.data)) as Product).name;
      await logActivity(user, "stock", `${name} · ${before ?? "belum diatur"} → ${after ?? "belum diatur"}${note ? ` · ${note}` : ""}`);
    }
    return ok();
  } catch (err) {
    await tx.rollback();
    throw err;
  } finally {
    tx.close();
  }
}
