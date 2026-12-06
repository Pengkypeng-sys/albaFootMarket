import { Loading, Sk } from "@/components/Skeleton";

export default function TentangLoading() {
  return (
    <Loading label="Memuat halaman Tentang…">
      <section className="wrap section">
        <div className="about">
          <div style={{ display: "grid", gap: "0.8rem" }} aria-hidden="true">
            <Sk w="80%" h={48} />
            <Sk w="95%" h={18} />
            <Sk w="100%" h={14} />
            <Sk w="92%" h={14} />
            <Sk w="97%" h={14} />
            <Sk w="60%" h={14} />
            <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.8rem" }}>
              <Sk w={130} h={44} r={999} />
              <Sk w={110} h={44} r={999} />
            </div>
          </div>
          <Sk className="sk-about-photo" />
        </div>
        <div className="about-values" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <Sk key={i} h={110} r={18} />
          ))}
        </div>
      </section>
    </Loading>
  );
}
