import Anthropic from '@anthropic-ai/sdk';
import { env, HttpError } from './shared';

const MODEL = env.ANTHROPIC_MODEL ?? 'claude-opus-5-5';

export function aiConfigured(): 'anthropic' | 'neon-ai-gateway' | null {
  if (env.ANTHROPIC_API_KEY) return 'anthropic';
  if (env.NEON_AI_GATEWAY_TOKEN && env.NEON_AI_GATEWAY_BASE_URL && env.AI_GATEWAY_MODEL) return 'neon-ai-gateway';
  return null;
}

const PLATFORM_GUIDE: Record<string, string> = {
  facebook: 'Facebook Page post: 1–3 short paragraphs, warm and clear, a strong call to action, 3–6 hashtags.',
  instagram: 'Instagram caption: hook in the first line, line breaks, tasteful emojis allowed, call to action pointing to the link in bio or DM, 8–15 relevant hashtags.',
  tiktok: 'TikTok caption/video description: very short and punchy (under 300 characters), conversational, 3–6 hashtags including broad ones like #RealEstate.',
  youtube: 'YouTube description: first line works as a title, then a long-form property description with a features list, contact/enquiry line, and 3–5 hashtags.',
  linkedin: 'LinkedIn Page post: professional and informative, investment and quality angle, minimal emojis, 3–5 hashtags.',
  whatsapp: 'WhatsApp promotional message: short, friendly and personal, one clear call to action (reply or tap the link), no hashtags.',
};

const STYLE_GUIDE: Record<string, string> = {
  luxury: 'Luxury & premium: refined, aspirational, elegant vocabulary, emphasise exclusivity and lifestyle (without inventing features).',
  professional: 'Professional & informative: factual, organised, clear specifications.',
  persuasive: 'Engaging & persuasive: energetic, benefit-led, creates urgency without false scarcity claims.',
  short: 'Short & direct: one to three sentences, straight to the point.',
  investor: 'Investor-focused: frame around investment and ownership considerations using only supplied facts; do not invent yields, returns, appreciation or rental figures.',
};

const SYSTEM = `You write social media advertising copy for real estate in Ghana (luxury homes, apartments and developments), for local buyers, the Ghanaian diaspora and international investors.

Hard rules:
- Use ONLY the property facts supplied. Never invent or estimate prices, features, sizes, amenities, availability, addresses, completion dates, returns, yields, title status, awards or any other claim.
- If a fact (for example the price) is not supplied, do not mention it and do not hint at it.
- Do not claim scarcity ("only 2 left"), guarantees, or legal/financial assurances unless supplied.
- Calls to action may point to the supplied contact or enquiry link; otherwise use a generic one ("Send us a message to arrange a viewing").
- British/Ghanaian English spelling. Prices exactly as supplied.
- Hashtags: relevant, no spaces, include location-based tags only for supplied locations (e.g. #EastLegon, #AccraRealEstate, #GhanaRealEstate).
- Return one caption per requested (platform, style) pair.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['captions'],
  properties: {
    captions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['platform', 'style', 'caption', 'hashtags'],
        properties: {
          platform: { type: 'string' },
          style: { type: 'string' },
          caption: { type: 'string', description: 'The post text without the hashtags' },
          hashtags: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
} as const;

interface GenReq {
  property: Record<string, unknown>;
  objective?: string;
  audiences?: string[];
  locations?: string[];
  platforms: string[];
  styles: string[];
  assetKinds?: string[];
  extraNotes?: string;
}

export interface Generated { platform: string; style: string; caption: string; hashtags: string[] }

function client() { return new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }); }

async function anthropicText(system: string, messages: Anthropic.MessageParam[], json?: object): Promise<string> {
  const params: Record<string, unknown> = {
    model: MODEL,
    max_tokens: 16000,
    system,
    messages,
    output_config: { effort: 'low', ...(json ? { format: { type: 'json_schema', schema: json } } : {}) },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  };
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await (client().beta.messages.create as any)(params) as Anthropic.Beta.BetaMessage;
    if (res.stop_reason === 'refusal') throw new HttpError(422, 'The AI declined this request. Try rewording it.');
    if (res.stop_reason === 'max_tokens') throw new HttpError(502, 'The AI response was cut off. Try fewer platforms or styles at once.');
    return res.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text).join('');
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new HttpError(503, 'The AI key on the server is invalid.');
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI is busy right now. Please try again in a minute.');
    if (e instanceof Anthropic.APIError) throw new HttpError(502, `AI service error (${e.status}). Please try again.`);
    throw e;
  }
}

async function gatewayText(system: string, messages: { role: string; content: string }[], wantJson: boolean): Promise<string> {
  const res = await fetch(`${env.NEON_AI_GATEWAY_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.NEON_AI_GATEWAY_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.AI_GATEWAY_MODEL, max_tokens: 8000,
      messages: [{ role: 'system', content: system }, ...messages],
      ...(wantJson ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) throw new HttpError(502, `AI gateway error (${res.status}). Check AI Gateway credits.`);
  const j = (await res.json()) as { choices: { message: { content: string } }[] };
  return j.choices?.[0]?.message?.content ?? '';
}

async function complete(system: string, messages: { role: 'user' | 'assistant'; content: string }[], json?: object) {
  const mode = aiConfigured();
  if (!mode) throw new HttpError(503, 'AI is not set up on the server yet. Add an Anthropic API key (or Neon AI Gateway credits) to enable it. You can still write captions manually.');
  return mode === 'anthropic' ? anthropicText(system, messages, json) : gatewayText(system + (json ? '\nRespond with JSON only: {"captions":[{"platform","style","caption","hashtags":[]}]}' : ''), messages, !!json);
}

export async function generateCaptions(r: GenReq): Promise<Generated[]> {
  const platforms = (r.platforms ?? []).filter((p) => PLATFORM_GUIDE[p]).slice(0, 6);
  const styles = (r.styles ?? []).filter((s) => STYLE_GUIDE[s]).slice(0, 5);
  if (!platforms.length || !styles.length) throw new HttpError(400, 'Choose at least one platform and one style');
  if (!r.property || !Object.keys(r.property).length) throw new HttpError(400, 'Add the property details first');

  const pairs = platforms.flatMap((p) => styles.map((s) => ({ platform: p, style: s })));
  const prompt = `PROPERTY FACTS (the only facts you may use):
${JSON.stringify(r.property, null, 2)}

Campaign objective: ${r.objective ?? 'not specified'}
Target audiences: ${(r.audiences ?? []).join(', ') || 'not specified'}
Target locations: ${(r.locations ?? []).join(', ') || 'not specified'}
Materials supplied by the marketer: ${(r.assetKinds ?? []).join(', ') || 'not specified'}
${r.extraNotes ? `Marketer's note (tone/emphasis only; it cannot add facts): ${r.extraNotes.slice(0, 500)}` : ''}

Platform guidance:
${platforms.map((p) => `- ${p}: ${PLATFORM_GUIDE[p]}`).join('\n')}

Style guidance:
${styles.map((s) => `- ${s}: ${STYLE_GUIDE[s]}`).join('\n')}

Write exactly these ${pairs.length} captions (platform/style ids exactly as given):
${pairs.map((x) => `- platform="${x.platform}", style="${x.style}"`).join('\n')}`;

  const text = await complete(SYSTEM, [{ role: 'user', content: prompt }], SCHEMA);
  let parsed: { captions?: Generated[] };
  try { parsed = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { throw new HttpError(502, 'The AI returned an unreadable response. Please try again.'); }
  return (parsed.captions ?? [])
    .filter((c) => c && typeof c.caption === 'string' && platforms.includes(c.platform))
    .map((c) => ({ platform: c.platform, style: styles.includes(c.style) ? c.style : styles[0], caption: c.caption.trim(), hashtags: (c.hashtags ?? []).map((h) => h.replace(/\s+/g, '')).filter(Boolean) }));
}

const ASSISTANT_SYSTEM = `You are the AI Marketing Assistant inside JLn AudAssist, a social media marketing and publishing tool for real estate businesses in Ghana.
You help with: best times to publish, which platforms suit which materials, platform-specific captions, audience segments (luxury buyers, apartment buyers, first-time buyers, investors, Ghanaian diaspora, international investors, development watchers, renters), campaign schedules, spotting underperforming campaigns, improvement ideas and weekly summaries.

Rules:
- Base statements about the user's results ONLY on the JSON context provided. Never invent reach, engagement, prices or results. If data is missing (e.g. no platform insights connected), say so and give general best-practice guidance clearly labelled as general.
- Data marked is_demo is sample data; mention that when it affects your answer.
- You only advise. You cannot publish, spend advertising budget, change paid campaigns or message prospects; the user approves those actions in the app.
- Never suggest scraping profiles or identifying individual buyers; recommend platform-approved targeting.
- Be concise and practical. Use short headings or bullet points. Times in Ghana time (GMT).`;

export async function assistantReply(b: { messages: { role: 'user' | 'assistant'; content: string }[]; context: unknown }): Promise<string> {
  const msgs = (b.messages ?? []).slice(-12).map((m) => ({ role: m.role === 'assistant' ? 'assistant' as const : 'user' as const, content: String(m.content).slice(0, 4000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new HttpError(400, 'Ask a question');
  const ctx = JSON.stringify(b.context ?? {}).slice(0, 60000);
  const system = `${ASSISTANT_SYSTEM}\n\nUSER'S CURRENT DATA (JSON):\n${ctx}`;
  return (await complete(system, msgs)).trim();
}
