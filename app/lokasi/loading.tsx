import { Loading, Sk } from "@/components/Skeleton";

export default function LokasiLoading() {
  return (
    <Loading label="Memuat lokasi…">
      <section className="wrap section">
        <div className="loc-hero" aria-hidden="true">
          <div className="loc-hero-copy" style={{ display: "grid", gap: "0.8rem", alignContent: "start" }}>
            <Sk w={120} h={26} r={999} />
            <Sk w="80%" h={56} />
            <Sk w="95%" h={18} style={{ marginTop: "0.4rem" }} />
            <Sk w="70%" h={18} />
            <Sk w={190} h={28} r={999} style={{ marginTop: "0.4rem" }} />
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginTop: "0.4rem" }}>
              <Sk w={90} h={44} r={999} />
              <Sk w={170} h={44} r={999} />
              <Sk w={110} h={44} r={999} />
              <Sk w={90} h={44} r={999} />
            </div>
          </div>
          <div style={{ display: "grid", gap: "0.7rem", padding: "1.5rem", border: "1px solid var(--line)", borderRadius: 22, background: "#fff" }}>
            <Sk w={64} h={64} r={18} />
            <Sk w="60%" h={28} />
            <Sk w="90%" h={16} />
            <Sk w="70%" h={16} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem", marginTop: "0.6rem" }}>
              <Sk h={54} r={12} />
              <Sk h={54} r={12} />
            </div>
          </div>
        </div>

        <div className="loc-grid" aria-hidden="true">
          <div className="loc-info">
            {Array.from({ length: 3 }, (_, i) => (
              <Sk key={i} h={i === 0 ? 120 : 96} r={18} />
            ))}
          </div>
          <div className="loc-map">
            <Sk className="sk-map" />
            <Sk w="70%" h={14} />
          </div>
        </div>

        <div className="loc-tips" aria-hidden="true">
          {Array.from({ length: 3 }, (_, i) => (
            <Sk key={i} h={170} r={20} />
          ))}
        </div>
      </section>
    </Loading>
  );
}
