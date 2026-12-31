export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export type UserRole = "homeowner" | "provider" | "admin";

export interface StoredUser {
  id?: number;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  exp: string;
  username: string;
  role: UserRole;
  user_id?: number;
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export function getStoredUser(): StoredUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user");
    if (!raw) return null;
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function setAuthSession(data: AuthResponse): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("token", data.token);
  const decoded = parseJwt(data.token);
  const user: StoredUser = {
    id: data.user_id ?? decoded?.user_id,
    email: data.username,
    role: data.role,
  };
  localStorage.setItem("user", JSON.stringify(user));
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

export function parseJwt(token: string): { user_id?: number; exp?: number } | null {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

export function getCurrentUserId(): number | null {
  const user = getStoredUser();
  if (user?.id) return user.id;
  const token = getAuthToken();
  if (!token) return null;
  return parseJwt(token)?.user_id ?? null;
}

export function getDashboardPathForRole(role?: string | null): string {
  if (role === "admin") return "/admin";
  if (role === "provider") return "/provider";
  return "/dashboard";
}

interface ApiFetchOptions extends RequestInit {
  skipAuth?: boolean;
  skipAuthRedirect?: boolean;
}

export async function apiFetch(
  path: string,
  options: ApiFetchOptions = {}
): Promise<Response> {
  const { skipAuth = false, skipAuthRedirect = false, headers, body, ...rest } = options;
  const mergedHeaders = new Headers(headers);

  if (!skipAuth) {
    const token = getAuthToken();
    if (token && !mergedHeaders.has("Authorization")) {
      mergedHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  if (body && !(body instanceof FormData) && !mergedHeaders.has("Content-Type")) {
    mergedHeaders.set("Content-Type", "application/json");
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const response = await fetch(`${API_URL}${normalizedPath}`, {
    ...rest,
    headers: mergedHeaders,
    body,
  });

  if (response.status === 401 && !skipAuthRedirect && typeof window !== "undefined") {
    clearAuthSession();
    window.location.href = "/login";
  }

  return response;
}
