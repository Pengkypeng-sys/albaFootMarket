"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { SessionUser } from "./roles";

/** Status login dari cookie sesi di server. Fungsi aksi mengembalikan pesan error, atau null bila berhasil. */
export function useAdminAuth() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  const reload = useCallback(async () => {
    try {
      setUser((await api<{ user: SessionUser | null }>("/api/auth/me")).user);
    } catch {
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const login = useCallback(async (username: string, password: string) => {
    try {
      const r = await api<{ user: SessionUser }>("/api/auth/login", { method: "POST", json: { username, password } });
      setUser(r.user);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Gagal masuk.";
    }
  }, []);

  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
  }, []);

  const changePassword = useCallback(async (current: string, next: string) => {
    try {
      await api("/api/auth/password", { method: "POST", json: { current, next } });
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Gagal mengganti password.";
    }
  }, []);

  return { isAuth: user !== null, ready, user, reload, login, logout, changePassword };
}
