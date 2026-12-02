const BASE = "/api";
const KEY = "krishisetu-token";

export const getToken = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export function setToken(t) {
  try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

async function call(path, { method = "GET", body, headers = {} } = {}) {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // an expired session logs the user out, but a wrong password on the login form shouldn't
    if (res.status === 401 && token) window.dispatchEvent(new Event("ks-unauthorized"));
    throw new Error(data.error || `Request failed: ${res.status}`);
  }
  return data;
}

const qs = (params = {}) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return q ? `?${q}` : "";
};

export const api = {
  // auth
  signup: (payload) => call("/auth/signup", { method: "POST", body: payload }),
  login: (payload) => call("/auth/login", { method: "POST", body: payload }),
  me: () => call("/auth/me"),
  updateMe: (patch) => call("/auth/me", { method: "PATCH", body: patch }),
  getDistricts: () => call("/auth/districts"),

  // farmer
  recommend: (draft) => call("/requests/recommend", { method: "POST", body: draft }),
  submitRequest: (payload) => call("/requests", { method: "POST", body: payload }),
  parseSpeech: (text, language) => call("/nlp/parse", { method: "POST", body: { text, language } }),
  createTicket: (payload) => call("/tickets", { method: "POST", body: payload }),

  // shared
  getRequests: () => call("/requests"),
  getMachines: () => call("/machines"),
  getMachineTypes: () => call("/machines/types"),
  getVideos: (params) => call(`/videos${qs(params)}`),
  getVideosForCrop: (crop, operation) => call(`/videos/for-crop${qs({ crop, operation })}`),

  // officer
  getClusters: () => call("/requests/clusters"),
  getAnalytics: () => call("/analytics/summary"),
  getFleet: () => call("/analytics/fleet"),
  decideRequest: (id, decision, extra = {}) => call(`/requests/${id}/decision`, { method: "PATCH", body: { decision, ...extra } }),
  addMachine: (machine) => call("/machines", { method: "POST", body: machine }),
  setMachineStatus: (id, status) => call(`/machines/${id}/status`, { method: "PATCH", body: { status } }),
  releaseMachine: (id) => call(`/machines/${id}/release`, { method: "POST" }),
  deleteVideo: (id) => call(`/videos/${id}`, { method: "DELETE" }),

  // Raw-body upload with progress (fetch cannot report upload progress, XHR can).
  uploadVideo: (file, { machineType, module, language, title }, onProgress) =>
    new Promise((resolve, reject) => {
      const q = new URLSearchParams({ machineType, module, language, title: title || "" });
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${BASE}/videos?${q}`);
      xhr.setRequestHeader("Content-Type", file.type);
      const token = getToken();
      if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
      xhr.onload = () => {
        let body = {};
        try { body = JSON.parse(xhr.responseText); } catch { /* not json */ }
        xhr.status >= 200 && xhr.status < 300 ? resolve(body) : reject(new Error(body.error || `Upload failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error("Network error during upload"));
      xhr.send(file);
    }),
};
