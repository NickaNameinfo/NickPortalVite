const EARTH_RADIUS_KM = 6371;

function isValidLatLng(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/** Normalize RTK store payload or plain store row. */
export function normalizeStoreRow(store) {
  if (!store) return null;
  if (store.data && typeof store.data === "object" && !Array.isArray(store.data)) {
    return store.data;
  }
  return store;
}

/**
 * Extract latitude/longitude from a Google Maps URL saved on store details.
 * Supports @lat,lng, !3d!4d, q=lat,lng, and /dir|place/lat,lng patterns.
 */
export function parseGoogleMapsCoordinates(url) {
  if (!url || typeof url !== "string") return null;
  const decoded = decodeURIComponent(url.trim());

  const atMatch = decoded.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: "maps_at" };
    }
  }

  const placeMatch = decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (placeMatch) {
    const lat = Number(placeMatch[1]);
    const lng = Number(placeMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: "maps_3d4d" };
    }
  }

  const queryMatch = decoded.match(/[?&](?:q|query)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (queryMatch) {
    const lat = Number(queryMatch[1]);
    const lng = Number(queryMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: "maps_query" };
    }
  }

  const pathMatch = decoded.match(
    /\/(?:dir|place)\/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/
  );
  if (pathMatch) {
    const lat = Number(pathMatch[1]);
    const lng = Number(pathMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: "maps_path" };
    }
  }

  const paramMatch = decoded.match(
    /[?&](?:ll|center|destination|daddr|saddr)=(-?\d+(?:\.\d+)?)[,%2C\s]+(-?\d+(?:\.\d+)?)/i
  );
  if (paramMatch) {
    const lat = Number(paramMatch[1]);
    const lng = Number(paramMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: "maps_param" };
    }
  }

  const searchMatch = decoded.match(
    /\/maps\/search\/(-?\d+(?:\.\d+)?)[+,](-?\d+(?:\.\d+)?)/i
  );
  if (searchMatch) {
    const lat = Number(searchMatch[1]);
    const lng = Number(searchMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: "maps_search" };
    }
  }

  return null;
}

function parseCoordinatePair(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return null;

  const commaMatch = text.match(/(-?\d+(?:\.\d+)?)\s*[,，]\s*(-?\d+(?:\.\d+)?)/);
  if (commaMatch) {
    const lat = Number(commaMatch[1]);
    const lng = Number(commaMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: "coordinates" };
    }
  }

  const spaceMatch = text.match(/^(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)$/);
  if (spaceMatch) {
    const lat = Number(spaceMatch[1]);
    const lng = Number(spaceMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: "coordinates" };
    }
  }

  return null;
}

/** Parse Google Maps link or plain lat,lng for customer delivery location. */
export function parseCustomerLocationInput(input) {
  const raw = String(input ?? "").trim().replace(/\u00a0/g, " ");
  if (!raw) return null;

  if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(raw)) {
    return null;
  }

  const normalizedUrl = /^https?:\/\//i.test(raw)
    ? raw
    : /(?:google\.com\/maps|maps\.google)/i.test(raw)
      ? `https://${raw.replace(/^\/\//, "")}`
      : raw;

  if (/(?:google\.com\/maps|maps\.google)/i.test(normalizedUrl)) {
    const fromUrl = parseGoogleMapsCoordinates(normalizedUrl);
    if (fromUrl) {
      return { lat: fromUrl.lat, lng: fromUrl.lng, source: fromUrl.source };
    }
  }

  const fromCoords = parseCoordinatePair(raw);
  if (fromCoords) return fromCoords;

  const fromEmbedded = parseGoogleMapsCoordinates(raw);
  if (fromEmbedded) {
    return { lat: fromEmbedded.lat, lng: fromEmbedded.lng, source: fromEmbedded.source };
  }

  return null;
}

/** Prefer store details Google Maps link, then one-day settings GPS. */
export function resolveStoreCoordinates(store, oneDaySettings) {
  const row = normalizeStoreRow(store);
  const fromLocationUrl = parseGoogleMapsCoordinates(row?.location);
  if (fromLocationUrl) {
    return {
      lat: fromLocationUrl.lat,
      lng: fromLocationUrl.lng,
      source: fromLocationUrl.source,
      locationUrl: row?.location || null,
      storeName: row?.storename || row?.name || null,
    };
  }

  const lat = Number(oneDaySettings?.storeLatitude);
  const lng = Number(oneDaySettings?.storeLongitude);
  if (
    isValidLatLng(lat, lng) &&
    !(lat === 0 && lng === 0)
  ) {
    return {
      lat,
      lng,
      source: "one_day_settings",
      locationUrl: row?.location || null,
      storeName: row?.storename || row?.name || null,
    };
  }

  return null;
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getMaxSlabKm(slabs = []) {
  if (!Array.isArray(slabs) || !slabs.length) return 0;
  return Math.max(...slabs.map((s) => Number(s?.toKm) || 0));
}

export function getEffectiveMaxRadiusKm(settings) {
  // Prefer store maxDeliveryRadiusKm; fall back to charge slabs only if unset.
  const saved = Number(settings?.maxDeliveryRadiusKm) || 0;
  if (saved > 0) return saved;
  const slabs = settings?.deliveryChargeSlabs || [];
  const maxSlab = getMaxSlabKm(slabs);
  return maxSlab > 0 ? maxSlab : 10;
}

export function getChargeFromSlabs(distanceKm, slabs = []) {
  const list = [...slabs].sort(
    (a, b) => Number(a?.fromKm) - Number(b?.fromKm)
  );
  for (const slab of list) {
    const from = Number(slab?.fromKm) || 0;
    const to = Number(slab?.toKm) || 0;
    if (distanceKm >= from && distanceKm <= to) {
      return Number(slab?.charge) || 0;
    }
  }
  return null;
}

export function computeClientOneDayQuote(
  settings,
  customerLat,
  customerLng,
  store
) {
  const storeCoords = resolveStoreCoordinates(store, settings);
  if (!storeCoords) {
    return {
      serviceable: false,
      reason:
        "Store location is not configured. Add a Google Maps link in store details or GPS in one-day settings.",
    };
  }

  const storeLat = storeCoords.lat;
  const storeLng = storeCoords.lng;

  const distanceKm =
    Math.round(haversineKm(storeLat, storeLng, customerLat, customerLng) * 100) /
    100;
  const maxRadius = getEffectiveMaxRadiusKm(settings);

  if (distanceKm > maxRadius) {
    return {
      serviceable: false,
      reason: `Outside delivery radius (${maxRadius} km)`,
      distanceKm,
      maxDeliveryRadiusKm: maxRadius,
    };
  }

  const slabs = settings?.deliveryChargeSlabs || [];
  const deliveryCharge = getChargeFromSlabs(distanceKm, slabs);
  if (deliveryCharge === null) {
    return {
      serviceable: false,
      reason: "No delivery charge slab matches this distance.",
      distanceKm,
      maxDeliveryRadiusKm: maxRadius,
    };
  }

  return {
    serviceable: true,
    distanceKm,
    deliveryCharge,
    promiseText:
      settings?.sameDayPromiseText ||
      settings?.nextDayPromiseText ||
      "Delivered today",
    maxDeliveryRadiusKm: maxRadius,
    storeLatitude: storeLat,
    storeLongitude: storeLng,
    storeLocationSource: storeCoords.source,
    source: "client",
  };
}

export function shouldPreferClientQuote(apiQuote, clientQuote) {
  if (!clientQuote?.serviceable) return false;
  if (!apiQuote) return true;
  if (apiQuote.serviceable) return false;
  const reason = String(apiQuote.reason || "");
  if (/outside delivery radius/i.test(reason)) return true;
  if (/outside store working hours/i.test(reason)) return true;
  if (/10\s*km/i.test(reason) && clientQuote.maxDeliveryRadiusKm > 10) {
    return true;
  }
  return false;
}
