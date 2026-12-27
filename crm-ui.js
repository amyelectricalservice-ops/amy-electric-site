/* AMY Electric — Lead Pipeline CRM UI (crm-ui.js).
 *
 * Served by handleAdminPage() at /admin. Zero external dependencies,
 * mobile-first (390px+), cookie-session authenticated via /api/admin/session.
 * No lead PII is ever embedded in the initial HTML shell.
 */

const CRM_CSS = `
:root{
  color-scheme:dark;
  --navy:#0b1628;--navy2:#122040;--navy3:#182b52;--gold:#f5a623;--gold-dim:rgba(245,166,35,.16);
  --ink:#f4f1eb;--muted:#98a6b8;--line:#22365d;--danger:#ff5c6c;--danger-dim:rgba(255,92,108,.16);
  --cyan:#3dd6f5;--cyan-dim:rgba(61,214,245,.15);--ok:#34d399;--ok-dim:rgba(52,211,153,.16);
  --warn:#fbbf24;--warn-dim:rgba(251,191,36,.16);--radius:10px;--shadow:0 12px 36px rgba(0,0,0,.45);
}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--navy);color:var(--ink);font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;overflow-x:hidden;-webkit-font-smoothing:antialiased}
a{color:var(--gold);text-decoration:none}a:hover{text-decoration:underline}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer}
.hidden{display:none!important}
.muted{color:var(--muted);font-size:13px}

/* Login screen */
.login-wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(circle at top,#162a52,var(--navy) 65%)}
.login-card{width:100%;max-width:400px;background:var(--navy2);border:1px solid var(--line);border-radius:14px;padding:28px 24px;box-shadow:var(--shadow)}
.login-brand{font-size:22px;font-weight:800;letter-spacing:.02em;margin:0 0 6px}.login-brand span{color:var(--gold)}
.login-sub{margin:0 0 22px;color:var(--muted);font-size:14px}
.field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px}
.field label{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:600}
.input,.select,.textarea{width:100%;min-height:44px;padding:10px 12px;border-radius:8px;border:1px solid var(--line);background:var(--navy);color:var(--ink);outline:none}
.input:focus,.select:focus,.textarea:focus{border-color:var(--gold);box-shadow:0 0 0 2px rgba(245,166,35,.22)}
.textarea{min-height:84px;resize:vertical}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 16px;border-radius:8px;border:1px solid var(--line);background:var(--navy3);color:var(--ink);font-weight:600;font-size:14px;white-space:nowrap;transition:background .15s,border-color .15s}
.btn:hover{border-color:var(--gold)}
.btn-primary{background:var(--gold);border-color:var(--gold);color:#0b1628}
.btn-primary:hover{background:#ffba42;border-color:#ffba42}
.btn-ghost{background:transparent;border-color:var(--line)}
.btn-sm{min-height:36px;padding:0 12px;font-size:13px}
.btn-block{width:100%;min-height:48px}
.err-box{background:var(--danger-dim);border:1px solid rgba(255,92,108,.4);color:#ffb3bb;padding:10px 12px;border-radius:8px;font-size:13px;margin-bottom:14px}

/* Top bar */
.topbar{position:sticky;top:0;z-index:20;background:rgba(18,32,64,.96);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px}
.brand h1{font-size:18px;margin:0;letter-spacing:.02em}.brand h1 span{color:var(--gold)}
.top-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:1;justify-content:flex-end}
.search-wrap{position:relative;flex:1;min-width:180px;max-width:320px}
.search-wrap input{padding-left:34px;min-height:40px;width:100%}
.search-icon{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none;font-size:14px}
.seg-toggle{display:inline-flex;background:var(--navy);border:1px solid var(--line);border-radius:8px;padding:2px}
.seg-toggle button{border:none;background:transparent;color:var(--muted);padding:7px 12px;border-radius:6px;font-size:13px;font-weight:600;min-height:36px}
.seg-toggle button.active{background:var(--gold);color:#0b1628}

/* Main container */
.main{max-width:1440px;margin:0 auto;padding:18px 20px 60px}

/* KPI Strip */
.kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:18px}
.kpi{background:var(--navy2);border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;text-align:left;transition:border-color .15s,transform .12s}
.kpi:hover{border-color:var(--gold);transform:translateY(-1px)}
.kpi.active{border-color:var(--gold);background:rgba(245,166,35,.08)}
.kpi b{display:block;font-size:26px;color:var(--gold);line-height:1.1;margin-bottom:4px}
.kpi span{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:600}

/* Filter bar */
.filters{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.status-tabs{display:flex;gap:6px;flex-wrap:wrap}
.tab{min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--line);background:var(--navy2);color:var(--muted);font-size:13px;font-weight:600;display:inline-flex;align-items:center;gap:6px}
.tab.active{background:var(--gold);border-color:var(--gold);color:#0b1628}
.tab .cnt{font-size:11px;opacity:.85}
.filter-selects{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.filter-selects .select{min-height:38px;padding:6px 10px;width:auto;font-size:13px}
.chk{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--muted);cursor:pointer;min-height:38px;padding:0 4px}

/* Pills & Badges */
.pill{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.03em;text-transform:capitalize;white-space:nowrap}
.score-hi{background:var(--gold-dim);color:var(--gold)}
.score-mid{background:var(--cyan-dim);color:var(--cyan)}
.score-lo{background:rgba(152,166,184,.16);color:var(--muted)}
.urg-emergency{background:var(--danger-dim);color:#ff8693}
.urg-same-day{background:var(--warn-dim);color:var(--warn)}
.urg-standard{background:var(--cyan-dim);color:var(--cyan)}
.urg-planning{background:rgba(152,166,184,.14);color:var(--muted)}
.seg-commercial{background:rgba(167,139,250,.18);color:#c4b5fd}
.seg-residential{background:rgba(152,166,184,.12);color:var(--muted)}
.src-website{background:var(--cyan-dim);color:var(--cyan)}
.src-email{background:var(--gold-dim);color:var(--gold)}
.source-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.source-tab{min-height:40px;padding:0 14px;border-radius:8px;border:1px solid var(--line);background:var(--navy2);color:var(--muted);font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:8px}
.source-tab:hover{border-color:var(--gold);color:var(--ink)}
.source-tab.active{background:var(--navy3);border-color:var(--gold);color:var(--ink);box-shadow:0 0 0 1px rgba(245,166,35,.35)}
.source-tab .cnt{background:var(--navy);color:var(--gold);padding:2px 8px;border-radius:999px;font-size:11px}
.photo-badge{background:rgba(52,211,153,.16);color:var(--ok);font-size:11px;padding:2px 7px;border-radius:999px;font-weight:700}
.overdue{color:#ff8693;font-weight:700}

/* Table view */
.table-wrap{background:var(--navy2);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:11px 12px;text-align:left;border-bottom:1px solid var(--line);vertical-align:middle}
th{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);background:#0f1b31;font-weight:700}
tbody tr{cursor:pointer;transition:background .12s}
tbody tr:hover{background:rgba(245,166,35,.06)}
tbody tr:last-child td{border-bottom:none}
.inline-status{min-height:34px;padding:4px 8px;border-radius:6px;border:1px solid var(--line);background:var(--navy);color:var(--ink);font-size:13px;width:100%;max-width:165px}
.step-mini{margin-top:5px;display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted)}
.step-bar{flex:1;height:5px;background:var(--navy);border-radius:999px;overflow:hidden;min-width:56px}
.step-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--gold),var(--ok));border-radius:999px}
.stepper{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px}
.step-btn{display:flex;align-items:center;gap:7px;min-height:38px;padding:6px 9px;border-radius:8px;border:1px solid var(--line);background:var(--navy2);color:var(--muted);font-size:12px;font-weight:600;text-align:left;transition:border-color .15s,background .15s}
.step-btn:hover{border-color:var(--gold);color:var(--ink)}
.step-btn .sn{width:20px;height:20px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;background:var(--navy);color:var(--muted);flex:none}
.step-btn.done{border-color:rgba(52,211,153,.4);background:rgba(52,211,153,.1);color:#a7f3d0}
.step-btn.done .sn{background:var(--ok);color:#0b1628}
.step-btn.active{border-color:var(--gold);background:var(--gold-dim);color:var(--gold);box-shadow:0 0 0 1px rgba(245,166,35,.35)}
.step-btn.active .sn{background:var(--gold);color:#0b1628}
.step-btn.lost{border-color:rgba(255,92,108,.45);background:var(--danger-dim);color:#ff8693}
.cell-title{font-weight:600;color:var(--ink)}
.cell-sub{font-size:12px;color:var(--muted);margin-top:2px;max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.empty-state{padding:42px 20px;text-align:center;color:var(--muted)}

/* Kanban board */
.board{display:flex;gap:10px;overflow-x:auto;padding-bottom:12px;align-items:flex-start}
.col{flex:0 0 215px;background:var(--navy2);border:1px solid var(--line);border-radius:var(--radius);min-height:260px;display:flex;flex-direction:column}
.col.drag-over{border-color:var(--gold);background:rgba(245,166,35,.07)}
.col-head{padding:12px 12px 10px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;font-weight:700;font-size:13px;text-transform:uppercase;letter-spacing:.06em}
.col-head .cnt{background:var(--navy);color:var(--gold);padding:2px 8px;border-radius:999px;font-size:12px}
.col-body{padding:10px;display:flex;flex-direction:column;gap:10px;flex:1;max-height:70vh;overflow-y:auto}
.kcard{background:var(--navy);border:1px solid var(--line);border-radius:8px;padding:12px;cursor:pointer;transition:border-color .15s,transform .1s}
.kcard:hover{border-color:var(--gold)}
.kcard.dragging{opacity:.45}
.kcard-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:6px}
.kcard-name{font-weight:700;font-size:14px;line-height:1.25}
.kcard-meta{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}
.kcard-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(34,54,93,.7);font-size:12px;color:var(--muted)}
.kcard-move{min-height:32px;padding:2px 6px;border-radius:6px;border:1px solid var(--line);background:var(--navy2);color:var(--ink);font-size:12px}

/* Drawer */
.drawer-backdrop{position:fixed;inset:0;background:rgba(5,10,20,.68);z-index:40;display:flex;justify-content:flex-end}
.drawer{width:100%;max-width:560px;height:100%;background:var(--navy2);border-left:1px solid var(--line);display:flex;flex-direction:column;box-shadow:var(--shadow);overflow:hidden}
.drawer-head{padding:16px 20px;border-bottom:1px solid var(--line);display:flex;align-items:flex-start;justify-content:space-between;gap:12px;background:#0f1b31}
.drawer-head h2{margin:0 0 6px;font-size:20px;line-height:1.2}
.drawer-badges{display:flex;flex-wrap:wrap;gap:6px}
.drawer-close{min-width:44px;min-height:44px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--ink);font-size:20px;line-height:1}
.drawer-body{flex:1;overflow-y:auto;padding:18px 20px 36px;display:flex;flex-direction:column;gap:18px}
.quick-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.qa-btn{min-height:48px;border-radius:8px;display:flex;align-items:center;justify-content:center;gap:6px;font-weight:700;font-size:14px;border:1px solid var(--line);background:var(--navy3);color:var(--ink);text-decoration:none}
.qa-btn:hover{border-color:var(--gold);text-decoration:none}
.qa-call{background:var(--gold);border-color:var(--gold);color:#0b1628}
.qa-call:hover{background:#ffba42;color:#0b1628}
.qa-disabled{opacity:.4;pointer-events:none}
.section{background:var(--navy);border:1px solid var(--line);border-radius:var(--radius);padding:14px}
.section h3{margin:0 0 10px;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.pipe-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.pipe-grid .full{grid-column:1/-1}
.kv-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;font-size:13px}
.kv-grid div b{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:600}
.msg-box{white-space:pre-wrap;font-size:14px;line-height:1.5;background:var(--navy2);padding:10px 12px;border-radius:8px;border:1px solid var(--line);margin-top:8px}
.reasons{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.reason-chip{font-size:11px;padding:3px 8px;border-radius:6px;background:var(--navy2);border:1px solid var(--line);color:var(--muted)}
.est-box{background:rgba(245,166,35,.08);border:1px solid rgba(245,166,35,.35);border-radius:8px;padding:10px 12px;margin-top:10px;font-size:13px}
.est-range{font-size:18px;font-weight:800;color:var(--gold)}

/* Photos */
.photo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px}
.photo-tile{background:var(--navy2);border:1px solid var(--line);border-radius:8px;overflow:hidden;display:flex;flex-direction:column}
.photo-tile img{width:100%;height:96px;object-fit:cover;display:block;cursor:zoom-in;background:#070e1c}
.photo-cap{padding:6px 8px;font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pdf-tile{padding:12px;display:flex;flex-direction:column;gap:8px;justify-content:space-between}

/* Notes & Timeline */
.note-form{display:flex;flex-direction:column;gap:8px;margin-bottom:14px}
.note-row{display:flex;gap:8px;align-items:center}
.timeline{display:flex;flex-direction:column;gap:10px}
.tl-item{padding:10px 12px;border-radius:8px;background:var(--navy2);border:1px solid var(--line);font-size:13px}
.tl-item.tl-note{border-left:3px solid var(--gold)}
.tl-head{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--muted);margin-bottom:4px}
.tl-body{white-space:pre-wrap;color:var(--ink)}

/* Lightbox */
.lightbox{position:fixed;inset:0;z-index:60;background:rgba(4,8,16,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px}
.lightbox img{max-width:95vw;max-height:82vh;border-radius:8px;box-shadow:var(--shadow)}
.lightbox-bar{margin-top:12px;display:flex;gap:12px;align-items:center}

/* Estimate Builder Modal */
.modal-backdrop{position:fixed;inset:0;z-index:55;background:rgba(5,10,20,.78);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto}
.modal{width:100%;max-width:760px;max-height:92vh;background:var(--navy2);border:1px solid var(--line);border-radius:12px;display:flex;flex-direction:column;box-shadow:var(--shadow);overflow:hidden}
.modal-head{padding:16px 20px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;background:#0f1b31}
.modal-head h2{margin:0;font-size:18px}
.modal-body{padding:18px 20px;overflow-y:auto;display:flex;flex-direction:column;gap:14px}
.est-item-row{background:var(--navy);border:1px solid var(--line);border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:8px;margin-bottom:8px}
.est-item-top{display:grid;grid-template-columns:1fr 74px 110px 38px;gap:8px;align-items:center}
.est-card{background:var(--navy2);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin-bottom:8px}
.est-card-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}
.est-card-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.est-summary{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;background:var(--navy);border:1px solid var(--gold);border-radius:8px;font-size:16px;font-weight:700}
.est-summary b{font-size:22px;color:var(--gold)}
@media (max-width:640px){
  .est-item-top{grid-template-columns:80px 1fr 44px}
  .est-item-top .est-desc{grid-column:1/-1}
}

/* Toast */
.toast{position:fixed;bottom:20px;right:20px;z-index:70;background:var(--navy3);border:1px solid var(--gold);color:var(--ink);padding:10px 16px;border-radius:8px;box-shadow:var(--shadow);font-size:14px;font-weight:600}

/* Responsive (390px mobile-first) */
@media (max-width:960px){
  .kpis{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media (max-width:768px){
  .topbar{padding:12px 14px;flex-direction:column;align-items:stretch;gap:10px}
  .top-controls{width:100%;justify-content:flex-start;flex:none}
  .search-wrap{max-width:none;min-width:100%;flex:1 1 100%;order:-1}
  .btn-sm,.seg-toggle button,.tab,.filter-selects .select{min-height:44px}
  .main{padding:14px 12px 50px}
  .kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .kpi{padding:12px}.kpi b{font-size:22px}
  .table-wrap{background:transparent;border:none}
  table,thead,tbody,tr,td{display:block;width:100%}
  thead{display:none}
  tbody tr{background:var(--navy2);border:1px solid var(--line);border-radius:var(--radius);padding:12px;margin-bottom:10px}
  td{padding:4px 0;border:none;display:flex;justify-content:space-between;align-items:center;gap:8px}
  td::before{content:attr(data-label);font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:600}
  td.col-primary{display:block;padding-bottom:6px;border-bottom:1px solid var(--line);margin-bottom:6px}
  td.col-primary::before{display:none}
  .drawer{max-width:100%}
  .pipe-grid,.kv-grid{grid-template-columns:1fr}
  .board{grid-template-columns:repeat(6,minmax(260px,82vw))}
}
`;

const CRM_JS = `
(function(){
  const JOB_STEPS = [
    { key: 'new', label: 'New Lead' },
    { key: 'contacted', label: 'Contacted' },
    { key: 'site-visit', label: 'Site Visit' },
    { key: 'quoted', label: 'Estimate Sent' },
    { key: 'approved', label: 'Approved' },
    { key: 'permit', label: 'Permit / Utility' },
    { key: 'scheduled', label: 'Scheduled' },
    { key: 'in-progress', label: 'In Progress' },
    { key: 'inspection', label: 'Inspection' },
    { key: 'invoiced', label: 'Invoiced' },
    { key: 'completed', label: 'Completed' },
  ];
  const STATUSES = [...JOB_STEPS.map((s) => s.key), 'lost'];
  const ALL_STATUSES = [...STATUSES, 'duplicate'];
  const STATUS_LABELS = Object.fromEntries([
    ...JOB_STEPS.map((s) => [s.key, s.label]),
    ['qualified', 'Site Visit'],
    ['won', 'Completed'],
    ['lost', 'Lost'],
    ['duplicate', 'Duplicate'],
  ]);
  function canonicalStatus(st) {
    if (st === 'won') return 'completed';
    if (st === 'qualified') return 'site-visit';
    return st || 'new';
  }
  function stepIndex(st) {
    const c = canonicalStatus(st);
    return JOB_STEPS.findIndex((s) => s.key === c);
  }
  function statusOptionsHtml(current) {
    const cur = canonicalStatus(current);
    return ALL_STATUSES.map((s) =>
      '<option value="' + s + '"' + (cur === s ? ' selected' : '') + '>' + esc(STATUS_LABELS[s] || s) + '</option>'
    ).join('');
  }
  const state = {
    view: 'table',
    leads: [],
    estimates: [],
    catalog: [],
    stats: null,
    filters: { source: '', status: '', segment: '', urgency: '', q: '', hideDuplicates: true },
    activeLeadId: null,
    activeDetail: null,
    dragLeadId: null,
    deepLinkHandled: false,
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    if (res.status === 401 && path !== '/api/admin/session') {
      showLogin();
      throw new Error('Unauthorized');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || ('HTTP ' + res.status));
    return data;
  }

  function showLogin(msg) {
    $('loginView').classList.remove('hidden');
    $('appView').classList.add('hidden');
    if (msg) {
      $('loginErr').textContent = msg;
      $('loginErr').classList.remove('hidden');
    } else {
      $('loginErr').classList.add('hidden');
    }
    setTimeout(() => { const inp = $('tokenInput'); if (inp) inp.focus(); }, 50);
  }

  function showApp() {
    $('loginView').classList.add('hidden');
    $('appView').classList.remove('hidden');
  }

  function scoreClass(s) {
    const n = Number(s) || 0;
    return n >= 70 ? 'score-hi' : n >= 45 ? 'score-mid' : 'score-lo';
  }

  function fmtWhen(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso.slice(0, 16);
    const diffMin = Math.round((Date.now() - d.getTime()) / 60000);
    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return diffMin + 'm ago';
    if (diffMin < 1440) return Math.round(diffMin / 60) + 'h ago';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function fmtFollowUp(iso) {
    if (!iso) return '<span class="muted">—</span>';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return esc(iso);
    const overdue = d.getTime() < Date.now();
    const txt = d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    return overdue ? '<span class="overdue">Overdue · ' + esc(txt) + '</span>' : esc(txt);
  }

  function toDatetimeLocal(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
      + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function cleanTel(phone) {
    const digits = String(phone || '').replace(/\\D/g, '');
    if (digits.length === 10) return '+1' + digits;
    if (digits.length >= 7) return '+' + digits;
    return '';
  }

  function renderKpis() {
    const t = (state.stats && state.stats.totals) || {};
    $('kpiTotal').textContent = Number(t.total) || 0;
    $('kpiEmergency').textContent = Number(t.emergency) || 0;
    $('kpiCommercial').textContent = Number(t.commercial) || 0;
    $('kpiScore').textContent = Math.round(Number(t.avg_score) || 0);
    $('kpiWon').textContent = Number(t.won) || 0;
    $('kpiCardEmergency').classList.toggle('active', state.filters.urgency === 'emergency');
    $('kpiCardCommercial').classList.toggle('active', state.filters.segment === 'commercial');
    $('kpiCardWon').classList.toggle('active', state.filters.status === 'won');
  }

  function leadChannel(l) {
    return String((l && l.source_page) || '').startsWith('email:') ? 'email' : 'website';
  }

  function sourceBadgeHtml(l) {
    const ch = leadChannel(l);
    return ch === 'email'
      ? '<span class="pill src-email">Email</span>'
      : '<span class="pill src-website">Website</span>';
  }

  function renderSourceTabs() {
    let web = 0;
    let email = 0;
    for (const l of state.leads) {
      if (state.filters.hideDuplicates && (l.status === 'duplicate' || l.duplicate_of)) continue;
      if (leadChannel(l) === 'email') email += 1;
      else web += 1;
    }
    const items = [
      { key: '', label: 'All Sources', count: web + email },
      { key: 'website', label: 'Website Leads', count: web },
      { key: 'email', label: 'Email Leads (info@)', count: email },
    ];
    $('sourceTabs').innerHTML = items.map((it) =>
      '<button type="button" class="source-tab' + (state.filters.source === it.key ? ' active' : '') + '" data-source="' + it.key + '">'
      + esc(it.label) + ' <span class="cnt">' + it.count + '</span></button>'
    ).join('');
    const csvLink = $('csvExportLink');
    if (csvLink) {
      csvLink.href = state.filters.source ? ('/api/admin/leads.csv?source=' + encodeURIComponent(state.filters.source)) : '/api/admin/leads.csv';
    }
  }

  function renderStatusTabs() {
    const scoped = state.leads.filter((l) => {
      if (state.filters.source && leadChannel(l) !== state.filters.source) return false;
      if (state.filters.hideDuplicates && !state.filters.status && (l.status === 'duplicate' || l.duplicate_of)) return false;
      return true;
    });
    const counts = { '': scoped.length };
    for (const s of STATUSES) counts[s] = 0;
    for (const l of scoped) {
      const c = canonicalStatus(l.status);
      if (counts[c] != null) counts[c] += 1;
    }
    const tabs = [{ key: '', label: 'All' }, ...STATUSES.map((s) => ({ key: s, label: STATUS_LABELS[s] || s }))];
    $('statusTabs').innerHTML = tabs.map((t) =>
      '<button type="button" class="tab' + (state.filters.status === t.key ? ' active' : '') + '" data-status="' + t.key + '">'
      + esc(t.label) + ' <span class="cnt">' + (counts[t.key] || 0) + '</span></button>'
    ).join('');
  }

  function filteredLeads() {
    return state.leads.filter((l) => {
      if (state.filters.source && leadChannel(l) !== state.filters.source) return false;
      if (state.filters.status && canonicalStatus(l.status) !== state.filters.status) return false;
      if (state.filters.segment && l.segment !== state.filters.segment) return false;
      if (state.filters.urgency && l.urgency !== state.filters.urgency) return false;
      if (state.filters.hideDuplicates && !state.filters.status && (l.status === 'duplicate' || l.duplicate_of)) return false;
      return true;
    });
  }

  function formatMessagePreview(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const idx = s.indexOf('{');
    if (idx >= 0 && idx < 40) {
      try {
        const obj = JSON.parse(s.slice(idx));
        if (obj && typeof obj === 'object') {
          const parts = [obj.service, obj.summary, obj.city, obj.range].filter(Boolean);
          if (parts.length) return parts.join(' · ');
        }
      } catch {}
    }
    return s;
  }

  function renderTable(list) {
    const wrap = $('tableView');
    if (!list.length) {
      wrap.innerHTML = '<div class="table-wrap"><div class="empty-state">No leads match the current filters.</div></div>';
      return;
    }
    const rows = list.map((l) => {
      const photos = Number(l.file_count) > 0 ? ' <span class="photo-badge">' + Number(l.file_count) + ' file' + (Number(l.file_count) > 1 ? 's' : '') + '</span>' : '';
      const opts = statusOptionsHtml(l.status);
      const sIdx = stepIndex(l.status);
      const pct = sIdx >= 0 ? Math.round(((sIdx + 1) / JOB_STEPS.length) * 100) : 0;
      const stepMeta = sIdx >= 0
        ? '<div class="step-mini"><span class="step-bar"><i style="width:' + pct + '%"></i></span><span>' + (sIdx + 1) + '/' + JOB_STEPS.length + '</span></div>'
        : '';
      const preview = formatMessagePreview(l.message);
      return '<tr data-id="' + esc(l.id) + '">'
        + '<td data-label="When">' + esc(fmtWhen(l.created_at)) + '</td>'
        + '<td class="col-primary"><div class="cell-title">' + esc(l.name || 'Unnamed') + '</div>'
        + '<div class="cell-sub">' + esc(l.phone || '—') + (l.city ? ' · ' + esc(l.city) : '') + '</div></td>'
        + '<td data-label="Project"><div>' + esc(serviceLabel(l.service)) + photos + '</div>'
        + '<div class="cell-sub" title="' + esc(preview) + '">' + esc(preview) + '</div></td>'
        + '<td data-label="Score"><span class="pill ' + scoreClass(l.score) + '">' + esc(l.score) + '</span></td>'
        + '<td data-label="Type"><span class="pill seg-' + esc(l.segment) + '">' + esc(l.segment) + '</span> '
        + '<span class="pill urg-' + esc(l.urgency) + '">' + esc(l.urgency) + '</span></td>'
        + '<td data-label="Status"><select class="inline-status" data-inline-status="' + esc(l.id) + '" aria-label="Pipeline status">' + opts + '</select>' + stepMeta + '</td>'
        + '<td data-label="Follow-up">' + fmtFollowUp(l.follow_up_at) + '</td>'
        + '<td data-label="Source">' + sourceBadgeHtml(l)
        + '<div class="cell-sub">' + esc(String(l.source_page || '/').replace(/^email:/, '').slice(0, 34)) + '</div></td>'
        + '</tr>';
    }).join('');
    wrap.innerHTML = '<div class="table-wrap"><table><thead><tr>'
      + '<th>When</th><th>Contact</th><th>Project</th><th>Score</th><th>Type</th><th>Status</th><th>Follow-up</th><th>Source</th>'
      + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function renderBoard(list) {
    const byStatus = {};
    for (const s of STATUSES) byStatus[s] = [];
    for (const l of list) {
      const c = canonicalStatus(l.status);
      if (byStatus[c]) byStatus[c].push(l);
    }
    $('boardView').innerHTML = '<div class="board">' + STATUSES.map((s) => {
      const items = byStatus[s];
      const cards = items.map((l) => {
        const photos = Number(l.file_count) > 0 ? '<span class="photo-badge">' + Number(l.file_count) + ' file' + (Number(l.file_count) > 1 ? 's' : '') + '</span>' : '';
        const opts = STATUSES.map((st) => '<option value="' + st + '"' + (st === canonicalStatus(l.status) ? ' selected' : '') + '>' + esc(STATUS_LABELS[st] || st) + '</option>').join('');
        return '<div class="kcard" draggable="true" data-id="' + esc(l.id) + '">'
          + '<div class="kcard-top"><div class="kcard-name">' + esc(l.name || 'Unnamed') + '</div>'
          + '<span class="pill ' + scoreClass(l.score) + '">' + esc(l.score) + '</span></div>'
          + '<div class="muted">' + esc(serviceLabel(l.service)) + (l.city ? ' · ' + esc(l.city) : '') + '</div>'
          + '<div class="kcard-meta">'
          + sourceBadgeHtml(l)
          + '<span class="pill urg-' + esc(l.urgency) + '">' + esc(l.urgency) + '</span>'
          + '<span class="pill seg-' + esc(l.segment) + '">' + esc(l.segment) + '</span>'
          + photos + '</div>'
          + '<div class="kcard-foot"><span>' + esc(fmtWhen(l.created_at)) + '</span>'
          + '<select class="kcard-move" data-inline-status="' + esc(l.id) + '" aria-label="Move stage">' + opts + '</select>'
          + '</div></div>';
      }).join('');
      return '<div class="col" data-col-status="' + s + '">'
        + '<div class="col-head"><span>' + esc(STATUS_LABELS[s] || s) + '</span><span class="cnt">' + items.length + '</span></div>'
        + '<div class="col-body">' + (cards || '<div class="muted" style="text-align:center;padding:18px 6px">No leads</div>') + '</div>'
        + '</div>';
    }).join('') + '</div>';
  }

  function renderEstimatesDb() {
    const wrap = $('estimatesView');
    const q = (state.filters.q || '').toLowerCase();
    const list = state.estimates.filter((e) => {
      if (!q) return true;
      return [e.estimate_num, e.client_name, e.client_email, e.client_address, e.project_title, e.status]
        .join(' ').toLowerCase().includes(q);
    });
    const head = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">'
      + '<div class="muted">' + list.length + ' estimate' + (list.length === 1 ? '' : 's') + ' in database</div>'
      + '<button type="button" id="btnNewStandaloneEst" class="btn btn-sm btn-primary">+ New Estimate</button></div>';
    if (!list.length) {
      wrap.innerHTML = head + '<div class="table-wrap"><div class="empty-state">No estimates yet. Click "+ New Estimate" or open any lead to build one.</div></div>';
      return;
    }
    const rows = list.map((est) => {
      const shareUrl = location.origin + '/quote/' + est.public_token;
      const total = '$' + ((Number(est.total_cents) || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const mailHref = est.client_email
        ? 'mailto:' + encodeURIComponent(est.client_email)
          + '?subject=' + encodeURIComponent('Your Estimate #' + est.estimate_num + ' from AMY Electric')
          + '&body=' + encodeURIComponent(formatJoistEmailBody(est))
        : '';
      return '<tr>'
        + '<td data-label="#"><strong>#' + esc(est.estimate_num) + '</strong><div class="cell-sub">' + esc(fmtWhen(est.created_at)) + '</div></td>'
        + '<td class="col-primary"><div class="cell-title">' + esc(est.client_name) + '</div>'
        + '<div class="cell-sub">' + esc(est.client_email || est.client_phone || '—') + (est.client_address ? ' · ' + esc(est.client_address) : '') + '</div></td>'
        + '<td data-label="Project">' + esc(est.project_title) + '</td>'
        + '<td data-label="Total"><strong>' + esc(total) + '</strong></td>'
        + '<td data-label="Status"><span class="pill ' + (est.status === 'approved' ? 'score-hi' : 'score-mid') + '">' + esc(est.status) + '</span></td>'
        + '<td data-label="Actions"><div style="display:flex;gap:6px;flex-wrap:wrap">'
        + '<button type="button" class="btn btn-sm" data-edit-est="' + esc(est.id) + '">Edit</button>'
        + '<a class="btn btn-sm btn-primary" target="_blank" rel="noopener" href="' + esc(shareUrl) + '">View / PDF</a>'
        + (mailHref ? '<a class="btn btn-sm" href="' + esc(mailHref) + '">Email</a>' : '')
        + '<button type="button" class="btn btn-sm btn-ghost" data-copy-link="' + esc(shareUrl) + '">Copy Link</button>'
        + '<button type="button" class="btn btn-sm btn-ghost" style="color:#ff8693" data-del-est="' + esc(est.id) + '">Delete</button>'
        + '</div></td></tr>';
    }).join('');
    wrap.innerHTML = head + '<div class="table-wrap"><table><thead><tr>'
      + '<th>Estimate</th><th>Client</th><th>Project</th><th>Total</th><th>Status</th><th>Actions</th>'
      + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function render() {
    renderKpis();
    renderSourceTabs();
    renderStatusTabs();
    const list = filteredLeads();
    $('tableView').classList.toggle('hidden', state.view !== 'table');
    $('boardView').classList.toggle('hidden', state.view !== 'board');
    $('estimatesView').classList.toggle('hidden', state.view !== 'estimates');
    const isEstView = state.view === 'estimates';
    document.querySelector('.kpis').classList.toggle('hidden', isEstView);
    $('sourceTabs').classList.toggle('hidden', isEstView);
    document.querySelector('.filters').classList.toggle('hidden', isEstView);
    $('btnViewTable').classList.toggle('active', state.view === 'table');
    $('btnViewBoard').classList.toggle('active', state.view === 'board');
    $('btnViewEstimates').classList.toggle('active', state.view === 'estimates');
    if (state.view === 'table') renderTable(list);
    else if (state.view === 'board') renderBoard(list);
    else renderEstimatesDb();
  }

  async function loadData() {
    const qs = new URLSearchParams({ limit: '200' });
    if (state.filters.q) qs.set('q', state.filters.q);
    if (state.filters.hideDuplicates) qs.set('include_duplicates', '0');
    const [statsRes, leadsRes, estRes, catRes] = await Promise.all([
      api('/api/admin/stats?days=30'),
      api('/api/admin/leads?' + qs.toString()),
      api('/api/admin/estimates').catch(() => ({ estimates: [] })),
      api('/api/admin/estimate-catalog').catch(() => ({ items: [] })),
    ]);
    state.stats = statsRes.stats || null;
    state.leads = leadsRes.leads || [];
    state.estimates = estRes.estimates || [];
    state.catalog = catRes.items || [];
    render();
    if (!state.deepLinkHandled) {
      state.deepLinkHandled = true;
      const params = new URLSearchParams(location.search);
      const editEstId = params.get('edit_est');
      const leadId = params.get('lead');
      if (editEstId) {
        history.replaceState({}, '', '/admin');
        if (leadId) await openDrawer(leadId);
        const found = state.estimates.find((x) => x.id === editEstId);
        if (found) openEstModal(found);
      } else if (leadId) {
        history.replaceState({}, '', '/admin');
        await openDrawer(leadId);
      }
    }
  }

  async function updateLeadStatus(id, newStatus) {
    const lead = state.leads.find((x) => x.id === id);
    if (!lead || lead.status === newStatus) return;
    const prev = lead.status;
    lead.status = newStatus;
    render();
    try {
      await api('/api/admin/lead/' + encodeURIComponent(id), {
        method: 'POST',
        body: JSON.stringify({ status: newStatus }),
      });
      toast('Moved to ' + newStatus);
      if (state.activeLeadId === id) openDrawer(id);
    } catch (err) {
      lead.status = prev;
      render();
      toast('Update failed: ' + err.message);
    }
  }

  function renderEstimateBlock(raw) {
    if (!raw) return '';
    let est = null;
    try { est = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { est = null; }
    if (!est || typeof est !== 'object') return '<div class="est-box">' + esc(String(raw)) + '</div>';
    const lo = est.low ?? est.rangeLow ?? est.min;
    const hi = est.high ?? est.rangeHigh ?? est.max;
    const range = (lo != null && hi != null)
      ? '$' + Number(lo).toLocaleString('en-US') + ' – $' + Number(hi).toLocaleString('en-US')
      : (est.summary || est.range || '');
    const details = Object.entries(est)
      .filter(([k]) => !['low','high','rangeLow','rangeHigh','min','max'].includes(k))
      .slice(0, 6)
      .map(([k, v]) => '<div><b>' + esc(k) + ':</b> ' + esc(typeof v === 'object' ? JSON.stringify(v) : String(v)) + '</div>')
      .join('');
    return '<div class="est-box">'
      + (range ? '<div class="est-range">' + esc(range) + '</div>' : '')
      + details + '</div>';
  }

  function renderDrawer() {
    const d = state.activeDetail;
    if (!d || !d.lead) return;
    const l = d.lead;
    const tel = cleanTel(l.phone);
    let reasons = [];
    try { reasons = JSON.parse(l.score_reasons || '[]'); } catch { reasons = []; }
    const statusOpts = statusOptionsHtml(l.status);
    const curStepIdx = stepIndex(l.status);
    const stepperHtml = '<div class="stepper">' + JOB_STEPS.map((st, idx) => {
      const isDone = curStepIdx >= 0 && idx < curStepIdx;
      const isActive = idx === curStepIdx;
      const cls = isActive ? ' active' : isDone ? ' done' : '';
      return '<button type="button" class="step-btn' + cls + '" data-step-status="' + st.key + '">'
        + '<span class="sn">' + (isDone ? '&#10003;' : (idx + 1)) + '</span>'
        + '<span>' + esc(st.label) + '</span></button>';
    }).join('')
      + '<button type="button" class="step-btn' + (l.status === 'lost' ? ' lost' : '') + '" data-step-status="lost">'
      + '<span class="sn">&times;</span><span>Lost</span></button>'
      + '</div>';

    const filesHtml = (d.files && d.files.length)
      ? '<div class="photo-grid">' + d.files.map((f) => {
          const inlineUrl = '/api/admin/file/' + encodeURIComponent(f.id) + '?inline=1';
          const dlUrl = '/api/admin/file/' + encodeURIComponent(f.id);
          if ((f.content_type || '').startsWith('image/')) {
            return '<div class="photo-tile">'
              + '<img src="' + inlineUrl + '" alt="' + esc(f.filename) + '" data-lightbox="' + inlineUrl + '" data-dl="' + dlUrl + '" data-name="' + esc(f.filename) + '">'
              + '<div class="photo-cap" title="' + esc(f.filename) + '">' + esc(f.filename) + '</div></div>';
          }
          return '<div class="photo-tile pdf-tile"><div style="font-weight:700;font-size:13px">PDF</div>'
            + '<div class="photo-cap" title="' + esc(f.filename) + '">' + esc(f.filename) + '</div>'
            + '<div style="display:flex;gap:6px"><a class="btn btn-sm" target="_blank" rel="noopener" href="' + inlineUrl + '">View</a>'
            + '<a class="btn btn-sm btn-ghost" href="' + dlUrl + '">Save</a></div></div>';
        }).join('') + '</div>'
      : '<div class="muted">No files uploaded for this lead.</div>';

    const eventsHtml = (d.events && d.events.length)
      ? '<div class="timeline">' + d.events.map((ev) => {
          let body = ev.label || ev.event;
          if (ev.event === 'crm_note') {
            try {
              const m = JSON.parse(ev.meta || '{}');
              if (m.note) body = m.note;
            } catch {}
          }
          return '<div class="tl-item' + (ev.event === 'crm_note' ? ' tl-note' : '') + '">'
            + '<div class="tl-head"><span>' + esc(ev.event === 'crm_note' ? 'Note · ' + (ev.label || 'Admin') : ev.event) + '</span>'
            + '<span>' + esc(fmtWhen(ev.created_at)) + '</span></div>'
            + '<div class="tl-body">' + esc(body) + '</div></div>';
        }).join('') + '</div>'
      : '<div class="muted">No activity recorded yet.</div>';

    const estimatesHtml = (d.estimates && d.estimates.length)
      ? d.estimates.map((est) => {
          const shareUrl = location.origin + '/quote/' + est.public_token;
          const total = '$' + ((Number(est.total_cents) || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          const mailHref = est.client_email
            ? 'mailto:' + encodeURIComponent(est.client_email)
              + '?subject=' + encodeURIComponent('Your Estimate #' + est.estimate_num + ' from AMY Electric')
              + '&body=' + encodeURIComponent(formatJoistEmailBody(est))
            : '';
          return '<div class="est-card">'
            + '<div class="est-card-top"><strong>Estimate #' + esc(est.estimate_num) + ' · ' + esc(total) + '</strong>'
            + '<span class="pill ' + (est.status === 'approved' ? 'score-hi' : 'score-mid') + '">' + esc(est.status) + '</span></div>'
            + '<div class="muted">' + esc(est.project_title) + '</div>'
            + '<div class="est-card-actions">'
            + '<button type="button" class="btn btn-sm" data-edit-est="' + esc(est.id) + '">Edit</button>'
            + '<a class="btn btn-sm btn-primary" target="_blank" rel="noopener" href="' + esc(shareUrl) + '">Client View / PDF</a>'
            + (mailHref ? '<a class="btn btn-sm" href="' + esc(mailHref) + '">Email Client</a>' : '')
            + '<button type="button" class="btn btn-sm btn-ghost" data-copy-link="' + esc(shareUrl) + '">Copy Link</button>'
            + '<button type="button" class="btn btn-sm btn-ghost" data-copy-email="' + esc(est.id) + '">Copy Email</button>'
            + '<button type="button" class="btn btn-sm btn-ghost" style="color:#ff8693" data-del-est="' + esc(est.id) + '">Delete</button>'
            + '</div></div>';
        }).join('')
      : '<div class="muted">No formal estimates created yet.</div>';

    $('drawerTitle').textContent = l.name || 'Unnamed Lead';
    $('drawerBadges').innerHTML = '<span class="pill ' + scoreClass(l.score) + '">Score ' + esc(l.score) + '</span>'
      + '<span class="pill seg-' + esc(l.segment) + '">' + esc(l.segment) + '</span>'
      + '<span class="pill urg-' + esc(l.urgency) + '">' + esc(l.urgency) + '</span>';

    $('drawerBody').innerHTML = ''
      + '<div class="quick-actions">'
      + '<a class="qa-btn qa-call' + (tel ? '' : ' qa-disabled') + '" href="' + (tel ? 'tel:' + esc(tel) : '#') + '">Call</a>'
      + '<a class="qa-btn' + (tel ? '' : ' qa-disabled') + '" href="' + (tel ? 'sms:' + esc(tel) : '#') + '">Text</a>'
      + '<a class="qa-btn' + (l.email ? '' : ' qa-disabled') + '" href="' + (l.email ? 'mailto:' + esc(l.email) : '#') + '">Email</a>'
      + '</div>'
      + '<div class="section"><h3>Job Workflow Steps'
      + (curStepIdx >= 0 ? ' (Step ' + (curStepIdx + 1) + ' of ' + JOB_STEPS.length + ' · ' + esc(JOB_STEPS[curStepIdx].label) + ')' : ' (' + esc(STATUS_LABELS[l.status] || l.status) + ')')
      + '</h3>' + stepperHtml + '</div>'
      + '<div class="section"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">'
      + '<h3 style="margin:0">Joist-Style Estimates</h3>'
      + '<button type="button" id="btnBuildEst" class="btn btn-sm btn-primary">+ Build Estimate</button></div>'
      + estimatesHtml + '</div>'
      + '<div class="section"><h3>Pipeline</h3>'
      + '<form id="pipeForm" class="pipe-grid">'
      + '<div class="field"><label for="dStatus">Status</label><select id="dStatus" class="select">' + statusOpts + '</select></div>'
      + '<div class="field"><label for="dOwner">Owner</label><input id="dOwner" class="input" value="' + esc(l.owner || '') + '" placeholder="e.g. Amram"></div>'
      + '<div class="field full"><label for="dFollow">Follow-up Due</label><input id="dFollow" type="datetime-local" class="input" value="' + esc(toDatetimeLocal(l.follow_up_at)) + '"></div>'
      + '<div class="full"><button type="submit" class="btn btn-primary btn-block">Save Pipeline Changes</button></div>'
      + '</form></div>'
      + '<div class="section"><h3>Contact & Project Details</h3>'
      + '<form id="contactForm" class="pipe-grid">'
      + '<div class="field"><label for="cName">Name</label><input id="cName" class="input" required value="' + esc(l.name || '') + '"></div>'
      + '<div class="field"><label for="cPhone">Phone</label><input id="cPhone" class="input" value="' + esc(l.phone || '') + '" placeholder="(818) 555-0100"></div>'
      + '<div class="field"><label for="cEmail">Email</label><input id="cEmail" type="email" class="input" value="' + esc(l.email || '') + '"></div>'
      + '<div class="field"><label for="cCity">City / Property Address</label><input id="cCity" class="input" value="' + esc(l.city || '') + '" placeholder="Address or City"></div>'
      + '<div class="field"><label for="cService">Service</label><input id="cService" class="input" value="' + esc(l.service || '') + '"></div>'
      + '<div class="field"><label for="cSegment">Segment</label><select id="cSegment" class="select">'
      + '<option value="residential"' + (l.segment === 'residential' ? ' selected' : '') + '>Residential</option>'
      + '<option value="commercial"' + (l.segment === 'commercial' ? ' selected' : '') + '>Commercial</option></select></div>'
      + '<div class="field"><label for="cUrgency">Urgency</label><select id="cUrgency" class="select">'
      + ['emergency','same-day','standard','planning'].map((u) => '<option value="' + u + '"' + (l.urgency === u ? ' selected' : '') + '>' + u + '</option>').join('')
      + '</select></div>'
      + '<div class="field"><label>Submitted</label><div class="input" style="display:flex;align-items:center;opacity:.8">' + esc((l.created_at || '').slice(0, 16).replace('T', ' ')) + '</div></div>'
      + '<div class="field full"><label for="cMessage">Project Details / Scope Notes</label><textarea id="cMessage" class="textarea">' + esc(l.message || '') + '</textarea></div>'
      + '<div class="full"><button type="submit" class="btn btn-block">Save Contact Info</button></div>'
      + '</form>'
      + (reasons.length ? '<div class="reasons">' + reasons.map((r) => '<span class="reason-chip">' + esc(r) + '</span>').join('') + '</div>' : '')
      + renderEstimateBlock(l.estimate_json)
      + '</div>'
      + '<div class="section"><h3>Uploaded Photos & Plans (' + (d.files ? d.files.length : 0) + ')</h3>' + filesHtml + '</div>'
      + '<div class="section"><h3>Notes & Activity</h3>'
      + '<form id="noteForm" class="note-form">'
      + '<textarea id="noteText" class="textarea" placeholder="Add call outcome, panel size, quote details..."></textarea>'
      + '<div class="note-row"><input id="noteAuthor" class="input" style="max-width:160px" placeholder="Your name" value="Amram">'
      + '<button type="submit" class="btn btn-primary" style="flex:1">Add Note</button></div>'
      + '</form>' + eventsHtml + '</div>'
      + '<div class="section"><h3>Attribution & CRM Sync</h3>'
      + '<div class="kv-grid">'
      + '<div><b>Source Page</b>' + esc(l.source_page || '—') + '</div>'
      + '<div><b>UTM Source / Medium</b>' + esc([l.utm_source, l.utm_medium].filter(Boolean).join(' / ') || '—') + '</div>'
      + '<div><b>Campaign</b>' + esc(l.utm_campaign || '—') + '</div>'
      + '<div><b>Click ID</b>' + esc(l.gclid || l.fbclid || '—') + '</div>'
      + '<div><b>CRM Sync</b>' + esc((l.crm_provider || 'none') + ' · ' + (l.crm_status || 'pending')) + '</div>'
      + '<div><b>Lead ID</b>' + esc(l.id) + '</div>'
      + '</div></div>';
  }

  async function openDrawer(id) {
    state.activeLeadId = id;
    $('drawerBackdrop').classList.remove('hidden');
    $('drawerTitle').textContent = 'Loading...';
    $('drawerBadges').innerHTML = '';
    $('drawerBody').innerHTML = '<div class="empty-state">Loading lead details...</div>';
    try {
      const data = await api('/api/admin/lead/' + encodeURIComponent(id));
      state.activeDetail = data;
      renderDrawer();
    } catch (err) {
      $('drawerBody').innerHTML = '<div class="err-box">' + esc(err.message) + '</div>';
    }
  }

  function closeDrawer() {
    state.activeLeadId = null;
    state.activeDetail = null;
    $('drawerBackdrop').classList.add('hidden');
  }

  /* ---- Joist-Style Estimate Builder ---- */
  let estDraft = { id: null, items: [] };
  const SERVICE_TITLES = {
    'panel-upgrade': 'Electrical Panel Upgrade',
    'ev-charger': 'EV Charger Installation',
    'tesla-charger': 'Tesla Wall Connector Installation',
    'ev-tesla-wall': 'Tesla Wall Connector Installation',
    'rewiring': 'Whole-Home Rewiring',
    'commercial': 'Commercial Electrical Installation',
    'lighting': 'Lighting Installation',
    'outlet-switch': 'Outlet & Switch Installation',
    'electrical-repair': 'Electrical Troubleshooting & Repair',
    'dedicated-circuit': 'Dedicated Circuit Installation',
    'generator': 'Backup Generator Installation',
    'safety-inspection': 'Electrical Safety Inspection',
  };
  function serviceLabel(slug) {
    const key = String(slug || '').trim().toLowerCase();
    return SERVICE_TITLES[key] || (key ? key.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Electrical Service');
  }

  function defaultItemsForLead(l) {
    const svc = String((l && l.service) || '').toLowerCase();
    const msg = String((l && l.message) || '').toLowerCase();
    if (svc.includes('panel') || /zinsco|fpe|federal pacific|panel/.test(msg)) {
      return [
        { description: 'Electrical Panel Replacement (UL-Listed Copper Bus)', detail: 'Remove existing panel, furnish & install new UL-listed breaker panel with new circuit breakers, grounding verification, circuit directory labeling, and testing.', qty: 1, unit_price: 2250 },
        { description: 'LADBS Permit, City Inspection & Insurance Documentation', detail: 'Pull electrical permit, schedule city inspection, and provide before/after photos + signed permit card for insurance compliance.', qty: 1, unit_price: 450 },
        { description: 'Utility / HOA Shutoff Coordination & COI', detail: 'Coordinate power shutoff window with utility or building management and provide Certificate of Insurance if required.', qty: 1, unit_price: 150 },
      ];
    }
    if (svc.includes('ev') || svc.includes('tesla')) {
      return [
        { description: 'Level 2 EV Charger Circuit & Installation', detail: 'Furnish & install dedicated 240V EV charging circuit from panel to garage location, mount customer-supplied charger / NEMA 14-50 receptacle, and test.', qty: 1, unit_price: 850 },
        { description: 'Electrical Permit & Inspection', detail: 'File electrical permit and coordinate final city inspection.', qty: 1, unit_price: 250 },
      ];
    }
    return [
      { description: 'Electrical Service & Installation', detail: 'Scope per site walk-through and NEC / California Electrical Code compliance.', qty: 1, unit_price: 450 },
    ];
  }

  function renderEstItems() {
    const box = $('estItemsBox');
    box.innerHTML = estDraft.items.map((it, idx) =>
      '<div class="est-item-row" data-idx="' + idx + '">'
      + '<div class="est-item-top">'
      + '<input type="text" class="input est-desc" value="' + esc(it.description) + '" placeholder="Line item title">'
      + '<input type="number" step="1" min="1" class="input est-qty" value="' + esc(it.qty) + '" placeholder="Qty">'
      + '<input type="number" step="0.01" min="0" class="input est-rate" value="' + esc(it.unit_price) + '" placeholder="Rate $">'
      + '<button type="button" class="btn btn-sm btn-ghost est-del" data-del-idx="' + idx + '" aria-label="Remove item">&times;</button>'
      + '</div>'
      + '<textarea class="textarea est-det" style="min-height:54px" placeholder="Scope details (materials, permits, inclusions...)">' + esc(it.detail || '') + '</textarea>'
      + '<div style="display:flex;justify-content:flex-end"><button type="button" class="btn btn-sm btn-ghost" data-save-cat="' + idx + '">&#9733; Save to Catalog DB</button></div>'
      + '</div>'
    ).join('');
    recalcEstTotal();
  }

  function renderCatalogPicker() {
    const sel = $('estCatalogPicker');
    if (!sel) return;
    sel.innerHTML = '<option value="">+ Quick-add from Price Catalog (' + state.catalog.length + ' items)...</option>'
      + state.catalog.map((c) =>
        '<option value="' + esc(c.id) + '">' + esc(c.description) + ' ($' + Number(c.unit_price || 0).toLocaleString('en-US') + ')</option>'
      ).join('');
  }

  function syncEstItemsFromDom() {
    const rows = document.querySelectorAll('#estItemsBox .est-item-row');
    estDraft.items = [...rows].map((row) => ({
      description: row.querySelector('.est-desc').value,
      detail: row.querySelector('.est-det').value,
      qty: Number(row.querySelector('.est-qty').value) || 1,
      unit_price: Number(row.querySelector('.est-rate').value) || 0,
    }));
  }

  function recalcEstTotal() {
    syncEstItemsFromDom();
    const sub = estDraft.items.reduce((s, it) => s + (it.qty * it.unit_price), 0);
    const taxRate = Number($('estTax').value) || 0;
    const total = sub + (sub * taxRate / 100);
    $('estTotalDisplay').textContent = '$' + total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function openEstModal(existingEst) {
    const l = (state.activeDetail && state.activeDetail.lead) || {};
    estDraft.id = existingEst ? existingEst.id : null;
    estDraft.leadId = existingEst ? (existingEst.lead_id || null) : (state.activeLeadId || null);
    renderCatalogPicker();
    $('estModalTitle').textContent = existingEst ? ('Edit Estimate #' + existingEst.estimate_num) : 'New Joist-Style Estimate';
    $('estClientName').value = existingEst ? existingEst.client_name : (l.name || '');
    $('estClientEmail').value = existingEst ? (existingEst.client_email || '') : (l.email || '');
    $('estClientPhone').value = existingEst ? (existingEst.client_phone || '') : (l.phone || '');
    $('estClientAddress').value = existingEst ? (existingEst.client_address || '') : (l.city || '');
    $('estProjectTitle').value = existingEst ? existingEst.project_title : (serviceLabel(l.service) + ' — ' + (l.city || 'Los Angeles'));
    $('estStatus').value = existingEst ? existingEst.status : 'sent';
    $('estExpires').value = existingEst && existingEst.expires_at
      ? existingEst.expires_at.slice(0, 10)
      : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    $('estTax').value = existingEst ? (existingEst.tax_rate || 0) : 0;
    $('estDeposit').value = existingEst ? ((Number(existingEst.deposit_cents) || 0) / 100) : 0;
    $('estNotes').value = existingEst
      ? (existingEst.notes || '')
      : 'Estimated power outage: 4–6 hours on day of installation. All work performed by licensed C-10 electricians (AMY Electric, CA C-10 #981578).';
    $('estTerms').value = existingEst
      ? (existingEst.terms || '')
      : 'Estimate valid for 30 days. Drywall/stucco painting excluded unless itemized above. 1-year workmanship warranty. Per CA B&P Code 7159, down payment shall not exceed 10% of contract price or $1,000, whichever is less.';
    if (existingEst) {
      try { estDraft.items = JSON.parse(existingEst.items_json || '[]'); } catch { estDraft.items = []; }
    } else {
      estDraft.items = defaultItemsForLead(l);
    }
    renderEstItems();
    $('estModalBackdrop').classList.remove('hidden');
    $('estForm').scrollTop = 0;
  }

  function closeEstModal() {
    $('estModalBackdrop').classList.add('hidden');
  }

  function formatJoistEmailBody(est) {
    const link = location.origin + '/quote/' + est.public_token;
    const total = '$' + ((Number(est.total_cents) || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return 'Hi ' + (est.client_name || 'there') + ',\\n\\n'
      + 'We are excited about the possibility of working with you on ' + (est.project_title || 'your electrical project') + '.\\n\\n'
      + 'You can review, print, or approve your itemized Estimate on a secure webpage by following the link below:\\n\\n'
      + 'Review Estimate #' + est.estimate_num + ':\\n' + link + '\\n\\n'
      + 'Estimate Total: ' + total + '\\n\\n'
      + 'If you have any questions, reply to this email or call/text (818) 302-5614.\\n\\n'
      + 'Thank you,\\nAmram Edry\\nAMY Electric · CA C-10 #981578 · EVITP #4051604\\n(818) 302-5614 · amyelectric.com';
  }

  function formatJoistEmail(est) {
    return 'Subject: Your Estimate #' + est.estimate_num + ' from AMY Electric\\n\\n' + formatJoistEmailBody(est);
  }

  // Event bindings
  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const token = $('tokenInput').value.trim();
    if (!token) return;
    $('loginBtn').disabled = true;
    $('loginErr').classList.add('hidden');
    try {
      await api('/api/admin/session', { method: 'POST', body: JSON.stringify({ token }) });
      $('tokenInput').value = '';
      showApp();
      await loadData();
    } catch (err) {
      showLogin(err.message || 'Sign-in failed');
    } finally {
      $('loginBtn').disabled = false;
    }
  });

  $('btnLogout').addEventListener('click', async () => {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch {}
    closeDrawer();
    showLogin();
  });

  $('btnRefresh').addEventListener('click', () => loadData().then(() => toast('Refreshed')).catch((e) => toast(e.message)));
  $('btnViewTable').addEventListener('click', () => { state.view = 'table'; render(); });
  $('btnViewBoard').addEventListener('click', () => { state.view = 'board'; render(); });
  $('btnViewEstimates').addEventListener('click', () => { state.view = 'estimates'; render(); });

  let searchTimer = null;
  $('searchInput').addEventListener('input', (e) => {
    state.filters.q = e.target.value.trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadData().catch(() => {}), 250);
  });

  $('segFilter').addEventListener('change', (e) => { state.filters.segment = e.target.value; render(); });
  $('urgFilter').addEventListener('change', (e) => { state.filters.urgency = e.target.value; render(); });
  $('hideDupes').addEventListener('change', (e) => { state.filters.hideDuplicates = e.target.checked; loadData().catch(() => {}); });

  $('sourceTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-source]');
    if (!btn) return;
    state.filters.source = btn.getAttribute('data-source') || '';
    render();
  });

  $('statusTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-status]');
    if (!btn) return;
    state.filters.status = btn.getAttribute('data-status') || '';
    render();
  });

  $('kpiCardTotal').addEventListener('click', () => {
    state.filters.status = ''; state.filters.segment = ''; state.filters.urgency = '';
    $('segFilter').value = ''; $('urgFilter').value = '';
    render();
  });
  $('kpiCardEmergency').addEventListener('click', () => {
    state.filters.urgency = state.filters.urgency === 'emergency' ? '' : 'emergency';
    $('urgFilter').value = state.filters.urgency;
    render();
  });
  $('kpiCardCommercial').addEventListener('click', () => {
    state.filters.segment = state.filters.segment === 'commercial' ? '' : 'commercial';
    $('segFilter').value = state.filters.segment;
    render();
  });
  $('kpiCardWon').addEventListener('click', () => {
    state.filters.status = state.filters.status === 'approved' ? '' : 'approved';
    render();
  });

  document.addEventListener('change', (e) => {
    const sel = e.target.closest('select[data-inline-status]');
    if (!sel) return;
    e.stopPropagation();
    updateLeadStatus(sel.getAttribute('data-inline-status'), sel.value);
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('select[data-inline-status]')) return;
    const row = e.target.closest('tr[data-id], .kcard[data-id]');
    if (row) {
      openDrawer(row.getAttribute('data-id'));
      return;
    }
    const lbImg = e.target.closest('img[data-lightbox]');
    if (lbImg) {
      $('lightboxImg').src = lbImg.getAttribute('data-lightbox');
      $('lightboxName').textContent = lbImg.getAttribute('data-name') || '';
      $('lightboxDl').href = lbImg.getAttribute('data-dl') || '#';
      $('lightbox').classList.remove('hidden');
      return;
    }
    const stepBtn = e.target.closest('button[data-step-status]');
    if (stepBtn && state.activeLeadId) {
      updateLeadStatus(state.activeLeadId, stepBtn.getAttribute('data-step-status'));
      return;
    }
    if (e.target.id === 'btnBuildEst') {
      openEstModal(null);
      return;
    }
    if (e.target.id === 'btnNewStandaloneEst') {
      state.activeLeadId = null;
      state.activeDetail = null;
      openEstModal(null);
      return;
    }
    const editEstBtn = e.target.closest('button[data-edit-est]');
    if (editEstBtn) {
      const estId = editEstBtn.getAttribute('data-edit-est');
      const found = ((state.activeDetail && state.activeDetail.estimates) || []).find((x) => x.id === estId)
        || state.estimates.find((x) => x.id === estId);
      if (found) openEstModal(found);
      return;
    }
    const copyLinkBtn = e.target.closest('button[data-copy-link]');
    if (copyLinkBtn) {
      navigator.clipboard.writeText(copyLinkBtn.getAttribute('data-copy-link')).then(() => toast('Share link copied'));
      return;
    }
    const copyEmailBtn = e.target.closest('button[data-copy-email]');
    if (copyEmailBtn) {
      const estId = copyEmailBtn.getAttribute('data-copy-email');
      const found = ((state.activeDetail && state.activeDetail.estimates) || []).find((x) => x.id === estId)
        || state.estimates.find((x) => x.id === estId);
      if (found) navigator.clipboard.writeText(formatJoistEmail(found)).then(() => toast('Joist email copied to clipboard'));
      return;
    }
    const delEstBtn = e.target.closest('button[data-del-est]');
    if (delEstBtn) {
      const estId = delEstBtn.getAttribute('data-del-est');
      if (!confirm('Delete this estimate? This cannot be undone.')) return;
      api('/api/admin/estimates/' + encodeURIComponent(estId), { method: 'DELETE' })
        .then(async () => {
          toast('Estimate deleted');
          if (state.activeLeadId) await openDrawer(state.activeLeadId);
          await loadData();
        })
        .catch((err) => toast('Delete failed: ' + err.message));
      return;
    }
    const saveCatBtn = e.target.closest('button[data-save-cat]');
    if (saveCatBtn) {
      syncEstItemsFromDom();
      const it = estDraft.items[Number(saveCatBtn.getAttribute('data-save-cat'))];
      if (!it || !it.description.trim()) { toast('Enter a line item title first'); return; }
      api('/api/admin/estimate-catalog', {
        method: 'POST',
        body: JSON.stringify({ description: it.description, detail: it.detail, unit_price: it.unit_price, category: 'custom' }),
      }).then((res) => {
        if (res.item) state.catalog.push(res.item);
        renderCatalogPicker();
        toast('Saved to Price Catalog DB');
      }).catch((err) => toast('Catalog error: ' + err.message));
      return;
    }
    const delIdxBtn = e.target.closest('button[data-del-idx]');
    if (delIdxBtn) {
      syncEstItemsFromDom();
      estDraft.items.splice(Number(delIdxBtn.getAttribute('data-del-idx')), 1);
      renderEstItems();
    }
  });

  $('btnAddEstItem').addEventListener('click', () => {
    syncEstItemsFromDom();
    estDraft.items.push({ description: '', detail: '', qty: 1, unit_price: 0 });
    renderEstItems();
  });
  $('estCatalogPicker').addEventListener('change', (e) => {
    const id = e.target.value;
    if (!id) return;
    const item = state.catalog.find((c) => c.id === id);
    if (item) {
      syncEstItemsFromDom();
      estDraft.items.push({
        description: item.description,
        detail: item.detail || '',
        qty: 1,
        unit_price: Number(item.unit_price) || 0,
      });
      renderEstItems();
      toast('Added from catalog');
    }
    e.target.value = '';
  });
  $('estItemsBox').addEventListener('input', recalcEstTotal);
  $('estTax').addEventListener('input', recalcEstTotal);
  $('estModalClose').addEventListener('click', closeEstModal);
  $('estModalBackdrop').addEventListener('click', (e) => { if (e.target === $('estModalBackdrop')) closeEstModal(); });

  $('estForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    syncEstItemsFromDom();
    const payload = {
      id: estDraft.id || undefined,
      lead_id: estDraft.leadId || state.activeLeadId || null,
      client_name: $('estClientName').value.trim(),
      client_email: $('estClientEmail').value.trim(),
      client_phone: $('estClientPhone').value.trim(),
      client_address: $('estClientAddress').value.trim(),
      project_title: $('estProjectTitle').value.trim(),
      status: $('estStatus').value,
      expires_at: $('estExpires').value,
      tax_rate: Number($('estTax').value) || 0,
      deposit_dollars: Number($('estDeposit').value) || 0,
      notes: $('estNotes').value.trim(),
      terms: $('estTerms').value.trim(),
      items: estDraft.items,
    };
    try {
      const res = await api('/api/admin/estimates', { method: 'POST', body: JSON.stringify(payload) });
      closeEstModal();
      toast('Saved Estimate #' + res.estimate.estimate_num + ' & synced contact');
      if (state.activeLeadId) await openDrawer(state.activeLeadId);
      await loadData();
    } catch (err) {
      toast('Estimate error: ' + err.message);
    }
  });

  // Kanban drag & drop
  document.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.kcard[data-id]');
    if (!card) return;
    state.dragLeadId = card.getAttribute('data-id');
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', state.dragLeadId);
  });
  document.addEventListener('dragend', (e) => {
    const card = e.target.closest('.kcard');
    if (card) card.classList.remove('dragging');
    document.querySelectorAll('.col.drag-over').forEach((c) => c.classList.remove('drag-over'));
    state.dragLeadId = null;
  });
  document.addEventListener('dragover', (e) => {
    const col = e.target.closest('.col[data-col-status]');
    if (!col) return;
    e.preventDefault();
    col.classList.add('drag-over');
  });
  document.addEventListener('dragleave', (e) => {
    const col = e.target.closest('.col[data-col-status]');
    if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
  });
  document.addEventListener('drop', (e) => {
    const col = e.target.closest('.col[data-col-status]');
    if (!col) return;
    e.preventDefault();
    col.classList.remove('drag-over');
    const id = state.dragLeadId || e.dataTransfer.getData('text/plain');
    const nextStatus = col.getAttribute('data-col-status');
    if (id && nextStatus) updateLeadStatus(id, nextStatus);
  });

  // Drawer submit handlers
  $('drawerBody').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.activeLeadId) return;
    if (e.target.id === 'pipeForm') {
      const followRaw = $('dFollow').value;
      const payload = {
        status: $('dStatus').value,
        owner: $('dOwner').value.trim(),
        follow_up_at: followRaw ? new Date(followRaw).toISOString() : '',
      };
      try {
        const res = await api('/api/admin/lead/' + encodeURIComponent(state.activeLeadId), {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const idx = state.leads.findIndex((x) => x.id === state.activeLeadId);
        if (idx >= 0 && res.lead) state.leads[idx] = { ...state.leads[idx], ...res.lead };
        render();
        await openDrawer(state.activeLeadId);
        toast('Lead saved');
      } catch (err) {
        toast('Save failed: ' + err.message);
      }
    }
    if (e.target.id === 'contactForm') {
      const payload = {
        name: $('cName').value.trim(),
        phone: $('cPhone').value.trim(),
        email: $('cEmail').value.trim(),
        city: $('cCity').value.trim(),
        service: $('cService').value.trim(),
        segment: $('cSegment').value,
        urgency: $('cUrgency').value,
        message: $('cMessage').value.trim(),
      };
      try {
        const res = await api('/api/admin/lead/' + encodeURIComponent(state.activeLeadId), {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const idx = state.leads.findIndex((x) => x.id === state.activeLeadId);
        if (idx >= 0 && res.lead) state.leads[idx] = { ...state.leads[idx], ...res.lead };
        render();
        await openDrawer(state.activeLeadId);
        toast('Contact info saved');
      } catch (err) {
        toast('Save failed: ' + err.message);
      }
    }
    if (e.target.id === 'noteForm') {
      const note = $('noteText').value.trim();
      const author = $('noteAuthor').value.trim() || 'Admin';
      if (!note) return;
      try {
        await api('/api/admin/lead/' + encodeURIComponent(state.activeLeadId) + '/notes', {
          method: 'POST',
          body: JSON.stringify({ note, author }),
        });
        $('noteText').value = '';
        await openDrawer(state.activeLeadId);
        toast('Note added');
      } catch (err) {
        toast('Note failed: ' + err.message);
      }
    }
  });

  $('drawerClose').addEventListener('click', closeDrawer);
  $('drawerBackdrop').addEventListener('click', (e) => { if (e.target === $('drawerBackdrop')) closeDrawer(); });
  $('lightboxClose').addEventListener('click', () => $('lightbox').classList.add('hidden'));
  $('lightbox').addEventListener('click', (e) => { if (e.target === $('lightbox')) $('lightbox').classList.add('hidden'); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('lightbox').classList.contains('hidden')) $('lightbox').classList.add('hidden');
      else if (!$('estModalBackdrop').classList.contains('hidden')) closeEstModal();
      else if (!$('drawerBackdrop').classList.contains('hidden')) closeDrawer();
    }
  });

  // Boot: check existing session cookie
  loadData().then(() => showApp()).catch(() => showLogin());
})();
`;

export function renderAdminPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>AMY Electric — Lead Pipeline CRM</title>
<style>${CRM_CSS}</style>
</head>
<body>
<div id="loginView" class="login-wrap">
  <form id="loginForm" class="login-card" autocomplete="off">
    <h1 class="login-brand">AMY Electric <span>Lead Desk</span></h1>
    <p class="login-sub">Sign in with your admin token to manage incoming leads.</p>
    <div id="loginErr" class="err-box hidden"></div>
    <div class="field">
      <label for="tokenInput">Admin Token</label>
      <input id="tokenInput" type="password" class="input" required placeholder="Enter ADMIN_TOKEN" autocomplete="current-password">
    </div>
    <button id="loginBtn" type="submit" class="btn btn-primary btn-block">Sign In</button>
  </form>
</div>

<div id="appView" class="hidden">
  <header class="topbar">
    <div class="brand">
      <h1>AMY Electric <span>Lead Desk</span></h1>
    </div>
    <div class="top-controls">
      <div class="search-wrap">
        <span class="search-icon" aria-hidden="true">&#128269;</span>
        <input id="searchInput" type="search" class="input" placeholder="Search name, phone, city, service...">
      </div>
      <div class="seg-toggle" role="group" aria-label="View mode">
        <button id="btnViewTable" type="button" class="active">Table</button>
        <button id="btnViewBoard" type="button">Board</button>
        <button id="btnViewEstimates" type="button">Estimates</button>
      </div>
      <a id="workersLink" href="/admin/workers" class="btn btn-sm btn-ghost">Workers</a>
      <a id="csvExportLink" href="/api/admin/leads.csv" class="btn btn-sm btn-ghost">CSV</a>
      <button id="btnRefresh" type="button" class="btn btn-sm">Refresh</button>
      <button id="btnLogout" type="button" class="btn btn-sm btn-ghost">Sign Out</button>
    </div>
  </header>

  <main class="main">
    <section class="kpis" aria-label="30-day metrics">
      <button type="button" id="kpiCardTotal" class="kpi"><b id="kpiTotal">0</b><span>Leads (30d)</span></button>
      <button type="button" id="kpiCardEmergency" class="kpi"><b id="kpiEmergency">0</b><span>Emergency</span></button>
      <button type="button" id="kpiCardCommercial" class="kpi"><b id="kpiCommercial">0</b><span>Commercial</span></button>
      <div class="kpi"><b id="kpiScore">0</b><span>Avg Score</span></div>
      <button type="button" id="kpiCardWon" class="kpi"><b id="kpiWon">0</b><span>Won</span></button>
    </section>

    <section id="sourceTabs" class="source-tabs" aria-label="Lead source filter"></section>

    <section class="filters" aria-label="Filters">
      <div id="statusTabs" class="status-tabs"></div>
      <div class="filter-selects">
        <select id="segFilter" class="select" aria-label="Segment filter">
          <option value="">All Segments</option>
          <option value="residential">Residential</option>
          <option value="commercial">Commercial</option>
        </select>
        <select id="urgFilter" class="select" aria-label="Urgency filter">
          <option value="">All Urgencies</option>
          <option value="emergency">Emergency</option>
          <option value="same-day">Same-Day</option>
          <option value="standard">Standard</option>
          <option value="planning">Planning</option>
        </select>
        <label class="chk"><input id="hideDupes" type="checkbox" checked> Hide duplicates</label>
      </div>
    </section>

    <section id="tableView"></section>
    <section id="boardView" class="hidden"></section>
    <section id="estimatesView" class="hidden"></section>
  </main>
</div>

<div id="drawerBackdrop" class="drawer-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="drawerTitle">
  <aside class="drawer">
    <div class="drawer-head">
      <div>
        <h2 id="drawerTitle">Lead</h2>
        <div id="drawerBadges" class="drawer-badges"></div>
      </div>
      <button id="drawerClose" type="button" class="drawer-close" aria-label="Close">&times;</button>
    </div>
    <div id="drawerBody" class="drawer-body"></div>
  </aside>
</div>

<div id="lightbox" class="lightbox hidden" role="dialog" aria-modal="true" aria-label="Photo preview">
  <img id="lightboxImg" src="" alt="Uploaded photo preview">
  <div class="lightbox-bar">
    <span id="lightboxName" class="muted"></span>
    <a id="lightboxDl" href="#" class="btn btn-sm btn-primary">Download</a>
    <button id="lightboxClose" type="button" class="btn btn-sm">Close</button>
  </div>
</div>

<div id="estModalBackdrop" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="estModalTitle">
  <div class="modal">
    <div class="modal-head">
      <h2 id="estModalTitle">New Joist-Style Estimate</h2>
      <button id="estModalClose" type="button" class="drawer-close" aria-label="Close">&times;</button>
    </div>
    <form id="estForm" class="modal-body">
      <div class="pipe-grid">
        <div class="field"><label for="estClientName">Client Name</label><input id="estClientName" class="input" required></div>
        <div class="field"><label for="estClientEmail">Client Email</label><input id="estClientEmail" type="email" class="input"></div>
        <div class="field"><label for="estClientPhone">Client Phone</label><input id="estClientPhone" class="input"></div>
        <div class="field"><label for="estClientAddress">Property Address</label><input id="estClientAddress" class="input" placeholder="e.g. 7135 Hollywood Blvd, LA"></div>
        <div class="field full"><label for="estProjectTitle">Project Title</label><input id="estProjectTitle" class="input" required></div>
        <div class="field"><label for="estStatus">Estimate Status</label><select id="estStatus" class="select"><option value="draft">Draft</option><option value="sent">Sent (Ready for Client)</option><option value="viewed">Viewed</option><option value="approved">Approved</option><option value="declined">Declined</option></select></div>
        <div class="field"><label for="estExpires">Valid Until</label><input id="estExpires" type="date" class="input"></div>
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap">
          <span class="muted" style="text-transform:uppercase;font-size:11px;font-weight:700;letter-spacing:.08em">Line Items (Title · Qty · Rate $)</span>
          <button id="btnAddEstItem" type="button" class="btn btn-sm">+ Add Line Item</button>
        </div>
        <div class="field" style="margin-bottom:10px">
          <select id="estCatalogPicker" class="select" aria-label="Quick-add from Price Catalog">
            <option value="">+ Quick-add from Price Catalog...</option>
          </select>
        </div>
        <div id="estItemsBox"></div>
      </div>
      <div class="pipe-grid">
        <div class="field"><label for="estTax">Tax Rate (%)</label><input id="estTax" type="number" step="0.01" min="0" max="25" class="input" value="0"></div>
        <div class="field"><label for="estDeposit">Deposit Due ($ · CA max 10%/$1k)</label><input id="estDeposit" type="number" step="1" min="0" class="input" value="0"></div>
      </div>
      <div class="est-summary"><span>Estimate Total</span><b id="estTotalDisplay">$0.00</b></div>
      <div class="field"><label for="estNotes">Scope Notes & Timeline</label><textarea id="estNotes" class="textarea"></textarea></div>
      <div class="field"><label for="estTerms">Terms & Conditions</label><textarea id="estTerms" class="textarea"></textarea></div>
      <button type="submit" class="btn btn-primary btn-block">Save Estimate & Generate Client Link</button>
    </form>
  </div>
</div>

<div id="toast" class="toast hidden" role="status" aria-live="polite"></div>
<script>${CRM_JS}</script>
</body>
</html>`;
}

export function renderWorkersPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>AMY Electric — Workers Status</title>
<style>
  :root{--bg:#0b1120;--panel:#111a2e;--panel2:#0f172a;--line:#1e2d4a;--ink:#eef2ff;--muted:#94a3b8;--gold:#f4b942;--ok:#22c55e;--warn:#f59e0b;--bad:#ef4444;--info:#38bdf8}
  *{box-sizing:border-box}
  body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--ink);min-height:100vh}
  .hidden{display:none!important}
  .login-wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
  .login-card{width:100%;max-width:380px;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:28px;box-shadow:0 20px 50px rgba(0,0,0,.45)}
  .login-card h1{margin:0 0 6px;font-size:20px}.login-card p{margin:0 0 18px;color:var(--muted);font-size:13px}
  .input{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--ink);font-size:14px}
  .btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 14px;border-radius:10px;border:1px solid var(--line);background:#17233b;color:var(--ink);font-weight:600;font-size:13px;cursor:pointer;text-decoration:none;min-height:38px}
  .btn:hover{border-color:var(--gold)}.btn-gold{background:var(--gold);color:#0b1120;border-color:var(--gold)}.btn-block{width:100%;margin-top:12px}
  .err{color:#fca5a5;font-size:13px;margin:8px 0 0}
  .topbar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:16px 24px;background:var(--panel);border-bottom:1px solid var(--line)}
  .topbar h1{margin:0;font-size:18px}.topbar h1 span{color:var(--gold)}
  .actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  main{max-width:1180px;margin:0 auto;padding:22px 24px 48px;display:grid;gap:18px}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}
  .kpi{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px}
  .kpi b{display:block;font-size:24px;margin-bottom:4px}.kpi span{font-size:12px;color:var(--muted)}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px}
  .card h2{margin:0 0 12px;font-size:15px;display:flex;align-items:center;justify-content:space-between;gap:8px}
  .meta{color:var(--muted);font-size:12px;margin:0 0 12px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:10px}
  .pill{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);font-size:13px}
  .badge{padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.02em}
  .b-ok{background:rgba(34,197,94,.16);color:#86efac}.b-warn{background:rgba(245,158,11,.16);color:#fcd34d}.b-bad{background:rgba(239,68,68,.16);color:#fca5a5}.b-info{background:rgba(56,189,248,.16);color:#7dd3fc}
  .table-wrap{overflow-x:auto}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th,td{text-align:left;padding:10px 10px;border-bottom:1px solid var(--line);vertical-align:top}
  th{color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.05em}
  code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;background:#090f1d;border:1px solid var(--line);border-radius:6px;padding:2px 6px;color:#dbeafe;word-break:break-all}
  .action-item{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start;justify-content:space-between;padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);margin-bottom:8px}
  .action-item p{margin:4px 0 0;color:var(--muted);font-size:12px}
  .two-col{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px}
  @media(max-width:640px){.topbar,main{padding:14px}.kpi b{font-size:20px}}
</style>
</head>
<body>
<div id="loginView" class="login-wrap">
  <form id="loginForm" class="login-card">
    <h1>AMY Electric <span style="color:var(--gold)">Workers</span></h1>
    <p>Sign in with your admin token to inspect live Worker bindings, secret presence, and endpoint health.</p>
    <input id="tokenInput" type="password" class="input" placeholder="Admin token" autocomplete="current-password" required>
    <button type="submit" class="btn btn-gold btn-block">Sign In</button>
    <p id="loginErr" class="err hidden"></p>
  </form>
</div>

<div id="appView" class="hidden">
  <header class="topbar">
    <h1>AMY Electric <span>Workers Status</span></h1>
    <div class="actions">
      <a href="/admin" class="btn">← Lead Desk</a>
      <button id="btnProbe" type="button" class="btn btn-gold">Run Live Probes</button>
      <button id="btnRefresh" type="button" class="btn">Refresh</button>
      <button id="btnLogout" type="button" class="btn">Sign Out</button>
    </div>
  </header>
  <main>
    <section class="kpis" id="kpis"></section>
    <section class="card">
      <h2>All Account Workers <span class="badge b-info" id="updatedAt"></span></h2>
      <div class="table-wrap"><table id="workersTable"></table></div>
    </section>
    <div class="two-col">
      <section class="card">
        <h2>Bindings (<code>amy-electric-site</code>)</h2>
        <p class="meta" id="bindingNote"></p>
        <div class="grid" id="bindingsGrid"></div>
      </section>
      <section class="card">
        <h2>Secrets Presence <span class="badge b-ok">Values Never Exposed</span></h2>
        <p class="meta">Shows only whether each runtime secret is configured in Cloudflare.</p>
        <div class="grid" id="secretsGrid"></div>
      </section>
    </div>
    <section class="card">
      <h2>Live Endpoint Probes <span class="badge b-info" id="probeSummary">Idle</span></h2>
      <div class="table-wrap"><table id="probesTable"></table></div>
    </section>
    <section class="card">
      <h2>Recommended Ops Items</h2>
      <div id="actionsList"></div>
    </section>
  </main>
</div>

<script>
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let lastData = null;

  async function api(path, opts = {}) {
    return fetch(path, { credentials: 'same-origin', ...opts });
  }

  function showLogin(msg = '') {
    $('appView').classList.add('hidden');
    $('loginView').classList.remove('hidden');
    if (msg) { $('loginErr').textContent = msg; $('loginErr').classList.remove('hidden'); }
    else $('loginErr').classList.add('hidden');
  }

  function renderData(d) {
    lastData = d;
    const bEntries = Object.entries(d.siteWorker.bindings || {});
    const bActive = bEntries.filter(([, v]) => v).length;
    const sEntries = Object.entries(d.secrets || {});
    const sSet = sEntries.filter(([, v]) => v).length;

    $('updatedAt').textContent = new Date(d.timestamp).toLocaleString();
    $('kpis').innerHTML = [
      ['3', 'Account Workers'],
      [bActive + '/' + bEntries.length, 'Active Bindings'],
      [sSet + '/' + sEntries.length, 'Configured Secrets'],
      [d.siteWorker.compatibilityDate, 'Compatibility Date'],
      ['v' + d.siteWorker.version, 'Site Worker Version'],
    ].map(([v, l]) => '<div class="kpi"><b>' + esc(v) + '</b><span>' + esc(l) + '</span></div>').join('');

    const wRows = [
      { name: d.siteWorker.name, inRepo: true, route: d.siteWorker.routes.join(' · '), status: 'Active (cron ' + d.siteWorker.cron + ')' },
      ...(d.otherWorkers || []).map((w) => ({ name: w.name, inRepo: w.inRepo, route: w.route, status: w.note })),
    ];
    $('workersTable').innerHTML =
      '<thead><tr><th>Worker</th><th>Repo</th><th>Route / Surface</th><th>Notes</th></tr></thead><tbody>' +
      wRows.map((w) => '<tr><td><code>' + esc(w.name) + '</code></td><td><span class="badge ' + (w.inRepo ? 'b-ok' : 'b-info') + '">' + (w.inRepo ? 'In Repo' : 'External') + '</span></td><td>' + esc(w.route) + '</td><td style="color:var(--muted)">' + esc(w.status) + '</td></tr>').join('') +
      '</tbody>';

    $('bindingNote').textContent = d.siteWorker.note || '';
    $('bindingsGrid').innerHTML = bEntries.map(([k, v]) =>
      '<div class="pill"><code>' + esc(k) + '</code><span class="badge ' + (v ? 'b-ok' : 'b-warn') + '">' + (v ? 'ON' : 'OFF') + '</span></div>'
    ).join('');

    $('secretsGrid').innerHTML = sEntries.map(([k, v]) =>
      '<div class="pill"><code style="font-size:11px">' + esc(k) + '</code><span class="badge ' + (v ? 'b-ok' : 'b-warn') + '">' + (v ? 'SET' : 'UNSET') + '</span></div>'
    ).join('');

    $('probesTable').innerHTML =
      '<thead><tr><th>Check</th><th>Method & Path</th><th>Status</th><th>Latency</th></tr></thead><tbody>' +
      (d.probes || []).map((p) => '<tr data-path="' + esc(p.path) + '"><td>' + esc(p.label) + '</td><td><code>' + esc(p.method + ' ' + p.path) + '</code></td><td class="p-status"><span class="badge b-info">Pending</span></td><td class="p-ms">—</td></tr>').join('') +
      '</tbody>';

    const actions = d.actionItems || [];
    $('actionsList').innerHTML = actions.length
      ? actions.map((a) => '<div class="action-item"><div><b>' + esc(a.title) + '</b> <span class="badge ' + (a.level === 'recommended' ? 'b-warn' : 'b-info') + '">' + esc(a.level) + '</span><p>' + esc(a.detail) + '</p></div><code>' + esc(a.command) + '</code></div>').join('')
      : '<p class="meta">No pending configuration items.</p>';
  }

  async function runProbes() {
    if (!lastData) return;
    $('probeSummary').textContent = 'Running...';
    let ok = 0;
    for (const p of lastData.probes || []) {
      const row = document.querySelector('tr[data-path="' + CSS.escape(p.path) + '"]');
      const t0 = performance.now();
      try {
        const res = await fetch(p.path, {
          method: p.method,
          headers: p.body ? { 'Content-Type': 'application/json' } : {},
          body: p.body ? JSON.stringify(p.body) : undefined,
        });
        const ms = Math.round(performance.now() - t0);
        if (res.ok) ok++;
        if (row) {
          row.querySelector('.p-status').innerHTML = '<span class="badge ' + (res.ok ? 'b-ok' : 'b-bad') + '">HTTP ' + res.status + '</span>';
          row.querySelector('.p-ms').textContent = ms + ' ms';
        }
      } catch {
        if (row) {
          row.querySelector('.p-status').innerHTML = '<span class="badge b-bad">Error</span>';
          row.querySelector('.p-ms').textContent = '—';
        }
      }
    }
    $('probeSummary').textContent = ok + '/' + (lastData.probes || []).length + ' OK';
  }

  async function load() {
    const res = await api('/api/admin/workers');
    if (res.status === 401) { showLogin(); return; }
    if (!res.ok) { showLogin('Failed to load workers status (HTTP ' + res.status + ')'); return; }
    const data = await res.json();
    $('loginView').classList.add('hidden');
    $('appView').classList.remove('hidden');
    renderData(data);
    runProbes();
  }

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await api('/api/admin/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: $('tokenInput').value }),
    });
    if (!res.ok) { showLogin('Invalid admin token'); return; }
    $('tokenInput').value = '';
    load();
  });
  $('btnRefresh').addEventListener('click', load);
  $('btnProbe').addEventListener('click', runProbes);
  $('btnLogout').addEventListener('click', async () => {
    await api('/api/admin/logout', { method: 'POST' });
    showLogin();
  });
  load();
})();
</script>
</body>
</html>`;
}
