import { createRouter, createWebHistory } from 'vue-router';
import { adminFetch, useAdminUser } from './composables/useAdmin.js';
import { recordPageview } from './composables/useVisitor.js';

// Every file in src/pages is a page. [name] in a file name becomes a route parameter: pages/blog/[slug].vue is /blog/:slug.
const files = import.meta.glob('./pages/**/*.vue');

const toPath = (file) => {
  const parts = file.replace('./pages/', '').replace(/\.vue$/, '').split('/');
  if (parts.at(-1) === 'index') parts.pop();
  return '/' + parts.map((p) => p.replace(/^\[\.\.\.(\w+)\]$/, ':$1(.*)*').replace(/^\[(\w+)\]$/, ':$1')).join('/');
};

// Dashboard pages that are used while signed out.
// The sign-in address is /pvl (src/pages/pvl.vue).
const signInPages = ['/pvl', '/admin/review', '/admin/forgot-password', '/admin/reset-password', '/admin/setup'];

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
// The editors' home: the same overview as /admin, at its own address.
routes.push({ path: '/editor', component: files['./pages/admin/index.vue'], meta: { admin: true, layout: 'admin' } });
// The home page lives in src/views/Home.vue so it can be edited like any other component.
routes.push({ path: '/', component: () => import('./views/Home.vue'), meta: { layout: 'default' } });
// Projects moved to the root of the site: /projects/olympic-energy-office is now /olympic-energy-office.
routes.push({ path: '/projects/:slug', redirect: (to) => `/${to.params.slug}` });
routes.push({ path: '/:pathMatch(.*)*', name: 'notfound', component: () => import('./components/NotFound.vue'), meta: { layout: 'default' } });

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from, saved) => {
    if (saved) return saved;
    if (!to.hash || to.hash.includes('=')) return { top: 0 };
    // Pages load their content first, so wait (up to 3 seconds) for the section the link points to.
    return new Promise((resolve) => {
      const started = Date.now();
      const look = () => {
        let el = null;
        try { el = document.querySelector(to.hash); } catch { /* not a valid selector */ }
        if (el) resolve({ el: to.hash, behavior: from.matched.length ? 'smooth' : 'auto' });
        else if (Date.now() - started > 3000) resolve(from.path === to.path ? false : { top: 0 });
        else setTimeout(look, 100);
      };
      look();
    });
  },
});

// The visitor's profile in Dashboard > Cookie consent: one page view per page, only with analytics consent.
router.afterEach((to, from) => {
  if (to.path === from.path && from.matched.length) return; // same page, another section or filter
  setTimeout(recordPageview, 1500); // after the page has set its title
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
  try {
    if (!user.value) user.value = (await adminFetch('/api/auth/me')).user;
  } catch {
    return { path: '/pvl', query: { next: to.fullPath } };
  }
  // Settings, Users and roles, Security and the Server screens are the admin's only.
  if (user.value.role !== 'admin' && /^\/admin\/(settings|users|security|server)(\/|$)/.test(to.path)) return user.value.role === 'editor' ? '/editor' : '/admin';
  return true;
});
