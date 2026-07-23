import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "@/types";
import { useDbStore } from "@/store/dbStore";

interface AuthState {
  user: User | null;
  login: (username: string, pin: string) => boolean;
  setUser: (user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      login: (username, pin) => {
        const found = useDbStore.getState().authenticate(username, pin);
        if (found) {
          set({ user: found });
          return true;
        }
        return false;
      },
      setUser: (user) => set({ user }),
      logout: () => set({ user: null }),
    }),
    { name: "eskita-auth" }
  )
);
