<script setup>
// Edits a page of the website as it looks now: its sections are read from the live page, changed here, then published.
import { getPageBuilder, PageBuilder, pageBuilder } from '@myissue/vue-website-page-builder';
import '@myissue/vue-website-page-builder/style.css';
import '../../../assets/css/builder-fonts.css';
import BuilderMedia from '../../../components/admin/BuilderMedia.vue';

useSeoMeta({ title: 'Page builder | Pawil Ventures', robots: 'noindex, nofollow' });
const app = getCurrentInstance().appContext.app;
if (!app.config.globalProperties.$pageBuilder) app.use(pageBuilder);

const route = useRoute();
const path = String(route.query.path || '/');
const user = useAdminUser();
const ready = ref(false);
const status = ref('');
const record = ref(null);
const title = ref(path);
const media = markRaw(BuilderMedia);
const width = useBuilderWidth();
let config;
let service;

async function start(html) {
  const settings = {
    updateOrCreate: { formType: 'update', formName: 'live-page' },
    resourceData: { id: `live-${path.replace(/[^a-z0-9]+/gi, '-') || 'home'}`, title: title.value },
    userForPageBuilder: { name: user.value?.name || 'Editor' },
    userSettings: { language: { default: 'en', disableLanguageDropDown: true }, autoSave: false },
    settings: { brandColor: '#0b72b3', buttonColor: '#0b72b3' },
  };
  config = settings;
  // The server's copy, or the page itself, is the truth: nothing kept from an earlier visit, undo steps included.
  Object.keys(localStorage).filter((key) => key.startsWith('page-builder-update-resource-live-page')).forEach((key) => localStorage.removeItem(key));
  ready.value = true;
  await nextTick();
  service = getPageBuilder();
  const { components, pageSettings } = service.parsePageBuilderHTML(html);
  await service.startBuilder({ ...config, pageSettings }, components);
  mirrorSiteStyles();
}
async function open(fresh = false) {
  status.value = 'Reading the page as it looks on the website…';
  try {
    record.value = await adminFetch(`/api/admin/page-builder/design?path=${encodeURIComponent(path)}`);
    let html = !fresh && (record.value?.draft || record.value?.html);
    title.value = record.value?.title || path;
    if (!html) {
      const page = await capturePage(path);
      html = page.html;
      title.value = page.title || path;
    }
    status.value = '';
    await start(html);
  } catch (e) { status.value = ''; toast.error(e.data ? errorText(e) : e.message); }
}
onMounted(() => open());

async function save(publish) {
  try {
    await service.handleManualSave();
    const html = service.getSavedPageHtml();
    if (!html) throw new Error('There is nothing to save yet');
    await adminFetch('/api/admin/page-builder/design', { method: 'PUT', silent: true, body: { path, title: title.value, html, publish } });
    record.value = await adminFetch(`/api/admin/page-builder/design?path=${encodeURIComponent(path)}`);
    toast.success(publish ? 'Published. The website now shows this design.' : 'Draft saved. The website is unchanged.');
  } catch (e) { toast.error(e.data ? errorText(e) : e.message); }
}
async function restore() {
  if (!window.confirm('Remove this design? The website shows the original page again.')) return;
  await adminFetch(`/api/admin/page-builder/design?path=${encodeURIComponent(path)}`, { method: 'DELETE' });
  window.location.reload();
}
async function reread() {
  if (!window.confirm('Read the page again from the website? Changes here that are not published are lost.')) return;
  if (record.value) await adminFetch(`/api/admin/page-builder/design?path=${encodeURIComponent(path)}`, { method: 'DELETE', silent: true });
  window.location.reload();
}
async function addSection(html) {
  await service.addComponent({ html_code: `<section data-component-title="AI section">${html}</section>`, id: null, title: 'AI section' });
  toast.success('Section added to the page');
}
const publish = () => save(true);
const close = () => navigateTo('/admin/page-builder');
// The copied styles are only wanted while a page is being edited.
onBeforeUnmount(() => document.getElementById('pbx-site-mirror')?.remove());
</script>

<template>
  <div class="flex h-dvh flex-col overflow-hidden bg-white">
    <div class="admin-ui flex shrink-0 flex-wrap items-center gap-2 border-b border-line !bg-white px-4 py-2 text-sm">
      <RouterLink to="/admin/page-builder" class="btn-line !min-h-9 !px-3 !py-1 text-xs"><Icon name="left" class="size-4" />All pages</RouterLink>
      <strong>{{ path }}</strong>
      <span class="badge">{{ record?.html ? (record?.draft ? 'Published, with a draft' : 'Published design') : record?.draft ? 'Draft' : 'As built' }}</span>
      <span class="grow" />
      <BuilderWidth v-if="ready" v-model="width" />
      <template v-if="ready">
        <AiButton mode="section" label="Add a section with AI" :context="title" @use="addSection" />
        <button type="button" class="btn-line !min-h-9 !py-1 text-xs" @click="reread"><Icon name="refresh" class="size-4" />Read page again</button>
        <button v-if="record" type="button" class="btn-line !min-h-9 !py-1 text-xs" @click="restore"><Icon name="trash" class="size-4" />Restore original</button>
        <button type="button" class="btn-line !min-h-9 !py-1 text-xs" @click="save(false)"><Icon name="save" class="size-4" />Save draft</button>
        <button type="button" class="btn-brand !min-h-9 !py-1 text-xs" @click="save(true)"><Icon name="check" class="size-4" />Publish</button>
        <a :href="path" target="_blank" class="btn-line !min-h-9 !py-1 text-xs"><Icon name="eye" class="size-4" />View</a>
      </template>
    </div>
    <p v-if="!ready" class="p-10 text-center text-sm" role="status">{{ status || 'The page could not be opened.' }}</p>
    <ContentTools v-if="ready" />
    <!-- "site-shell" gives the canvas the website's own colours and type. -->
    <BuilderFrame v-if="ready" v-model:width="width">
      <div class="site-shell site-canvas !pb-0">
        <PageBuilder :CustomMediaLibraryComponent="media" :enable-default-products="false" show-publish-button show-close-button @handle-publish-page-builder="publish" @handle-close-page-builder="close" />
      </div>
    </BuilderFrame>
  </div>
</template>
