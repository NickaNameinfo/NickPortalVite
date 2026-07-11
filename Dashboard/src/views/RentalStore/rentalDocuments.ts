export const RENTAL_DOCUMENT_OPTIONS = [
  { key: "pan_card", label: "PAN card" },
  { key: "aadhar_card", label: "Aadhar card" },
  { key: "driving_licence", label: "Driving licence" },
  { key: "address_proof", label: "Address proof" },
  { key: "company_document", label: "Company document" },
  { key: "other", label: "Any other document" },
] as const;

export type RentalDocumentKey = (typeof RENTAL_DOCUMENT_OPTIONS)[number]["key"];

export function parseStoredRequiredDocuments(raw: unknown): RentalDocumentKey[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map(String).filter(Boolean) as RentalDocumentKey[];
  }
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? (parsed.map(String).filter(Boolean) as RentalDocumentKey[]) : [];
  } catch {
    return [];
  }
}

export function getRentalDocumentLabel(
  key: string,
  otherDocumentLabel?: string | null
): string {
  const found = RENTAL_DOCUMENT_OPTIONS.find((opt) => opt.key === key);
  if (key === "other" && otherDocumentLabel) return otherDocumentLabel;
  return found?.label || key;
}

export function parseDocumentProofs(raw: unknown): Record<string, string> {
  if (!raw) return {};
  const obj = typeof raw === "object" ? raw : (() => {
    try {
      return JSON.parse(String(raw));
    } catch {
      return {};
    }
  })();
  if (!obj || typeof obj !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    if (typeof val === "string" && val.trim()) out[key] = val.trim();
    else if (val && typeof val === "object" && (val as { url?: string }).url) {
      out[key] = String((val as { url?: string }).url);
    }
  }
  return out;
}
