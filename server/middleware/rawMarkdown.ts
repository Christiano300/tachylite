import { MountedFile, MOUNTS_ENTRY_KEY_PREFIX } from "~~/shared/types";

/**
 * Serves the raw markdown with added info for agents if any of the following are met:
 * + The request has a `?raw` query parameter (legacy, but kept for compatibility)
 * + The request has an `Accept` header that explicitly requests `text/markdown` or `text/plain`
 * + The request path starts with `/raw/` instead of `/md/`
 */
export default defineEventHandler(async (event) => {
  // Only GET/HEAD, and skip internal/static paths
  if (!(event.method === "GET" || event.method === "HEAD")) return;
  const path = getRequestURL(event).pathname;
  if (!path.startsWith("/md/") && !path.startsWith("/raw/")) return;

  const query = getQuery(event);
  const accept = getRequestHeader(event, "accept") ?? "";

  const wantsRaw = "raw" in query || path.startsWith("/raw/");
  const wantsMd = /text\/(markdown|plain)/i.test(accept); // explicit only, not */*

  // Tell caches the response depends on Accept (covers the HTML path too)
  appendResponseHeader(event, "Vary", "Accept");

  if (!wantsRaw && !wantsMd) {
    // Normal HTML request: advertise the alternate version
    appendResponseHeader(event, "Link", `<${path}?raw>; rel="alternate"; type="text/markdown"`);
    return;
  }

  const store = useStorage("persist");
  const accessStore = useStorage("access");
  const mountId = path.split("/")[2];
  if (!mountId) {
    return sendError(event, createError({ statusCode: 400, message: "Missing mount ID" }));
  }
  if (await mountAuthDenied(event, mountId)) return;
  const mountEntries = (await store.getItem(MOUNTS_ENTRY_KEY_PREFIX + mountId)) as Record<
    string,
    MountedFile
  >;

  const filePath = path.split("/").slice(3).join("/"); // everything after /md/:mount/

  if (!mountEntries || !mountEntries[filePath]) {
    throw createError({ statusCode: 404, message: "File not found" });
  }
  const markdown = (await accessStore.getItem(mountEntries[filePath].r2Path)) as string;

  if (markdown === null) {
    throw createError({ statusCode: 404, statusMessage: "Not found" });
  }

  setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");
  setResponseHeader(event, "Cache-Control", "public, max-age=300");
  const url = getRequestURL(event);
  return (
    `> Raw Markdown source of ${url}. Other notes in this mount: ${new URL("/api/toc/" + mountId, url)}. Info for agents: ${new URL("/llms.txt", url)}\n\n` +
    markdown
  ); // returning a value ends the request here
});
