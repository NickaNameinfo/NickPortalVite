export type RentalDeliveryAddress = {
  bookerName?: string | null;
  bookerPhone?: string | null;
  locationMode?: string | null;
  addressLine?: string | null;
  city?: string | null;
  pincode?: string | null;
  landmark?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locationUrl?: string | null;
  locationLabel?: string | null;
};

export function parseRentalDeliveryAddress(raw: unknown): RentalDeliveryAddress {
  if (!raw) return {};
  if (typeof raw === "object") return raw as RentalDeliveryAddress;
  try {
    return JSON.parse(String(raw)) as RentalDeliveryAddress;
  } catch {
    return {};
  }
}

export function formatRentalLocationLabel(addr: RentalDeliveryAddress = {}): string {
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

export function getRentalLocationMapsUrl(addr: RentalDeliveryAddress = {}): string | null {
  if (addr.locationUrl) return String(addr.locationUrl);
  const lat = Number(addr.latitude);
  const lng = Number(addr.longitude);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps?q=${lat},${lng}`;
  }
  return null;
}

export function hasRentalDeliveryLocation(addr: RentalDeliveryAddress = {}): boolean {
  return Boolean(formatRentalLocationLabel(addr) || getRentalLocationMapsUrl(addr));
}
