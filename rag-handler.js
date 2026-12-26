/* AMY Electric — Semantic RAG handler (Workers AI + Cloudflare Vectorize).
 *
 * Route:
 *   POST /api/ask   { "question": "...", "topK": 5 }
 *   GET  /api/ask?q=...
 *
 * Requires env.AI (bound in wrangler.jsonc) and env.VECTORIZE (index name:
 * `amy-electric-rag`, 384 dims, cosine). When VECTORIZE is not yet bound,
 * returns HTTP 503 with a clear JSON message so the rest of the Worker keeps
 * serving normally.
 */

export const EMBED_MODEL = '@cf/baai/bge-small-en-v1.5';
export const CHAT_MODEL = '@cf/meta/llama-3.1-8b-instruct';
export const MIN_SCORE = 0.45;
export const MAX_QUESTION_LEN = 400;
export const DEFAULT_TOP_K = 5;
export const MAX_TOP_K = 8;

const SYSTEM_PROMPT = [
  'You are the helpful site assistant for AMY Electric (California C-10 #981578, EVITP #4051604, (818) 302-5614, info@amyelectric.com).',
  'Answer ONLY using the provided Context snippets from amyelectric.com.',
  'If the Context does not contain enough information, say so plainly and suggest calling (818) 302-5614 or requesting a quote at /get-quote.',
  'Keep answers concise (2-5 sentences), cite relevant page paths from the context (for example /ev-charger-installation), and never promise LADWP rebates for non-LADWP cities (Burbank, Glendale, Pasadena, or SCE territories).',
  'Prices mentioned are indicative and confirmed on site.',
].join(' ');

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function clampTopK(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_TOP_K;
  return Math.max(1, Math.min(MAX_TOP_K, Math.floor(n)));
}

function formatSources(matches) {
  return matches
    .filter((m) => m && typeof m.score === 'number' && m.score >= MIN_SCORE && m.metadata)
    .map((m) => ({
      title: String(m.metadata.title || m.metadata.url || 'AMY Electric').slice(0, 160),
      url: String(m.metadata.url || '/'),
      score: Math.round(m.score * 1000) / 1000,
      snippet: String(m.metadata.text || '').slice(0, 700),
    }));
}

export async function handleRagAsk(request, env) {
  const method = (request.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  let question = '';
  let topK = DEFAULT_TOP_K;

  if (method === 'GET') {
    const url = new URL(request.url);
    question = (url.searchParams.get('q') || '').trim();
    topK = clampTopK(url.searchParams.get('topK'));
  } else {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400);
    }
    question = typeof body?.question === 'string' ? body.question.trim() : '';
    topK = clampTopK(body?.topK);
  }

  if (!question) {
    return jsonResponse({ ok: false, error: 'question is required' }, 400);
  }
  if (question.length > MAX_QUESTION_LEN) {
    return jsonResponse({ ok: false, error: `question must be at most ${MAX_QUESTION_LEN} characters` }, 400);
  }

  if (!env || !env.AI || !env.VECTORIZE) {
    return jsonResponse(
      { ok: false, error: 'Semantic search is not configured yet (missing AI or VECTORIZE binding).' },
      503
    );
  }

  try {
    const embedResult = await env.AI.run(EMBED_MODEL, { text: [question] });
    const vector = embedResult && Array.isArray(embedResult.data) ? embedResult.data[0] : null;
    if (!Array.isArray(vector) || vector.length === 0) {
      return jsonResponse({ ok: false, error: 'Failed to embed question' }, 502);
    }

    const queryResult = await env.VECTORIZE.query(vector, {
      topK,
      returnMetadata: 'all',
    });
    const matches = queryResult && Array.isArray(queryResult.matches) ? queryResult.matches : [];
    const sources = formatSources(matches);

    if (sources.length === 0) {
      return jsonResponse({
        ok: true,
        question,
        answer:
          "I couldn't find a close match for that on amyelectric.com. Please call (818) 302-5614 or visit /get-quote so we can help directly.",
        sources: [],
        model: CHAT_MODEL,
      });
    }

    const context = sources
      .map((s, i) => `Source ${i + 1} (${s.url} — ${s.title}):\n${s.snippet}`)
      .join('\n\n');

    const aiResult = await env.AI.run(CHAT_MODEL, {
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `Context:\n${context}\n\nQuestion:\n${question}` },
      ],
      max_tokens: 350,
    });

    const answer = typeof aiResult?.response === 'string'
      ? aiResult.response.trim()
      : "I couldn't generate an answer right now. Please call (818) 302-5614 or visit /get-quote.";

    return jsonResponse({
      ok: true,
      question,
      answer,
      sources: sources.map(({ title, url, score, snippet }) => ({
        title,
        url,
        score,
        snippet: snippet.slice(0, 240),
      })),
      model: CHAT_MODEL,
    });
  } catch (err) {
    console.error('RAG error:', err);
    return jsonResponse({ ok: false, error: 'Semantic search error' }, 502);
  }
}
