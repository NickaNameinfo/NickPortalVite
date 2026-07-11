/** Cloudflare R2 upload via POST /auth/upload-file (multipart: file + storeName). */

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const MAX_UPLOAD_LABEL = "2MB";

const IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
];

/**
 * R2 object key prefix — same as Dashboard one-day / product uploads (store id folder).
 */
export function resolveUploadStoreName(storeData, storeId) {
  const id = storeId ?? storeData?.data?.id ?? storeData?.id;
  if (id != null && id !== "") return String(id);
  const name =
    storeData?.data?.storename ||
    storeData?.data?.storeName ||
    storeData?.storename ||
    storeData?.storeName;
  return name || "general";
}

export function validateUploadFile(
  file,
  { label = "File", maxBytes = MAX_UPLOAD_BYTES, allowedTypes = IMAGE_TYPES } = {}
) {
  if (!file) return `${label} is required.`;
  if (file.size > maxBytes) {
    return `${label} is too large. Max allowed is ${MAX_UPLOAD_LABEL}.`;
  }
  if (allowedTypes?.length && !allowedTypes.includes(file.type)) {
    return `${label} type not supported.`;
  }
  return null;
}

/**
 * Build FormData for Cloudflare R2 upload (auth upload-file controller).
 */
export function buildCloudflareUploadFormData(file, storeName, extraFields = {}) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("storeName", String(storeName));
  Object.entries(extraFields).forEach(([key, value]) => {
    if (value != null && value !== "") {
      fd.append(key, String(value));
    }
  });
  return fd;
}

/**
 * Upload a file to Cloudflare R2 and return the public fileUrl.
 * @param {Function} uploadMutation - RTK mutation trigger (e.g. from useUploadFileMutation)
 */
export async function uploadToCloudflareR2(
  uploadMutation,
  { file, storeName, extraFields = {} }
) {
  const folder = storeName || "general";
  const formData = buildCloudflareUploadFormData(file, folder, extraFields);
  const res = await uploadMutation(formData).unwrap();
  if (!res?.success || !res?.fileUrl) {
    throw new Error(res?.message || "Upload failed");
  }
  return res.fileUrl;
}
