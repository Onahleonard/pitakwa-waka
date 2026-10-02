"use client";

import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";

const DEFAULT_CENTER = [4.8156, 7.0498];
const DEFAULT_ZOOM = 13;

function isCoordinatePair(location) {
  return (
    location &&
    Number.isFinite(Number(location.latitude)) &&
    Number.isFinite(Number(location.longitude))
  );
}

function MapViewport({
  currentLocation,
  pickupLocation,
  dropoffLocation,
}) {
  const map = useMap();

  useEffect(() => {
    const points = [
      currentLocation,
      pickupLocation,
      dropoffLocation,
    ]
      .filter(isCoordinatePair)
      .map((location) => [
        Number(location.latitude),
        Number(location.longitude),
      ]);

    if (points.length === 0) {
      return;
    }

    if (points.length === 1) {
      map.setView(points[0], 16);
      return;
    }

    map.fitBounds(points, {
      padding: [40, 40],
      maxZoom: 16,
    });
  }, [
    map,
    currentLocation,
    pickupLocation,
    dropoffLocation,
  ]);

  return null;
}

function LocationMarker({
  location,
  label,
  description,
}) {
  if (!isCoordinatePair(location)) {
    return null;
  }

  return (
    <CircleMarker
      center={[
        Number(location.latitude),
        Number(location.longitude),
      ]}
      radius={9}
      pathOptions={{
        weight: 4,
        opacity: 1,
        fillOpacity: 0.9,
      }}
    >
      <Popup>
        <strong>{label}</strong>
        {description ? (
          <>
            <br />
            {description}
          </>
        ) : null}
      </Popup>
    </CircleMarker>
  );
}

export default function RiderMap({
  currentLocation = null,
  pickupLocation = null,
  dropoffLocation = null,
}) {
  const initialCenter = isCoordinatePair(currentLocation)
    ? [
        Number(currentLocation.latitude),
        Number(currentLocation.longitude),
      ]
    : DEFAULT_CENTER;

  return (
    <section
      className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900"
      aria-label="Ride map"
    >
      <div className="border-b border-slate-800 px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
          Live map
        </p>

        <h2 className="mt-1 text-lg font-semibold text-white">
          Your ride area
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          Your location, pickup point, and destination will appear here.
        </p>
      </div>

      <div className="h-[360px] w-full">
        <MapContainer
          center={initialCenter}
          zoom={DEFAULT_ZOOM}
          scrollWheelZoom
          className="h-full w-full"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapViewport
            currentLocation={currentLocation}
            pickupLocation={pickupLocation}
            dropoffLocation={dropoffLocation}
          />

          <LocationMarker
            location={currentLocation}
            label="Your location"
            description="Current device location"
          />

          <LocationMarker
            location={pickupLocation}
            label="Pickup"
            description={
              pickupLocation?.label ||
              "Selected pickup point"
            }
          />

          <LocationMarker
            location={dropoffLocation}
            label="Destination"
            description={
              dropoffLocation?.label ||
              "Selected destination"
            }
          />
        </MapContainer>
      </div>
    </section>
  );
}
