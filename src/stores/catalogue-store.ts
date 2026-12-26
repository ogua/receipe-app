import { create } from 'zustand';

import { getDb } from '@/db/client';
import { loadCatalogueData } from '@/db/catalogue-repo';
import { buildCatalogue, type Catalogue } from '@/lib/catalogue';

type CatalogueState = {
  catalogue: Catalogue | null;
  /** Re-read recipes/ingredients from SQLite and rebuild the in-memory index. */
  reload: () => Promise<void>;
};

export const useCatalogueStore = create<CatalogueState>((set) => ({
  catalogue: null,
  reload: async () => {
    const db = await getDb();
    set({ catalogue: buildCatalogue(await loadCatalogueData(db)) });
  },
}));

/** Screens render only after bootstrap, so the catalogue is always loaded here. */
export function useCatalogue(): Catalogue {
  const catalogue = useCatalogueStore((s) => s.catalogue);
  if (!catalogue) throw new Error('Catalogue not loaded — useCatalogue() called before bootstrap finished.');
  return catalogue;
}
