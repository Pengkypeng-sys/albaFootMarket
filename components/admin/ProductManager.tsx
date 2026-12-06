"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { categories, formatRp, thumb, type CategoryId, type Product, type Shot } from "@/data/products";
import { contact } from "@/lib/brand";
import { useCatalog } from "@/lib/catalog";
import { api } from "@/lib/api";
import { uploadProductPhoto } from "@/lib/photos";
import { LOW_STOCK, useSales } from "@/lib/sales";
import { ChartCard, DonutLegend, HBars, Kpi } from "./Charts";
import { useConfirm, type ConfirmLine } from "./Confirm";
import { Icon } from "./icons";
import { usePhotoCrop } from "./PhotoCropper";

const CAT_COLORS = ["#d90700", "#1d6b82", "#167a3c", "#e0a100", "#a95d00", "#c9bdab"];

const presetPhotos = [
  { label: "Sambosa", src: "/products/sambosa-frozen.jpg" },
  { label: "Kebab", src: "/products/kebab.jpg" },
  { label: "Roti Canai", src: "/products/roti-canai.jpg" },
  { label: "Kulit Sambosa", src: "/products/kulit-sambosa.jpg" },
  { label: "Onde-Onde", src: "/products/onde-onde.jpg" },
  { label: "Kurma", src: "/products/kurma.jpg" },
  { label: "Aneka Bumbu", src: "/products/bumbu-masak.jpg" },
  { label: "Camilan", src: "/products/camilan.jpg" },
  { label: "Minuman", src: "/products/minuman.svg" },
];

/** Ringkasan perubahan produk untuk konfirmasi: baris yang berubah (produk lama) atau semua isian penting (produk baru). */
function changeLines(
  before: Product | null,
  after: Product,
  extra: { stockBefore?: number; stockAfter?: number; costBefore: number | null; costAfter: number | null; showCost: boolean },
): ConfirmLine[] {
  const rp = (n?: number) => (n ? formatRp(n) : "belum ada");
  const n = (v?: number) => (v === undefined ? "belum diatur" : String(v));
  const rows: [string, string, string][] = [
    ["Nama", before?.name ?? "-", after.name],
    ["Kategori", categories.find((c) => c.id === before?.category)?.label ?? "-", categories.find((c) => c.id === after.category)?.label ?? "-"],
    ["Rasa", before?.flavor || "-", after.flavor || "-"],
    ["Kelompok kartu", before?.family || "-", after.family || "-"],
    ["Isi / ukuran", before?.pack || before?.packSize || "-", after.pack || "-"],
    ["Harga", rp(before?.price), rp(after.price)],
    ["Harga grosir", rp(before?.wholesalePrice), rp(after.wholesalePrice)],
    ["Minimal grosir", before?.wholesaleMin ? `${before.wholesaleMin} pack` : "-", after.wholesaleMin ? `${after.wholesaleMin} pack` : "-"],
    ["Stok", n(extra.stockBefore), n(extra.stockAfter)],
    ["Produk unggulan", before?.featured ? "ya" : "tidak", after.featured ? "ya" : "tidak"],
    ["Foto utama", before?.image ?? "-", after.image],
    ["Foto tambahan", `${before?.more?.length ?? 0} foto`, `${after.more?.length ?? 0} foto`],
    ["Keterangan", before?.summary || "-", after.summary || "-"],
  ];
  if (extra.showCost) rows.push(["Modal per pack", rp(extra.costBefore ?? undefined), rp(extra.costAfter ?? undefined)]);
  if (!before) {
    return rows
      .filter(([label, , to]) => to !== "-" && to !== "belum ada" && to !== "belum diatur" && !(label === "Foto tambahan" && to === "0 foto") && !(label === "Produk unggulan" && to === "tidak"))
      .map(([label, , to]) => [label, label === "Foto utama" ? "foto dipilih" : to] as [string, string]);
  }
  const changed = rows
    .filter(([, from, to]) => from !== to)
    .map(([label, from, to]) => [label, label === "Foto utama" ? "diganti" : `${from} → ${to}`] as [string, string]);
  return changed.length ? changed : ["Tidak ada isian yang berbeda dari sebelumnya."];
}

/** Sama dengan batas di server (`/api/products`): satu foto utama + 7 foto tambahan. */
const MAX_MORE = 7;

export function ProductManager() {
  const { products, saveProduct, deleteProduct } = useCatalog();
  const { stockOf } = useSales();
  const ask = useConfirm();
  const [search, setSearch] = useState("");
  const [activeCat, setActiveCat] = useState<CategoryId | "semua">("semua");
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const moreInputRef = useRef<HTMLInputElement | null>(null);
  const { crop, dialog: cropDialog } = usePhotoCrop();

  // Form state
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState<CategoryId>("sambosa");
  const [formFlavor, setFormFlavor] = useState("");
  const [formFamily, setFormFamily] = useState("");
  const [formPack, setFormPack] = useState("");
  const [formPrice, setFormPrice] = useState<number | "">("");
  const [formWholesale, setFormWholesale] = useState<number | "">("");
  const [formWholesaleMin, setFormWholesaleMin] = useState<number | "">("");
  const [formStock, setFormStock] = useState<number | "">("");
  // Modal per pack: privat (bukan bagian katalog publik), disimpan lewat /api/costs.
  const [costs, setCosts] = useState<Record<string, number>>({});
  const [formCost, setFormCost] = useState<number | "">("");
  const [formSummary, setFormSummary] = useState("");
  const [formImage, setFormImage] = useState("");
  const [formFeatured, setFormFeatured] = useState(false);
  const [formMore, setFormMore] = useState<Shot[]>([]);

  useEffect(() => {
    api<{ costs: Record<string, number> }>("/api/costs")
      .then((r) => setCosts(r.costs))
      .catch(() => undefined);
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = activeCat === "semua" || p.category === activeCat;
      const q = search.toLowerCase();
      const matchSearch =
        !search ||
        p.name.toLowerCase().includes(q) ||
        (p.flavor && p.flavor.toLowerCase().includes(q)) ||
        p.summary.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, activeCat, search]);

  const openEdit = (p: Product) => {
    setIsNew(false);
    setEditingProduct(p);
    setFormName(p.name);
    setFormCategory(p.category);
    setFormFlavor(p.flavor || "");
    setFormFamily(p.family || "");
    setFormPack(p.pack || p.packSize || "");
    setFormPrice(p.price || "");
    setFormWholesale(p.wholesalePrice || "");
    setFormWholesaleMin(p.wholesaleMin || "");
    setFormCost(costs[p.slug] ?? "");
    setFormStock(stockOf(p.slug) ?? "");
    setFormSummary(p.summary || "");
    setFormImage(p.image || "/products/sambosa-frozen.jpg");
    setFormFeatured(Boolean(p.featured));
    setFormMore(p.more ?? []);
  };

  const openNew = () => {
    setIsNew(true);
    setEditingProduct(null);
    setFormName("");
    setFormCategory("sambosa");
    setFormFlavor("");
    setFormFamily("");
    setFormPack("Isi 10");
    setFormPrice(35000);
    setFormWholesale("");
    setFormWholesaleMin("");
    setFormCost("");
    setFormStock("");
    setFormSummary(`Produk berkualitas dari ${contact.name}.`);
    setFormImage("/products/sambosa-frozen.jpg");
    setFormFeatured(false);
    setFormMore([]);
  };

  const closeForm = () => {
    setEditingProduct(null);
    setIsNew(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const picked = await crop(file);
    if (!picked) return;
    setUploading(true);
    try {
      setFormImage(await uploadProductPhoto(picked));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal mengunggah foto. Pastikan file berupa gambar (JPG/PNG/WEBP).");
    } finally {
      setUploading(false);
    }
  };

  const handleMoreUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])].slice(0, MAX_MORE - formMore.length);
    e.target.value = "";
    if (files.length === 0) return;

    setUploading(true);
    try {
      const added: Shot[] = [];
      for (const file of files) {
        const picked = await crop(file);
        if (picked) added.push({ src: await uploadProductPhoto(picked), alt: formName.trim() || "Foto produk" });
      }
      setFormMore((m) => [...m, ...added]);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal mengunggah foto.");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert("Nama produk tidak boleh kosong.");
      return;
    }

    const base =
      formName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") || `produk-${Date.now()}`;
    let slug = isNew ? base : editingProduct!.slug;
    if (isNew) {
      // Slug harus unik: slug kembar akan menimpa produk lain.
      for (let n = 2; products.some((p) => p.slug === slug); n++) slug = `${base}-${n}`;
    }
    const stock = typeof formStock === "number" ? Math.max(0, Math.floor(formStock)) : undefined;

    const updated: Product = {
      ...(editingProduct || {}),
      slug,
      name: formName.trim(),
      category: formCategory,
      flavor: formFlavor.trim() || undefined,
      family: formFamily.trim() || undefined,
      pack: formPack.trim() || undefined,
      price: typeof formPrice === "number" ? formPrice : undefined,
      wholesalePrice: typeof formWholesale === "number" ? formWholesale : undefined,
      wholesaleMin: typeof formWholesaleMin === "number" ? formWholesaleMin : undefined,
      stock,
      summary: formSummary.trim(),
      keywords: `${formName} ${formFlavor} ${formCategory}`.toLowerCase(),
      image: formImage,
      imageAlt: formName.trim(),
      more: formMore.length ? formMore : undefined,
      featured: formFeatured,
    };

    const costAfter = typeof formCost === "number" ? formCost : null;
    const picked = await ask({
      title: isNew ? "Tambah produk baru?" : `Simpan perubahan "${updated.name}"?`,
      lines: changeLines(isNew ? null : editingProduct, updated, {
        stockBefore: isNew ? undefined : stockOf(slug),
        stockAfter: stock,
        costBefore: costs[slug] ?? null,
        costAfter,
        showCost: formCost !== "" || slug in costs,
      }),
      confirmLabel: isNew ? "Tambah produk" : "Simpan produk",
    });
    if (picked === null) return;

    setSaving(true);
    try {
      await saveProduct(updated, { isNew, stock: stock ?? null });
      const cost = typeof formCost === "number" ? formCost : null;
      if (cost !== (costs[slug] ?? null)) {
        await api(`/api/costs/${slug}`, { method: "PUT", json: { cost } });
        setCosts((c) => {
          const next = { ...c };
          if (cost === null) delete next[slug];
          else next[slug] = cost;
          return next;
        });
      }
      closeForm();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menyimpan produk.");
    } finally {
      setSaving(false);
    }
  };

  const priced = useMemo(() => products.filter((p) => p.price), [products]);
  const avgPrice = priced.length ? Math.round(priced.reduce((s, p) => s + (p.price ?? 0), 0) / priced.length) : 0;
  const catSlices = useMemo(
    () =>
      categories
        .filter((c) => c.id !== "semua")
        .map((c, i) => ({
          label: c.label,
          value: products.filter((p) => p.category === c.id).length,
          color: CAT_COLORS[i % CAT_COLORS.length],
        }))
        .filter((s) => s.value > 0),
    [products],
  );
  const topPriced = useMemo(
    () =>
      [...priced]
        .sort((a, b) => (b.price ?? 0) - (a.price ?? 0))
        .slice(0, 6)
        .map((p) => ({ label: p.name, value: p.price ?? 0, display: formatRp(p.price ?? 0) })),
    [priced],
  );
  const stockSegments = useMemo(() => {
    let out = 0;
    let low = 0;
    let ok = 0;
    let untracked = 0;
    for (const p of products) {
      const q = stockOf(p.slug);
      if (q === undefined) untracked++;
      else if (q <= 0) out++;
      else if (q <= LOW_STOCK) low++;
      else ok++;
    }
    return [
      { label: "Aman", n: ok, color: "#167a3c" },
      { label: "Menipis", n: low, color: "#e0a100" },
      { label: "Habis", n: out, color: "#d90700" },
      { label: "Tak dilacak", n: untracked, color: "#c9bdab" },
    ];
  }, [products, stockOf]);

  return (
    <div className="pm-container">
      <div className="dv-tab">
        <div className="dv-strip">
          <Kpi label="Jumlah produk" value={String(products.length)} sub={`${catSlices.length} kategori`} color="#1d6b82" />
          <Kpi label="Produk berharga" value={String(priced.length)} sub="Tampil dengan harga" color="#167a3c" />
          <Kpi label="Rata-rata harga" value={avgPrice ? formatRp(avgPrice) : "–"} sub="Per kemasan" color="#d90700" />
          <Kpi
            label="Belum ada harga"
            value={String(products.length - priced.length)}
            sub={products.length - priced.length ? "Perlu dilengkapi" : "Semua sudah berharga"}
            color="#a95d00"
          />
        </div>
        <div className="dv-two">
          <ChartCard title="Produk per kategori" hint="Jumlah produk di tiap kategori">
            {products.length ? (
              <DonutLegend slices={catSlices} center={String(products.length)} sub="produk" />
            ) : (
              <p className="adm-empty">Belum ada produk.</p>
            )}
          </ChartCard>
          <ChartCard title="Harga tertinggi" hint="6 produk dengan harga per kemasan tertinggi">
            {topPriced.length ? (
              <HBars items={topPriced} color="#d90700" />
            ) : (
              <p className="adm-empty">Belum ada produk yang diberi harga.</p>
            )}
          </ChartCard>
        </div>
        <ChartCard title="Kesehatan stok" hint={`Menipis = sisa ${LOW_STOCK} atau kurang`}>
          {products.length ? (
            <>
              <div className="dv-stack" role="img" aria-label="Komposisi stok">
                {stockSegments.map((s) => (s.n > 0 ? <i key={s.label} style={{ flexGrow: s.n, background: s.color }} /> : null))}
              </div>
              <ul className="dv-stock-legend">
                {stockSegments.map((s) => (
                  <li key={s.label}>
                    <i style={{ background: s.color }} />
                    {s.label} <b>{s.n}</b>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="adm-empty">Belum ada produk.</p>
          )}
        </ChartCard>
      </div>
      {/* Header Manajemen Produk */}
      <div className="pm-head">
        <h3>{products.length} produk</h3>
        <button type="button" className="btn btn-red btn-sm" onClick={openNew}>
          <Icon name="plus" size={15} />
          Produk baru
        </button>
      </div>

      {/* Filter Kategori & Pencarian */}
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
            Semua ({products.length})
          </button>
          {categories
            .filter((c) => c.id !== "semua")
            .map((c) => {
              const count = products.filter((p) => p.category === c.id).length;
              return (
                <button
                  key={c.id}
                  type="button"
                  className="chip"
                  data-on={activeCat === c.id}
                  onClick={() => setActiveCat(c.id)}
                >
                  {c.label} ({count})
                </button>
              );
            })}
        </div>
      </div>

      {/* Grid Kartu Produk untuk Dikelola */}
      <div className="pm-grid">
        {filteredProducts.map((p) => (
          <div key={p.slug} className="pm-card">
            <div className="pm-card-thumb-wrap" onClick={() => openEdit(p)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumb(p.image, 320)} alt={p.name} className="pm-card-img" />
              <span className="pm-photo-badge">Ganti foto</span>
            </div>

            <div className="pm-card-content">
              <div className="pm-card-meta">
                <span className="pm-tag">{p.category}</span>
                {p.featured && <span className="pm-tag-feat">★ Unggulan</span>}
              </div>
              <h4 className="pm-card-name">{p.name}</h4>
              <p className="pm-card-pack">{p.pack || "Pack"} · {p.flavor ? `Rasa ${p.flavor}` : "Original"}</p>
              <div className="pm-card-price-row">
                <strong className="pm-card-price">
                  {p.price ? formatRp(p.price) : "Tanya via WA"}
                </strong>
                <span className="pm-card-stock">{stockOf(p.slug) === undefined ? "Stok: belum diatur" : `Stok: ${stockOf(p.slug)}`}</span>
              </div>
            </div>

            <div className="pm-card-actions">
              <button
                type="button"
                className="btn btn-sm pm-edit-btn"
                onClick={() => openEdit(p)}
              >
                Edit &amp; ganti foto
              </button>
              <button
                type="button"
                className="link-btn pm-del-btn"
                onClick={async () => {
                  const picked = await ask({
                    title: `Hapus produk "${p.name}"?`,
                    lines: [["Produk", p.name], ["Harga", p.price ? formatRp(p.price) : "belum ada"], "Produk hilang dari katalog website. Transaksi lama tetap tersimpan."],
                    confirmLabel: "Hapus produk",
                    danger: true,
                  });
                  if (picked === null) return;
                  try {
                    await deleteProduct(p.slug);
                  } catch (err) {
                    alert(err instanceof Error ? err.message : "Gagal menghapus produk.");
                  }
                }}
              >
                Hapus
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* MODAL FORM EDIT / TAMBAH PRODUK */}
      {(editingProduct || isNew) && (
        <div className="vmodal-backdrop" onClick={closeForm}>
          <div className="vmodal-card pm-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="vmodal-header">
              <div className="vmodal-title-wrap">
                <span className="vmodal-tag">{isNew ? "Produk Baru" : "Edit Produk"}</span>
                <h3>{isNew ? "Tambah Produk Baru" : `Edit ${editingProduct?.name}`}</h3>
              </div>
              <button type="button" className="vmodal-close-btn" onClick={closeForm}>
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="pm-form">
              {/* Bagian 1: Manajemen Foto */}
              <div className="pm-photo-section">
                <label className="field-label">Foto</label>
                <div className="pm-photo-uploader">
                  <div className="pm-photo-preview">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(formImage, 400)} alt="Preview Foto" />
                    {uploading && <div className="pm-photo-loading">Mengunggah...</div>}
                  </div>

                  <div className="pm-photo-controls">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      onChange={handleFileUpload}
                      style={{ display: "none" }}
                    />
                    <button
                      type="button"
                      className="btn btn-red btn-sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                    >
                      <Icon name="upload" size={16} />
                      Unggah foto
                    </button>

                    <label className="field">
                      <span>Atau tautan gambar (hanya dari images.unsplash.com)</span>
                      <input
                        type="url"
                        value={formImage.startsWith("https://") ? formImage : ""}
                        onChange={(e) => setFormImage(e.target.value)}
                        placeholder="https://..."
                      />
                    </label>

                    <div className="pm-preset-row">
                      <small>Foto bawaan</small>
                      <div className="pm-preset-chips">
                        {presetPhotos.map((pr) => (
                          <button
                            key={pr.label}
                            type="button"
                            className="pm-preset-chip"
                            onClick={() => setFormImage(pr.src)}
                          >
                            {pr.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pm-more">
                  <label className="field-label">
                    Foto tambahan ({formMore.length}/{MAX_MORE})
                  </label>
                  <div className="pm-more-grid">
                    {formMore.map((s, n) => (
                      <div key={s.src} className="pm-more-item">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.src} alt="" />
                        <div className="pm-more-actions">
                          <button
                            type="button"
                            title="Jadikan foto utama"
                            onClick={() => {
                              setFormMore((m) => m.map((x, i) => (i === n ? { src: formImage, alt: x.alt } : x)));
                              setFormImage(s.src);
                            }}
                          >
                            ★
                          </button>
                          <button type="button" title="Hapus foto" onClick={() => setFormMore((m) => m.filter((_, i) => i !== n))}>
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                    {formMore.length < MAX_MORE ? (
                      <button type="button" className="pm-more-add" onClick={() => moreInputRef.current?.click()} disabled={uploading}>
                        + Tambah foto
                      </button>
                    ) : null}
                  </div>
                  <input type="file" ref={moreInputRef} accept="image/*" multiple onChange={handleMoreUpload} style={{ display: "none" }} />
                </div>
              </div>

              {/* Bagian 2: Informasi Detail Produk */}
              <div className="pm-fields-grid">
                <label className="field">
                  <span>Nama *</span>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Sambosa Ayam"
                    required
                  />
                </label>

                <label className="field">
                  <span>Kategori</span>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as CategoryId)}
                    className="pm-select"
                  >
                    {categories
                      .filter((c) => c.id !== "semua")
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="field">
                  <span>Rasa</span>
                  <input
                    type="text"
                    value={formFlavor}
                    onChange={(e) => setFormFlavor(e.target.value)}
                    placeholder="Ayam"
                  />
                </label>

                <label className="field">
                  <span>Nama kelompok kartu (opsional)</span>
                  <input
                    type="text"
                    value={formFamily}
                    onChange={(e) => setFormFamily(e.target.value)}
                    placeholder="Tortilla"
                    list="pm-family-list"
                  />
                  <datalist id="pm-family-list">
                    {[...new Set(products.flatMap((p) => (p.family ? [p.family] : [])))].map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                  <small>Produk satu kategori dengan nama kelompok yang sama tampil satu kartu &quot;Pilih Rasa&quot; (mis. Tortilla 16/19/22/25 cm).</small>
                </label>

                <label className="field">
                  <span>Kemasan</span>
                  <input
                    type="text"
                    value={formPack}
                    onChange={(e) => setFormPack(e.target.value)}
                    placeholder="Isi 10"
                  />
                </label>

                <label className="field">
                  <span>Harga (Rp) *</span>
                  <input
                    type="number"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value ? Number(e.target.value) : "")}
                    placeholder="40000"
                    required
                  />
                </label>

                <label className="field">
                  <span>Harga grosir (Rp)</span>
                  <input
                    type="number"
                    min={1}
                    value={formWholesale}
                    onChange={(e) => setFormWholesale(e.target.value ? Number(e.target.value) : "")}
                    placeholder="Kosong = tidak ada"
                  />
                </label>

                <label className="field">
                  <span>Minimal grosir (pack)</span>
                  <input
                    type="number"
                    min={1}
                    value={formWholesaleMin}
                    onChange={(e) => setFormWholesaleMin(e.target.value ? Number(e.target.value) : "")}
                    placeholder="Kosong = dari 1 pack"
                  />
                </label>

                <label className="field">
                  <span>Stok (pack)</span>
                  <input
                    type="number"
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value === "" ? "" : Number(e.target.value))}
                    min={0}
                    placeholder="Belum diatur"
                  />
                </label>

                <label className="field">
                  <span>Modal per pack (Rp)</span>
                  <input
                    type="number"
                    min={0}
                    value={formCost}
                    onChange={(e) => setFormCost(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="Hanya terlihat pemilik"
                  />
                  {typeof formCost === "number" && typeof formPrice === "number" ? (
                    <small>Laba kotor {formatRp(formPrice - formCost)} per pack</small>
                  ) : null}
                </label>
              </div>

              <label className="field">
                <span>Deskripsi</span>
                <textarea
                  rows={2}
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  placeholder="Keterangan singkat produk"
                />
              </label>

              <label className="pm-checkbox-label">
                <input
                  type="checkbox"
                  checked={formFeatured}
                  onChange={(e) => setFormFeatured(e.target.checked)}
                />
                <span>Tampilkan di beranda sebagai unggulan</span>
              </label>

              <div className="pm-form-actions">
                <button type="submit" className="btn btn-red btn-block" disabled={saving || uploading}>
                  {saving ? "Menyimpan…" : "Simpan perubahan produk"}
                </button>
                <button type="button" className="btn btn-block" onClick={closeForm}>
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {cropDialog}
    </div>
  );
}
