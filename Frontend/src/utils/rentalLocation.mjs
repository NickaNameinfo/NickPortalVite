import { parseCustomerLocationInput } from "./oneDayQuote.mjs";

export function buildGoogleMapsUrl(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
  return `https://www.google.com/maps?q=${la},${ln}`;
}

export function formatRentalLocationLabel(addr = {}) {
  if (!addr || typeof addr !== "object") return "";
  if (addr.locationLabel) return String(addr.locationLabel);

  const parts = [addr.addressLine, addr.landmark, addr.city, addr.pincode]
    .map((v) => String(v ?? "").trim())
    .filter(Boolean);
  if (parts.length) return parts.join(", ");

  const lat = Number(addr.latitude);
  const lng = Number(addr.longitude);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return `GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }

  if (addr.locationUrl) return "Google Maps location";
  return "";
}

export function getRentalLocationMapsUrl(addr = {}) {
  if (!addr || typeof addr !== "object") return null;
  if (addr.locationUrl) return String(addr.locationUrl);
  return buildGoogleMapsUrl(addr.latitude, addr.longitude);
}

export function hasRentalDeliveryLocation(addr = {}) {
  return Boolean(formatRentalLocationLabel(addr) || getRentalLocationMapsUrl(addr));
}

export function parseRentalDeliveryAddress(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return {};
  }
}

export function buildRentalDeliveryAddress({
  bookerName,
  bookerPhone,
  locationMode,
  addressLine,
  city,
  pincode,
  landmark,
  latitude,
  longitude,
  locationUrl,
}) {
  const lat =
    latitude != null && latitude !== "" && Number.isFinite(Number(latitude))
      ? Number(latitude)
      : null;
  const lng =
    longitude != null && longitude !== "" && Number.isFinite(Number(longitude))
      ? Number(longitude)
      : null;

  const payload = {
    bookerName: bookerName || null,
    bookerPhone: bookerPhone || null,
    locationMode: locationMode || null,
    addressLine: String(addressLine ?? "").trim() || null,
    city: String(city ?? "").trim() || null,
    pincode: String(pincode ?? "").trim() || null,
    landmark: String(landmark ?? "").trim() || null,
    latitude: lat,
    longitude: lng,
    locationUrl:
      String(locationUrl ?? "").trim() ||
      (lat != null && lng != null ? buildGoogleMapsUrl(lat, lng) : null),
  };

  payload.locationLabel = formatRentalLocationLabel(payload);
  return payload;
}

export function validateRentalDeliveryLocation(addr = {}) {
  const hasText =
    Boolean(String(addr.addressLine ?? "").trim()) ||
    Boolean(String(addr.city ?? "").trim());
  const lat = Number(addr.latitude);
  const lng = Number(addr.longitude);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  const hasMaps = Boolean(String(addr.locationUrl ?? "").trim());

  if (!hasText && !hasCoords && !hasMaps) {
    return "Enter your address or share your location (Maps link or current location).";
  }
  return null;
}

export { parseCustomerLocationInput };
