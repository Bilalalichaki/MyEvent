/* Pakistan & Karachi venues: 75+ built-in halls, lawns, marquees, hotels, clubs & live OpenStreetMap/Photon/Nominatim search */
export const KHI_VENUES = [
  'Expo Centre, Karachi',
  'Pearl Continental Hotel, Club Road, Karachi',
  'Avari Towers, Fatima Jinnah Road, Karachi',
  'Mövenpick Hotel, Club Road, Karachi',
  'Karachi Marriott Hotel, Abdullah Haroon Road, Karachi',
  'Beach Luxury Hotel, Moulvi Tamizuddin Khan Road, Karachi',
  'Regent Plaza Hotel & Convention Centre, Shahrah-e-Faisal, Karachi',
  'Ramada Plaza Karachi Airport Hotel, Shahrah-e-Faisal, Karachi',
  'Ramada Creek Hotel, DHA Phase 8, Karachi',
  'Swisshotel / Mehran Hotel, Shahrah-e-Faisal, Karachi',
  'Ambassador Hotel, Saddar, Karachi',
  'Karachi Gymkhana, Club Road, Karachi',
  'Karachi Club, Dr Ziauddin Ahmed Road, Karachi',
  'Sind Club, Abdullah Haroon Road, Karachi',
  'Karachi Boat Club, Clifton, Karachi',
  'Creek Club, DHA Phase 8, Karachi',
  'DHA Sunset Club, DHA Phase 2, Karachi',
  'DHA Golf Club, DHA Phase 8, Karachi',
  'Marina Club, DHA Phase 8, Karachi',
  'DA Country & Golf Club, DHA, Karachi',
  'Defence Authority Creek Club, Karachi',
  'Pavilion End Club, Gulshan-e-Iqbal, Karachi',
  'Arena Club, Karsaz, Karachi',
  'Karsaz Officers Mess, Shahrah-e-Faisal, Karachi',
  'PAF Museum Lawn, Shahrah-e-Faisal, Karachi',
  'PNAD Auditorium & Lawn, Karsaz, Karachi',
  'Maritime Museum Banquet & Lawn, Karsaz, Karachi',
  'Frere Hall, Saddar, Karachi',
  'Arts Council of Pakistan, Saddar, Karachi',
  'Mohatta Palace, Clifton, Karachi',
  'Aga Khan Gymkhana, Garden East, Karachi',
  'Karsaz Jamat Khana, Karachi',
  'Defence Jamat Khana, DHA, Karachi',
  'Garden Jamat Khana, Garden East, Karachi',
  'Kharadar Jamat Khana, Karachi',
  'Clifton Jamat Khana, Clifton, Karachi',
  'Darkhana Jamat Khana, Britto Road, Karachi',
  'Metroville Jamat Khana, Karachi',
  'Karimabad Jamat Khana, FB Area, Karachi',
  'Gulshan Jamat Khana, Gulshan-e-Iqbal, Karachi',
  'Alyabad Jamat Khana, FB Area, Karachi',
  'Ismaili Centre, Karachi',
  'Mehfil-e-Shah-e-Khorasan, Soldier Bazar, Karachi',
  'Imambargah Shuhada-e-Karbala, Ancholi, Karachi',
  'KMC Sports Complex, Kashmir Road, Karachi',
  'Kashmir Road Sports Complex Lawn, Karachi',
  'Hill Park Marriage Lawn, Shaheed-e-Millat Road, Karachi',
  'Casablanca Banquet, Shahrah-e-Faisal, Karachi',
  'Victoria Banquet, Shahrah-e-Faisal, Karachi',
  'Crystal Ballroom, Clifton, Karachi',
  'Marriott Crystal Hall, Karachi',
  'Crown Banquet, Shahrah-e-Faisal, Karachi',
  'Regency Hall & Marquee, Shahrah-e-Faisal, Karachi',
  'Royal Marquee, DHA Phase 8, Karachi',
  'Grandeur Banquet, Clifton, Karachi',
  'Port Grand, Keamari, Karachi',
  'Do Darya, DHA Phase 8, Karachi',
  'Zaiqa Banquet, PECHS, Karachi',
  'Zaytun Banquet, Tariq Road, Karachi',
  'Mehmaan Khana Banquet, PECHS, Karachi',
  'Lal Qila Restaurant & Banquet, Shahrah-e-Faisal, Karachi',
  'Al-Rehman Banquet, North Nazimabad, Karachi',
  'Saeed Alamgir Banquet, Nazimabad, Karachi',
  'Diamond Banquet, Gulshan-e-Iqbal, Karachi',
  'Platinum Banquet, Gulistan-e-Jauhar, Karachi',
  'Imperial Banquet, Shahrah-e-Faisal, Karachi',
  'Shahbaz Lawn, Gulshan-e-Iqbal, Karachi',
  'Royal Taj Banquet, PECHS, Karachi',
  'Jubilee Lawn, Malir Cantt, Karachi',
  'Askari IV Mess & Lawn, Gulistan-e-Jauhar, Karachi',
  'Bahria Town Grand Mosque & Banquets, Karachi',
  'Danzoo / Bahria Town Marquee, Karachi',
  'Dreamworld Resort & Hotel, Super Highway, Karachi',
  'Palm Village Farm House, Gadap, Karachi',
  'Arabian Country Club, Hub / Karachi'
];

const BB = '24.65,66.75,25.45,67.55';
const AM = 'events_venue|banquet_hall|community_centre|social_centre|club|conference_centre|place_of_worship|theatre';
const esc = s => String(s).replace(/[\\"]/g, '').replace(/[.*+?^${}()|[\]]/g, '\\$&');
const TAG = {
  events_venue: 'Hall', banquet_hall: 'Banquet', community_centre: 'Community',
  social_centre: 'Club', club: 'Club', conference_centre: 'Hall',
  place_of_worship: 'Jamat/Masjid', hotel: 'Hotel', guest_house: 'Hotel', theatre: 'Hall'
};

const mk = x => {
  const t = x.tags || {};
  const nm = t.name || t['name:en'];
  if (!nm) return null;
  const lat = Number(x.lat ?? (x.center && x.center.lat)) || 0;
  const lng = Number(x.lon ?? (x.center && x.center.lon)) || 0;
  const area = t['addr:suburb'] || t['addr:neighbourhood'] || t['addr:street'] || t['addr:city'] || '';
  const full = [nm, area, 'Karachi'].filter((z, i, a) => z && a.indexOf(z) === i).join(', ');
  return { full, lat, lng, tag: TAG[t.amenity] || TAG[t.tourism] || 'Venue' };
};

export async function overpassVenues(q, signal) {
  const qq = esc(q.trim());
  const body = `[out:json][timeout:10];(nwr["name"~"${qq}",i]["amenity"~"${AM}"](${BB});nwr["name"~"${qq}",i]["tourism"~"hotel|guest_house|resort"](${BB});nwr["name"~"${qq}",i]["building"~"hall|civic|public"](${BB});nwr["name"~"${qq}(.*)(hall|banquet|marquee|lawn|palace|club|hotel|jamat)" ,i](${BB}););out center 14;`;
  const r = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: 'data=' + encodeURIComponent(body),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal
  });
  const j = await r.json();
  return (j.elements || []).map(mk).filter(Boolean);
}

export async function photonVenues(q, signal) {
  /* Bias toward Karachi without blocking other Pakistani cities */
  const u = 'https://photon.komoot.io/api/?limit=10&lang=en&lat=24.8607&lon=67.0011&q=' + encodeURIComponent(q);
  const r = await fetch(u, { signal });
  const j = await r.json();
  return (j.features || []).map(f => {
    const p = f.properties || {};
    const c = (f.geometry && f.geometry.coordinates) || [];
    const nm = p.name || p.street || p.district;
    if (!nm) return null;
    if (p.countrycode && String(p.countrycode).toUpperCase() !== 'PK') return null;
    const full = [p.name, p.district || p.suburb || p.street, p.city || 'Pakistan'].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
    return { full, lat: Number(c[1]) || 0, lng: Number(c[0]) || 0, tag: 'Map' };
  }).filter(Boolean);
}

/* Galat spelling: milte julte naam (trigram) */
const grams = s => {
  const t = ' ' + s.toLowerCase().replace(/[^a-z0-9 ]/g, '') + ' ';
  const o = new Set();
  for (let i = 0; i < t.length - 2; i++) o.add(t.slice(i, i + 3));
  return o;
};

export function fuzzyPick(q, pool, n = 4) {
  const g = grams(q);
  if (g.size < 2) return [];
  return pool.map(full => {
    const h = grams(full.split(',')[0]);
    let c = 0;
    g.forEach(x => { if (h.has(x)) c++; });
    return { full, s: c / Math.max(g.size, 1) };
  }).filter(x => x.s >= 0.36).sort((a, b) => b.s - a.s).slice(0, n).map(x => ({ full: x.full, lat: 0, lng: 0, tag: 'Suggested' }));
}

export async function nominatimVenues(q, signal) {
  /* Pakistan-wide Nominatim search with viewbox bias */
  const u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=10&accept-language=en&countrycodes=pk&viewbox=66.75,25.45,67.55,24.65&q=' + encodeURIComponent(q);
  const r = await fetch(u, { headers: { Accept: 'application/json' }, signal });
  const j = await r.json();
  return (Array.isArray(j) ? j : []).map(x => ({
    full: String(x.display_name || '').split(',').slice(0, 4).join(',').trim(),
    lat: Number(x.lat) || 0,
    lng: Number(x.lon) || 0,
    tag: 'Map'
  })).filter(x => x.full);
}
