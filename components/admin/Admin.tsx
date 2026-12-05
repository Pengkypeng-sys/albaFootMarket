"use client";

import "./admin.css";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { categories, formatRp, type Product } from "@/data/products";
import { contact } from "@/lib/brand";
import { useCatalog } from "@/lib/catalog";
import { useAdminAuth } from "@/lib/auth";
import type { Order } from "@/lib/orders";
import { can, roleLabels, type Perm } from "@/lib/roles";
import { dayKey, LOW_STOCK, useSales, type Sale, type Stock } from "@/lib/sales";
import { AdminLogin } from "./AdminLogin";
import { Icon, type IconName } from "./icons";
import { DashboardOverview } from "./DashboardOverview";
import { Kasir, type KasirPrefill } from "./Kasir";
import { OrdersManager } from "./OrdersManager";
import { CustomersManager } from "./CustomersManager";
import { useCustomers } from "./useCustomers";
import { ProductManager } from "./ProductManager";
import { SalesView } from "./SalesView";
import { UsersManager } from "./UsersManager";
import { ActivityView } from "./ActivityView";
import { useOrders } from "./useOrders";
import { StockHistory } from "./StockHistory";
import { QrisCard } from "./Qris";
import { PasswordCard } from "./PasswordCard";
import { formatWaktu, Receipt } from "./Receipt";

type Tab = "overview" | "orders" | "pelanggan" | "products" | "kasir" | "terjual" | "stok" | "akun" | "aktivitas" | "settings";

/** `needs`: tab tampil bila peran punya salah satu izin; kosong = semua akun. */
const tabs: { id: Tab; label: string; icon: IconName; needs: Perm[] }[] = [
  { id: "overview", label: "Ringkasan", icon: "home", needs: ["sales_all"] },
  { id: "orders", label: "Pesanan", icon: "inbox", needs: ["orders"] },
  { id: "pelanggan", label: "Pelanggan", icon: "users", needs: ["customers"] },
  { id: "products", label: "Produk & Foto", icon: "image", needs: ["products"] },
  { id: "kasir", label: "Kasir", icon: "cart", needs: ["kasir"] },
  { id: "terjual", label: "Penjualan", icon: "receipt", needs: ["kasir", "sales_all"] },
  { id: "stok", label: "Stok", icon: "box", needs: ["stock"] },
  { id: "akun", label: "Akun Staf", icon: "users", needs: ["users"] },
  { id: "aktivitas", label: "Aktivitas", icon: "pulse", needs: ["activity"] },
  { id: "settings", label: "Pengaturan", icon: "gear", needs: ["users"] },
];

/** Dashboard staf: kasir + kuitansi, ringkasan, daftar terjual, stok, produk, akun. Menu mengikuti peran akun. */
export function Admin() {
  const auth = useAdminAuth();
  const { products, soldMap } = useCatalog();
  const { sales, stock, ready, stockOf, record, cancel, addPayment, setStockOf, loadSales, clearSales } = useSales();
  const priced = useMemo(() => products.filter((p) => p.price), [products]);
  const [chosenTab, setChosenTab] = useState<Tab | null>(null);
  const [salesPreset, setSalesPreset] = useState<{ status: "piutang"; n: number } | null>(null);
  const [shown, setShown] = useState<Sale | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const role = auth.user?.role;
  const allowed = useMemo(
    () => (role ? tabs.filter((t) => t.needs.length === 0 || t.needs.some((p) => can(role, p))) : []),
    [role],
  );
  const canSeeSales = role ? can(role, "kasir") || can(role, "sales_all") : false;

  useEffect(() => {
    if (canSeeSales) loadSales().catch(() => undefined);
  }, [canSeeSales, loadSales]);

  const canOrders = role ? can(role, "orders") : false;
  const ordersApi = useOrders(canOrders);
  const canCustomers = role ? can(role, "customers") : false;
  const { customers, reload: reloadCustomers } = useCustomers(canCustomers);
  const [prefill, setPrefill] = useState<KasirPrefill | null>(null);
  const clearPrefill = useCallback(() => setPrefill(null), []);

  // Tab terakhir bertahan setelah refresh (disimpan di URL hash, bisa juga dibookmark).
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (tabs.some((t) => t.id === h)) setChosenTab(h as Tab);
  }, []);
  const setTab = useCallback((t: Tab) => {
    setChosenTab(t);
    window.history.replaceState(null, "", `#${t}`);
  }, []);

  // Jumlah pesanan baru tampil di judul tab browser, terlihat walau dashboard ada di tab lain.
  useEffect(() => {
    if (!canOrders) return;
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = ordersApi.newCount > 0 ? `(${ordersApi.newCount}) ${base}` : base;
    return () => {
      document.title = base;
    };
  }, [canOrders, ordersApi.newCount]);

  const user = auth.user;
  if (!auth.ready || !ready) return <p className="fine">Memuat…</p>;
  if (!user || !role) return <AdminLogin onSuccess={auth.reload} />;

  // Halaman awal sesuai pekerjaan: pemilik ke Ringkasan, kasir/sales ke Kasir, produksi ke Stok.
  const home: Tab = can(role, "sales_all") ? "overview" : can(role, "kasir") ? "kasir" : can(role, "stock") ? "stok" : "orders";
  const currentTab = allowed.find((t) => t.id === (chosenTab ?? home)) ?? allowed.find((t) => t.id === home) ?? allowed[0];
  const tab = currentTab.id;
  const todayDateStr = new Date().toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="adm-layout adm-shell">
      {/* Sidebar Navigasi di Sebelah Kiri */}
      <aside className={`adm-sidebar ${mobileNavOpen ? "adm-sidebar-open" : ""}`} aria-label="Menu Dashboard">
        <div className="adm-sidebar-brand">
          <div className="adm-brand-avatar" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element -- logo statis kecil */}
            <img src="/logo-mark.png" alt="" width={30} height={30} />
          </div>
          <div className="adm-brand-meta">
            <h2 className="adm-brand-title">{contact.name}</h2>
            <div className="adm-user-info">
              <span className="adm-user-dot" />
              <span>{user.name === roleLabels[role] ? user.name : `${user.name} · ${roleLabels[role]}`}</span>
            </div>
          </div>
          <button type="button" className="adm-sidebar-close" onClick={() => setMobileNavOpen(false)} aria-label="Tutup menu">
            <Icon name="close" size={18} />
          </button>
        </div>

        <nav className="adm-sidebar-nav">
          {allowed.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`adm-side-btn ${tab === t.id ? "adm-side-btn-active" : ""}`}
              onClick={() => {
                setSalesPreset(null);
                setTab(t.id);
                setMobileNavOpen(false);
              }}
            >
              <span className="adm-side-icon">
                <Icon name={t.icon} size={20} />
              </span>
              <span className="adm-side-label">{t.label}</span>
              {t.id === "orders" && ordersApi.newCount > 0 ? (
                <span className="adm-side-badge" data-alert="true">
                  {ordersApi.newCount}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="adm-sidebar-footer">
          <Link href="/" target="_blank" className="adm-side-foot-link" title="Buka website toko dalam tab baru">
            <Icon name="external" size={18} />
            <span>Buka website toko</span>
          </Link>
          <button
            type="button"
            className="adm-side-logout"
            onClick={() => {
              clearSales();
              void auth.logout();
            }}
            title="Keluar dari sesi dashboard"
          >
            <Icon name="logout" size={18} />
            <span>Keluar akun</span>
          </button>
        </div>
      </aside>

      {/* Backdrop untuk Mobile drawer */}
      {mobileNavOpen && (
        <div
          className="adm-sidebar-backdrop"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Konten Utama di Sebelah Kanan */}
      <main className="adm-main-content">
        <header className="adm-content-header">
          <div className="adm-header-left">
            <button type="button" className="adm-mobile-hamburger" onClick={() => setMobileNavOpen(true)} aria-label="Buka menu navigasi">
              <Icon name="menu" size={22} />
            </button>
            <h1 className="adm-header-title">{currentTab.label}</h1>
          </div>
          <div className="adm-header-right">
            <div className="adm-header-date">
              <Icon name="calendar" size={15} />
              <span>{todayDateStr}</span>
            </div>
          </div>
        </header>

        <div className="adm-tab-panel">
          {tab === "overview" ? (
            <DashboardOverview
              sales={sales}
              newOrders={canOrders ? ordersApi.newCount : null}
              onOpenReceipt={setShown}
              onSwitchTab={(target, opts) => {
                setSalesPreset(opts?.status ? { status: opts.status, n: Date.now() } : null);
                setTab(target as Tab);
              }}
            />
          ) : null}

          {tab === "products" ? <ProductManager /> : null}

          {tab === "orders" ? (
            <OrdersManager
              orders={ordersApi.orders}
              error={ordersApi.error}
              onPatch={ordersApi.patch}
              onCreate={ordersApi.create}
              onReload={ordersApi.reload}
              onProcess={(o: Order) => {
                setPrefill({ order: o, nonce: Date.now() });
                setTab("kasir");
                if (o.status === "baru") void ordersApi.patch(o.id, { status: "diproses" }).catch(() => undefined);
              }}
            />
          ) : null}

          {tab === "kasir" ? (
            <Kasir
              priced={priced}
              stockOf={stockOf}
              onSave={async (s) => {
                setShown(await record(s));
                if (s.customerId) void reloadCustomers();
                if (s.orderId) await ordersApi.reload();
              }}
              canWholesale={Boolean(role && can(role, "wholesale"))}
              canDiscount={Boolean(role && can(role, "discount"))}
              canCredit={Boolean(role && can(role, "credit"))}
              customers={customers}
              prefill={prefill}
              onPrefillDone={clearPrefill}
            />
          ) : null}

          {tab === "terjual" ? (
            <SalesView
              key={salesPreset?.n ?? 0}
              initialStatus={salesPreset?.status}
              sales={sales}
              onOpen={setShown}
              canCancel={can(role, "sales_cancel")}
              canPay={can(role, "kasir")}
              canSeeProfit={can(role, "costs")}
              onCancel={async (id, reason) => {
                await cancel(id, reason);
                await ordersApi.reload();
              }}
              onPay={addPayment}
              who={user.name}
            />
          ) : null}

          {tab === "stok" ? (
            <Stok
              priced={priced}
              stockOf={stockOf}
              hasOverride={(slug) => slug in stock}
              soldBy={soldMap}
              onSet={(slug, qty) => void setStockOf(slug, qty).catch((e: Error) => alert(e.message))}
            />
          ) : null}

          {tab === "akun" ? <UsersManager selfId={user.id} /> : null}

          {tab === "pelanggan" ? (
            <CustomersManager
              customers={customers}
              onChanged={reloadCustomers}
              canType={Boolean(role && can(role, "wholesale"))}
              canDiscount={Boolean(role && can(role, "discount"))}
              canDelete={Boolean(role && can(role, "sales_all"))}
            />
          ) : null}

          {tab === "aktivitas" ? <ActivityView /> : null}

          {tab === "settings" ? (
            <SettingsView auth={auth} sales={sales} orders={ordersApi.orders} stock={stock} canBackup={can(role, "sales_all")} />
          ) : null}
        </div>
      </main>

      {/* Pop-up Kuitansi */}
      {shown ? <Receipt sale={shown} onClose={() => setShown(null)} /> : null}
    </div>
  );
}

/* ---------- 3. KELOLA STOK ---------- */
function Stok({
  priced,
  stockOf,
  hasOverride,
  soldBy,
  onSet,
}: {
  priced: Product[];
  stockOf: (slug: string) => number | undefined;
  hasOverride: (slug: string) => boolean;
  soldBy: Record<string, number>;
  onSet: (slug: string, qty: number | null) => void;
}) {
  const [search, setSearch] = useState("");
  const [history, setHistory] = useState<string | null>(null);
  const [activeCat, setActiveCat] = useState("semua");
  const [view, setView] = useState<"semua" | "menipis" | "belum">("semua");

  const filteredPriced = useMemo(() => {
    return priced.filter((p) => {
      const matchCat = activeCat === "semua" || p.category === activeCat;
      const matchQuery =
        !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.summary.toLowerCase().includes(search.toLowerCase());
      const n = stockOf(p.slug);
      const matchView = view === "semua" || (view === "menipis" ? n !== undefined && n <= LOW_STOCK : n === undefined);
      return matchCat && matchQuery && matchView;
    });
  }, [priced, activeCat, search, view, stockOf]);

  const low = priced.filter((p) => (stockOf(p.slug) ?? Infinity) <= LOW_STOCK);
  const untracked = priced.filter((p) => stockOf(p.slug) === undefined);

  return (
    <div className="adm-stok">

      <div className="adm-pos-filter-bar">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari produk"
          className="adm-pos-search"
        />
        <div className="adm-pos-chips">
          <button
            type="button"
            className="chip"
            data-on={activeCat === "semua"}
            onClick={() => setActiveCat("semua")}
          >
            Semua
          </button>
          {categories
            .filter((c) => c.id !== "semua")
            .map((c) => (
              <button
                key={c.id}
                type="button"
                className="chip"
                data-on={activeCat === c.id}
                onClick={() => setActiveCat(c.id)}
              >
                {c.label}
              </button>
            ))}
        </div>
      </div>

      <div className="adm-pos-chips adm-chips-wrap" style={{ margin: "0 0 0.8rem" }} role="group" aria-label="Tampilkan stok">
        {(
          [
            ["semua", `Semua (${priced.length})`],
            ["menipis", `Menipis atau habis (${low.length})`],
            ["belum", `Belum diatur (${untracked.length})`],
          ] as const
        ).map(([v, text]) => (
          <button key={v} type="button" className="chip" data-on={view === v} onClick={() => setView(v)}>
            {text}
          </button>
        ))}
      </div>

      <ul className="adm-list">
        {filteredPriced.map((p) => {
          const has = hasOverride(p.slug);
          const n = stockOf(p.slug);
          return (
            <li key={p.slug} data-cat={p.category} className="adm-row">
              <span>
                <strong>{p.name}</strong>
                <small>
                  {p.pack ? `${p.pack} · ` : ""}
                  terjual {soldBy[p.slug] ?? 0}
                </small>
              </span>
              <span className="adm-stk" data-low={n !== undefined && n <= LOW_STOCK}>
                <button
                  type="button"
                  aria-label={`Kurangi stok ${p.name}`}
                  disabled={n === undefined}
                  onClick={() => onSet(p.slug, Math.max(0, (n ?? 0) - 1))}
                >
                  −
                </button>
                <StockField
                  value={n}
                  label={`Stok ${p.name}`}
                  onCommit={(q) => onSet(p.slug, q)}
                />
                <button
                  type="button"
                  aria-label={`Tambah stok ${p.name}`}
                  onClick={() => onSet(p.slug, (n ?? 0) + 1)}
                >
                  +
                </button>
                {has && (
                  <button
                    className="link-btn"
                    type="button"
                    onClick={() => onSet(p.slug, null)}
                    title="Hapus angka stok (tidak dilacak)"
                  >
                    Lepas
                  </button>
                )}
              </span>
              <button className="link-btn" type="button" onClick={() => setHistory(p.slug)} title="Lihat siapa yang mengubah stok produk ini">
                Riwayat
              </button>
            </li>
          );
        })}
      </ul>
      <button className="link-btn" type="button" style={{ justifySelf: "start" }} onClick={() => setHistory("")}>
        Riwayat semua perubahan stok
      </button>
      {history !== null ? <StockHistory slug={history} onClose={() => setHistory(null)} /> : null}
    </div>
  );
}

/** Kolom stok yang menyimpan saat selesai diketik, agar riwayat tidak penuh perubahan setengah jadi. */
function StockField({ value, label, onCommit }: { value: number | undefined; label: string; onCommit: (qty: number | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const qty = draft === "" ? null : Number(draft);
    setDraft(null);
    if (qty !== (value ?? null)) onCommit(qty);
  };
  return (
    <input
      inputMode="numeric"
      aria-label={label}
      placeholder="—"
      value={draft ?? value ?? ""}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}

/* ---------- 4. PENGATURAN TOKO ---------- */
function SettingsView({
  auth,
  sales,
  orders,
  stock,
  canBackup,
}: {
  auth: { user: { id: number } | null; changePassword: (current: string, next: string) => Promise<string | null> };
  sales: Sale[];
  orders: Order[];
  stock: Stock;
  canBackup: boolean;
}) {
  const backupData = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      store: contact.name,
      company: contact.company,
      totalSales: sales.length,
      sales,
      orders,
      stock,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: `backup-alba-market-${dayKey(new Date())}.json`,
    });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="adm-settings-container">
      {auth.user ? <PasswordCard selfId={auth.user.id} changeOwn={auth.changePassword} /> : null}

      <QrisCard />

      {canBackup ? (
        <div className="dash-card">
          <h3>Cadangan data</h3>
          <div style={{ marginTop: "1rem" }}>
            <button type="button" className="btn" onClick={backupData}>
              <Icon name="download" size={16} />
              Unduh backup ({sales.length} transaksi)
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
