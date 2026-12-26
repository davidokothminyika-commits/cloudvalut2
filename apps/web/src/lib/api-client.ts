import {
  API_PREFIX,
  type ApiResponse,
  type ApiSuccess,
  type PaginationMeta,
} from "@cloudvault/shared";

const CSRF_COOKIE = "cv_csrf";
const CSRF_HEADER = "X-CSRF-Token";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const value = part.trim();
    if (value.startsWith(prefix)) {
      return decodeURIComponent(value.slice(prefix.length));
    }
  }
  return null;
}

/**
 * The server issues the CSRF cookie lazily. Fetch it once before the first
 * state-changing request so the header can be echoed back (ADR 0003).
 */
async function ensureCsrfToken(): Promise<string | null> {
  const existing = readCookie(CSRF_COOKIE);
  if (existing !== null) {
    return existing;
  }

  const response = await fetch(`${API_PREFIX}/auth/csrf`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    return null;
  }

  return readCookie(CSRF_COOKIE);
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Retry with a fresh session once when the access token has expired. */
  retryOnUnauthenticated?: boolean;
}

function toApiError<T, M>(
  status: number,
  payload: ApiResponse<T, M> | null,
): ApiRequestError {
  const code =
    payload !== null && payload.success === false ? payload.code : "INTERNAL_ERROR";
  const message =
    payload !== null && payload.success === false
      ? payload.message
      : "The request failed. Please try again.";
  const rawDetails =
    payload !== null && payload.success === false ? payload.details : undefined;
  const details =
    rawDetails === undefined
      ? undefined
      : Object.fromEntries(
          Object.entries(rawDetails).map(([field, value]) => [field, String(value)]),
        );

  return new ApiRequestError(status, code, message, details);
}

async function requestEnvelope<T, M = PaginationMeta>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiSuccess<T, M>> {
  const { body, headers, retryOnUnauthenticated = true, ...rest } = options;
  const method = (rest.method ?? "GET").toUpperCase();
  const isStateChanging = !["GET", "HEAD", "OPTIONS"].includes(method);

  const csrfToken = isStateChanging ? await ensureCsrfToken() : null;

  const response = await fetch(`${API_PREFIX}${path}`, {
    ...rest,
    method,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(csrfToken !== null ? { [CSRF_HEADER]: csrfToken } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  let payload: ApiResponse<T, M> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T, M>;
  } catch {
    payload = null;
  }

  if (!response.ok || payload === null || payload.success === false) {
    // An expired access token is renewed once from the refresh cookie. Auth
    // endpoints that issue or end sessions must not trigger a refresh, but
    // /auth/me is a normal protected read and should be retried.
    const skipsRefresh =
      path.startsWith("/auth/") && path !== "/auth/me" && path !== "/auth/logout-all";
    if (response.status === 401 && retryOnUnauthenticated && !skipsRefresh) {
      const refreshed = await tryRefresh();
      if (refreshed) {
        return requestEnvelope<T, M>(path, {
          ...options,
          retryOnUnauthenticated: false,
        });
      }
    }

    throw toApiError(response.status, payload);
  }

  return payload;
}

/**
 * Returns the data and pagination meta of a successful response. Used by list
 * endpoints that show page controls.
 */
export async function apiRequestEnvelope<T, M = PaginationMeta>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta?: M }> {
  const payload = await requestEnvelope<T, M>(path, options);
  return {
    data: payload.data,
    ...(payload.meta !== undefined ? { meta: payload.meta } : {}),
  };
}

/**
 * Single entry point for API calls. Cookies carry the session, so every request
 * sends credentials and non-GET requests echo the CSRF cookie in a header.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const payload = await requestEnvelope<T>(path, options);
  return payload.data;
}

let refreshInFlight: Promise<boolean> | null = null;

/** Refreshes the session once, sharing the result between parallel callers. */
export function tryRefresh(): Promise<boolean> {
  if (refreshInFlight !== null) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const token = await ensureCsrfToken();
      const response = await fetch(`${API_PREFIX}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          ...(token !== null ? { [CSRF_HEADER]: token } : {}),
        },
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: "GET" });
}

export function apiGetEnvelope<T, M = PaginationMeta>(
  path: string,
): Promise<{ data: T; meta?: M }> {
  return apiRequestEnvelope<T, M>(path, { method: "GET" });
}

interface UploadResult<T> {
  status: number;
  payload: ApiResponse<T> | null;
}

export interface ApiUploadFile {
  file: File;
  /** Name sent to the server; defaults to file.name. */
  name?: string;
}

function sendUpload<T>(
  path: string,
  formData: FormData,
  csrfToken: string | null,
  onProgress?: (percent: number) => void,
): Promise<UploadResult<T>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_PREFIX}${path}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Accept", "application/json");
    if (csrfToken !== null) {
      xhr.setRequestHeader(CSRF_HEADER, csrfToken);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress !== undefined) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let payload: ApiResponse<T> | null = null;
      try {
        payload = JSON.parse(xhr.responseText) as ApiResponse<T>;
      } catch {
        payload = null;
      }
      resolve({ status: xhr.status, payload });
    };
    xhr.onerror = () => reject(new Error("The upload failed. Check your connection."));
    xhr.onabort = () => reject(new Error("The upload was cancelled."));

    xhr.send(formData);
  });
}

export interface UploadOptions {
  onProgress?: (percent: number) => void;
  retryOnUnauthenticated?: boolean;
}

/**
 * Uploads multipart form data with progress events. The access token cookie is
 * refreshed once on 401, like JSON requests.
 */
export function buildUploadFormData(
  files: ApiUploadFile[],
  fields: Record<string, string> = {},
): FormData {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    formData.append(key, value);
  }
  for (const entry of files) {
    formData.append("files", entry.file, entry.name ?? entry.file.name);
  }
  return formData;
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  options: UploadOptions = {},
): Promise<T> {
  const csrfToken = await ensureCsrfToken();
  const result = await sendUpload<T>(path, formData, csrfToken, options.onProgress);

  if (result.payload?.success === true && result.status >= 200 && result.status < 300) {
    return result.payload.data;
  }

  if (
    result.status === 401 &&
    options.retryOnUnauthenticated !== false &&
    !path.startsWith("/auth/")
  ) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return apiUpload<T>(path, formData, {
        ...options,
        retryOnUnauthenticated: false,
      });
    }
  }

  throw toApiError(result.status, result.payload);
}
