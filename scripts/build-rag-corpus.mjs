#!/usr/bin/env node
/* Build a clean, chunked corpus from AMY Electric's static HTML pages
 * for embedding into Cloudflare Vectorize.
 *
 * Output: data/rag-corpus.json (assets-ignored via .assetsignore).
 * Usage:
 *   node scripts/build-rag-corpus.mjs          # write data/rag-corpus.json
 *   node scripts/build-rag-corpus.mjs --stats  # print counts only
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'rag-corpus.json');
const CHUNK_CHARS = 700;
const CHUNK_OVERLAP = 100;
const MAX_CHUNKS_PER_PAGE = 8;

const HTML_DIRS = ['', 'blog', 'case-studies'];
const SKIP_FILES = new Set(['404.html', 'offline.html', 'seo-audit-report.html']);

export function listIndexableHtml(root = ROOT) {
  const files = [];
  for (const dir of HTML_DIRS) {
    const full = path.join(root, dir);
    if (!fs.existsSync(full)) continue;
    for (const entry of fs.readdirSync(full)) {
      if (!entry.endsWith('.html')) continue;
      if (dir === '' && SKIP_FILES.has(entry)) continue;
      files.push(path.join(dir, entry).replaceAll('\\', '/'));
    }
  }
  return files.sort();
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&middot;/gi, '·')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

export function extractPage(html, relPath) {
  // Skip explicitly noindex pages (aliases, deliberately excluded cities).
  if (/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html)) {
    return null;
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) : relPath;

  const url = relPath === 'index.html'
    ? '/'
    : relPath.endsWith('/index.html')
      ? '/' + relPath.slice(0, -'index.html'.length)
      : '/' + relPath.replace(/\.html$/, '');

  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  let text = bodyMatch ? bodyMatch[1] : html;
  text = text
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header\b[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  text = decodeEntities(text).replace(/\s+/g, ' ').trim();

  if (text.length < 80) return null;
  return { relPath, url, title, text };
}

export function chunkText(text, maxChars = CHUNK_CHARS, overlap = CHUNK_OVERLAP, maxChunks = MAX_CHUNKS_PER_PAGE) {
  const chunks = [];
  let start = 0;
  while (start < text.length && chunks.length < maxChunks) {
    let end = Math.min(text.length, start + maxChars);
    if (end < text.length) {
      const lastSpace = text.lastIndexOf(' ', end);
      if (lastSpace > start + maxChars * 0.6) end = lastSpace;
    }
    const piece = text.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= text.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

export function buildCorpus(root = ROOT) {
  const files = listIndexableHtml(root);
  const docs = [];
  let pages = 0;
  for (const rel of files) {
    const html = fs.readFileSync(path.join(root, rel), 'utf8');
    const page = extractPage(html, rel);
    if (!page) continue;
    pages += 1;
    const chunks = chunkText(page.text);
    chunks.forEach((content, idx) => {
      docs.push({
        id: `${page.url}#${idx}`.replace(/[^a-zA-Z0-9#/_-]/g, '_'),
        url: page.url,
        title: page.title.slice(0, 160),
        chunkIndex: idx,
        text: content,
      });
    });
  }
  return { generatedAt: new Date().toISOString(), pages, chunks: docs.length, documents: docs };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const statsOnly = process.argv.includes('--stats');
  const corpus = buildCorpus(ROOT);
  if (statsOnly) {
    console.log(`pages=${corpus.pages} chunks=${corpus.chunks}`);
  } else {
    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(OUT_FILE, JSON.stringify(corpus));
    console.log(`Wrote ${path.relative(ROOT, OUT_FILE)} (${corpus.pages} pages, ${corpus.chunks} chunks)`);
  }
}
