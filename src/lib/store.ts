import { create } from "zustand";

type Panel = "palette" | "add" | "shortcuts" | null;

/** Only one global panel is open at a time. */
export const useUi = create<{ panel: Panel; open: (p: Panel) => void }>((set) => ({
  panel: null,
  open: (panel) => set({ panel }),
}));

/** Layout choices live in cookies so the server renders them without a flash. */
export function savePreference(name: "fv_sidebar" | "fv_view", value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}
