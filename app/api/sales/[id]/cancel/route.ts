import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { logStock, setStock, stockNow } from "@/lib/server/stock";
import { logActivity } from "@/lib/server/activity";

export const dynamic = "force-dynamic";

/**
 * Batalkan transaksi (pemilik): transaksi tetap tersimpan dengan status batal dan alasannya, stok barang dikembalikan,
 * omzet tidak lagi menghitungnya. Uang yang sudah diterima harus dikembalikan manual. Body: `{ reason }`.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await guard(req, "sales_cancel");
  if (user instanceof Response) return user;
  const { id } = await params;

  const body = await readJson(req);
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : "";
  if (reason.length < 3) return fail(400, "Tulis alasan pembatalan (minimal 3 huruf).");

  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    const sale = (await tx.execute({ sql: "SELECT status FROM sales WHERE id = ?", args: [id] })).rows[0];
    if (!sale) {
      await tx.rollback();
      return fail(404, "Transaksi tidak ditemukan.");
    }
    if (String(sale.status) !== "ok") {
      await tx.rollback();
      return fail(409, "Transaksi ini sudah dibatalkan.");
    }
    const items = (await tx.execute({ sql: "SELECT slug, qty FROM sale_items WHERE sale_id = ?", args: [id] })).rows;
    for (const i of items) {
      const slug = String(i.slug);
      const exists = (await tx.execute({ sql: "SELECT 1 FROM products WHERE slug = ?", args: [slug] })).rows.length > 0;
      if (!exists) continue; // produk sudah dihapus dari katalog: tidak ada stok yang perlu dikembalikan
      const before = await stockNow(tx, slug);
      if (before === undefined) continue; // stok tidak dilacak: tidak ada yang dikembalikan
      const after = before + Number(i.qty);
      await setStock(tx, slug, after);
      await logStock(tx, slug, user.name, before, after, "batal", id);
    }
    const at = new Date().toISOString();
    await tx.execute({
      sql: "UPDATE sales SET status = 'batal', cancel_reason = ?, cancelled_at = ?, cancelled_by = ? WHERE id = ?",
      args: [reason, at, user.name, id],
    });
    // Pesanan asalnya kembali bisa diproses ulang.
    await tx.execute({
      sql: "UPDATE orders SET status = 'diproses', sale_id = NULL, updated_at = ?, updated_by = ? WHERE sale_id = ?",
      args: [at, user.name, id],
    });
    await tx.commit();
    await logActivity(user, "sale_cancel", `${id} · alasan: ${reason}`);
    return ok({ cancelledAt: at, cancelledBy: user.name, reason });
  } catch (err) {
    await tx.rollback();
    throw err;
  } finally {
    tx.close();
  }
}
