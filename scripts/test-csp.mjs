import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');

function listHtmlFiles() {
  const dirs = ['', 'blog', 'case-studies'];
  const files = [];
  for (const dir of dirs) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    for (const entry of fs.readdirSync(full)) {
      if (entry.endsWith('.html')) files.push(path.join(dir, entry));
    }
  }
  return files.sort();
}

function readCspHeader() {
  const headers = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8');
  const m = headers.match(/^\s*Content-Security-Policy:\s*(.+)$/m);
  assert.ok(m, '_headers must define Content-Security-Policy');
  return m[1].trim();
}

function directiveMap(csp) {
  const map = new Map();
  for (const part of csp.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const [name, ...values] = trimmed.split(/\s+/);
    map.set(name, values);
  }
  return map;
}

test('CSP header enforces hash-based script-src and stays under Cloudflare 2000-byte limit', () => {
  const csp = readCspHeader();
  assert.ok(
    Buffer.byteLength(csp, 'utf8') < 2000,
    `CSP value is ${Buffer.byteLength(csp, 'utf8')} bytes (Cloudflare limit is 2000)`
  );

  const dirs = directiveMap(csp);
  const scriptSrc = dirs.get('script-src') || [];
  assert.ok(!scriptSrc.includes("'unsafe-inline'"), "script-src must not allow 'unsafe-inline'");
  assert.ok(!scriptSrc.includes("'unsafe-eval'"), "script-src must not allow 'unsafe-eval'");
  assert.deepEqual(dirs.get('object-src'), ["'none'"]);
  assert.deepEqual(dirs.get('base-uri'), ["'none'"]);
  assert.deepEqual(dirs.get('frame-ancestors'), ["'none'"]);
});

test('all HTML pages have zero inline event handlers, zero javascript: URLs, and hashed inline scripts', () => {
  const csp = readCspHeader();
  const scriptSrc = new Set(directiveMap(csp).get('script-src') || []);
  const htmlFiles = listHtmlFiles();
  assert.ok(htmlFiles.length > 300, `expected >300 HTML files, found ${htmlFiles.length}`);

  const inlineHandlers = [];
  const jsUrls = [];
  const missingHashes = new Map();
  const seenHashes = new Set();

  const scriptRe = /<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/gi;
  const handlerRe = /\b(on[a-z]+)\s*=\s*("[^"]*"|'[^']*')/gi;
  const jsUrlRe = /\bhref\s*=\s*["']\s*javascript:/gi;

  for (const rel of htmlFiles) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    let m;
    while ((m = handlerRe.exec(content)) !== null) {
      inlineHandlers.push(`${rel}: ${m[1]}=${m[2].slice(0, 60)}`);
    }
    while ((m = jsUrlRe.exec(content)) !== null) {
      jsUrls.push(rel);
    }
    while ((m = scriptRe.exec(content)) !== null) {
      const body = m[1];
      if (!body.trim()) continue;
      const hash = `'sha256-${crypto.createHash('sha256').update(body, 'utf8').digest('base64')}'`;
      seenHashes.add(hash);
      if (!scriptSrc.has(hash) && !missingHashes.has(hash)) {
        missingHashes.set(hash, rel);
      }
    }
  }

  assert.deepEqual(inlineHandlers, [], `Found inline event handlers:\n${inlineHandlers.slice(0, 10).join('\n')}`);
  assert.deepEqual(jsUrls, [], `Found javascript: URLs in: ${jsUrls.join(', ')}`);
  assert.equal(
    missingHashes.size,
    0,
    `Missing script-src SHA-256 hashes:\n${[...missingHashes.entries()].map(([h, f]) => `  ${h} (${f})`).join('\n')}`
  );

  // Also ensure there are no stale sha256 hashes left in _headers.
  const stale = [...scriptSrc].filter((v) => v.startsWith("'sha256-") && !seenHashes.has(v));
  assert.deepEqual(stale, [], `Stale script-src hashes in _headers: ${stale.join(', ')}`);
});
