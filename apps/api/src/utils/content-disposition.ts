/**
 * Builds an RFC 6266 / RFC 5987 Content-Disposition header value. Non-ASCII
 * names use the UTF-8 `filename*` parameter; the plain `filename` fallback is
 * ASCII-only for old clients (PRD §7.5, §17.2).
 */
export function contentDisposition(
  type: "inline" | "attachment",
  filename: string,
): string {
  const fallback = filename
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/["\\]/g, "_")
    .trim();
  const safeFallback = fallback.length > 0 ? fallback : "download";

  const encoded = encodeURIComponent(filename).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `${type}; filename="${safeFallback}"; filename*=UTF-8''${encoded}`;
}
