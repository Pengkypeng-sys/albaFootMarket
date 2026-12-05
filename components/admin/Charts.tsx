"use client";

import { useId } from "react";

/** Grafik SVG ringan tanpa dependensi. Warna lewat `currentColor` / prop `color` supaya ikut tema dashboard. */

/** Kurva halus: titik kontrol di tengah sumbu x, sehingga tidak melampaui nilai terendah/tertinggi. */
function smooth(pts: [number, number][]): string {
  if (pts.length === 0) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  }
  return d;
}

/** Singkatan uang untuk sumbu: 1,2jt / 350rb. */
export function shortRp(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(".", ",")}jt`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}rb`;
  return String(Math.round(n));
}

export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const id = useId();
  const max = Math.max(...values, 1);
  const W = 100;
  const H = 34;
  const step = values.length > 1 ? W / (values.length - 1) : W;
  const pts = values.map((v, i) => [i * step, H - 3 - (v / max) * (H - 8)] as [number, number]);
  const line = smooth(pts);
  return (
    <svg className="dv-spark dv-draw" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" style={{ color }}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export type AreaPoint = { key: string; label: string; sub: string; value: number; count: number; today: boolean };

/** Grafik area: garis halus + isian gradien + garis bantu + titik tooltip per hari. */
export function AreaChart({ points, format }: { points: AreaPoint[]; format: (n: number) => string }) {
  const id = useId();
  const n = points.length;
  const raw = Math.max(...points.map((p) => p.value), 1);
  // Batas sumbu dibulatkan ke 1/2/2,5/5 × 10^k supaya setiap garis bantu (kelipatan 20%) berupa angka bulat.
  const mag = 10 ** Math.floor(Math.log10(raw));
  const max = ([1, 1.5, 2, 2.5, 3, 4, 5, 10].find((f) => raw <= f * mag) ?? 10) * mag;
  const top = 12;
  const H = 200;
  const W = n * 100;
  const y = (v: number) => H - 6 - (v / max) * (H - 6 - top);
  const pts = points.map((p, i) => [(i + 0.5) * 100, y(p.value)] as [number, number]);
  const line = smooth(pts);
  const area = n ? `${line} L${pts[n - 1][0]},${H} L${pts[0][0]},${H} Z` : "";
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const every = n > 14 ? 5 : n > 7 ? 2 : 1;

  return (
    <div className="dv-area">
      <div className="dv-area-axis" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} style={{ top: `${(y(max * t) / H) * 100}%` }}>
            {t === 0 ? "0" : shortRp(max * t)}
          </span>
        ))}
      </div>
      <div className="dv-area-plot">
        <svg className="dv-draw" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#d90700" stopOpacity="0.32" />
              <stop offset="1" stopColor="#d90700" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <line key={t} x1="0" x2={W} y1={y(max * t)} y2={y(max * t)} className="dv-grid" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={area} fill={`url(#${id})`} />
          <path d={line} fill="none" stroke="#d90700" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="dv-area-cols" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {points.map((p) => (
            <div key={p.key} className="dv-area-col" data-today={p.today} tabIndex={0}>
              <span className="dv-area-dot" style={{ top: `${(y(p.value) / H) * 100}%` }} />
              <span className="dv-area-tip" style={{ top: `${(y(p.value) / H) * 100}%` }}>
                <strong>{format(p.value)}</strong>
                <small>
                  {p.sub} · {p.count} transaksi
                </small>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="dv-area-x" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {points.map((p, i) => (
          <span key={p.key} data-today={p.today} data-hide={(n - 1 - i) % every !== 0}>
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export type Slice = { label: string; value: number; color: string };

/** Donat: tiap irisan memakai trik keliling 100 (r = 100 / 2π) sehingga persen langsung jadi panjang garis. */
export function Donut({ slices, center, sub }: { slices: Slice[]; center: string; sub: string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  let acc = 0;
  return (
    <div className="dv-donut">
      <svg viewBox="0 0 42 42" role="img" aria-label={`${sub} ${center}`}>
        <circle cx="21" cy="21" r="15.9155" fill="none" className="dv-donut-bg" strokeWidth="5" />
        {total > 0
          ? slices.map((s) => {
              const pct = (s.value / total) * 100;
              const gap = pct > 4 ? 0.8 : 0;
              const el = (
                <circle
                  key={s.label}
                  cx="21"
                  cy="21"
                  r="15.9155"
                  fill="none"
                  stroke={s.color}
                  strokeWidth="5"
                  strokeDasharray={`${Math.max(pct - gap, 0)} ${100 - Math.max(pct - gap, 0)}`}
                  strokeDashoffset={25 - acc}
                  className="dv-donut-seg"
                />
              );
              acc += pct;
              return el;
            })
          : null}
      </svg>
      <div className="dv-donut-center">
        <strong>{center}</strong>
        <small>{sub}</small>
      </div>
    </div>
  );
}

/** Cincin satu nilai (progres), untuk kartu ringkas. */
export function Ring({ pct, color }: { pct: number; color: string }) {
  const p = Math.min(100, Math.max(0, pct));
  return (
    <svg className="dv-ring" viewBox="0 0 42 42" aria-hidden="true">
      <circle cx="21" cy="21" r="15.9155" fill="none" className="dv-donut-bg" strokeWidth="5" />
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${p} ${100 - p}`} strokeDashoffset="25" className="dv-donut-seg" />
    </svg>
  );
}

/** Kartu angka ringkas. Dengan `series` tampil sparkline di dasar kartu; tanpa itu kartu lebih pendek. */
export function Kpi({ label, value, sub, color, series, tag }: { label: string; value: string; sub?: string; color: string; series?: number[]; tag?: { text: string; dir: "up" | "down" | "flat" } }) {
  return (
    <article className="dv-kpi" data-flat={!series} style={{ ["--c" as string]: color }}>
      <header>
        <span>{label}</span>
        {tag ? <em data-dir={tag.dir}>{tag.text}</em> : null}
      </header>
      <strong>{value}</strong>
      {sub ? <small>{sub}</small> : null}
      {series ? <Sparkline values={series} color={color} /> : null}
    </article>
  );
}

/** Bungkus kartu bagan: judul, keterangan, dan slot aksi opsional. */
export function ChartCard({ title, hint, action, children }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="dv-card">
      <header className="dv-head">
        <div>
          <h3>{title}</h3>
          {hint ? <p>{hint}</p> : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export type BarItem = { label: string; value: number; display?: string; color?: string };

/** Daftar bar horizontal berurutan, panjang bar relatif terhadap nilai terbesar. */
export function HBars({ items, color = "#d90700" }: { items: BarItem[]; color?: string }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="dv-hbars">
      {items.map((it, idx) => (
        <li key={it.label}>
          <p>
            <span>{it.label}</span>
            <b>{it.display ?? it.value}</b>
          </p>
          <div className="dv-bar">
            <i style={{ width: `${(it.value / max) * 100}%`, background: it.color ?? color, animationDelay: `${idx * 60}ms` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export type ColItem = { label: string; value: number; tip: string; hi?: boolean };

/** Diagram batang vertikal; `hi` menandai batang yang disorot (merah). Label sumbu x disaring tiap `every`. */
export function Columns({ items, every = 1, height = 190 }: { items: ColItem[]; every?: number; height?: number }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="dv-hours" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, height }}>
      {items.map((it, i) => (
        <div key={`${it.label}-${i}`} className="dv-hour" data-peak={it.hi} tabIndex={0}>
          <span className="dv-hour-tip">{it.tip}</span>
          <div className="dv-hour-track">
            <div className="dv-hour-fill" style={{ height: `${it.value ? Math.max(8, (it.value / max) * 100) : 0}%`, animationDelay: `${i * 25}ms` }} />
          </div>
          <small>{(items.length - 1 - i) % every === 0 ? it.label : ""}</small>
        </div>
      ))}
    </div>
  );
}

/** Donat + legenda berdampingan (pola yang dipakai ulang di banyak tab). */
export function DonutLegend({ slices, center, sub, format }: { slices: Slice[]; center: string; sub: string; format?: (n: number) => string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  return (
    <div className="dv-pay">
      <Donut slices={slices} center={center} sub={sub} />
      <ul className="dv-legend">
        {slices.map((s) => (
          <li key={s.label}>
            <i style={{ background: s.color }} />
            <span>{s.label}</span>
            <b>{format ? format(s.value) : s.value}</b>
            <small>{total > 0 ? Math.round((s.value / total) * 100) : 0}%</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
