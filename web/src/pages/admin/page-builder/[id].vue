<script setup>
// The full-window editor. The builder package is large, so it is only downloaded on this screen.
import { getPageBuilder, PageBuilder, pageBuilder } from '@myissue/vue-website-page-builder';
import '@myissue/vue-website-page-builder/style.css';
import '../../../assets/css/builder-fonts.css';
import BuilderMedia from '../../../components/admin/BuilderMedia.vue';

useSeoMeta({ title: 'Page builder | Pawil Ventures', robots: 'noindex, nofollow' });
const app = getCurrentInstance().appContext.app;
if (!app.config.globalProperties.$pageBuilder) app.use(pageBuilder);

const route = useRoute();
const user = useAdminUser();
const page = ref(null);
const error = ref('');
const notice = ref('');
const media = markRaw(BuilderMedia);
const width = useBuilderWidth();
let service;

// A page that has only ordinary text starts with that text in one section, so nothing has to be retyped.
const startingHtml = (record) => record.builder_html
  || (record.body ? `<div id="pagebuilder"><section data-component-title="Page text"><div class="pbx-mx-auto pbx-max-w-4xl pbx-px-6 pbx-py-12">${record.body}</div></section></div>` : '');

onMounted(async () => {
  try {
    const record = await adminFetch(`/api/admin/page-builder/${route.params.id}`);
    page.value = record;
    await nextTick();
    service = getPageBuilder();
    const config = {
      updateOrCreate: { formType: 'update', formName: `page-${record.id}` },
      resourceData: { id: record.id, title: record.title },
      userForPageBuilder: { name: user.value?.name || 'Editor' },
      userSettings: { language: { default: 'en', disableLanguageDropDown: true }, autoSave: true, disableH1: true },
      settings: { brandColor: '#0b72b3', buttonColor: '#0b72b3' },
    };
    const html = startingHtml(record);
    if (!html) return await service.startBuilder(config, []);
    const { components, pageSettings } = service.parsePageBuilderHTML(html);
    await service.startBuilder({ ...config, pageSettings }, components);
  } catch (e) { error.value = errorText(e); }
});

async function save(status) {
  error.value = '';
  notice.value = '';
  try {
    await service.handleManualSave();
    const html = service.getSavedPageHtml();
    if (html === false) throw new Error('nothing saved');
    await adminFetch(`/api/admin/page-builder/${page.value.id}`, { method: 'PUT', body: { html, status } });
    page.value.status = status;
    // The website now holds this version, so the copy kept in the browser is no longer needed.
    Object.keys(localStorage).filter((key) => key.startsWith(`page-builder-update-resource-page-${page.value.id}-`) && !key.endsWith('-history')).forEach((key) => localStorage.removeItem(key));
    notice.value = status === 'published' ? 'Published to the website.' : 'Draft saved.';
  } catch (e) { error.value = e.data ? errorText(e) : 'The page could not be saved. Please try again.'; }
}
// "Publish" in the builder's own toolbar.
const publish = () => save('published');
const saveDraft = () => save('draft');
const close = () => navigateTo('/admin/page-builder');
</script>

<template>
  <div class="flex h-dvh flex-col overflow-hidden bg-white">
    <div class="admin-ui flex shrink-0 flex-wrap items-center gap-3 border-b border-line !bg-white px-4 py-2 text-sm">
      <RouterLink to="/admin/page-builder" class="btn-line !min-h-9 !px-3 !py-1 text-xs"><Icon name="left" class="size-4" />All pages</RouterLink>
      <span class="grid size-9 place-items-center rounded-lg bg-[var(--adm-active)] text-[var(--adm-accent)]"><Icon name="file" class="size-4" /></span>
      <strong v-if="page">{{ page.title }}</strong>
      <span v-if="page" class="badge">{{ page.status }}</span>
      <span class="grow" />
      <BuilderWidth v-if="page" v-model="width" />
      <ToastOn type="success" :text="notice" />
      <ToastOn type="error" :text="error" />
      <button v-if="page?.status === 'draft'" type="button" class="btn-line !min-h-9 !py-1" @click="saveDraft"><Icon name="save" class="size-4" />Save draft</button>
      <span class="text-ink-soft">Use “Publish” in the editor to put it on the website.</span>
    </div>
    <ContentTools v-if="page" />
    <BuilderFrame v-if="page" v-model:width="width">
      <div class="site-canvas">
        <PageBuilder :CustomMediaLibraryComponent="media" :enable-default-products="false" show-publish-button show-close-button @handle-publish-page-builder="publish" @handle-close-page-builder="close" />
      </div>
    </BuilderFrame>
    <p v-else-if="!error" class="p-8 text-sm" role="status">Opening the editor…</p>
  </div>
</template>
