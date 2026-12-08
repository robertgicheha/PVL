import { createApp } from 'vue';
import { createHead } from '@unhead/vue/client';
import { $fetch as fetcher, setRouter } from './composables/nuxt-compat.js';
import { loadSite, siteData } from './composables/useSite.js';
import { applyBrand } from './composables/useBrand.js';
import { trackViews } from './composables/useVisitCounter.js';
import { router } from './router.js';
import App from './app.vue';
import './assets/css/main.css';

globalThis.$fetch = fetcher;
setRouter(router);

const app = createApp(App);
app.use(createHead());
app.use(router);
trackViews(router);

// The business details (name, phone, menus, colours) are needed by every page, so they load first.
loadSite()
  .then(() => applyBrand(siteData.value?.theme))
  .catch(() => applyBrand({}))
  .finally(() => router.isReady().then(() => app.mount('#app')));
