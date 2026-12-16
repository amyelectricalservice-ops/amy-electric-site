/* AMY Electric — Joist-style Client Estimate View & Helpers (estimate-view.js).
 *
 * Renders the branded, printable client-facing estimate page at GET /quote/:token
 * with one-click Print / Save PDF and online Approve Estimate signature capture.
 */

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function fmtUsd(cents) {
  const n = (Number(cents) || 0) / 100;
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function sanitizeItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  const out = [];
  for (const row of rawItems.slice(0, 40)) {
    if (!row || typeof row !== 'object') continue;
    const description = String(row.description || '').trim().slice(0, 200);
    const detail = String(row.detail || '').trim().slice(0, 1000);
    const qty = Math.max(0, Math.min(10000, Number(row.qty) || 0));
    const unitPrice = Math.max(0, Math.min(1000000, Number(row.unit_price) || 0));
    if (!description && !detail) continue;
    out.push({
      description: description || 'Electrical Service',
      detail,
      qty: qty || 1,
      unit_price: Math.round(unitPrice * 100) / 100,
    });
  }
  return out;
}

export function computeEstimateTotals(items, taxRatePct = 0, depositDollars = 0) {
  const clean = sanitizeItems(items);
  const subtotalCents = clean.reduce((sum, it) => sum + Math.round(it.qty * it.unit_price * 100), 0);
  const rate = Math.max(0, Math.min(25, Number(taxRatePct) || 0));
  const taxCents = Math.round(subtotalCents * (rate / 100));
  const totalCents = subtotalCents + taxCents;
  const depositCents = Math.max(0, Math.min(totalCents, Math.round((Number(depositDollars) || 0) * 100)));
  return { items: clean, subtotalCents, taxRate: rate, taxCents, totalCents, depositCents };
}

export function buildJoistEmailText(est, origin = 'https://amyelectric.com') {
  const link = `${origin.replace(/\/$/, '')}/quote/${est.public_token}`;
  const first = String(est.client_name || '').trim() || 'there';
  return [
    `Subject: Your Estimate #${est.estimate_num} from AMY Electric`,
    '',
    `Hi ${first},`,
    '',
    `We are excited about the possibility of working with you on ${est.project_title || 'your electrical project'}.`,
    '',
    'You can review, print, or approve your itemized Estimate on a secure webpage using the link below:',
    '',
    `Review Estimate #${est.estimate_num}:`,
    link,
    '',
    `Estimate Total: ${fmtUsd(est.total_cents)}`,
    '',
    'If you have any questions or would like to adjust any line items, just reply to this email or call/text (818) 302-5614.',
    '',
    'Thank you,',
    'Amram Edry',
    'AMY Electric · CA C-10 #981578 · EVITP #4051604',
    '(818) 302-5614 · amyelectric.com',
  ].join('\n');
}

export function buildApprovalClientEmail(est, signer, origin = 'https://amyelectric.com') {
  const link = `${origin.replace(/\/$/, '')}/quote/${est.public_token}`;
  const approvedDate = (est.approved_at || new Date().toISOString()).slice(0, 10);
  const total = fmtUsd(est.total_cents);
  let items = [];
  try { items = JSON.parse(est.items_json || '[]'); } catch { items = []; }
  const scopeLines = items.map((it) => `- ${it.description}: ${fmtUsd(Math.round((Number(it.qty) || 1) * (Number(it.unit_price) || 0) * 100))}`).join('\n');
  const subject = `Approved Estimate #${est.estimate_num} — AMY Electric`;
  const text = [
    `Hi ${est.client_name || signer || 'there'},`,
    '',
    `Thank you for approving Estimate #${est.estimate_num} for ${est.project_title || 'your electrical project'}.`,
    '',
    `Approved By: ${signer || est.client_name}`,
    `Date: ${approvedDate}`,
    `Approved Total: ${total}`,
    '',
    scopeLines ? `Scope Summary:\n${scopeLines}\n` : '',
    `View or print your approved estimate anytime:`,
    link,
    '',
    'We will reach out shortly to confirm your installation schedule. If you need anything sooner, call or text (818) 302-5614.',
    '',
    'Thank you,',
    'Amram Edry',
    'AMY Electric · CA C-10 #981578 · EVITP #4051604',
    '(818) 302-5614 · amyelectric.com',
  ].filter((l) => l !== null).join('\n');
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;color:#1b2434;line-height:1.55">
    <div style="background:#0b1628;color:#fff;padding:18px 22px;border-bottom:4px solid #f5a623;border-radius:8px 8px 0 0">
      <strong style="font-size:18px">AMY <span style="color:#f5a623">Electric</span></strong> · Estimate #${esc(est.estimate_num)} Approved
    </div>
    <div style="padding:20px 22px;border:1px solid #dce3ef;border-top:none;border-radius:0 0 8px 8px;background:#fff">
      <p>Hi ${esc(est.client_name || signer || 'there')},</p>
      <p>Thank you for approving <strong>Estimate #${esc(est.estimate_num)}</strong> for <strong>${esc(est.project_title || 'your electrical project')}</strong>.</p>
      <p style="background:#f0fdf4;border:1px solid #86efac;padding:12px 14px;border-radius:8px">
        <strong>Approved By:</strong> ${esc(signer || est.client_name)}<br>
        <strong>Date:</strong> ${esc(approvedDate)}<br>
        <strong>Total:</strong> ${esc(total)}
      </p>
      <p><a href="${esc(link)}" style="display:inline-block;background:#f5a623;color:#0b1628;font-weight:700;padding:10px 18px;border-radius:8px;text-decoration:none">View / Print Approved Estimate</a></p>
      <p style="color:#5b677d;font-size:13px">We will contact you shortly to confirm scheduling. Questions? Call or text (818) 302-5614.<br>AMY Electric · CA C-10 #981578 · EVITP #4051604</p>
    </div>
  </div>`;
  return { subject, text, html };
}

export function buildApprovalAlertEmail(est, signer, origin = 'https://amyelectric.com') {
  const link = `${origin.replace(/\/$/, '')}/quote/${est.public_token}`;
  const adminLink = `${origin.replace(/\/$/, '')}/admin${est.lead_id ? `?lead=${encodeURIComponent(est.lead_id)}` : ''}`;
  const total = fmtUsd(est.total_cents);
  const subject = `[APPROVED] Estimate #${est.estimate_num} — ${est.client_name} (${total})`;
  const text = [
    `Estimate #${est.estimate_num} has been APPROVED online and saved to the jobs database.`,
    '',
    `Client: ${est.client_name}`,
    `Signed By: ${signer}`,
    `Email: ${est.client_email || '—'}`,
    `Phone: ${est.client_phone || '—'}`,
    `Address: ${est.client_address || '—'}`,
    `Project: ${est.project_title}`,
    `Total: ${total}`,
    '',
    `Estimate link: ${link}`,
    `Open in CRM: ${adminLink}`,
  ].join('\n');
  return { subject, text };
}

const EST_CSS = `
:root{--navy:#0b1628;--navy2:#132347;--gold:#f5a623;--ink:#1b2434;--muted:#5b677d;--line:#dce3ef;--bg:#f1f4f9;--ok:#0f9d58}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.bar{background:var(--navy);color:#fff;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;position:sticky;top:0;z-index:10}
.bar-brand{font-weight:800;font-size:16px;letter-spacing:.02em}.bar-brand span{color:var(--gold)}
.bar-actions{display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 16px;border-radius:8px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#fff;font-weight:600;font-size:14px;cursor:pointer;text-decoration:none}
.btn:hover{border-color:var(--gold)}
.btn-gold{background:var(--gold);border-color:var(--gold);color:#0b1628}
.btn-gold:hover{background:#ffba42}
.btn-ok{background:var(--ok);border-color:var(--ok);color:#fff}
.sheet{max-width:860px;margin:24px auto 48px;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(11,22,40,.08);overflow:hidden}
.head{background:var(--navy);color:#fff;padding:28px 32px;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;border-bottom:4px solid var(--gold)}
.co h1{margin:0 0 4px;font-size:26px;letter-spacing:.02em}.co h1 span{color:var(--gold)}
.co p{margin:2px 0;font-size:13px;color:#cbd5e6}
.meta{text-align:right;min-width:210px}
.meta .tag{display:inline-block;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin-bottom:8px;background:rgba(245,166,35,.2);color:var(--gold)}
.meta .tag.approved{background:rgba(15,157,88,.25);color:#6ee7b7}
.meta .num{font-size:22px;font-weight:800;margin:0 0 4px}
.meta p{margin:2px 0;font-size:13px;color:#cbd5e6}
.body{padding:28px 32px}
.info-grid{display:grid;grid-template-columns:1.2fr 1fr;gap:20px;padding-bottom:22px;border-bottom:1px solid var(--line);margin-bottom:22px}
.lbl{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:700;margin-bottom:4px}
.client-name{font-size:18px;font-weight:700;margin:0 0 4px}
.info-grid p{margin:2px 0;font-size:14px;color:var(--muted)}
.proj-title{font-size:17px;font-weight:700;margin:0 0 14px;color:var(--navy)}
.table-scroll{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;margin-bottom:20px}
table{width:100%;border-collapse:collapse;margin-bottom:0}
th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);padding:10px 10px;border-bottom:2px solid var(--navy);background:#f8fafd}
th.r,td.r{text-align:right;white-space:nowrap}
td{padding:14px 10px;border-bottom:1px solid var(--line);vertical-align:top}
.item-desc{font-weight:700;color:var(--ink);margin-bottom:4px}
.item-det{font-size:13px;color:var(--muted);white-space:pre-wrap}
.totals{margin-left:auto;max-width:320px;border-top:2px solid var(--navy);padding-top:12px}
.tot-row{display:flex;justify-content:space-between;padding:5px 0;font-size:14px}
.tot-row.grand{font-size:20px;font-weight:800;color:var(--navy);border-top:1px solid var(--line);margin-top:6px;padding-top:10px}
.tot-row.dep{color:var(--muted);font-size:13px}
.box{background:#f8fafd;border:1px solid var(--line);border-radius:8px;padding:14px 16px;margin-top:20px}
.box h3{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.box p{margin:0;font-size:13.5px;white-space:pre-wrap;color:#334155}
.approve-box{margin-top:24px;border:2px solid var(--navy);border-radius:10px;padding:20px;background:#fcfdff}
.approve-box.done{border-color:var(--ok);background:#f0fdf4}
.approve-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
.approve-row input{flex:1;min-width:220px;min-height:44px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font:inherit}
.foot{padding:16px 32px;background:#f8fafd;border-top:1px solid var(--line);font-size:12px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
@media (max-width:680px){
  .bar{position:static;padding:10px 14px}
  .head,.body,.foot{padding:20px 16px}
  .meta{text-align:left}
  .info-grid{grid-template-columns:1fr}
  .sheet{margin:0;border-radius:0;border:none}
  .table-scroll{overflow-x:visible}
  table,thead,tbody,tr,td{display:block;width:100%}
  thead{display:none}
  tbody tr{border:1px solid var(--line);border-radius:8px;padding:12px;margin-bottom:10px;background:#fcfdff}
  td{padding:4px 0;border:none;text-align:left!important;white-space:normal!important}
  td.r{display:flex;justify-content:space-between;font-size:13.5px}
  td.r::before{content:attr(data-label);color:var(--muted);font-weight:600}
}
@media print{
  body{background:#fff}
  .bar,.no-print{display:none!important}
  .sheet{margin:0;box-shadow:none;border:none;max-width:none}
  .head{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;

export function renderClientEstimatePage(est, { isAdmin = false } = {}) {
  let items = [];
  try { items = JSON.parse(est.items_json || '[]'); } catch { items = []; }
  const createdDate = (est.created_at || '').slice(0, 10);
  const expiresDate = (est.expires_at || '').slice(0, 10);
  const isApproved = est.status === 'approved';
  const editHref = `/admin?edit_est=${encodeURIComponent(est.id)}${est.lead_id ? `&lead=${encodeURIComponent(est.lead_id)}` : ''}`;

  const rowsHtml = items.map((it) => {
    const qty = Number(it.qty) || 1;
    const rate = Number(it.unit_price) || 0;
    const lineCents = Math.round(qty * rate * 100);
    return `<tr>
      <td><div class="item-desc">${esc(it.description)}</div>${it.detail ? `<div class="item-det">${esc(it.detail)}</div>` : ''}</td>
      <td class="r" data-label="Qty">${esc(qty)}</td>
      <td class="r" data-label="Rate">${esc(fmtUsd(Math.round(rate * 100)))}</td>
      <td class="r" data-label="Amount"><strong>${esc(fmtUsd(lineCents))}</strong></td>
    </tr>`;
  }).join('');

  const taxRow = Number(est.tax_cents) > 0
    ? `<div class="tot-row"><span>Tax (${esc(est.tax_rate)}%)</span><span>${esc(fmtUsd(est.tax_cents))}</span></div>`
    : '';
  const depRow = Number(est.deposit_cents) > 0
    ? `<div class="tot-row dep"><span>Deposit Due Upon Approval</span><span>${esc(fmtUsd(est.deposit_cents))}</span></div>`
    : '';

  const approvedDate = (est.approved_at || '').slice(0, 10);
  const approveHtml = isApproved
    ? `<div class="approve-box done">
         <strong>Estimate Approved</strong>
         <p style="margin:6px 0 0;font-size:14px">Approved by <strong>${esc(est.approved_by || est.client_name)}</strong>${approvedDate ? ` on ${esc(approvedDate)}` : ''}. We will reach out shortly to confirm your installation date.</p>
       </div>`
    : `<div id="approveBox" class="approve-box no-print">
         <strong>Ready to move forward?</strong>
         <p style="margin:4px 0 0;font-size:13.5px;color:#475569">Type your full name below and click Approve Estimate to authorize scheduling. No payment is collected on this page.</p>
         <form id="approveForm" class="approve-row">
           <input id="signerName" type="text" required placeholder="Your full name" value="${esc(est.client_name || '')}">
           <button id="approveBtn" type="submit" class="btn btn-ok">Approve Estimate</button>
         </form>
         <p id="approveMsg" style="margin:8px 0 0;font-size:13px;color:#dc2626"></p>
       </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Estimate #${esc(est.estimate_num)} — AMY Electric</title>
<style>${EST_CSS}</style>
</head>
<body>
<div class="bar no-print">
  <div class="bar-brand">AMY <span>Electric</span> · Estimate #${esc(est.estimate_num)}</div>
  <div class="bar-actions">
    ${isAdmin ? `<a class="btn btn-gold" href="${esc(editHref)}">Edit Estimate</a>` : ''}
    <a class="btn" href="tel:18183025614">Call (818) 302-5614</a>
    <button type="button" class="btn ${isAdmin ? '' : 'btn-gold'}" onclick="window.print()">Print / Save PDF</button>
  </div>
</div>

<main class="sheet">
  <header class="head">
    <div class="co">
      <h1>AMY <span>Electric</span></h1>
      <p>California Licensed Electrical Contractor · C-10 #981578</p>
      <p>EVITP Certified #4051604 · Founded 2012 · Greater Los Angeles</p>
      <p>(818) 302-5614 · info@amyelectric.com · amyelectric.com</p>
    </div>
    <div class="meta">
      <div class="tag ${isApproved ? 'approved' : ''}">${esc(isApproved ? 'Approved' : 'Estimate')}</div>
      <div class="num">Estimate #${esc(est.estimate_num)}</div>
      <p>Date: ${esc(createdDate)}</p>
      ${expiresDate ? `<p>Valid Until: ${esc(expiresDate)}</p>` : ''}
    </div>
  </header>

  <div class="body">
    <section class="info-grid">
      <div>
        <div class="lbl">Prepared For</div>
        <div class="client-name">${esc(est.client_name)}</div>
        ${est.client_address ? `<p>${esc(est.client_address)}</p>` : ''}
        ${est.client_email ? `<p>${esc(est.client_email)}</p>` : ''}
        ${est.client_phone ? `<p>${esc(est.client_phone)}</p>` : ''}
      </div>
      <div>
        <div class="lbl">Estimate Total</div>
        <div style="font-size:28px;font-weight:800;color:#0b1628;line-height:1.1">${esc(fmtUsd(est.total_cents))}</div>
        <p style="margin-top:6px">Licensed, bonded & insured (COI available for HOA/building management).</p>
      </div>
    </section>

    <div class="proj-title">${esc(est.project_title)}</div>

    <div class="table-scroll">
    <table>
      <thead>
        <tr><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    </div>

    <div class="totals">
      <div class="tot-row"><span>Subtotal</span><span>${esc(fmtUsd(est.subtotal_cents))}</span></div>
      ${taxRow}
      <div class="tot-row grand"><span>Total</span><span>${esc(fmtUsd(est.total_cents))}</span></div>
      ${depRow}
    </div>

    ${est.notes ? `<div class="box"><h3>Scope Notes & Timeline</h3><p>${esc(est.notes)}</p></div>` : ''}
    ${est.terms ? `<div class="box"><h3>Terms & Conditions</h3><p>${esc(est.terms)}</p></div>` : ''}

    ${approveHtml}
  </div>

  <footer class="foot">
    <span>AMY Electric · C-10 #981578 · EVITP #4051604</span>
    <span>Questions? Call or text (818) 302-5614</span>
  </footer>
</main>

<script>
(function(){
  const form = document.getElementById('approveForm');
  if (!form) return;
  form.addEventListener('submit', async function(e){
    e.preventDefault();
    const btn = document.getElementById('approveBtn');
    const msg = document.getElementById('approveMsg');
    const name = document.getElementById('signerName').value.trim();
    if (!name) return;
    btn.disabled = true;
    msg.textContent = '';
    try {
      const res = await fetch('/quote/${esc(est.public_token)}/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not approve estimate');
      window.location.reload();
    } catch (err) {
      msg.textContent = err.message;
      btn.disabled = false;
    }
  });
})();
</script>
</body>
</html>`;
}
