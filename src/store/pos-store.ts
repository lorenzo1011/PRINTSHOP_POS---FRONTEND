import { create } from "zustand";
import type { Id, Sale } from "../types/domain";

interface PosState {
  activeSale: Sale | null;
  selectedCategory: Id | "all";
  serviceSearch: string;
  successSale: Sale | null;
  setActiveSale: (sale: Sale | null) => void;
  setSelectedCategory: (category: Id | "all") => void;
  setServiceSearch: (search: string) => void;
  setSuccessSale: (sale: Sale | null) => void;
  reset: () => void;
}

export const usePosStore = create<PosState>((set) => ({
  activeSale: null,
  selectedCategory: "all",
  serviceSearch: "",
  successSale: null,
  setActiveSale: (activeSale) => set({ activeSale }),
  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
  setServiceSearch: (serviceSearch) => set({ serviceSearch }),
  setSuccessSale: (successSale) => set({ successSale }),
  reset: () => set({ activeSale: null, selectedCategory: "all", serviceSearch: "", successSale: null }),
}));
