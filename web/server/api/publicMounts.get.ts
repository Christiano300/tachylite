import { type MountConfig, MOUNTS_CONFIG_KEY, type PublicMount } from "~~/../../shared/types";

export default eventHandler({
  handler: async (event) => {
    const storage = useStorage("persist");
    const mounts = (await storage.getItem(MOUNTS_CONFIG_KEY)) as MountConfig | null;
    if (!mounts) return [];

    const publicMounts: PublicMount[] = [];
    for (const [id, config] of Object.entries(mounts)) {
      if (config.hidden) continue;
      publicMounts.push({
        id: id,
        url: new URL("/api/mount/" + id, getRequestURL(event)).href,
        tocUrl: new URL("/api/toc/" + id, getRequestURL(event)).href,
        displayName: config.displayName,
        description: config.description,
        hasPassword: config.password !== null && config.password !== undefined,
      });
    }
    return publicMounts;
  },
});
