/** Panggil API situs sendiri. Melempar Error berisi pesan dari server bila gagal. */
export async function api<T = unknown>(path: string, init?: Omit<RequestInit, "body"> & { json?: unknown; body?: BodyInit }): Promise<T> {
  const { json, headers, ...rest } = init ?? {};
  const res = await fetch(path, {
    cache: "no-store",
    ...rest,
    headers: json === undefined ? headers : { "Content-Type": "application/json", ...headers },
    body: json === undefined ? rest.body : JSON.stringify(json),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `Permintaan gagal (${res.status}).`);
  return data as T;
}
