#!/usr/bin/env node
/* Regression tests for Phase 1 P0 lead-conversion & tracking fixes.
 * Run: node --test scripts/test-phase1-funnel.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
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

describe('form wiring in 03-forms.js and built site.min.js', () => {
  it('parses built js/site.min.js cleanly and binds all 3 form IDs', () => {
    const src03 = read('js/src/03-forms.js');
    const siteMin = read('js/site.min.js');
    new vm.Script(siteMin, { filename: 'js/site.min.js' });

    for (const id of ['quote-form', 'quick-form', 'estimate-form']) {
      assert.ok(src03.includes(`handleForm('${id}', '${id}-success')`), `03-forms.js binds ${id}`);
      assert.ok(
        siteMin.includes(`handleForm('${id}','${id}-success')`) || siteMin.includes(`handleForm('${id}', '${id}-success')`),
        `site.min.js binds ${id}`,
      );
    }
  });
});

describe('first-party /api/events conversion beacons in 02-analytics.js', () => {
  it('includes /api/events and all 4 allowed conversion events in source and built bundle', () => {
    const src02 = read('js/src/02-analytics.js');
    const siteMin = read('js/site.min.js');
    for (const needle of ['/api/events', 'phone_click', 'cta_click', 'form_submit', 'lead_accepted']) {
      assert.ok(src02.includes(needle), `02-analytics.js has ${needle}`);
      assert.ok(siteMin.includes(needle), `site.min.js has ${needle}`);
    }
  });

  it('emits lead_accepted beacon to /api/events via navigator.sendBeacon', () => {
    const sent = [];
    const windowObj = {
      location: { pathname: '/contact', search: '', hash: '' },
      AMY_LAST_SUBMITTED_DATA: { service: 'panel-upgrade', city: 'Burbank' },
    };
    const sandbox = {
      window: windowObj,
      document: {
        referrer: '',
        addEventListener: () => {},
        querySelectorAll: () => [],
      },
      navigator: {
        sendBeacon: (url, body) => {
          sent.push({ url, body: JSON.parse(body) });
          return true;
        },
      },
      URLSearchParams,
      Date,
      JSON,
      String,
    };
    vm.createContext(sandbox);
    vm.runInContext(read('js/src/02-analytics.js'), sandbox, { filename: '02-analytics.js' });
    assert.equal(typeof windowObj.fireLeadAccepted, 'function');
    windowObj.fireLeadAccepted('quick-form');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, '/api/events');
    assert.deepEqual(sent[0].body, {
      event: 'lead_accepted',
      label: 'quick-form',
      page: '/contact',
    });
  });
});

describe('HTML & schema hygiene fixes', () => {
  it('no production HTML file contains literal <head>\\n', () => {
    for (const rel of productionHtmlFiles()) {
      const html = read(rel);
      assert.ok(!html.includes('<head>\\n'), `${rel} must not contain literal <head>\\n`);
    }
  });

  it('get-quote.html fixes FAQ pricing, landmark, mobile hamburger, and sticky CTA', () => {
    const html = read('get-quote.html');
    assert.ok(!html.includes('$250-$1,500'), 'contradictory consultation fee removed');
    assert.ok(html.includes('<main id="main-content">'), 'main landmark present');
    assert.ok(html.includes('class="hamburger"'), 'mobile hamburger present');
    assert.ok(html.includes('href="#lead-wizard"'), 'sticky bar targets wizard');
  });

  it('contact.html and about.html have clean breadcrumbs and no duplicate footer links', () => {
    const contact = read('contact.html');
    const about = read('about.html');
    assert.ok(contact.includes('"https://amyelectric.com/contact"'), 'contact BreadcrumbList points to /contact');
    assert.ok(!contact.includes('"https://amyelectric.com/about"'), 'contact BreadcrumbList does not point to /about');
    assert.equal((contact.match(/href="about">About Us<\/a>/g) || []).length, 1, 'contact footer has 1 About Us link');
    assert.equal((about.match(/href="about">About Us<\/a>/g) || []).length, 1, 'about footer has 1 About Us link');
  });

  it('contractors-commercial.html embeds B2B bid form with file upload', () => {
    const html = read('contractors-commercial.html');
    assert.ok(html.includes('id="estimate-form"'), 'embedded estimate-form present');
    assert.ok(html.includes('name="request_type" value="b2b"'), 'b2b request_type present');
    assert.ok(html.includes('data-upload-input'), 'file upload input present');
    assert.ok(html.includes('aria-hidden="true"'), 'honeypot uses aria-hidden attribute');
  });
});

describe('worker.js A2A answers & Santa Monica 30C copy', () => {
  it('a2aAnswer reflects current $1,000 LADWP rebate and expired 30C credit', () => {
    let src = read('worker.js').replace(/^import .*$/gm, '').replace('export default', 'const __EXPORT_DEFAULT =');
    src += '\nthis.__a2aAnswer = a2aAnswer;';
    const ctx = { URL, Response, Headers, console, TextEncoder, TextDecoder };
    vm.createContext(ctx);
    vm.runInContext(src, ctx, { filename: 'worker.js' });

    const rebateAns = ctx.__a2aAnswer('What LADWP rebates or 30c tax credits apply?');
    assert.ok(rebateAns.includes('$1,000'), 'mentions $1,000 LADWP rebate');
    assert.ok(rebateAns.includes('June 30, 2026'), 'notes 30C expiration');
    assert.ok(!rebateAns.includes('through 2032'), 'removed expired 2032 30C claim');

    const evAns = ctx.__a2aAnswer('Tell me about Tesla Level 2');
    assert.ok(evAns.includes('$1,000'), 'EV answer mentions $1,000 rebate');
    assert.ok(!evAns.includes('up to $500'), 'removed stale $500 rebate');

    const evPriceAns = ctx.__a2aAnswer('How much is an EV charger install?');
    assert.ok(evPriceAns.includes('$350 to $600'), 'general price answer lists canonical NEMA range');
    assert.ok(!evPriceAns.includes('$350 to $900'), 'removed stale $350 to $900 range');
  });

  it('electrician-santa-monica.html does not claim expired 30C still applies', () => {
    const html = read('electrician-santa-monica.html');
    assert.ok(!html.includes('also applies'), 'removed stale 30C applies claim');
    assert.ok(html.includes('June 30, 2026'), 'notes 30C ended June 30, 2026');
  });
});
