import { NextResponse, type NextRequest } from "next/server";

/**
 * Jalur yang hanya dicari pemindai dan bot (WordPress, phpMyAdmin, berkas .env/.git, cadangan database, dst.). Situs ini
 * tidak punya satupun dari jalur ini, jadi pengunjung asli tidak pernah menyentuhnya. Permintaan dialihkan (rewrite,
 * URL tidak berubah) ke /api/security/trap yang mencatat dan memblokir IP-nya. `/.well-known/security.txt` sengaja tidak termasuk.
 * Daftar ini sengaja tidak mencakup /admin dan /login (halaman sungguhan).
 */
const TRAP =
  /^\/(?:wp-(?:admin|login|content|includes|json)|xmlrpc\.php|phpmyadmin|pma|myadmin|adminer|cgi-bin|\.env[^/]*|\.git(?:\/|$)|\.svn|\.aws|\.ssh|\.ht[a-z]*|\.ds_store|config\.(?:json|php|js|ya?ml)|backups?(?:\/|\.|$)|dump\.sql|db\.sql|database\.sql|server-status|actuator(?:\/|$)|console(?:\/|$)|administrator(?:\/|$)|admin\.php|login\.php|setup\.php|install\.php|shell\.php|eval-stdin\.php|api\/(?:admin|v1|v2|graphql)(?:\/|$)|swagger[^/]*|graphql|solr(?:\/|$)|manager\/html|boaform|hnap1|vendor\/phpunit)/i;

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!TRAP.test(pathname)) return NextResponse.next();

  const headers = new Headers(req.headers);
  headers.set("x-trap-path", pathname.slice(0, 120));
  return NextResponse.rewrite(new URL("/api/security/trap", req.url), { request: { headers } });
}

export const config = {
  // Semua jalur kecuali aset statis Next; pencocokan jalur perangkap dilakukan di atas.
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico).*)"],
};
