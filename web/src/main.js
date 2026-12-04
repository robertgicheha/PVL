import { createApp } from 'vue';
import { createHead } from '@unhead/vue/client';
import { $fetch as fetcher, setRouter } from './composables/nuxt-compat.js';
import { loadSite } from './composables/useSite.js';
import { router } from './router.js';
import App from './app.vue';
import './assets/css/main.css';

globalThis.$fetch = fetcher;
setRouter(router);

const app = createApp(App);
app.use(createHead());
app.use(router);

// The business details (name, phone, menus, colours) are needed by every page, so they load first.
loadSite()
  .catch(() => {})
  .finally(() => router.isReady().then(() => app.mount('#app')));
