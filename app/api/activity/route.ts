import { GROUPS, type ActionKey, type ActivityAccount, type ActivityEntry } from "@/lib/activity";
import { fail, guard, ok } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/**
 * Log tindakan semua akun (hanya pemilik). Query: `user` (id akun), `group` (id kelompok tindakan), `before` (id entri
 * terakhir yang sudah dimuat, untuk halaman berikutnya), `limit` (maks 100). Halaman pertama juga memuat ringkasan per akun.
 */
export async function GET(req: Request) {
  const user = await guard(req, "activity");
  if (user instanceof Response) return user;

  const q = new URL(req.url).searchParams;
  const where: string[] = [];
  const args: (string | number)[] = [];

  const userId = q.get("user");
  if (userId !== null) {
    if (!/^\d{1,9}$/.test(userId)) return fail(400, "Akun tidak valid.");
    where.push("user_id = ?");
    args.push(Number(userId));
  }
  const groupId = q.get("group");
  if (groupId !== null) {
    const group = GROUPS.find((g) => g.id === groupId);
    if (!group) return fail(400, "Kelompok tidak valid.");
    where.push(`action IN (${group.actions.map(() => "?").join(", ")})`);
    args.push(...group.actions);
  }
  const before = q.get("before");
  if (before !== null) {
    if (!/^\d{1,12}$/.test(before)) return fail(400, "Halaman tidak valid.");
    where.push("id < ?");
    args.push(Number(before));
  }
  const limit = Math.min(100, Math.max(1, Number(q.get("limit")) || 50));

  const db = await getDb();
  const rows = (
    await db.execute({
      sql: `SELECT id, at, user_id, user_name, role, action, detail FROM activity_log
            ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY id DESC LIMIT ?`,
      args: [...args, limit + 1],
    })
  ).rows;
  const entries: ActivityEntry[] = rows.slice(0, limit).map((r) => ({
    id: Number(r.id),
    at: String(r.at),
    userId: Number(r.user_id),
    userName: String(r.user_name),
    role: String(r.role),
    action: String(r.action) as ActionKey,
    detail: String(r.detail),
  }));

  let accounts: ActivityAccount[] | undefined;
  if (before === null) {
    // Hari ini menurut WIB (UTC+7), bukan zona waktu server.
    const wibDate = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
    const todayStart = new Date(`${wibDate}T00:00:00+07:00`).toISOString();
    const res = await db.execute({
      sql: `SELECT u.id, u.username, u.name, u.role,
              MAX(CASE WHEN a.action != 'login_gagal' THEN a.at END) AS last_at,
              MAX(CASE WHEN a.action = 'login' THEN a.at END) AS last_login,
              COALESCE(SUM(CASE WHEN a.at >= ? AND a.action NOT IN ('login', 'login_gagal') THEN 1 ELSE 0 END), 0) AS today
            FROM users u LEFT JOIN activity_log a ON a.user_id = u.id
            GROUP BY u.id ORDER BY u.id`,
      args: [todayStart],
    });
    accounts = res.rows.map((r) => ({
      id: Number(r.id),
      username: String(r.username),
      name: String(r.name),
      role: String(r.role),
      lastAt: r.last_at === null ? null : String(r.last_at),
      lastLogin: r.last_login === null ? null : String(r.last_login),
      today: Number(r.today),
    }));
  }

  return ok({ entries, hasMore: rows.length > limit, ...(accounts ? { accounts } : {}) });
}
