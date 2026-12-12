import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '../seed/hospitals.json');

interface HospitalRecord {
  id: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  phone: string;
  departments: string[];
  emergency24x7: boolean;
  rating: number;
  source: string;
  sourceUrl: string;
  fetchedAt: string;
}

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
};

const DEFAULT_DEPARTMENTS = [
  'General Medicine',
  'Cardiology',
  'Pulmonology',
  'Orthopaedics',
  'ENT',
  'Dermatology',
  'Gynaecology',
  'Paediatrics',
  'Neurology',
  'Gastroenterology',
  'Ophthalmology',
  'Psychiatry',
];

async function fetchFromGooglePlaces(city: string, apiKey: string): Promise<HospitalRecord[]> {
  const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=hospitals+in+${encodeURIComponent(city)}&type=hospital&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Google Places HTTP ${res.status}`);
  const data = (await res.json()) as {
    results?: Array<{
      place_id: string;
      name: string;
      formatted_address: string;
      rating?: number;
      geometry?: { location?: { lat: number; lng: number } };
    }>;
  };
  const now = new Date().toISOString();
  return (data.results || []).slice(0, 12).map((item, idx) => ({
    id: `hosp-gp-${idx + 1}-${item.place_id.slice(0, 8)}`,
    name: item.name,
    address: item.formatted_address,
    city,
    lat: item.geometry?.location?.lat ?? 12.9716,
    lng: item.geometry?.location?.lng ?? 77.5946,
    phone: '+91 80 0000 0000',
    departments: DEFAULT_DEPARTMENTS.slice(0, 7),
    emergency24x7: true,
    rating: item.rating ?? 4.3,
    source: 'Google Places',
    sourceUrl: `https://maps.google.com/?q=place_id:${item.place_id}`,
    fetchedAt: now,
  }));
}

async function fetchFromOverpass(city: string): Promise<HospitalRecord[]> {
  const coords = CITY_COORDS[city.toLowerCase()] ?? CITY_COORDS.bengaluru!;
  const query = `[out:json][timeout:20];(node["amenity"="hospital"](around:12000,${coords.lat},${coords.lng});way["amenity"="hospital"](around:12000,${coords.lat},${coords.lng}););out center 15;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) throw new Error(`Overpass API HTTP ${res.status}`);
  const json = (await res.json()) as {
    elements?: Array<{
      type: string;
      id: number;
      lat?: number;
      lon?: number;
      center?: { lat: number; lng?: number; lon?: number };
      tags?: Record<string, string>;
    }>;
  };
  const now = new Date().toISOString();
  return (json.elements || [])
    .filter((el) => el.tags?.name)
    .slice(0, 12)
    .map((el) => ({
      id: `hosp-osm-${el.type}-${el.id}`,
      name: el.tags!.name!,
      address:
        el.tags?.['addr:full'] ||
        [el.tags?.['addr:street'], el.tags?.['addr:city'] || city].filter(Boolean).join(', '),
      city,
      lat: el.lat ?? el.center?.lat ?? coords.lat,
      lng: el.lon ?? el.center?.lon ?? coords.lng,
      phone: el.tags?.phone || el.tags?.['contact:phone'] || '+91 80 0000 0000',
      departments: DEFAULT_DEPARTMENTS.slice(0, 6),
      emergency24x7: el.tags?.emergency !== 'no',
      rating: 4.4,
      source: 'OpenStreetMap',
      sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      fetchedAt: now,
    }));
}

async function main() {
  const city = process.env.DEFAULT_CITY || 'Bengaluru';
  const placesKey = process.env.GOOGLE_PLACES_API_KEY;

  let hospitals: HospitalRecord[] = [];
  if (placesKey) {
    console.log(`Fetching hospitals for ${city} from Google Places API...`);
    hospitals = await fetchFromGooglePlaces(city, placesKey);
  } else {
    console.log(`Fetching hospitals for ${city} from OpenStreetMap Overpass API...`);
    hospitals = await fetchFromOverpass(city);
  }

  if (hospitals.length === 0) {
    throw new Error('Ingestion returned 0 hospitals; keeping existing seed dataset.');
  }

  await writeFile(OUT_PATH, JSON.stringify(hospitals, null, 2), 'utf8');
  console.log(`Wrote ${hospitals.length} hospitals to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error('Ingest failed (existing curated seed/hospitals.json preserved):', err.message);
  process.exitCode = 1;
});
