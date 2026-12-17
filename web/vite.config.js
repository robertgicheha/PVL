import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import AutoImport from 'unplugin-auto-import/vite';
import Components from 'unplugin-vue-components/vite';
import { fileURLToPath } from 'node:url';

const api = process.env.API_BASE || 'http://127.0.0.1:4000';

// Plain Vue 3 + Vite. Components in src/components and functions in src/composables are imported
// automatically, so a template can use <Icon /> or useSite() without an import line.
// On Windows the same file can be named "d:\..." by one tool and "D:\..." by another. Vite would then load it twice,
// and the shared state in a composable (toasts, the signed-in user) would exist in two copies. This keeps one.
const oneCopy = {
  name: 'pawil-one-copy-of-each-composable',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!/composables|nuxt-compat|\/use[A-Z]/.test(source)) return null;
    const found = await this.resolve(source, importer, { ...options, skipSelf: true });
    if (!found || !/^[a-z]:[\\/]/i.test(found.id)) return found;
    return { ...found, id: found.id[0].toUpperCase() + found.id.slice(1).replace(/\\/g, '/') };
  },
};

// The page builder's stylesheet is placed in its own CSS layer, below the website's classes. Without this its resets
// would beat Tailwind's (which are layered), and a designed page would lose its type sizes, buttons and icons.
// Its two Google Fonts are taken out: the same fonts are served from this site (assets/css/builder-fonts.css), because
// an @import inside a layer is ignored by browsers, and the editor's icons then show as words.
const ICON_CLASS = ".material-symbols-outlined{font-family:'Material Symbols Outlined';font-weight:normal;font-style:normal;font-size:24px;line-height:1;letter-spacing:normal;text-transform:none;display:inline-block;white-space:nowrap;word-wrap:normal;direction:ltr;font-feature-settings:'liga';-webkit-font-smoothing:antialiased}";
const builderLayer = {
  name: 'pawil-page-builder-css-layer',
  enforce: 'pre',
  transform(code, id) {
    if (!/vue-website-page-builder[\/]dist[\/]style\.css/.test(id)) return null;
    const rules = code.replace(/@charset[^;]+;/g, '').replace(/@import\s*(?:url\()?\s*["']https:\/\/fonts\.googleapis\.com[^"']*["']\s*\)?\s*;/g, '');
    return { code: `@layer theme, base, builder, components, utilities; @layer builder { ${ICON_CLASS} ${rules} }`, map: null };
  },
};

export default defineConfig({
  plugins: [
    builderLayer,
    oneCopy,
    vue(),
    tailwindcss(),
    AutoImport({
      imports: ['vue', 'vue-router', { '@unhead/vue': ['useHead', 'useSeoMeta'] }],
      dirs: ['src/composables'],
      vueTemplate: true,
      dts: false,
    }),
    Components({ dirs: ['src/components'], deep: true, dts: false }),
  ],
  resolve: { alias: { '~': fileURLToPath(new URL('./src', import.meta.url)) } },
  define: { 'import.meta.client': 'true', 'import.meta.server': 'false' },
  server: {
    port: 3000,
    proxy: { '/api': api, '/uploads': api },
  },
  // The manifest tells the web server which files each page needs, so it can ask the browser to fetch them early.
  build: { target: 'es2022', sourcemap: false, manifest: true, chunkSizeWarningLimit: 2500 },
});
