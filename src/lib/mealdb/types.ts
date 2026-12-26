/** Full meal as returned by lookup.php / search.php / random.php. */
export type MealDbMeal = {
  idMeal: string;
  strMeal: string;
  strCategory: string | null;
  strArea: string | null;
  strInstructions: string | null;
  strMealThumb: string | null;
  strTags: string | null;
} & Partial<Record<`strIngredient${number}` | `strMeasure${number}`, string | null>>;

/** Stub returned by filter.php — needs a lookup for the full meal. */
export type MealDbMealStub = {
  idMeal: string;
  strMeal: string;
  strMealThumb: string | null;
};

/** A TheMealDB meal reshaped into our recipe fields, before ingredient resolution. */
export type MappedMeal = {
  externalId: string;
  name: string;
  description: string;
  steps: string[];
  imageUrl: string | null;
  category: string | null;
  cuisine: string | null;
  ingredients: {
    /** Lowercased TheMealDB ingredient name. */
    name: string;
    rawMeasure: string | null;
    quantity: number | null;
    unit: string | null;
  }[];
};
