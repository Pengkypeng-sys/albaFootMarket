import { Loading, Sk } from "@/components/Skeleton";

export default function LoginLoading() {
  return (
    <Loading label="Memuat halaman masuk…">
      <section className="wrap section" style={{ display: "grid", placeItems: "center" }}>
        <div style={{ display: "grid", gap: "0.9rem", width: "min(100%, 380px)" }} aria-hidden="true">
          <Sk w={56} h={56} r={16} />
          <Sk w="70%" h={34} />
          <Sk h={50} r={12} />
          <Sk h={50} r={12} />
          <Sk h={52} r={999} />
        </div>
      </section>
    </Loading>
  );
}
