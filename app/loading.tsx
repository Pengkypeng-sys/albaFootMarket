import { CardSkeleton, Loading, Sk } from "@/components/Skeleton";

/** Dipakai bila halaman belum punya loading sendiri: kerangka judul + kartu. */
export default function RootLoading() {
  return (
    <Loading>
      <section className="wrap section">
        <Sk w="min(320px, 70%)" h={40} style={{ marginBottom: "1.5rem" }} />
        <div className="grid">
          {Array.from({ length: 4 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </section>
    </Loading>
  );
}
