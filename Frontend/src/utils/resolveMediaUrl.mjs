import { infoData } from "../configData";

/** Turn API-relative paths into full URLs for images. */
export function resolveMediaUrl(url) {
  if (url == null || url === "") return null;
  const trimmed = String(url).trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  const base = String(infoData.baseApi || "").replace(/\/api\/?$/i, "");
  const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

export function getRentalItemPhoto(item) {
  if (!item) return null;
  const direct = resolveMediaUrl(
    item.photo ?? item.photoUrl ?? item.image ?? item.imageUrl ?? null
  );
  if (direct) return direct;
  const gallery = item.photos;
  if (Array.isArray(gallery) && gallery.length) {
    return resolveMediaUrl(gallery[0]);
  }
  return null;
}
