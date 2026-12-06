import { exampleAbout, readAbout } from "@/lib/about";
import { logActivity } from "@/lib/server/activity";
import { ABOUT_KEY, loadAbout } from "@/lib/server/about";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Isi Tentang saat ini untuk formulir pemilik. `custom: false` = masih contoh. */
export async function GET(req: Request) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;
  return ok(await loadAbout());
}

/** Simpan isi Tentang (pemilik). Body `{ reset: true }` mengembalikan ke contoh. */
export async function PUT(req: Request) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;
  const body = await readJson(req);
  const db = await getDb();

  if (body?.reset === true) {
    await db.execute({ sql: "DELETE FROM meta WHERE key = ?", args: [ABOUT_KEY] });
    await logActivity(user, "about", "dikembalikan ke contoh");
    return ok({ about: exampleAbout, custom: false });
  }
  const about = readAbout(body);
  if ("error" in about) return fail(400, about.error);
  await db.execute({
    sql: "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    args: [ABOUT_KEY, JSON.stringify(about)],
  });
  await logActivity(user, "about", "halaman Tentang diubah");
  return ok({ about, custom: true });
}
