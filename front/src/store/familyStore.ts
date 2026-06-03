import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface FamilyState {
  accessToken: string | null
  setToken: (token: string) => void
  logout: () => void
}

export const useFamilyStore = create<FamilyState>()(
  persist(
    (set) => ({
      accessToken: null,
      setToken: (token) => set({ accessToken: token }),
      logout: () => set({ accessToken: null }),
    }),
    { name: 'family-auth' },
  ),
)
