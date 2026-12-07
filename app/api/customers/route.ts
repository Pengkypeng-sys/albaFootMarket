import type { Customer } from "@/lib/customers";
import { can } from "@/lib/roles";
import { logActivity } from "@/lib/server/activity";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { customerPhoneKey, phoneOwner, readCustomer } from "@/lib/server/customers";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Daftar pelanggan. Jumlah dan nilai transaksi hanya untuk akun yang boleh melihat semua penjualan. */
export async function GET(req: Request) {
  const user = await guard(req, "customers");
  if (user instanceof Response) return user;
  const withStats = can(user.role, "sales_all");
  const db = await getDb();
  const res = await db.execute(
    `SELECT c.id, c.name, c.phone, c.address, c.type, c.discount_pct, c.note, COALESCE(s.n, 0) AS n, COALESCE(s.t, 0) AS t
     FROM customers c
     LEFT JOIN (SELECT customer_id, COUNT(*) AS n, SUM(total - shipping) AS t FROM sales WHERE status = 'ok' AND customer_id IS NOT NULL GROUP BY customer_id) s
       ON s.customer_id = c.id
     ORDER BY c.name COLLATE NOCASE`,
  );
  const customers: Customer[] = res.rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    phone: String(r.phone),
    address: String(r.address),
    type: r.type === "grosir" ? "grosir" : "umum",
    discountPct: Number(r.discount_pct),
    note: String(r.note),
    sales: withStats ? Number(r.n) : 0,
    spent: withStats ? Number(r.t) : 0,
  }));
  return ok({ customers });
}

/** Tambah pelanggan. Satu nomor HP satu pelanggan. Jenis grosir butuh izin grosir; diskon butuh izin diskon. */
export async function POST(req: Request) {
  const user = await guard(req, "customers");
  if (user instanceof Response) return user;
  const f = readCustomer(await readJson(req));
  if (f.error !== undefined) return fail(400, f.error);

  const type = f.type ?? "umum";
  const pct = f.discountPct ?? 0;
  if (type === "grosir" && !can(user.role, "wholesale")) return fail(403, "Akun ini tidak boleh menandai pelanggan grosir.");
  if (pct > 0 && !can(user.role, "discount")) return fail(403, "Akun ini tidak boleh memberi diskon pelanggan.");

  const db = await getDb();
  const owner = await phoneOwner(db, f.phone);
  if (owner) return fail(409, `Nomor HP ini sudah terdaftar atas nama ${owner}.`);
  const res = await db.execute({
    sql: "INSERT INTO customers (name, phone, address, type, discount_pct, note, phone_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    args: [f.name, f.phone, f.address, type, pct, f.note, customerPhoneKey(f.phone), new Date().toISOString()],
  });
  await logActivity(user, "customer_save", `${f.name} · baru · ${type}${pct ? ` · diskon ${pct}%` : ""}`);
  return ok({ id: Number(res.lastInsertRowid) });
}
