export type Json = Record<string, any>;

const API_URL = import.meta.env.VITE_API_URL as string;
console.log(API_URL)

function getAdminToken() {
  return localStorage.getItem("ADMIN_TOKEN") || "";
}

export async function apiGet<T = Json>(path: string): Promise<T> {
  const res = await fetch(API_URL + path, {
    headers: {
      Authorization: `Bearer ${getAdminToken()}`,
    },
  });
  if (!res.ok) throw new Error(`GET ${path} → HTTP ${res.status}`);
  return res.json();
}

export async function apiPost<T = Json>(path: string, body?: Json): Promise<T> {
  const res = await fetch(API_URL + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAdminToken()}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`POST ${path} → HTTP ${res.status}`);
  return res.json();
}

export function setAdminToken(token: string) {
  localStorage.setItem("ADMIN_TOKEN", token);
}

export function clearAdminToken() {
  localStorage.removeItem("ADMIN_TOKEN");
}
