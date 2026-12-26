import Anthropic from '@anthropic-ai/sdk';

/**
 * Server-only route: photo/screenshot of ingredients → ingredient names.
 * Runs on EAS Hosting; ANTHROPIC_API_KEY is a server secret and never ships
 * in the app bundle.
 *
 * POST { image: base64 JPEG/PNG, mediaType?, vocabulary?: string[] }
 *   → { ingredients: { name, confidence }[] }
 */

const MAX_IMAGE_BYTES = 4_500_000; // base64 chars; the app sends ~1024px JPEGs (~200–400 KB)
const MAX_VOCABULARY = 600;
const RATE_LIMIT = { windowMs: 60 * 60 * 1000, max: 30 };

// Best-effort per-install limit. Serverless instances don't share memory, so
// this caps bursts from one install per instance rather than enforcing a hard quota.
const hits = new Map<string, number[]>();

function rateLimited(installId: string): boolean {
  const now = Date.now();
  const recent = (hits.get(installId) ?? []).filter((t) => now - t < RATE_LIMIT.windowMs);
  recent.push(now);
  hits.set(installId, recent);
  return recent.length > RATE_LIMIT.max;
}

const OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['name', 'confidence'],
        additionalProperties: false,
      },
    },
  },
  required: ['ingredients'],
  additionalProperties: false,
};

const SYSTEM = `You identify cooking ingredients for a leftover-recipe app used mainly in Ghana.
The image is either a photo of food items (fridge, counter, market basket, leftovers) or a screenshot/photo of a written list.
List each distinct ingredient someone could cook with. Use short, lowercase, singular common names ("tomato", "smoked fish", "garden egg").
When an item matches a name in the provided vocabulary, use exactly that vocabulary name. Otherwise use the plain English name.
Recognise West African ingredients (kontomire, garden egg, kpakpo shito, koobi, gari, plantain, cocoyam, dawadawa, shito, palm oil).
Ignore packaging, utensils, brand names and non-food items. A cooked dish counts as its main components. If nothing edible is visible, return an empty list.`;

type Body = { image?: unknown; mediaType?: unknown; vocabulary?: unknown };

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'Photo recognition is not configured on the server.' }, { status: 503 });
  }

  const installId = request.headers.get('x-install-id') ?? 'anonymous';
  if (rateLimited(installId)) {
    return Response.json({ error: 'Too many scans. Please try again later.' }, { status: 429 });
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const image = typeof body.image === 'string' ? body.image.replace(/^data:image\/\w+;base64,/, '') : '';
  if (!image || image.length > MAX_IMAGE_BYTES || !/^[A-Za-z0-9+/=]+$/.test(image)) {
    return Response.json({ error: 'Send one JPEG or PNG image under 3 MB.' }, { status: 400 });
  }
  const mediaType = body.mediaType === 'image/png' ? 'image/png' : 'image/jpeg';
  const vocabulary = Array.isArray(body.vocabulary)
    ? body.vocabulary.filter((v): v is string => typeof v === 'string' && v.length <= 60).slice(0, MAX_VOCABULARY)
    : [];

  const client = new Anthropic();

  try {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4096,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // A short perception task: low effort keeps latency and cost down.
      output_config: { effort: 'low', format: { type: 'json_schema', schema: OUTPUT_SCHEMA } },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
            {
              type: 'text',
              text: vocabulary.length
                ? `Vocabulary (prefer these exact names when they match):\n${vocabulary.join(', ')}\n\nList the ingredients in this image.`
                : 'List the ingredients in this image.',
            },
          ],
        },
      ],
    });

    if (response.stop_reason === 'refusal') {
      return Response.json({ error: 'This image couldn’t be analysed. Try another photo.' }, { status: 422 });
    }

    const text = response.content.find((b) => b.type === 'text');
    const parsed = text && text.type === 'text' ? (JSON.parse(text.text) as { ingredients: { name: string; confidence: string }[] }) : null;
    const ingredients = (parsed?.ingredients ?? [])
      .map((i) => ({ name: i.name.trim().toLowerCase(), confidence: i.confidence }))
      .filter((i) => i.name.length > 0);

    return Response.json({ ingredients });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json({ error: 'The recognition service is busy. Please try again shortly.' }, { status: 503 });
    }
    if (error instanceof Anthropic.BadRequestError) {
      console.error('recognize: bad request', error.message);
      return Response.json({ error: 'This image couldn’t be read. Try a clearer JPEG photo.' }, { status: 400 });
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`recognize: API error ${error.status}`, error.message);
      return Response.json({ error: 'Recognition failed. Please try again.' }, { status: 502 });
    }
    console.error('recognize: unexpected error', error);
    return Response.json({ error: 'Recognition failed. Please try again.' }, { status: 500 });
  }
}
