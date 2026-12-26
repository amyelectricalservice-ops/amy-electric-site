import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { CHAT_MODEL, EMBED_MODEL, handleRagAsk } from '../rag-handler.js';
import { buildCorpus, chunkText, extractPage } from './build-rag-corpus.mjs';

test('handleRagAsk validates method and question', async () => {
  const methodRes = await handleRagAsk(new Request('https://amyelectric.com/api/ask', { method: 'DELETE' }), {});
  assert.equal(methodRes.status, 405);

  const emptyRes = await handleRagAsk(new Request('https://amyelectric.com/api/ask?q='), {});
  assert.equal(emptyRes.status, 400);

  const longRes = await handleRagAsk(
    new Request('https://amyelectric.com/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'a'.repeat(401) }),
    }),
    {}
  );
  assert.equal(longRes.status, 400);
});

test('handleRagAsk returns 503 when AI or VECTORIZE binding is missing', async () => {
  const res = await handleRagAsk(
    new Request('https://amyelectric.com/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'How much is a 200A panel upgrade?' }),
    }),
    { AI: {} }
  );
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.equal(body.ok, false);
});

test('handleRagAsk embeds query, filters low-score chunks, and grounds LLM response', async () => {
  const aiCalls = [];
  let vectorQueryArgs = null;
  const env = {
    AI: {
      async run(model, input) {
        aiCalls.push({ model, input });
        if (model === EMBED_MODEL) return { data: [[0.1, 0.2, 0.3]] };
        if (model === CHAT_MODEL) {
          return { response: 'A 200A panel upgrade typically costs $2,500–$4,500 (/panel-upgrade).' };
        }
        throw new Error(`unexpected model ${model}`);
      },
    },
    VECTORIZE: {
      async query(vec, opts) {
        vectorQueryArgs = { vec, opts };
        return {
          matches: [
            {
              score: 0.89,
              metadata: {
                url: '/panel-upgrade',
                title: '200A Panel Upgrade',
                text: 'Typical 200A panel upgrades range from $2,500 to $4,500 including permit.',
              },
            },
            {
              score: 0.21,
              metadata: {
                url: '/blog/unrelated',
                title: 'Unrelated',
                text: 'Low relevance chunk that must be filtered out.',
              },
            },
          ],
        };
      },
    },
  };

  const res = await handleRagAsk(
    new Request('https://amyelectric.com/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'How much is a 200A breaker box upgrade?', topK: 3 }),
    }),
    env
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.sources.length, 1);
  assert.equal(body.sources[0].url, '/panel-upgrade');
  assert.equal(vectorQueryArgs.opts.topK, 3);
  assert.equal(aiCalls.length, 2);
  assert.ok(aiCalls[1].input.messages[1].content.includes('/panel-upgrade'));
  assert.ok(!aiCalls[1].input.messages[1].content.includes('/blog/unrelated'));
});

test('handleRagAsk returns honest fallback without calling LLM when no chunk meets score threshold', async () => {
  const aiCalls = [];
  const env = {
    AI: {
      async run(model) {
        aiCalls.push(model);
        return { data: [[0.5, 0.5]] };
      },
    },
    VECTORIZE: {
      async query() {
        return { matches: [{ score: 0.1, metadata: { url: '/x', title: 'X', text: 'nope' } }] };
      },
    },
  };

  const res = await handleRagAsk(new Request('https://amyelectric.com/api/ask?q=quantum+teleportation'), env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.deepEqual(body.sources, []);
  assert.deepEqual(aiCalls, [EMBED_MODEL]);
  assert.ok(body.answer.includes('(818) 302-5614'));
});

test('build-rag-corpus extracts text, skips noindex pages, and chunks with overlap', () => {
  const skipped = extractPage('<meta name="robots" content="noindex,follow"><body>' + 'word '.repeat(50) + '</body>', 'alias.html');
  assert.equal(skipped, null);

  const page = extractPage(
    '<title>EV Charger</title><body><header>nav</header><main><p>' +
      'EV charger installation in Los Angeles costs $350-$1,200. '.repeat(25) +
      '</p></main><footer>foot</footer></body>',
    'ev-charger-installation.html'
  );
  assert.ok(page);
  assert.equal(page.url, '/ev-charger-installation');
  assert.ok(!page.text.includes('foot'));
  const chunks = chunkText(page.text, 200, 40, 4);
  assert.ok(chunks.length >= 2 && chunks.length <= 4);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'amy-rag-'));
  try {
    fs.writeFileSync(
      path.join(tmp, 'panel-upgrade.html'),
      '<title>Panel Upgrade</title><body><p>' + '200A panel upgrade licensed C-10 electrician. '.repeat(10) + '</p></body>'
    );
    fs.writeFileSync(
      path.join(tmp, 'skip.html'),
      '<meta name="robots" content="noindex"><body><p>' + 'alias page '.repeat(20) + '</p></body>'
    );
    const corpus = buildCorpus(tmp);
    assert.equal(corpus.pages, 1);
    assert.ok(corpus.chunks >= 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
