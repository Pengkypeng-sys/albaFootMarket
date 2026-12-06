import { after } from "next/server";
import { logActivity } from "@/lib/server/activity";
import { clientIp, fail, ok, readJson, sameOrigin, startSession } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { hashPassword, verifyPassword } from "@/lib/server/password";
import { isBanned, isDecoyUsername, reportThreat } from "@/lib/server/security";

export const dynamic = "force-dynamic";

const LOCK_MS = 10 * 60 * 1000;
// Batas gagal per jendela 10 menit. Per IP ketat; per username longgar agar orang lain tidak mudah mengunci akun pemilik.
const MAX_FAILS_IP = 8;
const MAX_FAILS_USER = 30;

// Dijalankan juga untuk username yang tidak ada, agar waktu respons tidak membocorkan username yang valid.
const dummyHash = hashPassword("dummy-password-for-timing");

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "Asal permintaan tidak valid.");
  const body = await readJson(req);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase().slice(0, 64) : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username || !password) return fail(400, "Isi username dan password.");
  if (password.length > 200) return fail(401, "Username atau password salah.");

  if (await isBanned(req)) return fail(429, "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.");

  const db = await getDb();
  const ipKey = `ip:${clientIp(req)}`;
  const userKey = `user:${username}`;

  // Percobaan dihitung dulu secara atomik (permintaan paralel tidak bisa lolos semua sebelum penghitung bertambah). Hitungan
  // IP didahulukan: IP yang sudah lewat batas langsung ditolak TANPA menambah hitungan username, supaya satu IP tidak bisa
  // mengunci akun pemilik dengan menembak username-nya terus-menerus. Jendela tetap 10 menit sejak percobaan pertama.
  const now = Date.now();
  const bump = (key: string) => ({
    sql: `INSERT INTO login_fails (key, count, until) VALUES (?, 1, ?)
          ON CONFLICT(key) DO UPDATE SET count = CASE WHEN until > ? THEN count + 1 ELSE 1 END, until = CASE WHEN until > ? THEN until ELSE ? END
          RETURNING count`,
    args: [key, now + LOCK_MS, now, now, now + LOCK_MS],
  });
  const tooMany = () => fail(429, "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.");
  const [, ipTry] = await db.batch([{ sql: "DELETE FROM login_fails WHERE until < ?", args: [now] }, bump(ipKey)], "write");
  if (Number(ipTry.rows[0].count) > MAX_FAILS_IP) return tooMany();
  const userTry = await db.execute(bump(userKey));
  if (Number(userTry.rows[0].count) > MAX_FAILS_USER) return tooMany();

  const res = await db.execute({
    sql: "SELECT id, username, name, role, pass_hash FROM users WHERE username = ?",
    args: [username],
  });
  const row = res.rows[0];
  const valid = await verifyPassword(password, row ? String(row.pass_hash) : await dummyHash);
  if (!row || !valid) {
    // Username umpan (admin, root, …) yang memang tidak ada: ciri penebak password, bukan staf yang lupa username.
    if (!row && isDecoyUsername(username)) after(() => reportThreat(req, "login_umpan", `username "${username}"`, 1));
    if (row) await logActivity({ id: Number(row.id), name: String(row.name), role: String(row.role) }, "login_gagal", `IP ${clientIp(req)}`);
    return fail(401, "Username atau password salah.");
  }


  // Percobaan ini tadi sudah dihitung. Berhasil: penghitung username dihapus dan penghitung IP dikembalikan (satu akun sah
  // tidak boleh menghapus jejak tebakan lain dari IP yang sama, dan beberapa staf di satu IP tidak saling mengunci).
  await db.batch(
    [
      { sql: "DELETE FROM login_fails WHERE key = ?", args: [userKey] },
      { sql: "UPDATE login_fails SET count = MAX(count - 1, 0) WHERE key = ?", args: [ipKey] },
    ],
    "write",
  );
  await startSession(Number(row.id));
  await logActivity({ id: Number(row.id), name: String(row.name), role: String(row.role) }, "login", `IP ${clientIp(req)}`);
  return ok({ user: { id: Number(row.id), username: String(row.username), name: String(row.name), role: String(row.role) } });
}
