import type { StockLogEntry } from "@/lib/sales";
import { can } from "@/lib/roles";
import { fail, guard, ok } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Riwayat perubahan stok terbaru (pemilik dan Produksi). Query: `slug` (opsional), `limit` (maks. 200). */
export async function GET(req: Request) {
  const user = await guard(req, "any");
  if (user instanceof Response) return user;
  if (!can(user.role, "stock")) return fail(403, "Akun ini tidak punya akses ke riwayat stok.");

  const url = new URL(req.url);
  const slug = url.searchParams.get("slug");
  const limit = Math.min(200, Math.max(1, Math.floor(Number(url.searchParams.get("limit")) || 100)));
  const db = await getDb();
  const rows = (
    await db.execute({
      sql: `SELECT id, slug, at, user_name, before_qty, after_qty, reason, ref FROM stock_log
            ${slug ? "WHERE slug = ?" : ""} ORDER BY id DESC LIMIT ?`,
      args: slug ? [slug, limit] : [limit],
    })
  ).rows;
  const entries: StockLogEntry[] = rows.map((r) => ({
    id: Number(r.id),
    slug: String(r.slug),
    at: String(r.at),
    by: String(r.user_name),
    before: r.before_qty === null ? null : Number(r.before_qty),
    after: r.after_qty === null ? null : Number(r.after_qty),
    reason: String(r.reason),
    ref: String(r.ref),
  }));
  return ok({ entries });
}
