/* AMY Electric — lead files, CRM sync and the admin API (crm-handler.js).
 *
 * Routes wired in worker.js:
 *   POST /api/lead-files        project photos / PDF plans (multipart, private R2)
 *   GET  /api/admin/stats       aggregate funnel numbers
 *   GET  /api/admin/leads       recent leads (JSON)
 *   GET  /api/admin/leads.csv   CSV export
 *   POST /api/admin/lead/:id    status / owner / follow-up update
 *   POST /api/admin/spend       record ad spend
 *   POST /api/admin/jobs        record a quoted/booked job
 *   GET  /api/admin/report      weekly marketing report (+ recommendations)
 *   GET  /api/admin/file/:id    authenticated download of an uploaded file
 *   GET  /admin                 management dashboard (HTML, token protected)
 *
 * Uploads are validated by magic bytes, capped, hashed, stored under a random
 * key in a private bucket, and only downloadable with the admin token.
 */

import {
  buildLead, persistLead, linkFiles, recordEvent, markCrm,
  leadStats, sha256Hex, normalizePhone, normalizeEmail, scoreLead, uid,
} from './lead-store.js';
import { renderAdminPage, renderWorkersPage } from './crm-ui.js';
import {
  computeEstimateTotals, renderClientEstimatePage, buildJoistEmailText,
  buildApprovalClientEmail, buildApprovalAlertEmail,
} from './estimate-view.js';

function R2(env) {
  return (env && (env.LEAD_FILES || env.BUCKET)) || null;
}

function DB(env) {
  return (env && (env.CRM_DB || env.DB)) || null;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;      // 10 MB per file
const MAX_FILES_PER_LEAD = 5;
const MAX_UPLOADS_PER_HOUR = 20;

const ALLOWED_TYPES = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46],
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47],
};

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}

function bearer(request) {
  const h = request.headers.get('Authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

function timingSafeEqual(a, b) {
  const x = String(a || '');
  const y = String(b || '');
  if (x.length !== y.length) return false;
  let out = 0;
  for (let i = 0; i < x.length; i += 1) out |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return out === 0;
}

export function isAdmin(request, env) {
  const token = bearer(request) || new URL(request.url).searchParams.get('token') || '';
  if (!env.ADMIN_TOKEN) return false;
  if (timingSafeEqual(token, env.ADMIN_TOKEN)) return true;
  const basic = request.headers.get('Authorization') || '';
  if (basic.startsWith('Basic ') && env.ADMIN_USER) {
    try {
      const decoded = atob(basic.slice(6));
      const idx = decoded.indexOf(':');
      const user = decoded.slice(0, idx);
      const pass = decoded.slice(idx + 1);
      return timingSafeEqual(user, env.ADMIN_USER) && timingSafeEqual(pass, env.ADMIN_PASS || '');
    } catch {
      return false;
    }
  }
  return false;
}

const SESSION_COOKIE = 'amy_admin_session';
const SESSION_TTL_SEC = 12 * 3600;

function parseCookies(request) {
  const raw = request.headers.get('Cookie') || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(String(message)));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function signSession(secret, nowMs = Date.now()) {
  const exp = Math.floor(nowMs / 1000) + SESSION_TTL_SEC;
  const sig = await hmacHex(secret, `amy-admin:${exp}`);
  return `${exp}.${sig}`;
}

export async function verifySession(cookieValue, secret, nowMs = Date.now()) {
  if (!cookieValue || !secret) return false;
  const dot = cookieValue.indexOf('.');
  if (dot <= 0) return false;
  const expStr = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  if (!/^\d+$/.test(expStr) || !/^[a-f0-9]{64}$/.test(sig)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Math.floor(nowMs / 1000)) return false;
  const expected = await hmacHex(secret, `amy-admin:${exp}`);
  return timingSafeEqual(sig, expected);
}

export async function isAdminSession(request, env, nowMs = Date.now()) {
  if (!env || !env.ADMIN_TOKEN) return false;
  const cookies = parseCookies(request);
  return verifySession(cookies[SESSION_COOKIE] || '', env.ADMIN_TOKEN, nowMs);
}

function sessionCookieHeader(value, isHttps, maxAge = SESSION_TTL_SEC) {
  const parts = [
    `${SESSION_COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function sniffType(bytes) {
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'application/pdf';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  // RIFF....WEBP
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
      && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  // ISO-BMFF ftyp box: HEIC/HEIF brands
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return 'image/heic';
  return '';
}

function safeName(name) {
  const base = String(name || 'file')
    .replace(/[\\/]+/g, '-')
    .replace(/[\x00-\x1f\x7f]+/g, '')
    .replace(/[^A-Za-z0-9._ ()-]+/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(-120);
  return base || 'file';
}

/** Logged-in upload: one file per request; client loops up to 5 times. */
export async function handleLeadFiles(request, env, ctx) {
  if (request.method !== 'POST') return json({ success: false, message: 'Method not allowed' }, 405);
  if (!R2(env)) return json({ success: false, message: 'File uploads are not configured.' }, 503);

  const ip = request.headers.get('CF-Connecting-IP') || '';
  const ipHash = await sha256Hex(`${ip}|amy-lead-files`);

  if (DB(env)) {
    try {
      const since = new Date(Date.now() - 3600000).toISOString();
      const row = await DB(env).prepare(
        'SELECT COUNT(*) AS n FROM lead_files WHERE ip_hash = ? AND created_at >= ?'
      ).bind(ipHash, since).first();
      if (row && Number(row.n) >= MAX_UPLOADS_PER_HOUR) {
        return json({ success: false, message: 'Too many uploads. Please call (818) 302-5614.' }, 429);
      }
    } catch { /* rate limiting is best-effort */ }
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ success: false, message: 'Could not read the upload.' }, 400);
  }

  const file = form.get('file');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
    return json({ success: false, message: 'No file received.' }, 400);
  }
  if (file.size > MAX_FILE_BYTES) {
    return json({ success: false, message: 'Each file must be 10 MB or smaller.' }, 413);
  }
  if (file.size === 0) {
    return json({ success: false, message: 'That file is empty.' }, 400);
  }

  const buf = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniffType(buf);
  if (!sniffed) {
    return json({ success: false, message: 'Please upload a JPG, PNG, WebP, HEIC or PDF file.' }, 415);
  }
  const declared = String(file.type || '').toLowerCase();
  // Trust the bytes, not the browser: allow a declared/actual mismatch only
  // inside the image family (HEIC is frequently mislabelled).
  if (declared && !declared.startsWith('image/') && declared !== 'application/pdf') {
    return json({ success: false, message: 'Unsupported file type.' }, 415);
  }
  if (declared === 'application/pdf' && sniffed !== 'application/pdf') {
    return json({ success: false, message: 'That file is not a valid PDF.' }, 415);
  }

  const token = String(form.get('upload_token') || '');
  if (!/^[a-zA-Z0-9-]{16,64}$/.test(token)) {
    return json({ success: false, message: 'Upload session expired — please reload the page.' }, 400);
  }

  const id = uid('file');
  const sha = await sha256Hex(buf);
  const now = new Date();
  const key = `leads/${now.toISOString().slice(0, 10)}/${token}/${id}-${safeName(file.name)}`;

  try {
    await R2(env).put(key, buf, {
      httpMetadata: { contentType: sniffed, cacheControl: 'private, no-store' },
      customMetadata: { sha256: sha, original: safeName(file.name) },
    });
  } catch (err) {
    console.warn('R2 put failed:', err && err.message);
    return json({ success: false, message: 'Upload failed. Please try again or call us.' }, 500);
  }

  if (DB(env)) {
    try {
      await DB(env).prepare(
        `INSERT INTO lead_files (id, upload_token, created_at, r2_key, filename, content_type, bytes, sha256, status, ip_hash)
         VALUES (?,?,?,?,?,?,?,?, 'pending', ?)`
      ).bind(id, token, now.toISOString(), key, safeName(file.name), sniffed, buf.length, sha, ipHash).run();
    } catch (err) {
      console.warn('lead_files insert failed:', err && err.message);
      // The object is orphaned but unreachable without an admin token.
      return json({ success: false, message: 'Upload could not be recorded. Please retry.' }, 500);
    }
  }

  return json({
    success: true,
    upload_token: token,
    file: { id, name: safeName(file.name), size: buf.length, type: sniffed },
  });
}

/* ---------------------------------------------------------------- HubSpot */

async function hubspot(env, path, init = {}) {
  const res = await fetch(`https://api.hubapi.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.HUBSPOT_TOKEN}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text.slice(0, 500) }; }
  return { ok: res.ok, status: res.status, body };
}

function splitName(name) {
  const parts = String(name || '').trim().split(/\s+/);
  return { firstname: parts[0] || '', lastname: parts.slice(1).join(' ') || '' };
}

function followUpIso(urgency) {
  const now = Date.now();
  if (urgency === 'emergency') return new Date(now + 15 * 60000).toISOString();
  if (urgency === 'same-day') return new Date(now + 2 * 3600000).toISOString();
  const d = new Date(now + 24 * 3600000);
  d.setUTCHours(17, 0, 0, 0); // 9am Pacific during DST
  return d.toISOString();
}

async function findHubSpotContact(env, lead) {
  const filters = [];
  if (lead.email_norm) filters.push({ propertyName: 'email', operator: 'EQ', value: lead.email_norm });
  if (lead.phone_norm) filters.push({ propertyName: 'phone', operator: 'EQ', value: lead.phone });
  if (!filters.length) return null;
  const res = await hubspot(env, '/crm/v3/objects/contacts/search', {
    method: 'POST',
    body: JSON.stringify({ filterGroups: filters.slice(0, 1).map((f) => ({ filters: [f] })), limit: 1 }),
  });
  if (res.ok && res.body && Array.isArray(res.body.results) && res.body.results.length) {
    return res.body.results[0].id;
  }
  return null;
}

/** Best-effort HubSpot sync. Never throws; records the outcome in D1. */
export async function syncLeadToHubSpot(env, lead) {
  if (!env.HUBSPOT_TOKEN) return { ok: false, reason: 'not-configured' };
  if (lead.duplicate_of) return { ok: false, reason: 'duplicate' };

  try {
    const { firstname, lastname } = splitName(lead.name);
    let contactId = await findHubSpotContact(env, lead);

    if (!contactId) {
      const created = await hubspot(env, '/crm/v3/objects/contacts', {
        method: 'POST',
        body: JSON.stringify({
          properties: {
            email: lead.email_norm || undefined,
            phone: lead.phone || undefined,
            firstname,
            lastname,
            city: lead.city || undefined,
            lifecyclestage: 'lead',
            hs_lead_status: 'NEW',
            website: lead.source_page ? `https://amyelectric.com${lead.source_page}` : undefined,
          },
        }),
      });
      if (!created.ok) {
        return { ok: false, reason: `contact ${created.status}`, detail: created.body };
      }
      contactId = created.body.id;
    }

    const pipeline = lead.segment === 'commercial'
      ? (env.HUBSPOT_PIPELINE_COMMERCIAL || 'default')
      : (env.HUBSPOT_PIPELINE_RESIDENTIAL || 'default');
    const stage = lead.segment === 'commercial'
      ? (env.HUBSPOT_STAGE_COMMERCIAL || 'appointmentscheduled')
      : (env.HUBSPOT_STAGE_RESIDENTIAL || 'appointmentscheduled');

    const deal = await hubspot(env, '/crm/v3/objects/deals', {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          dealname: `${lead.segment === 'commercial' ? 'Commercial' : 'Residential'} — ${lead.service || 'Electrical'} — ${lead.name}`,
          pipeline,
          dealstage: stage,
          description: [
            `Score ${lead.score}/100 (${lead.urgency})`,
            `Service: ${lead.service || 'unspecified'}`,
            `City: ${lead.city || 'unspecified'}`,
            lead.message ? `Message: ${lead.message}` : '',
            lead.estimate_json ? `Indicative estimate: ${lead.estimate_json}` : '',
            lead.gclid ? `Google Ads click: ${lead.gclid}` : '',
          ].filter(Boolean).join('\n').slice(0, 60000),
        },
      }),
    });

    let dealId = '';
    if (deal.ok) {
      dealId = deal.body.id;
      await hubspot(env, `/crm/v4/objects/deals/${dealId}/associations/default/contacts/${contactId}`, { method: 'PUT' });
    }

    const task = await hubspot(env, '/crm/v3/objects/tasks', {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          hs_task_subject: `Follow up: ${lead.name} — ${lead.service || 'electrical'}`,
          hs_task_body: `Score ${lead.score}/100 · ${lead.urgency}\nPhone: ${lead.phone}\nCity: ${lead.city || 'n/a'}`,
          hs_task_status: 'NOT_STARTED',
          hs_task_type: 'TODO',
          hs_timestamp: followUpIso(lead.urgency),
        },
      }),
    });
    const taskId = task.ok ? task.body.id : '';
    if (taskId) {
      await hubspot(env, `/crm/v4/objects/tasks/${taskId}/associations/default/contacts/${contactId}`, { method: 'PUT' });
    }

    await markCrm(env, lead.id, {
      status: 'synced', contactId, dealId, taskId, provider: 'hubspot',
    });
    return { ok: true, contactId, dealId, taskId };
  } catch (err) {
    await markCrm(env, lead.id, { status: 'failed', error: err && err.message, provider: 'hubspot' });
    return { ok: false, reason: 'exception' };
  }
}

/** Legacy webhook path (GHL / Zapier). Kept so existing automation still runs. */
export async function syncLeadToWebhook(env, lead) {
  if (!env.CRM_WEBHOOK_URL) return { ok: false, reason: 'not-configured' };
  try {
    const res = await fetch(env.CRM_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'amyelectric.com',
        lead_id: lead.id,
        submittedAt: lead.created_at,
        contact: { name: lead.name, email: lead.email, phone: lead.phone, city: lead.city },
        project: { service: lead.service, request_type: lead.request_type, message: lead.message },
        classification: { segment: lead.segment, urgency: lead.urgency, score: lead.score },
        attribution: {
          source_page: lead.source_page, utm_source: lead.utm_source,
          utm_medium: lead.utm_medium, utm_campaign: lead.utm_campaign, gclid: lead.gclid,
        },
        estimate: lead.estimate_json || null,
      }),
    });
    return { ok: res.ok };
  } catch {
    return { ok: false, reason: 'exception' };
  }
}

/* ------------------------------------------------------------- admin API */

function csvEscape(v) {
  const s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function handleAdminApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const isHttps = url.protocol === 'https:';

  if (path === '/api/admin/session' && request.method === 'POST') {
    if (!env || !env.ADMIN_TOKEN) return json({ success: false, message: 'Admin auth not configured' }, 503);
    let b = {};
    try { b = await request.json(); } catch { b = {}; }
    const token = typeof b.token === 'string' ? b.token.trim() : '';
    if (!token || !timingSafeEqual(token, env.ADMIN_TOKEN)) {
      return json({ success: false, message: 'Invalid admin token' }, 401);
    }
    const cookieVal = await signSession(env.ADMIN_TOKEN);
    return json({ success: true }, 200, {
      'Set-Cookie': sessionCookieHeader(cookieVal, isHttps, SESSION_TTL_SEC),
    });
  }

  if (path === '/api/admin/logout' && request.method === 'POST') {
    return json({ success: true }, 200, {
      'Set-Cookie': sessionCookieHeader('', isHttps, 0),
    });
  }

  if (!isAdmin(request, env) && !(await isAdminSession(request, env))) {
    return json({ success: false, message: 'Unauthorized' }, 401);
  }

  if (path === '/api/admin/stats') {
    const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days')) || 30));
    return json({ success: true, stats: await leadStats(env, days) });
  }

  const sendApprovalMatch = path.match(/^\/api\/admin\/estimates\/(est_[a-zA-Z0-9_-]{4,40})\/send-approval$/);
  if (sendApprovalMatch && request.method === 'POST') {
    if (!DB(env)) return json({ success: false, message: 'DB not configured' }, 503);
    const estId = sendApprovalMatch[1];
    const est = await DB(env).prepare('SELECT * FROM crm_estimates WHERE id = ?').bind(estId).first();
    if (!est) return json({ success: false, message: 'Estimate not found' }, 404);
    const now = new Date().toISOString();
    const signer = est.approved_by || est.client_name || 'Client';
    const updatedEst = {
      ...est,
      status: 'approved',
      approved_by: signer,
      approved_at: est.approved_at || now,
    };
    await DB(env).prepare(
      `UPDATE crm_estimates SET status = 'approved', approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ?`
    ).bind(signer, updatedEst.approved_at, now, est.id).run();
    const jobId = await upsertApprovedJob(env, updatedEst, signer, now);
    if (est.lead_id) {
      await DB(env).prepare(
        `UPDATE leads SET status = 'approved', crm_status = 'pending', updated_at = ? WHERE id = ?`
      ).bind(now, est.lead_id).run();
      await recordEvent(env, 'estimate_approved', {
        leadId: est.lead_id, label: `Estimate #${est.estimate_num} approval synced/resent`, page: '/admin',
        meta: { job_id: jobId, total_cents: est.total_cents },
      });
    }
    const email = await deliverApprovalEmails(env, updatedEst, signer, url.origin);
    return json({ success: true, estimate_num: est.estimate_num, job_id: jobId, email });
  }

  if (path === '/api/admin/workers') {
    const secrets = {
      ADMIN_TOKEN: Boolean(env && env.ADMIN_TOKEN),
      GA4_ID: Boolean(env && env.GA4_ID),
      OIDC_CLIENT_ID: Boolean(env && env.OIDC_CLIENT_ID),
      TURNSTILE_SECRET_KEY: Boolean(env && env.TURNSTILE_SECRET_KEY),
      RESEND_API_KEY: Boolean(env && env.RESEND_API_KEY),
      TWILIO_ACCOUNT_SID: Boolean(env && env.TWILIO_ACCOUNT_SID),
      TWILIO_AUTH_TOKEN: Boolean(env && env.TWILIO_AUTH_TOKEN),
      TWILIO_FROM_NUMBER: Boolean(env && env.TWILIO_FROM_NUMBER),
      AMRAM_ALERT_PHONE: Boolean(env && env.AMRAM_ALERT_PHONE),
      ALERT_EMAIL: Boolean(env && env.ALERT_EMAIL),
      GBP_DRY_RUN: Boolean(env && env.GBP_DRY_RUN),
    };
    const bindings = {
      db: Boolean(env && env.DB),
      confirmed_db: Boolean(env && env.CONFIRMED_DB),
      crm_db: Boolean(env && (env.CRM_DB || env.DB)),
      lead_files: Boolean(env && env.LEAD_FILES),
      bucket: Boolean(env && env.BUCKET),
      estimates: Boolean(env && env.ESTIMATES),
      ai: Boolean(env && env.AI),
      vectorize: Boolean(env && env.VECTORIZE),
      images: Boolean(env && env.IMAGES),
      assets: Boolean(env && env.ASSETS),
      email: Boolean(env && env.EMAIL),
    };
    const actionItems = [];
    if (!secrets.RESEND_API_KEY) {
      actionItems.push({
        level: 'recommended',
        title: 'RESEND_API_KEY not set',
        detail: 'Needed for reliable external client delivery on /quote/:token/approve and /api/quote-lead.',
        command: 'npx wrangler secret put RESEND_API_KEY --config wrangler.jsonc',
      });
    }
    if (!secrets.TWILIO_ACCOUNT_SID || !secrets.TWILIO_AUTH_TOKEN) {
      actionItems.push({
        level: 'optional',
        title: 'Twilio SMS alerts not configured',
        detail: 'Optional SMS alerts for /api/quote-lead.',
        command: 'npx wrangler secret put TWILIO_ACCOUNT_SID --config wrangler.jsonc',
      });
    }
    if (!bindings.vectorize) {
      actionItems.push({
        level: 'optional',
        title: 'Vectorize binding inactive',
        detail: 'Semantic RAG index (amy-electric-rag for /api/ask) is commented out in wrangler.jsonc.',
        command: 'npx wrangler vectorize create amy-electric-rag --dimensions=384 --metric=cosine',
      });
    }
    return json({
      success: true,
      timestamp: new Date().toISOString(),
      siteWorker: {
        name: 'amy-electric-site',
        version: '1.2.0',
        compatibilityDate: '2026-12-26',
        cron: '0 16 * * *',
        routes: ['amyelectric.com/*', 'amy-electric-site.a-m-y-electricalservice.workers.dev'],
        bindings,
        note: 'Both BUCKET (photo-handler.js) and ESTIMATES (estimator-bundle.js) intentionally share the R2 "estimates" bucket.',
      },
      secrets,
      otherWorkers: [
        {
          name: 'amyelectric-lead-automation',
          inRepo: false,
          route: 'amyelectric.com/api/leads',
          note: 'Owner-managed; leave untouched per AGENTS.md.',
        },
        {
          name: 'amyelectric-marketing-agent',
          inRepo: false,
          route: 'workers.dev only (no zone route)',
          note: 'Owner-managed Durable Object app; /dashboard returns 401.',
        },
      ],
      probes: [
        { label: 'Health API', method: 'GET', path: '/api/health' },
        { label: 'MCP ping', method: 'POST', path: '/mcp', body: { jsonrpc: '2.0', id: 1, method: 'ping' } },
        { label: 'OpenAPI spec', method: 'GET', path: '/openapi.json' },
        { label: 'API Catalog', method: 'GET', path: '/.well-known/api-catalog' },
        { label: 'MCP Server Card', method: 'GET', path: '/.well-known/mcp/server-card.json' },
        { label: 'Agent Mode View', method: 'GET', path: '/?mode=agent' },
        { label: 'llms.txt', method: 'GET', path: '/llms.txt' },
      ],
      actionItems,
    });
  }

  if (path === '/api/admin/leads') {
    if (!DB(env)) return json({ success: true, leads: [] });
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 50));
    const status = url.searchParams.get('status') || '';
    const crm = url.searchParams.get('crm') || '';
    const segment = url.searchParams.get('segment') || '';
    const urgency = url.searchParams.get('urgency') || '';
    const source = url.searchParams.get('source') || '';
    const q = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 120);
    const includeDuplicates = url.searchParams.get('include_duplicates') !== '0';

    let rows;
    if (crm === 'pending') {
      // Anything not yet delivered to the CRM, oldest first so the local
      // EspoCRM agent drains the backlog in order.
      rows = await DB(env).prepare(
        `SELECT * FROM leads
          WHERE crm_status IN ('pending','failed','skipped') AND duplicate_of = ''
          ORDER BY created_at ASC LIMIT ?`
      ).bind(limit).all();
    } else {
      const where = [];
      const args = [];
      if (status) { where.push('status = ?'); args.push(status); }
      if (segment) { where.push('segment = ?'); args.push(segment); }
      if (urgency) { where.push('urgency = ?'); args.push(urgency); }
      if (source === 'website') {
        where.push("(source_page IS NULL OR source_page NOT LIKE 'email:%')");
      } else if (source === 'email') {
        where.push("source_page LIKE 'email:%'");
      }
      if (!includeDuplicates && status !== 'duplicate') {
        where.push("(duplicate_of = '' OR duplicate_of IS NULL) AND status != 'duplicate'");
      }
      if (q) {
        const pat = `%${q}%`;
        where.push(
          "(LOWER(name) LIKE ? OR LOWER(phone) LIKE ? OR LOWER(COALESCE(email,'')) LIKE ? "
          + "OR LOWER(COALESCE(city,'')) LIKE ? OR LOWER(COALESCE(service,'')) LIKE ? "
          + "OR LOWER(COALESCE(message,'')) LIKE ?)"
        );
        args.push(pat, pat, pat, pat, pat, pat);
      }
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
      rows = await DB(env).prepare(
        `SELECT leads.*,
                (SELECT COUNT(*) FROM lead_files lf WHERE lf.lead_id = leads.id AND lf.status != 'deleted') AS file_count
           FROM leads ${clause}
          ORDER BY created_at DESC LIMIT ?`
      ).bind(...args, limit).all();
    }
    return json({ success: true, leads: (rows && rows.results) || [] });
  }

  if (path === '/api/admin/leads.csv') {
    if (!DB(env)) return new Response('id\n', { headers: { 'Content-Type': 'text/csv' } });
    const source = url.searchParams.get('source') || '';
    const whereSql = source === 'website'
      ? "WHERE (source_page IS NULL OR source_page NOT LIKE 'email:%')"
      : source === 'email'
        ? "WHERE source_page LIKE 'email:%'"
        : '';
    const rows = await DB(env).prepare(
      `SELECT id, created_at, name, phone, email, city, service, segment, urgency, score,
              status, source_page, utm_source, utm_campaign, crm_status, duplicate_of
         FROM leads ${whereSql} ORDER BY created_at DESC LIMIT 5000`
    ).all();
    const cols = ['id', 'created_at', 'name', 'phone', 'email', 'city', 'service', 'segment',
      'urgency', 'score', 'status', 'source_page', 'utm_source', 'utm_campaign', 'crm_status', 'duplicate_of'];
    const lines = [cols.join(',')];
    for (const r of (rows.results || [])) lines.push(cols.map((c) => csvEscape(r[c])).join(','));
    return new Response(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="amy-leads.csv"',
        'Cache-Control': 'no-store',
      },
    });
  }

  if (path.startsWith('/api/admin/lead/') && !path.endsWith('/crm') && !path.endsWith('/notes') && request.method === 'GET') {
    if (!DB(env)) return json({ success: false, message: 'No database' }, 503);
    const id = path.slice('/api/admin/lead/'.length);
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) return json({ success: false, message: 'Bad id' }, 400);
    const lead = await DB(env).prepare('SELECT * FROM leads WHERE id = ?').bind(id).first();
    if (!lead) return json({ success: false, message: 'Not found' }, 404);
    const filesRes = await DB(env).prepare(
      `SELECT id, filename, content_type, bytes, created_at
         FROM lead_files WHERE lead_id = ? AND status != 'deleted' ORDER BY created_at ASC`
    ).bind(id).all();
    const eventsRes = await DB(env).prepare(
      `SELECT id, event, label, page, meta, created_at
         FROM lead_events WHERE lead_id = ? ORDER BY created_at DESC LIMIT 50`
    ).bind(id).all();
    let estimates = [];
    try {
      const estRes = await DB(env).prepare(
        `SELECT * FROM crm_estimates WHERE lead_id = ? ORDER BY created_at DESC LIMIT 20`
      ).bind(id).all();
      estimates = (estRes && estRes.results) || [];
    } catch { estimates = []; }
    return json({
      success: true,
      lead,
      files: (filesRes && filesRes.results) || [],
      events: (eventsRes && eventsRes.results) || [],
      estimates,
    });
  }

  if (path.startsWith('/api/admin/lead/') && path.endsWith('/notes') && request.method === 'POST') {
    if (!DB(env)) return json({ success: false, message: 'No database' }, 503);
    const id = path.slice('/api/admin/lead/'.length, -'/notes'.length);
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) return json({ success: false, message: 'Bad id' }, 400);
    let b = {};
    try { b = await request.json(); } catch { b = {}; }
    const note = typeof b.note === 'string' ? b.note.trim().slice(0, 2000) : '';
    if (!note) return json({ success: false, message: 'Note is required' }, 400);
    const existing = await DB(env).prepare('SELECT id FROM leads WHERE id = ?').bind(id).first();
    if (!existing) return json({ success: false, message: 'Not found' }, 404);
    const author = typeof b.author === 'string' && b.author.trim() ? b.author.trim().slice(0, 80) : 'Admin';
    const evtId = uid('evt');
    const createdAt = new Date().toISOString();
    const meta = JSON.stringify({ note });
    await DB(env).prepare(
      `INSERT INTO lead_events (id, lead_id, event, label, page, meta, created_at)
       VALUES (?,?,?,?,?,?,?)`
    ).bind(evtId, id, 'crm_note', author, '/admin', meta, createdAt).run();
    return json({
      success: true,
      event: { id: evtId, lead_id: id, event: 'crm_note', label: author, page: '/admin', meta, created_at: createdAt },
    });
  }

  if (path.startsWith('/api/admin/lead/') && !path.endsWith('/crm') && !path.endsWith('/notes') && request.method === 'POST') {
    if (!DB(env)) return json({ success: false, message: 'No database' }, 503);
    const id = path.slice('/api/admin/lead/'.length);
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) return json({ success: false, message: 'Bad id' }, 400);
    let body = {};
    try { body = await request.json(); } catch { body = {}; }
    const allowed = [
      'status', 'owner', 'follow_up_at',
      'name', 'phone', 'email', 'city', 'service', 'segment', 'urgency', 'message',
    ];
    const pipelineStatuses = new Set([
      'new', 'contacted', 'qualified', 'site-visit', 'quoted', 'approved',
      'permit', 'scheduled', 'in-progress', 'inspection', 'invoiced',
      'completed', 'won', 'lost', 'duplicate',
    ]);
    const segments = new Set(['residential', 'commercial']);
    const urgencies = new Set(['emergency', 'same-day', 'standard', 'planning']);
    const sets = [];
    const vals = [];
    const changed = {};
    for (const k of allowed) {
      if (typeof body[k] !== 'string') continue;
      const maxLen = k === 'message' ? 4000 : 200;
      const v = body[k].trim().slice(0, maxLen);
      if (k === 'status' && !pipelineStatuses.has(v)) continue;
      if (k === 'segment' && !segments.has(v)) continue;
      if (k === 'urgency' && !urgencies.has(v)) continue;
      if (k === 'name' && !v) continue;
      sets.push(`${k} = ?`); vals.push(v);
      changed[k] = v;
      if (k === 'phone') {
        sets.push('phone_norm = ?'); vals.push(normalizePhone(v));
      }
      if (k === 'email') {
        sets.push('email_norm = ?'); vals.push(normalizeEmail(v));
      }
    }
    if (!sets.length) return json({ success: false, message: 'Nothing to update' }, 400);
    sets.push('updated_at = ?'); vals.push(new Date().toISOString());
    await DB(env).prepare(`UPDATE leads SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, id).run();
    if (changed.status) {
      const jobStages = new Set(['approved', 'permit', 'scheduled', 'in-progress', 'inspection', 'invoiced', 'completed', 'lost']);
      if (jobStages.has(changed.status)) {
        const nowIso = new Date().toISOString();
        const completedAt = changed.status === 'completed' ? nowIso : null;
        try {
          await DB(env).prepare(
            `UPDATE jobs SET status = ?, completed_at = COALESCE(?, completed_at), updated_at = ? WHERE lead_id = ?`
          ).bind(changed.status, completedAt, nowIso, id).run();
        } catch { /* non-fatal */ }
      }
    }
    const summary = Object.entries(changed)
      .map(([k, v]) => `${k}: ${k === 'message' ? 'updated' : (v || 'cleared')}`)
      .join(' · ')
      .slice(0, 190);
    await recordEvent(env, 'lead_updated', { leadId: id, label: summary, page: '/admin', meta: changed });
    const updated = await DB(env).prepare('SELECT * FROM leads WHERE id = ?').bind(id).first();
    return json({ success: true, lead: updated || null });
  }

  if (path.startsWith('/api/admin/lead/') && path.endsWith('/crm') && request.method === 'POST') {
    if (!DB(env)) return json({ success: false, message: 'No database' }, 503);
    const id = path.slice('/api/admin/lead/'.length, -'/crm'.length);
    let b = {};
    try { b = await request.json(); } catch { b = {}; }
    const requested = b.crm_status || b.status;
    const status = ['synced', 'failed', 'skipped', 'pending'].includes(requested) ? requested : 'failed';
    await markCrm(env, id, {
      status,
      contactId: typeof b.contact_id === 'string' ? b.contact_id : '',
      dealId: typeof b.deal_id === 'string' ? b.deal_id : '',
      taskId: typeof b.task_id === 'string' ? b.task_id : '',
      error: typeof b.error === 'string' ? b.error : '',
      provider: typeof b.provider === 'string' ? b.provider : 'espocrm',
    });
    return json({ success: true });
  }

  if (path === '/api/admin/spend' && request.method === 'POST') {
    let b = {};
    try { b = await request.json(); } catch { b = {}; }
    const day = String(b.day || '').slice(0, 10);
    const channel = String(b.channel || '').slice(0, 40);
    const campaign = String(b.campaign || '').slice(0, 120);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !channel || !campaign) {
      return json({ success: false, message: 'day, channel and campaign are required' }, 400);
    }
    await DB(env).prepare(
      `INSERT INTO ad_spend (id, day, channel, campaign, spend_cents, impressions, clicks, leads, qualified, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(day, channel, campaign) DO UPDATE SET
         spend_cents = excluded.spend_cents, impressions = excluded.impressions,
         clicks = excluded.clicks, leads = excluded.leads, qualified = excluded.qualified,
         notes = excluded.notes`
    ).bind(uid('spend'), day, channel, campaign,
      Math.max(0, Math.round(Number(b.spend_cents) || 0)),
      Math.max(0, Math.round(Number(b.impressions) || 0)),
      Math.max(0, Math.round(Number(b.clicks) || 0)),
      Math.max(0, Math.round(Number(b.leads) || 0)),
      Math.max(0, Math.round(Number(b.qualified) || 0)),
      String(b.notes || '').slice(0, 500), new Date().toISOString()).run();
    return json({ success: true });
  }

  if (path === '/api/admin/jobs' && request.method === 'GET') {
    if (!DB(env)) return json({ success: true, jobs: [] });
    const rows = await DB(env).prepare('SELECT * FROM jobs ORDER BY created_at DESC LIMIT 100').all();
    return json({ success: true, jobs: (rows && rows.results) || [] });
  }

  if (path === '/api/admin/jobs' && request.method === 'POST') {
    let b = {};
    try { b = await request.json(); } catch { b = {}; }
    if (!b.lead_id && !b.service) return json({ success: false, message: 'lead_id or service required' }, 400);
    const now = new Date().toISOString();
    const id = uid('job');
    await DB(env).prepare(
      `INSERT INTO jobs (id, lead_id, created_at, updated_at, status, service, quoted_cents, revenue_cents, scheduled_at, completed_at, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(id, b.lead_id || null, now, now,
      String(b.status || 'quoted').slice(0, 20), String(b.service || '').slice(0, 60),
      Math.max(0, Math.round(Number(b.quoted_cents) || 0)),
      Math.max(0, Math.round(Number(b.revenue_cents) || 0)),
      b.scheduled_at || null, b.completed_at || null, String(b.notes || '').slice(0, 1000)).run();
    return json({ success: true, id });
  }

  if (path === '/api/admin/report') {
    const days = Math.min(180, Math.max(7, Number(url.searchParams.get('days')) || 7));
    return json({ success: true, report: await weeklyReport(env, days) });
  }

  if (path.startsWith('/api/admin/file/')) {
    if (!R2(env)) return json({ success: false, message: 'No storage' }, 503);
    const id = path.slice('/api/admin/file/'.length);
    if (!/^file_[a-f0-9]{8,40}$/.test(id)) return json({ success: false, message: 'Bad id' }, 400);
    const row = await DB(env).prepare('SELECT * FROM lead_files WHERE id = ?').bind(id).first();
    if (!row) return json({ success: false, message: 'Not found' }, 404);
    const obj = await R2(env).get(row.r2_key);
    if (!obj) return json({ success: false, message: 'Object missing' }, 404);
    const inline = url.searchParams.get('inline') === '1';
    const safeFilename = String(row.filename).replace(/"/g, '');
    const headers = {
      'Content-Type': row.content_type,
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safeFilename}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    if (inline) headers['Content-Security-Policy'] = 'sandbox';
    return new Response(obj.body, { headers });
  }

  if (path === '/api/admin/prospects') {
    if (!DB(env)) return json({ success: false, message: 'No database' }, 503);
    if (request.method === 'GET') {
      const rows = await DB(env).prepare(
        'SELECT * FROM prospects ORDER BY score DESC, created_at DESC LIMIT 200'
      ).all();
      return json({ success: true, prospects: (rows && rows.results) || [] });
    }
    if (request.method === 'POST') {
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      const items = Array.isArray(b.prospects) ? b.prospects.slice(0, 500) : [b];
      const now = new Date().toISOString();
      let saved = 0;
      for (const item of items) {
        const permitRef = String(item.permit_ref || '').slice(0, 80);
        const source = String(item.source || 'manual').slice(0, 40);
        if (!item.company && !item.contact_name && !permitRef) continue;
        try {
          await DB(env).prepare(
            `INSERT INTO prospects (id, created_at, updated_at, company, contact_name, email, phone,
              city, segment, source, permit_ref, project_address, zip, project_type, score, status, notes)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
             ON CONFLICT(source, permit_ref) DO UPDATE SET
               updated_at = excluded.updated_at,
               score = MAX(prospects.score, excluded.score),
               project_type = COALESCE(NULLIF(excluded.project_type,''), prospects.project_type),
               notes = COALESCE(NULLIF(excluded.notes,''), prospects.notes)`
          ).bind(
            uid('pros'), now, now,
            String(item.company || '').slice(0, 160),
            String(item.contact_name || '').slice(0, 120),
            String(item.email || '').slice(0, 160),
            String(item.phone || '').slice(0, 40),
            String(item.city || '').slice(0, 80),
            String(item.segment || 'general-contractor').slice(0, 40),
            source, permitRef,
            String(item.project_address || '').slice(0, 200),
            String(item.zip || '').slice(0, 12),
            String(item.project_type || '').slice(0, 120),
            Math.max(0, Math.min(100, Math.round(Number(item.score) || 0))),
            String(item.status || 'new').slice(0, 20),
            String(item.notes || '').slice(0, 1000),
          ).run();
          saved += 1;
        } catch { /* skip one bad row */ }
      }
      return json({ success: true, saved });
    }
  }

  if (path === '/api/admin/qualify' && request.method === 'POST') {
    let b = {};
    try { b = await request.json(); } catch { b = {}; }
    const result = await aiQualify(env, b);
    return json({ success: true, qualification: result, draft_reply: draftReply({
      name: b.name, service: b.service, urgency: result.urgency,
    }) });
  }

  if (path.startsWith('/api/admin/estimate-catalog/') && request.method === 'DELETE') {
    if (!DB(env)) return json({ success: false, message: 'No database' }, 503);
    const id = path.slice('/api/admin/estimate-catalog/'.length);
    if (!/^[a-zA-Z0-9_-]{3,64}$/.test(id)) return json({ success: false, message: 'Bad id' }, 400);
    await DB(env).prepare('DELETE FROM estimate_catalog WHERE id = ?').bind(id).run();
    return json({ success: true });
  }

  if (path === '/api/admin/estimate-catalog') {
    if (!DB(env)) return json({ success: false, message: 'No database' }, 503);
    if (request.method === 'GET') {
      try {
        const rows = await DB(env).prepare(
          'SELECT * FROM estimate_catalog ORDER BY category ASC, description ASC LIMIT 200'
        ).all();
        return json({ success: true, items: (rows && rows.results) || [] });
      } catch {
        return json({ success: true, items: [] });
      }
    }
    if (request.method === 'POST') {
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      const description = String(b.description || '').trim().slice(0, 200);
      if (!description) return json({ success: false, message: 'description is required' }, 400);
      const category = String(b.category || 'general').trim().slice(0, 40);
      const detail = String(b.detail || '').trim().slice(0, 1000);
      const unitPrice = Math.max(0, Math.min(1000000, Math.round((Number(b.unit_price) || 0) * 100) / 100));
      const now = new Date().toISOString();
      const id = b.id && /^[a-zA-Z0-9_-]{3,64}$/.test(String(b.id)) ? String(b.id) : uid('cat');
      await DB(env).prepare(
        `INSERT INTO estimate_catalog (id, category, description, detail, unit_price, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET
           category = excluded.category, description = excluded.description,
           detail = excluded.detail, unit_price = excluded.unit_price, updated_at = excluded.updated_at`
      ).bind(id, category, description, detail, unitPrice, now, now).run();
      return json({
        success: true,
        item: { id, category, description, detail, unit_price: unitPrice, updated_at: now },
      });
    }
  }

  if (path.startsWith('/api/admin/estimates/') && request.method === 'DELETE') {
    if (!DB(env)) return json({ success: false, message: 'No database' }, 503);
    const id = path.slice('/api/admin/estimates/'.length);
    if (!/^est_[a-zA-Z0-9_-]{4,40}$/.test(id)) return json({ success: false, message: 'Bad id' }, 400);
    await DB(env).prepare('DELETE FROM crm_estimates WHERE id = ?').bind(id).run();
    return json({ success: true });
  }

  if (path === '/api/admin/estimates') {
    if (!DB(env)) return json({ success: false, message: 'No database' }, 503);
    if (request.method === 'GET') {
      const leadId = url.searchParams.get('lead_id') || '';
      const rows = leadId
        ? await DB(env).prepare('SELECT * FROM crm_estimates WHERE lead_id = ? ORDER BY created_at DESC LIMIT 50').bind(leadId).all()
        : await DB(env).prepare('SELECT * FROM crm_estimates ORDER BY created_at DESC LIMIT 100').all();
      return json({ success: true, estimates: (rows && rows.results) || [] });
    }
    if (request.method === 'POST') {
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      const clientName = String(b.client_name || '').trim().slice(0, 160);
      const projectTitle = String(b.project_title || '').trim().slice(0, 200);
      if (!clientName || !projectTitle) {
        return json({ success: false, message: 'client_name and project_title are required' }, 400);
      }
      const calc = computeEstimateTotals(b.items, b.tax_rate, b.deposit_dollars);
      if (!calc.items.length) {
        return json({ success: false, message: 'At least one line item is required' }, 400);
      }
      const allowedStatus = new Set(['draft', 'sent', 'viewed', 'approved', 'declined']);
      const status = allowedStatus.has(b.status) ? b.status : 'draft';
      const now = new Date().toISOString();
      const expiresAt = String(b.expires_at || '').trim().slice(0, 32)
        || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const leadId = b.lead_id ? String(b.lead_id).trim().slice(0, 64) : null;
      const clientEmail = String(b.client_email || '').trim().slice(0, 160);
      const clientPhone = String(b.client_phone || '').trim().slice(0, 40);
      const clientAddress = String(b.client_address || '').trim().slice(0, 240);
      const notes = String(b.notes || '').trim().slice(0, 4000);
      const terms = String(b.terms || '').trim().slice(0, 4000);
      const itemsJson = JSON.stringify(calc.items);

      let est = null;
      let newlyApproved = false;
      if (b.id && /^est_[a-zA-Z0-9_-]{4,40}$/.test(String(b.id))) {
        const existing = await DB(env).prepare('SELECT * FROM crm_estimates WHERE id = ?').bind(b.id).first();
        if (existing) {
          const approvedBy = status === 'approved' ? (existing.approved_by || clientName) : existing.approved_by;
          const approvedAt = status === 'approved' ? (existing.approved_at || now) : existing.approved_at;
          newlyApproved = status === 'approved' && existing.status !== 'approved';
          await DB(env).prepare(
            `UPDATE crm_estimates
                SET updated_at = ?, expires_at = ?, status = ?, client_name = ?, client_email = ?,
                    client_phone = ?, client_address = ?, project_title = ?, items_json = ?,
                    subtotal_cents = ?, tax_rate = ?, tax_cents = ?, total_cents = ?,
                    deposit_cents = ?, notes = ?, terms = ?, approved_by = ?, approved_at = ?
              WHERE id = ?`
          ).bind(
            now, expiresAt, status, clientName, clientEmail, clientPhone, clientAddress,
            projectTitle, itemsJson, calc.subtotalCents, calc.taxRate, calc.taxCents,
            calc.totalCents, calc.depositCents, notes, terms, approvedBy || null, approvedAt || null, existing.id,
          ).run();
          est = {
            ...existing, updated_at: now, expires_at: expiresAt, status, client_name: clientName,
            client_email: clientEmail, client_phone: clientPhone, client_address: clientAddress,
            project_title: projectTitle, items_json: itemsJson, subtotal_cents: calc.subtotalCents,
            tax_rate: calc.taxRate, tax_cents: calc.taxCents, total_cents: calc.totalCents,
            deposit_cents: calc.depositCents, notes, terms, approved_by: approvedBy || null, approved_at: approvedAt || null,
          };
          if (leadId) {
            await recordEvent(env, 'estimate_updated', {
              leadId, label: `Estimate #${est.estimate_num} (${status})`, page: '/admin',
              meta: { id: est.id, total_cents: est.total_cents },
            });
          }
        }
      }

      if (!est) {
        const maxRow = await DB(env).prepare('SELECT COALESCE(MAX(estimate_num), 25755) AS n FROM crm_estimates').first();
        const estimateNum = Number(maxRow && maxRow.n ? maxRow.n : 25755) + 1;
        const id = uid('est');
        const publicToken = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
        const approvedBy = status === 'approved' ? clientName : null;
        const approvedAt = status === 'approved' ? now : null;
        newlyApproved = status === 'approved';
        await DB(env).prepare(
          `INSERT INTO crm_estimates (
            id, estimate_num, public_token, lead_id, created_at, updated_at, expires_at, status,
            client_name, client_email, client_phone, client_address, project_title, items_json,
            subtotal_cents, tax_rate, tax_cents, total_cents, deposit_cents, notes, terms,
            approved_by, approved_at
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
        ).bind(
          id, estimateNum, publicToken, leadId, now, now, expiresAt, status,
          clientName, clientEmail, clientPhone, clientAddress, projectTitle, itemsJson,
          calc.subtotalCents, calc.taxRate, calc.taxCents, calc.totalCents, calc.depositCents,
          notes, terms, approvedBy, approvedAt,
        ).run();
        est = {
          id, estimate_num: estimateNum, public_token: publicToken, lead_id: leadId,
          created_at: now, updated_at: now, expires_at: expiresAt, status,
          client_name: clientName, client_email: clientEmail, client_phone: clientPhone,
          client_address: clientAddress, project_title: projectTitle, items_json: itemsJson,
          subtotal_cents: calc.subtotalCents, tax_rate: calc.taxRate, tax_cents: calc.taxCents,
          total_cents: calc.totalCents, deposit_cents: calc.depositCents, notes, terms,
          approved_by: approvedBy, approved_at: approvedAt,
        };
        if (leadId) {
          await recordEvent(env, 'estimate_created', {
            leadId, label: `Estimate #${estimateNum} created`, page: '/admin',
            meta: { id, total_cents: calc.totalCents },
          });
        }
      }

      if (newlyApproved) {
        const jobId = await upsertApprovedJob(env, est, est.approved_by || clientName, now);
        if (leadId) {
          await recordEvent(env, 'estimate_approved', {
            leadId, label: `Estimate #${est.estimate_num} approved by ${est.approved_by || clientName}`, page: '/admin',
            meta: { job_id: jobId, total_cents: est.total_cents },
          });
        }
        await deliverApprovalEmails(env, est, est.approved_by || clientName, url.origin);
      }

      const shareUrl = `${url.origin}/quote/${est.public_token}`;
      if (leadId) {
        try {
          const estSummary = JSON.stringify({
            estimate_num: est.estimate_num,
            total_cents: est.total_cents,
            low: Math.round(est.total_cents / 100),
            high: Math.round(est.total_cents / 100),
            status: est.status,
            summary: est.project_title,
            share_url: shareUrl,
          });
          const syncSets = ['estimate_json = ?', 'updated_at = ?'];
          const syncVals = [estSummary, now];
          if (clientName) { syncSets.push('name = ?'); syncVals.push(clientName); }
          if (clientPhone) {
            syncSets.push('phone = ?', 'phone_norm = ?');
            syncVals.push(clientPhone, normalizePhone(clientPhone));
          }
          if (clientEmail) {
            syncSets.push('email = ?', 'email_norm = ?');
            syncVals.push(clientEmail, normalizeEmail(clientEmail));
          }
          if (clientAddress) { syncSets.push('city = ?'); syncVals.push(clientAddress); }
          if (status === 'sent') {
            syncSets.push("status = CASE WHEN status IN ('new','contacted','qualified') THEN 'quoted' ELSE status END");
          } else if (status === 'approved') {
            syncSets.push("status = 'approved'", "crm_status = 'pending'");
          }
          await DB(env).prepare(`UPDATE leads SET ${syncSets.join(', ')} WHERE id = ?`).bind(...syncVals, leadId).run();
        } catch { /* non-fatal */ }
      }

      return json({
        success: true,
        estimate: est,
        share_url: shareUrl,
        email_text: buildJoistEmailText(est, url.origin),
      });
    }
  }

  if (path === '/api/admin/draft-estimate' && request.method === 'POST') {
    let b = {};
    try { b = await request.json(); } catch { b = {}; }
    let lead = b;
    if (b.lead_id && DB(env)) {
      const row = await DB(env).prepare('SELECT * FROM leads WHERE id = ?').bind(b.lead_id).first();
      if (row) lead = row;
    }
    return json({ success: true, estimate: draftEstimate(lead), reply: draftReply(lead) });
  }

  return json({ success: false, message: 'Not found' }, 404);
}

/* -------------------------------------------------------- weekly report */

export async function weeklyReport(env, days = 7) {
  const stats = (await leadStats(env, days)) || {};
  const t = stats.totals || {};
  const spend = stats.spend || {};
  const revenue = stats.revenue || {};
  const total = Number(t.total) || 0;
  const won = Number(t.won) || 0;
  const spendCents = Number(spend.spend_cents) || 0;
  const qualified = Number(spend.qualified) || 0;
  const cpl = total ? Math.round(spendCents / total) : 0;
  const cpql = qualified ? Math.round(spendCents / qualified) : 0;
  const closeRate = total ? Math.round((won / total) * 100) : 0;

  const recommendations = [];
  if (!spendCents) recommendations.push('No ad spend recorded — add rows with POST /api/admin/spend so cost-per-lead is real.');
  if (total && Number(t.commercial) / total < 0.2) recommendations.push('Commercial share is under 20% — review the commercial landing page and Ads campaign targeting.');
  if (total && Number(t.emergency) / total < 0.1) recommendations.push('Few emergency-intent leads — the same-day/emergency pages may need stronger above-the-fold dispatch messaging.');
  if (Number(t.avg_score) && Number(t.avg_score) < 50) recommendations.push('Average lead score is low — tighten form qualification or add a service/urgency question.');
  if (closeRate < 15) recommendations.push('Close rate under 15% — audit follow-up speed (emergency leads should be called within 15 minutes).');
  if (!recommendations.length) recommendations.push('Funnel metrics look healthy for this window — keep monitoring weekly.');

  return {
    window_days: days,
    generated_at: new Date().toISOString(),
    leads: {
      total, commercial: Number(t.commercial) || 0, emergency: Number(t.emergency) || 0,
      quoted: Number(t.quoted) || 0, won, avg_score: Math.round(Number(t.avg_score) || 0),
      close_rate_pct: closeRate,
    },
    media: {
      spend_usd: Math.round(spendCents / 100), clicks: Number(spend.clicks) || 0,
      impressions: Number(spend.impressions) || 0, qualified,
      cost_per_lead_usd: Math.round(cpl / 100), cost_per_qualified_lead_usd: Math.round(cpql / 100),
    },
    revenue: {
      completed_jobs: Number(revenue.jobs) || 0,
      revenue_usd: Math.round((Number(revenue.revenue_cents) || 0) / 100),
    },
    top_pages: Array.isArray(stats.top_pages) ? stats.top_pages : [],
    recommendations,
  };
}

/* ------------------------------------------------------------ dashboard */

export async function handleAdminPage() {
  return new Response(renderAdminPage(), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export async function handleWorkersPage() {
  return new Response(renderWorkersPage(), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

async function upsertApprovedJob(env, est, signer, now) {
  if (!DB(env)) return null;
  const jobId = `job_${est.id}`;
  try {
    await DB(env).prepare(
      `INSERT INTO jobs (id, lead_id, created_at, updated_at, status, service, quoted_cents, revenue_cents, notes)
       VALUES (?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET
         updated_at = excluded.updated_at,
         service = excluded.service,
         quoted_cents = excluded.quoted_cents,
         notes = excluded.notes`
    ).bind(
      jobId,
      est.lead_id || null,
      now,
      now,
      'scheduled',
      String(est.project_title || '').slice(0, 120),
      Math.max(0, Math.round(Number(est.total_cents) || 0)),
      0,
      `Approved Estimate #${est.estimate_num} by ${signer} (${est.client_address || 'LA'})`.slice(0, 1000),
    ).run();
    return jobId;
  } catch (err) {
    console.warn('upsertApprovedJob failed:', err && err.message);
    return null;
  }
}

async function sendApprovalEmailViaProvider(env, { to, subject, text, html, replyTo, isContractor = false }) {
  if (!to) return { ok: false, channel: 'none' };
  if (env && env.RESEND_API_KEY) {
    try {
      const payload = {
        from: env.RESEND_FROM_EMAIL || 'AMY Electric <quotes@amyelectric.com>',
        to: [to],
        subject,
        text,
        ...(html ? { html } : {}),
        ...(replyTo ? { reply_to: replyTo } : {}),
      };
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return { ok: res.ok, channel: 'resend', status: res.status };
    } catch {
      return { ok: false, channel: 'resend' };
    }
  }
  if (isContractor && env && env.EMAIL && typeof env.EMAIL.send === 'function') {
    const fromAddr = 'noreply@amyelectric.com';
    try {
      const { EmailMessage } = await import('cloudflare:email');
      const raw = [
        `From: AMY Electric <${fromAddr}>`,
        `To: ${to}`,
        `Subject: ${subject}`,
        `Date: ${new Date().toUTCString()}`,
        `Message-ID: <${crypto.randomUUID()}@amyelectric.com>`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=utf-8',
        '',
        text,
      ].join('\r\n');
      await env.EMAIL.send(new EmailMessage(fromAddr, to, raw));
      return { ok: true, channel: 'cf-email' };
    } catch (err) {
      if (err && (err.code === 'ERR_MODULE_NOT_FOUND' || err.code === 'ERR_UNSUPPORTED_ESM_URL_SCHEME' || /cloudflare:/.test(String(err)))) {
        await env.EMAIL.send({ to, from: fromAddr, subject, text, content: text });
        return { ok: true, channel: 'cf-email' };
      }
      return { ok: false, channel: 'cf-email' };
    }
  }
  try {
    const content = [{ type: 'text/plain', value: text }];
    if (html) content.push({ type: 'text/html', value: html });
    const res = await fetch('https://api.mailchannels.net/tx/v1/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: 'noreply@amyelectric.com', name: 'AMY Electric' },
        subject,
        content,
      }),
    });
    return { ok: res.ok, channel: 'mailchannels', status: res.status };
  } catch {
    return { ok: false, channel: 'mailchannels' };
  }
}

export async function deliverApprovalEmails(env, est, signer, origin) {
  const results = { client: null, contractor: null };
  const tasks = [];
  if (est.client_email) {
    const clientMsg = buildApprovalClientEmail(est, signer, origin);
    tasks.push(
      sendApprovalEmailViaProvider(env, {
        to: est.client_email,
        subject: clientMsg.subject,
        text: clientMsg.text,
        html: clientMsg.html,
        replyTo: 'info@amyelectric.com',
        isContractor: false,
      }).then((r) => { results.client = r; }),
    );
  }
  const contractorTo = (env && (env.ALERT_EMAIL || env.LEAD_NOTIFY_TO)) || 'a.m.y.electricalservice@gmail.com';
  const alertMsg = buildApprovalAlertEmail(est, signer, origin);
  tasks.push(
    sendApprovalEmailViaProvider(env, {
      to: contractorTo,
      subject: alertMsg.subject,
      text: alertMsg.text,
      replyTo: est.client_email || undefined,
      isContractor: true,
    }).then((r) => { results.contractor = r; }),
  );
  await Promise.allSettled(tasks);
  return results;
}

export async function handlePublicEstimate(request, env) {
  if (!DB(env)) return new Response('Service unavailable', { status: 503 });
  const url = new URL(request.url);
  const rest = url.pathname.slice('/quote/'.length);
  const isApprove = rest.endsWith('/approve');
  const token = isApprove ? rest.slice(0, -'/approve'.length) : rest.replace(/\/$/, '');
  if (!/^[a-f0-9]{16,48}$/.test(token)) {
    return new Response('Estimate not found.', { status: 404, headers: { 'X-Robots-Tag': 'noindex, nofollow' } });
  }
  const est = await DB(env).prepare('SELECT * FROM crm_estimates WHERE public_token = ?').bind(token).first();
  if (!est) {
    return new Response('Estimate not found.', { status: 404, headers: { 'X-Robots-Tag': 'noindex, nofollow' } });
  }

  if (isApprove && request.method === 'POST') {
    let b = {};
    try { b = await request.json(); } catch { b = {}; }
    const signer = String(b.name || '').trim().slice(0, 120);
    if (!signer) return json({ success: false, message: 'Please enter your full name.' }, 400);
    const now = new Date().toISOString();
    await DB(env).prepare(
      `UPDATE crm_estimates SET status = 'approved', approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ?`
    ).bind(signer, now, now, est.id).run();
    const updatedEst = { ...est, status: 'approved', approved_by: signer, approved_at: now };
    const jobId = await upsertApprovedJob(env, updatedEst, signer, now);
    if (est.lead_id) {
      await recordEvent(env, 'estimate_approved', {
        leadId: est.lead_id, label: `Estimate #${est.estimate_num} approved by ${signer}`, page: `/quote/${token}`,
        meta: { job_id: jobId, total_cents: est.total_cents },
      });
      try {
        await DB(env).prepare(
          `UPDATE leads SET status = 'approved', crm_status = 'pending', updated_at = ? WHERE id = ?`
        ).bind(now, est.lead_id).run();
      } catch { /* non-fatal */ }
    }
    const emailResults = await deliverApprovalEmails(env, updatedEst, signer, url.origin);
    return json({ success: true, approved_at: now, job_id: jobId, email: emailResults });
  }

  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const viewerIsAdmin = isAdmin(request, env) || await isAdminSession(request, env);
  if (est.status === 'sent' && !viewerIsAdmin) {
    const now = new Date().toISOString();
    try {
      await DB(env).prepare(`UPDATE crm_estimates SET status = 'viewed', updated_at = ? WHERE id = ?`).bind(now, est.id).run();
      est.status = 'viewed';
      if (est.lead_id) {
        await recordEvent(env, 'estimate_viewed', {
          leadId: est.lead_id, label: `Client viewed Estimate #${est.estimate_num}`, page: `/quote/${token}`,
        });
      }
    } catch { /* non-fatal */ }
  }

  return new Response(renderClientEstimatePage(est, { isAdmin: viewerIsAdmin }), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

/* ---------------------------------------------- AI-assisted qualification */

/** Workers AI classification with a deterministic fallback. */
export async function aiQualify(env, input) {
  const rules = scoreLead({
    service: input.service, message: input.message, request_type: input.request_type,
    email: input.email, city: input.city, phone: input.phone,
  });
  if (!env.AI) return { ...rules, source: 'rules' };
  try {
    const prompt = `You are a lead qualifier for an electrical contractor in Los Angeles.
Return STRICT JSON only: {"segment":"residential|commercial","urgency":"emergency|same-day|standard|planning","score":0-100,"summary":"one sentence"}.
Service: ${input.service || 'unknown'}
City: ${input.city || 'unknown'}
Message: ${String(input.message || '').slice(0, 800)}`;
    const out = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 180,
    });
    const text = String((out && out.response) || '');
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || rules.score)));
      return {
        score,
        segment: parsed.segment === 'commercial' ? 'commercial' : 'residential',
        urgency: ['emergency', 'same-day', 'standard', 'planning'].includes(parsed.urgency) ? parsed.urgency : rules.urgency,
        reasons: [String(parsed.summary || 'AI qualification').slice(0, 200)],
        source: 'workers-ai',
      };
    }
  } catch {
    /* fall back to rules */
  }
  return { ...rules, source: 'rules' };
}

/** Draft an estimate skeleton from the submitted project info (AE-042). */
export function draftEstimate(lead) {
  const service = String(lead.service || '');
  const text = `${lead.message || ''}`.toLowerCase();
  const lines = [];
  let low = 0;
  let high = 0;
  if (service.includes('panel')) { lines.push('200A service upgrade (panel, meter, grounding)'); low = 2500; high = 4500; }
  else if (service.includes('ev') || service.includes('tesla')) { lines.push('Level 2 EV charger circuit + install'); low = 350; high = 1200; }
  else if (service.includes('rewir')) { lines.push('Whole-home rewiring (per room / whole house)'); low = 8000; high = 18000; }
  else if (service.includes('repair')) { lines.push('Troubleshooting + repair labor'); low = 150; high = 450; }
  else { lines.push('Electrical service (scope TBD on site)'); low = 150; high = 600; }

  if (/permit|ladbs/.test(text)) lines.push('Permit + inspection coordination (included)');
  if (/drywall|patch|paint/.test(text)) lines.push('Drywall patching excluded unless quoted');
  if (/attic|crawl|conduit/.test(text)) lines.push('Access/conduit conditions to confirm on site');

  return {
    service: service || 'general',
    rangeLow: low,
    rangeHigh: high,
    currency: 'USD',
    lines,
    assumptions: ['Pricing is indicative until an on-site assessment.'],
    permitNote: 'Permits included where required by LADBS; HOA/landlord approvals are the owner\'s responsibility.',
  };
}

/** Draft a customer-facing reply for the lead desk (AE-039). */
export function draftReply(lead) {
  const first = String(lead.name || '').split(' ')[0] || 'there';
  const when = lead.urgency === 'emergency'
    ? 'We are prioritizing your request — a licensed electrician will call you shortly. If anything is sparking, smoking, or hot to the touch, shut the breaker off and call (818) 302-5614 now.'
    : lead.urgency === 'same-day'
      ? 'We can usually reach same-day requests within a few hours when capacity allows.'
      : 'We will follow up within one business day with next steps and a written estimate.';
  return `Hi ${first}, thanks for reaching out to AMY Electric about ${lead.service || 'your electrical project'}. ${when} If you need us sooner, call or text (818) 302-5614. — AMY Electric (C-10 #981578)`;
}

export { MAX_FILE_BYTES, MAX_FILES_PER_LEAD, MAX_UPLOADS_PER_HOUR, normalizePhone, normalizeEmail };
