import { handleLead } from './lead-handler.js';
import { handleContactEnriched } from './contact-enrich.js';
import { handleQuoteLead } from './quote-lead-handler.js';
import { handleLeadFiles, handleAdminApi, handleAdminPage, handleWorkersPage, handlePublicEstimate } from './crm-handler.js';
import { handleScheduled as handleGbpScheduled } from './gbp-agent.js';
import { runLeadCron } from './crm-cron.js';
import { handlePhotoRequest } from './photo-handler.js';
import { handleEstimatorRequest } from './estimator-handler.js';
import { evaluateServiceArea, checkZipServiceArea, SERVICE_RADIUS_MI, SHOP_CITY, SHOP_ZIP } from './service-area.js';
import { handleRagAsk } from './rag-handler.js';

// Free-tier per-isolate burst limiter for lead POST endpoints (15 / 10 min / IP).
// Protects daily D1 write quota and send_email quota with zero KV/D1 reads.
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_POSTS = 15;
const rateBuckets = new Map();
function checkLeadRateLimit(request) {
  const ip = (request.headers && request.headers.get('CF-Connecting-IP')) || '';
  if (!ip) return { allowed: true };
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
  }
  bucket.count += 1;
  rateBuckets.set(ip, bucket);
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets) {
      if (now - v.start > RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  return { allowed: bucket.count <= RATE_MAX_POSTS };
}

const oidcDiscovery = (clientId) => ({
  "issuer": "https://amyelectric.com",
  "authorization_endpoint": `https://amyelectric.cloudflareaccess.com/cdn-cgi/access/sso/oidc/${clientId}/authorize`,
  "token_endpoint": `https://amyelectric.cloudflareaccess.com/cdn-cgi/access/sso/oidc/${clientId}/token`,
  "jwks_uri": `https://amyelectric.cloudflareaccess.com/cdn-cgi/access/sso/oidc/${clientId}/jwks`,
  "response_types_supported": ["code", "id_token", "id_token token"],
  "subject_types_supported": ["public"],
  "id_token_signing_alg_values_supported": ["RS256"],
  "grant_types_supported": ["authorization_code", "implicit"],
  "scopes_supported": ["openid", "profile", "email"],
  "token_endpoint_auth_methods_supported": ["client_secret_basic", "client_secret_post"],
  "claims_supported": ["sub", "iss", "aud", "exp", "iat", "name", "email"],
  "service_documentation": "https://developers.cloudflare.com/cloudflare-one/identity/",
  "op_policy_uri": "https://amyelectric.com/privacy-policy"
});

function decodeMarkdownEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&middot;/g, '·')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function metaContent(html, name, property) {
  let m = html.match(new RegExp('<meta\\s+name="' + name + '"\\s+content="([^"]*)"', 'i'));
  if (m) return m[1];
  m = html.match(new RegExp('<meta\\s+property="' + property + '"\\s+content="([^"]*)"', 'i'));
  return m ? m[1] : '';
}

function inlineMarkdown(fragment, pageUrl) {
  let s = fragment;
  s = s.replace(/<img\b[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*>/gi, (_, alt, src) => {
    try { src = new URL(src, pageUrl).toString(); } catch { /* keep relative */ }
    return '![' + alt + '](' + src + ')';
  });
  s = s.replace(/<img\b[^>]*src="([^"]*)"[^>]*>/gi, (_, src) => {
    try { src = new URL(src, pageUrl).toString(); } catch { /* keep relative */ }
    return '![](' + src + ')';
  });
  s = s.replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, text) => {
    const clean = text.replace(/<[^>]+>/g, '').trim();
    if (!clean || href.startsWith('#') || href.startsWith('javascript:')) return clean;
    let absolute = href;
    try { absolute = new URL(href, pageUrl).toString(); } catch { /* keep as-is */ }
    return '[' + clean + '](' + absolute + ')';
  });
  s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/(strong|b)>/gi, '**$2**');
  s = s.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/(em|i)>/gi, '*$2*');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<[^>]+>/g, '');
  return decodeMarkdownEntities(s);
}

function htmlToMarkdown(html, pageUrl) {
  const title = metaContent(html, 'title', 'og:title') || (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
  const description = metaContent(html, 'description', 'og:description');
  const image = metaContent(html, '', 'og:image');

  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)]
    .map(m => m[1].trim())
    .filter(Boolean);

  let bodyMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  let body = bodyMatch ? bodyMatch[1] : (html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i) || [])[1] || html;
  body = body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  body = body.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  body = body.replace(/<(nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi, '');

  body = body.replace(/<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi,
    (_, q, a) => '\n\n**' + inlineMarkdown(q, pageUrl).trim() + '**\n\n' + inlineMarkdown(a, pageUrl).trim() + '\n\n');

  body = body.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, table) => {
    const rows = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(r =>
      [...r[1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/(th|td)>/gi)].map(c => inlineMarkdown(c[2], pageUrl).replace(/\|/g, '\\|').trim())
    ).filter(r => r.length);
    if (!rows.length) return '';
    const headerSep = rows[0].map(() => '---');
    return '\n\n' + [rows[0].join(' | '), headerSep.join(' | '), ...rows.slice(1).map(r => r.join(' | '))].join('\n') + '\n\n';
  });

  body = body.replace(/<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, tag, list) => {
    let n = 0;
    const items = [...list.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(m => {
      n += 1;
      return (tag.toLowerCase() === 'ol' ? n + '. ' : '- ') + inlineMarkdown(m[1], pageUrl).trim();
    });
    return '\n\n' + items.join('\n') + '\n\n';
  });

  body = body.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi,
    (_, level, text) => '\n\n' + '#'.repeat(Number(level)) + ' ' + inlineMarkdown(text, pageUrl).trim() + '\n\n');
  body = body.replace(/<(p|div|section|article|li|blockquote|figcaption)\b[^>]*>/gi, '\n\n');
  body = body.replace(/<\/(p|div|section|article|li|blockquote|figcaption|ul|ol|table|tr|details)>/gi, '\n\n');
  body = inlineMarkdown(body, pageUrl);
  body = body.split('\n').map(l => l.replace(/[ \t]+$/g, '')).join('\n');
  body = body.replace(/\n{3,}/g, '\n\n').trim();

  let out = '';
  if (title || description || image) {
    out += '---\n';
    if (title) out += 'title: ' + title.trim() + '\n';
    if (description) out += 'description: ' + description.trim() + '\n';
    if (image) out += 'image: ' + image.trim() + '\n';
    out += '---\n\n';
  }
  out += body;
  if (jsonLd.length) {
    out += '\n\n```json\n' + jsonLd.join('\n') + '\n```\n';
  }
  return out;
}

const A2A_MAX_TASKS = 200;
const A2A_TASK_TTL_MS = 30 * 60 * 1000;
const a2aTasks = new Map();

function a2aSetTask(key, task) {
  const cutoff = Date.now() - A2A_TASK_TTL_MS;
  for (const [k, v] of a2aTasks) {
    const ts = Date.parse(v && v.status && v.status.timestamp);
    if (Number.isFinite(ts) && ts < cutoff) a2aTasks.delete(k);
  }
  while (a2aTasks.size >= A2A_MAX_TASKS) {
    const oldest = a2aTasks.keys().next().value;
    if (oldest === undefined) break;
    a2aTasks.delete(oldest);
  }
  a2aTasks.set(key, task);
}

const MCP_TOOLS = [
  {
    name: 'get_business_info',
    description: 'Get AMY Electric business information, hours, license, EVITP certification, and service area',
    inputSchema: { type: 'object', properties: {}, required: [] }
  },
  {
    name: 'get_services',
    description: 'List available electrical services and canonical pricing ranges offered by AMY Electric',
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: ['residential', 'commercial', 'ev', 'panel', 'all'],
          description: 'Filter services by category'
        }
      },
      required: []
    }
  },
  {
    name: 'get_contact_info',
    description: 'Get contact details for AMY Electric',
    inputSchema: { type: 'object', properties: {}, required: [] }
  }
];

function mcpRpcResponse(id, payload, status = 200) {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: id === undefined ? null : id, ...payload }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    }
  });
}

function mcpCallTool(name, args = {}) {
  if (name === 'get_business_info') {
    return {
      name: 'AMY Electric',
      founded: 2012,
      license: 'C-10 #981578',
      evitp: '#4051604',
      phone: '(818) 302-5614',
      email: 'info@amyelectric.com',
      website: 'https://amyelectric.com',
      serviceArea: 'Greater Los Angeles',
      ratingValue: 4.9,
      reviewCount: 87,
      hours: {
        monday: '7:00 AM - 6:00 PM',
        tuesday: '7:00 AM - 6:00 PM',
        wednesday: '7:00 AM - 6:00 PM',
        thursday: '7:00 AM - 6:00 PM',
        friday: '7:00 AM - 6:00 PM',
        saturday: '8:00 AM - 4:00 PM',
        sunday: 'Closed'
      }
    };
  }
  if (name === 'get_services') {
    const services = {
      residential: [
        { name: 'Whole-Home Rewiring', priceRange: '$8,000-$18,000' },
        { name: 'Generator Transfer Switch', priceRange: '$400-$1,500' },
        { name: 'Electrical Troubleshooting & Repair', priceRange: '$150-$350' },
        { name: 'Ceiling Fan Installation', priceRange: 'Quoted on site' },
        { name: 'Smoke & CO Detector Installation', priceRange: 'Quoted on site' }
      ],
      commercial: [
        { name: 'Commercial Electrical Services', priceRange: 'Custom quote' },
        { name: 'Commercial EV Charging & Fleet', priceRange: 'Custom quote' },
        { name: 'Tenant Improvement Electrical', priceRange: 'Custom quote' }
      ],
      ev: [
        { name: 'NEMA 14-50 EV Outlet', priceRange: '$350-$600' },
        { name: 'Hardwired EV Charger Installation', priceRange: '$500-$1,200' },
        { name: 'Tesla Wall Connector Installation', priceRange: '$500-$1,200' }
      ],
      panel: [
        { name: 'Panel Upgrade 100A to 200A', priceRange: '$2,500-$4,500' },
        { name: 'Panel Upgrade 200A to 400A', priceRange: 'Custom quote' },
        { name: 'Sub-Panel Installation', priceRange: 'Custom quote' }
      ]
    };
    const category = typeof args.category === 'string' ? args.category.toLowerCase() : 'all';
    if (category === 'all') return services;
    return services[category] ? { [category]: services[category] } : null;
  }
  if (name === 'get_contact_info') {
    return {
      phone: '(818) 302-5614',
      phoneLink: 'tel:18183025614',
      email: 'info@amyelectric.com',
      website: 'https://amyelectric.com',
      estimateUrl: 'https://amyelectric.com/get-quote',
      serviceArea: 'Greater Los Angeles',
      responseTime: 'Same-day response'
    };
  }
  return undefined;
}

async function mcpHandler(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept'
      }
    });
  }
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Use POST with a JSON-RPC 2.0 body. Server card: /.well-known/mcp/server-card.json' }), {
      status: 405,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Allow': 'POST, OPTIONS',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return mcpRpcResponse(null, { error: { code: -32700, message: 'Parse error: invalid JSON' } });
  }
  if (!body || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    return mcpRpcResponse(body && body.id, { error: { code: -32600, message: 'Invalid Request' } });
  }
  const id = body.id === undefined ? null : body.id;
  if (body.method === 'notifications/initialized') {
    return new Response(null, { status: 202, headers: { 'Access-Control-Allow-Origin': '*' } });
  }
  if (body.method === 'ping') {
    return mcpRpcResponse(id, { result: {} });
  }
  if (body.method === 'initialize') {
    return mcpRpcResponse(id, {
      result: {
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'amy-electric', version: '1.0.0' }
      }
    });
  }
  if (body.method === 'tools/list') {
    return mcpRpcResponse(id, { result: { tools: MCP_TOOLS } });
  }
  if (body.method === 'tools/call') {
    const toolName = body.params && body.params.name;
    const args = (body.params && body.params.arguments) || {};
    const out = mcpCallTool(toolName, args);
    if (out === undefined) {
      return mcpRpcResponse(id, { error: { code: -32602, message: `Unknown tool: ${String(toolName || '')}` } });
    }
    if (out === null) {
      return mcpRpcResponse(id, { error: { code: -32602, message: 'Invalid tool category argument' } });
    }
    return mcpRpcResponse(id, {
      result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] }
    });
  }
  return mcpRpcResponse(id, { error: { code: -32601, message: 'Method not found' } });
}

function a2aAgentCard() {
  return {
    name: 'AMY Electric Estimator',
    description: 'Answer questions about residential and commercial electrical work in Greater Los Angeles (services, pricing ranges, licensing, permits, rebates) and guide estimate requests. Operated by AMY Electric, C-10 #981578.',
    url: 'https://amyelectric.com/a2a',
    version: '1.0.0',
    supportedInterfaces: [{ url: 'https://amyelectric.com/a2a', protocol: 'JSONRPC' }],
    capabilities: { streaming: true, pushNotifications: false, stateTransitionHistory: true },
    defaultInputModes: ['text'],
    defaultOutputModes: ['text'],
    skills: [
      { id: 'answer-faq', name: 'Answer electrical questions', description: 'Pricing ranges, licensing, permits, LADWP rebates, and service guidance for LA electrical work.', tags: ['electrical', 'pricing', 'faq'] },
      { id: 'guide-estimate', name: 'Guide an estimate request', description: 'Collect service type, city, and contact details, then direct the customer to booking channels.', tags: ['estimate', 'lead'] }
    ]
  };
}

function a2aAnswer(text) {
  const t = text.toLowerCase();
  const has = (...words) => words.some(w => t.includes(w));
  if (has('license', 'licensed', 'c-10', 'c10', 'insured', 'legit')) {
    return 'AMY Electric holds California C-10 Electrical Contractor license #981578, verifiable at cslb.ca.gov, plus EVITP certification #4051604 for charging infrastructure. We carry general liability and workers compensation insurance. California requires a C-10 license for electrical jobs over $500 — always verify before signing.';
  }
  if (has('rebate', 'credit', 'ladwp', 'incentive', '30c')) {
    return 'LADWP offers residential ChargeUp LA rebates up to $1,000 for qualifying Level 2 EV chargers (plus up to $500 for income-qualified households and $250 for a dedicated EV meter), and commercial rebates up to $4,000 per port. The federal Section 30C tax credit expired for property placed in service after June 30, 2026. LADWP jobs require a licensed C-10 contractor, permit, and inspection — our standard process.';
  }
  if (has('price', 'cost', 'much', 'quote', 'estimate', 'charge')) {
    if (has('panel', 'upgrade', '200a', '200 amp', 'amp')) return 'A 100A to 200A panel upgrade in Los Angeles runs $2,500 to $4,500 including permit, labor, materials, and inspection, over a four to eight hour power-off day. Federal Pacific or Zinsco replacements run $2,800 to $4,800. We quote firm itemized pricing after an on-site evaluation.';
    if (has('rewire', 'rewiring', 're-wire')) return 'Whole-home rewiring in Los Angeles runs $8,000 to $18,000 over three to seven days depending on size and access. Trigger signs: knob-and-tube or aluminum wiring, ungrounded two-prong outlets, and insurance restrictions.';
    if (has('tesla', 'wall connector')) return 'Tesla Wall Connector installation runs $500 to $1,200 including the dedicated 60A circuit, wiring, mounting, permit, and commissioning. The unit itself ($475) is purchased separately from Tesla.';
    return 'Typical Los Angeles ranges: NEMA 14-50 EV outlet $350 to $600, hardwired or Tesla Wall Connector $500 to $1,200, panel upgrade $2,500 to $4,500, troubleshooting visits $150 to $350, whole-home rewiring $8,000 to $18,000. Every project gets an itemized written estimate after an on-site load calculation — call (818) 302-5614.';
  }
  if (has('permit')) {
    return 'Most LA electrical work — panel upgrades, EV chargers, new circuits, rewiring — requires an LADBS e-permit plus city inspection to California Electrical Code, with LADWP coordination where service work is involved. We submit permits, schedule and attend inspections, and deliver final records. Unpermitted work must be disclosed at sale.';
  }
  if (has('emergency', 'spark', 'burning', 'outage', 'urgent')) {
    return 'For sparking outlets, burning smells, or power loss affecting only your home, call (818) 302-5614 immediately — we dispatch same-day for emergencies when crews are available. Stop using the affected circuit and do not keep resetting a tripping breaker.';
  }
  if (has('ev', 'charger', 'tesla', 'chargepoint', 'nema')) {
    return 'Most LA homeowners install a 40A or 48A Level 2 charger (NEMA 14-50 $350 to $600 or hardwired/Tesla Wall Connector $500 to $1,200) after a free load calculation confirms panel capacity; 100A services often need the $2,500 to $4,500 upgrade first. We install Tesla, ChargePoint, and universal stations, permitted and inspected, and prepare LADWP rebate paperwork up to $1,000.';
  }
  return null;
}

function a2aTaskNew(text) {
  const id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
  return {
    id, contextId: id,
    status: { state: 'submitted', timestamp: new Date().toISOString() },
    history: [{ messageId: id + '-u1', role: 'user', parts: [{ kind: 'text', text }] }],
    artifacts: []
  };
}

function a2aComplete(task, answer) {
  const now = new Date().toISOString();
  task.history.push({ messageId: task.id + '-a' + task.history.length, role: 'agent', parts: [{ kind: 'text', text: answer }] });
  task.artifacts.push({ artifactId: task.id + '-art1', name: 'answer', parts: [{ kind: 'text', text: answer }] });
  task.status = { state: 'completed', timestamp: now };
  return task;
}

function a2aRpcError(id, code, message) {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: id === undefined ? null : id, error: { code, message } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function a2aRpcResult(id, result) {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

async function a2aHandler(request) {
  if (request.method === 'GET') {
    return new Response(JSON.stringify({ error: 'Use POST with a JSON-RPC body. Agent card: /.well-known/agent.json' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', Allow: 'POST' }
    });
  }
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return a2aRpcError(null, -32700, 'Parse error: invalid JSON');
  }
  if (!body || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    return a2aRpcError(body && body.id, -32600, 'Invalid Request');
  }
  const id = body.id === undefined ? null : body.id;

  if (body.method === 'message/send') {
    const msg = body.params && body.params.message;
    const text = msg && Array.isArray(msg.parts)
      ? msg.parts.filter(p => p.kind === 'text' && typeof p.text === 'string').map(p => p.text).join('\n')
      : '';
    if (!text.trim()) return a2aRpcError(id, -32602, 'Invalid params: message.parts with text content required');
    let task = null;
    const ctxId = msg.contextId;
    if (ctxId && a2aTasks.has(ctxId)) {
      task = a2aTasks.get(ctxId);
      if (task.status.state === 'canceled' || task.status.state === 'failed' || task.status.state === 'completed') task = null;
    }
    if (!task) {
      task = a2aTaskNew(text);
      a2aSetTask(task.contextId, task);
    } else {
      task.history.push({ messageId: task.id + '-u' + task.history.length, role: 'user', parts: [{ kind: 'text', text }] });
    }
    const answer = a2aAnswer(text);
    if (answer) return a2aRpcResult(id, a2aComplete(task, answer));
    const clarify = 'I can help with AMY Electric services, pricing ranges, licensing, permits, and rebates across Greater Los Angeles — or guide an estimate request. Tell me the service you need and your city (for humans: (818) 302-5614). Which project are you planning?';
    task.history.push({ messageId: task.id + '-a' + task.history.length, role: 'agent', parts: [{ kind: 'text', text: clarify }] });
    task.status = { state: 'input-required', timestamp: new Date().toISOString() };
    return a2aRpcResult(id, task);
  }

  if (body.method === 'message/stream') {
    const msg = body.params && body.params.message;
    const text = msg && Array.isArray(msg.parts)
      ? msg.parts.filter(p => p.kind === 'text' && typeof p.text === 'string').map(p => p.text).join('\n')
      : '';
    if (!text.trim()) return a2aRpcError(id, -32602, 'Invalid params: message.parts with text content required');
    const task = a2aTaskNew(text);
    a2aSetTask(task.contextId, task);
    const answer = a2aAnswer(text) || 'Tell me the service you need and your city, or call (818) 302-5614 for an immediate quote.';
    const working = { jsonrpc: '2.0', id, result: { ...task, status: { state: 'working', timestamp: new Date().toISOString() } } };
    const done = { jsonrpc: '2.0', id, result: a2aComplete(task, answer) };
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data: ' + JSON.stringify(working) + '\n\n'));
        controller.enqueue(new TextEncoder().encode('data: ' + JSON.stringify(done) + '\n\n'));
        controller.close();
      }
    });
    return new Response(stream, {
      headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }
    });
  }

  if (body.method === 'tasks/get') {
    const taskId = body.params && (body.params.id || body.params.taskId);
    const task = [...a2aTasks.values()].find(t => t.id === taskId || t.contextId === taskId);
    if (!task) return a2aRpcError(id, -32002, 'Task not found');
    return a2aRpcResult(id, task);
  }

  if (body.method === 'tasks/cancel') {
    const taskId = body.params && (body.params.id || body.params.taskId);
    const task = [...a2aTasks.values()].find(t => t.id === taskId || t.contextId === taskId);
    if (!task) return a2aRpcError(id, -32002, 'Task not found');
    if (task.status.state === 'completed') return a2aRpcError(id, -32003, 'Task already completed');
    task.status = { state: 'canceled', timestamp: new Date().toISOString() };
    return a2aRpcResult(id, task);
  }

  return a2aRpcError(id, -32601, 'Method not found');
}

function contactApiSpec() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'AMY Electric Contact API',
      version: '1.1.0',
      description: 'Submit estimate requests and service inquiries to AMY Electric, licensed C-10 electrical contractor (#981578) in Los Angeles. Backed by spam protection (honeypot, timing check, optional Turnstile).'
    },
    servers: [{ url: 'https://amyelectric.com' }],
    paths: {
      '/api/contact': {
        post: {
          operationId: 'submitContactLead',
          summary: 'Submit a contact or estimate request',
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/Lead' } },
              'application/x-www-form-urlencoded': { schema: { $ref: '#/components/schemas/Lead' } },
              'multipart/form-data': { schema: { $ref: '#/components/schemas/Lead' } }
            }
          },
          responses: {
            200: { description: 'Accepted', content: { 'application/json': { schema: { $ref: '#/components/schemas/Success' } } } },
            400: { description: 'Validation or processing failure', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
            405: { description: 'Method not allowed (POST only)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }
          }
        }
      },
      '/api/health': {
        get: {
          operationId: 'getHealth',
          summary: 'Service health check',
          responses: {
            200: { description: 'Service operating normally', content: { 'application/json': { schema: { $ref: '#/components/schemas/Health' } } } }
          }
        }
      }
    },
    components: {
      schemas: {
        Lead: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Full name' },
            phone: { type: 'string', description: 'Callback phone number' },
            email: { type: 'string', description: 'Email address' },
            service: { type: 'string', description: 'Requested service (e.g. EV Charger Installation, Panel Upgrade)' },
            city: { type: 'string', description: 'Service area city' },
            message: { type: 'string', description: 'Project details' },
            request_type: { type: 'string', description: 'Alternative to service for request classification' },
            estimate: { type: 'string', description: 'Optional indicative-range JSON from the quote forms. Validated server-side; invalid payloads are dropped without failing the lead.' },
            website: { type: 'string', description: 'Honeypot anti-spam field. Leave empty.' },
            _timestamp: { type: 'string', description: 'Form render timestamp for timing checks' },
            'cf-turnstile-response': { type: 'string', description: 'Turnstile token when CAPTCHA is enabled' }
          }
        },
        Success: {
          type: 'object',
          required: ['success', 'message'],
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string', example: "Thank you! We'll be in touch shortly." }
          }
        },
        Error: {
          type: 'object',
          required: ['success', 'error'],
          properties: {
            success: { type: 'boolean', example: false },
            error: { type: 'string', example: 'Validation failed' }
          }
        },
        Health: {
          type: 'object',
          required: ['ok'],
          properties: {
            ok: { type: 'boolean', example: true },
            service: { type: 'string', example: 'amy-electric-site' },
            timestamp: { type: 'string', format: 'date-time' }
          }
        }
      }
    }
  };
}

// Web Analytics beacon (RUM auto-install does not inject into Worker-served
// responses, so the official snippet is appended to HTML here instead).
// "send.to" pins the beacon to the zone's own /cdn-cgi/rum endpoint: the
// default cross-origin target (cloudflareinsights.com/cdn-cgi/rum) answers 404
// and drops every event, which silently zeroed RUM from 2026-10-01 onward.
// Same-origin ingest returns 204 and lands events (verified 2026-10-04).
const RUM_BEACON = '<!-- Cloudflare Web Analytics --><script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{"token": "f960270c37b54f689d72991f9503b718", "send": {"to": "/cdn-cgi/rum"}}\'></script><!-- End Cloudflare Web Analytics -->';

function injectBeacon(html) {
  const i = html.lastIndexOf('</body>');
  return i === -1 ? html : html.slice(0, i) + RUM_BEACON + html.slice(i);
}

// Geo personalization for the landing page, driven by request.cf.city.
//
// Only the allow-listed areas below ever trigger a rewrite, and the injected value
// is always our own canonical string — never the raw cf.city input — so there
// is no XSS surface even though cf data is edge-supplied. Matched responses
// are personalized per visitor and MUST NOT be edge-cached: the edge cannot
// Vary on cf.city, so they go out private/no-store while every non-matched
// request keeps the shared HTML_CACHE_CONTROL policy.
// All 20 are City of Los Angeles neighborhoods, each with its own /city-*
// page, so a matched visitor's personalized landing page names a place we
// demonstrably serve (and LADWP is a truthful utility claim on all of them).
const GEO_TARGET_AREAS = [
  // Launch areas (existing since 2026-10).
  'Northridge', 'Winnetka', 'Canoga Park',
  // San Fernando Valley + adjacent LA-city service targets (alphabetical).
  'Arleta',
  'Chatsworth',
  'Encino',
  'Granada Hills',
  'Mission Hills',
  'North Hills',
  'North Hollywood',
  'Porter Ranch',
  'Reseda',
  'Sherman Oaks',
  'Studio City',
  'Sun Valley',
  'Sylmar',
  'Tarzana',
  'Van Nuys',
  'West Hills',
  'Woodland Hills',
];
const GEO_NO_STORE = 'private, no-store';

// Allowed conversion event names accepted by /api/events.
// Hoisted to module scope to avoid re-allocating a Set on every beacon POST.
const ALLOWED_CONVERSION_EVENTS = new Set(['phone_click', 'sms_click', 'book_click', 'cta_click', 'form_submit', 'lead_accepted']);

// Pre-built Map for O(1) case-insensitive geo target city lookup.
const GEO_TARGET_MAP = new Map(GEO_TARGET_AREAS.map((area) => [area.toLowerCase(), area]));

function matchTargetCity(raw) {
  if (typeof raw !== 'string') return null;
  const norm = raw.trim().toLowerCase();
  return GEO_TARGET_MAP.get(norm) || null;
}

// Canonical target-area city for this request, or null. Null covers local
// dev (request.cf absent), empty/non-string cities, and non-target cities.
function visitorCity(request) {
  const cf = request && request.cf;
  if (!cf || typeof cf.city !== 'string') return null;
  return matchTargetCity(cf.city);
}

// Inject the city into the landing header attribute and expose it to the
// frontend. `city` must be a matchTargetCity() return value, never raw input.
function injectGeo(html, city) {
  const config =
    '<script type="application/json" id="amy-geo">' +
    JSON.stringify({ city: city, matched: true, areas: GEO_TARGET_AREAS }) +
    '</script>';
  let out = html;
  const hi = out.indexOf('<header');
  if (hi !== -1) {
    out = out.slice(0, hi) + '<header data-service-city="' + city + '"' + out.slice(hi + '<header'.length);
  }
  const bi = out.lastIndexOf('</body>');
  return bi === -1 ? out + config : out.slice(0, bi) + config + out.slice(bi);
}

/* Geo city string for the lead wizard headline (get-quote.html).
 * Same request.cf.city source as the homepage branch above, but: any
 * non-empty city passes through (wizard headline wants "Serving {City}",
 * not just the three homepage targets). Non-matches resolve to null so the
 * page falls back to its data-geo-city-default ("Los Angeles").
 * Test parity: extend scripts/test-worker-geo.mjs with resolveGeoCity cases. */
function resolveGeoCity(request) {
  const cf = request && request.cf;
  const city = cf && typeof cf.city === 'string' ? cf.city.trim() : '';
  return city || null;
}

function injectGeoCity(html, city) {
  if (typeof html !== 'string' || !html.includes('</body>')) return html;
  const tag =
    '<script type="application/json" id="amy-geo-city">' +
    JSON.stringify(city).replace(/</g, '\\u003c') +
    '</script>';
  return html.replace('</body>', tag + '</body>');
}

// Image optimization: WebP negotiation + responsive widths.
//
// HTML already ships <picture> + srcset pointing at pre-generated
// -400/-800w/-1200w .webp files, and Polish (lossy) covers the rest. This
// Worker layer handles the requests that bypass markup:
//   1. Accept negotiation — /img/*.jpg with `Accept: image/webp` (or avif,
//      whose browsers all decode webp) serves the sibling .webp from ASSETS
//      with no redirect, so the URL stays stable for the immutable cache.
//   2. ?w= / ?width= — snaps to the nearest pre-generated width
//      (400/800/1200) and serves that variant, webp-first when supported.
//   3. Optional Cloudflare Images binding — when `IMAGES` is configured
//      (wrangler.jsonc `images` binding), arbitrary widths transform
//      on-demand via env.IMAGES with format:'auto', cached in caches.default
//      so each size encodes once. Absent binding (current state) the static
//      fallback above serves and nothing bills.
// Served from self, so the CSP img-src needs no imagedelivery.net addition.
const IMG_WIDTHS = [400, 800, 1200];
const IMG_CACHE_CONTROL = 'public, max-age=31536000, immutable';

function isImagePath(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/img/')) return false;
  if (pathname.includes('..')) return false;
  return /\.(jpe?g|png|webp)$/i.test(pathname);
}

function clientSupportsWebP(request) {
  const accept = request.headers.get('Accept') || '';
  return /image\/(webp|avif)/.test(accept);
}

function snapWidth(raw) {
  const w = Number.parseInt(raw, 10);
  if (!Number.isFinite(w)) return null;
  const clamped = Math.min(1200, Math.max(100, w));
  for (const step of IMG_WIDTHS) {
    if (clamped <= step) return step;
  }
  return 1200;
}

// Candidate files for base+ext at a snapped width, webp-first when supported.
// Covers the repo's mixed naming (-400 vs -400w): try `-800w` then `-800`.
function variantCandidates(pathname, snapped, webp) {
  const dot = pathname.lastIndexOf('.');
  const base = pathname.slice(0, dot).replace(/-(?:400|800|1200)w?$/, '');
  const ext = pathname.slice(dot);
  const out = [];
  if (webp) out.push(base + '-' + snapped + 'w.webp', base + '-' + snapped + '.webp');
  out.push(base + '-' + snapped + 'w' + ext, base + '-' + snapped + ext);
  return out;
}

async function tryAsset(env, urlString) {
  const res = await env.ASSETS.fetch(new Request(urlString));
  return res && res.ok ? res : null;
}

function imageHeaders(res, contentType) {
  const h = new Headers(res.headers);
  h.set('Cache-Control', IMG_CACHE_CONTROL);
  h.set('Vary', 'Accept');
  if (contentType) h.set('Content-Type', contentType);
  return h;
}

// Returns a Response when the image can be optimized, else null so the
// caller falls through to the normal ASSETS fetch (original file as-is).
async function serveImage(request, env, ctx) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }
  if (!isImagePath(url.pathname)) return null;

  const webp = clientSupportsWebP(request);
  const snapped = snapWidth(url.searchParams.get('w') ?? url.searchParams.get('width'));
  const origin = url.origin + url.pathname;

  // On-demand transform when the Images binding exists. Guard caches for
  // runtimes (node --test) where caches.default is absent.
  if (env && env.IMAGES && (snapped || webp)) {
    try {
      const cache = typeof caches !== 'undefined' ? caches.default : null;
      if (cache) {
        const hit = await cache.match(request);
        if (hit) return hit;
      }
      const original = await env.ASSETS.fetch(new Request(origin));
      if (original && original.ok) {
        const transformed = await env.IMAGES
          .input(await original.arrayBuffer())
          .transform({ width: snapped || 800, fit: 'scale-down' })
          .output({ format: webp ? 'image/webp' : 'image/jpeg', quality: 85 })
          .response();
        const res = new Response(transformed.body, {
          status: 200,
          headers: imageHeaders(transformed, transformed.headers.get('Content-Type')),
        });
        if (cache && ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(cache.put(request, res.clone()));
        }
        return res;
      }
    } catch {
      // Fall through to the pre-generated static variants below.
    }
  }

  if (snapped) {
    for (const candidate of variantCandidates(url.pathname, snapped, webp)) {
      const hit = await tryAsset(env, url.origin + candidate);
      if (hit) {
        return new Response(hit.body, {
          status: 200,
          headers: imageHeaders(hit, candidate.endsWith('.webp') ? 'image/webp' : hit.headers.get('Content-Type')),
        });
      }
    }
    return null;
  }

  if (webp && /\.(jpe?g|png)$/i.test(url.pathname)) {
    const dot = url.pathname.lastIndexOf('.');
    const candidate = url.pathname.slice(0, dot) + '.webp';
    const hit = await tryAsset(env, url.origin + candidate);
    if (hit) {
      return new Response(hit.body, {
        status: 200,
        headers: imageHeaders(hit, 'image/webp'),
      });
    }
  }
  return null;
}

// HTML was served with `max-age=0, must-revalidate` (now short-fresh + SWR via
// HTML_CACHE_CONTROL below), but the asset response carries no validator of
// its own, so every repeat visit re-downloaded the whole document (~21 KB
// brotli / ~101 KB raw). Hashing the final (beacon-injected) body lets those
// visits revalidate with a ~300 B 304.
const HEX_LOOKUP = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));

async function htmlEtag(body) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += HEX_LOOKUP[bytes[i]];
  }
  return '"' + hex + '"';
}

// Answer a matching If-None-Match with 304, otherwise null.
function revalidated(request, headers) {
  const inm = request.headers.get('If-None-Match');
  const etag = headers.get('ETag');
  if (!inm || !etag) return null;
  const matched = inm.split(',').some((candidate) => {
    const value = candidate.trim();
    return value === '*' || value === etag || value.replace(/^W\//, '') === etag;
  });
  if (!matched) return null;
  const h = new Headers();
  for (const name of ['ETag', 'Cache-Control', 'Vary', 'Link']) {
    const value = headers.get(name);
    if (value) h.set(name, value);
  }
  return new Response(null, { status: 304, headers: h });
}

// HTML caching policy for repeat visits.
//
// The asset layer serves HTML as `max-age=0, must-revalidate`, and the zone
// edge strips both `ETag` and `Content-Length` from Worker-built HTML
// responses (verified: the same Worker emits a correct ETag and answers 304 on
// workers.dev, but amyelectric.com shows neither). With no reachable validator
// that pattern forced a full ~21 KB HTML re-download on every single visit.
//
// So the browser gets a short fresh window, then paints instantly from cache
// while revalidating in the background. `s-maxage` keeps the edge itself
// revalidating every minute so a deploy never lingers, and the SWR window is
// bounded rather than open-ended.
const HTML_CACHE_CONTROL = 'public, max-age=300, s-maxage=60, stale-while-revalidate=600';

const DEFAULT_ELECTRICIAN_SCHEMA = `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Electrician",
  "@id": "https://amyelectric.com/#electrician",
  "name": "AMY Electric",
  "image": "https://amyelectric.com/img/hero-electrician.jpg",
  "url": "https://amyelectric.com",
  "telephone": "+1-818-302-5614",
  "email": "info@amyelectric.com",
  "priceRange": "$$",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "20628 Londelius St",
    "addressLocality": "Winnetka",
    "addressRegion": "CA",
    "postalCode": "91306",
    "addressCountry": "US"
  },
  "geo": {
    "@type": "GeoCoordinates",
    "latitude": 34.22281,
    "longitude": -118.58241
  },
  "aggregateRating": {
    "@type": "AggregateRating",
    "ratingValue": "4.9",
    "reviewCount": "87",
    "bestRating": "5",
    "worstRating": "1"
  },
  "openingHoursSpecification": [
    {
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      "opens": "07:00",
      "closes": "17:00"
    },
    {
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": "Saturday",
      "opens": "08:00",
      "closes": "14:00"
    }
  ],
  "sameAs": [
    "https://www.yelp.com/biz/amy-electric-los-angeles",
    "https://g.page/r/CVdK9ZAvNBrZEAI/review",
    "https://maps.app.goo.gl/WTNSkHRUgULPBHpc9",
    "https://www.facebook.com/people/Amy-Electric/100063766463600/"
  ],
  "license": "California C-10 Electrical Contractor License #981578",
  "identifier": [
    {"@type": "PropertyValue", "name": "CSLB C-10 Electrical Contractor License", "value": "981578"},
    {"@type": "PropertyValue", "name": "EVITP Certification", "value": "4051604"}
  ],
  "areaServed": [
    {
      "@type": "GeoCircle",
      "geoMidpoint": {
        "@type": "GeoCoordinates",
        "latitude": 34.22281,
        "longitude": -118.58241
      },
      "geoRadius": "40233.6"
    },
    {"@type": "City", "name": "Los Angeles"},
    {"@type": "City", "name": "Sherman Oaks"},
    {"@type": "City", "name": "Burbank"},
    {"@type": "City", "name": "Glendale"},
    {"@type": "City", "name": "Pasadena"},
    {"@type": "City", "name": "Studio City"},
    {"@type": "City", "name": "North Hollywood"},
    {"@type": "City", "name": "Santa Monica"},
    {"@type": "City", "name": "Encino"},
    {"@type": "City", "name": "Beverly Hills"},
    {"@type": "City", "name": "West Los Angeles"},
    {"@type": "City", "name": "Hollywood"},
    {"@type": "City", "name": "Van Nuys"},
    {"@type": "City", "name": "Woodland Hills"},
    {"@type": "City", "name": "Calabasas"},
    {"@type": "City", "name": "Culver City"},
    {"@type": "AdministrativeArea", "name": "San Fernando Valley"},
    {"@type": "AdministrativeArea", "name": "Greater Los Angeles"}
  ]
}
</script>`;

function injectSchema(html) {
  // Match the schema type, not the bare word: a page can mention "electrician"
  // in copy (or have only BreadcrumbList) and still need the business entity.
  const hasBusinessSchema = /"@type"\s*:\s*"(Electrician|LocalBusiness|HomeAndConstructionBusiness|GeneralContractor)"/.test(html);
  if (!hasBusinessSchema) {
    const hi = html.indexOf('</head>');
    if (hi !== -1) {
      return html.slice(0, hi) + '\n' + DEFAULT_ELECTRICIAN_SCHEMA + '\n' + html.slice(hi);
    }
  }
  return html;
}

// Google Analytics 4, Google Ads conversions and Search Console verification.
// Configured with Worker secrets so no measurement ID is committed to the repo
// and every static page gets the tag without a 342-file edit:
//   wrangler secret put GA4_ID                    # G-XXXXXXXXXX
//   wrangler secret put GADS_ID                   # AW-XXXXXXXXXX
//   wrangler secret put GADS_CONVERSION_LABEL     # e.g. abcDEFghi
//   wrangler secret put GSC_VERIFICATION          # google-site-verification token
function safeTag(value) {
  return /^[A-Za-z0-9_-]{4,64}$/.test(String(value || '')) ? String(value) : '';
}

function analyticsSnippet(env) {
  if (!env) return '';
  const ga4 = safeTag(env.GA4_ID);
  const ads = safeTag(env.GADS_ID);
  const label = safeTag(env.GADS_CONVERSION_LABEL);
  const gsc = safeTag(env.GSC_VERIFICATION);
  if (!ga4 && !ads && !gsc) return '';

  let out = '';
  if (gsc) out += `<meta name="google-site-verification" content="${gsc}">\n`;

  if (ga4 || ads) {
    const cfg = { ga4: ga4 || '', adsId: ads || '', adsLabel: label || '' };
    out += `<script type="application/json" id="amy-analytics">${JSON.stringify(cfg)}</script>\n`;
  }
  return out;
}

function injectAnalytics(html, env) {
  const snippet = analyticsSnippet(env);
  if (!snippet) return html;
  const hi = html.indexOf('</head>');
  if (hi === -1) return html;
  return html.slice(0, hi) + snippet + html.slice(hi);
}

// Build an HTML response: inject the beacon, apply the caching policy, and
// honour conditional requests so repeat visits don't re-fetch the document.
async function htmlResponse(request, response, headers, env) {
  // Bodyless statuses (304 from the asset fetch, 204) must be passed through
  // as-is: Response rejects a body on them.
  if (response.status === 304 || response.status === 204 || response.status === 205) {
    return response;
  }
  const html = await response.text();
  const body0 = injectSchema(html);
  const body1 = injectBeacon(body0);
  const body2 = injectAnalytics(body1, env);
  let body = body2;
  let cache = HTML_CACHE_CONTROL;
  // Geo personalization applies to the landing page only: a matched visitor
  // city is injected into the header attribute plus window.AMY_GEO, and the
  // response goes out uncacheable so one visitor's city never leaks to
  // another via the shared edge cache.
  let pathname = '';
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    pathname = '';
  }
  if (response.status === 200 && (pathname === '/get-quote' || pathname === '/get-quote.html')) {
    // Lead wizard headline: personalize for ANY cf.city (not just the 3
    // homepage targets) and expose it via window.AMY_GEO_CITY.
    const city = resolveGeoCity(request);
    if (city) {
      body = injectGeoCity(body2, city);
      cache = GEO_NO_STORE;
    }
  } else if (response.status === 200 && (pathname === '/' || pathname === '/index.html')) {
    const city = visitorCity(request);
    if (city) {
      body = injectGeo(body2, city);
      cache = GEO_NO_STORE;
    }
  }
  if (response.status === 200) {
    headers.set('Cache-Control', cache);
    headers.set('ETag', await htmlEtag(body));
    const notModified = revalidated(request, headers);
    if (notModified) return notModified;
  }
  try {
    if (new URL(request.url).hostname.endsWith('.workers.dev') && !headers.has('X-Robots-Tag')) {
      headers.set('X-Robots-Tag', 'noindex');
    }
  } catch { /* ignore invalid URL */ }
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function contactApiDocs() {
  return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<title>Contact API Docs | AMY Electric</title>'
    + '<meta name="description" content="Documentation for the AMY Electric contact and estimate request API.">'
    + '</head><body><main>'
    + '<h1>AMY Electric Contact API</h1>'
    + '<p>Submit estimate requests and service inquiries to our licensed C-10 electrical team (#981578). '
    + 'Machine-readable description: <a href="/openapi.json">openapi.json</a>. '
    + 'Discovery catalog: <a href="/.well-known/api-catalog">api-catalog</a>. '
    + 'Health: <a href="/api/health">api/health</a>.</p>'
    + '<h2>POST /api/contact</h2>'
    + '<p>Accepts <code>application/json</code>, <code>application/x-www-form-urlencoded</code>, or '
    + '<code>multipart/form-data</code>. Fields: <code>name</code>, <code>phone</code>, <code>email</code>, '
    + '<code>service</code>, <code>city</code>, <code>message</code>, <code>request_type</code>, plus optional '
    + '<code>estimate</code> (indicative-range JSON attached by the quote forms; invalid payloads are dropped, never fatal). '
    + 'Leave the <code>website</code> honeypot field empty. Returns <code>{"success": true}</code> on acceptance; '
    + '<code>405</code> for non-POST methods. Prefer a human? Call <a href="tel:18183025614">(818) 302-5614</a>.</p>'
    + '<h2>GET /api/health</h2>'
    + '<p>Returns <code>{"ok": true}</code> when the service is operating normally.</p>'
    + '</main></body></html>';
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    const reqHost = (request.headers.get('host') || url.hostname || '').split(':')[0];
    const isLocalHost = reqHost === 'localhost' || reqHost === '127.0.0.1'
      || url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (!isLocalHost && (url.protocol === 'http:' || request.headers.get('x-forwarded-proto') === 'http')) {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    if (url.hostname === 'www.amyelectric.com') {
      url.hostname = 'amyelectric.com';
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === '/api/contact') {
      if (request.method === 'POST' && !checkLeadRateLimit(request).allowed) {
        return new Response(JSON.stringify({ success: false, message: 'Too many requests. Please wait a few minutes or call (818) 302-5614.' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json', 'Retry-After': '600' },
        });
      }
      return handleContactEnriched(request, env, ctx.waitUntil.bind(ctx));
    }

    if (url.pathname === '/api/service-area') {
      const zip = url.searchParams.get('zip');
      if (zip) {
        const res = typeof checkZipServiceArea === 'function' ? checkZipServiceArea(zip) : null;
        if (!res) {
          return new Response(JSON.stringify({ ok: false, error: 'Invalid 5-digit ZIP code.' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          });
        }
        return new Response(JSON.stringify({ ok: true, ...res }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
        });
      }
      const area = typeof evaluateServiceArea === 'function' ? evaluateServiceArea(request && request.cf) : null;
      return new Response(JSON.stringify({
        ok: true,
        known: Boolean(area),
        radiusMi: typeof SERVICE_RADIUS_MI === 'number' ? SERVICE_RADIUS_MI : 25,
        baseCity: typeof SHOP_CITY === 'string' ? SHOP_CITY : 'Winnetka',
        baseZip: typeof SHOP_ZIP === 'string' ? SHOP_ZIP : '91306',
        ...(area || {}),
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
      });
    }

    if (url.pathname === '/api/quote-lead') {
      return handleQuoteLead(request, env, ctx.waitUntil.bind(ctx));
    }

    if (url.pathname === '/api/lead-files') {
      return handleLeadFiles(request, env, ctx.waitUntil.bind(ctx));
    }

    if (url.pathname.startsWith('/api/admin/')) {
      return handleAdminApi(request, env);
    }

    if (url.pathname === '/admin/workers' || url.pathname === '/admin/workers/') {
      return handleWorkersPage(request, env);
    }

    if (url.pathname === '/admin' || url.pathname === '/admin/') {
      return handleAdminPage(request, env);
    }

    if (url.pathname.startsWith('/quote/')) {
      return handlePublicEstimate(request, env);
    }

    if (url.pathname === '/api/lead') {
      return handleLead(request, env);
    }

    // Semantic RAG endpoint (Workers AI + Vectorize). Returns 503 until VECTORIZE is bound.
    if (url.pathname === '/api/ask') {
      return handleRagAsk(request, env);
    }

    // Health check endpoint for monitoring
    if (url.pathname === '/api/health') {
      return new Response(JSON.stringify({
        ok: true,
        version: '1.2.0',
        compatibilityDate: '2026-12-26',
        timestamp: new Date().toISOString(),
        bindings: {
          db: !!env.DB,
          confirmed_db: !!env.CONFIRMED_DB,
          crm_db: !!(env.CRM_DB || env.DB),
          lead_files: !!env.LEAD_FILES,
          bucket: !!env.BUCKET,
          estimates: !!env.ESTIMATES,
          ai: !!env.AI,
          vectorize: !!env.VECTORIZE,
          images: !!env.IMAGES,
          assets: !!env.ASSETS,
        },
      }), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Merged photo API routes (from amy-electric-photos + amy-electric-portfolio)
    if (url.pathname === '/api/photos' || url.pathname.startsWith('/api/photos/') ||
        url.pathname === '/api/photos/count' || url.pathname === '/api/dates' ||
        url.pathname === '/api/map' || url.pathname === '/api/photo' ||
        url.pathname.startsWith('/api/photo/') || url.pathname === '/api/upload') {
      return handlePhotoRequest(request, env);
    }

    // Merged estimator routes (from amy-electric-estimator)
    if (url.pathname.startsWith('/estimator')) {
      return handleEstimatorRequest(request, env, ctx);
    }

    // Conversion events from site.min.js (sendBeacon, text/plain = no preflight).
    // Logged to Workers Logs (console) for lead attribution; no PII is stored.
    if (url.pathname === '/api/events') {
      if (request.method !== 'POST') {
        return new Response('Method not allowed', { status: 405 });
      }
      try {
        const text = await request.text();
        const ev = JSON.parse(text);
        const name = typeof ev.event === 'string' ? ev.event : '';
        if (!ALLOWED_CONVERSION_EVENTS.has(name)) {
          return new Response(JSON.stringify({ success: false, message: 'Unknown event' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          });
        }
        const label = typeof ev.label === 'string' ? ev.label.slice(0, 200) : '';
        const page = typeof ev.page === 'string' ? ev.page.slice(0, 200) : '';
        console.log(JSON.stringify({
          type: 'conversion_event', event: name, label, page,
          time: new Date().toISOString(),
        }));
      } catch {
        // Malformed beacons are ignored; never break the page for tracking.
      }
      return new Response(null, {
        status: 204,
        headers: {
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    if (url.pathname === '/.well-known/openid-configuration') {
      const clientId = env.OIDC_CLIENT_ID || 'not-configured';
      return new Response(JSON.stringify(oidcDiscovery(clientId), null, 2), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    if (url.pathname === '/.well-known/http-message-signatures-directory') {
      const jwks = {
        "keys": [
          {
            "kty": "OKP",
            "crv": "Ed25519",
            "x": "M4aJ5aIFHslCAjNWJFCZVrLaC3N_CpvmwJzFqUF1h58",
            "kid": "amy-electric-2026",
            "nbf": 1767225600,
            "exp": 1830297600
          }
        ]
      };
      return new Response(JSON.stringify(jwks, null, 2), {
        headers: {
          'Content-Type': 'application/http-message-signatures-directory+json',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    if (url.pathname === '/.well-known/agent-skills/index.json') {
      const agentSkills = {
        "$schema": "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
        "skills": [
          {
            "name": "amy-electric",
            "type": "skill-md",
            "description": "Use when looking up AMY Electric services, canonical pricing, C-10/EVITP licensing, hours, or requesting an estimate for residential, commercial, EV charger, panel upgrade, or emergency electrical work in Greater Los Angeles.",
            "url": "/.well-known/agent-skills/SKILL.md",
            "digest": "sha256:230617b742510f0f60f8eed56518865a21be0629e8d4eb73393157051a9fedc8"
          }
        ]
      };
      return new Response(JSON.stringify(agentSkills, null, 2), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    if (url.pathname === '/.well-known/mcp/server-card.json') {
      const mcpServerCard = {
        "serverInfo": {
          "name": "amy-electric",
          "version": "1.0.0"
        },
        "endpoint": "/mcp",
        "capabilities": {
          "tools": [
            {
              "name": "get_business_info",
              "description": "Get AMY Electric business information, hours, license, EVITP certification, and service area"
            },
            {
              "name": "get_services",
              "description": "List available electrical services and canonical pricing ranges offered by AMY Electric"
            },
            {
              "name": "get_contact_info",
              "description": "Get contact details for AMY Electric"
            }
          ],
          "resources": [
            {
              "uri": "amy-electric://services",
              "name": "Services List",
              "description": "Complete list of electrical services offered"
            },
            {
              "uri": "amy-electric://locations",
              "name": "Service Locations",
              "description": "Areas served by AMY Electric"
            }
          ],
          "prompts": [
            {
              "name": "scheduleEstimate",
              "description": "Help schedule a free estimate appointment"
            }
          ]
        }
      };
      return new Response(JSON.stringify(mcpServerCard, null, 2), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    if ((url.pathname === '/.well-known/agent.json' || url.pathname === '/.well-known/agent-card.json') && request.method === 'GET') {
      return new Response(JSON.stringify(a2aAgentCard(), null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
      });
    }

    if (url.pathname === '/mcp') {
      return mcpHandler(request);
    }

    if (url.pathname === '/a2a') {
      return a2aHandler(request);
    }

    if (url.pathname === '/openapi.json') {
      return new Response(JSON.stringify(contactApiSpec(), null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
      });
    }

    if (url.pathname === '/api/docs') {
      return new Response(contactApiDocs(), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
      });
    }

    if (url.pathname === '/.well-known/api-catalog') {
      const catalog = {
        linkset: [
          {
            anchor: 'https://amyelectric.com/.well-known/api-catalog',
            item: [
              { href: 'https://amyelectric.com/openapi.json', type: 'application/json' },
              { href: 'https://amyelectric.com/mcp', type: 'application/json' },
              { href: 'https://amyelectric.com/api/contact', type: 'application/json' },
              { href: 'https://amyelectric.com/api/health', type: 'application/json' }
            ]
          },
          {
            anchor: 'https://amyelectric.com/api/contact',
            'service-desc': [{ href: 'https://amyelectric.com/openapi.json' }],
            'service-doc': [{ href: 'https://amyelectric.com/api/docs' }],
            status: [{ href: 'https://amyelectric.com/api/health' }]
          },
          {
            anchor: 'https://amyelectric.com/api/health',
            'service-desc': [{ href: 'https://amyelectric.com/openapi.json' }],
            'service-doc': [{ href: 'https://amyelectric.com/api/docs' }]
          },
          {
            anchor: 'https://amyelectric.com/mcp',
            'service-desc': [{ href: 'https://amyelectric.com/.well-known/mcp/server-card.json' }],
            'service-doc': [{ href: 'https://amyelectric.com/.well-known/agent-skills/SKILL.md' }]
          }
        ]
      };
      return new Response(JSON.stringify(catalog, null, 2), {
        headers: { 'Content-Type': 'application/linkset+json', 'Cache-Control': 'public, max-age=3600' }
      });
    }

    if (url.pathname === '/llms.txt' || url.pathname === '/llms-full.txt') {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.ok) {
        const body = await assetRes.text();
        return new Response(body, {
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
            'Access-Control-Allow-Origin': '*'
          }
        });
      }
    }

    if ((url.pathname === '/' || url.pathname === '/index.html') && url.searchParams.get('mode') === 'agent') {
      const agentView = {
        name: 'AMY Electric',
        license: 'CA C-10 #981578',
        evitp: '#4051604',
        phone: '(818) 302-5614',
        email: 'info@amyelectric.com',
        serviceArea: 'Greater Los Angeles',
        capabilities: [
          'get_business_info',
          'get_services',
          'get_contact_info',
          'submitContactLead'
        ],
        authentication: {
          publicReadEndpoints: ['/mcp', '/openapi.json', '/api/health', '/llms.txt', '/llms-full.txt', '/.well-known/api-catalog'],
          leadSubmission: 'POST /api/contact (honeypot + timing check + optional Turnstile; no account required)',
          oidcDiscovery: '/.well-known/openid-configuration'
        },
        endpoints: {
          mcp: 'https://amyelectric.com/mcp',
          openapi: 'https://amyelectric.com/openapi.json',
          apiDocs: 'https://amyelectric.com/api/docs',
          apiCatalog: 'https://amyelectric.com/.well-known/api-catalog',
          serverCard: 'https://amyelectric.com/.well-known/mcp/server-card.json',
          skill: 'https://amyelectric.com/.well-known/agent-skills/SKILL.md',
          llmsTxt: 'https://amyelectric.com/llms.txt',
          llmsFullTxt: 'https://amyelectric.com/llms-full.txt',
          sitemap: 'https://amyelectric.com/sitemap.xml'
        }
      };
      return new Response(JSON.stringify(agentView, null, 2), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*',
          'Vary': 'Accept'
        }
      });
    }

    const accept = request.headers.get('Accept') || '';
    if (accept.includes('text/markdown')) {
      // Markdown for Agents output layout (frontmatter, body, JSON-LD block).
      const htmlResponse = await env.ASSETS.fetch(new Request(
        url.toString(),
        { headers: { 'Accept': 'text/html' } }
      ));
      const htmlType = htmlResponse.headers.get('Content-Type') || '';
      if (htmlResponse.status === 404) {
        const md404 = [
          '# 404 — Page Not Found',
          '',
          `The requested path \`${url.pathname}\` does not exist on **AMY Electric** (https://amyelectric.com).`,
          '',
          '## Helpful Resources for AI Agents',
          '- [Homepage](https://amyelectric.com/)',
          '- [Agent Context (`llms.txt`)](https://amyelectric.com/llms.txt)',
          '- [Full Documentation (`llms-full.txt`)](https://amyelectric.com/llms-full.txt)',
          '- [XML Sitemap](https://amyelectric.com/sitemap.xml)',
          '- [OpenAPI Spec](https://amyelectric.com/openapi.json)',
          '- [MCP Server Card](https://amyelectric.com/.well-known/mcp/server-card.json)',
          '- [Request an Estimate](https://amyelectric.com/get-quote)',
          '',
          'Phone: (818) 302-5614 · Email: info@amyelectric.com · CA C-10 #981578 · EVITP #4051604'
        ].join('\n');
        return new Response(md404, {
          status: 404,
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Cache-Control': 'public, max-age=300',
            'Vary': 'Accept'
          }
        });
      }
      if (htmlResponse.ok && htmlType.includes('text/html')) {
        const html = await htmlResponse.text();
        const markdown = htmlToMarkdown(html, url.toString());
        return new Response(markdown, {
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
            'Vary': 'Accept',
            'x-markdown-tokens': String(Math.ceil(markdown.length / 4)),
            'x-original-tokens': String(Math.ceil(html.length / 4))
          }
        });
      }

      return htmlResponse;
    }

    // Image optimization (WebP negotiation + ?w= widths) runs before the
    // static-asset fetch so /img/* can serve the best pre-generated variant
    // (or an Images-binding transform). Null falls through to the original.
    if (request.method === 'GET') {
      try {
        const imgRes = await serveImage(request, env, ctx);
        if (imgRes) return imgRes;
      } catch {
        // Never break image delivery for an optimization failure.
      }
    }

    const response = await env.ASSETS.fetch(request);

    if (url.pathname === '/' || url.pathname === '/index.html') {
      const headers = new Headers(response.headers);
      headers.append('Link', '</llms.txt>; rel="ai-context"');
      headers.append('Link', '</llms-full.txt>; rel="ai-description"');
      headers.append('Link', '</openapi.json>; rel="service-desc"');
      headers.append('Link', '</api/docs>; rel="service-doc"');
      headers.append('Link', '</.well-known/api-catalog>; rel="api-catalog"');
      headers.append('Link', '</.well-known/mcp/server-card.json>; rel="describedby"');
      headers.append('Link', '</.well-known/openid-configuration>; rel="describedby"');
      headers.append('Link', '</css/style.min.css>; rel=preload; as=style');
      headers.append('Link', '</img/hero-electrician-560x420.webp>; rel=preload; as=image; fetchpriority=high; media="(min-width: 481px)"');
      headers.append('Link', '</img/hero-electrician-400.webp>; rel=preload; as=image; fetchpriority=high; media="(max-width: 480px)"');
      headers.append('Vary', 'Accept');
      return htmlResponse(request, response, headers, env);
    }

    const responseType = response.headers.get('Content-Type') || '';
    if (responseType.includes('text/html')) {
      const headers = new Headers(response.headers);
      headers.append('Link', '</llms.txt>; rel="ai-context"');
      headers.append('Link', '</llms-full.txt>; rel="ai-description"');
      headers.append('Link', '</css/style.min.css>; rel=preload; as=style');
      headers.append('Vary', 'Accept');
      return htmlResponse(request, response, headers, env);
    }

    if (url.hostname.endsWith('.workers.dev') && !response.headers.has('X-Robots-Tag')) {
      const headers = new Headers(response.headers);
      headers.set('X-Robots-Tag', 'noindex');
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    return response;
  },

  // GBP auto-posting agent: cron fires daily (see wrangler.jsonc triggers);
  // gbp-agent.js posts only on every-other-day calendar dates (stateless).
  // Without GBP_* secrets configured this logs a skip and does nothing.
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      try {
        await handleGbpScheduled(env, new Date(event.scheduledTime));
      } catch (err) {
        console.warn('GBP cron failed:', err && err.message);
      }
      try {
        await runLeadCron(env, new Date(event.scheduledTime));
      } catch (err) {
        console.warn('lead cron failed:', err && err.message);
      }
    })());
  },
};
