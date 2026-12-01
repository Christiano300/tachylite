<template>
  <UHeader>
    <template #left>
      <NuxtLink to="/">
        <span class="text-xl font-bold">Tachylite</span>
      </NuxtLink>
    </template>
    <template #default>
      <UBreadcrumb :items="breadcrumb"></UBreadcrumb>
    </template>
    <template #right>
      <div class="flex gap-2">
        <UTooltip text="Copy agent URL" :delay-duration="0">
          <UButton @click="copyAgentUrl" icon="i-lucide-bot" size="md" color="neutral" variant="ghost" />
        </UTooltip>
      </div>
    </template>
    <template #body>
      <NavTree :items="items"></NavTree>
    </template>
  </UHeader>

  <UMain>
    <UContainer>
      <UPage v-if="toc">
        <template #left>
          <UPageAside id="page-aside">
            <NavTree :items="items"></NavTree>
          </UPageAside>
        </template>
        <UPageBody>
          <slot />
        </UPageBody>
      </UPage>
    </UContainer>
  </UMain>
</template>

<script lang="ts" setup>
import type { TreeItem } from "@nuxt/ui";
import type { PublicMount, TocTree } from "~~/shared/types";
const route = useRoute();
const headers = useRequestHeaders(["authorization"]);
const visitedCookie = useCookie<PublicMount[]>("visitedMounts", {
  default: () => [],
  sameSite: "strict",
});

const { data: toc } = await useFetch<TocTree[]>(`/api/toc/${route.params.mount}`, {
  headers,
});

const { data: mountData } = await useFetch<PublicMount>(`/api/mount/${route.params.mount}`, {
  headers,
});

watchEffect(() => {
  if (!mountData.value) return;
  const index = visitedCookie.value.findIndex((m) => m.id === mountData.value?.id);
  if (index === -1) {
    visitedCookie.value.push(mountData.value);
  } else {
    visitedCookie.value[index] = mountData.value;
  }
});

const items = computed(() => {
  if (!toc.value) return [];
  const value = structuredClone(toc.value) as Array<TreeItem & TocTree>;
  const transform = (node: TreeItem & TocTree) => {
    node.label = node.name;
    node.children?.forEach(transform);
    node.onSelect = () => {
      if (node.url && node.children.length === 0) navigateTo(node.url);
    };
    node.defaultExpanded =
      node.children && node.children.length > 0 && route.path.startsWith(node.url);
  };
  value.forEach(transform);
  return value;
});

const breadcrumb = computed(() => {
  if (!toc.value || !mountData.value) return [];
  const pathSegments = getPathSegments(route.path, toc.value);
  if (!pathSegments) return [{ label: mountData.value.displayName }];
  return pathSegments.map((label) => ({ label }));
});

function getPathSegments(
  url: string,
  toc: TocTree[],
  segments: string[] = [],
): string[] | undefined {
  for (const f of toc) {
    segments.push(f.name);
    if (f.url === url) {
      return segments;
    }
    if (f.children) {
      const result = getPathSegments(url, f.children, segments);
      if (result) {
        return result;
      }
    }
    segments.pop();
  }
}

function copyAgentUrl() {
  const url = new URL(route.fullPath, window.location.origin);
  url.searchParams.set("raw", "");
  navigator.clipboard.writeText(url.toString());
  useToast().add({
    title: "Agent URL copied to clipboard",
    description: url.toString(),
    duration: 2000,
    color: "success",
  });
}
</script>

<style>
#page-aside {
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  scrollbar-color: var(--scrollbar-color);
}
</style>
