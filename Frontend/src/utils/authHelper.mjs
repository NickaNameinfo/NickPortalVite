import { eraseCookie, getCookie } from "../JsFiles/CommonFunction.mjs";

const AUTH_COOKIE_KEYS = ["token", "role", "id", "vendorId", "storeId", "plan"];
const AUTH_STORAGE_KEYS = ["token", "role", "id"];

/**
 * Decode JWT payload (no signature verify — client-side expiry check only).
 */
export const decodeJwtPayload = (token) => {
  if (!token || typeof token !== "string") return null;
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json);
  } catch {
    return null;
  }
};

export const isTokenExpired = (token) => {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return true;
  return Date.now() >= Number(payload.exp) * 1000;
};

/**
 * Clear all client-side auth session data (cookies + localStorage).
 */
export const clearAuthSession = () => {
  AUTH_COOKIE_KEYS.forEach((key) => eraseCookie(key));
  try {
    AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch {
    // ignore storage errors (private mode, etc.)
  }
};

/**
 * Get authentication headers for API requests
 * Checks both localStorage and cookies for token
 * @returns {Object} Headers object with Authorization if token exists
 */
export const getAuthHeaders = () => {
  // Check localStorage first, then cookies
  const token = localStorage.getItem('token') || getCookie('token');
  const headers = {
    'Content-Type': 'application/json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  return headers;
};

/**
 * Prepare headers for RTK Query (fetchBaseQuery)
 * Adds Authorization header if token exists.
 * Skips Content-Type for FormData / file uploads so the browser sets multipart boundary.
 * @param {Headers} headers - Headers object from fetchBaseQuery
 * @param {Object} api - RTK Query api context ({ getState, endpoint, arg, ... })
 * @returns {Headers} Headers with authentication
 */
export const prepareHeaders = (headers, api = {}) => {
  const url = api?.arg?.url || "";
  const endpoint = api?.endpoint;
  const body = api?.arg?.body;

  const isUploadEndpoint =
    url.includes("/upload-file") ||
    url.includes("/upload") ||
    endpoint === "uploadFile";

  const isFormData =
    body instanceof FormData ||
    (body &&
      typeof body === "object" &&
      body.constructor?.name === "FormData") ||
    (body &&
      typeof body.append === "function" &&
      typeof body.get === "function");

  if (isFormData || isUploadEndpoint) {
    headers.delete("Content-Type");
  } else if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = localStorage.getItem("token") || getCookie("token");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return headers;
};

/**
 * Check if user is authenticated (token present and not expired).
 * Clears stale session when JWT is expired (e.g. user returns after days).
 */
export const isAuthenticated = () => {
  const token = localStorage.getItem("token") || getCookie("token");
  if (!token) return false;
  if (isTokenExpired(token)) {
    clearAuthSession();
    return false;
  }
  return true;
};

/**
 * Logged-in customer id from cookie or localStorage (null if session invalid).
 */
export const getResolvedUserId = () => {
  if (!isAuthenticated()) return null;
  const id = getCookie("id") || localStorage.getItem("id");
  if (!id || id === "0" || id === "undefined") return null;
  return id;
};

/**
 * Get authentication token
 * @returns {string|null} Token or null
 */
export const getAuthToken = () => {
  return localStorage.getItem('token') || getCookie('token');
};
