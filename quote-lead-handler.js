/* AMY Electric — Instant Quote Lead Routing Handler (/api/quote-lead).
 *
 * Handles POST submissions from the "See Your Price Instantly" estimator:
 *   1. Validates Cloudflare Turnstile (fail-closed unless TURNSTILE_DEV_BYPASS=1),
 *      silent honeypot + timing trap, and contact inputs (name + phone or email).
 *   2. Parses estimator_state / estimate into a structured contractor summary.
 *   3. Persists a backup record to D1 (CRM_DB / DB) + optional KV (QUOTE_LEADS_KV).
 *   4. Dispatches instant Twilio SMS to Amram + Resend / EMAIL / MailChannels
 *      contractor job sheet & homeowner confirmation email.
 */

import { buildLead, persistLead, recordEvent, normalizePhone } from './lead-store.js';

const ALLOWED_TS_HOSTS = new Set([
  'amyelectric.com',
  'www.amyelectric.com',
  'amy-electric-site.a-m-y-electricalservice.workers.dev',
]);

const SERVICE_LABELS = {
  'ev-charger': 'EV Charger Installation',
  'panel-upgrade': '200A Panel Upgrade',
  'rewiring': 'Whole-Home Rewiring',
  'other': 'Repair / Other Electrical',
};

const CHARGER_LABELS = {
  'nema14-50': 'NEMA 14-50 Outlet',
  'tesla-wall': 'Tesla Wall Connector',
  'hardwired': 'Hardwired J1772 EVSE',
};

const PANEL_LABELS = {
  '100a': '100A',
  '200a': '200A',
  'unsure': 'Not Sure',
};

const DISTANCE_LABELS = {
  'short': '< 25 ft',
  'medium': '25–50 ft',
  'long': '> 50 ft',
};

const SIZE_LABELS = {
  'small': 'Small home (1–2 BR, ~1,000 sq ft)',
  'medium': 'Medium home (3 BR, ~1,500 sq ft)',
  'large': 'Large home (4+ BR, 2,000+ sq ft)',
  'unsure': 'Size confirmed on site',
};

const REASON_LABELS = {
  'add-ev': 'Adding EV charging',
  'more-circuits': 'Need more circuits',
  'old-panel': 'Old or failing panel',
  'unsure': 'Not sure',
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
};

/** Strip control characters and angle brackets, then clamp length. */
export function sanitizeText(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code < 32 && code !== 10 && code !== 9) || code === 127) continue;
    const ch = value[i];
    if (ch === '<' || ch === '>') continue;
    out += ch;
  }
  return out.trim().slice(0, maxLen);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

function parseJsonField(val) {
  if (!val) return null;
  if (typeof val === 'object') return val;
  if (typeof val !== 'string') return null;
  try {
    const parsed = JSON.parse(val);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function fmtMoney(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '';
  return '$' + Math.round(num).toLocaleString('en-US');
}

function fmtRange(low, high) {
  const lo = fmtMoney(low);
  const hi = fmtMoney(high);
  if (!lo || !hi) return '';
  return lo === hi ? lo : `${lo} – ${hi}`;
}

function toTelUri(phone) {
  const norm = normalizePhone(phone);
  if (norm.length === 10) return `tel:+1${norm}`;
  if (norm.length >= 7) return `tel:+${norm}`;
  return '';
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

/** Normalize raw JSON or FormData fields into a dispatch-ready job summary. */
export function parseQuoteLeadPayload(raw) {
  const state = parseJsonField(raw && raw.estimator_state) || {};
  const est = parseJsonField(raw && raw.estimate) || {};

  const name = sanitizeText(raw && raw.name, 100);
  const phone = sanitizeText(raw && raw.phone, 25);
  const email = sanitizeText(raw && raw.email, 254).toLowerCase();
  const city = sanitizeText(raw && raw.city, 100);
  const notes = sanitizeText((raw && (raw.message || raw.notes)) || '', 5000);

  const service = sanitizeText(state.service || (raw && raw.service) || '', 50);
  const serviceLabel = sanitizeText(state.serviceLabel || est.service || SERVICE_LABELS[service] || service || 'Electrical Quote', 80);
  const charger = sanitizeText(state.charger || '', 40);
  const chargerLabel = service === 'ev-charger'
    ? (CHARGER_LABELS[charger] || sanitizeText(state.chargerLabel || charger, 60) || 'Not specified')
    : '';
  const panel = sanitizeText(state.panel || state.serviceSize || '', 30);
  const panelLabel = PANEL_LABELS[panel] || sanitizeText(state.panelLabel || panel, 40) || 'Not specified';
  const distance = sanitizeText(state.distance || '', 30);
  const distanceLabel = DISTANCE_LABELS[distance] || sanitizeText(state.distanceLabel || distance, 40) || '';
  const location = sanitizeText(state.location || '', 20);
  const locationLabel = location === 'outdoor' ? 'Outdoor' : (location === 'indoor' ? 'Indoor' : '');
  const ladwpRebate = Boolean(state.ladwpRebate);
  const size = sanitizeText(state.size || '', 30);
  const sizeLabel = SIZE_LABELS[size] || '';
  const reason = sanitizeText(state.reason || '', 40);
  const reasonLabel = REASON_LABELS[reason] || '';

  const grossLow = Number.isFinite(Number(state.grossLow)) ? Number(state.grossLow) : (Number.isFinite(Number(est.rangeLow)) ? Number(est.rangeLow) : null);
  const grossHigh = Number.isFinite(Number(state.grossHigh)) ? Number(state.grossHigh) : (Number.isFinite(Number(est.rangeHigh)) ? Number(est.rangeHigh) : null);
  const grossRange = fmtRange(grossLow, grossHigh);

  const netLow = Number.isFinite(Number(state.netLow)) ? Number(state.netLow) : (ladwpRebate && grossLow !== null ? Math.max(0, grossLow - 1000) : null);
  const netHigh = Number.isFinite(Number(state.netHigh)) ? Number(state.netHigh) : (ladwpRebate && grossHigh !== null ? Math.max(0, grossHigh - 1000) : null);
  const netRange = ladwpRebate ? fmtRange(netLow, netHigh) : '';

  let displayRange = sanitizeText(state.displayRange || '', 120);
  if (!displayRange) {
    if (grossRange && netRange) {
      displayRange = `${grossRange} gross (est. ${netRange} net after LADWP -$1,000 rebate)`;
    } else if (grossRange) {
      displayRange = grossRange;
    } else {
      displayRange = 'Custom quote (on-site / phone review)';
    }
  }

  const scopeBits = [serviceLabel];
  if (service === 'ev-charger') {
    if (chargerLabel) scopeBits.push(chargerLabel);
    if (panelLabel) scopeBits.push(`${panelLabel} panel`);
    if (distanceLabel) scopeBits.push(distanceLabel);
    if (locationLabel) scopeBits.push(locationLabel);
    if (ladwpRebate) scopeBits.push('LADWP -$1,000 rebate');
  } else if (service === 'panel-upgrade') {
    if (panelLabel) scopeBits.push(`Current: ${panelLabel}`);
    if (reasonLabel) scopeBits.push(reasonLabel);
  } else if (service === 'rewiring') {
    if (sizeLabel) scopeBits.push(sizeLabel);
  }

  return {
    lead: {
      name,
      phone,
      phoneTel: toTelUri(phone),
      email,
      city,
    },
    scope: {
      service,
      serviceLabel,
      charger,
      chargerLabel,
      panel,
      panelLabel,
      distance,
      distanceLabel,
      location,
      locationLabel,
      ladwpRebate,
      size,
      sizeLabel,
      reason,
      reasonLabel,
      scopeSummary: sanitizeText(state.scopeSummary || '', 240) || scopeBits.join(' | '),
    },
    pricing: {
      grossLow,
      grossHigh,
      grossRange,
      netLow,
      netHigh,
      netRange,
      displayRange,
    },
    notes,
    rawEstimateJson: JSON.stringify({
      service: serviceLabel,
      rangeLow: grossLow ?? 0,
      rangeHigh: grossHigh ?? 0,
      netLow,
      netHigh,
      ladwpRebate,
      currency: 'USD',
      assumptions: Array.isArray(est.assumptions) ? est.assumptions.slice(0, 8) : scopeBits.slice(1),
      permitNote: sanitizeText(est.permitNote || '', 200),
    }),
  };
}

/** Concise 4-line Twilio SMS alert for Amram. */
export function formatTwilioSms(summary) {
  const { lead, scope, pricing, notes } = summary;
  const contact = [lead.phone, lead.email].filter(Boolean).join(' / ');
  const specs = [];
  if (scope.service === 'ev-charger') {
    if (scope.chargerLabel) specs.push(scope.chargerLabel);
    if (scope.panelLabel) specs.push(`Panel: ${scope.panelLabel}`);
    if (scope.distanceLabel) specs.push(`Run: ${scope.distanceLabel}`);
    if (scope.locationLabel) specs.push(scope.locationLabel);
    specs.push(scope.ladwpRebate ? 'LADWP -$1,000: Yes' : 'LADWP -$1,000: No');
  } else if (scope.service === 'panel-upgrade') {
    specs.push(`Current: ${scope.panelLabel}`);
    if (scope.reasonLabel) specs.push(scope.reasonLabel);
  } else if (scope.service === 'rewiring' && scope.sizeLabel) {
    specs.push(scope.sizeLabel);
  }
  const scopeLine = specs.length ? `${scope.serviceLabel} (${specs.join(', ')})` : scope.serviceLabel;
  const cleanNotes = notes ? notes.replace(/\s+/g, ' ').slice(0, 120) : 'None';

  return [
    `AMY QUOTE: ${lead.name} (${lead.city || 'Greater LA'}) | ${contact}`,
    `Scope: ${scopeLine}`,
    `Quoted: ${pricing.displayRange}`,
    `Notes: ${cleanNotes}`,
  ].join('\n');
}

/** Full contractor job sheet email (subject, text, html). */
export function formatContractorEmail(summary) {
  const { lead, scope, pricing, notes } = summary;
  const subject = `[AMY Quote Lead] ${scope.serviceLabel} — ${lead.name}${lead.city ? ` (${lead.city})` : ''}`;

  const rows = [
    ['Lead Name', lead.name],
    ['Phone', lead.phone || 'Not provided'],
    ['Email', lead.email || 'Not provided'],
    ['City / ZIP', lead.city || 'Not provided'],
    ['Service Type', scope.serviceLabel],
  ];
  if (scope.service === 'ev-charger') {
    rows.push(['Charger Model', scope.chargerLabel]);
    rows.push(['Current Panel Size', scope.panelLabel]);
    rows.push(['Run Distance', scope.distanceLabel || 'Not specified']);
    rows.push(['Mount Location', scope.locationLabel || 'Indoor']);
    rows.push(['LADWP -$1,000 Rebate', scope.ladwpRebate ? 'Applied (City of LA eligible check required)' : 'Not applied']);
  } else if (scope.service === 'panel-upgrade') {
    rows.push(['Current Panel Size', scope.panelLabel]);
    if (scope.reasonLabel) rows.push(['Upgrade Reason', scope.reasonLabel]);
  } else if (scope.service === 'rewiring' && scope.sizeLabel) {
    rows.push(['Home Size', scope.sizeLabel]);
  }
  rows.push(['Quoted Range Shown', pricing.displayRange]);
  rows.push(['Project Notes', notes || 'None']);

  const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n');

  const tableRows = rows.map(([k, v]) => {
    let cell = escapeHtml(v);
    if (k === 'Phone' && lead.phone && lead.phoneTel) {
      cell = `<a href="${escapeHtml(lead.phoneTel)}" style="color:#0b1628;font-weight:700;">${escapeHtml(lead.phone)}</a>`;
    } else if (k === 'Email' && lead.email) {
      cell = `<a href="mailto:${escapeHtml(lead.email)}" style="color:#0b1628;">${escapeHtml(lead.email)}</a>`;
    }
    return `<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;width:190px;">${escapeHtml(k)}</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${cell}</td></tr>`;
  }).join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#0b1628;">
      <div style="background:#0b1628;color:#f5a623;padding:16px 20px;border-radius:6px 6px 0 0;">
        <h2 style="margin:0;font-size:20px;">AMY Electric — New Instant Quote Lead</h2>
      </div>
      <div style="border:1px solid #cbd5e1;border-top:0;padding:18px 20px;border-radius:0 0 6px 6px;">
        <p style="margin:0 0 12px;font-size:16px;"><strong>Quoted on screen:</strong> ${escapeHtml(pricing.displayRange)}</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">${tableRows}</table>
      </div>
    </div>
  `.trim();

  return { subject, text, html };
}

/** Instant homeowner confirmation email (subject, text, html). */
export function formatHomeownerEmail(summary) {
  const { lead, scope, pricing } = summary;
  const subject = 'Got your quote request — AMY Electric';
  const text = [
    `Hi ${lead.name},`,
    '',
    'Got your quote request — Amram will review your specs and text/call shortly.',
    '',
    `Project: ${scope.scopeSummary}`,
    `Estimated Range Shown: ${pricing.displayRange}`,
    '',
    'Need an immediate answer or want to text a photo of your electrical panel?',
    'Call or text (818) 302-5614 directly.',
    '',
    'AMY Electric · California C-10 #981578 · EVITP #4051604',
  ].join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0b1628;">
      <div style="background:#0b1628;color:#f5a623;padding:16px 20px;border-radius:6px 6px 0 0;">
        <h2 style="margin:0;font-size:20px;">AMY Electric — Quote Request Received</h2>
      </div>
      <div style="border:1px solid #cbd5e1;border-top:0;padding:20px;border-radius:0 0 6px 6px;line-height:1.6;">
        <p>Hi ${escapeHtml(lead.name)},</p>
        <p><strong>Got your quote request — Amram will review your specs and text/call shortly.</strong></p>
        <p style="background:#f8fafc;border-left:4px solid #f5a623;padding:12px 14px;">
          <strong>Scope:</strong> ${escapeHtml(scope.scopeSummary)}<br>
          <strong>Estimated Range:</strong> ${escapeHtml(pricing.displayRange)}
        </p>
        <p>Want to speed things up? Call or text a photo of your electrical panel to <a href="tel:+18183025614" style="color:#0b1628;font-weight:700;">(818) 302-5614</a>.</p>
        <p style="font-size:12px;color:#475569;margin-top:18px;">AMY Electric · California C-10 #981578 · EVITP #4051604 · Greater Los Angeles</p>
      </div>
    </div>
  `.trim();

  return { subject, text, html };
}

async function verifyTurnstile(token, ip, env) {
  if (env.TURNSTILE_DEV_BYPASS === '1') {
    return { ok: true };
  }
  if (!env.TURNSTILE_SECRET_KEY) {
    return { ok: false, message: 'CAPTCHA verification unavailable. Please call (818) 302-5614.' };
  }
  if (!token) {
    return { ok: false, message: 'CAPTCHA verification required. Please try again.' };
  }
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET_KEY,
        response: token,
        remoteip: ip || '',
      }),
    });
    const data = res.ok !== false ? await res.json() : null;
    const hostOk = !data || !data.hostname || ALLOWED_TS_HOSTS.has(data.hostname);
    if (!data || !data.success || !hostOk) {
      return { ok: false, message: 'CAPTCHA verification failed. Please try again.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'CAPTCHA verification failed. Please try again.' };
  }
}

async function sendTwilioSms(env, smsBody) {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) return;
  const to = env.AMRAM_ALERT_PHONE || '+18183025614';
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}/Messages.json`;
  const auth = btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      To: to,
      From: env.TWILIO_FROM_NUMBER,
      Body: smsBody,
    }),
  });
  if (!res.ok) {
    console.warn('Twilio SMS error:', res.status);
  }
}

async function sendResendEmail(env, { to, subject, text, html, replyTo }) {
  const payload = {
    from: env.RESEND_FROM_EMAIL || 'AMY Electric Quotes <quotes@amyelectric.com>',
    to: [to],
    subject,
    text,
    html,
  };
  if (replyTo) payload.reply_to = replyTo;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    console.warn('Resend email error:', res.status);
  }
}

async function sendCfEmail(env, toAddr, subject, bodyText) {
  const fromAddr = 'noreply@amyelectric.com';
  try {
    const { EmailMessage } = await import('cloudflare:email');
    const msgId = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const raw = [
      `From: AMY Electric Quotes <${fromAddr}>`,
      `To: ${toAddr}`,
      `Subject: ${subject}`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${msgId}@amyelectric.com>`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=utf-8',
      '',
      bodyText,
    ].join('\r\n');
    await env.EMAIL.send(new EmailMessage(fromAddr, toAddr, raw));
  } catch (err) {
    if (err && (err.code === 'ERR_MODULE_NOT_FOUND' || /cloudflare:email/.test(String(err)))) {
      await env.EMAIL.send({ to: toAddr, from: fromAddr, subject, text: bodyText, content: bodyText });
    } else {
      console.warn('Cloudflare Email Service error:', err);
    }
  }
}

async function sendMailChannels(toAddr, subject, text, html) {
  const res = await fetch('https://api.mailchannels.net/tx/v1/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: toAddr }] }],
      from: { email: 'noreply@amyelectric.com', name: 'AMY Electric' },
      subject,
      content: [
        { type: 'text/plain', value: text },
        { type: 'text/html', value: html },
      ],
    }),
  });
  if (!res.ok) {
    console.warn('MailChannels error:', res.status);
  }
}

async function deliverNotifications(env, summary) {
  const contractor = formatContractorEmail(summary);
  const homeowner = formatHomeownerEmail(summary);
  const alertEmail = env.ALERT_EMAIL || env.LEAD_NOTIFY_TO || 'info@amyelectric.com';

  const jobs = [sendTwilioSms(env, formatTwilioSms(summary))];
  if (env.RESEND_API_KEY) {
    jobs.push(sendResendEmail(env, {
      to: alertEmail,
      subject: contractor.subject,
      text: contractor.text,
      html: contractor.html,
      replyTo: summary.lead.email || undefined,
    }));
    if (summary.lead.email) {
      jobs.push(sendResendEmail(env, {
        to: summary.lead.email,
        subject: homeowner.subject,
        text: homeowner.text,
        html: homeowner.html,
      }));
    }
  } else if (env.EMAIL && typeof env.EMAIL.send === 'function') {
    jobs.push(sendCfEmail(env, alertEmail, contractor.subject, contractor.text));
  } else {
    jobs.push(sendMailChannels(alertEmail, contractor.subject, contractor.text, contractor.html));
    if (summary.lead.email) {
      jobs.push(sendMailChannels(summary.lead.email, homeowner.subject, homeowner.text, homeowner.html));
    }
  }
  await Promise.allSettled(jobs);
}

async function backupQuoteLead(env, raw, summary, request) {
  const url = new URL(request.url);
  const lead = await buildLead({
    name: summary.lead.name,
    phone: summary.lead.phone,
    email: summary.lead.email,
    service: summary.scope.service,
    city: summary.lead.city,
    message: summary.notes,
    request_type: 'estimate',
    estimate: summary.rawEstimateJson,
    hasFiles: false,
    hasEstimate: true,
  }, {
    source_page: sanitizeText(raw.source_page || '', 200) || url.pathname,
    referrer: sanitizeText(raw.referrer || '', 300) || request.headers.get('Referer') || '',
    utm_source: sanitizeText(raw.utm_source || '', 100),
    utm_medium: sanitizeText(raw.utm_medium || '', 100),
    utm_campaign: sanitizeText(raw.utm_campaign || '', 120),
    utm_term: sanitizeText(raw.utm_term || '', 120),
    utm_content: sanitizeText(raw.utm_content || '', 120),
    gclid: sanitizeText(raw.gclid || '', 200),
    fbclid: sanitizeText(raw.fbclid || '', 200),
    ip: request.headers.get('CF-Connecting-IP') || '',
    user_agent: request.headers.get('User-Agent') || '',
  });

  if (env.QUOTE_LEADS_KV && typeof env.QUOTE_LEADS_KV.put === 'function') {
    await env.QUOTE_LEADS_KV.put(
      `quote:${lead.id}`,
      JSON.stringify({ id: lead.id, created_at: lead.created_at, summary }),
      { expirationTtl: 60 * 60 * 24 * 90 },
    );
  }

  const stored = await persistLead(env, lead);
  if (stored) {
    await recordEvent(env, 'quote_lead_created', {
      leadId: lead.id,
      label: summary.scope.service,
      page: lead.source_page,
      meta: { quoted: summary.pricing.displayRange, ladwpRebate: summary.scope.ladwpRebate },
    });
  }
}

export async function handleQuoteLead(request, env = {}, waitUntil = null) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, { Allow: 'POST' });
  }

  try {
    const contentType = request.headers.get('Content-Type') || '';
    const raw = contentType.includes('application/json')
      ? await request.json()
      : Object.fromEntries(await request.formData());

    if (sanitizeText(raw.website || '', 200) !== '') {
      return jsonResponse({ success: true, message: "Thank you! We'll be in touch shortly." });
    }
    if (raw._timestamp) {
      const elapsed = Date.now() - new Date(raw._timestamp).getTime();
      if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 3000) {
        return jsonResponse({ success: true, message: "Thank you! We'll be in touch shortly." });
      }
    }

    const summary = parseQuoteLeadPayload(raw);
    if (summary.lead.name.length < 2) {
      return jsonResponse({ success: false, message: 'Please enter your name (at least 2 characters).' }, 400);
    }

    const hasPhone = summary.lead.phone !== '';
    const hasEmail = summary.lead.email !== '';
    if (!hasPhone && !hasEmail) {
      return jsonResponse({ success: false, message: 'Please provide a phone number or email address.' }, 400);
    }
    if (hasPhone) {
      const digits = summary.lead.phone.replace(/\D/g, '');
      if (!/^[\d\s()+.-]{7,25}$/.test(summary.lead.phone) || digits.length < 7 || digits.length > 15) {
        return jsonResponse({ success: false, message: 'Please enter a valid phone number with at least 7 digits.' }, 400);
      }
    }
    if (hasEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(summary.lead.email)) {
      return jsonResponse({ success: false, message: 'Please enter a valid email address.' }, 400);
    }

    const token = sanitizeText(raw['cf-turnstile-response'] || raw['g-recaptcha-response'] || '', 4096);
    const ip = request.headers.get('CF-Connecting-IP') || '';
    const tsCheck = await verifyTurnstile(token, ip, env);
    if (!tsCheck.ok) {
      return jsonResponse({ success: false, message: tsCheck.message }, 400);
    }

    const bgTask = (async () => {
      try {
        await backupQuoteLead(env, raw, summary, request);
      } catch (err) {
        console.warn('quote-lead backup failed:', err && err.message);
      }
      await deliverNotifications(env, summary);
    })();

    if (typeof waitUntil === 'function') {
      waitUntil(bgTask);
    } else {
      await bgTask;
    }

    return jsonResponse({
      success: true,
      message: 'Got your quote request — Amram will review your specs and text/call shortly.',
    });
  } catch {
    return jsonResponse({
      success: false,
      message: 'Something went wrong. Please call/text (818) 302-5614 directly.',
    }, 400);
  }
}
