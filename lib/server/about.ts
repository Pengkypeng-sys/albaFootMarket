import "server-only";
import { cache } from "react";
import { exampleAbout, readAbout, type About } from "@/lib/about";
import { getDb } from "./db";

export const ABOUT_KEY = "about";

/** Isi halaman Tentang dari database, atau contoh bila pemilik belum mengisinya (`custom: false`). */
export const loadAbout = cache(async (): Promise<{ about: About; custom: boolean }> => {
  const db = await getDb();
  const row = (await db.execute({ sql: "SELECT value FROM meta WHERE key = ?", args: [ABOUT_KEY] })).rows[0];
  if (!row) return { about: exampleAbout, custom: false };
  try {
    const parsed = readAbout(JSON.parse(String(row.value)));
    if (!("error" in parsed)) return { about: parsed, custom: true };
  } catch {
    // data rusak: tampilkan contoh daripada halaman error
  }
  return { about: exampleAbout, custom: false };
});
