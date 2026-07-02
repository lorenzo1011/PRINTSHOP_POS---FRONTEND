import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "../types/domain";

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  setSession: (payload: { access: string; refresh?: string; user?: User }) => void;
  setAccessToken: (access: string) => void;
  setUser: (user: User | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      setSession: ({ access, refresh, user }) =>
        set((state) => ({
          accessToken: access,
          refreshToken: refresh ?? state.refreshToken,
          user: user ?? state.user,
        })),
      setAccessToken: (access) => set({ accessToken: access }),
      setUser: (user) => set({ user }),
      clearSession: () => set({ accessToken: null, refreshToken: null, user: null }),
    }),
    { name: "printing-pos-auth" },
  ),
);
