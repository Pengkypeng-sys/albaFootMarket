import type { CSSProperties } from "react";

/** Blok abu berkilau untuk halaman loading. Dekoratif (aria-hidden); teks "Memuat" ada di pembungkusnya. */
export function Sk({ w, h, r, className = "", style }: { w?: number | string; h?: number | string; r?: number | string; className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={`sk ${className}`} style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

/** Pembungkus halaman loading: dibaca pembaca layar sebagai "Memuat", dan menandai wilayah sedang sibuk. */
export function Loading({ children, label = "Memuat…" }: { children: React.ReactNode; label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Kerangka satu kartu produk (sama dengan .card di daftar produk). */
export function CardSkeleton() {
  return (
    <div className="card sk-card" aria-hidden="true">
      <Sk className="sk-photo" />
      <div className="card-body" style={{ gap: "0.55rem" }}>
        <Sk w="70%" h={18} />
        <Sk w="35%" h={12} />
        <Sk w="90%" h={12} />
        <Sk w="40%" h={20} style={{ marginTop: "0.5rem" }} />
      </div>
      <Sk h={42} r={999} style={{ margin: "0.9rem 1rem 1rem", display: "block" }} />
    </div>
  );
}
