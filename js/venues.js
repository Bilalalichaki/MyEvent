/* Karachi venues: built-in list + live OpenStreetMap search (hall, banquet, club, jamat khana, hotel) */
export const KHI_VENUES = [
  'Expo Centre, Karachi', 'Pearl Continental Hotel, Club Road, Karachi', 'Avari Towers, Fatima Jinnah Road, Karachi',
  'Mövenpick Hotel, Karachi', 'Marriott Hotel, Karachi', 'Beach Luxury Hotel, Karachi', 'Regent Plaza Hotel, Karachi',
  'Karachi Gymkhana, Karachi', 'Karachi Club, Karachi', 'Sind Club, Karachi', 'Karachi Boat Club, Karachi',
  'Creek Club, DHA, Karachi', 'DHA Club, Karachi', 'Frere Hall, Karachi', 'Arts Council of Pakistan, Karachi',
  'Mohatta Palace, Clifton, Karachi', 'Aga Khan Gymkhana, Karachi', 'Karsaz Jamat Khana, Karachi',
  'Defence Jamat Khana, DHA, Karachi', 'Garden Jamat Khana, Karachi', 'Kharadar Jamat Khana, Karachi',
  'Ismaili Centre, Karachi', 'Hockey Club of Pakistan, Karachi', 'KMC Sports Complex, Karachi'
];
const BB = '24.70,66.80,25.30,67.45';
const AM = 'events_venue|banquet_hall|community_centre|social_centre|club|conference_centre|place_of_worship';
const esc = s => String(s).replace(/[\\"]/g, '').replace(/[.*+?^${}()|[\]]/g, '\\$&');
const TAG = { events_venue: 'Hall', banquet_hall: 'Banquet', community_centre: 'Community', social_centre: 'Club', club: 'Club', conference_centre: 'Hall', place_of_worship: 'Jamat/Masjid', hotel: 'Hotel', guest_house: 'Hotel' };
const mk = t => {
  const nm = t.name || t['name:en']; if (!nm) return null;
  const area = t['addr:suburb'] || t['addr:neighbourhood'] || t['addr:street'] || t['addr:city'] || '';
  const full = [nm, area, 'Karachi'].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  return { full, tag: TAG[t.amenity] || TAG[t.tourism] || 'Jagah' };
};
export async function overpassVenues(q, signal) {
  const qq = esc(q.trim());
  const body = `[out:json][timeout:12];(nwr["name"~"${qq}",i]["amenity"~"${AM}"](${BB});nwr["name"~"${qq}",i]["tourism"~"hotel|guest_house"](${BB});nwr["name"~"${qq}",i]["building"~"hall|civic|public"](${BB}););out tags 12;`;
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(body), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal });
  const j = await r.json();
  return (j.elements || []).map(x => mk(x.tags || {})).filter(Boolean);
}
export async function photonVenues(q, signal) {
  const u = 'https://photon.komoot.io/api/?limit=6&lang=en&bbox=66.80,24.70,67.45,25.30&q=' + encodeURIComponent(q + ' Karachi');
  const r = await fetch(u, { signal });
  const j = await r.json();
  return (j.features || []).map(f => {
    const p = f.properties || {}; if (!p.name) return null;
    return { full: [p.name, p.district || p.suburb || p.street, 'Karachi'].filter((x, i, a) => x && a.indexOf(x) === i).join(', '), tag: 'Map' };
  }).filter(Boolean);
}
/* Galat spelling: milte julte naam (trigram) */
const grams = s => { const t = ' ' + s.toLowerCase().replace(/[^a-z0-9 ]/g, '') + ' '; const o = new Set(); for (let i = 0; i < t.length - 2; i++) o.add(t.slice(i, i + 3)); return o; };
export function fuzzyPick(q, pool, n = 3) {
  const g = grams(q); if (g.size < 2) return [];
  return pool.map(full => {
    const h = grams(full.split(',')[0]); let c = 0; g.forEach(x => { if (h.has(x)) c++; });
    return { full, s: c / Math.max(g.size, 1) };
  }).filter(x => x.s >= 0.4).sort((a, b) => b.s - a.s).slice(0, n).map(x => ({ full: x.full, tag: 'Karachi' }));
}
export async function nominatimVenues(q, signal) {
  const u = 'https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=en&countrycodes=pk&viewbox=66.80,25.30,67.45,24.70&bounded=1&q=' + encodeURIComponent(q);
  const r = await fetch(u, { headers: { Accept: 'application/json' }, signal });
  const j = await r.json();
  return j.map(x => ({ full: String(x.display_name || '').split(',').slice(0, 4).join(',').trim(), tag: 'Map' })).filter(x => x.full);
}
