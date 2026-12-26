import type { Catalogue } from '@/lib/catalogue';
import { lookupExact, lookupFuzzy, lookupPrefix } from '@/lib/ingredient-resolver';

export type ParsedIngredients = {
  ids: number[];
  /** Phrases that couldn't be matched — shown as amber chips. */
  unresolved: string[];
};

/** Removed before matching: pronouns, verbs, articles, quantities and units. */
const STOP_WORDS = new Set(
  (
    'i im ive we me my our you your have has had got get there is are was were some any a an the of ' +
    'bit little few lot lots leftover leftovers left over remaining extra about around approximately ' +
    'just only also plus more less still in my fridge kitchen pantry cupboard home want make cook ' +
    'can could would like what with without for from to on at this that these those it its them ' +
    'half quarter third one two three four five six seven eight nine ten dozen couple ' +
    'cup cups tbsp tbs tablespoon tablespoons tsp teaspoon teaspoons g gram grams kg kilo kilos kilogram kilograms ' +
    'ml l litre litres liter liters lb lbs pound pounds oz ounce ounces piece pieces pcs pc slice slices ' +
    'bunch bunches handful handfuls pinch pinches tin tins can cans pack packs packet packets bag bags ' +
    'bowl bowls plate plates bottle bottles jar jars sachet sachets stick sticks head heads cloves clove ' +
    'bulb bulbs ball balls sprig sprigs knob dash'
  ).split(' '),
);

/**
 * Descriptors skipped when they don't form part of a known name. "fried fish"
 * and "green pepper" still match because longer phrases are tried first.
 */
export const MODIFIER_WORDS = new Set(
  (
    'chopped diced sliced minced grated crushed ground mashed shredded cubed peeled cooked uncooked raw ' +
    'boiled fried roasted grilled baked steamed smoked dried fresh frozen canned tinned ripe unripe overripe ' +
    'large small medium big tiny whole halved boneless skinless skin-on bone-in free-range organic ' +
    'plum cherry vine baby young old day-old stale soft hard firm thinly finely roughly freshly lean ' +
    'extra virgin light dark red white yellow brown black golden sweet salted unsalted plain ' +
    'sliced chunks chunk cubes fillet fillets breast breasts thigh thighs drumsticks leg legs wings ' +
    'leaf leaves stalk stalks sprouts florets'
  ).split(' '),
);

const FRACTIONS = /[½¼¾⅓⅔⅛⅜⅝⅞]/g;

function tokenize(chunk: string): string[] {
  return chunk
    .toLowerCase()
    .replace(FRACTIONS, ' ')
    .replace(/\d+([.,/]\d+)?/g, ' ')
    .replace(/[^\p{L}\s'-]/gu, ' ')
    .replace(/'s\b/g, '')
    .replace(/'/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 0 && w !== '-' && !STOP_WORDS.has(w));
}

/**
 * Turn a natural-language sentence ("I have 2 cups of leftover rice, some
 * tomatoes and half an onion") into ingredient ids, entirely offline.
 *
 * 1. Split into chunks on commas / newlines / "and" / "&" / ";".
 * 2. Drop stop words, quantities and units.
 * 3. Greedy longest-phrase match (up to 4 words) against names and aliases.
 * 4. Leftover words: prefix match, then fuzzy match (typos); else unresolved.
 */
export function parseIngredientText(catalogue: Catalogue, text: string): ParsedIngredients {
  const ids: number[] = [];
  const unresolved: string[] = [];

  const chunks = text.split(/[,;\n\r]+|\band\b|&|\+|\bor\b/i);

  for (const chunk of chunks) {
    const tokens = tokenize(chunk);
    let pending: string[] = [];

    const flushPending = () => {
      if (pending.length === 0) return;
      const phrase = pending.join(' ');
      const id =
        (phrase.length >= 3 ? lookupPrefix(catalogue, phrase) : undefined) ?? lookupFuzzy(catalogue, phrase);
      if (id !== undefined) ids.push(id);
      else unresolved.push(phrase);
      pending = [];
    };

    let i = 0;
    while (i < tokens.length) {
      let matched = false;
      for (let len = Math.min(4, tokens.length - i); len >= 1; len--) {
        const id = lookupExact(catalogue, tokens.slice(i, i + len).join(' '));
        if (id !== undefined) {
          flushPending();
          ids.push(id);
          i += len;
          matched = true;
          break;
        }
      }
      if (matched) continue;

      if (!MODIFIER_WORDS.has(tokens[i])) pending.push(tokens[i]);
      else flushPending();
      i++;
    }
    flushPending();
  }

  return { ids: [...new Set(ids)], unresolved: [...new Set(unresolved)] };
}
