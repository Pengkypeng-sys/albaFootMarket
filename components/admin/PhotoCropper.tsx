"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./PhotoCropper.css";

const BOX = 320; // sisi bingkai pratinjau (px CSS); hasil potong berbentuk persegi seperti kartu produk
const OUT = 1200; // sisi hasil potong; uploadProductPhoto memperkecilnya lagi

type Job = { file: File; resolve: (f: File | null) => void };

/** Dialog potong foto (geser + zoom). `crop(file)` mengembalikan file hasil potong, file asli (tanpa potong), atau null (batal). */
export function usePhotoCrop() {
  const [job, setJob] = useState<Job | null>(null);
  const crop = useCallback((file: File) => new Promise<File | null>((resolve) => setJob({ file, resolve })), []);
  const dialog = job ? (
    <Cropper
      file={job.file}
      onDone={(f) => {
        job.resolve(f);
        setJob(null);
      }}
    />
  ) : null;
  return { crop, dialog };
}

function Cropper({ file, onDone }: { file: File; onDone: (f: File | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let alive = true;
    // File yang tidak bisa dibaca diteruskan apa adanya; uploadProductPhoto yang menampilkan pesan galatnya.
    createImageBitmap(file).then((b) => (alive ? setBitmap(b) : b.close()), () => alive && done.current(file));
    return () => {
      alive = false;
    };
  }, [file]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && done.current(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Ukuran gambar saat menutupi bingkai (cover) dikali zoom; geser dibatasi agar bingkai selalu penuh.
  const geometry = useCallback(
    (z: number, o: { x: number; y: number }) => {
      if (!bitmap) return null;
      const s = (BOX / Math.min(bitmap.width, bitmap.height)) * z;
      const w = bitmap.width * s;
      const h = bitmap.height * s;
      const mx = (w - BOX) / 2;
      const my = (h - BOX) / 2;
      const x = Math.min(mx, Math.max(-mx, o.x));
      const y = Math.min(my, Math.max(-my, o.y));
      return { w, h, x: (BOX - w) / 2 + x, y: (BOX - h) / 2 + y, cx: x, cy: y };
    },
    [bitmap],
  );

  useEffect(() => {
    const g = geometry(zoom, off);
    const ctx = canvasRef.current?.getContext("2d");
    if (!g || !bitmap || !ctx) return;
    const k = (canvasRef.current?.width ?? BOX) / BOX;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, BOX * k, BOX * k);
    ctx.drawImage(bitmap, g.x * k, g.y * k, g.w * k, g.h * k);
  }, [bitmap, zoom, off, geometry]);

  const apply = async () => {
    const g = geometry(zoom, off);
    if (!g || !bitmap) return;
    const out = document.createElement("canvas");
    out.width = out.height = OUT;
    const ctx = out.getContext("2d");
    if (!ctx) return onDone(file);
    const k = OUT / BOX;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, OUT, OUT);
    ctx.drawImage(bitmap, g.x * k, g.y * k, g.w * k, g.h * k);
    const { promise, resolve } = Promise.withResolvers<Blob | null>();
    out.toBlob(resolve, "image/jpeg", 0.92);
    const blob = await promise;
    onDone(blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file);
  };

  return (
    <div className="pc-bg" role="presentation" onClick={() => onDone(null)}>
      <div className="pc-card" role="dialog" aria-modal="true" aria-label="Atur foto" onClick={(e) => e.stopPropagation()}>
        <h3>Atur foto</h3>
        <p>Geser foto dan atur zoom. Bagian di dalam kotak yang akan dipakai.</p>
        <canvas
          ref={canvasRef}
          width={BOX * 2}
          height={BOX * 2}
          className="pc-canvas"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const f = BOX / e.currentTarget.getBoundingClientRect().width;
            const g = geometry(zoom, off);
            if (g) setOff({ x: g.cx + (e.clientX - d.x) * f, y: g.cy + (e.clientY - d.y) * f });
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
        <label className="pc-zoom">
          <span>Zoom</span>
          <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom foto" />
        </label>
        <div className="pc-actions">
          <button type="button" className="btn btn-red" onClick={apply} disabled={!bitmap}>
            Potong &amp; pakai
          </button>
          <button type="button" className="btn" onClick={() => onDone(file)} disabled={!bitmap}>
            Pakai foto utuh
          </button>
          <button type="button" className="btn" onClick={() => onDone(null)}>
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}
