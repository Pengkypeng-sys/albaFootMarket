"use client";

import { isBlank } from "@/lib/blank";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/** Satu baris ringkasan di jendela konfirmasi: teks bebas, atau pasangan [label, nilai]. */
export type ConfirmLine = string | [label: string, value: string];

export type ConfirmOptions = {
  title: string;
  /** Ringkasan apa yang akan berubah, supaya bisa diperiksa sekali lagi. */
  lines?: ConfirmLine[];
  /** Teks tombol; default "Ya, lanjutkan". */
  confirmLabel?: string;
  /** Tindakan yang sulit dibatalkan (hapus, batalkan): tombol merah dan peringatan. */
  danger?: boolean;
  /** Isian yang wajib dari pengguna (alasan pembatalan, password baru). Hasilnya dikembalikan oleh `ask`. */
  input?: { label: string; type?: "text" | "password"; minLength?: number; placeholder?: string };
};

type Ask = (opts: ConfirmOptions) => Promise<string | null>;

const ConfirmContext = createContext<Ask | null>(null);

/**
 * Semua tindakan yang mengubah data di dashboard lewat sini: pengguna melihat ringkasannya lalu wajib mencentang
 * "sudah memeriksa" sebelum tombol aktif. Hasil: `null` bila dibatalkan, selain itu isian (string kosong bila tanpa isian).
 */
export function useConfirm(): Ask {
  const ask = useContext(ConfirmContext);
  if (!ask) throw new Error("useConfirm di luar ConfirmProvider");
  return ask;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<{ opts: ConfirmOptions; resolve: (v: string | null) => void } | null>(null);
  const [checked, setChecked] = useState(false);
  const [value, setValue] = useState("");
  const firstRef = useRef<HTMLInputElement>(null);

  const ask = useCallback<Ask>((opts) => {
    const { promise, resolve } = Promise.withResolvers<string | null>();
    setChecked(false);
    setValue("");
    setPending({ opts, resolve });
    return promise;
  }, []);

  const close = useCallback(
    (result: string | null) => {
      pending?.resolve(result);
      setValue(""); // isian (mis. password baru) tidak tertinggal di state setelah dialog ditutup
      setPending(null);
    },
    [pending],
  );

  useEffect(() => {
    if (!pending) return;
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, close]);

  const o = pending?.opts;
  const needsInput = Boolean(o?.input);
  const inputOk = !o?.input || value.trim().length >= (o.input.minLength ?? 1);
  const ready = checked && inputOk;

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {o ? (
        <div className="rc-bg" onClick={() => close(null)} role="presentation">
          <div className="rc-wrap cf-wrap" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={o.title}>
            <form
              className="cf-card"
              onSubmit={(e) => {
                e.preventDefault();
                if (ready) close(o?.input?.type === "password" ? value : value.trim());
              }}
            >
              <h3>{o.title}</h3>
              {o.lines?.length ? (
                <div className="cf-sum">
                  {o.lines.map((l, i) =>
                    typeof l === "string" ? (
                      <p key={i}>{l}</p>
                    ) : (
                      <p key={i}>
                        <span>{l[0]}</span>
                        {isBlank(l[1]) ? <b className="mark-empty">Kosong</b> : <b>{l[1]}</b>}
                      </p>
                    ),
                  )}
                </div>
              ) : null}
              {o.danger ? <p className="cf-note">Tindakan ini tidak bisa dibatalkan dengan satu klik. Periksa dulu.</p> : null}
              {o.input ? (
                <label className="field" style={{ marginTop: "0.8rem" }}>
                  {o.input.label}
                  <input
                    ref={firstRef}
                    type={o.input.type ?? "text"}
                    value={value}
                    minLength={o.input.minLength}
                    placeholder={o.input.placeholder}
                    autoComplete="off"
                    onChange={(e) => setValue(e.target.value)}
                  />
                </label>
              ) : null}
              <label className="adm-check cf-check">
                <input ref={needsInput ? undefined : firstRef} type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                <span>Saya sudah memeriksa data di atas dan sudah benar</span>
              </label>
              <div className="rc-actions cf-actions">
                <button className={o.danger ? "btn btn-red" : "btn btn-red"} type="submit" disabled={!ready}>
                  {o.confirmLabel ?? "Ya, lanjutkan"}
                </button>
                <button className="btn" type="button" onClick={() => close(null)}>
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </ConfirmContext.Provider>
  );
}
