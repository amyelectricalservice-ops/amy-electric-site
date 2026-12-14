#!/usr/bin/env node
/* Tests for /api/quote-lead (quote-lead-handler.js):
 * - Full EV charger quote submission -> Twilio 4-line SMS, Resend contractor +
 *   homeowner emails, D1 CRM_DB + KV backup persistence
 * - Turnstile verification (fail-closed without token; succeeds with siteverify)
 * - Silent honeypot rejection (200 OK, zero SMS/email/DB calls)
 * - Missing/invalid contact validation (400)
 * - Resilience when Twilio/Resend return 500 (still returns 200 OK + backup)
 *
 * Run: node --test scripts/test-quote-lead.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  handleQuoteLead,
  parseQuoteLeadPayload,
  formatTwilioSms,
  formatContractorEmail,
  formatHomeownerEmail,
} from '../quote-lead-handler.js';

function makeMockD1() {
  const runs = [];
  return {
    runs,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async run() {
              runs.push({ sql, args });
              return { success: true };
            },
            async first() {
              return null;
            },
            async all() {
              return { results: [] };
            },
          };
        },
      };
    },
  };
}

function makeMockKv() {
  const puts = [];
  return {
    puts,
    async put(key, value, opts) {
      puts.push({ key, value: JSON.parse(value), opts });
    },
  };
}

function makeQuoteFormData(overrides = {}) {
  const state = {
    service: 'ev-charger',
    serviceLabel: 'EV Charger Installation',
    charger: 'tesla-wall',
    chargerLabel: 'Tesla Wall Connector',
    panel: '200a',
    panelLabel: '200A',
    distance: 'medium',
    distanceLabel: '25-50 ft',
    location: 'outdoor',
    ladwpRebate: true,
    scopeSummary: 'EV Charger Installation — Tesla Wall Connector · 200A · run 25-50 ft · outdoor · LADWP rebate included',
    grossLow: 650,
    grossHigh: 1500,
    netLow: 0,
    netHigh: 500,
    displayRange: '$650 – $1,500 gross (est. $0 – $500 net after LADWP -$1,000 rebate)',
  };

  const fields = {
    name: 'Sarah Miller',
    phone: '(818) 555-0142',
    email: 'sarah@example.com',
    city: 'Sherman Oaks 91403',
    service: 'ev-charger',
    message: 'Detached garage near Ventura Blvd, stucco exterior.',
    website: '',
    _timestamp: new Date(Date.now() - 10000).toISOString(),
    estimator_state: JSON.stringify(state),
    estimate: JSON.stringify({
      service: 'EV Charger Installation',
      rangeLow: 650,
      rangeHigh: 1500,
      currency: 'USD',
      assumptions: ['Charger: Tesla Wall Connector', 'Current panel: 200A'],
      permitNote: 'Permit and inspection fees vary by city.',
    }),
    ...overrides,
  };

  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    fd.append(k, v);
  }
  return fd;
}

describe('/api/quote-lead payload formatting', () => {
  it('formats 4-line SMS, clickable contractor job sheet, and homeowner confirmation', () => {
    const summary = parseQuoteLeadPayload({
      name: 'Sarah Miller',
      phone: '(818) 555-0142',
      email: 'sarah@example.com',
      city: 'Sherman Oaks 91403',
      message: 'Detached garage <script>alert(1)</script> near Ventura Blvd.',
      estimator_state: JSON.stringify({
        service: 'ev-charger',
        charger: 'tesla-wall',
        panel: '200a',
        distance: 'medium',
        location: 'outdoor',
        ladwpRebate: true,
        grossLow: 650,
        grossHigh: 1500,
        netLow: 0,
        netHigh: 500,
      }),
    });

    assert.equal(summary.lead.phoneTel, 'tel:+18185550142');
    assert.ok(!summary.notes.includes('<script>'), 'angle brackets stripped');

    const sms = formatTwilioSms(summary);
    const lines = sms.split('\n');
    assert.equal(lines.length, 4, 'Twilio SMS is 4 lines');
    assert.match(lines[0], /Sarah Miller/);
    assert.match(lines[1], /Tesla Wall Connector/);
    assert.match(lines[1], /LADWP -\$1,000: Yes/);
    assert.match(lines[2], /\$650 – \$1,500/);
    assert.match(lines[3], /Detached garage/);

    const contractor = formatContractorEmail(summary);
    assert.match(contractor.html, /href="tel:\+18185550142"/);
    assert.match(contractor.html, /Sherman Oaks 91403/);
    assert.match(contractor.html, /Tesla Wall Connector/);
    assert.match(contractor.html, /Applied/);

    const homeowner = formatHomeownerEmail(summary);
    assert.match(homeowner.text, /Got your quote request — Amram will review your specs and text\/call shortly\./);
    assert.match(homeowner.html, /\(818\) 302-5614/);
  });
});

describe('/api/quote-lead HTTP handler', () => {
  it('routes valid EV submission to Twilio SMS, Resend emails, D1, and KV in dev bypass mode', async () => {
    const calls = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, opts) => {
      calls.push({ url: String(url), opts });
      return new Response(JSON.stringify({ id: 'ok' }), { status: 200 });
    };

    try {
      const db = makeMockD1();
      const kv = makeMockKv();
      const env = {
        TURNSTILE_SECRET_KEY: 'test-secret',
        TURNSTILE_DEV_BYPASS: '1',
        TWILIO_ACCOUNT_SID: 'AC123',
        TWILIO_AUTH_TOKEN: 'tok123',
        TWILIO_FROM_NUMBER: '+18185550199',
        AMRAM_ALERT_PHONE: '+18183025614',
        RESEND_API_KEY: 're_test_123',
        ALERT_EMAIL: 'amram@amyelectric.com',
        CRM_DB: db,
        QUOTE_LEADS_KV: kv,
      };
      const req = new Request('https://amyelectric.com/api/quote-lead', {
        method: 'POST',
        body: makeQuoteFormData(),
      });
      const pending = [];
      const res = await handleQuoteLead(req, env, (p) => pending.push(p));
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      await Promise.all(pending);

      const twilioCall = calls.find((c) => c.url.includes('api.twilio.com'));
      assert.ok(twilioCall, 'Twilio SMS called');
      const twilioParams = new URLSearchParams(twilioCall.opts.body.toString());
      assert.equal(twilioParams.get('To'), '+18183025614');
      assert.equal(twilioParams.get('Body').split('\n').length, 4);

      const resendCalls = calls.filter((c) => c.url === 'https://api.resend.com/emails');
      assert.equal(resendCalls.length, 2, 'contractor + homeowner Resend emails sent');
      const contractorEmail = JSON.parse(resendCalls[0].opts.body);
      const homeownerEmail = JSON.parse(resendCalls[1].opts.body);
      assert.deepEqual(contractorEmail.to, ['amram@amyelectric.com']);
      assert.match(contractorEmail.html, /tel:\+18185550142/);
      assert.deepEqual(homeownerEmail.to, ['sarah@example.com']);
      assert.match(homeownerEmail.text, /Got your quote request/);

      assert.ok(db.runs.length >= 2, 'D1 lead + event persisted');
      assert.equal(kv.puts.length, 1, 'KV backup written');
      assert.equal(kv.puts[0].value.summary.lead.name, 'Sarah Miller');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('silently accepts honeypot spam with 200 OK and sends zero notifications', async () => {
    const calls = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, opts) => {
      calls.push({ url: String(url), opts });
      return new Response('{}', { status: 200 });
    };
    try {
      const db = makeMockD1();
      const kv = makeMockKv();
      const req = new Request('https://amyelectric.com/api/quote-lead', {
        method: 'POST',
        body: makeQuoteFormData({ website: 'https://spam.example' }),
      });
      const pending = [];
      const res = await handleQuoteLead(req, { CRM_DB: db, QUOTE_LEADS_KV: kv }, (p) => pending.push(p));
      assert.equal(res.status, 200);
      assert.equal((await res.json()).success, true);
      await Promise.all(pending);
      assert.equal(calls.length, 0);
      assert.equal(db.runs.length, 0);
      assert.equal(kv.puts.length, 0);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('fails closed with 400 when TURNSTILE_SECRET_KEY is missing without bypass', async () => {
    const res = await handleQuoteLead(
      new Request('https://amyelectric.com/api/quote-lead', {
        method: 'POST',
        body: makeQuoteFormData({ 'cf-turnstile-response': 'ts-ok-token' }),
      }),
      {},
    );
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.match(body.message, /CAPTCHA verification unavailable/);
  });

  it('enforces Turnstile fail-closed when TURNSTILE_SECRET_KEY is set without bypass', async () => {
    const calls = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, opts) => {
      calls.push({ url: String(url), opts });
      return new Response(JSON.stringify({ success: true, hostname: 'amyelectric.com' }), { status: 200 });
    };
    try {
      const env = { TURNSTILE_SECRET_KEY: 'prod-secret' };
      const resMissing = await handleQuoteLead(
        new Request('https://amyelectric.com/api/quote-lead', { method: 'POST', body: makeQuoteFormData() }),
        env,
      );
      assert.equal(resMissing.status, 400);
      assert.equal(calls.length, 0);

      const resValid = await handleQuoteLead(
        new Request('https://amyelectric.com/api/quote-lead', {
          method: 'POST',
          body: makeQuoteFormData({ 'cf-turnstile-response': 'ts-ok-token' }),
        }),
        env,
      );
      assert.equal(resValid.status, 200);
      assert.ok(calls.some((c) => c.url.includes('turnstile/v0/siteverify')));
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('rejects missing contact details with 400 and survives upstream 500s cleanly', async () => {
    const badRes = await handleQuoteLead(
      new Request('https://amyelectric.com/api/quote-lead', {
        method: 'POST',
        body: makeQuoteFormData({ phone: '', email: '' }),
      }),
      { TURNSTILE_DEV_BYPASS: '1' },
    );
    assert.equal(badRes.status, 400);

    const origFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response('upstream error', { status: 500 });
    try {
      const db = makeMockD1();
      const res = await handleQuoteLead(
        new Request('https://amyelectric.com/api/quote-lead', {
          method: 'POST',
          body: makeQuoteFormData(),
        }),
        {
          TURNSTILE_DEV_BYPASS: '1',
          TWILIO_ACCOUNT_SID: 'AC123',
          TWILIO_AUTH_TOKEN: 'tok',
          TWILIO_FROM_NUMBER: '+18185550199',
          RESEND_API_KEY: 're_test',
          CRM_DB: db,
        },
      );
      assert.equal(res.status, 200);
      assert.ok(db.runs.length >= 2, 'backup record still stored in D1');
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
