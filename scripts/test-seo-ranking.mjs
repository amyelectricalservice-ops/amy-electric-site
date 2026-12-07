#!/usr/bin/env node
/* Regression tests for the Phase A-D SEO, CWV CLS, internal link, and a11y fixes.
 * Run: node --test scripts/test-seo-ranking.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

function productionHtmlFiles() {
  const dirs = ['.', 'blog', 'case-studies'];
  const out = [];
  for (const d of dirs) {
    const full = join(root, d);
    for (const name of readdirSync(full)) {
      if (name.endsWith('.html')) out.push(d === '.' ? name : `${d}/${name}`);
    }
  }
  return out;
}

describe('header CLS & font-weight alignment', () => {
  it('uses font-weight 700 (not 600) on nav links and .nav-more summary', () => {
    const src = read('css/src/02-header.css');
    const minCss = read('css/style.min.css');
    assert.match(src, /nav a \{[^}]*font-weight:\s*700;[^}]*white-space:\s*nowrap;/s);
    assert.match(src, /\.nav-more > summary \{[^}]*font-weight:\s*700;/s);
    assert.ok(minCss.includes('nav a{'), 'minified CSS has nav a');
    assert.ok(!minCss.includes('nav a{font-family:var(--cond);font-weight:600'), 'no weight 600 on nav a');
  });

  it('includes /*nav-cls-fix*/ in every production HTML file with an inline <style>', () => {
    for (const rel of productionHtmlFiles()) {
      const html = read(rel);
      if (html.includes('<style>')) {
        assert.ok(html.includes('/*nav-cls-fix*/'), `${rel} has /*nav-cls-fix*/`);
      }
    }
  });
});

describe('sticky-bar accessibility (WCAG 2.5.3 label-content-name-mismatch)', () => {
  it('no production HTML file uses old mismatching Call/Text aria-labels', () => {
    for (const rel of productionHtmlFiles()) {
      const html = read(rel);
      assert.ok(!html.includes('aria-label="Call AMY Electric at (818) 302-5614"'), `${rel} call aria-label updated`);
      assert.ok(!html.includes('aria-label="Text AMY Electric"'), `${rel} text aria-label updated`);
    }
  });
});

describe('metadata, robots.txt, and redirect chain fixes', () => {
  it('electrical-troubleshooting and generator-installation no longer carry ceiling-fan descriptions', () => {
    for (const rel of ['electrical-troubleshooting.html', 'generator-installation.html']) {
      const html = read(rel);
      const metas = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description|twitter:description)["'][^>]*>/gi) || [];
      assert.ok(metas.length >= 1, `${rel} has description metas`);
      for (const m of metas) {
        assert.ok(!m.toLowerCase().includes('ceiling fan'), `${rel} meta must not mention ceiling fan: ${m}`);
      }
    }
  });

  it('robots.txt allows AI search grounding input', () => {
    const robots = read('robots.txt');
    assert.ok(robots.includes('ai-input=yes'));
    assert.ok(!robots.includes('ai-input=no'));
  });

  it('_redirects has zero 2-hop redirect chains', () => {
    const map = new Map();
    for (const raw of read('_redirects').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const parts = line.split(/\s+/);
      if (parts.length >= 2) map.set(parts[0], parts[1]);
    }
    for (const [src, dst] of map.entries()) {
      assert.ok(!map.has(dst), `redirect chain detected: ${src} -> ${dst} -> ${map.get(dst)}`);
    }
  });
});

describe('case-studies indexability & sitemap parity', () => {
  it('all 9 photo-backed case-studies pages are indexed and included in sitemap.xml (>=300 URLs)', () => {
    const sm = read('sitemap.xml');
    const locs = sm.match(/<loc>/g) || [];
    assert.ok(locs.length >= 300, `sitemap has ${locs.length} URLs (must stay >=300)`);
    assert.ok(sm.includes('https://amyelectric.com/case-studies/</loc>'), 'sitemap includes /case-studies/ hub');

    const csFiles = readdirSync(join(root, 'case-studies')).filter((f) => f.endsWith('.html'));
    assert.equal(csFiles.length, 9);
    for (const f of csFiles) {
      const html = read(`case-studies/${f}`);
      assert.ok(html.includes('content="index, follow"'), `case-studies/${f} is indexable`);
      assert.ok(html.includes('../img/gallery/'), `case-studies/${f} includes real gallery photo(s)`);
      if (f !== 'index.html') {
        const slug = f.replace(/\.html$/, '');
        assert.ok(sm.includes(`https://amyelectric.com/case-studies/${slug}</loc>`), `sitemap includes /case-studies/${slug}`);
      }
    }
  });
});

describe('no core service/contact orphan pages', () => {
  it('every key hub/service page has at least 1 internal link across production HTML', () => {
    const allHtml = productionHtmlFiles().map((rel) => read(rel)).join('\n');
    for (const slug of [
      'contact',
      'electrical-troubleshooting',
      'generator-installation',
      'ev-charger-vs-panel-upgrade',
      'ladwp-electrical-guide',
      'adu-electrical',
      'federal-pacific-zinsco-panel-replacement',
    ]) {
      const re = new RegExp(`href="(?:\\.\\./|/)?${slug}"`);
      assert.ok(re.test(allHtml), `${slug} has at least 1 internal link`);
    }
  });
});

describe('technical SEO polish (head bytes, get-quote noscript, blog hub, 48px touch targets, IndexNow)', () => {
  it('places <meta charset> within first 1024 bytes and viewport within first 2000 bytes across production HTML', () => {
    for (const rel of productionHtmlFiles()) {
      const html = read(rel);
      const charsetIdx = html.search(/<meta\s+charset=/i);
      const viewportIdx = html.search(/<meta\s+name=["']viewport["']/i);
      assert.ok(charsetIdx !== -1, `${rel} has <meta charset>`);
      assert.ok(viewportIdx !== -1, `${rel} has <meta name="viewport">`);
      const charsetByte = Buffer.byteLength(html.slice(0, charsetIdx), 'utf8');
      const viewportByte = Buffer.byteLength(html.slice(0, viewportIdx), 'utf8');
      assert.ok(charsetByte <= 1024, `${rel} charset at byte ${charsetByte} > 1024`);
      assert.ok(viewportByte <= 2000, `${rel} viewport at byte ${viewportByte} > 2000`);
    }
  });

  it('get-quote.html Step 1 provides a <noscript> fallback with contact & phone links', () => {
    const html = read('get-quote.html');
    const step1 = html.match(/<div class="step[^"]*" data-wizard-step="1">([\s\S]*?)<\/div>\s*<!--|\<div class="step[^"]*" data-wizard-step="1">([\s\S]*?)data-wizard-step="2"/);
    assert.ok(step1, 'found get-quote Step 1');
    const chunk = step1[0];
    assert.ok(chunk.includes('<noscript>'), 'Step 1 has <noscript> fallback');
    assert.ok(/href="(?:\/)?contact"/.test(chunk), 'Step 1 noscript links to contact');
    assert.ok(chunk.includes('href="tel:18183025614"'), 'Step 1 noscript links to tel:18183025614');
  });

  it('blog/index.html links to every indexable blog post (0 orphans)', () => {
    const hub = read('blog/index.html');
    const posts = readdirSync(join(root, 'blog')).filter((f) => f.endsWith('.html') && f !== 'index.html');
    for (const f of posts) {
      const postHtml = read(`blog/${f}`);
      if (/content=["']noindex/i.test(postHtml)) continue;
      const slug = f.replace(/\.html$/, '');
      const linked = hub.includes(`href="${slug}"`) || hub.includes(`href="/blog/${slug}"`) || hub.includes(`href="${f}"`);
      assert.ok(linked, `blog/index.html links to ${slug}`);
    }
  });

  it('uses 48px mobile touch targets across 10-responsive.css, style.min.css, generate-city-pages.py, and inline HTML', () => {
    const src = read('css/src/10-responsive.css');
    const minCss = read('css/style.min.css');
    const genCity = read('scripts/generate-city-pages.py');
    assert.ok(src.includes('min-height: 48px;') && src.includes('min-width: 48px;'));
    assert.ok(!src.includes('44px'));
    assert.ok(minCss.includes('min-height:48px;min-width:48px'));
    assert.ok(!minCss.includes('.hamburger{width:44px;height:44px'));
    assert.ok(genCity.includes('min-height:48px;min-width:48px'));
    assert.ok(!genCity.includes('min-height:44px'));
    assert.ok(!genCity.includes('.hamburger{width:44px'));

    for (const rel of productionHtmlFiles()) {
      const html = read(rel);
      if (html.includes('/*touch-targets*/')) {
        assert.ok(html.includes('min-height:48px;min-width:48px'), `${rel} updated to 48px`);
        assert.ok(!html.includes('min-height:44px;min-width:44px'), `${rel} has no 44px touch-target`);
      }
    }
  });

  it('scripts/notify-indexnow.sh parses sitemap.xml dynamically', () => {
    const sh = read('scripts/notify-indexnow.sh');
    assert.ok(sh.includes('sitemap.xml'), 'reads sitemap.xml');
    assert.ok(sh.includes('--dry-run'), 'supports --dry-run');
  });
});

describe('AI search visibility pages & Winnetka NAP snippets', () => {
  it('index.html and contact.html meta descriptions include Winnetka, CA 91306', () => {
    for (const rel of ['index.html', 'contact.html']) {
      const html = read(rel);
      const m = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
      assert.ok(m, `${rel} has meta description`);
      assert.ok(m[1].includes('Winnetka, CA 91306'), `${rel} meta description includes Winnetka, CA 91306`);
    }
  });

  it('panel-upgrade-winnetka and ladwp-meter-spot-service-release exist in sitemap with tables & schema', () => {
    const sm = read('sitemap.xml');
    for (const slug of ['panel-upgrade-winnetka', 'ladwp-meter-spot-service-release']) {
      const html = read(`${slug}.html`);
      assert.ok(sm.includes(`https://amyelectric.com/${slug}</loc>`), `${slug} in sitemap.xml`);
      assert.ok(html.includes('id="quick-answer"'), `${slug} has #quick-answer`);
      assert.ok(html.includes('<table'), `${slug} has HTML table`);
      assert.ok(html.includes('20628 Londelius St'), `${slug} includes street NAP`);
      assert.ok(html.includes('91306'), `${slug} includes 91306 ZIP`);
      assert.ok(html.includes('FAQPage'), `${slug} has FAQPage schema`);
      assert.ok(html.includes('OfferCatalog'), `${slug} has OfferCatalog schema`);
    }
  });

  it('ev-charger-installation-los-angeles includes quick-answer, table, NEC Article 625, EVITP & OfferCatalog', () => {
    const html = read('ev-charger-installation-los-angeles.html');
    assert.ok(html.includes('id="quick-answer"'));
    assert.ok(html.includes('<table'));
    assert.ok(html.includes('Article 625'));
    assert.ok(html.includes('EVITP'));
    assert.ok(html.includes('OfferCatalog'));
  });

  it('emergency-electrician-los-angeles includes quick-answer, 2+ tables, EmergencyService & OfferCatalog', () => {
    const html = read('emergency-electrician-los-angeles.html');
    assert.ok(html.includes('id="quick-answer"'));
    const tables = html.match(/<table\b/gi) || [];
    assert.ok(tables.length >= 2, `expected >= 2 tables, found ${tables.length}`);
    assert.ok(html.includes('EmergencyService'));
    assert.ok(html.includes('OfferCatalog'));
  });
});
