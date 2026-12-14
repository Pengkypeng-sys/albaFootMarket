import "server-only";
import type { Client, InValue } from "@libsql/client";
import type { Order, OrderItem, OrderStatus } from "@/lib/orders";

/** Baca pesanan beserta barangnya. `where` berisi kondisi SQL tanpa kata WHERE (kosong = semua). */
export async function loadOrders(db: Pick<Client, "execute">, where = "", args: InValue[] = [], limit = 300): Promise<Order[]> {
  const heads = (await db.execute({ sql: `SELECT * FROM orders ${where ? `WHERE ${where}` : ""} ORDER BY at DESC, id DESC LIMIT ?`, args: [...args, limit] })).rows;
  if (heads.length === 0) return [];
  const ids = heads.map((h) => String(h.id));
  const items = (
    await db.execute({
      sql: `SELECT order_id, slug, name, pack, qty, price FROM order_items WHERE order_id IN (${ids.map(() => "?").join(",")}) ORDER BY order_id, idx`,
      args: ids,
    })
  ).rows;
  const byOrder: Record<string, OrderItem[]> = {};
  for (const r of items) {
    (byOrder[String(r.order_id)] ??= []).push({
      slug: String(r.slug),
      name: String(r.name),
      ...(r.pack ? { pack: String(r.pack) } : {}),
      qty: Number(r.qty),
      ...(r.price !== null ? { price: Number(r.price) } : {}),
    });
  }
  return heads.map((h) => {
    const list = byOrder[String(h.id)] ?? [];
    return {
      id: String(h.id),
      ...(h.ref ? { ref: String(h.ref) } : {}),
      at: String(h.at),
      name: String(h.name),
      phone: String(h.phone),
      delivery: String(h.delivery) === "ambil" ? "ambil" : "antar",
      address: String(h.address),
      note: String(h.note),
      status: String(h.status) as OrderStatus,
      preorder: Number(h.preorder) === 1,
      pickupDate: String(h.pickup_date),
      deposit: Number(h.deposit),
      totalEst: Number(h.total_est),
      discount: Number(h.discount ?? 0),
      ...(h.customer_id !== null && h.customer_id !== undefined ? { customerId: Number(h.customer_id) } : {}),
      unpriced: list.filter((i) => i.price === undefined).length,
      ...(h.sale_id ? { saleId: String(h.sale_id) } : {}),
      source: String(h.source) === "staff" ? "staff" : "web",
      items: list,
      updatedAt: String(h.updated_at),
      updatedBy: String(h.updated_by),
    } satisfies Order;
  });
}
