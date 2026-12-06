import { reportThreat } from "@/lib/server/security";

export const dynamic = "force-dynamic";

/**
 * Tujuan pengalihan middleware untuk jalur pemindai. Mencatat sentuhan (bobot 3 = langsung blokir IP) lalu menjawab 404 polos
 * seolah jalur ini tidak ada. Tidak ada data yang dibaca atau dikembalikan.
 */
async function trap(req: Request) {
  const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
  // Permintaan dari browser TIDAK memblokir: kalau tidak, halaman jahat bisa memuat <img src=".../wp-login.php"> dan membuat IP
  // pengunjung yang tidak bersalah terblokir. Browser modern selalu mengirim Sec-Fetch-*; browser lama/WebView/proxy yang
  // membuangnya biasanya masih mengirim Referer, Origin, atau Upgrade-Insecure-Requests. Pemindai (curl, skrip, zgrab) tidak.
  // Ini jaring tipis (penyerang bisa menambah header itu agar lolos), jadi perangkap hanyalah alarm, bukan benteng.
  for (const h of ["sec-fetch-site", "sec-ch-ua", "referer", "origin", "upgrade-insecure-requests"]) {
    if (req.headers.has(h)) return notFound();
  }

  const path = req.headers.get("x-trap-path") ?? "(langsung)";
  const agent = (req.headers.get("user-agent") ?? "-").slice(0, 80);
  await reportThreat(req, "jebakan_jalur", `${req.method} ${path} · ${agent}`, 3);
  return notFound();
}

export { trap as GET, trap as POST, trap as PUT, trap as PATCH, trap as DELETE, trap as HEAD, trap as OPTIONS };
