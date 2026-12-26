import { Image } from 'expo-image';
import { useMemo } from 'react';
import { create } from 'zustand';

import { getDb } from '@/db/client';
import { loadUserData, setFavorite, syncIds, upsertRating, type UserData } from '@/db/user-repo';
import type { Recipe, UserContext } from '@/lib/types';
import { useCatalogue } from '@/stores/catalogue-store';

type UserState = UserData & {
  load: () => Promise<void>;
  toggleFavorite: (recipe: Recipe) => Promise<void>;
  rate: (recipeId: number, stars: number, comment: string | null) => Promise<void>;
  savePantry: (ingredientIds: number[]) => Promise<void>;
  saveDietaryTags: (tagIds: number[]) => Promise<void>;
};

export const useUserStore = create<UserState>((set, get) => ({
  favorites: new Map(),
  ratings: new Map(),
  pantryIds: [],
  dietaryTagIds: [],

  load: async () => set(await loadUserData(await getDb())),

  toggleFavorite: async (recipe) => {
    const on = !get().favorites.has(recipe.id);
    const favorites = new Map(get().favorites);
    if (on) favorites.set(recipe.id, Date.now());
    else favorites.delete(recipe.id);
    set({ favorites });

    await setFavorite(await getDb(), recipe.id, on);
    // Keep favorites usable offline: pull the remote photo into the disk cache now.
    if (on && recipe.imageUrl) Image.prefetch(recipe.imageUrl, 'disk').catch(() => {});
  },

  rate: async (recipeId, stars, comment) => {
    const ratings = new Map(get().ratings);
    ratings.set(recipeId, { stars, comment, updatedAt: Date.now() });
    set({ ratings });
    await upsertRating(await getDb(), recipeId, stars, comment);
  },

  savePantry: async (ingredientIds) => {
    set({ pantryIds: [...new Set(ingredientIds)] });
    await syncIds(await getDb(), 'pantry_items', ingredientIds);
  },

  saveDietaryTags: async (tagIds) => {
    set({ dietaryTagIds: [...new Set(tagIds)] });
    await syncIds(await getDb(), 'user_dietary_tags', tagIds);
  },
}));

/** The recommender's view of the person using the phone. */
export function useUserContext(): UserContext {
  const catalogue = useCatalogue();
  const favorites = useUserStore((s) => s.favorites);
  const ratings = useUserStore((s) => s.ratings);
  const dietaryTagIds = useUserStore((s) => s.dietaryTagIds);

  return useMemo(() => {
    const isType = (type: 'diet' | 'allergen') => (id: number) => catalogue.tags.get(id)?.type === type;
    return {
      dietTagIds: dietaryTagIds.filter(isType('diet')),
      allergenTagIds: dietaryTagIds.filter(isType('allergen')),
      ratings: new Map([...ratings].map(([id, r]) => [id, r.stars])),
      favoriteIds: new Set(favorites.keys()),
    };
  }, [catalogue, favorites, ratings, dietaryTagIds]);
}
