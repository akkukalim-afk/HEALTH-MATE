export function buildGoogleMapsEmbedUrl(params: {
  hospitalName: string;
  address?: string;
  lat?: number;
  lng?: number;
  zoom?: number;
  origin?: { lat: number; lng: number } | null;
  apiKey?: string;
}): string {
  const { hospitalName, address, lat, lng, zoom = 15, origin, apiKey } = params;
  const hasCoords =
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng);
  const placeQuery = address ? `${hospitalName}, ${address}` : hospitalName;
  const destination = hasCoords ? `${lat},${lng}` : placeQuery;

  if (apiKey) {
    if (origin) {
      return `https://www.google.com/maps/embed/v1/directions?key=${encodeURIComponent(apiKey)}&origin=${origin.lat},${origin.lng}&destination=${encodeURIComponent(destination)}`;
    }
    return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(placeQuery)}&zoom=${zoom}`;
  }

  if (origin) {
    return `https://www.google.com/maps?saddr=${origin.lat},${origin.lng}&daddr=${encodeURIComponent(destination)}&output=embed`;
  }

  const llParam = hasCoords ? `&ll=${lat},${lng}` : '';
  return `https://www.google.com/maps?q=${encodeURIComponent(placeQuery)}${llParam}&z=${zoom}&output=embed`;
}
