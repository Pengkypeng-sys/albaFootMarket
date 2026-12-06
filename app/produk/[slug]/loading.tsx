import { Loading, Sk } from "@/components/Skeleton";

export default function ProdukDetailLoading() {
  return (
    <Loading label="Memuat produk…">
      <div className="wrap">
        <Sk w={120} h={16} style={{ margin: "1.2rem 0 0.6rem" }} />
        <div className="detail">
          <Sk className="sk-gallery" />
          <div style={{ display: "grid", gap: "0.9rem" }} aria-hidden="true">
            <Sk w={90} h={24} r={999} />
            <Sk w="85%" h={44} />
            <Sk w="55%" h={28} r={999} />
            <Sk w="75%" h={16} />
            <Sk h={120} r={18} style={{ marginTop: "0.5rem" }} />
            <Sk h={86} r={18} />
            <Sk h={52} r={999} />
            <Sk h={48} r={999} />
          </div>
        </div>
      </div>
    </Loading>
  );
}
