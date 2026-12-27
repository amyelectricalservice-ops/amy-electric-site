#!/usr/bin/env node
/* Unit tests for /mcp endpoint, agent-discovery parity, OIDC cleanup,
 * injectGeoCity escaping, and contact-enrich persistence fixes.
 * Run: node --test scripts/test-worker-mcp.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker.js';
import { handleContactEnriched } from '../contact-enrich.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const ctx = {
  waitUntil() {},
  passThroughOnException() {},
};

function mockEnv(overrides = {}) {
  return {
    ASSETS: {
      fetch: async () => new Response('<html><body>ok</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    },
    ...overrides,
  };
}

function mcpPost(body) {
  return new Request('https://amyelectric.com/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('/mcp endpoint', () => {
  it('GET /mcp returns 405 with JSON hint', async () => {
    const res = await worker.fetch(new Request('https://amyelectric.com/mcp'), mockEnv(), ctx);
    assert.equal(res.status, 405);
    assert.ok((await res.text()).includes('server-card.json'));
  });

  it('supports initialize, tools/list, and server-card parity', async () => {
    const initRes = await worker.fetch(mcpPost({ jsonrpc: '2.0', id: 1, method: 'initialize' }), mockEnv(), ctx);
    assert.equal(initRes.status, 200);
    const initJson = await initRes.json();
    assert.equal(initJson.result.serverInfo.name, 'amy-electric');

    const listRes = await worker.fetch(mcpPost({ jsonrpc: '2.0', id: 2, method: 'tools/list' }), mockEnv(), ctx);
    const listJson = await listRes.json();
    const mcpNames = listJson.result.tools.map((t) => t.name);
    assert.deepEqual(mcpNames, ['get_business_info', 'get_services', 'get_contact_info']);

    const cardRes = await worker.fetch(new Request('https://amyelectric.com/.well-known/mcp/server-card.json'), mockEnv(), ctx);
    const cardJson = await cardRes.json();
    assert.deepEqual(cardJson.capabilities.tools.map((t) => t.name), mcpNames);

    const staticCard = JSON.parse(readFileSync(join(root, '.well-known/mcp/server-card.json'), 'utf8'));
    assert.deepEqual(staticCard.capabilities.tools.map((t) => t.name), mcpNames);
  });

  it('tools/call returns canonical facts for all 3 tools', async () => {
    const infoRes = await worker.fetch(mcpPost({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_business_info' } }), mockEnv(), ctx);
    const info = JSON.parse((await infoRes.json()).result.content[0].text);
    assert.equal(info.license, 'C-10 #981578');
    assert.equal(info.evitp, '#4051604');
    assert.equal(info.reviewCount, 87);

    const svcRes = await worker.fetch(mcpPost({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'get_services', arguments: { category: 'ev' } } }), mockEnv(), ctx);
    const svc = JSON.parse((await svcRes.json()).result.content[0].text);
    assert.equal(svc.ev[0].priceRange, '$350-$600');

    const contactRes = await worker.fetch(mcpPost({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'get_contact_info' } }), mockEnv(), ctx);
    const contact = JSON.parse((await contactRes.json()).result.content[0].text);
    assert.equal(contact.phone, '(818) 302-5614');
    assert.equal(contact.email, 'info@amyelectric.com');
  });

  it('returns JSON-RPC errors for unknown tool and method', async () => {
    const badTool = await worker.fetch(mcpPost({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'nope' } }), mockEnv(), ctx);
    assert.equal((await badTool.json()).error.code, -32602);

    const badMethod = await worker.fetch(mcpPost({ jsonrpc: '2.0', id: 7, method: 'unknown/method' }), mockEnv(), ctx);
    assert.equal((await badMethod.json()).error.code, -32601);
  });
});

describe('OIDC, Link headers, and injectGeoCity hardening', () => {
  it('OIDC discovery omits 404 op_tos_uri and uses extensionless privacy-policy', async () => {
    const res = await worker.fetch(new Request('https://amyelectric.com/.well-known/openid-configuration'), mockEnv(), ctx);
    const data = await res.json();
    assert.equal(data.op_tos_uri, undefined);
    assert.equal(data.op_policy_uri, 'https://amyelectric.com/privacy-policy');

    const staticOidc = JSON.parse(readFileSync(join(root, '.well-known/openid-configuration'), 'utf8'));
    assert.equal(staticOidc.op_tos_uri, undefined);
    assert.equal(staticOidc.op_policy_uri, 'https://amyelectric.com/privacy-policy');
    assert.ok(!staticOidc.authorization_endpoint.includes('PLACEHOLDER_CLIENT_ID'));
  });

  it('homepage Link headers advertise correct relations', async () => {
    const res = await worker.fetch(new Request('https://amyelectric.com/'), mockEnv(), ctx);
    const link = res.headers.get('Link') || '';
    assert.ok(link.includes('</.well-known/api-catalog>; rel="api-catalog"'));
    assert.ok(link.includes('</openapi.json>; rel="service-desc"'));
    assert.ok(link.includes('</api/docs>; rel="service-doc"'));
  });

  it('escapes < inside injectGeoCity script payload', async () => {
    const req = new Request('https://amyelectric.com/get-quote');
    Object.defineProperty(req, 'cf', { value: { city: '</script><script>alert(1)</script>' } });
    const res = await worker.fetch(req, mockEnv(), ctx);
    const html = await res.text();
    assert.ok(html.includes('id="amy-geo-city">'));
    assert.ok(html.includes('\\u003c/script>'));
    assert.ok(!html.includes('</script><script>alert(1)'));
  });

  it('serves agent-friendly Markdown 404 when Accept: text/markdown', async () => {
    const env = {
      ASSETS: {
        fetch: async () => new Response('<html>not found</html>', { status: 404, headers: { 'Content-Type': 'text/html' } }),
      },
    };
    const res = await worker.fetch(
      new Request('https://amyelectric.com/nonexistent-probe', { headers: { Accept: 'text/markdown' } }),
      env,
      ctx
    );
    assert.equal(res.status, 404);
    assert.ok((res.headers.get('Content-Type') || '').includes('text/markdown'));
    assert.equal(res.headers.get('Vary'), 'Accept');
    const body = await res.text();
    assert.ok(body.includes('/llms.txt'));
    assert.ok(body.includes('/sitemap.xml'));
  });

  it('serves RFC 9727 api-catalog with item links', async () => {
    const res = await worker.fetch(new Request('https://amyelectric.com/.well-known/api-catalog'), mockEnv(), ctx);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.linkset[0].item));
    assert.ok(data.linkset[0].item.some((i) => i.href.endsWith('/openapi.json')));
    assert.ok(data.linkset[0].item.some((i) => i.href.endsWith('/mcp')));
  });

  it('serves OpenAPI operations with operationId and JSON response schemas', async () => {
    const res = await worker.fetch(new Request('https://amyelectric.com/openapi.json'), mockEnv(), ctx);
    assert.equal(res.status, 200);
    const spec = await res.json();
    assert.equal(spec.paths['/api/contact'].post.operationId, 'submitContactLead');
    assert.equal(spec.paths['/api/health'].get.operationId, 'getHealth');
    assert.ok(spec.paths['/api/health'].get.responses['200'].content['application/json'].schema);
  });

  it('includes nbf/exp lifetime fields in http-message-signatures-directory', async () => {
    const res = await worker.fetch(new Request('https://amyelectric.com/.well-known/http-message-signatures-directory'), mockEnv(), ctx);
    assert.equal(res.status, 200);
    const jwks = await res.json();
    assert.equal(typeof jwks.keys[0].nbf, 'number');
    assert.equal(typeof jwks.keys[0].exp, 'number');
    assert.ok(jwks.keys[0].exp > jwks.keys[0].nbf);
  });

  it('serves structured JSON agent mode view on /?mode=agent', async () => {
    const res = await worker.fetch(new Request('https://amyelectric.com/?mode=agent'), mockEnv(), ctx);
    assert.equal(res.status, 200);
    assert.ok((res.headers.get('Content-Type') || '').includes('application/json'));
    const data = await res.json();
    assert.equal(data.name, 'AMY Electric');
    assert.ok(data.endpoints.mcp.endsWith('/mcp'));
    assert.ok(data.capabilities.includes('get_services'));
  });

  it('guards /api/admin/workers and returns boolean-only secret presence', async () => {
    const unauth = await worker.fetch(
      new Request('https://amyelectric.com/api/admin/workers'),
      { ...mockEnv(), ADMIN_TOKEN: 'top-secret-token', RESEND_API_KEY: 're_live_secret_value' },
      ctx
    );
    assert.equal(unauth.status, 401);

    const auth = await worker.fetch(
      new Request('https://amyelectric.com/api/admin/workers', {
        headers: { Authorization: 'Bearer top-secret-token' },
      }),
      { ...mockEnv(), ADMIN_TOKEN: 'top-secret-token', RESEND_API_KEY: 're_live_secret_value' },
      ctx
    );
    assert.equal(auth.status, 200);
    const text = await auth.text();
    assert.ok(!text.includes('top-secret-token'));
    assert.ok(!text.includes('re_live_secret_value'));
    const data = JSON.parse(text);
    assert.equal(data.secrets.ADMIN_TOKEN, true);
    assert.equal(data.secrets.RESEND_API_KEY, true);
    assert.equal(data.secrets.TWILIO_ACCOUNT_SID, false);
    assert.equal(data.siteWorker.version, '1.2.0');

    const ui = await worker.fetch(new Request('https://amyelectric.com/admin/workers'), mockEnv(), ctx);
    assert.equal(ui.status, 200);
    assert.equal(ui.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    assert.ok((await ui.text()).includes('Workers Status'));
  });

  it('POST /api/admin/estimates/:id/send-approval updates DB, lead crm_status, and sends emails', async () => {
    const queries = [];
    const fakeDb = {
      prepare(sql) {
        return {
          bind(...args) {
            queries.push({ sql, args });
            return {
              first: async () => {
                if (sql.includes('FROM crm_estimates')) {
                  return {
                    id: 'est_test1234',
                    estimate_num: 25760,
                    public_token: '0123456789abcdef01234567',
                    lead_id: 'lead_sam_test',
                    status: 'approved',
                    client_name: 'Sam',
                    client_email: 'sam@example.com',
                    project_title: '200A Panel Upgrade',
                    total_cents: 450000,
                    subtotal_cents: 450000,
                    tax_cents: 0,
                    deposit_cents: 0,
                    items_json: '[]',
                    approved_by: 'Sam',
                    approved_at: '2026-12-27T02:32:28.561Z',
                  };
                }
                return null;
              },
              run: async () => ({ meta: { changes: 1 } }),
            };
          },
        };
      },
    };
    let contractorSent = false;
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url).includes('resend.com/emails')) return new Response('{"id":"ok"}', { status: 200 });
      return new Response('{}', { status: 200 });
    };
    try {
      const res = await worker.fetch(
        new Request('https://amyelectric.com/api/admin/estimates/est_test1234/send-approval', {
          method: 'POST',
          headers: { Authorization: 'Bearer top-secret-token' },
        }),
        {
          ...mockEnv(),
          ADMIN_TOKEN: 'top-secret-token',
          RESEND_API_KEY: 're_test',
          CRM_DB: fakeDb,
          EMAIL: { send: async () => { contractorSent = true; } },
        },
        ctx
      );
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.job_id, 'job_est_test1234');
      assert.equal(data.email.client.ok, true);
      assert.equal(data.email.contractor.ok, true);
      assert.ok(queries.some((q) => q.sql.includes("UPDATE leads SET status = 'approved', crm_status = 'pending'")));
      assert.ok(queries.some((q) => q.sql.includes('INSERT INTO jobs')));
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

describe('contact-enrich turnstile_ok and estimate sanitization', () => {
  it('persists sanitized estimate and real turnstile_ok=1', async () => {
    const captured = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url).includes('turnstile/v0/siteverify')) {
        return new Response(JSON.stringify({ success: true, hostname: 'amyelectric.com' }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    };
    const fakeDb = {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              first: async () => null,
              run: async () => {
                if (sql.includes('INSERT INTO leads')) captured.push({ sql, args });
                return { meta: { changes: 1 } };
              },
            };
          },
        };
      },
    };
    try {
      const fd = new FormData();
      fd.append('name', 'Jane Doe');
      fd.append('phone', '(818) 302-5614');
      fd.append('service', 'panel-upgrade');
      fd.append('estimate', JSON.stringify({ rangeLow: 900, rangeHigh: 100 })); // invalid -> dropped
      fd.append('cf-turnstile-response', 'tok-ok');
      const req = new Request('https://amyelectric.com/api/contact', { method: 'POST', body: fd });
      const pending = [];
      const res = await handleContactEnriched(
        req,
        { TURNSTILE_SECRET_KEY: 'secret', CRM_DB: fakeDb, EMAIL: { send: async () => {} } },
        (p) => pending.push(p)
      );
      assert.equal(res.status, 200);
      await Promise.all(pending);
      assert.equal(captured.length, 1);
      const args = captured[0].args;
      assert.equal(args[12], ''); // estimate_json sanitized to ''
      assert.equal(args[33], 1); // turnstile_ok === 1
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
