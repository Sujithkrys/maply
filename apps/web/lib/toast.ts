"use client";
import { create } from "zustand";

/** Toasts carry an i18n key from lib/i18n/dict/backend.ts (resolved in <Toaster />), never raw server text. */
export interface Toast { id: number; key: string; vars?: Record<string, string | number>; kind: "error" | "ok" }

interface ToastState { items: Toast[]; push: (t: Omit<Toast, "id">) => void; dismiss: (id: number) => void }

let seq = 0;
export const useToasts = create<ToastState>()((set) => ({
  items: [],
  push: (t) => {
    const id = ++seq;
    // the same message twice in a row (e.g. autosave retries) shows once
    set((s) => ({ items: [...s.items.filter((x) => x.key !== t.key), { ...t, id }].slice(-3) }));
    setTimeout(() => set((s) => ({ items: s.items.filter((x) => x.id !== id) })), t.kind === "error" ? 7000 : 4000);
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
}));

export const toastError = (key: string, vars?: Toast["vars"]) => useToasts.getState().push({ key, vars, kind: "error" });
export const toastOk = (key: string, vars?: Toast["vars"]) => useToasts.getState().push({ key, vars, kind: "ok" });
