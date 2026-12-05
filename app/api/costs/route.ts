import { guard, ok } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Modal per pack tiap produk. Hanya akun yang boleh melihat laba; katalog publik tidak memuat angka ini. */
export async function GET(req: Request) {
  const user = await guard(req, "costs");
  if (user instanceof Response) return user;
  const db = await getDb();
  const rows = (await db.execute("SELECT slug, cost FROM product_costs")).rows;
  return ok({ costs: Object.fromEntries(rows.map((r) => [String(r.slug), Number(r.cost)])) });
}
