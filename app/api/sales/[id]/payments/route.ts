import { PAYMENTS } from "@/lib/payments";
import { can } from "@/lib/roles";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { logActivity } from "@/lib/server/activity";
import { formatRp } from "@/data/products";

export const dynamic = "force-dynamic";

/** Catat pembayaran lanjutan (pelunasan atau cicilan) untuk transaksi yang masih punya sisa tagihan. Body: `{ amount, method, note? }`. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await guard(req, "kasir");
  if (user instanceof Response) return user;
  const { id } = await params;

  const body = await readJson(req);
  const amount = body?.amount;
  const method = typeof body?.method === "string" ? body.method : "";
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 200) : "";
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 1) return fail(400, "Jumlah pembayaran tidak valid.");
  if (!PAYMENTS.includes(method)) return fail(400, "Metode bayar tidak valid.");

  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    const sale = (await tx.execute({ sql: "SELECT total, status, user_id FROM sales WHERE id = ?", args: [id] })).rows[0];
    // Akun biasa hanya boleh menyentuh transaksinya sendiri; jawaban sama dengan "tidak ada" agar id tidak bisa ditebak.
    if (!sale || (!can(user.role, "sales_all") && Number(sale.user_id) !== user.id)) {
      await tx.rollback();
      return fail(404, "Transaksi tidak ditemukan.");
    }
    if (String(sale.status) !== "ok") {
      await tx.rollback();
      return fail(409, "Transaksi ini sudah dibatalkan.");
    }
    const paid = Number((await tx.execute({ sql: "SELECT COALESCE(SUM(amount), 0) AS n FROM sale_payments WHERE sale_id = ?", args: [id] })).rows[0].n);
    const owedNow = Number(sale.total) - paid;
    if (owedNow <= 0) {
      await tx.rollback();
      return fail(409, "Transaksi ini sudah lunas.");
    }
    if (amount > owedNow) {
      await tx.rollback();
      return fail(400, `Pembayaran melebihi sisa tagihan (sisa ${owedNow}).`);
    }
    const at = new Date().toISOString();
    await tx.execute({
      sql: "INSERT INTO sale_payments (sale_id, at, amount, method, user_name, note) VALUES (?, ?, ?, ?, ?, ?)",
      args: [id, at, amount, method, user.name, note],
    });
    await tx.commit();
    await logActivity(user, "sale_pay", `${id} · ${formatRp(amount)} · ${method}${note ? ` · ${note}` : ""}`);
    return ok({ payment: { at, amount, method, by: user.name, ...(note ? { note } : {}) }, paid: paid + amount, owed: owedNow - amount });
  } catch (err) {
    await tx.rollback();
    throw err;
  } finally {
    tx.close();
  }
}
