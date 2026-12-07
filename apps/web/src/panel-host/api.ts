// The browser's calls to the game API, on the page's own origin. The guest
// session is kept per tab (sessionStorage), so two tabs are two players.
import {
  API_PATH,
  type ActionRequest,
  type SessionResponse,
  type TableResponse,
  type TableSummary,
} from "@casino/sdk";

const SESSION_KEY = "game-demos.session";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function call<T>(
  path: string,
  init: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {};
  if (init.body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${API_PATH}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, body.error ?? res.statusText);
  return body as T;
}

function storedSession(): SessionResponse | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionResponse) : null;
  } catch {
    return null;
  }
}

/** This tab's guest session, started if there is none (or `fresh`). */
export async function session(fresh = false): Promise<SessionResponse> {
  const stored = fresh ? null : storedSession();
  if (stored) return stored;
  const started = await call<SessionResponse>("/session", {
    method: "POST",
    body: "{}",
  });
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(started));
  return started;
}

export const listTables = (): Promise<TableSummary[]> => call("/tables");

export const readTable = (id: string, token?: string): Promise<TableResponse> =>
  call(`/tables/${encodeURIComponent(id)}`, {}, token);

export const actAt = (
  id: string,
  action: ActionRequest,
  token: string
): Promise<TableResponse> =>
  call(
    `/tables/${encodeURIComponent(id)}/actions`,
    { method: "POST", body: JSON.stringify(action) },
    token
  );
