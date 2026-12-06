import { logActivity } from "@/lib/server/activity";
import { fail, guard, ok, readJson, startSession } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { checkPassword, hashPassword, verifyPassword } from "@/lib/server/password";

export const dynamic = "force-dynamic";

/** Ganti password sendiri (hanya pemilik; password akun lain diatur pemilik); password lama wajib. Sesi lain akun ini dicabut. */
export async function POST(req: Request) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;

  const body = await readJson(req);
  const current = typeof body?.current === "string" ? body.current : "";
  const next = typeof body?.next === "string" ? body.next : "";
  const weak = checkPassword(next, user.username, user.name);
  if (weak) return fail(400, weak);

  const db = await getDb();
  const res = await db.execute({ sql: "SELECT pass_hash FROM users WHERE id = ?", args: [user.id] });
  if (!res.rows[0] || !(await verifyPassword(current, String(res.rows[0].pass_hash)))) {
    return fail(403, "Password lama salah.");
  }
  await db.batch(
    [
      { sql: "UPDATE users SET pass_hash = ? WHERE id = ?", args: [await hashPassword(next), user.id] },
      { sql: "DELETE FROM sessions WHERE user_id = ?", args: [user.id] },
    ],
    "write",
  );
  await startSession(user.id);
  await logActivity(user, "password", "Ganti password sendiri");
  return ok();
}
