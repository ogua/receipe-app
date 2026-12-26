import { getDb } from '@/db/client';
import { migrate } from '@/db/migrate';
import { seedIfNeeded } from '@/db/seed';
import { useCatalogueStore } from '@/stores/catalogue-store';
import { useUserStore } from '@/stores/user-store';

/** Open → migrate → seed → load catalogue and user data into the stores. */
export async function bootstrap(): Promise<void> {
  const db = await getDb();
  await migrate(db);
  await seedIfNeeded(db);
  await Promise.all([useCatalogueStore.getState().reload(), useUserStore.getState().load()]);
}
