const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};

const UNIT_ALIASES: Record<string, string> = {
  cup: 'cups', cups: 'cups', c: 'cups',
  tbsp: 'tbsp', tbs: 'tbsp', tbls: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', tblsp: 'tbsp',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  g: 'g', gr: 'g', gram: 'g', grams: 'g', kg: 'kg', kilogram: 'kg', kilograms: 'kg',
  ml: 'ml', l: 'l', litre: 'l', litres: 'l', liter: 'l', liters: 'l', cl: 'cl', dl: 'dl',
  oz: 'oz', ounce: 'oz', ounces: 'oz', lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
  pinch: 'pinch', pinches: 'pinch', dash: 'dash', clove: 'cloves', cloves: 'cloves',
  piece: 'pieces', pieces: 'pieces', slice: 'slices', slices: 'slices', can: 'tins', cans: 'tins',
  tin: 'tins', tins: 'tins', handful: 'handful', bunch: 'bunch', sprig: 'sprigs', sprigs: 'sprigs',
  stick: 'sticks', sticks: 'sticks', knob: 'knob', large: 'pieces', medium: 'pieces', small: 'pieces',
};

export type ParsedMeasure = { quantity: number | null; unit: string | null };

/**
 * Parse TheMealDB-style free-text measures: "1/2 cup", "200g", "1 1/2 tsp",
 * "2 large", "Pinch", "to taste". Anything unparseable keeps quantity/unit null
 * and the caller stores the raw text for display.
 */
export function parseMeasure(raw: string | null | undefined): ParsedMeasure {
  const text = (raw ?? '').trim().toLowerCase();
  if (!text) return { quantity: null, unit: null };

  const m = text.match(/^((?:\d+\s+)?\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞]|\d+\s*[½¼¾⅓⅔⅛⅜⅝⅞])\s*([a-z]+)?/);
  if (!m) {
    const word = text.split(/\s+/)[0];
    return { quantity: null, unit: UNIT_ALIASES[word] ?? null };
  }

  const quantity = parseNumber(m[1]);
  const unitWord = m[2];
  return { quantity, unit: unitWord ? (UNIT_ALIASES[unitWord] ?? null) : null };
}

function parseNumber(s: string): number | null {
  s = s.trim();
  const mixedUnicode = s.match(/^(\d+)\s*([½¼¾⅓⅔⅛⅜⅝⅞])$/);
  if (mixedUnicode) return Number(mixedUnicode[1]) + UNICODE_FRACTIONS[mixedUnicode[2]];
  if (UNICODE_FRACTIONS[s] !== undefined) return UNICODE_FRACTIONS[s];
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[2]) === 0 ? null : Number(frac[1]) / Number(frac[2]);
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** 0.25 → "¼", 1.5 → "1½", 2 → "2", 0.3 → "0.3" (web: number without trailing zeros). */
export function formatQuantity(q: number | null): string {
  if (q === null) return '';
  const whole = Math.floor(q);
  const frac = round3(q - whole);
  const glyph = Object.entries(UNICODE_FRACTIONS).find(([, v]) => round3(v) === frac)?.[0];
  if (frac === 0) return String(whole);
  if (glyph) return whole > 0 ? `${whole}${glyph}` : glyph;
  return String(Number(q.toFixed(2)));
}

function round3(n: number) {
  return Math.round(n * 1000) / 1000;
}

/** Human line for a recipe ingredient row: "2 cups", "1½ tbsp", or the raw TheMealDB text. */
export function formatMeasure(row: { quantity: number | null; unit: string | null; rawMeasure: string | null }): string {
  if (row.quantity === null && row.unit === null) return row.rawMeasure ?? '';
  return [formatQuantity(row.quantity), row.unit].filter(Boolean).join(' ');
}
