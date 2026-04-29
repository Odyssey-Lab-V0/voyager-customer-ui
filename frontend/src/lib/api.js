import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

if (!BACKEND_URL) {
  // Fail loudly so dev sees the real problem instead of a /undefined/... 404.
  const msg =
    "REACT_APP_BACKEND_URL is not set. Create /app/frontend/.env with " +
    "`REACT_APP_BACKEND_URL=http://localhost:8001` (or your backend URL) and " +
    "restart `yarn start`. CRA only reads .env at startup.";
  // eslint-disable-next-line no-console
  console.error("[Kindred] " + msg);
  if (typeof document !== "undefined") {
    const banner = document.createElement("div");
    banner.style.cssText =
      "position:fixed;inset:0;z-index:99999;background:#1A362D;color:#F9F9F8;" +
      "display:flex;align-items:center;justify-content:center;padding:32px;" +
      "font-family:'IBM Plex Mono',monospace;font-size:14px;line-height:1.6;text-align:center;";
    banner.textContent = msg;
    document.addEventListener("DOMContentLoaded", () =>
      document.body.appendChild(banner)
    );
  }
  throw new Error(msg);
}

export const API = `${BACKEND_URL.replace(/\/+$/, "")}/api`;

const SESSION_KEY = "wm_session";

export const getSession = () => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
};

export const setSession = (s) => {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
};

export const api = axios.create({ baseURL: API });

api.interceptors.request.use((config) => {
  const s = getSession();
  if (s?.token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${s.token}`;
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      setSession(null);
    }
    return Promise.reject(err);
  }
);
