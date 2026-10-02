const EARTH_RADIUS_KM = 6371.0088;

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

export function isValidLatitude(value) {
  const latitude = toFiniteNumber(value);

  return latitude !== null && latitude >= -90 && latitude <= 90;
}

export function isValidLongitude(value) {
  const longitude = toFiniteNumber(value);

  return longitude !== null && longitude >= -180 && longitude <= 180;
}

export function normalizeCoordinates(latitude, longitude) {
  const normalizedLatitude = toFiniteNumber(latitude);
  const normalizedLongitude = toFiniteNumber(longitude);

  if (
    !isValidLatitude(normalizedLatitude) ||
    !isValidLongitude(normalizedLongitude)
  ) {
    return null;
  }

  return {
    latitude: normalizedLatitude,
    longitude: normalizedLongitude,
  };
}

export function hasValidCoordinates(location) {
  if (!location || typeof location !== "object") {
    return false;
  }

  return Boolean(
    normalizeCoordinates(location.latitude, location.longitude),
  );
}

function degreesToRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

export function calculateStraightLineDistanceKm(origin, destination) {
  const normalizedOrigin = normalizeCoordinates(
    origin?.latitude,
    origin?.longitude,
  );

  const normalizedDestination = normalizeCoordinates(
    destination?.latitude,
    destination?.longitude,
  );

  if (!normalizedOrigin || !normalizedDestination) {
    return null;
  }

  const latitudeDelta = degreesToRadians(
    normalizedDestination.latitude - normalizedOrigin.latitude,
  );

  const longitudeDelta = degreesToRadians(
    normalizedDestination.longitude - normalizedOrigin.longitude,
  );

  const originLatitude = degreesToRadians(normalizedOrigin.latitude);
  const destinationLatitude = degreesToRadians(
    normalizedDestination.latitude,
  );

  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(originLatitude) *
      Math.cos(destinationLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  const centralAngle =
    2 *
    Math.atan2(
      Math.sqrt(haversine),
      Math.sqrt(Math.max(0, 1 - haversine)),
    );

  return EARTH_RADIUS_KM * centralAngle;
}

export function normalizeLocationResult(location) {
  if (!location || typeof location !== "object") {
    return null;
  }

  const coordinates = normalizeCoordinates(
    location.latitude,
    location.longitude,
  );

  if (!coordinates) {
    return null;
  }

  const label =
    typeof location.label === "string"
      ? location.label.trim()
      : "";

  return {
    label,
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
  };
}

export function normalizeRouteResult(route) {
  if (!route || typeof route !== "object") {
    return null;
  }

  const distanceKm = toFiniteNumber(route.distanceKm);
  const durationMinutes = toFiniteNumber(route.durationMinutes);

  if (
    distanceKm === null ||
    durationMinutes === null ||
    distanceKm < 0 ||
    durationMinutes < 0
  ) {
    return null;
  }

  return {
    distanceKm,
    durationMinutes,
  };
}
export function isBrowserGeolocationAvailable() {
  return (
    typeof navigator !== "undefined" &&
    navigator !== null &&
    "geolocation" in navigator &&
    navigator.geolocation !== null
  );
}

function normalizeBrowserPosition(position) {
  if (!position?.coords) {
    return null;
  }

  const coordinates = normalizeCoordinates(
    position.coords.latitude,
    position.coords.longitude,
  );

  if (!coordinates) {
    return null;
  }

  const accuracy = toFiniteNumber(position.coords.accuracy);

  return {
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    accuracy:
      accuracy !== null && accuracy >= 0
        ? accuracy
        : null,
    timestamp:
      Number.isFinite(position.timestamp)
        ? position.timestamp
        : Date.now(),
  };
}

export function getCurrentBrowserLocation(options = {}) {
  return new Promise((resolve, reject) => {
    if (!isBrowserGeolocationAvailable()) {
      reject(
        new Error(
          "Browser geolocation is not available.",
        ),
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location =
          normalizeBrowserPosition(position);

        if (!location) {
          reject(
            new Error(
              "Browser returned invalid location coordinates.",
            ),
          );
          return;
        }

        resolve(location);
      },
      (error) => {
        const message =
          typeof error?.message === "string" &&
          error.message.trim()
            ? error.message.trim()
            : "Unable to determine current location.";

        reject(new Error(message));
      },
      {
        enableHighAccuracy:
          options.enableHighAccuracy ?? true,
        timeout:
          options.timeout ?? 10000,
        maximumAge:
          options.maximumAge ?? 15000,
      },
    );
  });
}

export function watchBrowserLocation(
  onLocation,
  onError,
  options = {},
) {
  if (!isBrowserGeolocationAvailable()) {
    if (typeof onError === "function") {
      onError(
        new Error(
          "Browser geolocation is not available.",
        ),
      );
    }

    return null;
  }

  const watchId =
    navigator.geolocation.watchPosition(
      (position) => {
        const location =
          normalizeBrowserPosition(position);

        if (!location) {
          if (typeof onError === "function") {
            onError(
              new Error(
                "Browser returned invalid location coordinates.",
              ),
            );
          }

          return;
        }

        if (typeof onLocation === "function") {
          onLocation(location);
        }
      },
      (error) => {
        if (typeof onError !== "function") {
          return;
        }

        const message =
          typeof error?.message === "string" &&
          error.message.trim()
            ? error.message.trim()
            : "Unable to watch current location.";

        onError(new Error(message));
      },
      {
        enableHighAccuracy:
          options.enableHighAccuracy ?? true,
        timeout:
          options.timeout ?? 10000,
        maximumAge:
          options.maximumAge ?? 5000,
      },
    );

  return watchId;
}

export function clearBrowserLocationWatch(watchId) {
  if (
    !isBrowserGeolocationAvailable() ||
    watchId === null ||
    watchId === undefined
  ) {
    return false;
  }

  navigator.geolocation.clearWatch(watchId);

  return true;
}
