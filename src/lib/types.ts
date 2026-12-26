export type TagType = 'diet' | 'allergen';

export type RecipeSource = 'seed' | 'themealdb' | 'user';

export type DietaryTag = {
  id: number;
  name: string;
  slug: string;
  type: TagType;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
};

export type Ingredient = {
  id: number;
  /** Canonical, lowercase. */
  name: string;
  slug: string;
  group: string | null;
};

export type RecipeIngredient = {
  ingredientId: number;
  quantity: number | null;
  unit: string | null;
  optional: boolean;
  note: string | null;
  /** Original free-text measure (TheMealDB), shown when it couldn't be parsed. */
  rawMeasure: string | null;
};

export type Recipe = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  steps: string[];
  imageUrl: string | null;
  localImage: string | null;
  categoryId: number | null;
  cuisine: string | null;
  servings: number;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  source: RecipeSource;
  externalId: string | null;
  isPublished: boolean;
  createdAt: number;
  ingredients: RecipeIngredient[];
  tagIds: number[];
};

export type Substitution = {
  /** The ingredient a recipe asks for. */
  ingredientId: number;
  /** An ingredient that can stand in for it. */
  substituteId: number;
};

/** On-device stand-in for the Laravel User: preferences, ratings and favorites. */
export type UserContext = {
  dietTagIds: number[];
  allergenTagIds: number[];
  /** recipe id → stars (1–5) */
  ratings: Map<number, number>;
  favoriteIds: Set<number>;
};
