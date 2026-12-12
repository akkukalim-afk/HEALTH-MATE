import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { buildGoogleMapsEmbedUrl } from './googleMapsUrl';
import { HospitalMiniMap } from './HospitalMiniMap';

describe('HospitalMiniMap', () => {
  it('builds embedded Google Maps URLs with coordinates and optional API key', () => {
    const placeUrl = buildGoogleMapsEmbedUrl({
      hospitalName: "St. John's Medical College Hospital",
      address: 'Koramangala, Bengaluru',
      lat: 12.9293,
      lng: 77.6203,
    });
    expect(placeUrl).toContain('https://www.google.com/maps?q=');
    expect(placeUrl).toContain('&ll=12.9293,77.6203');
    expect(placeUrl).toContain('&output=embed');

    const routeUrl = buildGoogleMapsEmbedUrl({
      hospitalName: "St. John's Medical College Hospital",
      lat: 12.9293,
      lng: 77.6203,
      origin: { lat: 12.9716, lng: 77.5946 },
    });
    expect(routeUrl).toBe(
      'https://www.google.com/maps?saddr=12.9716,77.5946&daddr=12.9293%2C77.6203&output=embed',
    );

    const apiKeyPlaceUrl = buildGoogleMapsEmbedUrl({
      hospitalName: 'NIMHANS Bengaluru',
      apiKey: 'test-key',
    });
    expect(apiKeyPlaceUrl).toContain('https://www.google.com/maps/embed/v1/place?key=test-key');
  });

  it('renders an inline Google Maps iframe and toggles geolocation directions in place', () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: { latitude: 12.9716, longitude: 77.5946 },
      } as GeolocationPosition);
    });
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition },
      configurable: true,
    });

    render(
      <HospitalMiniMap
        hospitalName="NIMHANS Bengaluru"
        address="Hosur Road, Bengaluru"
        lat={12.9402}
        lng={77.5968}
      />,
    );

    const iframe = screen.getByTitle('Google Mini Map for NIMHANS Bengaluru') as HTMLIFrameElement;
    expect(iframe).toBeTruthy();
    expect(iframe.tagName).toBe('IFRAME');
    expect(iframe.src).toContain('output=embed');
    expect(iframe.src).toContain('ll=12.9402,77.5968');

    fireEvent.click(screen.getByRole('button', { name: /Directions from Me/i }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(iframe.src).toContain('saddr=12.9716,77.5946');
    expect(iframe.src).toContain('output=embed');
  });
});
