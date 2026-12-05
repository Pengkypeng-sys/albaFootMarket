"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ACTIONS, ALERT_ACTIONS, GROUPS, type ActivityAccount, type ActivityEntry } from "@/lib/activity";
import { api } from "@/lib/api";
import { roleLabels, type Role } from "@/lib/roles";

type Page = { entries: ActivityEntry[]; hasMore: boolean; accounts?: ActivityAccount[] };

const TZ = "Asia/Jakarta";
const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const dayFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
const keyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });

const dayKey = (iso: string | number) => keyFmt.format(new Date(iso));

function dayLabel(iso: string, now: number) {
  const key = dayKey(iso);
  if (key === dayKey(now)) return "Hari ini";
  if (key === dayKey(now - 86_400_000)) return "Kemarin";
  return dayFmt.format(new Date(iso));
}

function ago(iso: string | null, now: number) {
  if (!iso) return "belum pernah";
  const min = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "baru saja";
  if (min < 60) return `${min} menit lalu`;
  if (min < 1440) return `${Math.floor(min / 60)} jam lalu`;
  return `${Math.floor(min / 1440)} hari lalu`;
}

/** Tab pemilik: apa yang dilakukan tiap akun (penjualan, stok, produk, akun), terbaru di atas, diperbarui tiap 30 detik. */
export function ActivityView() {
  const [userId, setUserId] = useState<number | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [accounts, setAccounts] = useState<ActivityAccount[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const paged = useRef(false);

  const url = useCallback(
    (before?: number) => {
      const q = new URLSearchParams();
      if (userId !== null) q.set("user", String(userId));
      if (group) q.set("group", group);
      if (before !== undefined) q.set("before", String(before));
      return `/api/activity?${q}`;
    },
    [userId, group],
  );

  const load = useCallback(async () => {
    try {
      const r = await api<Page>(url());
      setEntries(r.entries);
      setHasMore(r.hasMore);
      if (r.accounts) setAccounts(r.accounts);
      setError("");
      setNow(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat aktivitas.");
    }
  }, [url]);

  // Ganti filter = mulai dari halaman pertama; pembaruan otomatis berhenti setelah "Muat lebih banyak" agar daftar tidak melompat.
  useEffect(() => {
    paged.current = false;
    void load();
    const t = setInterval(() => {
      if (!paged.current && !document.hidden) void load();
    }, 30_000);
    return () => clearInterval(t);
  }, [load]);

  const more = async () => {
    const last = entries.at(-1);
    if (!last) return;
    setLoading(true);
    try {
      const r = await api<Page>(url(last.id));
      paged.current = true;
      setEntries((e) => [...e, ...r.entries]);
      setHasMore(r.hasMore);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat.");
    } finally {
      setLoading(false);
    }
  };

  const days: { label: string; rows: ActivityEntry[] }[] = [];
  for (const e of entries) {
    const label = dayLabel(e.at, now);
    const last = days.at(-1);
    if (last?.label === label) last.rows.push(e);
    else days.push({ label, rows: [e] });
  }

  return (
    <div className="act">
      <div className="act-accounts" role="group" aria-label="Pilih akun">
        <button type="button" className="act-acc" data-on={userId === null} onClick={() => setUserId(null)}>
          <strong>Semua akun</strong>
          <small>{accounts.reduce((n, a) => n + a.today, 0)} tindakan hari ini</small>
        </button>
        {accounts.map((a) => (
          <button key={a.id} type="button" className="act-acc" data-on={userId === a.id} onClick={() => setUserId(userId === a.id ? null : a.id)}>
            <strong>{a.name}</strong>
            <small>{roleLabels[a.role as Role] ?? a.role}</small>
            <small>Aktif {ago(a.lastAt, now)}</small>
            <small>{a.today} tindakan hari ini</small>
          </button>
        ))}
      </div>

      <div className="adm-pos-chips" role="group" aria-label="Jenis tindakan">
        <button type="button" className="chip" data-on={group === null} onClick={() => setGroup(null)}>
          Semua
        </button>
        {GROUPS.map((g) => (
          <button key={g.id} type="button" className="chip" data-on={group === g.id} onClick={() => setGroup(group === g.id ? null : g.id)}>
            {g.label}
          </button>
        ))}
      </div>

      {error ? <p className="adm-warn">{error}</p> : null}

      {days.length === 0 && !error ? <p className="fine act-empty">Belum ada aktivitas.</p> : null}
      {days.map((d) => (
        <section key={d.label} className="act-day">
          <h4>{d.label}</h4>
          <ul>
            {d.rows.map((e) => {
              const alert = ALERT_ACTIONS.includes(e.action);
              return (
                <li key={e.id}>
                  <time dateTime={e.at}>{timeFmt.format(new Date(e.at))}</time>
                  <div>
                    <p>
                      <b>{e.userName}</b>
                      <span className="act-tag" data-alert={alert}>
                        {ACTIONS[e.action] ?? e.action}
                      </span>
                    </p>
                    {e.detail ? <small>{e.detail}</small> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {hasMore ? (
        <button type="button" className="btn" disabled={loading} onClick={more}>
          {loading ? "Memuat…" : "Muat lebih banyak"}
        </button>
      ) : null}
    </div>
  );
}
