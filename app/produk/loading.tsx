import { CardSkeleton, Loading, Sk } from "@/components/Skeleton";

export default function ProdukLoading() {
  return (
    <Loading label="Memuat produk…">
      <section className="wrap section">
        <Sk w={180} h={46} style={{ marginBottom: "1.4rem" }} />
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginBottom: "1.6rem" }}>
          {[84, 110, 96, 78, 104, 90, 88].map((w, i) => (
            <Sk key={i} w={w} h={38} r={999} />
          ))}
        </div>
        <div className="grid">
          {Array.from({ length: 8 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </section>
    </Loading>
  );
}
