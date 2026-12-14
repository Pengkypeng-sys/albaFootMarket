import { can } from "@/lib/roles";
import { logActivity } from "@/lib/server/activity";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { customerPhoneKey, phoneOwner, readCustomer } from "@/lib/server/customers";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Ubah pelanggan. Mengubah jenis butuh izin grosir; mengubah diskon butuh izin diskon; mengubah tempo bayar butuh izin piutang. Satu nomor HP satu pelanggan. */
export async function PUT(req: Request, { params }: Ctx) {
  const user = await guard(req, "customers");
  if (user instanceof Response) return user;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return fail(400, "ID tidak valid.");
  const f = readCustomer(await readJson(req));
  if (f.error !== undefined) return fail(400, f.error);

  const db = await getDb();
  const cur = (await db.execute({ sql: "SELECT type, discount_pct, terms_days FROM customers WHERE id = ?", args: [id] })).rows[0];
  if (!cur) return fail(404, "Pelanggan tidak ditemukan.");
  const type = f.type ?? String(cur.type);
  const pct = f.discountPct ?? Number(cur.discount_pct);
  const terms = f.termDays ?? Number(cur.terms_days);
  if (type !== cur.type && !can(user.role, "wholesale")) return fail(403, "Akun ini tidak boleh mengubah jenis pelanggan.");
  if (pct !== Number(cur.discount_pct) && !can(user.role, "discount")) return fail(403, "Akun ini tidak boleh mengubah diskon pelanggan.");
  if (terms !== Number(cur.terms_days) && !can(user.role, "credit")) return fail(403, "Akun ini tidak boleh mengubah tempo bayar pelanggan.");
  const owner = await phoneOwner(db, f.phone, id);
  if (owner) return fail(409, `Nomor HP ini sudah terdaftar atas nama ${owner}.`);

  await db.execute({
    sql: "UPDATE customers SET name = ?, phone = ?, address = ?, type = ?, discount_pct = ?, note = ?, phone_key = ?, terms_days = ? WHERE id = ?",
    args: [f.name, f.phone, f.address, type, pct, f.note, customerPhoneKey(f.phone), terms, id],
  });
  await logActivity(user, "customer_save", `${f.name} · ${type}${pct ? ` · diskon ${pct}%` : ""}${terms ? ` · tempo ${terms} hari` : ""}`);
  return ok();
}

/** Hapus pelanggan (pemilik). Transaksi lamanya tetap ada, hanya tidak lagi terhubung ke pelanggan. */
export async function DELETE(req: Request, { params }: Ctx) {
  const user = await guard(req, "sales_all");
  if (user instanceof Response) return user;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return fail(400, "ID tidak valid.");

  const db = await getDb();
  const cur = (await db.execute({ sql: "SELECT name FROM customers WHERE id = ?", args: [id] })).rows[0];
  if (!cur) return fail(404, "Pelanggan tidak ditemukan.");
  await db.batch(
    [
      { sql: "UPDATE sales SET customer_id = NULL WHERE customer_id = ?", args: [id] },
      { sql: "DELETE FROM customers WHERE id = ?", args: [id] },
    ],
    "write",
  );
  await logActivity(user, "customer_delete", String(cur.name));
  return ok();
}
