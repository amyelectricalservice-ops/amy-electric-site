#!/usr/bin/env node
/* Unit tests for service-area.js (25-mile Winnetka radius & utility mapping).
 * Run: node --test scripts/test-service-area.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SHOP_LAT,
  SHOP_LON,
  SERVICE_RADIUS_MI,
  haversineMiles,
  cityUtility,
  evaluateServiceArea,
  checkZipServiceArea,
} from '../service-area.js';

describe('service-area 25-mile Winnetka radius', () => {
  it('computes ~0 miles at the Winnetka shop coordinates', () => {
    assert.equal(SERVICE_RADIUS_MI, 25);
    assert.equal(haversineMiles(SHOP_LAT, SHOP_LON, SHOP_LAT, SHOP_LON), 0);
  });

  it('classifies key Greater LA cities accurately relative to 25 miles', () => {
    const inside = [
      { city: 'Winnetka', latitude: '34.215', longitude: '-118.571', util: 'LADWP' },
      { city: 'Sherman Oaks', latitude: '34.148', longitude: '-118.458', util: 'LADWP' },
      { city: 'Burbank', latitude: '34.180', longitude: '-118.308', util: 'BWP' },
      { city: 'Glendale', latitude: '34.142', longitude: '-118.255', util: 'GWP' },
      { city: 'Santa Monica', latitude: '34.019', longitude: '-118.491', util: 'SCE' },
      { city: 'Beverly Hills', latitude: '34.073', longitude: '-118.400', util: 'SCE' },
      { city: 'Calabasas', latitude: '34.144', longitude: '-118.661', util: 'SCE' },
    ];
    for (const c of inside) {
      const res = evaluateServiceArea(c);
      assert.ok(res && res.inRadius, `${c.city} should be inside 25mi (got ${res && res.distanceMi})`);
      assert.equal(res.utility, c.util, `${c.city} utility`);
    }

    const outside = [
      { city: 'San Diego', latitude: '32.715', longitude: '-117.161' },
      { city: 'Long Beach', latitude: '33.770', longitude: '-118.193' },
    ];
    for (const c of outside) {
      const res = evaluateServiceArea(c);
      assert.ok(res && !res.inRadius, `${c.city} should be outside 25mi (got ${res && res.distanceMi})`);
      assert.equal(res.utility, null, `${c.city} outside radius should not claim a utility`);
    }
  });

  it('maps municipal and IOU utilities strictly', () => {
    assert.equal(cityUtility('Burbank'), 'BWP');
    assert.equal(cityUtility('Glendale'), 'GWP');
    assert.equal(cityUtility('Pasadena'), 'PWP');
    assert.equal(cityUtility('Santa Monica'), 'SCE');
    assert.equal(cityUtility('Culver City'), 'SCE');
    assert.equal(cityUtility('Sherman Oaks'), 'LADWP');
    assert.equal(cityUtility(''), null);
  });

  it('handles missing or malformed cf coordinates cleanly', () => {
    assert.equal(evaluateServiceArea(null), null);
    assert.equal(evaluateServiceArea({ city: 'Winnetka' }), null);
    assert.equal(evaluateServiceArea({ latitude: 'abc', longitude: '-118.5' }), null);
  });

  it('evaluates ZIP codes against the zero-D1 centroid table', () => {
    const win = checkZipServiceArea('91306');
    assert.equal(win.inRadius, true);
    assert.equal(win.utility, 'LADWP');
    const bur = checkZipServiceArea('91505');
    assert.equal(bur.inRadius, true);
    assert.equal(bur.utility, 'BWP');
    const sd = checkZipServiceArea('92101');
    assert.equal(sd.inRadius, false);
    assert.equal(sd.utility, null);
    const unk = checkZipServiceArea('99999');
    assert.equal(unk.known, false);
    assert.equal(checkZipServiceArea('abc'), null);
  });
});
