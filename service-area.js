/* AMY Electric — 25-mile service radius & utility helper (service-area.js).
 *
 * Pure, dependency-free helper running inside Cloudflare Workers Free Tier
 * (<0.1 ms CPU, zero D1 reads, zero external API calls).
 * Base shop: 20628 Londelius St, Winnetka, CA 91306 (34.22281, -118.58241).
 */

export const SHOP_LAT = 34.22281;
export const SHOP_LON = -118.58241;
export const SHOP_ZIP = '91306';
export const SHOP_CITY = 'Winnetka';
export const SERVICE_RADIUS_MI = 25;

// Exact municipal/IOU utility mapping for Greater Los Angeles cities.
// Never report LADWP for non-City-of-LA jurisdictions.
const MUNICIPAL_UTILITY = new Map([
  ['burbank', 'BWP'],
  ['glendale', 'GWP'],
  ['pasadena', 'PWP'],
]);

const SCE_CITIES = new Set([
  'agoura hills', 'alhambra', 'arcadia', 'bellflower', 'beverly hills',
  'calabasas', 'carson', 'cerritos', 'covina', 'culver city', 'downey',
  'el segundo', 'hawthorne', 'hermosa beach', 'hidden hills', 'inglewood',
  'la canada flintridge', 'la crescenta', 'long beach', 'malibu',
  'manhattan beach', 'monrovia', 'oak park', 'redondo beach',
  'san fernando', 'san gabriel', 'santa clarita', 'santa monica',
  'simi valley', 'south pasadena', 'temple city', 'thousand oaks',
  'torrance', 'west covina', 'west hollywood', 'westlake village',
]);

// Compact representative centroid table for common ZIP codes (zero D1 reads).
const ZIP_CENTROIDS = {
  '91306': [34.215, -118.571, 'Winnetka'],
  '91303': [34.201, -118.598, 'Canoga Park'],
  '91304': [34.223, -118.613, 'Canoga Park'],
  '91307': [34.201, -118.640, 'West Hills'],
  '91311': [34.260, -118.600, 'Chatsworth'],
  '91316': [34.160, -118.500, 'Encino'],
  '91324': [34.240, -118.555, 'Northridge'],
  '91325': [34.236, -118.518, 'Northridge'],
  '91326': [34.274, -118.556, 'Porter Ranch'],
  '91335': [34.201, -118.536, 'Reseda'],
  '91340': [34.286, -118.438, 'San Fernando'],
  '91343': [34.236, -118.477, 'North Hills'],
  '91344': [34.282, -118.502, 'Granada Hills'],
  '91345': [34.268, -118.463, 'Mission Hills'],
  '91352': [34.226, -118.374, 'Sun Valley'],
  '91356': [34.169, -118.541, 'Tarzana'],
  '91364': [34.168, -118.605, 'Woodland Hills'],
  '91367': [34.181, -118.605, 'Woodland Hills'],
  '91302': [34.144, -118.661, 'Calabasas'],
  '91301': [34.148, -118.761, 'Agoura Hills'],
  '91361': [34.146, -118.817, 'Westlake Village'],
  '91362': [34.181, -118.838, 'Thousand Oaks'],
  '91321': [34.379, -118.536, 'Santa Clarita'],
  '91355': [34.416, -118.560, 'Santa Clarita'],
  '91401': [34.179, -118.428, 'Van Nuys'],
  '91403': [34.148, -118.458, 'Sherman Oaks'],
  '91405': [34.201, -118.448, 'Van Nuys'],
  '91406': [34.198, -118.492, 'Van Nuys'],
  '91423': [34.146, -118.428, 'Sherman Oaks'],
  '91436': [34.157, -118.487, 'Encino'],
  '91501': [34.186, -118.308, 'Burbank'],
  '91502': [34.175, -118.313, 'Burbank'],
  '91504': [34.204, -118.327, 'Burbank'],
  '91505': [34.171, -118.348, 'Burbank'],
  '91506': [34.169, -118.327, 'Burbank'],
  '91601': [34.168, -118.374, 'North Hollywood'],
  '91602': [34.152, -118.361, 'North Hollywood'],
  '91604': [34.143, -118.393, 'Studio City'],
  '91605': [34.208, -118.398, 'North Hollywood'],
  '91606': [34.187, -118.387, 'North Hollywood'],
  '91607': [34.164, -118.398, 'Valley Village'],
  '91201': [34.165, -118.282, 'Glendale'],
  '91202': [34.166, -118.260, 'Glendale'],
  '91203': [34.144, -118.258, 'Glendale'],
  '91205': [34.132, -118.241, 'Glendale'],
  '91206': [34.160, -118.228, 'Glendale'],
  '91208': [34.193, -118.234, 'Glendale'],
  '91214': [34.225, -118.243, 'La Crescenta'],
  '91101': [34.144, -118.141, 'Pasadena'],
  '91103': [34.165, -118.163, 'Pasadena'],
  '91104': [34.170, -118.128, 'Pasadena'],
  '91105': [34.133, -118.164, 'Pasadena'],
  '91106': [34.144, -118.117, 'Pasadena'],
  '91107': [34.153, -118.086, 'Pasadena'],
  '90024': [34.063, -118.435, 'Westwood'],
  '90025': [34.045, -118.445, 'West Los Angeles'],
  '90028': [34.100, -118.327, 'Hollywood'],
  '90036': [34.069, -118.352, 'Los Angeles'],
  '90046': [34.098, -118.362, 'West Hollywood'],
  '90049': [34.068, -118.481, 'Brentwood'],
  '90064': [34.034, -118.427, 'Rancho Park'],
  '90067': [34.057, -118.414, 'Century City'],
  '90068': [34.113, -118.328, 'Hollywood Hills'],
  '90069': [34.090, -118.381, 'West Hollywood'],
  '90077': [34.095, -118.455, 'Bel Air'],
  '90210': [34.090, -118.406, 'Beverly Hills'],
  '90211': [34.065, -118.384, 'Beverly Hills'],
  '90212': [34.067, -118.401, 'Beverly Hills'],
  '90230': [34.000, -118.399, 'Culver City'],
  '90232': [34.022, -118.394, 'Culver City'],
  '90401': [34.015, -118.494, 'Santa Monica'],
  '90402': [34.036, -118.504, 'Santa Monica'],
  '90403': [34.031, -118.489, 'Santa Monica'],
  '90404': [34.024, -118.472, 'Santa Monica'],
  '90405': [34.006, -118.469, 'Santa Monica'],
  '93063': [34.273, -118.705, 'Simi Valley'],
  '93065': [34.269, -118.781, 'Simi Valley'],
  '91342': [34.316, -118.450, 'Sylmar'],
  '91331': [34.248, -118.426, 'Arleta'],
  '90012': [34.063, -118.239, 'Los Angeles'],
  '90015': [34.039, -118.266, 'Los Angeles'],
  '90017': [34.053, -118.264, 'Los Angeles'],
  '90027': [34.115, -118.293, 'Los Angeles'],
  '90039': [34.115, -118.258, 'Los Angeles'],
  '90066': [34.003, -118.431, 'Mar Vista'],
  '90245': [33.919, -118.416, 'El Segundo'],
  '90301': [33.956, -118.359, 'Inglewood'],
  '90802': [33.767, -118.191, 'Long Beach'],
  '91790': [34.069, -117.939, 'West Covina'],
  '91801': [34.095, -118.127, 'Alhambra'],
  '92101': [32.720, -117.169, 'San Diego'],
};

const toRad = (deg) => (deg * Math.PI) / 180;

/** Straight-line distance in miles (Haversine formula). */
export function haversineMiles(lat1, lon1, lat2, lon2) {
  const R = 3958.7613; // mean Earth radius in statute miles
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Return canonical electric utility code for a city name. */
export function cityUtility(city) {
  const norm = String(city || '').trim().toLowerCase();
  if (!norm) return null;
  if (MUNICIPAL_UTILITY.has(norm)) return MUNICIPAL_UTILITY.get(norm);
  if (SCE_CITIES.has(norm)) return 'SCE';
  return 'LADWP';
}

/** Evaluate Cloudflare `request.cf` against the 25-mile Winnetka radius. */
export function evaluateServiceArea(cf) {
  if (!cf) return null;
  const lat = Number.parseFloat(cf.latitude);
  const lon = Number.parseFloat(cf.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const raw = haversineMiles(SHOP_LAT, SHOP_LON, lat, lon);
  const distanceMi = Math.round(raw * 10) / 10;
  const city = typeof cf.city === 'string' && cf.city.trim() ? cf.city.trim() : null;
  const inRadius = distanceMi <= SERVICE_RADIUS_MI;
  return {
    inRadius,
    distanceMi,
    radiusMi: SERVICE_RADIUS_MI,
    baseCity: SHOP_CITY,
    baseZip: SHOP_ZIP,
    city,
    utility: inRadius && city ? cityUtility(city) : null,
  };
}

/** Check a 5-digit ZIP code against the representative centroid table. */
export function checkZipServiceArea(rawZip) {
  const zip = String(rawZip || '').replace(/\D/g, '').slice(0, 5);
  if (zip.length !== 5) return null;
  const entry = ZIP_CENTROIDS[zip];
  if (!entry) return { zip, known: false, radiusMi: SERVICE_RADIUS_MI, baseCity: SHOP_CITY, baseZip: SHOP_ZIP };
  const [lat, lon, city] = entry;
  const distanceMi = Math.round(haversineMiles(SHOP_LAT, SHOP_LON, lat, lon) * 10) / 10;
  const inRadius = distanceMi <= SERVICE_RADIUS_MI;
  return {
    zip,
    known: true,
    inRadius,
    distanceMi,
    radiusMi: SERVICE_RADIUS_MI,
    baseCity: SHOP_CITY,
    baseZip: SHOP_ZIP,
    city,
    utility: inRadius ? cityUtility(city) : null,
  };
}
