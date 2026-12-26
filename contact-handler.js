export async function handleContact(request, env, waitUntil, extra = null) {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', Allow: 'POST' },
    });
  }

  try {
    const contentType = request.headers.get('Content-Type') || '';
    const raw = contentType.includes('application/json')
      ? await request.json()
      : Object.fromEntries(await request.formData());

    const str = (v) => (typeof v === 'string' ? v.trim() : '');

    if (str(raw.website) !== '') {
      return successResponse();
    }

    if (raw._timestamp) {
      const elapsed = Date.now() - new Date(raw._timestamp).getTime();
      if (Number.isFinite(elapsed) && elapsed < 3000) {
        return successResponse();
      }
    }

    // Allowlist + validate: unknown keys (file uploads, junk) are dropped.
    const data = {
      name: str(raw.name).slice(0, 100),
      phone: str(raw.phone).slice(0, 25),
      email: str(raw.email).slice(0, 254),
      service: str(raw.service).slice(0, 50),
      city: str(raw.city).slice(0, 100),
      message: str(raw.message).slice(0, 5000),
      request_type: str(raw.request_type).slice(0, 50),
      estimate: parseEstimate(str(raw.estimate).slice(0, 2000)),
    };

    if (data.name.length < 2) {
      return badRequest('Please enter your name (at least 2 characters).');
    }

    const digits = data.phone.replace(/\D/g, '');
    if (!/^[\d\s()+.-]{7,25}$/.test(data.phone) || digits.length < 7 || digits.length > 15) {
      return badRequest('Please enter a valid phone number with at least 7 digits.');
    }

    if (data.email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      return badRequest('Please enter a valid email address (or leave it blank).');
    }

    if (data.message !== '' && data.message.length < 5) {
      return badRequest('Please describe your project in a few more words.');
    }

    data._timestamp = new Date().toISOString();
    data._ip = request.headers.get('CF-Connecting-IP') || '';

    // Turnstile token is read off the raw request: `data` is an allowlist
    // object that never carries it, so reading it there made this check dead
    // code (it silently passed no matter what was submitted).
    const turnstileToken = str(raw['cf-turnstile-response']) || str(raw['g-recaptcha-response']);
    if (env.TURNSTILE_SECRET_KEY) {
      if (!turnstileToken) {
        return new Response(
          JSON.stringify({ success: false, message: 'CAPTCHA verification required. Please try again.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      const ALLOWED_TS_HOSTS = new Set([
        'amyelectric.com',
        'www.amyelectric.com',
        'amy-electric-site.a-m-y-electricalservice.workers.dev',
      ]);
      let verifyData = null;
      try {
        const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
          body: new URLSearchParams({
            secret: env.TURNSTILE_SECRET_KEY,
            response: turnstileToken,
            remoteip: data._ip,
          }),
        });
        if (verifyRes.ok !== false) verifyData = await verifyRes.json();
      } catch (_) {
        verifyData = null;
      }
      const hostOk = !verifyData || !verifyData.hostname || ALLOWED_TS_HOSTS.has(verifyData.hostname);
      if (!verifyData || !verifyData.success || !hostOk) {
        return new Response(
          JSON.stringify({ success: false, message: 'CAPTCHA verification failed. Please try again.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (extra && typeof extra === 'object') {
        extra.turnstile_ok = true;
      }
    }

    if (env.GHL_WEBHOOK_URL) {
      waitUntil(
        fetch(env.GHL_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }).catch(() => {})
      );
    }

    const subject = `[AMY Electric] ${data.service || data.request_type || 'New Lead'} — ${data.name || 'No name'}`;
    const bodyText = formatLeadText(data, extra);

    // 1. Cloudflare Email Routing / Email Service Binding (env.EMAIL)
    if (env.EMAIL && typeof env.EMAIL.send === 'function') {
      waitUntil(
        (async () => {
          const toAddr = env.LEAD_NOTIFY_TO || 'a.m.y.electricalservice@gmail.com';
          const fromAddr = 'noreply@amyelectric.com';
          try {
            const { EmailMessage } = await import('cloudflare:email');
            const msgId = (typeof crypto !== 'undefined' && crypto.randomUUID)
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
            const raw = [
              `From: AMY Electric Website <${fromAddr}>`,
              `To: ${toAddr}`,
              `Subject: ${subject}`,
              `Date: ${new Date().toUTCString()}`,
              `Message-ID: <${msgId}@amyelectric.com>`,
              `MIME-Version: 1.0`,
              `Content-Type: text/plain; charset=utf-8`,
              ``,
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
        })().catch(err => console.warn('Cloudflare Email Service error:', err))
      );
    } else {
      // 2. Legacy MailChannels REST API Fallback (deprecated on Workers; retained for non-EMAIL test/env fallback)
      console.warn('env.EMAIL binding missing; falling back to deprecated MailChannels relay');
      const notification = {
        personalizations: [{ to: [{ email: env.LEAD_NOTIFY_TO || 'info@amyelectric.com' }] }],
        from: { email: 'noreply@amyelectric.com', name: 'AMY Electric Website' },
        subject: subject,
        content: [{ type: 'text/plain', value: bodyText }],
      };

      waitUntil(
        fetch('https://api.mailchannels.net/tx/v1/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(notification),
        }).catch(() => {})
      );
    }

    return successResponse();
  } catch (err) {
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Something went wrong. Please try again or call (818) 302-5614.',
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

// Optional indicative estimate attached by the quote forms (see
// js/src/07-estimate-lead.js). Invalid payloads are dropped, never fatal:
// a lead must never fail because of its estimate attachment.
export function parseEstimate(raw) {
  if (!raw) return '';
  try {
    const e = JSON.parse(raw);
    if (!e || typeof e !== 'object') return '';
    const low = Number(e.rangeLow);
    const high = Number(e.rangeHigh);
    if (!Number.isFinite(low) || !Number.isFinite(high)) return '';
    if (low < 0 || high < 0 || high > 10000000 || low > high) return '';
    const service = typeof e.service === 'string' ? e.service.slice(0, 50) : '';
    const assumptions = Array.isArray(e.assumptions)
      ? e.assumptions.filter((a) => typeof a === 'string').map((a) => a.slice(0, 200)).slice(0, 8)
      : [];
    const permitNote = typeof e.permitNote === 'string' ? e.permitNote.slice(0, 200) : '';
    return JSON.stringify({ service, rangeLow: low, rangeHigh: high, currency: 'USD', assumptions, permitNote });
  } catch {
    return '';
  }
}

function badRequest(message) {
  return new Response(JSON.stringify({ success: false, message }), {
    status: 400,
    headers: { 'Content-Type': 'application/json' },
  });
}

function successResponse() {
  return new Response(JSON.stringify({ success: true, message: "Thank you! We'll be in touch shortly." }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

function formatLeadText(data, extra = null) {
  const lines = [];
  if (data.name) lines.push(`Name: ${data.name}`);
  if (data.phone) lines.push(`Phone: ${data.phone}`);
  if (data.email) lines.push(`Email: ${data.email}`);
  if (data.service) lines.push(`Service: ${data.service}`);
  if (data.city) lines.push(`City: ${data.city}`);
  if (data.message) lines.push(`Message:\n${data.message}`);
  if (data.request_type) lines.push(`Request Type: ${data.request_type}`);
  if (data.estimate) {
    try {
      const e = JSON.parse(data.estimate);
      lines.push(`Estimate: $${e.rangeLow}–$${e.rangeHigh} (${e.service || 'unspecified service'}; indicative, confirm on site)`);
      if (e.assumptions && e.assumptions.length) lines.push(`Estimate basis: ${e.assumptions.join('; ')}`);
      if (e.permitNote) lines.push(`Estimate permits: ${e.permitNote}`);
    } catch {
      lines.push('Estimate: (unparseable attachment dropped)');
    }
  }
  if (data._timestamp) lines.push(`Submitted: ${data._timestamp}`);
  if (extra && Array.isArray(extra.lines)) {
    for (const line of extra.lines) {
      if (typeof line === 'string' && line) lines.push(line);
    }
  }
  return lines.join('\n') || 'No details provided.';
}
