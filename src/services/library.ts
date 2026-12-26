import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import { getDb } from '@/db/client';
import {
  addAlias,
  deleteRecipes,
  ensureCategory,
  ensureIngredient,
  existingExternalIds,
  insertRecipe,
  updateRecipe,
  type RecipeDraft,
} from '@/db/catalogue-repo';
import { deriveTagSlugs } from '@/lib/derive-tags';
import { mealDb } from '@/lib/mealdb/client';
import { mapMeal, matchExistingIngredient } from '@/lib/mealdb/map-meal';
import type { MealDbMeal, MealDbMealStub } from '@/lib/mealdb/types';
import { useCatalogueStore } from '@/stores/catalogue-store';
import { useUserStore } from '@/stores/user-store';

export type ImportProgress = { done: number; total: number; added: number; skipped: number; failed: number };
export type ImportSummary = Omit<ImportProgress, 'done' | 'total'>;

const CONCURRENCY = 4;

function isFullMeal(m: MealDbMeal | MealDbMealStub): m is MealDbMeal {
  return 'strInstructions' in m;
}

async function refreshStores() {
  await Promise.all([useCatalogueStore.getState().reload(), useUserStore.getState().load()]);
}

/**
 * Import TheMealDB meals into the on-device library. Filter results are stubs,
 * so each is looked up (4 at a time); DB writes are serialised, one
 * transaction per meal. Already-imported meals are skipped.
 */
export async function importMeals(
  items: readonly (MealDbMeal | MealDbMealStub)[],
  { onProgress, signal }: { onProgress?: (p: ImportProgress) => void; signal?: AbortSignal } = {},
): Promise<ImportSummary> {
  const db = await getDb();
  const known = await existingExternalIds(db);
  const queue = items.filter((m, i, all) => all.findIndex((o) => o.idMeal === m.idMeal) === i);
  const progress: ImportProgress = { done: 0, total: queue.length, added: 0, skipped: 0, failed: 0 };
  const tick = () => onProgress?.({ ...progress });
  tick();

  let writeChain = Promise.resolve();
  let next = 0;

  const worker = async () => {
    while (next < queue.length && !signal?.aborted) {
      const item = queue[next++];
      try {
        if (known.has(item.idMeal)) {
          progress.skipped++;
        } else {
          const meal = isFullMeal(item) ? item : await mealDb.lookup(item.idMeal, signal);
          if (!meal) throw new Error('not found');
          const write = writeChain.then(() => saveMeal(meal));
          writeChain = write.then(() => undefined, () => undefined);
          if (await write) progress.added++;
          else progress.skipped++;
          known.add(item.idMeal);
        }
      } catch (e) {
        if ((e as Error).name === 'AbortError') break;
        progress.failed++;
      }
      progress.done++;
      tick();
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
  await writeChain;
  if (progress.added > 0) await useCatalogueStore.getState().reload();

  return { added: progress.added, skipped: progress.skipped, failed: progress.failed };
}

/** Map + resolve + insert one meal. Returns false when it already exists. */
async function saveMeal(meal: MealDbMeal): Promise<boolean> {
  const db = await getDb();
  const catalogue = useCatalogueStore.getState().catalogue!;
  const mapped = mapMeal(meal);
  let inserted = false;

  await db.withExclusiveTransactionAsync(async (txn) => {
    const dup = await txn.getFirstAsync('SELECT id FROM recipes WHERE external_id = ?', mapped.externalId);
    if (dup) return;

    const rows: RecipeDraft['ingredients'] = [];
    for (const ing of mapped.ingredients) {
      let ingredientId = matchExistingIngredient(catalogue, ing.name);
      if (ingredientId === undefined) {
        ingredientId = await ensureIngredient(txn, ing.name, 'themealdb');
      } else if (catalogue.ingredients.get(ingredientId)?.name !== ing.name) {
        // Teach the resolver this spelling so typed/scanned input finds it too.
        await addAlias(txn, ingredientId, ing.name);
      }
      rows.push({ ingredientId, quantity: ing.quantity, unit: ing.unit, optional: false, note: null, rawMeasure: ing.rawMeasure });
    }

    const tagIdBySlug = new Map(catalogue.tagList.map((t) => [t.slug, t.id]));
    const tagIds = deriveTagSlugs(mapped.ingredients.map((i) => ({ name: i.name, optional: false })))
      .map((slug) => tagIdBySlug.get(slug))
      .filter((id): id is number => id !== undefined);

    await insertRecipe(txn, {
      name: mapped.name,
      description: mapped.description,
      steps: mapped.steps,
      imageUrl: mapped.imageUrl,
      localImage: null,
      categoryId: mapped.category ? await ensureCategory(txn, mapped.category) : null,
      cuisine: mapped.cuisine,
      servings: 4,
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
      prepMinutes: null,
      cookMinutes: null,
      source: 'themealdb',
      externalId: mapped.externalId,
      ingredients: rows,
      tagIds,
    });
    inserted = true;
  });

  return inserted;
}

/** Remove every TheMealDB recipe plus imported ingredients nothing uses any more. */
export async function removeImportedRecipes(): Promise<number> {
  const db = await getDb();
  let removed = 0;
  await db.withExclusiveTransactionAsync(async (txn) => {
    removed = (await txn.runAsync("DELETE FROM recipes WHERE source = 'themealdb'")).changes;
    await txn.runAsync(
      `DELETE FROM ingredients WHERE source = 'themealdb'
         AND id NOT IN (SELECT ingredient_id FROM ingredient_recipe)
         AND id NOT IN (SELECT ingredient_id FROM pantry_items)`,
    );
  });
  await refreshStores();
  return removed;
}

// ── User recipes ────────────────────────────────────────────────────────────

const imagesDir = () => new Directory(Paths.document, 'recipe-images');

/** Copy a picked photo into app storage so it survives cache clears. */
export function persistRecipePhoto(pickedUri: string): string {
  const dir = imagesDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const target = new File(dir, `${randomUUID()}.jpg`);
  new File(pickedUri).copySync(target);
  return target.uri;
}

function deleteLocalPhoto(uri: string | null | undefined) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Already gone — nothing to clean up.
  }
}

/** Create or update a user's own recipe; returns its slug for navigation. */
export async function saveUserRecipe(draft: RecipeDraft, existingId?: number): Promise<string> {
  const db = await getDb();
  const previous = existingId ? useCatalogueStore.getState().catalogue?.recipes.get(existingId) : undefined;
  let slug = '';

  await db.withExclusiveTransactionAsync(async (txn) => {
    if (existingId) {
      slug = await updateRecipe(txn, existingId, draft);
    } else {
      const id = await insertRecipe(txn, draft);
      slug = (await txn.getFirstAsync<{ slug: string }>('SELECT slug FROM recipes WHERE id = ?', id))!.slug;
    }
  });

  if (previous?.localImage && previous.localImage !== draft.localImage) deleteLocalPhoto(previous.localImage);
  await useCatalogueStore.getState().reload();
  return slug;
}

export async function deleteRecipe(recipeId: number): Promise<void> {
  const recipe = useCatalogueStore.getState().catalogue?.recipes.get(recipeId);
  const db = await getDb();
  await deleteRecipes(db, [recipeId]);
  deleteLocalPhoto(recipe?.localImage);
  await refreshStores();
}

/** Create canonical ingredients typed in the recipe form; returns their ids. */
export async function createIngredients(names: readonly string[]): Promise<number[]> {
  const db = await getDb();
  const ids: number[] = [];
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const n of names) ids.push(await ensureIngredient(txn, n, 'user'));
  });
  await useCatalogueStore.getState().reload();
  return ids;
}
