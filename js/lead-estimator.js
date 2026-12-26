/* AMY Electric — estimate data tables (05-estimate-data.js).
 *
 * Every row carries a `source` naming the site page (or decision) its numbers
 * come from. Rows with unitLow null are PLACEHOLDERS for vendor-quoted parts:
 * the engine must surface them as exclusions, never price them at zero.
 *
 * RELATIONAL MAP — this file is the denormalized view of scripts/estimate-schema.sql:
 *   services(id PK, name, unit, base_low, base_high, permit_id FK NULL, permit_handling, source)
 *   materials(id PK, name, unit, unit_low NULL, unit_high NULL, status, source)
 *   adders(id PK, name, low, high, source)
 *   service_adders(service_id FK, adder_id FK)  -- the appliesTo arrays, normalized
 *   size_tiers(id PK, service_id FK, min_sqft, max_sqft NULL, low, high, label, source)
 *   permits(id PK, name, low, high, source)
 *   credits(id PK, name, kind, amount, source, note)
 * scripts/test-estimate-engine.mjs asserts the JS tables and the SQL seed agree.
 */

var AMY_ESTIMATE_DATA = (function () {
  'use strict';

  // permitHandling is what the published range does with permit fees — it must
  // NOT be inferred from permitId (which only points at a priced permit row):
  //   'included'    base range already covers the permit (no permit line, no exclusion)
  //   'separate'    permit row (permitId) is added as its own priced line
  //   'unpublished' permit cost is not published for this scope: surfaced as an
  //                 exclusion, never guessed
  var SERVICES = [
    { id: 'panel-200a-replacement', name: '200A Panel Replacement', unit: 'job', baseLow: 2500, baseHigh: 4500, permitId: null, permitHandling: 'included', source: 'panel-upgrade.html ("including permits and inspection"), owner range decision 2026-10-08' },
    { id: 'panel-main-service-upgrade', name: 'Main Service Upgrade', unit: 'job', baseLow: 3000, baseHigh: 6000, permitId: null, permitHandling: 'unpublished', source: 'panel-upgrade.html' },
    { id: 'panel-subpanel-add', name: 'Sub-Panel Add', unit: 'job', baseLow: 1200, baseHigh: 2500, permitId: null, permitHandling: 'unpublished', source: 'panel-upgrade.html' },
    { id: 'panel-100a-like-for-like', name: '100A Panel Replacement (like-for-like)', unit: 'job', baseLow: 1500, baseHigh: 2500, permitId: null, permitHandling: 'unpublished', source: 'panel-100a-vs-200a.html' },
    { id: 'ev-nema-1450', name: 'NEMA 14-50 Outlet Install', unit: 'job', baseLow: 350, baseHigh: 600, permitId: 'permit-ev', permitHandling: 'separate', source: 'ev-charger-installation.html; owner "use the higher price" decision 2026-10-12 (high $550 -> $600)' },
    { id: 'ev-tesla-wall', name: 'Tesla Wall Connector Install', unit: 'job', baseLow: 500, baseHigh: 1200, permitId: null, permitHandling: 'included', source: 'tesla-charger-installation.html ($500-$1,200 incl. 60A circuit, mounting, permit); unchanged by the 2026-10-12 higher-price pass' },
    { id: 'ev-hardwired', name: 'Hardwired EVSE Install', unit: 'job', baseLow: 500, baseHigh: 1200, permitId: 'permit-ev', permitHandling: 'separate', source: 'ev-charger-installation.html; owner "use the higher price" decision 2026-10-12 (high $900 -> $1,200)' },
    { id: 'ev-fleet-station', name: 'Commercial EV Fleet Station', unit: 'station', baseLow: 1500, baseHigh: 6000, permitId: null, permitHandling: 'unpublished', source: 'commercial-ev-fleet-charging.html' },
    { id: 'lighting-per-light', name: 'Recessed Lighting', unit: 'light', baseLow: 125, baseHigh: 250, permitId: null, permitHandling: 'unpublished', source: 'llms.txt' },
    { id: 'rewiring-base', name: 'Whole-Home Rewiring', unit: 'job', baseLow: 8000, baseHigh: 18000, permitId: null, permitHandling: 'unpublished', source: 'whole-home-rewiring.html, llms.txt' },
    { id: 'rewiring-partial', name: 'Partial Rewiring / Remediation', unit: 'job', baseLow: 800, baseHigh: 3000, permitId: null, permitHandling: 'unpublished', source: 'whole-home-rewiring.html' },
    { id: 'rewiring-per-circuit', name: 'Rewire (per circuit)', unit: 'circuit', baseLow: 300, baseHigh: 600, permitId: null, permitHandling: 'unpublished', source: 'whole-home-rewiring.html' },
    { id: 'generator-transfer-switch', name: 'Automatic Transfer Switch Install', unit: 'job', baseLow: 800, baseHigh: 1500, permitId: null, permitHandling: 'unpublished', source: 'generator-transfer-switch.html' },
    { id: 'generator-manual-switch', name: 'Manual Transfer Switch Install', unit: 'job', baseLow: 400, baseHigh: 800, permitId: null, permitHandling: 'unpublished', source: 'generator-transfer-switch.html' }
  ];

  var SIZE_TIERS = [
    { id: 'rewiring-small', serviceId: 'rewiring-base', minSqft: 0, maxSqft: 1200, low: 3000, high: 7000, label: 'Small home (1-2 BR, ~1,000 sq ft)', source: 'whole-home-rewiring.html' },
    { id: 'rewiring-medium', serviceId: 'rewiring-base', minSqft: 1201, maxSqft: 1750, low: 6000, high: 12000, label: 'Medium home (3 BR, ~1,500 sq ft)', source: 'whole-home-rewiring.html' },
    { id: 'rewiring-large', serviceId: 'rewiring-base', minSqft: 1751, maxSqft: null, low: 10000, high: 15000, label: 'Large home (4+ BR, 2,000+ sq ft)', source: 'whole-home-rewiring.html' }
  ];

  var MATERIALS = [
    { id: 'permit-ev', name: 'EV Permit Fees', unit: 'job', unitLow: 150, unitHigh: 400, status: 'published', source: 'ev-charger-installation.html' },
    { id: 'evse-unit', name: 'Level 2 Charger Unit', unit: 'unit', unitLow: 400, unitHigh: 750, status: 'published', source: 'ev-charger-installation geo pages' },
    { id: 'panel-200a-equipment', name: '200A Panel + Main Breaker Equipment', unit: 'job', unitLow: null, unitHigh: null, status: 'pending-vendor', source: '' },
    { id: 'branch-breaker-2p', name: '2-Pole Branch Breaker', unit: 'breaker', unitLow: null, unitHigh: null, status: 'pending-vendor', source: '' },
    { id: 'wire-thhn-per-ft', name: 'THHN Wire + Conduit (per ft installed run)', unit: 'ft', unitLow: null, unitHigh: null, status: 'pending-vendor', source: '' }
  ];

  var ADDERS = [
    { id: 'adder-ev-panel-upgrade', name: 'Panel Upgrade with EV Install', low: 2500, high: 4500, appliesTo: ['ev-nema-1450', 'ev-tesla-wall', 'ev-hardwired'], source: 'ev-charger-installation.html' },
    { id: 'adder-trenching', name: 'Trenching for Underground Service', low: 800, high: 2500, appliesTo: ['panel-200a-replacement', 'panel-main-service-upgrade', 'ev-nema-1450', 'ev-tesla-wall', 'ev-hardwired'], source: 'panel-upgrade.html' },
    { id: 'adder-service-mast', name: 'Service Mast / Weatherhead Replacement', low: 200, high: 600, appliesTo: ['panel-200a-replacement', 'panel-main-service-upgrade'], source: 'panel-upgrade.html' },
    { id: 'adder-grounding', name: 'Grounding Electrodes (code-required)', low: 200, high: 500, appliesTo: ['panel-200a-replacement', 'panel-main-service-upgrade'], source: 'panel-upgrade.html' },
    { id: 'adder-meter-socket', name: 'Meter Socket Replacement', low: 300, high: 700, appliesTo: ['panel-200a-replacement', 'panel-main-service-upgrade'], source: 'panel-upgrade.html' },
    { id: 'adder-distance-medium', name: 'Medium Wire Run (25-50 ft)', low: 100, high: 150, appliesTo: ['ev-nema-1450', 'ev-tesla-wall', 'ev-hardwired'], source: 'legacy estimator distAdjust' },
    { id: 'adder-distance-long', name: 'Long Wire Run (50 ft+)', low: 200, high: 300, appliesTo: ['ev-nema-1450', 'ev-tesla-wall', 'ev-hardwired'], source: 'legacy estimator distAdjust' }
  ];

  var PERMITS = [
    { id: 'permit-ev', name: 'EV Charger Permit Fees', low: 150, high: 400, source: 'ev-charger-installation.html' }
  ];

  var CREDITS = [
    { id: 'credit-ladwp-ev', name: 'LADWP EV Rebate', kind: 'fixed-up-to', amount: 1000, source: 'ev-charger-installation.html', note: 'Residential customers; informational only, not subtracted from totals.' },
    { id: 'credit-fed-30c', name: 'Federal Section 30C Tax Credit (Expired)', kind: 'percent', amount: 0, source: 'ev-charger-installation.html', note: 'Expired June 30, 2026; reference only.' }
  ];

  return {
    VERSION: '1.0.0',
    SERVICES: SERVICES,
    SIZE_TIERS: SIZE_TIERS,
    MATERIALS: MATERIALS,
    ADDERS: ADDERS,
    PERMITS: PERMITS,
    CREDITS: CREDITS
  };
})();

/* AMY Electric — estimate engine (06-estimate-engine.js).
 *
 * Pure calculation layer over AMY_ESTIMATE_DATA. No DOM access, no network,
 * no side effects: given an input spec it returns line items plus low/high
 * totals. Safe to unit-test in Node (see scripts/test-estimate-engine.mjs)
 * and to bundle into site.min.js for the quote forms.
 *
 * Input spec:
 *   { serviceId, qty = 1, sizeSqft = null,
 *     materials = [{ id, qty }], adderIds = [], includePermit = true }
 * Output:
 *   { version, serviceId, lines: [{ kind, id, name, qty, unit, low, high }],
 *     totalLow, totalHigh, credits: [...], exclusions: [...], notes: [...] }
 * Rules: unknown ids throw; qty < 1 throws; null-priced materials and
 * inapplicable adders land in `exclusions`, never in totals; credits are
 * informational and never subtracted. Permit lines follow the service's
 * `permitHandling` ('separate' adds a priced line, 'included' is already in
 * the base range, 'unpublished' is an exclusion).
 */

var AMY_ESTIMATE = (function () {
  'use strict';

  function table(name) {
    var t = AMY_ESTIMATE_DATA[name];
    if (!t) throw new Error('AMY_ESTIMATE: unknown table ' + name);
    return t;
  }

  function find(tableName, id) {
    var rows = table(tableName);
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].id === id) return rows[i];
    }
    throw new Error('AMY_ESTIMATE: unknown ' + tableName + ' id ' + id);
  }

  function checkQty(qty, what) {
    if (typeof qty !== 'number' || !(qty >= 1)) {
      throw new Error('AMY_ESTIMATE: qty must be >= 1 for ' + what);
    }
  }

  function pickTier(serviceId, sizeSqft) {
    var tiers = table('SIZE_TIERS');
    var scoped = [];
    for (var i = 0; i < tiers.length; i++) {
      if (tiers[i].serviceId === serviceId) scoped.push(tiers[i]);
    }
    if (!scoped.length) return null;
    for (var j = 0; j < scoped.length; j++) {
      var max = scoped[j].maxSqft === null ? Infinity : scoped[j].maxSqft;
      if (sizeSqft >= scoped[j].minSqft && sizeSqft <= max) return scoped[j];
    }
    return null;
  }

  function formatUSD(n) {
    var r = Math.round(n);
    var s = String(r);
    var out = '';
    while (s.length > 3) {
      out = ',' + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    return '$' + s + out;
  }

  function calcEstimate(spec) {
    if (!spec || !spec.serviceId) throw new Error('AMY_ESTIMATE: spec.serviceId is required');
    var qty = spec.qty === undefined ? 1 : spec.qty;
    checkQty(qty, spec.serviceId);
    var svc = find('SERVICES', spec.serviceId);
    var materials = spec.materials || [];
    var adderIds = spec.adderIds || [];
    var includePermit = spec.includePermit === undefined ? true : !!spec.includePermit;

    var lines = [];
    var exclusions = [];
    var notes = [];

    var low = svc.baseLow * qty;
    var high = svc.baseHigh * qty;
    var lineName = svc.name;
    if (spec.sizeSqft !== undefined && spec.sizeSqft !== null) {
      var tier = pickTier(svc.id, spec.sizeSqft);
      if (tier) {
        low = tier.low * qty;
        high = tier.high * qty;
        lineName = svc.name + ' — ' + tier.label;
        notes.push('Sized by area: ' + tier.label + ' (' + tier.id + ').');
      } else {
        notes.push('No size tier covers ' + spec.sizeSqft + ' sq ft; fell back to base range.');
      }
    }
    lines.push({ kind: 'service', id: svc.id, name: lineName, qty: qty, unit: svc.unit, low: low, high: high });

    for (var m = 0; m < materials.length; m++) {
      var item = materials[m];
      var mat = find('MATERIALS', item.id);
      checkQty(item.qty === undefined ? 1 : item.qty, item.id);
      var mq = item.qty === undefined ? 1 : item.qty;
      if (mat.unitLow === null || mat.unitHigh === null) {
        exclusions.push({ id: mat.id, name: mat.name, reason: 'unit price not published (' + mat.status + '); obtain vendor quote, excluded from totals' });
        continue;
      }
      lines.push({ kind: 'material', id: mat.id, name: mat.name, qty: mq, unit: mat.unit, low: mat.unitLow * mq, high: mat.unitHigh * mq });
    }

    for (var a = 0; a < adderIds.length; a++) {
      var ad = find('ADDERS', adderIds[a]);
      var ok = false;
      for (var k = 0; k < ad.appliesTo.length; k++) {
        if (ad.appliesTo[k] === svc.id) { ok = true; break; }
      }
      if (!ok) {
        exclusions.push({ id: ad.id, name: ad.name, reason: 'not applicable to ' + svc.id + '; excluded from totals' });
        continue;
      }
      lines.push({ kind: 'adder', id: ad.id, name: ad.name, qty: 1, unit: 'job', low: ad.low, high: ad.high });
    }

    if (includePermit) {
      // Permit treatment comes from svc.permitHandling, never from permitId
      // alone: permitId NULL means both "already inside the base range" (panel
      // replacement) and "never published" (rewiring), and those must not be
      // reported the same way.
      var handling = svc.permitHandling || 'unpublished';
      if (handling === 'separate' && svc.permitId) {
        var p = find('PERMITS', svc.permitId);
        lines.push({ kind: 'permit', id: p.id, name: p.name, qty: 1, unit: 'job', low: p.low, high: p.high });
      } else if (handling === 'included') {
        notes.push('Permit fees included in the base range.');
      } else {
        exclusions.push({ id: svc.id, name: 'Permit fees', reason: 'permit cost not published for this service; excluded from totals' });
      }
    }

    var totalLow = 0;
    var totalHigh = 0;
    for (var l = 0; l < lines.length; l++) {
      totalLow += lines[l].low;
      totalHigh += lines[l].high;
    }

    return {
      version: AMY_ESTIMATE_DATA.VERSION,
      serviceId: svc.id,
      lines: lines,
      totalLow: totalLow,
      totalHigh: totalHigh,
      totalLabel: formatUSD(totalLow) + '–' + formatUSD(totalHigh),
      credits: table('CREDITS').slice(),
      exclusions: exclusions,
      notes: notes
    };
  }

  function listServices() {
    var out = [];
    var rows = table('SERVICES');
    for (var i = 0; i < rows.length; i++) {
      out.push({ id: rows[i].id, name: rows[i].name, unit: rows[i].unit });
    }
    return out;
  }

  var api = {
    VERSION: AMY_ESTIMATE_DATA.VERSION,
    DATA: AMY_ESTIMATE_DATA,
    formatUSD: formatUSD,
    listServices: listServices,
    getService: function (id) { return find('SERVICES', id); },
    calcEstimate: calcEstimate
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else if (typeof window !== 'undefined') {
    window.AMY_ESTIMATE = api;
  }

  return api;
})();

/* ── AMY Wizard UI controller ──
 *
 * 3-step flow: 1) project type → 2) technical variables → 3) locked estimate
 * gated on name + email + phone. Uses window.AMY_ESTIMATE (engine). No DOM
 * work until #lead-wizard exists. CSP-safe (no inline eval).
 */

(function () {
  'use strict';

  /* Geo city string injected by the Cloudflare edge worker (see worker.js
   * injectGeoCity): window.AMY_GEO_CITY, e.g. "Burbank". Falls back to the
   * data attribute, then "Los Angeles". Never blank in the headline. */
  function geoCity() {
    if (typeof window.AMY_GEO_CITY === 'string' && window.AMY_GEO_CITY.trim()) {
      return window.AMY_GEO_CITY.trim();
    }
    var el = document.querySelector('[data-geo-city-default]');
    if (el && el.getAttribute('data-geo-city-default')) {
      return el.getAttribute('data-geo-city-default');
    }
    return 'Los Angeles';
  }

  function applyGeoHeadline() {
    var city = geoCity();
    document.querySelectorAll('[data-geo-city]').forEach(function (el) {
      el.textContent = city;
    });
  }

  /* serviceId → which Step-2 variable groups to show */
  var STEP2_CONFIG = {
    'ev-nema-1450': { title: 'Charger & run details', groups: ['charger-kind', 'distance'] },
    'ev-tesla-wall': { title: 'Charger & run details', groups: ['charger-kind', 'distance'] },
    'ev-hardwired': { title: 'Charger & run details', groups: ['charger-kind', 'distance'] },
    'ev-fleet-station': { title: 'Station details', groups: ['qty'] },
    'panel-200a-replacement': { title: 'Service details', groups: ['amps'] },
    'panel-main-service-upgrade': { title: 'Service details', groups: ['amps'] },
    'panel-subpanel-add': { title: 'Service details', groups: ['amps'] },
    'panel-100a-like-for-like': { title: 'Service details', groups: ['amps'] },
    'lighting-per-light': { title: 'Lighting details', groups: ['qty'] },
    'rewiring-base': { title: 'Home size', groups: ['size'] },
    'rewiring-partial': { title: 'Scope details', groups: ['size'] },
    'rewiring-per-circuit': { title: 'Scope details', groups: ['qty'] },
    'generator-transfer-switch': { title: 'Switch details', groups: ['switch-kind'] },
    'generator-manual-switch': { title: 'Switch details', groups: ['switch-kind'] }
  };

  var PROJECT_CARDS = [
    { serviceId: 'ev-tesla-wall', icon: '&#9889;', name: 'EV Charger', desc: 'Tesla, universal & fleet' },
    { serviceId: 'panel-200a-replacement', icon: '&#128268;', name: 'Panel Upgrade', desc: '200A service & sub-panels' },
    { serviceId: 'rewiring-base', icon: '&#127968;', name: 'Rewiring', desc: 'Whole-home & partial' },
    { serviceId: 'lighting-per-light', icon: '&#128161;', name: 'Lighting', desc: 'Recessed & retrofit' },
    { serviceId: 'generator-transfer-switch', icon: '&#128267;', name: 'Generator Switch', desc: 'Auto & manual transfer' }
  ];

  var state = {
    step: 1,
    serviceId: 'ev-tesla-wall',
    chargerKind: 'tesla-wall',
    switchKind: 'automatic',
    amps: '200',
    sizeSqft: 1500,
    qty: 1,
    distance: 'short',
    needPanelUpgrade: false,
    unlocked: false,
    result: null
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* A "from $X" line on each step-1 card. The number comes from the canonical
     SERVICES table in 05-estimate-data.js, so it can never drift from the
     locked estimate the wizard shows at step 3. Nothing is shown if the data
     module failed to load — better silent than a wrong price. */
  function fromPrice(serviceId) {
    var api = window.AMY_ESTIMATE;
    if (!api) return '';
    var svc = null;
    try {
      svc = api.getService ? api.getService(serviceId) : null;
      if (!svc && api.DATA && api.DATA.SERVICES) {
        var list = api.DATA.SERVICES;
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === serviceId) { svc = list[i]; break; }
        }
      }
    } catch (e) { svc = null; }
    if (!svc || !svc.baseLow) return '';
    return '<span class="lf-text-xs lf-price-from">from $' +
      Number(svc.baseLow).toLocaleString('en-US') + '</span>';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function showStep(n) {
    state.step = n;
    $all('[data-wizard-step]').forEach(function (s) {
      s.classList.toggle('lf-active', Number(s.getAttribute('data-wizard-step')) === n);
    });
    $all('.lf-dot').forEach(function (d, i) {
      d.classList.toggle('lf-active', i + 1 <= n);
    });
    $all('.lf-step-label').forEach(function (l, i) {
      l.classList.toggle('lf-active', i + 1 === n);
    });
    var wiz = $('#lead-wizard');
    if (wiz) wiz.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function showStepError(step, msg) {
    var box = $('#wizard-error-' + step);
    if (!box) return;
    box.textContent = msg;
    box.classList.add('lf-show');
  }

  function clearStepError(step) {
    var box = $('#wizard-error-' + step);
    if (!box) return;
    box.textContent = '';
    box.classList.remove('lf-show');
  }

  /* Build the Step-2 variable groups for the chosen service. */
  function renderStep2() {
    var cfg = STEP2_CONFIG[state.serviceId] || { title: 'Project details', groups: [] };
    $('#wizard-step2-title').textContent = cfg.title;
    $all('[data-var-group]').forEach(function (g) {
      g.style.display = cfg.groups.indexOf(g.getAttribute('data-var-group')) !== -1 ? '' : 'none';
    });
  }

  function currentSpec() {
    var spec = { serviceId: state.serviceId, includePermit: true };
    if (state.serviceId === 'lighting-per-light' || state.serviceId === 'rewiring-per-circuit' || state.serviceId === 'ev-fleet-station') {
      spec.qty = Math.max(1, Number(state.qty) || 1);
    }
    if (state.serviceId === 'rewiring-base' || state.serviceId === 'rewiring-partial') {
      spec.sizeSqft = Number(state.sizeSqft) || 1500;
    }
    if (state.serviceId === 'ev-nema-1450' || state.serviceId === 'ev-tesla-wall' || state.serviceId === 'ev-hardwired') {
      if (state.distance === 'medium') spec.adderIds = ['adder-distance-medium'];
      if (state.distance === 'long') spec.adderIds = ['adder-distance-long'];
      if (state.needPanelUpgrade) (spec.adderIds = spec.adderIds || []).push('adder-ev-panel-upgrade');
    }
    return spec;
  }

  function money(n) { return window.AMY_ESTIMATE.formatUSD(n); }

  /* Render the locked estimate preview (blurred totals) + unlock form. */
  function renderLockedEstimate() {
    try {
      state.result = window.AMY_ESTIMATE.calcEstimate(currentSpec());
    } catch (e) {
      showStepError(2, 'Could not price that combination — please adjust and try again.');
      return false;
    }
    var r = state.result;
    $('#locked-range').textContent = r.totalLabel;
    $('#locked-service').textContent = r.lines[0].name;
    showStep(3);
    return true;
  }

  /* Replace the blur with the full line-item summary after valid contact. */
  function renderUnlockedSummary() {
    var r = state.result;
    var html = '<ul class="lf-breakdown">';
    r.lines.forEach(function (l) {
      html += '<li><span style="color:var(--gold);flex-shrink:0;">&#10003;</span><span>' +
        escapeHtml(l.name) + (l.qty > 1 ? ' &times; ' + l.qty : '') +
        ': ' + money(l.low) + '–' + money(l.high) + '</span></li>';
    });
    html += '</ul>';
    if (r.exclusions.length) {
      html += '<p class="lf-text-xs lf-text-muted lf-mt-4">Not included (quoted separately): ' +
        r.exclusions.map(function (e) { return escapeHtml(e.name); }).join('; ') + '.</p>';
    }
    html += '<p class="lf-text-xs lf-text-muted lf-mt-2">Licensed C-10 #981578 · EVITP #4051604 · Serving ' +
      escapeHtml(geoCity()) + ' and Greater Los Angeles.</p>';
    $('#summary-lines').innerHTML = html;
    $('#summary-total').textContent = r.totalLabel;
    $('#estimate-locked').style.display = 'none';
    $('#estimate-unlocked').style.display = '';
    state.unlocked = true;
  }

  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
  function validPhone(v) { return (v.replace(/\D/g, '').length) >= 7; }

  function bindCards(container, attr, onPick) {
    $all('[data-pick]', container).forEach(function (btn) {
      btn.addEventListener('click', function () {
        $all('[data-pick]', container).forEach(function (b) { b.classList.remove('lf-selected'); });
        btn.classList.add('lf-selected');
        onPick(btn.getAttribute(attr), btn);
        clearStepError(state.step);
      });
    });
  }

  function init() {
    var wiz = document.getElementById('lead-wizard');
    if (!wiz || !window.AMY_ESTIMATE) return;

    applyGeoHeadline();

    /* Seed timestamp trap (same contract as 03-forms.js). */
    var ts = document.querySelector('#lf-form input[name="_timestamp"]');
    if (ts && !ts.value) ts.value = new Date().toISOString();

    /* Step 1: project cards (built from PROJECT_CARDS). */
    var grid = $('#project-grid');
    PROJECT_CARDS.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lf-card' + (i === 0 ? ' lf-selected' : '');
      b.setAttribute('data-pick', '');
      b.setAttribute('data-service', c.serviceId);
      b.innerHTML = '<span style="font-size:2rem;line-height:1">' + c.icon + '</span>' +
        '<span class="lf-font-cond lf-font-bold">' + c.name + '</span>' +
        '<span class="lf-text-xs lf-text-muted">' + c.desc + '</span>' +
        fromPrice(c.serviceId);
      grid.appendChild(b);
    });
    bindCards(grid, 'data-service', function (v) { state.serviceId = v; });

    $('#wizard-next-1').addEventListener('click', function () {
      clearStepError(1);
      if (!state.serviceId) { showStepError(1, 'Please choose a project type to continue.'); return; }
      renderStep2();
      showStep(2);
    });

    /* Step 2: technical variables. */
    bindCards($('#var-charger-kind'), 'data-value', function (v) {
      state.serviceId = v === 'outlet' ? 'ev-nema-1450' : (v === 'universal' ? 'ev-hardwired' : 'ev-tesla-wall');
      state.chargerKind = v;
    });
    bindCards($('#var-switch-kind'), 'data-value', function (v) {
      state.serviceId = v === 'manual' ? 'generator-manual-switch' : 'generator-transfer-switch';
      state.switchKind = v;
    });
    bindCards($('#var-amps'), 'data-value', function (v) { state.amps = v; });
    bindCards($('#var-distance'), 'data-value', function (v) { state.distance = v; });

    var sizeSel = $('#var-size');
    if (sizeSel) sizeSel.addEventListener('input', function () { state.sizeSqft = Number(sizeSel.value); });
    var qtyInput = $('#var-qty');
    if (qtyInput) qtyInput.addEventListener('input', function () { state.qty = Number(qtyInput.value); });
    var panelChk = $('#var-panel-upgrade');
    if (panelChk) panelChk.addEventListener('change', function () { state.needPanelUpgrade = panelChk.checked; });

    $('#wizard-back-2').addEventListener('click', function () { showStep(1); });
    $('#wizard-next-2').addEventListener('click', function () {
      clearStepError(2);
      if (state.serviceId === 'lighting-per-light' || state.serviceId === 'rewiring-per-circuit' || state.serviceId === 'ev-fleet-station') {
        if (!(Number(state.qty) >= 1)) { showStepError(2, 'Please enter a quantity of at least 1.'); return; }
      }
      renderLockedEstimate();
    });

    /* Step 3: unlock form → CRM-first POST to /api/lead (same-origin proxy;
     * secret webhook URL never touches the browser), /api/contact fallback
     * server-side. Success → confirmation + downloadable project summary. */
    $('#wizard-back-3').addEventListener('click', function () { showStep(2); });
    $('#lf-form').addEventListener('submit', function (e) {
      e.preventDefault();
      clearStepError(3);
      var name = $('#lf-name').value.trim();
      var email = $('#lf-email').value.trim();
      var phone = $('#lf-phone').value.trim();
      var city = $('#lf-city') ? $('#lf-city').value.trim() : '';
      if (!name) { showStepError(3, 'Please enter your name.'); return; }
      if (!validEmail(email)) { showStepError(3, 'Please enter a valid email address.'); return; }
      if (!validPhone(phone)) { showStepError(3, 'Please enter a valid phone number.'); return; }
      if (!state.result) { showStepError(3, 'Please go back and choose your project details first.'); return; }

      var btn = $('#lf-submit');
      var original = btn.textContent;
      btn.textContent = 'Sending…';
      btn.disabled = true;

      var spec = currentSpec();
      var r = state.result;
      var payload = {
        website: ($('#lf-website') && $('#lf-website').value) || '',
        _timestamp: ($('#lf-timestamp') && $('#lf-timestamp').value) || '',
        name: name,
        email: email,
        phone: phone,
        city: city,
        geoCity: geoCity(),
        serviceId: state.serviceId,
        spec: spec,
        estimateLabel: r.totalLabel,
        estimateLow: r.totalLow,
        estimateHigh: r.totalHigh,
        lines: r.lines,
        exclusions: r.exclusions,
        'cf-turnstile-response': (($('#lf-form input[name="cf-turnstile-response"]') || {}).value) || ''
      };

      fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (resp) {
          return resp.json().then(function (res) {
            if (res.success) {
              renderUnlockedSummary();
              renderConfirmation(res.crm);
            } else if (resp.status === 400) {
              showStepError(3, res.message || 'Please check the highlighted fields and try again.');
              btn.textContent = original;
              btn.disabled = false;
            } else { throw new Error(res.message); }
          });
        })
        .catch(function () {
          showStepError(3, 'Connection issue — please check your connection and try again, or call (818) 302-5614.');
          btn.textContent = original;
          btn.disabled = false;
        });
    });

    /* Confirmation panel + client-downloadable project summary (.txt). */
    function renderConfirmation(crm) {
      var panel = $('#wizard-confirmation');
      if (panel) {
        var note = $('#confirmation-note');
        if (note) {
          note.textContent = crm === 'fallback'
            ? 'Received! Our CRM is briefly unreachable, so your request was saved through our backup channel — a licensed electrician will still follow up within a few hours.'
            : 'Received! A licensed electrician will follow up within a few hours to confirm your exact price.';
        }
        panel.style.display = '';
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      var dlWrap = $('#summary-download-wrap'), dl = $('#summary-download');
      if (dlWrap) dlWrap.style.display = '';
      if (dl) { dl.style.display = ''; dl.onclick = downloadSummary; }
    }

    if ($('#wizard-reset')) {
      $('#wizard-reset').addEventListener('click', function () {
        var f = $('#lf-form'), b = $('#lf-submit');
        state.unlocked = false; state.result = null;
        if (f) f.reset();
        if (ts) ts.value = new Date().toISOString();
        if (b) { b.textContent = 'Unlock my estimate →'; b.disabled = false; }
        ['#estimate-unlocked','#wizard-confirmation','#summary-download-wrap'].forEach(function (s) {
          if ($(s)) $(s).style.display = 'none';
        });
        if ($('#estimate-locked')) $('#estimate-locked').style.display = '';
        clearStepError(3); showStep(1);
      });
    }

    function summaryText() {
      var r = state.result;
      var spec = currentSpec();
      var name = $('#lf-name').value.trim();
      var lines = [];
      lines.push('AMY ELECTRIC — PROJECT SUMMARY');
      lines.push('Licensed C-10 #981578 · EVITP #4051604 · (818) 302-5614');
      lines.push('Generated: ' + new Date().toLocaleString());
      lines.push('');
      lines.push('CUSTOMER');
      lines.push('  Name:  ' + name);
      lines.push('  Email: ' + $('#lf-email').value.trim());
      lines.push('  Phone: ' + $('#lf-phone').value.trim());
      if ($('#lf-city') && $('#lf-city').value.trim()) lines.push('  City:  ' + $('#lf-city').value.trim());
      lines.push('  Service area: ' + geoCity() + ', Greater Los Angeles');
      lines.push('');
      lines.push('PROJECT');
      lines.push('  Service: ' + r.lines[0].name + ' (' + state.serviceId + ')');
      lines.push('  Spec: ' + JSON.stringify(spec));
      lines.push('');
      lines.push('ESTIMATE: ' + r.totalLabel);
      r.lines.forEach(function (l) {
        lines.push('  - ' + l.name + (l.qty > 1 ? ' x ' + l.qty : '') +
          ': ' + money(l.low) + '–' + money(l.high));
      });
      if (r.exclusions.length) {
        lines.push('');
        lines.push('NOT INCLUDED (quoted separately):');
        r.exclusions.forEach(function (x) { lines.push('  - ' + x.name + ': ' + x.reason); });
      }
      if (r.notes.length) {
        lines.push('');
        r.notes.forEach(function (n) { lines.push('Note: ' + n); });
      }
      lines.push('');
      lines.push('This is a planning estimate, not a fixed bid. Final price confirmed on site visit.');
      return lines.join('\n');
    }

    function downloadSummary() {
      var blob = new Blob([summaryText()], { type: 'text/plain;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'amy-electric-project-summary.txt';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 1000);
    }
  }

  window.AMY_WIZARD = { init: init, getState: function () { return state; } };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
