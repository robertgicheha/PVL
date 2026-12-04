import { createRouter, createWebHistory } from 'vue-router';
import { adminFetch, useAdminUser } from './composables/useAdmin.js';

// Every file in src/pages is a page. [name] in a file name becomes a route parameter: pages/blog/[slug].vue is /blog/:slug.
const files = import.meta.glob('./pages/**/*.vue');

const toPath = (file) => {
  const parts = file.replace('./pages/', '').replace(/\.vue$/, '').split('/');
  if (parts.at(-1) === 'index') parts.pop();
  return '/' + parts.map((p) => p.replace(/^\[\.\.\.(\w+)\]$/, ':$1(.*)*').replace(/^\[(\w+)\]$/, ':$1')).join('/');
};

// Dashboard pages that are used while signed out.
// The sign-in address is /pvl (src/pages/pvl.vue).
const signInPages = ['/pvl', '/admin/forgot-password', '/admin/reset-password'];

const routes = Object.entries(files).map(([file, component]) => {
  const path = toPath(file);
  const admin = path.startsWith('/admin');
  const signedOut = signInPages.includes(path);
  const fullScreen = path === '/admin/page-builder/:id' || path === '/admin/page-builder/live'; // the editors fill the window
  return {
    path,
    component,
    meta: { admin: admin && !signedOut, layout: signedOut || fullScreen ? false : admin ? 'admin' : 'default' },
  };
});
// The home page lives in src/views/Home.vue so it can be edited like any other component.
routes.push({ path: '/', component: () => import('./views/Home.vue'), meta: { layout: 'default' } });
routes.push({ path: '/:pathMatch(.*)*', name: 'notfound', component: () => import('./components/NotFound.vue'), meta: { layout: 'default' } });

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from, saved) => saved || (to.hash ? { el: to.hash, behavior: 'smooth' } : { top: 0 }),
});

// Microsoft Clarity records the public website only. It is stopped on the sign-in and dashboard screens.
let clarityStopped = false;
router.afterEach((to) => {
  const staff = to.path === '/pvl' || to.path.startsWith('/admin');
  if (!window.clarity || staff === clarityStopped) return;
  clarityStopped = staff;
  window.clarity(staff ? 'stop' : 'start');
});

// Convenience only. The API enforces sign-in and roles on every request.
router.beforeEach(async (to) => {
  if (!to.meta.admin) return true;
  const user = useAdminUser();
  if (user.value) return true;
  try {
    user.value = (await adminFetch('/api/auth/me')).user;
    return true;
  } catch {
    return '/pvl';
  }
});
