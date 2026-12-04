<script setup>
import DefaultLayout from './layouts/default.vue';
import AdminLayout from './layouts/admin.vue';

const route = useRoute();
// While the page builder is reading a page, the original is shown even if it has a design.
const capturing = new URLSearchParams(window.location.search).has('pv_capture');
const designed = computed(() => !capturing && route.meta.layout === 'default' && siteData.value?.designs?.includes(route.path));
const error = useState('app-error');
const layout = computed(() => (route.meta.layout === 'admin' ? AdminLayout : route.meta.layout === false ? 'div' : DefaultLayout));

// A page that fails while loading (for example an unknown slug) shows the error page instead.
onErrorCaptured((e) => {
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
