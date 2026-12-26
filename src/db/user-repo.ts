import type { SQLiteDatabase } from 'expo-sqlite';

export type StoredRating = { stars: number; comment: string | null; updatedAt: number };

export type UserData = {
  /** recipe id → favorited at (ms) */
  favorites: Map<number, number>;
  ratings: Map<number, StoredRating>;
  pantryIds: number[];
  dietaryTagIds: number[];
};

export async function loadUserData(db: SQLiteDatabase): Promise<UserData> {
  const [favorites, ratings, pantry, tags] = await Promise.all([
    db.getAllAsync<{ recipe_id: number; created_at: number }>('SELECT * FROM favorites'),
    db.getAllAsync<{ recipe_id: number; stars: number; comment: string | null; updated_at: number }>('SELECT * FROM ratings'),
    db.getAllAsync<{ ingredient_id: number }>('SELECT * FROM pantry_items'),
    db.getAllAsync<{ dietary_tag_id: number }>('SELECT * FROM user_dietary_tags'),
  ]);

  return {
    favorites: new Map(favorites.map((f) => [f.recipe_id, f.created_at])),
    ratings: new Map(ratings.map((r) => [r.recipe_id, { stars: r.stars, comment: r.comment, updatedAt: r.updated_at }])),
    pantryIds: pantry.map((p) => p.ingredient_id),
    dietaryTagIds: tags.map((t) => t.dietary_tag_id),
  };
}

export async function setFavorite(db: SQLiteDatabase, recipeId: number, on: boolean): Promise<void> {
  if (on) await db.runAsync('INSERT OR IGNORE INTO favorites (recipe_id, created_at) VALUES (?, ?)', recipeId, Date.now());
  else await db.runAsync('DELETE FROM favorites WHERE recipe_id = ?', recipeId);
}

/** One rating per recipe (upsert), like Rating::updateOrCreate on (user, recipe). */
export async function upsertRating(db: SQLiteDatabase, recipeId: number, stars: number, comment: string | null): Promise<void> {
  await db.runAsync(
    `INSERT INTO ratings (recipe_id, stars, comment, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(recipe_id) DO UPDATE SET stars = excluded.stars, comment = excluded.comment, updated_at = excluded.updated_at`,
    recipeId, stars, comment, Date.now(),
  );
}

export async function syncIds(db: SQLiteDatabase, table: 'pantry_items' | 'user_dietary_tags', ids: readonly number[]) {
  const column = table === 'pantry_items' ? 'ingredient_id' : 'dietary_tag_id';
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(`DELETE FROM ${table}`);
    for (const id of new Set(ids)) await txn.runAsync(`INSERT INTO ${table} (${column}) VALUES (?)`, id);
  });
}

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  return (await db.getFirstAsync<{ value: string | null }>('SELECT value FROM settings WHERE key = ?', key))?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string): Promise<void> {
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
}
