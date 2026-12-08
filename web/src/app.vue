<script setup>
import DefaultLayout from './layouts/default.vue';
// The dashboard layout is only fetched on dashboard pages, so visitors never download it.
const AdminLayout = defineAsyncComponent(() => import('./layouts/admin.vue'));

const route = useRoute();
// While the page builder is reading a page, the original is shown even if it has a design.
const capturing = new URLSearchParams(window.location.search).has('pv_capture');
const designed = computed(() => !capturing && route.meta.layout === 'default' && siteData.value?.designs?.includes(route.path));
const error = useState('app-error');
const layout = computed(() => (route.meta.layout === 'admin' ? AdminLayout : route.meta.layout === false ? 'div' : DefaultLayout));

// A page that fails while loading (for example an unknown slug) shows the error page instead.
// After a new version is deployed (or Vite rebuilds in development), the browser may still ask for the old page files,
// most often when Back is pressed. That is not a real error: load the address again, once, to get the new files.
const staleFiles = (e) => /dynamically imported module|Importing a module script failed|module script|Outdated Optimize Dep|Loading chunk|error loading dynamically/i.test(String(e?.message || e));
function reloadOnce() {
  const key = `pv-reload:${location.pathname}`;
  if (sessionStorage.getItem(key)) return false;
  sessionStorage.setItem(key, '1');
  setTimeout(() => sessionStorage.removeItem(key), 30000);
  location.reload();
  return true;
}
useRouter().onError((e, to) => { if (staleFiles(e) && to && location.pathname !== to.path) location.assign(to.fullPath); });

onErrorCaptured((e) => {
  if (staleFiles(e) && reloadOnce()) return false;
  if (e?.statusCode) { error.value = e; return false; }
  console.error(e);
  error.value = createError({ statusCode: 500 });
  return false;
});
watch(() => route.fullPath, () => { error.value = null; });
</script>

<template>
  <Toaster />
  <ErrorView v-if="error" :error="error" />
  <!-- The layout and the page both load data before they show, so each sits in a Suspense. -->
  <Suspense v-else>
    <component :is="layout">
      <RouterView v-slot="{ Component, route: current }">
        <Suspense>
          <DesignedPage v-if="designed" :key="`design${current.path}`" :path="current.path" :original="Component?.type" />
          <component :is="Component" v-else :key="current.path" />
        </Suspense>
      </RouterView>
    </component>
  </Suspense>
</template>
