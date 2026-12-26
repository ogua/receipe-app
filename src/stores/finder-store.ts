import { create } from 'zustand';

/**
 * Finder input, kept outside the screen so it survives tab switches and the
 * scan modal can add detected ingredients to it.
 */
type FinderState = {
  selectedIds: number[];
  /** Once the user has searched, results follow the selected ingredients live. */
  searched: boolean;
  /** Typed/scanned terms that matched nothing. */
  unresolved: string[];
  setSelected: (ids: number[]) => void;
  addIngredients: (ids: number[], unresolved?: string[]) => void;
  dismissUnresolved: (term: string) => void;
  search: () => void;
  clear: () => void;
};

export const useFinderStore = create<FinderState>((set, get) => ({
  selectedIds: [],
  searched: false,
  unresolved: [],
  setSelected: (ids) => set({ selectedIds: [...new Set(ids)] }),
  addIngredients: (ids, unresolved = []) =>
    set({
      selectedIds: [...new Set([...get().selectedIds, ...ids])],
      unresolved: [...new Set([...get().unresolved, ...unresolved])],
    }),
  dismissUnresolved: (term) => set({ unresolved: get().unresolved.filter((t) => t !== term) }),
  search: () => set({ searched: true }),
  clear: () => set({ selectedIds: [], searched: false, unresolved: [] }),
}));
