import { AuthError } from "./auth";

/**
 * Cookie-authenticated state-changing requests: allow Sec-Fetch-Site
 * same-origin or none; if the header is missing, require a non-null Origin
 * that matches this request's origin.
 */
export function assertMutationAllowed(request: Request): void {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return;

  if (site === "cross-site" || site === "same-site") {
    throw new AuthError("拒絕跨站請求");
  }

  const origin = request.headers.get("origin");
  if (!origin || origin === "null") {
    throw new AuthError("拒絕跨站請求");
  }

  let reqOrigin: string;
  try {
    reqOrigin = new URL(request.url).origin;
  } catch {
    throw new AuthError("拒絕跨站請求");
  }
  if (origin !== reqOrigin) {
    throw new AuthError("拒絕跨站請求");
  }
}
