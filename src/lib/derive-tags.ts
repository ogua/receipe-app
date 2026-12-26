/**
 * Infers diet and allergen tags from ingredient names, for recipes that don't
 * come with hand-curated tags (TheMealDB imports, user recipes).
 *
 * Rules, matching GhanaianRecipeSeeder's curation policy:
 * - Diet tags consider REQUIRED ingredients only (optional meat doesn't block Vegetarian).
 * - Allergen tags consider ALL ingredients, optional included (the safe failure mode).
 * - Halal and Gluten-Free are never auto-asserted: a wrong positive could harm someone.
 */

export type IngredientFlags = {
  meat: boolean;
  fish: boolean;
  shellfish: boolean;
  dairy: boolean;
  egg: boolean;
  peanut: boolean;
  honey: boolean;
};

const MEAT = [
  'chicken', 'beef', 'goat', 'lamb', 'mutton', 'pork', 'bacon', 'ham', 'sausage', 'turkey', 'duck', 'veal',
  'venison', 'mince', 'steak', 'chorizo', 'salami', 'pancetta', 'prosciutto', 'meat', 'gizzard', 'liver',
  'kidney', 'oxtail', 'tripe', 'rabbit', 'pepperoni', 'gelatin', 'gelatine', 'lard', 'suet', 'brisket',
  'chevon', 'goose', 'quail', 'pheasant', 'guinea fowl', 'snail', 'wele', 'cow foot', 'pigs', 'chops',
  'meatball', 'meatballs', 'burger', 'hot dog', 'frankfurter', 'kielbasa', 'mortadella', 'chicken stock',
  'beef stock', 'beef gravy',
];
const FISH = [
  'fish', 'tilapia', 'mackerel', 'salmon', 'tuna', 'cod', 'haddock', 'herring', 'sardine', 'sardines',
  'anchovy', 'anchovies', 'trout', 'koobi', 'snapper', 'hake', 'monkfish', 'sea bass', 'seabass', 'kipper',
  'kippers', 'pollock', 'swordfish', 'halibut', 'worcestershire', 'catfish', 'carp', 'mullet', 'bream',
  'plaice', 'sole', 'turbot', 'momoni', 'kako', 'eel',
];
const SHELLFISH = [
  'shrimp', 'shrimps', 'prawn', 'prawns', 'crab', 'lobster', 'crayfish', 'mussel', 'mussels', 'clam',
  'clams', 'oyster', 'oysters', 'scallop', 'scallops', 'squid', 'octopus', 'calamari', 'langoustine',
  'langoustines', 'periwinkle', 'periwinkles', 'whelk', 'cockle', 'cockles',
];
const DAIRY = [
  'milk', 'cheese', 'butter', 'cream', 'yoghurt', 'yogurt', 'ghee', 'parmesan', 'mozzarella', 'cheddar',
  'feta', 'ricotta', 'mascarpone', 'creme fraiche', 'crème fraîche', 'buttermilk', 'custard', 'paneer',
  'brie', 'gruyere', 'gruyère', 'stilton', 'gouda', 'halloumi', 'quark', 'fromage frais', 'curd', 'whey',
  'ice cream', 'condensed milk', 'evaporated milk', 'emmental', 'camembert', 'pecorino', 'wagashi',
];
const DAIRY_EXCEPTIONS = [
  'coconut milk', 'coconut cream', 'almond milk', 'oat milk', 'soy milk', 'soya milk', 'rice milk',
  'peanut butter', 'groundnut butter', 'cocoa butter', 'shea butter', 'apple butter', 'nut butter',
  'almond butter', 'cream of tartar', 'butternut', 'butter beans', 'butterbeans', 'vegan',
];
const EGG = ['egg', 'eggs', 'mayonnaise', 'mayo', 'yolk', 'yolks', 'meringue', 'aioli'];
const EGG_EXCEPTIONS = ['garden egg', 'garden eggs', 'eggless'];
const PEANUT = ['peanut', 'peanuts', 'groundnut', 'groundnuts', 'satay', 'kuli kuli', 'nkate'];
const HONEY = ['honey'];

function containsWord(text: string, words: readonly string[]): boolean {
  return words.some((w) => new RegExp(`(^|[^a-z])${escape(w)}($|[^a-z])`).test(text));
}

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripPhrases(text: string, phrases: readonly string[]): string {
  return phrases.reduce((t, p) => t.split(p).join(' '), text);
}

export function classifyIngredient(name: string): IngredientFlags {
  const n = ` ${name.toLowerCase()} `;
  return {
    meat: containsWord(n, MEAT),
    fish: containsWord(n, FISH),
    shellfish: containsWord(n, SHELLFISH),
    dairy: containsWord(stripPhrases(n, DAIRY_EXCEPTIONS), DAIRY),
    egg: containsWord(stripPhrases(n, EGG_EXCEPTIONS), EGG),
    peanut: containsWord(n, PEANUT),
    honey: containsWord(n, HONEY),
  };
}

export type TagSlug =
  | 'vegetarian'
  | 'vegan'
  | 'contains-peanuts'
  | 'contains-shellfish'
  | 'contains-dairy'
  | 'contains-eggs';

export function deriveTagSlugs(rows: readonly { name: string; optional: boolean }[]): TagSlug[] {
  const flagged = rows.map((r) => ({ ...classifyIngredient(r.name), optional: r.optional }));
  const required = flagged.filter((f) => !f.optional);
  const tags: TagSlug[] = [];

  if (rows.length > 0) {
    const vegetarian = !required.some((f) => f.meat || f.fish || f.shellfish);
    if (vegetarian) tags.push('vegetarian');
    if (vegetarian && !required.some((f) => f.dairy || f.egg || f.honey)) tags.push('vegan');
  }

  if (flagged.some((f) => f.peanut)) tags.push('contains-peanuts');
  if (flagged.some((f) => f.shellfish)) tags.push('contains-shellfish');
  if (flagged.some((f) => f.dairy)) tags.push('contains-dairy');
  if (flagged.some((f) => f.egg)) tags.push('contains-eggs');

  return tags;
}

/** Best-effort ingredient group for newly created canonical ingredients. */
export function guessGroup(name: string): string | null {
  const n = ` ${name.toLowerCase()} `;
  const f = classifyIngredient(name);
  if (f.meat || f.fish || f.shellfish || f.egg) return 'protein';
  if (f.dairy) return 'dairy';
  if (containsWord(n, ['oil', 'lard', 'margarine', 'shortening'])) return 'oil';
  if (containsWord(n, ['bean', 'beans', 'lentil', 'lentils', 'chickpea', 'chickpeas', 'peas', 'nut', 'nuts', 'almond', 'almonds', 'cashew', 'walnut', 'walnuts', 'peanut', 'tofu'])) return 'legume';
  if (containsWord(n, ['rice', 'flour', 'bread', 'pasta', 'spaghetti', 'noodle', 'noodles', 'oats', 'couscous', 'quinoa', 'semolina', 'tortilla', 'tortillas', 'macaroni', 'penne', 'fettuccine', 'linguine', 'lasagne', 'barley', 'bulgur', 'polenta', 'cornmeal', 'breadcrumbs'])) return 'grain';
  if (containsWord(n, ['potato', 'potatoes', 'yam', 'cassava', 'plantain', 'taro'])) return 'tuber';
  if (containsWord(n, ['salt', 'pepper', 'cumin', 'paprika', 'turmeric', 'oregano', 'basil', 'parsley', 'coriander', 'cinnamon', 'sugar', 'vinegar', 'sauce', 'stock', 'powder', 'spice', 'seasoning', 'mustard', 'ketchup', 'paste', 'thyme', 'rosemary', 'sage', 'dill', 'mint', 'chives', 'vanilla', 'cardamom', 'cloves', 'nutmeg', 'saffron', 'syrup', 'honey', 'yeast', 'soda', 'extract', 'wine', 'juice'])) return 'spice';
  return 'vegetable';
}
