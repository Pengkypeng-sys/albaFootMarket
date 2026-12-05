import type { Product } from "@/data/products";
import { ok } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Publik: katalog, stok yang diatur pemilik, dan jumlah terjual per produk. Tanpa data transaksi. */
export async function GET() {
  const db = await getDb();
  const [products, stock, sold] = await Promise.all([
    db.execute("SELECT data FROM products ORDER BY position"),
    db.execute("SELECT slug, qty FROM stock"),
    db.execute(
      "SELECT i.slug, SUM(i.qty) AS n FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE s.status = 'ok' GROUP BY i.slug",
    ),
  ]);
  return ok({
    products: products.rows.map((r) => JSON.parse(String(r.data)) as Product),
    stock: Object.fromEntries(stock.rows.map((r) => [String(r.slug), Number(r.qty)])),
    sold: Object.fromEntries(sold.rows.map((r) => [String(r.slug), Number(r.n)])),
  });
}
