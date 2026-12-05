"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Order } from "@/lib/orders";

const POLL_MS = 30_000;

/** Pesanan masuk dari website. Dimuat saat dashboard dibuka dan diperbarui tiap 30 detik selama tab terlihat. */
export function useOrders(enabled: boolean) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      setOrders((await api<{ orders: Order[] }>("/api/orders")).orders);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pesanan.");
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void reload();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [enabled, reload]);

  const patch = useCallback(async (id: string, body: Partial<Pick<Order, "status" | "deposit" | "pickupDate" | "note">>) => {
    const { order } = await api<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}`, { method: "PATCH", json: body });
    setOrders((list) => list.map((o) => (o.id === id ? order : o)));
    return order;
  }, []);

  const create = useCallback(async (body: Record<string, unknown>) => {
    const { order } = await api<{ order: Order }>("/api/orders", { method: "POST", json: body });
    setOrders((list) => (list.some((o) => o.id === order.id) ? list : [order, ...list]));
    return order;
  }, []);

  return { orders, error, reload, patch, create, newCount: orders.filter((o) => o.status === "baru").length };
}
