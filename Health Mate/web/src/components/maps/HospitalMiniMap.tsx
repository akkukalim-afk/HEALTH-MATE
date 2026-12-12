import { useState } from 'react';
import { LocateFixed, MapPin, Navigation, X } from 'lucide-react';
import { buildGoogleMapsEmbedUrl } from './googleMapsUrl';

export interface HospitalMiniMapProps {
  hospitalName: string;
  address?: string;
  lat?: number;
  lng?: number;
  zoom?: number;
  heightClass?: string;
  onClose?: () => void;
  className?: string;
}

export function HospitalMiniMap({
  hospitalName,
  address,
  lat,
  lng,
  zoom = 15,
  heightClass = 'h-56',
  onClose,
  className = '',
}: HospitalMiniMapProps) {
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const src = buildGoogleMapsEmbedUrl({
    hospitalName,
    address,
    lat,
    lng,
    zoom,
    origin,
    apiKey,
  });

  const handleToggleDirections = () => {
    if (origin) {
      setOrigin(null);
      setGeoError(null);
      return;
    }
    if (!navigator.geolocation) {
      setGeoError('Location is not supported by this browser.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setGeoError('Location permission denied — showing hospital pin.');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 6000 },
    );
  };

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-lavender-200 bg-white/95 shadow-sm ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lavender-100 bg-lavender-50/70 px-3.5 py-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-primary-dark truncate">
            <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="truncate">{hospitalName}</span>
          </div>
          {address && <p className="text-[11px] text-slate-500 truncate pl-5">{address}</p>}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleDirections}
            disabled={locating}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              origin
                ? 'bg-primary text-white shadow-sm'
                : 'border border-primary/30 bg-white text-primary-dark hover:border-primary'
            } disabled:opacity-60`}
          >
            {origin ? (
              <>
                <Navigation className="h-3 w-3" />
                <span>Showing Route</span>
              </>
            ) : (
              <>
                <LocateFixed className="h-3 w-3 text-primary" />
                <span>{locating ? 'Locating...' : 'Directions from Me'}</span>
              </>
            )}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close mini map"
              className="rounded-full p-1 text-slate-400 hover:bg-lavender-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {geoError && (
        <div className="bg-amber-50 px-3.5 py-1.5 text-[11px] text-amber-800 border-b border-amber-100">
          {geoError}
        </div>
      )}

      <iframe
        title={`Google Mini Map for ${hospitalName}`}
        src={src}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className={`w-full border-0 ${heightClass}`}
      />
    </div>
  );
}
