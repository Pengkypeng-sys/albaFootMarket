import { Loading, Sk } from "@/components/Skeleton";

/** Kerangka dashboard: sidebar gelap + judul + kartu angka + panel. Tampil sebelum kode dashboard terunduh. */
export default function AdminLoading() {
  return (
    <Loading label="Memuat dashboard…">
      <div className="sk-admin" aria-hidden="true">
        <aside className="sk-admin-side">
          <Sk w={150} h={30} className="sk-dark" />
          {Array.from({ length: 9 }, (_, i) => (
            <Sk key={i} h={34} r={10} className="sk-dark" />
          ))}
        </aside>
        <main className="sk-admin-main">
          <Sk w={220} h={38} />
          <div className="sk-admin-kpis">
            {Array.from({ length: 3 }, (_, i) => (
              <Sk key={i} h={104} r={18} />
            ))}
          </div>
          <Sk h={260} r={18} />
          <Sk h={200} r={18} />
        </main>
      </div>
    </Loading>
  );
}
