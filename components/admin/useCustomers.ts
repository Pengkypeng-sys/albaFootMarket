"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Customer } from "@/lib/customers";

/** Data pelanggan terdaftar; dimuat saat dashboard dibuka (kasir memilihnya, tab Pelanggan mengelolanya). */
export function useCustomers(enabled: boolean) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      setCustomers((await api<{ customers: Customer[] }>("/api/customers")).customers);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pelanggan.");
    }
  }, []);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  return { customers, error, reload };
}
