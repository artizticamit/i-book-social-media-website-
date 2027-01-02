import axios from "axios";

export const API_BASE_URL =
  process.env.REACT_APP_PATH_TO_BACKEND || "http://localhost:8000";

export const PF =
  process.env.REACT_APP_PUBLIC_FOLDER || `${API_BASE_URL}/images/`;

export const DEFAULT_AVATAR = `${PF}person/noAvatar.png`;

export function handleAvatarError(event) {
  const img = event.currentTarget;
  if (img && img.src !== DEFAULT_AVATAR) {
    img.onerror = null;
    img.src = DEFAULT_AVATAR;
  }
}

export function getMediaUrl(mediaPath, fallback = "") {
  if (!mediaPath || typeof mediaPath !== "string") {
    return fallback ? getMediaUrl(fallback) : "";
  }
  const trimmed = mediaPath.trim();
  if (!trimmed) {
    return fallback ? getMediaUrl(fallback) : "";
  }
  if (/^(https?:\/\/|blob:|data:)/i.test(trimmed)) {
    return trimmed;
  }
  return `${PF}${trimmed}`;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
