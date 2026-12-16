#!/usr/bin/env node
/* Tests for the lead platform: scoring, de-dupe keys, file validation and
 * admin auth. Uses in-memory stubs — no network, no real D1/R2, no secrets.
 * Run: node --test scripts/test-lead-platform.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreLead, normalizePhone, normalizeEmail, buildLead, sha256Hex,
} from '../lead-store.js';
import {
  handleLeadFiles, handleAdminApi, handleAdminPage, handlePublicEstimate,
  isAdmin, isAdminSession, signSession, verifySession, draftEstimate,
} from '../crm-handler.js';
import { computeEstimateTotals, buildJoistEmailText } from '../estimate-view.js';

function stubDb({ duplicate = null } = {}) {
  const writes = [];
  return {
    writes,
    prepare(sql) {
      const stmt = {
        _args: [],
        bind(...args) { this._args = args; return this; },
        async first() {
          if (/SELECT COUNT\(\*\) AS n FROM lead_files/.test(sql)) return { n: 0 };
          if (/FROM leads/.test(sql)) return duplicate;
          return null;
        },
        async run() {
          writes.push({ sql: sql.replace(/\s+/g, ' ').trim(), args: this._args });
          return { meta: { changes: 1 } };
        },
        async all() { return { results: [] }; },
      };
      return stmt;
    },
  };
}

function stubR2() {
  const puts = [];
  return {
    puts,
    async put(key, body, opts) { puts.push({ key, size: body.length, opts }); },
    async get() { return null; },
  };
}

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

describe('lead scoring', () => {
  it('emergency language outranks a planning enquiry', () => {
    const emergency = scoreLead({
      service: 'electrical-repair', message: 'Outlet is sparking and there is a burning smell',
      phone: '8183025614', city: 'Burbank', email: 'a@b.com',
    });
    const planning = scoreLead({
      service: 'lighting', message: 'Thinking about a remodel next month',
      phone: '8183025614', city: 'Burbank',
    });
    assert.equal(emergency.urgency, 'emergency');
    assert.equal(planning.urgency, 'planning');
    assert.ok(emergency.score > planning.score + 20);
  });

  it('classifies commercial enquiries from text', () => {
    const r = scoreLead({ service: 'panel-upgrade', message: 'We need a 400A service for our restaurant tenant improvement' });
    assert.equal(r.segment, 'commercial');
  });

  it('routes the form inquiry selector into segment and urgency', () => {
    // The contact form asks the visitor to pick a request_type. Those values
    // must drive scoring on their own: a visitor who selects "Commercial /
    // B2B" and writes "need a quote" must not be scored as residential just
    // because they did not use a commercial keyword.
    const b2b = scoreLead({ request_type: 'b2b', service: '', message: 'need a quote for our building' });
    assert.equal(b2b.segment, 'commercial');

    const em = scoreLead({ request_type: 'emergency', service: 'electrical-repair', message: 'outlet stopped working' });
    assert.equal(em.urgency, 'emergency');

    const res = scoreLead({ request_type: 'service', service: 'lighting', message: 'install two fixtures' });
    assert.equal(res.segment, 'residential');
    assert.notEqual(res.urgency, 'emergency');
  });

  it('always returns a bounded integer score with reasons', () => {
    const r = scoreLead({ service: 'commercial', message: 'emergency asap gclid', email: 'x@y.z', city: 'LA', hasFiles: true, hasEstimate: true, gclid: 'abc', phone: '8185551234' });
    assert.ok(Number.isInteger(r.score));
    assert.ok(r.score >= 0 && r.score <= 100);
    assert.ok(Array.isArray(r.reasons) && r.reasons.length > 0);
  });
});

describe('normalisation', () => {
  it('reduces phone numbers to 10 digits', () => {
    assert.equal(normalizePhone('+1 (818) 302-5614'), '8183025614');
    assert.equal(normalizePhone('818.302.5614'), '8183025614');
  });
  it('lowercases email', () => {
    assert.equal(normalizeEmail('  Info@AMYelectric.com '), 'info@amyelectric.com');
  });
  it('hashes deterministically', async () => {
    assert.equal(await sha256Hex('abc'), await sha256Hex('abc'));
    assert.equal((await sha256Hex('abc')).length, 64);
  });
});

describe('lead record', () => {
  it('builds a dedupe key from the phone and keeps attribution', async () => {
    const lead = await buildLead(
      { name: 'Test User', phone: '(818) 302-5614', email: 'T@Example.com', service: 'panel-upgrade', message: 'panel is hot and tripping', city: 'Encino' },
      { source_page: '/panel-upgrade', utm_source: 'google', gclid: 'abc123', ip: '1.2.3.4' },
    );
    assert.equal(lead.dedupe_key, '8183025614');
    assert.equal(lead.email_norm, 't@example.com');
    assert.equal(lead.urgency, 'emergency');
    assert.equal(lead.utm_source, 'google');
    assert.equal(lead.gclid, 'abc123');
    assert.equal(lead.ip_hash.length, 64);
    assert.ok(JSON.parse(lead.score_reasons).length > 0);
  });
});

describe('file uploads', () => {
  function formRequest(bytes, name, type, token = 'abcdefghijklmnop1234') {
    const fd = new FormData();
    fd.append('file', new File([bytes], name, { type }));
    fd.append('upload_token', token);
    return new Request('https://amyelectric.com/api/lead-files', { method: 'POST', body: fd });
  }

  it('accepts a JPEG and stores it under a random private key', async () => {
    const env = { CRM_DB: stubDb(), LEAD_FILES: stubR2() };
    const res = await handleLeadFiles(formRequest(JPEG, 'panel photo.jpg', 'image/jpeg'), env, () => {});
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.file.type, 'image/jpeg');
    assert.match(body.file.id, /^file_[a-f0-9]+$/);
    assert.match(env.LEAD_FILES.puts[0].key, /^leads\/\d{4}-\d{2}-\d{2}\/abcdefghijklmnop1234\/file_/);
    assert.equal(env.LEAD_FILES.puts[0].opts.httpMetadata.cacheControl, 'private, no-store');
  });

  it('accepts a PDF plan set', async () => {
    const env = { CRM_DB: stubDb(), LEAD_FILES: stubR2() };
    const res = await handleLeadFiles(formRequest(PDF, 'plans.pdf', 'application/pdf'), env, () => {});
    assert.equal(res.status, 200);
  });

  it('rejects a disguised text file by its bytes', async () => {
    const env = { CRM_DB: stubDb(), LEAD_FILES: stubR2() };
    const res = await handleLeadFiles(
      formRequest(new TextEncoder().encode('<script>alert(1)</script>'), 'evil.jpg', 'image/jpeg'), env, () => {});
    assert.equal(res.status, 415);
    assert.equal(env.LEAD_FILES.puts.length, 0);
  });

  it('rejects a missing upload session token', async () => {
    const env = { CRM_DB: stubDb(), LEAD_FILES: stubR2() };
    const res = await handleLeadFiles(formRequest(JPEG, 'a.jpg', 'image/jpeg', 'x'), env, () => {});
    assert.equal(res.status, 400);
  });

  it('rejects files over 10 MB', async () => {
    const env = { CRM_DB: stubDb(), LEAD_FILES: stubR2() };
    const big = new Uint8Array(11 * 1024 * 1024);
    big.set(JPEG, 0);
    const res = await handleLeadFiles(formRequest(big, 'big.jpg', 'image/jpeg'), env, () => {});
    assert.equal(res.status, 413);
  });

  it('returns 503 when no bucket is configured', async () => {
    const res = await handleLeadFiles(formRequest(JPEG, 'a.jpg', 'image/jpeg'), {}, () => {});
    assert.equal(res.status, 503);
  });
});

describe('admin auth', () => {
  it('accepts a matching bearer token and rejects others', () => {
    const env = { ADMIN_TOKEN: 'correct-horse-battery-staple' };
    const ok = new Request('https://amyelectric.com/api/admin/stats', {
      headers: { Authorization: 'Bearer correct-horse-battery-staple' },
    });
    const bad = new Request('https://amyelectric.com/api/admin/stats', {
      headers: { Authorization: 'Bearer nope' },
    });
    assert.equal(isAdmin(ok, env), true);
    assert.equal(isAdmin(bad, env), false);
    assert.equal(isAdmin(ok, {}), false);
  });
});

describe('draft estimate', () => {
  it('uses canonical ranges for a panel lead', () => {
    const e = draftEstimate({ service: 'panel-upgrade', message: 'need a permit for 200A panel' });
    assert.equal(e.rangeLow, 2500);
    assert.equal(e.rangeHigh, 4500);
    assert.ok(e.lines.join(' ').toLowerCase().includes('permit'));
    assert.equal(e.currency, 'USD');
  });
});

describe('D1 statement shape', () => {
  it('lead INSERT has one placeholder per column', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../lead-store.js', import.meta.url), 'utf8');
    const m = src.match(/INSERT INTO leads \(([\s\S]*?)\) VALUES \(([\s\S]*?)\)`/);
    assert.ok(m, 'lead INSERT not found');
    const cols = m[1].split(',').map((c) => c.trim()).filter(Boolean);
    const marks = (m[2].match(/\?/g) || []).length;
    const literals = (m[2].match(/'[^']*'/g) || []).length;
    assert.equal(marks + literals, cols.length,
      `columns=${cols.length} placeholders=${marks} literals=${literals}`);
  });

  it('lead_files INSERT has one placeholder per column', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../crm-handler.js', import.meta.url), 'utf8');
    const m = src.match(/INSERT INTO lead_files \(([\s\S]*?)\)\s*VALUES \(([\s\S]*?)\)`/);
    assert.ok(m, 'lead_files INSERT not found');
    const cols = m[1].split(',').map((c) => c.trim()).filter(Boolean);
    const marks = (m[2].match(/\?/g) || []).length;
    const literals = (m[2].match(/'[^']*'/g) || []).length;
    assert.equal(marks + literals, cols.length,
      `columns=${cols.length} placeholders=${marks} literals=${literals}`);
  });
});

describe('CRM admin session & API', () => {
  const SECRET = 'test-admin-secret-token-1234';

  function crmStubDb({ lead = null, files = [], events = [], leads = [] } = {}) {
    const queries = [];
    const writes = [];
    return {
      queries,
      writes,
      prepare(sql) {
        const clean = sql.replace(/\s+/g, ' ').trim();
        const stmt = {
          _args: [],
          bind(...args) { this._args = args; return this; },
          async first() {
            queries.push({ sql: clean, args: this._args });
            if (/FROM lead_files WHERE id =/.test(clean)) return files[0] || null;
            if (/FROM leads WHERE id =/.test(clean)) return lead;
            return {};
          },
          async all() {
            queries.push({ sql: clean, args: this._args });
            if (/FROM lead_files WHERE lead_id =/.test(clean)) return { results: files };
            if (/FROM lead_events WHERE lead_id =/.test(clean)) return { results: events };
            if (/FROM leads/.test(clean)) return { results: leads };
            return { results: [] };
          },
          async run() {
            writes.push({ sql: clean, args: this._args });
            return { meta: { changes: 1 } };
          },
        };
        return stmt;
      },
    };
  }

  it('signs, verifies, rejects tampered/expired cookies, and logs out', async () => {
    const now = 1_700_000_000_000;
    const val = await signSession(SECRET, now);
    assert.equal(await verifySession(val, SECRET, now + 60_000), true);
    assert.equal(await verifySession(val, 'wrong-secret', now + 60_000), false);
    assert.equal(await verifySession(val, SECRET, now + 13 * 3600 * 1000), false);
    assert.equal(await verifySession('tampered.value', SECRET, now), false);

    const env = { ADMIN_TOKEN: SECRET, CRM_DB: crmStubDb() };
    const badLogin = await handleAdminApi(new Request('https://amyelectric.com/api/admin/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'wrong' }),
    }), env);
    assert.equal(badLogin.status, 401);

    const okLogin = await handleAdminApi(new Request('https://amyelectric.com/api/admin/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: SECRET }),
    }), env);
    assert.equal(okLogin.status, 200);
    const setCookie = okLogin.headers.get('Set-Cookie') || '';
    assert.match(setCookie, /amy_admin_session=\d+\.[a-f0-9]{64}/);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Strict/);
    assert.match(setCookie, /Secure/);

    const cookiePair = setCookie.split(';')[0];
    const statsReq = new Request('https://amyelectric.com/api/admin/stats', {
      headers: { Cookie: cookiePair },
    });
    assert.equal(await isAdminSession(statsReq, env), true);
    const statsRes = await handleAdminApi(statsReq, env);
    assert.equal(statsRes.status, 200);

    const logoutRes = await handleAdminApi(new Request('https://amyelectric.com/api/admin/logout', {
      method: 'POST',
    }), env);
    assert.equal(logoutRes.status, 200);
    assert.match(logoutRes.headers.get('Set-Cookie') || '', /Max-Age=0/);
  });

  it('filters leads by segment, urgency, search query, and duplicate flag', async () => {
    const db = crmStubDb({ leads: [{ id: 'lead_1', name: 'Jane', file_count: 2 }] });
    const env = { ADMIN_TOKEN: SECRET, CRM_DB: db };
    const res = await handleAdminApi(new Request(
      'https://amyelectric.com/api/admin/leads?segment=commercial&urgency=emergency&source=website&q=burbank&include_duplicates=0&limit=25',
      { headers: { Authorization: `Bearer ${SECRET}` } },
    ), env);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.leads.length, 1);
    const q = db.queries[0];
    assert.match(q.sql, /segment = \?/);
    assert.match(q.sql, /urgency = \?/);
    assert.match(q.sql, /NOT LIKE 'email:%'/);
    assert.match(q.sql, /status != 'duplicate'/);
    assert.match(q.sql, /LOWER\(name\) LIKE \?/);
    assert.match(q.sql, /AS file_count/);
    assert.ok(q.args.includes('%burbank%'));

    const emailRes = await handleAdminApi(new Request(
      'https://amyelectric.com/api/admin/leads?source=email',
      { headers: { Authorization: `Bearer ${SECRET}` } },
    ), env);
    assert.equal(emailRes.status, 200);
    assert.match(db.queries[1].sql, /source_page LIKE 'email:%'/);
  });

  it('returns lead detail with files and events, and 404 when missing', async () => {
    const sampleLead = { id: 'lead_abc12345', name: 'Alex', status: 'new' };
    const sampleFiles = [{ id: 'file_aabbccdd', filename: 'panel.jpg', content_type: 'image/jpeg', bytes: 1234 }];
    const sampleEvents = [{ id: 'evt_1', event: 'crm_note', label: 'Amram', meta: '{"note":"Called"}' }];
    const env = { ADMIN_TOKEN: SECRET, CRM_DB: crmStubDb({ lead: sampleLead, files: sampleFiles, events: sampleEvents }) };

    const res = await handleAdminApi(new Request('https://amyelectric.com/api/admin/lead/lead_abc12345', {
      headers: { Authorization: `Bearer ${SECRET}` },
    }), env);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.lead.id, 'lead_abc12345');
    assert.equal(data.files.length, 1);
    assert.equal(data.events.length, 1);

    const missingEnv = { ADMIN_TOKEN: SECRET, CRM_DB: crmStubDb({ lead: null }) };
    const notFound = await handleAdminApi(new Request('https://amyelectric.com/api/admin/lead/lead_missing1', {
      headers: { Authorization: `Bearer ${SECRET}` },
    }), missingEnv);
    assert.equal(notFound.status, 404);
  });

  it('saves internal CRM notes into lead_events and rejects empty notes', async () => {
    const db = crmStubDb({ lead: { id: 'lead_abc12345' } });
    const env = { ADMIN_TOKEN: SECRET, CRM_DB: db };

    const emptyRes = await handleAdminApi(new Request('https://amyelectric.com/api/admin/lead/lead_abc12345/notes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: '   ' }),
    }), env);
    assert.equal(emptyRes.status, 400);

    const okRes = await handleAdminApi(new Request('https://amyelectric.com/api/admin/lead/lead_abc12345/notes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: 'Quoted $3,200 for 200A upgrade', author: 'Amram' }),
    }), env);
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.equal(body.event.event, 'crm_note');
    assert.equal(body.event.label, 'Amram');
    assert.equal(db.writes.length, 1);
    assert.match(db.writes[0].sql, /INSERT INTO lead_events/);
  });

  it('serves R2 files inline with sandbox CSP when inline=1', async () => {
    const db = crmStubDb({
      files: [{ id: 'file_11223344', r2_key: 'leads/panel.jpg', filename: 'panel.jpg', content_type: 'image/jpeg' }],
    });
    const r2 = { async get() { return { body: JPEG }; } };
    const env = { ADMIN_TOKEN: SECRET, CRM_DB: db, LEAD_FILES: r2 };

    const inlineRes = await handleAdminApi(new Request('https://amyelectric.com/api/admin/file/file_11223344?inline=1', {
      headers: { Authorization: `Bearer ${SECRET}` },
    }), env);
    assert.equal(inlineRes.status, 200);
    assert.match(inlineRes.headers.get('Content-Disposition') || '', /^inline;/);
    assert.equal(inlineRes.headers.get('Content-Security-Policy'), 'sandbox');

    const dlRes = await handleAdminApi(new Request('https://amyelectric.com/api/admin/file/file_11223344', {
      headers: { Authorization: `Bearer ${SECRET}` },
    }), env);
    assert.equal(dlRes.status, 200);
    assert.match(dlRes.headers.get('Content-Disposition') || '', /^attachment;/);
  });

  it('serves /admin login shell with noindex and zero embedded lead PII', async () => {
    const res = await handleAdminPage();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    const html = await res.text();
    assert.match(html, /id="loginForm"/);
    assert.match(html, /id="boardView"/);
    assert.match(html, /id="drawerBackdrop"/);
    assert.match(html, /id="estModalBackdrop"/);
    assert.doesNotMatch(html, /\?token=/);
  });

  it('computes Joist estimate totals, creates estimates, serves /quote/:token, and approves', async () => {
    const calc = computeEstimateTotals([
      { description: 'Zinsco Panel Replacement', qty: 1, unit_price: 2250 },
      { description: 'LADBS Permit & Docs', qty: 1, unit_price: 450 },
    ], 0, 250);
    assert.equal(calc.subtotalCents, 270000);
    assert.equal(calc.totalCents, 270000);
    assert.equal(calc.depositCents, 25000);

    let savedEst = null;
    const db = {
      writes: [],
      prepare(sql) {
        const clean = sql.replace(/\s+/g, ' ').trim();
        return {
          _args: [],
          bind(...args) { this._args = args; return this; },
          async first() {
            if (/MAX\(estimate_num\)/.test(clean)) return { n: 25755 };
            if (/FROM crm_estimates WHERE public_token =/.test(clean)) return savedEst;
            return null;
          },
          async all() { return { results: savedEst ? [savedEst] : [] }; },
          async run() {
            db.writes.push({ sql: clean, args: this._args });
            return { meta: { changes: 1 } };
          },
        };
      },
    };
    const env = { ADMIN_TOKEN: SECRET, CRM_DB: db };

    const createRes = await handleAdminApi(new Request('https://amyelectric.com/api/admin/estimates', {
      method: 'POST',
      headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lead_id: 'lead_email_wynn_wygal_20261214',
        client_name: 'Wynn Wygal',
        client_email: 'wynnwygal@gmail.com',
        client_address: '7135 Hollywood Blvd, Los Angeles, CA',
        project_title: 'Zinsco Panel Replacement',
        status: 'sent',
        items: [{ description: 'Zinsco Replacement', detail: '100A UL-listed', qty: 1, unit_price: 2850 }],
      }),
    }), env);
    assert.equal(createRes.status, 200);
    const created = await createRes.json();
    assert.equal(created.estimate.estimate_num, 25756);
    assert.equal(created.estimate.total_cents, 285000);
    assert.match(created.share_url, /^https:\/\/amyelectric\.com\/quote\/[a-f0-9]{24}$/);
    assert.match(buildJoistEmailText(created.estimate), /Estimate #25756/);
    savedEst = created.estimate;

    const viewRes = await handlePublicEstimate(new Request(created.share_url), env);
    assert.equal(viewRes.status, 200);
    assert.equal(viewRes.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    const viewHtml = await viewRes.text();
    assert.match(viewHtml, /Estimate #25756/);
    assert.match(viewHtml, /Wynn Wygal/);
    assert.match(viewHtml, /\$2,850\.00/);
    assert.equal(savedEst.status, 'viewed');

    // Admin preview must NOT flip a sent estimate to viewed, and shows Edit Estimate button
    savedEst.status = 'sent';
    const adminViewRes = await handlePublicEstimate(new Request(created.share_url, {
      headers: { Authorization: `Bearer ${SECRET}` },
    }), env);
    assert.equal(adminViewRes.status, 200);
    assert.equal(savedEst.status, 'sent');
    const adminHtml = await adminViewRes.text();
    assert.match(adminHtml, /Edit Estimate/);
    assert.doesNotMatch(viewHtml, /Edit Estimate/);
    assert.ok(db.writes.some((w) => /UPDATE leads SET estimate_json = \?/.test(w.sql)));

    const sentEmails = [];
    env.EMAIL = { async send(msg) { sentEmails.push(msg); } };
    const approveRes = await handlePublicEstimate(new Request(`${created.share_url}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Wynn Wygal' }),
    }), env);
    assert.equal(approveRes.status, 200);
    const approved = await approveRes.json();
    assert.equal(approved.success, true);
    assert.ok(approved.job_id && approved.job_id.startsWith('job_'));
    assert.ok(db.writes.some((w) => /INSERT INTO jobs/.test(w.sql)));
    assert.ok(db.writes.some((w) => /UPDATE leads SET status = 'approved', crm_status = 'pending'/.test(w.sql)));
    assert.equal(sentEmails.length, 1);
    assert.match(sentEmails[0].subject, /\[APPROVED\] Estimate #25756/);

    const delRes = await handleAdminApi(new Request(`https://amyelectric.com/api/admin/estimates/${created.estimate.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${SECRET}` },
    }), env);
    assert.equal(delRes.status, 200);
    assert.ok(db.writes.some((w) => /DELETE FROM crm_estimates WHERE id = \?/.test(w.sql)));
  });

  it('supports estimate catalog CRUD and full contact editing on /api/admin/lead/:id', async () => {
    const db = crmStubDb({ lead: { id: 'lead_1', name: 'Neil Hansen' } });
    const env = { ADMIN_TOKEN: SECRET, CRM_DB: db };

    const catSave = await handleAdminApi(new Request('https://amyelectric.com/api/admin/estimate-catalog', {
      method: 'POST',
      headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'panel', description: '200A Upgrade', detail: 'Full swap', unit_price: 3500 }),
    }), env);
    assert.equal(catSave.status, 200);
    const catBody = await catSave.json();
    assert.equal(catBody.item.unit_price, 3500);
    assert.ok(db.writes.some((w) => /INSERT INTO estimate_catalog/.test(w.sql)));

    const contactEdit = await handleAdminApi(new Request('https://amyelectric.com/api/admin/lead/lead_1', {
      method: 'POST',
      headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Neil Hansen',
        phone: '(818) 555-9900',
        email: 'Neil@Example.com',
        city: 'Pacific View Dr, Hollywood Hills 90068',
        service: 'panel-upgrade',
        segment: 'residential',
        urgency: 'same-day',
        message: '100A FPE replacement quote',
      }),
    }), env);
    assert.equal(contactEdit.status, 200);
    const updateWrite = db.writes.find((w) => /UPDATE leads SET/.test(w.sql));
    assert.ok(updateWrite, 'expected UPDATE leads');
    assert.match(updateWrite.sql, /phone_norm = \?/);
    assert.match(updateWrite.sql, /email_norm = \?/);
    assert.ok(updateWrite.args.includes('8185559900'));
    assert.ok(updateWrite.args.includes('neil@example.com'));

    const stepRes = await handleAdminApi(new Request('https://amyelectric.com/api/admin/lead/lead_1', {
      method: 'POST',
      headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'inspection' }),
    }), env);
    assert.equal(stepRes.status, 200);
    assert.ok(db.writes.some((w) => /UPDATE jobs SET status = \?/.test(w.sql) && w.args.includes('inspection')));
  });
});
