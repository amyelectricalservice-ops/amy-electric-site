/* AMY Electric — homepage quote widget (js/estimator-widget.js).
 *
 * Source for js/estimator.min.js. Edit THIS file, then run
 * scripts/build-estimator.py. Nothing hand-edits the built bundle.
 *
 * One widget, two steps: scope (service + 2-3 questions + live range) then
 * contact. The homepage used to carry THREE separate lead forms — this
 * widget, a 5-field "Request Service or an Estimate" form and a 4-field
 * "Detailed Estimate Form" inside a <details> — so every visitor had to
 * decide which form was the right one. Step 2 now posts to /api/contact
 * through js/src/03-forms.js like every other form on the site.
 *
 * Pricing comes only from published canonicals. Each row names its source:
 *   - Charger rows .......... ev-charger-installation.html, tesla-charger-installation.html
 *   - Panel row ............. panel-upgrade.html ($2,500-$4,500 incl. permit)
 *   - Rewiring tiers ........ whole-home-rewiring.html (by home size)
 * scripts/test-estimator.mjs asserts every row against js/src/05-estimate-data.js
 * so the widget cannot drift from the engine again.
 *
 * No question is pre-answered unless the answer is the cheapest common case
 * (the NEMA 14-50 card is visibly selected). Panel size, run length and home
 * size start blank on purpose: a pre-checked 100A panel used to add
 * $2,500-$4,500 to every EV quote, and a pre-checked "medium home" quoted
 * small houses at twice their published range.
 *
 * Usage (browser): auto-mounts on DOMContentLoaded
 * Usage (node):    require('./js/estimator-widget.js')
 */

(function (root, factory) {
  'use strict';
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.AMY_QUOTE_WIDGET = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '3.0.0';

  // Installed charger prices. The NEMA upper bound is the wider published
  // "charger circuit" scope ($350-$900); the outlet-only row is $350-$600.
  var PRICES = {
    'nema14-50': { baseLow: 350, baseHigh: 900, label: 'NEMA 14-50 Outlet', source: 'ev-charger-installation.html' },
    'tesla-wall': { baseLow: 500, baseHigh: 1200, label: 'Tesla Wall Connector', source: 'tesla-charger-installation.html' },
    'hardwired': { baseLow: 500, baseHigh: 1200, label: 'Hardwired EVSE', source: 'ev-charger-installation.html' }
  };

  var DISTANCE = {
    short: { low: 0, high: 0, label: '< 25 ft' },
    medium: { low: 100, high: 150, label: '25-50 ft' },
    long: { low: 200, high: 300, label: '> 50 ft' }
  };

  var PANEL = { low: 2500, high: 4500, label: '200A Panel Replacement', source: 'panel-upgrade.html' };

  // Mirrors SIZE_TIERS in js/src/05-estimate-data.js.
  var REWIRING_TIERS = {
    small: { low: 3000, high: 7000, label: 'Small home (1-2 BR, ~1,000 sq ft)', source: 'whole-home-rewiring.html' },
    medium: { low: 6000, high: 12000, label: 'Medium home (3 BR, ~1,500 sq ft)', source: 'whole-home-rewiring.html' },
    large: { low: 10000, high: 15000, label: 'Large home (4+ BR, 2,000+ sq ft)', source: 'whole-home-rewiring.html' },
    unsure: { low: 8000, high: 18000, label: 'Whole-home rewiring (size confirmed on site)', source: 'whole-home-rewiring.html' }
  };

  var OUTDOOR = { low: 50, high: 150 };
  var PANEL_UPGRADE_ADDER = { low: 2500, high: 4500 };
  var LADWP_REBATE_MAX = 1000;

  var SERVICES = {
    'ev-charger': { label: 'EV Charger Installation' },
    'panel-upgrade': { label: '200A Panel Upgrade' },
    'rewiring': { label: 'Whole-Home Rewiring' },
    'other': { label: 'Repair / Other Electrical' }
  };

  // Answer labels for the recap line and the owner's estimate assumptions.
  // Kept short: contact-handler.js truncates each assumption to 200 chars and
  // keeps at most 8.
  var CHARGER_LABELS = {
    'nema14-50': 'NEMA 14-50 outlet',
    'tesla-wall': 'Tesla Wall Connector',
    'hardwired': 'hardwired EVSE (J1772)'
  };
  var PANEL_LABELS = {
    '100a': '100A',
    '200a': '200A',
    'unsure': 'size not sure'
  };
  var DISTANCE_LABELS = {
    short: 'under 25 ft',
    medium: '25-50 ft',
    long: 'over 50 ft'
  };
  var SIZE_LABELS = {
    small: 'small home (1-2 BR, ~1,000 sq ft)',
    medium: 'medium home (3 BR, ~1,500 sq ft)',
    large: 'large home (4+ BR, 2,000+ sq ft)',
    unsure: 'home size to confirm on site'
  };
  var REASON_LABELS = {
    'add-ev': 'adding EV charging',
    'more-circuits': 'need more circuits or capacity',
    'old-panel': 'old or failing panel',
    unsure: 'reason not sure yet'
  };

  function money(n) {
    var s = String(Math.round(n));
    var out = '';
    while (s.length > 3) {
      out = ',' + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    return '$' + s + out;
  }

  /* Pure pricing. `state` is the widget's collected answers.
   * Returns {kind:'estimate', low, high, parts} or
   *         {kind:'custom', reason} — custom never hides the lead form. */
  function buildQuote(state) {
    state = state || {};
    var parts = [];
    var low = 0;
    var high = 0;

    if (state.service === 'ev-charger') {
      var p = PRICES[state.charger] || PRICES['nema14-50'];
      low = p.baseLow;
      high = p.baseHigh;
      parts.push(p.label + ': ' + money(low) + '-' + money(high));

      var d = DISTANCE[state.distance] || DISTANCE.short;
      if (d.low || d.high) {
        low += d.low;
        high += d.high;
        parts.push('Run length (' + d.label + '): +' + money(d.low) + '-' + money(d.high));
      }

      if (state.location === 'outdoor') {
        low += OUTDOOR.low;
        high += OUTDOOR.high;
        parts.push('Outdoor weatherproofing: +' + money(OUTDOOR.low) + '-' + money(OUTDOOR.high));
      }

      if (state.panel === '100a') {
        low += PANEL_UPGRADE_ADDER.low;
        high += PANEL_UPGRADE_ADDER.high;
        parts.push('100A to 200A panel upgrade: +' + money(PANEL_UPGRADE_ADDER.low) + '-' + money(PANEL_UPGRADE_ADDER.high));
      }
    } else if (state.service === 'panel-upgrade') {
      low = PANEL.low;
      high = PANEL.high;
      parts.push(PANEL.label + ': ' + money(low) + '-' + money(high));
      parts.push('Permit and inspection included');
    } else if (state.service === 'rewiring') {
      var t = REWIRING_TIERS[state.size] || REWIRING_TIERS.unsure;
      low = t.low;
      high = t.high;
      parts.push(t.label + ': ' + money(low) + '-' + money(high));
      parts.push('Permit and LADBS inspection handled');
    } else {
      return {
        kind: 'custom',
        reason: 'Repairs, lighting, generators, and panel work vary too much for a range we can stand behind.'
      };
    }

    if (state.service === 'ev-charger' && state.ladwpRebate) {
      var netLow = Math.max(0, low - LADWP_REBATE_MAX);
      var netHigh = Math.max(0, high - LADWP_REBATE_MAX);
      return {
        kind: 'estimate',
        low: low,
        high: high,
        parts: parts,
        rebate: LADWP_REBATE_MAX,
        netLow: netLow,
        netHigh: netHigh
      };
    }

    return { kind: 'estimate', low: low, high: high, parts: parts };
  }

  /* --------------------------- lead payload ---------------------------- */

  // Every question that changes the number must be answered before the widget
  // shows a range, otherwise a visitor sees the cheapest possible case and
  // leaves with a range we would never honour.
  function pricingReady(state) {
    state = state || {};
    if (state.service === 'ev-charger') return !!(state.charger && state.panel && state.distance);
    if (state.service === 'rewiring') return !!state.size;
    return true;
  }

  // First unanswered question for the chosen service, or '' when complete.
  // Panel-upgrade questions are owner context, not price inputs.
  function missingAnswer(state) {
    state = state || {};
    if (state.service === 'ev-charger') {
      if (!state.charger) return 'Choose a charger type.';
      if (!state.panel) return 'Choose your current panel size.';
      if (!state.distance) return 'Choose the distance from your panel.';
      return '';
    }
    if (state.service === 'panel-upgrade') {
      if (!state.serviceSize) return 'Choose your current service size.';
      if (!state.reason) return 'Choose what is driving the upgrade.';
      return '';
    }
    if (state.service === 'rewiring') return state.size ? '' : 'Choose your approximate home size.';
    return '';
  }

  // One human line for the step-2 recap, e.g.
  // "EV Charger Installation — Tesla Wall Connector · 200A · run 25-50 ft"
  function scopeSummary(state) {
    state = state || {};
    var bits = [];
    if (state.service === 'ev-charger') {
      if (state.charger) bits.push(CHARGER_LABELS[state.charger] || state.charger);
      if (state.panel) bits.push(PANEL_LABELS[state.panel] || state.panel);
      if (state.distance) bits.push('run ' + (DISTANCE_LABELS[state.distance] || state.distance));
      if (state.location === 'outdoor') bits.push('outdoor');
      if (state.ladwpRebate) bits.push('LADWP rebate included');
    } else if (state.service === 'panel-upgrade') {
      if (state.serviceSize) bits.push(PANEL_LABELS[state.serviceSize] || state.serviceSize);
      if (state.reason) bits.push(REASON_LABELS[state.reason] || state.reason);
    } else if (state.service === 'rewiring') {
      if (state.size) bits.push(SIZE_LABELS[state.size] || state.size);
    }
    var label = (SERVICES[state.service] || {}).label || state.service || '';
    return bits.length ? label + ' — ' + bits.join(' · ') : label;
  }

  // Printed by the owner email as "Estimate basis: ..." and stored as
  // estimate_json in D1. Never invents a number.
  function assumptionsFor(state) {
    state = state || {};
    var out = [];
    if (state.service === 'ev-charger') {
      if (state.charger) out.push('Charger: ' + (CHARGER_LABELS[state.charger] || state.charger));
      if (state.panel) out.push('Current panel: ' + (PANEL_LABELS[state.panel] || state.panel));
      if (state.distance) out.push('Panel-to-charger run: ' + (DISTANCE_LABELS[state.distance] || state.distance));
      if (state.location === 'outdoor') out.push('Outdoor mount: weatherproofing included');
      if (state.ladwpRebate) {
        var qRebate = buildQuote(state);
        out.push('LADWP Residential EV rebate toggled (up to $1,000, City of LA only; est. net ' + money(qRebate.netLow) + '-' + money(qRebate.netHigh) + ')');
      }
    } else if (state.service === 'panel-upgrade') {
      if (state.serviceSize) out.push('Current service: ' + (PANEL_LABELS[state.serviceSize] || state.serviceSize));
      if (state.reason) out.push('Reason: ' + (REASON_LABELS[state.reason] || state.reason));
      out.push('Like-for-like replacement in the existing panel location');
    } else if (state.service === 'rewiring') {
      if (state.size) out.push('Home size: ' + (SIZE_LABELS[state.size] || state.size));
    }
    return out;
  }

  function permitNoteFor(state) {
    state = state || {};
    if (state.service === 'panel-upgrade') return 'Permit and inspection included.';
    if (state.service === 'rewiring') return 'Permit and LADBS inspection handled by AMY Electric.';
    if (state.service === 'ev-charger') return 'Permit and inspection fees vary by city and are confirmed on your final quote.';
    return '';
  }

  /* The `estimate` hidden field value, or null when nothing honest can be
   * attached. contact-handler.js/parseEstimate() silently drops anything that
   * is not a finite low<=high range, so this must never guess. */
  function leadEstimate(state) {
    state = state || {};
    if (!pricingReady(state) || missingAnswer(state)) return null;
    var q = buildQuote(state);
    if (q.kind !== 'estimate') return null;
    return {
      service: (SERVICES[state.service] || {}).label || state.service || '',
      rangeLow: Math.round(q.low),
      rangeHigh: Math.round(q.high),
      currency: 'USD',
      assumptions: assumptionsFor(state),
      permitNote: permitNoteFor(state),
      generatedBy: 'homepage quote widget v' + VERSION + ' (indicative; confirm on site)'
    };
  }

  /* Complete estimator state + pricing snapshot for /api/quote-lead. */
  function estimatorSnapshot(state) {
    state = state || {};
    var q = buildQuote(state);
    var svcLabel = (SERVICES[state.service] || {}).label || state.service || '';
    var out = {
      service: state.service || '',
      serviceLabel: svcLabel,
      charger: state.charger || '',
      chargerLabel: CHARGER_LABELS[state.charger] || '',
      panel: state.panel || state.serviceSize || '',
      panelLabel: PANEL_LABELS[state.panel || state.serviceSize] || '',
      distance: state.distance || '',
      distanceLabel: DISTANCE_LABELS[state.distance] || '',
      location: state.location || 'indoor',
      ladwpRebate: Boolean(state.service === 'ev-charger' && state.ladwpRebate),
      size: state.size || '',
      serviceSize: state.serviceSize || '',
      reason: state.reason || '',
      scopeSummary: scopeSummary(state),
      grossLow: null,
      grossHigh: null,
      netLow: null,
      netHigh: null,
      displayRange: 'Custom quote (on-site / phone review)'
    };
    if (q.kind === 'estimate' && pricingReady(state)) {
      out.grossLow = Math.round(q.low);
      out.grossHigh = Math.round(q.high);
      if (q.rebate) {
        out.netLow = Math.round(q.netLow);
        out.netHigh = Math.round(q.netHigh);
        out.displayRange = money(q.low) + ' – ' + money(q.high) + ' gross (est. ' + money(q.netLow) + ' – ' + money(q.netHigh) + ' net after LADWP -$1,000 rebate)';
      } else {
        out.displayRange = money(q.low) + ' – ' + money(q.high);
      }
    }
    return out;
  }

  /* ----------------------------- browser UI ----------------------------- */

  function mount() {
    var rootEl = document.getElementById('quote-estimator');
    if (!rootEl) return;

    // No panel/run/size answer until the visitor picks one. See the note at
    // the top of this file — those defaults were inflating quotes.
    var state = { service: 'ev-charger', charger: 'nema14-50', panel: '', distance: '', location: 'indoor', ladwpRebate: false, size: '', serviceSize: '', reason: '' };

    if (typeof window !== 'undefined' && window.location && window.location.search && typeof URLSearchParams === 'function') {
      var preSvc = new URLSearchParams(window.location.search).get('service');
      if (preSvc && SERVICES[preSvc]) {
        state.service = preSvc;
        Array.prototype.forEach.call(rootEl.querySelectorAll('.qe-svc-card'), function (c) {
          c.classList.toggle('selected', c.getAttribute('data-value') === preSvc);
        });
      }
    }

    var steps = rootEl.querySelectorAll('.qe-step');
    var dots = rootEl.querySelectorAll('.qe-dot');
    var labels = rootEl.querySelectorAll('.qe-step-label');
    var live = document.getElementById('qe-live');
    var liveLabel = document.getElementById('qe-live-label');
    var liveValue = document.getElementById('qe-live-value');
    var liveNet = document.getElementById('qe-live-net');
    var liveNote = document.getElementById('qe-live-note');
    var liveParts = document.getElementById('qe-live-parts');
    var recap = document.getElementById('qe-recap');
    var recapPrice = document.getElementById('qe-recap-price');
    var stepError = document.getElementById('qe-step-error');

    function each(nodes, fn) { Array.prototype.forEach.call(nodes, fn); }

    function applyVisibility() {
      each(rootEl.querySelectorAll('[data-for]'), function (block) {
        var allowed = (block.getAttribute('data-for') || '').split(' ');
        block.hidden = allowed.indexOf(state.service) === -1;
      });
    }

    function show(n, scroll) {
      each(steps, function (s, i) { s.classList.toggle('active', i + 1 === n); });
      each(dots, function (d, i) { d.classList.toggle('active', i + 1 <= n); });
      each(labels, function (l, i) { l.classList.toggle('active', i + 1 <= n); });
      if (n === 2) renderRecap();
      if (scroll) rootEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function renderLive() {
      if (!live || !liveValue) return;
      var quote = buildQuote(state);
      liveParts.replaceChildren();
      if (liveNet) {
        liveNet.hidden = true;
        liveNet.replaceChildren();
      }

      if (quote.kind === 'custom') {
        if (liveLabel) liveLabel.textContent = 'Your estimated range';
        liveValue.textContent = 'Custom quote';
        liveNote.textContent = quote.reason + ' Share your details on the next step for a quick written price.';
        live.className = 'qe-live is-custom';
        return;
      }

      if (!pricingReady(state)) {
        if (liveLabel) liveLabel.textContent = 'Your estimated range';
        liveValue.textContent = 'Your range appears here';
        liveNote.textContent = missingAnswer(state) + ' Takes 10 seconds — no contact info needed.';
        live.className = 'qe-live is-pending';
        return;
      }

      if (quote.rebate) {
        if (liveLabel) liveLabel.textContent = 'Estimated gross installation';
        liveValue.textContent = money(quote.low) + ' – ' + money(quote.high);
        if (liveNet) {
          var netLbl = document.createElement('span');
          netLbl.className = 'qe-net-label';
          netLbl.textContent = 'Est. net after up to $1,000 LADWP rebate';
          var netVal = document.createElement('strong');
          netVal.className = 'qe-net-value';
          netVal.textContent = money(quote.netLow) + ' – ' + money(quote.netHigh);
          liveNet.appendChild(netLbl);
          liveNet.appendChild(netVal);
          liveNet.hidden = false;
        }
        liveNote.textContent = 'Gross install range shown above — net estimate reflects up to $1,000 LADWP rebate (City of LA customers only). Exact written price confirmed before work starts.';
      } else {
        if (liveLabel) liveLabel.textContent = 'Your estimated range';
        liveValue.textContent = money(quote.low) + ' – ' + money(quote.high);
        liveNote.textContent = 'Typical LA range for this scope. Final price confirmed in writing before work starts — no surprises.';
      }
      live.className = 'qe-live';
      var ul = document.createElement('ul');
      ul.className = 'qe-live-list';
      for (var i = 0; i < quote.parts.length; i += 1) {
        var li = document.createElement('li');
        var chk = document.createElement('span');
        chk.className = 'qe-check';
        chk.setAttribute('aria-hidden', 'true');
        chk.textContent = '\u2713';
        var txt = document.createElement('span');
        txt.textContent = quote.parts[i];
        li.appendChild(chk);
        li.appendChild(txt);
        ul.appendChild(li);
      }
      if (quote.rebate) {
        var rLi = document.createElement('li');
        rLi.className = 'qe-live-rebate-item';
        var rChk = document.createElement('span');
        rChk.className = 'qe-check';
        rChk.setAttribute('aria-hidden', 'true');
        rChk.textContent = '\u2713';
        var rTxt = document.createElement('span');
        rTxt.textContent = 'LADWP Residential EV Charger Rebate (City of LA): up to -$1,000';
        rLi.appendChild(rChk);
        rLi.appendChild(rTxt);
        ul.appendChild(rLi);
      }
      liveParts.replaceChildren(ul);
    }

    function renderRecap() {
      if (recap) recap.textContent = scopeSummary(state);
      if (recapPrice) {
        var quote = buildQuote(state);
        if (quote.kind === 'estimate' && pricingReady(state)) {
          recapPrice.textContent = quote.rebate
            ? money(quote.low) + ' – ' + money(quote.high) + ' gross · est. ' + money(quote.netLow) + ' – ' + money(quote.netHigh) + ' net after LADWP rebate'
            : money(quote.low) + ' – ' + money(quote.high) + ' indicative';
        } else {
          recapPrice.textContent = '';
        }
      }
    }

    // Hidden fields are refreshed on every answer, never on submit: 03-forms.js
    // registers its listener before this lazy bundle loads, so a submit-time
    // sync could race it.
    function syncHidden() {
      var svc = document.getElementById('quote-service');
      if (svc) svc.value = state.service || '';
      var est = document.getElementById('quote-estimate');
      if (est) {
        var payload = leadEstimate(state);
        est.value = payload ? JSON.stringify(payload) : '';
      }
      var st = document.getElementById('quote-state');
      if (st) {
        st.value = JSON.stringify(estimatorSnapshot(state));
      }
      renderRecap();
    }

    function afterAnswer() {
      renderLive();
      syncHidden();
      // Clear the "choose …" nag the moment the visitor fixes it.
      if (stepError && stepError.style.display === 'block' && !missingAnswer(state)) setStepError('');
    }

    function setStepError(message) {
      if (!stepError) return;
      stepError.textContent = message || '';
      stepError.style.display = message ? 'block' : 'none';
    }

    // --- service cards: select + reveal that service's questions
    each(rootEl.querySelectorAll('.qe-svc-card'), function (card) {
      card.addEventListener('click', function () {
        each(rootEl.querySelectorAll('.qe-svc-card'), function (c) { c.classList.remove('selected'); });
        card.classList.add('selected');
        state.service = card.getAttribute('data-value');
        setStepError('');
        applyVisibility();
        afterAnswer();
      });
    });

    // --- radios (charger type is a button group, handled below)
    each(rootEl.querySelectorAll('.qe-step input[type="radio"]'), function (radio) {
      var key = radio.name === 'service_size' ? 'serviceSize' : radio.name;
      if (radio.checked) state[key] = radio.value;
      radio.addEventListener('change', function () {
        if (!radio.checked) return;
        state[key] = radio.value;
        afterAnswer();
      });
    });

    // --- charger type buttons
    each(rootEl.querySelectorAll('.qe-charger-btn'), function (btn) {
      btn.addEventListener('click', function () {
        each(rootEl.querySelectorAll('.qe-charger-btn'), function (b) { b.classList.remove('selected'); });
        btn.classList.add('selected');
        state.charger = btn.getAttribute('data-value');
        afterAnswer();
      });
    });

    // --- outdoor modifier (the only optional answer)
    var outdoor = document.getElementById('qe-outdoor');
    if (outdoor) {
      outdoor.addEventListener('change', function () {
        state.location = outdoor.checked ? 'outdoor' : 'indoor';
        afterAnswer();
      });
    }

    // --- LADWP rebate toggle (EV charger only)
    var ladwpRebate = document.getElementById('qe-ladwp-rebate');
    if (ladwpRebate) {
      state.ladwpRebate = !!ladwpRebate.checked;
      ladwpRebate.addEventListener('change', function () {
        state.ladwpRebate = ladwpRebate.checked;
        afterAnswer();
      });
    }

    // --- step navigation
    rootEl.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-qe]') : null;
      if (!btn || !rootEl.contains(btn)) return;
      if (btn.getAttribute('data-qe') === 'to-step-2') {
        var missing = missingAnswer(state);
        setStepError(missing);
        if (missing) return;
        show(2, true);
      } else if (btn.getAttribute('data-qe') === 'back-to-1') {
        setStepError('');
        show(1, true);
      }
    });

    applyVisibility();
    renderLive();
    syncHidden();
    show(1);
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mount);
    } else {
      mount();
    }
  }

  return {
    VERSION: VERSION,
    PRICES: PRICES,
    DISTANCE: DISTANCE,
    PANEL: PANEL,
    REWIRING_TIERS: REWIRING_TIERS,
    SERVICES: SERVICES,
    LADWP_REBATE_MAX: LADWP_REBATE_MAX,
    buildQuote: buildQuote,
    leadEstimate: leadEstimate,
    estimatorSnapshot: estimatorSnapshot,
    pricingReady: pricingReady,
    missingAnswer: missingAnswer,
    scopeSummary: scopeSummary,
    assumptionsFor: assumptionsFor,
    permitNoteFor: permitNoteFor,
    money: money,
    mount: mount
  };
}));
