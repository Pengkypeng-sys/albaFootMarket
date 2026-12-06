import { Loading, Sk } from "@/components/Skeleton";

export default function LokasiLoading() {
  return (
    <Loading label="Memuat lokasi…">
      <section className="wrap section">
        <div className="loc">
          <div style={{ display: "grid", gap: "0.9rem", alignContent: "start" }} aria-hidden="true">
            <Sk w={160} h={44} />
            <Sk w={190} h={26} r={999} />
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
              <Sk w={90} h={44} r={999} />
              <Sk w={170} h={44} r={999} />
              <Sk w={110} h={44} r={999} />
            </div>
            <Sk w="90%" h={16} style={{ marginTop: "1rem" }} />
            <Sk w="70%" h={16} />
            <Sk w="50%" h={16} />
          </div>
          <Sk className="sk-map" />
        </div>
      </section>
    </Loading>
  );
}
