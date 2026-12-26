import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Ordered schema migrations, tracked with PRAGMA user_version. Append new
 * entries; never edit one that has shipped.
 *
 * Mirrors the Laravel tables minus users/sessions: every user-owned table is
 * implicitly "the person holding this phone".
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE categories (
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE
  );
  CREATE TABLE dietary_tags (
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('diet', 'allergen'))
  );
  CREATE TABLE ingredients (
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL,
    grp TEXT,
    source TEXT NOT NULL DEFAULT 'seed'
  );
  CREATE TABLE ingredient_aliases (
    id INTEGER PRIMARY KEY NOT NULL,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    alias TEXT NOT NULL UNIQUE
  );
  CREATE TABLE ingredient_substitutions (
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    substitute_ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    PRIMARY KEY (ingredient_id, substitute_ingredient_id)
  );
  CREATE TABLE recipes (
    id INTEGER PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    steps TEXT NOT NULL DEFAULT '[]',
    image_url TEXT,
    local_image TEXT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    cuisine TEXT,
    servings INTEGER NOT NULL DEFAULT 4,
    calories INTEGER,
    protein_g REAL,
    carbs_g REAL,
    fat_g REAL,
    prep_minutes INTEGER,
    cook_minutes INTEGER,
    source TEXT NOT NULL DEFAULT 'seed' CHECK (source IN ('seed', 'themealdb', 'user')),
    external_id TEXT UNIQUE,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX recipes_cuisine ON recipes(cuisine);
  CREATE TABLE ingredient_recipe (
    recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    quantity REAL,
    unit TEXT,
    is_optional INTEGER NOT NULL DEFAULT 0,
    note TEXT,
    raw_measure TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (recipe_id, ingredient_id)
  );
  CREATE TABLE dietary_tag_recipe (
    recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    dietary_tag_id INTEGER NOT NULL REFERENCES dietary_tags(id) ON DELETE CASCADE,
    PRIMARY KEY (recipe_id, dietary_tag_id)
  );
  CREATE TABLE favorites (
    recipe_id INTEGER PRIMARY KEY NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE ratings (
    recipe_id INTEGER PRIMARY KEY NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
    comment TEXT,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE pantry_items (
    ingredient_id INTEGER PRIMARY KEY NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE
  );
  CREATE TABLE user_dietary_tags (
    dietary_tag_id INTEGER PRIMARY KEY NOT NULL REFERENCES dietary_tags(id) ON DELETE CASCADE
  );
  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT
  );
  `,
];

export async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  while (version < MIGRATIONS.length) {
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(MIGRATIONS[version]);
    });
    version++;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}
