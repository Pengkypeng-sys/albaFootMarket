import { logActivity } from "@/lib/server/activity";
import { guard, ok } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { clearBans, scanWeakPasswords, securityStats } from "@/lib/server/security";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Status keamanan konfigurasi (pemilik): apa yang masih perlu dibereskan, tanpa membuka nilai rahasianya. */
export async function GET(req: Request) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;
  const db = await getDb();
  const [stats, users] = await Promise.all([securityStats(), db.execute("SELECT COUNT(*) AS n FROM users")]);
  return ok({
    // Password awal hanya dipakai membuat pemilik pertama; setelah itu harus dihapus dari pengaturan hosting.
    adminPasswordStillSet: Boolean(process.env.ADMIN_PASSWORD),
    onlineDatabase: Boolean(process.env.TURSO_DATABASE_URL),
    production: process.env.NODE_ENV === "production",
    accounts: Number(users.rows[0].n),
    ...stats,
  });
}

/** Pindai password lemah akun staf (pemilik). Hasil: akun yang memakai tebakan umum; password tidak pernah dikembalikan. */
export async function POST(req: Request) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;
  const result = await scanWeakPasswords();
  await logActivity(user, "security", `pindai password lemah: ${result.weak.length} dari ${result.scanned} akun`);
  return ok(result);
}

/** Cabut semua blokir IP (pemilik). Dipakai bila IP bersama (Wi-Fi toko, jaringan operator) ikut terblokir. */
export async function DELETE(req: Request) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;
  const removed = await clearBans();
  await logActivity(user, "security", `blokir IP dicabut: ${removed} IP`);
  return ok({ removed });
}
