# AMY Electric — Lead Acquisition Automation Monitoring

**Monitoring Period**: 2-3 weeks (starting Nov 23, 2026)  
**Purpose**: Collect data on lead scoring effectiveness, permit monitoring, and commercial lead routing  
**Goal**: Inform refinements after observation period; no code changes needed during monitoring

---

## Weekly Monitoring Template

Copy this section and fill in each week. Save as `monitoring-week-XX.md` or append to this file.

### Week of: `[date]`

| Metric | Value | Delta vs. Prior Week | Notes |
|---|---|---|---|
| **Total leads in D1** | | | |
| New leads this week | | | Form submissions with `created_at` in current monitoring week; delta vs. prior week |
| Unscored leads (score = 0 or NULL) | | | Should be ~0 after cron runs; delta shows change from prior week |
| Auto-scoring rate | [%] | | % of new leads that received auto-score from cron; target ≥90% |
| **Lead age (days in DB)** | | | |
| Avg days since created_at | [days] | | How old leads are; stale leads (>30 days) need review |
| Oldest lead: [days] days | | | Oldest lead still active; >60 days needs cleanup |
| **Score distribution** | | | |
| Min score | | | |
| Max score | | | |
| Avg score | | | |
| Score 0-39 (standard) | [count] | | Expected ~50-60% of volume |
| Score 40-69 (normal) | [count] | | Expected ~30-40% of volume |
| Score 70-100 (high-priority) | [count] | | Expected ~10% of volume; get accelerated follow-up |
| **Urgency classification** | | | |
| Emergency | [count] | | Keyword: sparking, smoking, fire, shock, exposed wire, water leak, no power, etc. |
| Same-day | [count] | | Keyword: same-day, today, asap, urgent, right away, immediately |
| Planning | [count] | | Keyword: quote, estimate, planning, remodel, renovation, next month, future, budget |
| **Permit monitoring** | | | |
| Leads with pending permits | [count] | | `permit_handling = 'separate'` and `permitId IS NOT NULL` |
| Avg days-until-due | [days] | | From `monitorPermits()` output; ≤7 days = high priority |
| Min days-until-due | [days] | | Most urgent permit (fewest days remaining) |
| Max days-until-due | [days] | | Least urgent permit (most days remaining) |
| **Commercial leads** | | | |
| Commercial leads (any score) | [count] | | Segment = 'commercial' |
| Commercial leads score >= 50 | [count] | | Flagged for HubSpot sync priority |
| Avg commercial score | [decimal] | | |
| **Top services this week** | | | |
| 1. `[service]` — [count] leads | | | Most common service selections this week |
| 2. `[service]` — [count] leads | | | |
| 3. `[service]` — [count] leads | | | |
| **UTM/source tracking** (if available in leads table) | | | |
| Top utm_source | [value] | | Which traffic source generates highest-score leads |
| Top utm_medium | [value] | | organic, cpc, referral, email, etc. |

---

### Weekly Data Collection Script

Run this script each week (preferably Monday after cron executes) to auto-populate metrics:

```bash
#!/bin/bash
# weekly-lead-metrics.sh — gather D1 lead metrics for monitoring

CDIR="$(cd "$(dirname "$0")" && pwd)"
REPORT="$CDIR/monitoring-week-$(date +%G-W%V).md"

echo "## Week of $(date '+%B %d, %Y')" > "$REPORT"
echo "" >> "$REPORT"
echo "| Metric | Value | Notes |" >> "$REPORT"
echo "|---|---|---|" >> "$REPORT"
echo "| Total leads | \`$(parse_cnt "SELECT COUNT(*) FROM leads")\` | |"
echo "| Unscored leads | \`$(parse_cnt "SELECT COUNT(*) FROM leads WHERE score IS NULL OR score = 0")\` | |"
echo "| High-score (>=50) | \`$(parse_cnt "SELECT COUNT(*) FROM leads WHERE score >= 50")\` | |"
echo "| Very high-score (>=70) | \`$(parse_cnt "SELECT COUNT(*) FROM leads WHERE score >= 70")\` | | | Leads with score >=70 get accelerated follow-up |"
echo "| Auto-scoring rate | [%] | | % of new leads that received auto-score from cron; target ≥90% |"
echo "| Avg days since created_at | [days] | | How old leads are; stale leads (>30 days) need review |"
echo "| Oldest lead: [days] days | | | Oldest lead still active; >60 days needs cleanup |"
echo "" >> "$REPORT"

echo "### Score Distribution" >> "$REPORT"
echo "| Score | Count |" >> "$REPORT"
echo "|---|---|" >> "$REPORT"
npx wrangler d1 execute --remote amy-electric-crm --command "SELECT score, COUNT(*) FROM leads GROUP BY score ORDER BY score DESC" 2>&1 | grep -v "served_by\|timings\|duration\|changes\|last_row_id\|changed_db\|size_after\|rows_read\|rows_written\|total_attempts" | while read -r line; do
  score=$(echo "$line" | grep -o '"score": [0-9]*' | head -1 | cut -d' ' -f2)
  cnt=$(echo "$line" | grep -o '"COUNT\*": [0-9]*' | head -1 | cut -d' ' -f2)
  echo "| $score | $cnt |" >> "$REPORT"
done

echo "" >> "$REPORT"

echo "### Urgency Distribution" >> "$REPORT"
npx wrangler d1 execute --remote amy-electric-crm --command "SELECT urgency, COUNT(*) FROM leads GROUP BY urgency" 2>&1 | grep -v "served_by\|timings\|duration\|changes\|last_row_id\|changed_db\|size_after\|rows_read\|rows_written\|total_attempts" | while read -r line; do
  urg=$(echo "$line" | grep -o '"urgency": "[^"]*"' | head -1 | cut -d'"' -f2)
  cnt=$(echo "$line" | grep -o '"COUNT\*": [0-9]*' | head -1 | cut -d' ' -f2)
  echo "| $urg | $cnt |" >> "$REPORT"
done

echo "" >> "$REPORT"

echo "### Permit Monitoring" >> "$REPORT"
npx wrangler d1 execute --remote amy-electric-crm --command "SELECT id, permitId, permit_handling, created_at FROM leads WHERE permitId IS NOT NULL AND permit_handling = 'separate' ORDER BY created_at ASC LIMIT 10" 2>&1 | grep -v "served_by\|timings\|duration\|changes\|last_row_id\|changed_db\|size_after\|rows_read\|rows_written\|total_attempts" | head -10 | while read -r line; do
  id=$(echo "$line" | grep -o '"id": [0-9]*' | head -1 | cut -d' ' -f2)
  pid=$(echo "$line" | grep -o '"permitId": "[^"]*"' | head -1 | cut -d'"' -f2 | tr -d '"')
  ph=$(echo "$line" | grep -o '"permit_handling": "[^"]*"' | head -1 | cut -d'"' -f2)
  echo "| Lead $id | Permit $pid | $ph |" >> "$REPORT"
done

echo "" >> "$REPORT"

echo "### Commercial Leads" >> "$REPORT"
npx wrangler d1 execute --remote amy-electric-crm --command "SELECT id, score, service, city FROM leads WHERE segment = 'commercial' ORDER BY score DESC LIMIT 10" 2>&1 | grep -v "served_by\|timings\|duration\|changes\|last_row_id\|changed_db\|size_after\|rows_read\|rows_written\|total_attempts" | head -10 | while read -r line; do
  id=$(echo "$line" | grep -o '"id": [0-9]*' | head -1 | cut -d' ' -f2)
  sc=$(echo "$line" | grep -o '"score": [0-9]*' | head -1 | cut -d' ' -f2)
  sv=$(echo "$line" | grep -o '"service": "[^"]*"' | head -1 | cut -d'"' -f2)
  ct=$(echo "$line" | grep -o '"city": "[^"]*"' | head -1 | cut -d'"' -f2)
  echo "| Lead $id | Score $sc | $sv | $ct |" >> "$REPORT"
done

echo "" >> "$REPORT"
echo "---" >> "$REPORT"
echo "*Run this script each week to auto-generate the monitoring report. Add notes in the template above.*" >> "$REPORT"
```

---

### Metric Definitions

| Metric | Definition | Target/Threshold |
|---|---|---|
| **Total leads** | All leads in D1 `leads` table | Grows weekly form submissions |
| **Unscored leads** | Leads with `score IS NULL OR score = 0` | Ideally **0** after cron runs (auto-scoring works) |
| **Auto-scoring rate** | % of new leads that received a score from cron | **≥90%** — if lower, review `scoreLead()` inputs |
| **Score 0-39** | Standard priority leads | Expected ~50-60% of volume |
| **Score 40-69** | Normal priority leads | Expected ~30-40% of volume |
| **Score 70-100** | High-priority leads | Expected ~10% of volume; get accelerated follow-up |
| **Emergency urgency** | Form contains emergency keywords | Response: 15 min follow-up |
| **Same-day urgency** | Form contains same-day keywords | Response: 2-hour follow-up |
| **Planning urgency** | Form contains planning keywords | Response: next-day follow-up |
| **Pending permits** | Leads with `permit_handling = 'separate'` and `permitId IS NOT NULL` | Monitor for days-until-due |
| **Days-until-due** | Days remaining until permit deadline | **≤7 days**: high priority notification |
| **Commercial leads (any)** | Leads with `segment = 'commercial'` | Grows with B2B marketing |
| **Commercial score >= 50** | High-value commercial leads | Flagged for HubSpot sync priority |
| **Top services** | Most-common service selections | Inform service offering adjustments |

---

### Refinement Triggers (After 2-3 Weeks)

Consider code refinements if observed metrics fall outside thresholds:

| Observation | Threshold | Recommended Action |
|---|---|---|
| Auto-scoring rate < 90% | < 90% | Review `scoreLead()` input fields in `crm-cron.js`; add missing fields to form submissions |
| Score 70+ count < 5% | < 5% | Adjust `scoreLead()` weighting or `COMMERCIAL_EMERGENCY_RE` regex patterns |
| Emergency leads > 20% of volume | > 20% | Consider adding more emergency keywords to `EMERGENCY_RE` in `lead-store.js` |
| Permit monitoring > 15 leads/week | > 15 | Narrow 30-day window in `monitorPermits()` or add `permit_deadline` field |
| Commercial leads score avg < 40 | < 40 | Adjust `COMMERCIAL_RE` regex or add commercial-specific score boosters |
| Many "planning" urgency leads | > 40% | Add planning to follow-up cadence (currently only emergency/same-day accelerated) |

---

### Monitoring Schedule

| Day | Action |
|---|---|
| **Monday 00:00 UTC** | Cron `runLeadCron()` runs automatically — auto-scoring, permit monitoring, follow-up digest |
| **Monday 09:00 UTC** | Run `weekly-lead-metrics.sh` — generates weekly markdown report |
| **Monday 10:00 UTC** | Review weekly report; note any patterns or concerns |
| **Wednesday** | Quick check: any new leads with unusual patterns? |
| **Friday EOD** | Confirm cron ran successfully; note week-over-week changes |
| **End of Week 3** | Synthesize all weeks; decide on refinements (if any) |

---

### Notes & Observations

**Week 1 (Nov 23-29, 2026):**

- Total leads: 3 (baseline; pre-existing from before Phase 2)
- All 3 leads already had scores (unscored: 0%)
- Score distribution: 51 (1 lead), 40 (1 lead), 30 (1 lead)
- Urgency: all 3 classified as "planning"
- Segments: all 3 residential
- Services: 2 ev-charger, 1 other
- Permits: 0 pending
- Commercial: 0

**Week 2 (Nov 30-Dec 6, 2026):**

- Total leads: `[count]`
- Unscored: `[count]` ([%])
- Auto-scoring rate: `[%]`
- [Add observations]

**Week 3 (Dec 7-13, 2026):**

- Total leads: `[count]`
- Unscored: `[count]` ([%])
- Auto-scoring rate: `[%]`
- [Add observations]

**End-of-Period Synthesis (Dec 14, 2026):**

- Key findings: [summarize patterns]
- Recommended refinements: [list code changes if needed, or "none — system operating as expected"]
- Monitoring continuation: [continue, adjust frequency, or pause]

---

**This monitoring template is part of Phase 5 deliverables.** All 9 pre-push gates continue to pass. No code changes are required during the observation period — this template is for data collection only.

*Last generated: [date]*  
*Monitoring period: 2-3 weeks from Nov 23, 2026*  
*Contact: review lead acquisition automation effectiveness*