import { ORDER_STATUSES, type OrderStatus } from "@/lib/orders";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { logActivity } from "@/lib/server/activity";
import { formatRp } from "@/data/products";
import { loadOrders } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

/**
 * Ubah status, uang muka, tanggal ambil, atau catatan pesanan. Pesanan yang sudah menjadi transaksi hanya bisa diubah
 * lewat transaksinya (batalkan transaksi dulu). Stok tidak dikunci oleh pesanan; stok baru berkurang saat diproses di Kasir.
 * Body: `{ status?, deposit?, pickupDate?, note? }`.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await guard(req, "orders");
  if (user instanceof Response) return user;
  const { id } = await params;
  const body = (await readJson(req)) ?? {};

  const sets: string[] = [];
  const args: (string | number)[] = [];
  if (body.status !== undefined) {
    if (!ORDER_STATUSES.includes(body.status as OrderStatus)) return fail(400, "Status tidak valid.");
    sets.push("status = ?");
    args.push(body.status as string);
  }
  if (body.deposit !== undefined) {
    if (typeof body.deposit !== "number" || !Number.isInteger(body.deposit) || body.deposit < 0 || body.deposit > 1_000_000_000) return fail(400, "Uang muka tidak valid.");
    sets.push("deposit = ?");
    args.push(body.deposit);
  }
  if (body.pickupDate !== undefined) {
    if (typeof body.pickupDate !== "string" || (body.pickupDate !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(body.pickupDate))) return fail(400, "Tanggal tidak valid.");
    sets.push("pickup_date = ?");
    args.push(body.pickupDate);
  }
  if (body.note !== undefined) {
    if (typeof body.note !== "string") return fail(400, "Catatan tidak valid.");
    sets.push("note = ?");
    args.push(body.note.trim().slice(0, 300));
  }
  if (sets.length === 0) return fail(400, "Tidak ada yang diubah.");

  const db = await getDb();
  const row = (await db.execute({ sql: "SELECT status, sale_id FROM orders WHERE id = ?", args: [id] })).rows[0];
  if (!row) return fail(404, "Pesanan tidak ditemukan.");
  if (row.sale_id && body.status !== undefined) return fail(409, "Pesanan ini sudah menjadi transaksi. Batalkan transaksinya dulu bila perlu.");

  await db.execute({
    sql: `UPDATE orders SET ${sets.join(", ")}, updated_at = ?, updated_by = ? WHERE id = ?`,
    args: [...args, new Date().toISOString(), user.name, id],
  });
  const changed = [
    body.status !== undefined && `status ${body.status}`,
    body.deposit !== undefined && `DP ${formatRp(body.deposit as number)}`,
    body.pickupDate !== undefined && "tanggal ambil",
    body.note !== undefined && "catatan",
  ]
    .filter(Boolean)
    .join(", ");
  await logActivity(user, "order_edit", `${id} · ${changed}`);
  return ok({ order: (await loadOrders(db, "id = ?", [id]))[0] });
}
