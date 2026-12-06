import { NextResponse } from "next/server";
import { orderLabels, type OrderStatus } from "@/lib/orders";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/**
 * Status terbaru pesanan/transaksi untuk halaman `/struk/[id]`.
 * Publik dengan ID acak 96-bit; hanya mengembalikan status (tanpa data sensitif seperti nomor HP/alamat).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const db = await getDb();
  const slip = (
    await db.execute({
      sql: "SELECT kind, ref_id, expires_at FROM slips WHERE id = ?",
      args: [id],
    })
  ).rows[0];
  if (!slip || Number(slip.expires_at) <= Date.now()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const kind = String(slip.kind);
  const refId = String(slip.ref_id);

  if (kind === "order") {
    const order = (
      await db.execute({
        sql: "SELECT status, pickup_date, deposit, sale_id, updated_at FROM orders WHERE ref = ?",
        args: [refId],
      })
    ).rows[0];
    if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const status = String(order.status) as OrderStatus;
    const confirmed = status !== "baru" && status !== "batal";
    return NextResponse.json(
      {
        kind: "order",
        status,
        confirmed,
        label: orderLabels[status] ?? status,
        pickupDate: String(order.pickup_date ?? ""),
        deposit: Number(order.deposit ?? 0),
        saleId: order.sale_id ? String(order.sale_id) : null,
        updatedAt: String(order.updated_at ?? ""),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const sale = (await db.execute({ sql: "SELECT status, total FROM sales WHERE id = ?", args: [refId] })).rows[0];
  if (!sale) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const paidRow = (await db.execute({ sql: "SELECT COALESCE(SUM(amount), 0) AS paid FROM sale_payments WHERE sale_id = ?", args: [refId] })).rows[0];
  const total = Number(sale.total);
  const paid = Number(paidRow?.paid ?? 0);
  const cancelled = String(sale.status) === "batal";
  const owed = cancelled ? 0 : Math.max(0, total - paid);
  return NextResponse.json(
    {
      kind: "sale",
      status: cancelled ? "batal" : owed > 0 ? "piutang" : "lunas",
      confirmed: !cancelled,
      owed,
      paid,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
