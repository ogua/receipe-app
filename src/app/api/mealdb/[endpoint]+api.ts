/**
 * Server-only pass-through to TheMealDB that keeps the paid supporter key off
 * the device. Point the app at it for store builds:
 *   EXPO_PUBLIC_MEALDB_BASE_URL=https://<your-host>/api/mealdb
 * and set MEALDB_API_KEY as a server secret.
 */

const ALLOWED = new Set(['search.php', 'filter.php', 'lookup.php', 'random.php', 'list.php']);

export async function GET(request: Request, { endpoint }: { endpoint: string }) {
  if (!ALLOWED.has(endpoint)) return Response.json({ error: 'Unknown endpoint.' }, { status: 404 });

  const key = process.env.MEALDB_API_KEY;
  // The supporter key unlocks the v2 API; without one, fall back to the public test key.
  const base = key ? `https://www.themealdb.com/api/json/v2/${key}` : 'https://www.themealdb.com/api/json/v1/1';
  const search = new URL(request.url).search;

  const upstream = await fetch(`${base}/${endpoint}${search}`);
  if (!upstream.ok) return Response.json({ error: 'TheMealDB request failed.' }, { status: 502 });

  return new Response(await upstream.text(), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
  });
}
