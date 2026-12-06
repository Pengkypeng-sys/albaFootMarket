import { roleLabels, roles, type Role } from "@/lib/roles";
import { logActivity } from "@/lib/server/activity";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { checkPassword, hashPassword } from "@/lib/server/password";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Ubah nama/peran, atau atur ulang password akun lain. */
export async function PATCH(req: Request, { params }: Ctx) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return fail(400, "ID tidak valid.");

  const body = await readJson(req);
  const db = await getDb();
  const target = (await db.execute({ sql: "SELECT role, username, name FROM users WHERE id = ?", args: [id] })).rows[0];
  if (!target) return fail(404, "Akun tidak ditemukan.");

  const sets: string[] = [];
  const args: (string | number)[] = [];

  if (typeof body?.name === "string") {
    if (!body.name.trim()) return fail(400, "Nama tidak boleh kosong.");
    sets.push("name = ?");
    args.push(body.name.trim().slice(0, 60));
  }
  const demote = target.role === "owner" && body?.role !== undefined && body.role !== "owner";
  if (body?.role !== undefined) {
    if (!roles.includes(body.role as Role)) return fail(400, "Peran tidak valid.");
    sets.push("role = ?");
    args.push(body.role as string);
  }
  if (typeof body?.password === "string") {
    const weak = checkPassword(body.password, String(target.username), typeof body.name === "string" ? body.name : String(target.name));
    if (weak) return fail(400, weak);
    sets.push("pass_hash = ?");
    args.push(await hashPassword(body.password));
  }
  if (sets.length === 0) return fail(400, "Tidak ada yang diubah.");

  // Syarat pemilik terakhir diperiksa di dalam UPDATE yang sama agar dua permintaan bersamaan tidak lolos keduanya.
  const res = await db.execute({
    sql: `UPDATE users SET ${sets.join(", ")} WHERE id = ?${demote ? " AND (SELECT COUNT(*) FROM users WHERE role = 'owner') > 1" : ""}`,
    args: [...args, id],
  });
  if (res.rowsAffected === 0) return fail(409, "Harus ada minimal satu akun pemilik.");
  if (typeof body?.password === "string" || body?.role !== undefined) {
    await db.execute({ sql: "DELETE FROM sessions WHERE user_id = ?", args: [id] });
  }
  const what = [
    typeof body?.name === "string" && `nama → ${body.name.trim()}`,
    body?.role !== undefined && `peran ${roleLabels[target.role as Role]} → ${roleLabels[body.role as Role]}`,
    typeof body?.password === "string" && "password diatur ulang",
  ]
    .filter(Boolean)
    .join(", ");
  await logActivity(user, "user_edit", `${target.username} · ${what}`);
  return ok();
}

export async function DELETE(req: Request, { params }: Ctx) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return fail(400, "ID tidak valid.");
  if (id === user.id) return fail(409, "Akun sendiri tidak bisa dihapus.");
  const db = await getDb();
  const target = (await db.execute({ sql: "SELECT username FROM users WHERE id = ?", args: [id] })).rows[0];
  const res = await db.execute({
    sql: "DELETE FROM users WHERE id = ? AND (role != 'owner' OR (SELECT COUNT(*) FROM users WHERE role = 'owner') > 1)",
    args: [id],
  });
  if (res.rowsAffected === 0) {
    const exists = (await db.execute({ sql: "SELECT 1 FROM users WHERE id = ?", args: [id] })).rows.length > 0;
    return exists ? fail(409, "Harus ada minimal satu akun pemilik.") : fail(404, "Akun tidak ditemukan.");
  }
  await db.execute({ sql: "DELETE FROM sessions WHERE user_id = ?", args: [id] });
  await logActivity(user, "user_delete", String(target?.username));
  return ok();
}
