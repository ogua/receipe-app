import type { SQLiteDatabase } from 'expo-sqlite';

import seed from '@/assets/data/seed.json';
import { insertRecipe, updateRecipe, type RecipeDraft } from '@/db/catalogue-repo';
import { getSetting, setSetting } from '@/db/user-repo';
import { slugify } from '@/lib/text';

/**
 * Load the bundled catalogue (exported from the Laravel seeders) on first
 * launch, and again whenever seed.json's version is bumped — e.g. shipped via
 * EAS Update. Upserts seed rows only; imported/user recipes and all user data
 * are never touched.
 */
export async function seedIfNeeded(db: SQLiteDatabase): Promise<void> {
  const current = Number((await getSetting(db, 'seed_version')) ?? 0);
  if (current >= seed.version) return;

  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const t of seed.dietaryTags) {
      await txn.runAsync(
        `INSERT INTO dietary_tags (name, slug, type) VALUES (?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET name = excluded.name, type = excluded.type`,
        t.name, t.slug, t.type,
      );
    }
    for (const c of seed.categories) {
      await txn.runAsync(
        'INSERT INTO categories (name, slug) VALUES (?, ?) ON CONFLICT(slug) DO UPDATE SET name = excluded.name',
        c.name, c.slug,
      );
    }
    for (const i of seed.ingredients) {
      await txn.runAsync(
        `INSERT INTO ingredients (name, slug, grp, source) VALUES (?, ?, ?, 'seed')
         ON CONFLICT(name) DO UPDATE SET grp = excluded.grp, source = 'seed'`,
        i.name, slugify(i.name), i.group,
      );
    }

    const ingredientIds = new Map(
      (await txn.getAllAsync<{ id: number; name: string }>('SELECT id, name FROM ingredients')).map((r) => [r.name, r.id]),
    );
    const tagIds = new Map((await txn.getAllAsync<{ id: number; slug: string }>('SELECT id, slug FROM dietary_tags')).map((r) => [r.slug, r.id]));
    const categoryIds = new Map((await txn.getAllAsync<{ id: number; slug: string }>('SELECT id, slug FROM categories')).map((r) => [r.slug, r.id]));

    for (const i of seed.ingredients) {
      for (const alias of i.aliases) {
        await txn.runAsync('INSERT OR IGNORE INTO ingredient_aliases (ingredient_id, alias) VALUES (?, ?)', ingredientIds.get(i.name)!, alias);
      }
    }
    for (const [missing, substitute] of seed.substitutions) {
      await txn.runAsync(
        'INSERT OR IGNORE INTO ingredient_substitutions (ingredient_id, substitute_ingredient_id) VALUES (?, ?)',
        ingredientIds.get(missing)!, ingredientIds.get(substitute)!,
      );
    }

    for (const r of seed.recipes) {
      const draft: RecipeDraft = {
        slug: r.slug,
        name: r.name,
        description: r.description,
        steps: r.steps,
        imageUrl: null,
        localImage: null,
        categoryId: categoryIds.get(r.category) ?? null,
        cuisine: r.cuisine,
        servings: r.servings,
        calories: r.calories,
        proteinG: r.proteinG,
        carbsG: r.carbsG,
        fatG: r.fatG,
        prepMinutes: r.prepMinutes,
        cookMinutes: r.cookMinutes,
        source: 'seed',
        externalId: null,
        tagIds: r.tags.map((slug) => tagIds.get(slug)!),
        ingredients: r.ingredients.map((i) => ({
          ingredientId: ingredientIds.get(i.name)!,
          quantity: i.quantity,
          unit: i.unit,
          optional: i.optional,
          note: null,
          rawMeasure: null,
        })),
      };

      const existing = await txn.getFirstAsync<{ id: number; source: string }>('SELECT id, source FROM recipes WHERE slug = ?', r.slug);
      if (!existing) await insertRecipe(txn, draft);
      else if (existing.source === 'seed') await updateRecipe(txn, existing.id, draft);
      // A user/imported recipe already owns this slug: leave it alone.
    }

    await setSetting(txn, 'seed_version', String(seed.version));
  });
}
