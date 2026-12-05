import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Publik. ID acak dan tidak pernah berubah isinya, jadi aman di-cache selamanya. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/.test(id)) return new Response("Not found", { status: 404 });

  const db = await getDb();
  const row = (await db.execute({ sql: "SELECT mime, data FROM photos WHERE id = ?", args: [id] })).rows[0];
  if (!row) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(row.data as ArrayBuffer), {
    headers: {
      "Content-Type": String(row.mime),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
