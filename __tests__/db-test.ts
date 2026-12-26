/**
 * @jest-environment node
 *
 * Runs the real migration, seed and repository SQL against Node's built-in
 * SQLite through a minimal stand-in for expo-sqlite's async API, so schema or
 * query mistakes fail here instead of on a phone at startup.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import seed from '@/assets/data/seed.json';
import { deleteRecipes, ensureIngredient, insertRecipe, loadCatalogueData } from '@/db/catalogue-repo';
import { migrate } from '@/db/migrate';
import { seedIfNeeded } from '@/db/seed';
import { loadUserData, setFavorite, syncIds, upsertRating } from '@/db/user-repo';
import { buildCatalogue } from '@/lib/catalogue';
import { recommend } from '@/lib/recommend';

type Params = unknown[];

// Node 22 ships `node:sqlite`; fetched this way so Jest's resolver doesn't need to know it.
const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => any }).getBuiltinModule;
const nodeSqlite = getBuiltin?.('node:sqlite');
const maybe = nodeSqlite ? describe : describe.skip;

function flat(args: Params): any[] {
  return (args.length === 1 && Array.isArray(args[0]) ? args[0] : args).map((v) => (typeof v === 'boolean' ? Number(v) : v ?? null));
}

function openTestDb(): SQLiteDatabase {
  const raw = new nodeSqlite.DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    runAsync: async (sql: string, ...args: Params) => {
      const r = raw.prepare(sql).run(...flat(args));
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    getAllAsync: async (sql: string, ...args: Params) => raw.prepare(sql).all(...flat(args)),
    getFirstAsync: async (sql: string, ...args: Params) => raw.prepare(sql).get(...flat(args)) ?? null,
    withExclusiveTransactionAsync: async (task: (txn: unknown) => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await task(db);
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return db as unknown as SQLiteDatabase;
}

maybe('on-device database', () => {
  it('migrates, seeds the Laravel catalogue and is idempotent', async () => {
    const db = openTestDb();
    await migrate(db);
    await seedIfNeeded(db);
    await seedIfNeeded(db); // second launch: no duplicates

    const data = await loadCatalogueData(db);
    expect(data.recipes).toHaveLength(seed.recipes.length);
    expect(data.ingredients).toHaveLength(seed.ingredients.length);
    expect(data.substitutions).toHaveLength(seed.substitutions.length);
    expect(await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version')).toEqual({ user_version: 1 });

    const jollof = data.recipes.find((r) => r.slug === 'jollof-rice')!;
    expect(jollof.steps).toHaveLength(5);
    expect(jollof.ingredients.filter((i) => i.optional)).toHaveLength(2);

    const catalogue = buildCatalogue(data);
    const ids = ['rice', 'tomato', 'onion', 'chicken', 'vegetable oil', 'tomato paste'].map((n) => catalogue.ingredientIdByName.get(n)!);
    expect(recommend(catalogue, ids)[0].recipe.slug).toBe('jollof-rice');
  });

  it('stores imported recipes and user data, and cascades deletes', async () => {
    const db = openTestDb();
    await migrate(db);
    await seedIfNeeded(db);

    const rice = (await ensureIngredient(db, 'Rice', 'themealdb'))!;
    const stock = await ensureIngredient(db, 'chicken stock', 'themealdb');
    expect(await ensureIngredient(db, 'white rice', 'themealdb')).toBe(rice); // alias resolves

    const id = await insertRecipe(db, {
      name: 'Jollof Rice', // slug collides with the seed recipe
      description: null,
      steps: ['Cook.'],
      imageUrl: 'https://example.com/a.jpg',
      localImage: null,
      categoryId: null,
      cuisine: 'Nigerian',
      servings: 4,
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
      prepMinutes: null,
      cookMinutes: null,
      source: 'themealdb',
      externalId: '999',
      tagIds: [],
      ingredients: [
        { ingredientId: rice, quantity: 2, unit: 'cups', optional: false, note: null, rawMeasure: '2 cups' },
        { ingredientId: stock, quantity: null, unit: null, optional: false, note: null, rawMeasure: 'To taste' },
      ],
    });
    const row = await db.getFirstAsync<{ slug: string }>('SELECT slug FROM recipes WHERE id = ?', id);
    expect(row?.slug).toBe('jollof-rice-2');

    await setFavorite(db, id, true);
    await upsertRating(db, id, 4, 'good');
    await upsertRating(db, id, 5, null); // upsert, not a second row
    await syncIds(db, 'pantry_items', [rice, rice, stock]);

    let user = await loadUserData(db);
    expect(user.favorites.has(id)).toBe(true);
    expect(user.ratings.get(id)).toMatchObject({ stars: 5, comment: null });
    expect(user.pantryIds.sort()).toEqual([rice, stock].sort());

    await deleteRecipes(db, [id]);
    user = await loadUserData(db);
    expect(user.favorites.size).toBe(0);
    expect(user.ratings.size).toBe(0);
  });
});
