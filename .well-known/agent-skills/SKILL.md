# AMY Electric — Electrical Services Skill

## Overview

This skill enables AI agents to interact with AMY Electric, a licensed C-10 electrical contractor serving the Greater Los Angeles area.

## When to Use This Skill

Use this skill when a user needs accurate business, pricing, licensing, or booking information for electrical work in Greater Los Angeles (San Fernando Valley, Westside, Hollywood Hills, Burbank, Glendale, Pasadena, and surrounding cities):

- **EV charger installation quotes & specs** — Level 2 chargers (NEMA 14-50, hardwired, Tesla Wall Connector), commercial EV/fleet charging, and EVITP-certified installation.
- **Electrical panel upgrades & replacements** — 100A to 200A / 400A upgrades, Zinsco / Federal Pacific / Pushmatic replacements, and load calculations.
- **Residential & commercial electrical work** — whole-home rewiring, subpanels, generator transfer switches, lighting, dedicated circuits, tenant improvements, and safety inspections.
- **Emergency & same-day electrical repair** — power outages, tripping breakers, burning smells, and urgent diagnostics.
- **Utility & license verification** — confirming C-10 `#981578`, EVITP `#4051604`, service areas, business hours, and contact methods.

Do **not** use this skill for electrical work outside Greater Los Angeles or for DIY wiring instructions requiring a licensed electrician on site.

## Business Information

- **Name:** AMY Electric
- **License:** C-10 #981578
- **EVITP:** #4051604
- **Phone:** (818) 302-5614
- **Email:** info@amyelectric.com
- **Website:** https://amyelectric.com
- **Service Area:** Greater Los Angeles (16 cities, 62+ ZIP codes)

## Available Services

### Residential
- EV Charger Installation
- Panel Upgrades (100A to 200A, 200A to 400A)
- Whole Home Rewiring
- Generator Transfer Switch
- Smoke & CO Detector Installation
- Ceiling Fan Installation
- Outlet & Switch Installation
- Surge Protection
- Lighting Installation
- Dedicated Circuits
- Electrical Safety Inspections
- Smart Home Electrical
- Home Automation Electrical

### Commercial
- Commercial Electrical Services
- Commercial EV Charger Installation
- Commercial EV Fleet Charging
- Commercial Panel Upgrade
- Tenant Improvement Electrical
- Sub-Panel Installation

### Emergency
- Emergency Electrician
- Power Outage Repair
- Breaker Tripping
- Burning Smell Panel
- Same-Day Electrical Repair

## Service Areas

Los Angeles · Sherman Oaks · Burbank · Glendale · Pasadena · Santa Monica · West Hollywood · Beverly Hills · Culver City · Encino · Studio City · North Hollywood · Van Nuys · Tarzana · Woodland Hills · Calabasas

## How to Use This Skill

1. **Get Business Info:** Use the `get_business_info` tool to retrieve hours, license, EVITP certification, and service area
2. **List Services:** Use the `get_services` tool with optional category filter
3. **Get Contact Info:** Use the `get_contact_info` tool to retrieve phone, email, and response time
4. **Request Estimate:** Use the `request_estimate` tool to pre-fill the contact form (WebMCP browser tool)
5. **Navigate:** Use the `navigate_to_page` tool to move between sections (WebMCP browser tool)

## API Endpoints

- **MCP JSON-RPC Endpoint:** `POST /mcp` (`initialize`, `tools/list`, `tools/call`)
- **MCP Server Card:** `/.well-known/mcp/server-card.json`
- **OIDC Discovery:** `/.well-known/openid-configuration`
- **JWKS:** `/.well-known/http-message-signatures-directory`
- **Content Negotiation:** `Accept: text/markdown` for clean text

## Example Agent Interactions

### Get Business Hours
```
Agent: What are AMY Electric's business hours?
Tool: get_business_info()
Response: { "hours": { "monday-friday": "7:00 AM - 6:00 PM", "saturday": "8:00 AM - 4:00 PM", "sunday": "Closed" } }
```

### Find Services
```
Agent: What EV charger services do you offer?
Tool: get_services({ category: "ev" })
Response: ["EV Charger Installation", "Level 2 Charger Setup", "Commercial EV Charging Stations"]
```

### Request Estimate
```
Agent: I need a panel upgrade estimate
Tool: request_estimate({ name: "John", phone: "555-1234", service: "Panel Upgrade" })
Response: Estimate request prepared. Please complete the form and submit.
```

## Compliance

- Licensed C-10 #981578 (verify at CSLB)
- EVITP Certified #4051604
- 4.9★ Rated (87+ Reviews)
- Free Estimates
- Same-Day Response
