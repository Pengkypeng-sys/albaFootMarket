import { Loading, Sk } from "@/components/Skeleton";

export default function KeranjangLoading() {
  return (
    <Loading label="Memuat keranjang…">
      <section className="wrap section">
        <Sk w={200} h={42} style={{ marginBottom: "1.5rem" }} />
        <div className="checkout" aria-hidden="true">
          <div style={{ display: "grid", gap: "0.9rem" }}>
            {Array.from({ length: 2 }, (_, i) => (
              <Sk key={i} h={96} r={18} />
            ))}
          </div>
          <div style={{ display: "grid", gap: "0.9rem" }}>
            <Sk h={64} r={18} />
            {Array.from({ length: 4 }, (_, i) => (
              <Sk key={i} h={50} r={12} />
            ))}
            <Sk h={52} r={999} />
          </div>
        </div>
      </section>
    </Loading>
  );
}
