import { mountAuthDenied } from "~~/server/utils/auth";
import { MOUNTS_TOC_KEY_PREFIX, type TocTree } from "~~/../../shared/types";

export default defineEventHandler(async (event) => {
  const mount = getRouterParam(event, "mount");
  if (await mountAuthDenied(event, mount)) return;
  const store = useStorage("persist");
  const toc = (await store.getItem(MOUNTS_TOC_KEY_PREFIX + mount)) as TocTree[] | null;
  if (toc) {
    const url = getRequestURL(event);
    return addRawUrl(toc, url.origin);
  }
  return toc;
});

// add raw urls for agents
function addRawUrl(toc: TocTree[], baseUrl: string): TocTree[] {
  return toc.map((item) => {
    const rawUrl = new URL(item.url.replace(/^\/md\//, "/raw/"), baseUrl).href;
    const newItem = { ...item, rawUrl };
    if (item.children) {
      newItem.children = addRawUrl(item.children, baseUrl);
    }
    return newItem;
  });
}
