import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { getDb } from '@/db/client';
import { getSetting, setSetting } from '@/db/user-repo';
import type { Catalogue } from '@/lib/catalogue';
import { resolveIngredients } from '@/lib/ingredient-resolver';

export class RecognizeError extends Error {}

export type Recognition = {
  ids: number[];
  /** Names the AI saw that aren't in the local vocabulary. */
  unresolved: string[];
};

/**
 * In development relative URLs reach the dev server automatically; store
 * builds call the deployed EAS Hosting origin (set EXPO_PUBLIC_API_URL, or
 * the expo-router `origin` option).
 */
const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? '';

async function installId(): Promise<string> {
  const db = await getDb();
  let id = await getSetting(db, 'install_id');
  if (!id) {
    id = randomUUID();
    await setSetting(db, 'install_id', id);
  }
  return id;
}

/** Downscale to ~1024px JPEG: plenty for recognition, small enough for mobile data. */
async function prepareImage(uri: string): Promise<string> {
  const rendered = await ImageManipulator.manipulate(uri).resize({ width: 1024, height: null }).renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!saved.base64) throw new RecognizeError('Couldn’t prepare the photo.');
  return saved.base64;
}

export async function recognizeIngredients(catalogue: Catalogue, uri: string): Promise<Recognition> {
  const image = await prepareImage(uri);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/recognize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Install-Id': await installId() },
      body: JSON.stringify({
        image,
        mediaType: 'image/jpeg',
        vocabulary: catalogue.ingredientList.map((i) => i.name),
      }),
    });
  } catch {
    throw new RecognizeError('Couldn’t reach the recognition service. Check your internet connection.');
  }

  const data = (await res.json().catch(() => null)) as { ingredients?: { name: string }[]; error?: string } | null;
  if (!res.ok || !data?.ingredients) throw new RecognizeError(data?.error ?? 'Recognition failed. Please try again.');

  return resolveIngredients(
    catalogue,
    data.ingredients.map((i) => i.name),
    { fuzzy: true },
  );
}
