export const VARIANT_KEY_SEP = "||";

export type SizeVariantValue = {
  color?: string;
  size?: string;
  unitSize?: string;
  qty?: string;
  price?: string;
  discount?: string;
  discountPer?: string;
  total?: string;
  grandTotal?: string;
  [key: string]: unknown;
};

export function parseVariantKey(key: string): { color: string; size: string } {
  const raw = String(key || "").trim();
  const idx = raw.indexOf(VARIANT_KEY_SEP);
  if (idx === -1) return { color: "", size: raw };
  return {
    color: raw.slice(0, idx).trim(),
    size: raw.slice(idx + VARIANT_KEY_SEP.length).trim(),
  };
}

export function getVariantColor(
  key: string,
  data?: SizeVariantValue | null
): string {
  const fromData = String(data?.color ?? "").trim();
  if (fromData) return fromData;
  return parseVariantKey(key).color;
}

export function getVariantSize(
  key: string,
  data?: SizeVariantValue | null
): string {
  const fromData = String(data?.size ?? "").trim();
  if (fromData) return fromData;
  return parseVariantKey(key).size || key;
}

export function formatVariantLabel(
  key: string,
  data?: SizeVariantValue | null
): string {
  const color = getVariantColor(key, data);
  const size = getVariantSize(key, data);
  return color ? `${color} / ${size}` : size;
}

export function formatVariantLabelWithStock(
  key: string,
  data?: SizeVariantValue | null
): string {
  const label = formatVariantLabel(key, data);
  const unitSize = String(data?.unitSize ?? "").trim();
  return unitSize ? `${label.toUpperCase()}: ${unitSize}` : label.toUpperCase();
}

export function getUniqueVariantColors(
  map: Record<string, SizeVariantValue> | null | undefined
): string[] {
  if (!map) return [];
  const colors: string[] = [];
  const seen = new Set<string>();
  Object.entries(map).forEach(([key, data]) => {
    const color = getVariantColor(key, data);
    const normalized = color.toLowerCase();
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    colors.push(color);
  });
  return colors;
}

export function getVariantKeysForColor(
  map: Record<string, SizeVariantValue> | null | undefined,
  color: string
): string[] {
  if (!map) return [];
  const wanted = String(color || "").trim().toLowerCase();
  return Object.keys(map).filter((key) => {
    const entryColor = getVariantColor(key, map[key]).toLowerCase();
    if (!wanted) return !entryColor;
    return entryColor === wanted;
  });
}

export function mapHasColors(
  map: Record<string, SizeVariantValue> | null | undefined
): boolean {
  return getUniqueVariantColors(map).length > 0;
}

export function findMatchingVariantKey(
  map: Record<string, SizeVariantValue> | null | undefined,
  selected: string
): string | null {
  if (!map || !selected) return null;
  const wanted = selected.trim().toLowerCase();
  for (const key of Object.keys(map)) {
    if (key.toLowerCase() === wanted) return key;
  }
  // Fallback: match by size label alone when only one entry uses that size
  const sizeMatches = Object.keys(map).filter((key) => {
    const size = getVariantSize(key, map[key]).toLowerCase();
    return size === wanted;
  });
  return sizeMatches.length === 1 ? sizeMatches[0] : null;
}
