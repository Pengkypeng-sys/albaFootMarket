import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { logActivity } from "@/lib/server/activity";
import { formatRp, type Product } from "@/data/products";

export const dynamic = "force-dynamic";

/** Isi modal per pack. Body `{ cost: number }` atau `{ cost: null }` untuk menghapus. Hanya berlaku untuk transaksi berikutnya. */
export async function PUT(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await guard(req, "costs");
  if (user instanceof Response) return user;
  const { slug } = await params;

  const cost = (await readJson(req))?.cost;
  const valid = cost === null || (typeof cost === "number" && Number.isInteger(cost) && cost >= 0 && cost <= 1_000_000_000);
  if (!valid) return fail(400, "Modal harus angka bulat nol atau lebih.");

  const db = await getDb();
  const prod = (await db.execute({ sql: "SELECT data FROM products WHERE slug = ?", args: [slug] })).rows[0];
  if (!prod) {
    return fail(404, "Produk tidak ditemukan.");
  }
  await db.execute(
    cost === null
      ? { sql: "DELETE FROM product_costs WHERE slug = ?", args: [slug] }
      : { sql: "INSERT INTO product_costs (slug, cost) VALUES (?, ?) ON CONFLICT(slug) DO UPDATE SET cost = excluded.cost", args: [slug, cost] },
  );
  await logActivity(user, "cost", `${(JSON.parse(String(prod.data)) as Product).name} · modal ${cost === null ? "dihapus" : formatRp(cost)}`);
  return ok();
}
