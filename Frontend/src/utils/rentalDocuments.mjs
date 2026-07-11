export const RENTAL_DOCUMENT_OPTIONS = [
  { key: "pan_card", label: "PAN card" },
  { key: "aadhar_card", label: "Aadhar card" },
  { key: "driving_licence", label: "Driving licence" },
  { key: "address_proof", label: "Address proof" },
  { key: "company_document", label: "Company document" },
  { key: "other", label: "Any other document" },
];

export function parseStoredRequiredDocuments(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function getRentalDocumentLabel(key, otherDocumentLabel) {
  const found = RENTAL_DOCUMENT_OPTIONS.find((opt) => opt.key === key);
  if (key === "other" && otherDocumentLabel) return otherDocumentLabel;
  return found?.label || key;
}

export function resolveItemRequiredDocuments(item, settings) {
  if (item?.requiredDocuments != null) {
    return parseStoredRequiredDocuments(item.requiredDocuments);
  }
  if (settings?.rentalRequireIdProof !== false) return ["aadhar_card"];
  return [];
}
