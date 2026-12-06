import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Publik (ID acak 96-bit). Mengembalikan gambar PNG struk/kuitansi untuk halaman `/struk/[id]` dan pratinjau WhatsApp. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/.test(id)) return new Response("Not found", { status: 404 });

  const db = await getDb();
  const row = (await db.execute({ sql: "SELECT filename, data, expires_at FROM slips WHERE id = ?", args: [id] })).rows[0];
  if (!row || Number(row.expires_at) <= Date.now()) return new Response("Not found", { status: 404 });

  const download = new URL(req.url).searchParams.get("download") === "1";
  const safeName = String(row.filename || `struk-${id}.png`).replace(/[^a-zA-Z0-9._-]+/g, "-") || `struk-${id}.png`;

  return new Response(new Uint8Array(row.data as ArrayBuffer), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
      "Cache-Control": "public, max-age=86400",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
