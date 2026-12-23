#!/usr/bin/env node
/* Embed data/rag-corpus.json via Cloudflare Workers AI REST API and emit
 * NDJSON suitable for `wrangler vectorize insert`.
 *
 * Prerequisites:
 *   1. node scripts/build-rag-corpus.mjs
 *   2. npx wrangler vectorize create amy-electric-rag --dimensions=384 --metric=cosine
 *   3. CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... node scripts/index-rag-vectorize.mjs
 *   4. npx wrangler vectorize insert amy-electric-rag --file=data/rag-vectors.ndjson
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CORPUS_PATH = path.join(ROOT, 'data', 'rag-corpus.json');
const OUT_PATH = path.join(ROOT, 'data', 'rag-vectors.ndjson');
const EMBED_MODEL = '@cf/baai/bge-small-en-v1.5';
const BATCH_SIZE = 50;

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const apiToken = process.env.CLOUDFLARE_API_TOKEN;

if (!fs.existsSync(CORPUS_PATH)) {
  console.error('Missing data/rag-corpus.json. Run: node scripts/build-rag-corpus.mjs');
  process.exit(1);
}
if (!accountId || !apiToken) {
  console.error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to generate embeddings.');
  process.exit(1);
}

const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));
const docs = corpus.documents || [];
const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${EMBED_MODEL}`;

const out = fs.createWriteStream(OUT_PATH, { encoding: 'utf8' });
let written = 0;

for (let i = 0; i < docs.length; i += BATCH_SIZE) {
  const batch = docs.slice(i, i + BATCH_SIZE);
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text: batch.map((d) => `${d.title}\n\n${d.text}`) }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`Workers AI error at batch ${i}: ${res.status} ${errText}`);
    process.exit(1);
  }

  const json = await res.json();
  const vectors = json && json.result && Array.isArray(json.result.data) ? json.result.data : null;
  if (!vectors || vectors.length !== batch.length) {
    console.error(`Unexpected embedding response shape at batch ${i}`);
    process.exit(1);
  }

  for (let j = 0; j < batch.length; j += 1) {
    const d = batch[j];
    const record = {
      id: d.id,
      values: vectors[j],
      metadata: {
        url: d.url,
        title: d.title,
        text: d.text.slice(0, 700),
      },
    };
    out.write(JSON.stringify(record) + '\n');
    written += 1;
  }

  console.log(`Embedded ${written}/${docs.length}`);
}

await new Promise((resolve, reject) => {
  out.end((err) => (err ? reject(err) : resolve()));
});
console.log(`Wrote ${path.relative(ROOT, OUT_PATH)} (${written} vectors).`);
console.log('Upload with: npx wrangler vectorize insert amy-electric-rag --file=data/rag-vectors.ndjson');
