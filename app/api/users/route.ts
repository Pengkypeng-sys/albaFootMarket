import { roleLabels, roles, type Role } from "@/lib/roles";
import { logActivity } from "@/lib/server/activity";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { checkPassword, hashPassword } from "@/lib/server/password";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;
  const db = await getDb();
  const res = await db.execute("SELECT id, username, name, role, created_at FROM users ORDER BY id");
  return ok({
    users: res.rows.map((r) => ({
      id: Number(r.id),
      username: String(r.username),
      name: String(r.name),
      role: String(r.role),
      createdAt: String(r.created_at),
    })),
  });
}

export async function POST(req: Request) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;

  const body = await readJson(req);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 60) : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const role = body?.role as Role;

  if (!/^[a-z0-9._-]{3,30}$/.test(username)) return fail(400, "Username 3–30 karakter: huruf kecil, angka, titik, strip, atau garis bawah.");
  if (!name) return fail(400, "Nama tidak boleh kosong.");
  const weak = checkPassword(password, username, name);
  if (weak) return fail(400, weak);
  if (!roles.includes(role)) return fail(400, "Peran tidak valid.");

  const db = await getDb();
  try {
    const res = await db.execute({
      sql: "INSERT INTO users (username, name, role, pass_hash, created_at) VALUES (?, ?, ?, ?, ?)",
      args: [username, name, role, await hashPassword(password), new Date().toISOString()],
    });
    await logActivity(user, "user_add", `${username} · ${roleLabels[role]}`);
    return ok({ id: Number(res.lastInsertRowid) });
  } catch {
    return fail(409, "Username sudah dipakai.");
  }
}
