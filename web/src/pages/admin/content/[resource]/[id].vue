<script setup>
// One item of content. The writing is on the left; publishing, search engine and sharing settings are on the right.
const route = useRoute();
const { resource: name, id } = route.params;
const isNew = id === 'new';
const resource = ref(null);
const form = ref(null);
const options = reactive({});
const history = ref([]);
const fieldErrors = ref({});
const failed = ref('');
const busy = ref(false);
const tab = ref('write');
const writing = name === 'posts'; // articles get a writing layout: cover, large title, then the text
// Case studies are a contractor's best trust signal (audit issue 23): show what is still missing.
const caseStudy = computed(() => (name === 'projects' && form.value
  ? [['Client type', form.value.client_type], ['Value band', form.value.value_band], ['Duration', form.value.duration], ['Scope', form.value.scope], ['Outcome', form.value.outcome], ['Gallery photos', form.value.gallery?.length]].filter(([, v]) => !v).map(([k]) => k)
  : []));

function toForm(row) {
  return Object.fromEntries(resource.value.fields.map((f) => {
    let value = row[f.name];
    if (f.type === 'datetime') value = toEatInput(value);
    else if (f.type === 'faqs' || f.type === 'gallery') value = [...(value || [])];
    else if (f.type === 'files') value = (Array.isArray(value) ? value : []).map((d) => ({ ...d }));
    else if (f.type === 'plan') value = value && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : {};
    else if (f.type === 'boolean') value = Boolean(value);
    else if (value == null) value = f.type === 'select' ? f.options[0] : f.type === 'number' ? 0 : '';
    return [f.name, value];
  }));
}
async function load() {
  try {
    resource.value = (await adminFetch('/api/admin/schema'))[name];
    for (const field of resource.value.fields.filter((f) => f.type === 'relation')) {
      options[field.source] = await adminFetch(`/api/admin/options/${field.source}`);
    }
    form.value = toForm(isNew ? {} : await adminFetch(`/api/admin/content/${name}/${id}`));
    if (!isNew) history.value = await adminFetch(`/api/admin/content/${name}/${id}/history`);
  } catch (e) { failed.value = errorText(e); }
}
onMounted(load);

async function save(status) {
  busy.value = true;
  failed.value = '';
  fieldErrors.value = {};
  if (typeof status === 'string' && 'status' in form.value) form.value.status = status;
  const body = { ...form.value };
  for (const f of resource.value.fields.filter((x) => x.type === 'datetime')) body[f.name] = fromEatInput(body[f.name]);
  try {
    const result = await adminFetch(`/api/admin/content/${name}${isNew ? '' : `/${id}`}`, { method: isNew ? 'POST' : 'PUT', body });
    if (isNew) return await navigateTo(`/admin/content/${name}/${result.id}`);
    await load();
  } catch (e) {
    fieldErrors.value = e.data?.fields || {};
    failed.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
async function remove() {
  if (!window.confirm('Delete this item? A copy stays in the change history in the database.')) return;
  await adminFetch(`/api/admin/content/${name}/${id}`, { method: 'DELETE' });
  await navigateTo(`/admin/content/${name}`);
}
function restore(version) {
  form.value = toForm(version.data);
  toast.success('Earlier version loaded into the form. Select Save to apply it.');
}

// ── Which field goes where ──
const field = (key) => resource.value?.fields.find((f) => f.name === key);
const has = (key) => Boolean(field(key));
const featured = computed(() => (has('image') ? 'image' : has('hero_image') ? 'hero_image' : ''));
const titleKey = computed(() => resource.value?.titleField || 'title');
const bodyKey = computed(() => resource.value?.fields.find((f) => f.type === 'richtext')?.name);
const introKey = computed(() => ['excerpt', 'summary', 'description'].find(has));
const SIDE = {
  publish: ['status', 'publish_at', 'project_status', 'featured', 'sort_order'],
  organise: ['author_id', 'category', 'tags', 'service_slug', 'county'],
  seo: ['slug', 'focus_keyword', 'seo_title', 'seo_description'],
  sharing: ['og_image', 'canonical_url', 'noindex'],
};
const sideNames = computed(() => (has('seo_title') || has('status') ? Object.values(SIDE).flat() : []));
const panels = computed(() => [['publish', 'Publishing', 'calendar'], ['organise', 'Author and tags', 'users'], ['seo', 'Search engines (SEO)', 'search'], ['sharing', 'Sharing and indexing', 'globe']]
  .map(([key, title, icon]) => ({ key, title, icon, fields: sideNames.value.length ? SIDE[key].map(field).filter(Boolean) : [] }))
  .filter((p) => p.fields.length));
// Everything not shown elsewhere stays in the main column.
const mainFields = computed(() => {
  const taken = new Set([...sideNames.value, featured.value, featured.value && `${featured.value}_alt`]);
  if (writing) [titleKey.value, introKey.value, bodyKey.value].forEach((k) => taken.add(k));
  return resource.value.fields.filter((f) => !taken.has(f.name));
});
const wide = (f) => ['richtext', 'textarea', 'faqs', 'gallery', 'image', 'files', 'file', 'plan'].includes(f.type) || ['title', 'name', 'question'].includes(f.name);

// ── Search preview, public address and AI ──
const PREFIX = { posts: '/blog/', services: '/services/', projects: '/', locations: '/locations/', industries: '/industries/', pages: '/p/', downloads: '/downloads/' };
const OWN = { home: '/', about: '/about', 'why-choose-us': '/why-choose-us', industries: '/industries', testimonials: '/testimonials', 'privacy-policy': '/privacy', 'terms-and-conditions': '/terms' };
const address = computed(() => {
  const slug = form.value?.slug || '';
  if (!PREFIX[name]) return '';
  return (name === 'pages' && OWN[slug]) || `${PREFIX[name]}${slug || '…'}`;
});
const origin = typeof location === 'undefined' ? '' : location.origin;
const snippet = computed(() => ({
  title: form.value.seo_title || form.value[titleKey.value] || 'Page title',
  description: form.value.seo_description || form.value[introKey.value] || 'Add a description of up to 155 characters.',
}));
const about = computed(() => String(form.value?.[titleKey.value] || resource.value?.label || ''));
const plain = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
function applySeo(r) {
  for (const [key, value] of Object.entries({ seo_title: r.seo_title?.slice(0, 60), seo_description: r.seo_description?.slice(0, 155), focus_keyword: r.focus_keyword, tags: r.tags, excerpt: r.excerpt })) {
    if (value && has(key) && !(key === 'excerpt' && form.value.excerpt)) form.value[key] = value;
  }
  if (r.slug && has('slug') && !form.value.slug) form.value.slug = r.slug;
}
function useImage(saved) {
  form.value[featured.value] = saved.url;
  if (has(`${featured.value}_alt`)) form.value[`${featured.value}_alt`] = saved.alt;
}
const authorName = computed(() => options.team?.find((t) => t.id === form.value?.author_id)?.name || '');
const words = computed(() => plain(form.value?.[bodyKey.value]).split(' ').filter(Boolean).length);

// Built-in SEO checklist for posts, services and locations.
const checklist = computed(() => {
  if (!resource.value?.seoChecklist || !form.value) return [];
  const f = form.value;
  const body = f.body || '';
  const target = name === 'services' ? 800 : name === 'posts' ? 600 : 200;
  return [
    [f.seo_title && f.seo_title.length <= 60, `SEO title of up to 60 characters (${(f.seo_title || '').length})`],
    [f.seo_description && f.seo_description.length <= 155, `Description of up to 155 characters (${(f.seo_description || '').length})`],
    [!/<h1[\s>]/i.test(body), 'One H1: the title is the H1, so none in the content'],
    [/<h2[\s>]/i.test(body), 'Has at least one subheading'],
    [words.value >= target, `At least ${target} words (${words.value})`],
    [name === 'posts' ? Boolean(f.service_slug) : /href="\/services\/|href="\/get-a-quote|href="\/book-a-visit/.test(body) || name === 'services', name === 'posts' ? 'Linked to a service page' : 'Links to a service or enquiry page'],
    [!f.image || Boolean(f.image_alt), 'Image has a description'],
    [!/water\s+proofing/i.test(`${f.title} ${body}`), 'Spelling: "waterproofing" is one word (house style)'],
    [(body.match(/href="\//g) || []).length >= 3, 'At least 3 internal links to other pages'],
    ...(f.focus_keyword ? [[`${f.title} ${f.seo_title} ${plain(body)}`.toLowerCase().includes(f.focus_keyword.toLowerCase()), 'The focus keyword is used']] : []),
    ...(name === 'posts' ? [[Boolean(f.category), 'Has a category'], [Boolean(f.author_id), 'Has a named author']] : []),
  ];
});
</script>

<template>
  <div class="space-y-4">
    <DashHero>
      <template #back><RouterLink :to="`/admin/content/${name}`" class="link mb-1 !text-xs">← Back to list</RouterLink></template>
      <template #title>{{ writing ? (isNew ? 'Post a blog' : 'Edit article') : `${isNew ? 'Add' : 'Edit'}: ${resource?.label || ''}` }}</template>
      <template v-if="form && writing" #about>{{ words }} words · {{ Math.max(1, Math.round(words / 220)) }} min read</template>
      <div v-if="form" class="segmented" role="group" aria-label="View">
        <button type="button" :class="tab === 'write' && 'is-on'" :aria-pressed="tab === 'write'" @click="tab = 'write'"><Icon name="pencil" class="size-4" />Write</button>
        <button v-if="bodyKey" type="button" :class="tab === 'preview' && 'is-on'" :aria-pressed="tab === 'preview'" @click="tab = 'preview'"><Icon name="eye" class="size-4" />Preview</button>
      </div>
    </DashHero>
    <p v-if="!form && failed" role="alert" class="error-text">{{ failed }}</p>
    <p v-if="caseStudy.length" class="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Case-study details still missing for this project: <strong>{{ caseStudy.join(', ') }}</strong>. Projects with a client type, value band, duration, scope, outcome and photos build more trust.</p>
    <div v-if="route.query.review && form?.status === 'draft'" class="rounded border border-brand-200 bg-brand-50 p-3 text-sm text-brand-900">Reviewing a drafted blog post. Amend the article below, then click <strong>Save and publish</strong> to put it on the website.</div>

    <form v-if="form" class="grid grid-cols-1 items-start gap-4" :class="panels.length && 'xl:grid-cols-[minmax(0,1fr)_22rem]'" @submit.prevent="save()">
      <!-- ═══════════════ LEFT: THE CONTENT ═══════════════ -->
      <div class="min-w-0 space-y-4">
        <section v-if="tab === 'preview'" class="panel">
          <PagePreview :title="form[titleKey]" :kicker="form.category || form.eyebrow || ''" :intro="form[introKey] || ''" :image="featured ? form[featured] : ''" :body="form[bodyKey] || ''" :byline="writing ? [authorName || 'Pawil Ventures', `${Math.max(1, Math.round(words / 220))} min read`].join(' · ') : ''" />
        </section>

        <template v-else>
          <!-- Writing layout for articles -->
          <section v-if="writing" class="panel !p-0">
            <div v-if="form.image" class="aspect-[21/9] overflow-hidden rounded-t-2xl"><img :src="form.image" :alt="form.image_alt" class="size-full object-cover"></div>
            <div class="mx-auto max-w-3xl space-y-4 p-5 sm:p-8">
              <div class="flex items-start gap-2">
                <textarea v-model="form.title" rows="2" maxlength="250" required aria-label="Title" placeholder="Article title" class="w-full resize-none bg-transparent text-2xl leading-tight outline-none sm:text-3xl" />
                <AiButton :current="form.title" context="Title of a blog article, under 70 characters" @use="(v) => form.title = v.slice(0, 250)" />
              </div>
              <p v-if="fieldErrors.title" class="error-text">{{ fieldErrors.title }}</p>
              <div class="flex items-start gap-2 border-b border-[var(--adm-line)] pb-3">
                <textarea v-model="form.excerpt" rows="2" maxlength="400" aria-label="Summary" placeholder="A short summary that draws the reader in" class="w-full resize-none bg-transparent text-base text-ink-soft outline-none" />
                <AiButton :current="form.excerpt" :context="`Summary of the article: ${about}`" @use="(v) => form.excerpt = v.slice(0, 400)" />
              </div>
              <RichEditor v-model="form.body" :context="about" />
              <p v-if="fieldErrors.body" class="error-text">{{ fieldErrors.body }}</p>
            </div>
          </section>

          <section v-if="mainFields.length" class="panel">
            <h2 class="section-title mb-4 border-b border-[var(--adm-line)] pb-3"><Icon name="pencil" class="size-5" />{{ writing ? 'More' : 'Content' }}</h2>
            <div class="grid gap-5 sm:grid-cols-2">
              <div v-for="f in mainFields" :key="f.name" :class="wide(f) && 'sm:col-span-2'">
                <template v-if="f.type === 'richtext'">
                  <span class="label">{{ f.label }}</span>
                  <RichEditor v-model="form[f.name]" :context="about" />
                </template>
                <ImagePicker v-else-if="f.type === 'image'" v-model="form[f.name]" :label="f.label" @alt="`${f.name}_alt` in form && !form[`${f.name}_alt`] && (form[`${f.name}_alt`] = $event)" />
                <FileList v-else-if="f.type === 'files'" v-model="form[f.name]" :label="f.label" />
                <FileField v-else-if="f.type === 'file'" v-model="form[f.name]" :label="f.label" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip" />
                <fieldset v-else-if="f.type === 'plan'" class="rounded-xl border border-[var(--adm-line)] p-4">
                  <legend class="label px-1">{{ f.label }}</legend>
                  <FloorPlanStudio v-model="form[f.name]" :project="form" />
                </fieldset>
                <template v-else-if="f.type === 'gallery'">
                  <span class="label">{{ f.label }}</span>
                  <ul class="flex flex-wrap gap-2">
                    <li v-for="(src, i) in form.gallery" :key="src" class="text-center"><img :src="src.replace('-1280.webp', '-640.webp')" alt="" class="size-24 rounded-lg object-cover"><button type="button" class="link" @click="form.gallery.splice(i, 1)">Remove</button></li>
                  </ul>
                  <ImagePicker label="Add a gallery image" :model-value="''" @update:model-value="$event && form.gallery.push($event)" />
                </template>
                <fieldset v-else-if="f.type === 'faqs'" class="space-y-3">
                  <legend class="label">{{ f.label }}</legend>
                  <div v-for="(faq, i) in form.faqs" :key="i" class="space-y-2 rounded-xl bg-mist p-3">
                    <FormField v-model="faq.question" label="Question" />
                    <FormField v-model="faq.answer" label="Answer" as="textarea" />
                    <button type="button" class="link" @click="form.faqs.splice(i, 1)">Remove</button>
                  </div>
                  <button type="button" class="btn-line" @click="form.faqs.push({ question: '', answer: '' })"><Icon name="plus" class="size-4" />Add a question</button>
                </fieldset>
                <label v-else-if="f.type === 'boolean'" class="flex gap-3 text-sm"><input v-model="form[f.name]" type="checkbox">{{ f.label }}</label>
                <div v-else-if="f.type === 'relation'">
                  <label class="label" :for="f.name">{{ f.label }}</label>
                  <select :id="f.name" v-model="form[f.name]" class="input"><option value="">None</option><option v-for="o in options[f.source]" :key="o[f.valueKey]" :value="o[f.valueKey]">{{ o[f.labelKey] }}</option></select>
                </div>
                <FormField v-else v-model="form[f.name]" :label="f.type === 'datetime' ? `${f.label} (EAT)` : f.label" :as="f.type === 'textarea' ? 'textarea' : f.type === 'select' ? 'select' : 'input'" :options="f.options" :type="f.type === 'select' || f.type === 'textarea' ? undefined : f.type === 'datetime' ? 'datetime-local' : f.type === 'number' ? 'number' : 'text'" :maxlength="f.max" />
                <p v-if="f.help" class="mt-1 text-xs text-ink-soft">{{ f.help }}</p>
                <p v-if="fieldErrors[f.name]" class="error-text">{{ fieldErrors[f.name] }}</p>
              </div>
            </div>
          </section>
        </template>

        <!-- Actions stay at the bottom of the window while the form scrolls. -->
        <div class="panel sticky bottom-3 z-10 flex flex-wrap items-center gap-2 !py-3">
          <button class="btn-dark" :disabled="busy"><Icon name="save" class="size-4" />{{ busy ? 'Saving…' : 'Save' }}</button>
          <button v-if="form.status === 'draft'" type="button" class="btn-line" :disabled="busy" @click="save('published')"><Icon name="check" class="size-4" />Save and publish</button>
          <RouterLink v-if="name === 'pages' && !isNew && form.slug !== 'home' && !OWN[form.slug]" :to="`/admin/page-builder/${id}`" class="btn-line"><Icon name="star" class="size-4" />Design this page</RouterLink>
          <RouterLink v-else-if="!isNew && address && !address.includes('…')" :to="{ path: '/admin/page-builder/live', query: { path: address } }" class="btn-line"><Icon name="star" class="size-4" />Design the live page</RouterLink>
          <a v-if="!isNew && form.status === 'published' && address" :href="address" target="_blank" class="btn-line"><Icon name="eye" class="size-4" />View</a>
          <span class="grow" />
          <button v-if="!isNew" type="button" class="btn text-red-700" @click="remove"><Icon name="trash" class="size-4" />Delete</button>
        </div>
        <p v-if="failed" role="alert" class="error-text">{{ failed }}</p>
      </div>

      <!-- ═══════════════ RIGHT: PUBLISHING, SEO AND SHARING ═══════════════ -->
      <aside v-if="panels.length" class="min-w-0 space-y-4">
        <section v-if="featured" class="panel space-y-3">
          <h2 class="section-title"><Icon name="image" class="size-5" />Featured image</h2>
          <ImagePicker v-model="form[featured]" :label="field(featured).label" @alt="has(`${featured}_alt`) && !form[`${featured}_alt`] && (form[`${featured}_alt`] = $event)" />
          <ImageStudio :title="form[titleKey]" :category="form.category || ''" :current="form[featured]" @use="useImage" />
          <FormField v-if="has(`${featured}_alt`)" v-model="form[`${featured}_alt`]" label="Image description (alt text)" maxlength="300" :error="fieldErrors[`${featured}_alt`]" />
        </section>

        <section v-for="panel in panels" :key="panel.key" class="panel space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="section-title"><Icon :name="panel.icon" class="size-5" />{{ panel.title }}</h2>
            <AiButton v-if="panel.key === 'seo'" mode="seo" label="Fill with AI" :context="`${about}. ${plain(form[bodyKey]).slice(0, 500)}`" @use="applySeo" />
          </div>
          <div v-if="panel.key === 'seo'" class="rounded-lg border border-[var(--adm-line)] bg-white p-3" aria-label="How it may look in Google">
            <p class="truncate text-[11px] text-slate-600">{{ origin }}{{ address }}</p>
            <p class="truncate text-base text-[#1a0dab]">{{ snippet.title }}</p>
            <p class="line-clamp-2 text-xs text-slate-600">{{ snippet.description }}</p>
          </div>
          <div v-for="f in panel.fields" :key="f.name">
            <label v-if="f.type === 'boolean'" class="flex items-center gap-2 text-sm"><input v-model="form[f.name]" type="checkbox">{{ f.label }}</label>
            <div v-else-if="f.type === 'relation'">
              <label class="label" :for="f.name">{{ f.label }}</label>
              <select :id="f.name" v-model="form[f.name]" class="input"><option value="">None</option><option v-for="o in options[f.source]" :key="o[f.valueKey]" :value="o[f.valueKey]">{{ o[f.labelKey] }}</option></select>
            </div>
            <ImagePicker v-else-if="f.type === 'image'" v-model="form[f.name]" :label="f.label" />
            <FormField v-else v-model="form[f.name]" :label="f.type === 'datetime' ? `${f.label} (EAT)` : f.label" :as="f.type === 'textarea' ? 'textarea' : f.type === 'select' ? 'select' : 'input'" :options="f.options" :type="f.type === 'select' || f.type === 'textarea' ? undefined : f.type === 'datetime' ? 'datetime-local' : f.type === 'number' ? 'number' : 'text'" :maxlength="f.max" />
            <p v-if="['seo_title', 'seo_description'].includes(f.name)" class="mt-1 text-right text-[11px] text-ink-soft">{{ String(form[f.name] || '').length }} / {{ f.max }}</p>
            <p v-else-if="f.help" class="mt-1 text-xs text-ink-soft">{{ f.help }}</p>
            <p v-if="fieldErrors[f.name]" class="error-text">{{ fieldErrors[f.name] }}</p>
          </div>
        </section>

        <section v-if="checklist.length" class="panel">
          <h2 class="section-title mb-3"><Icon name="check" class="size-5" />SEO checklist</h2>
          <ul class="space-y-2 text-sm"><li v-for="[ok, text] in checklist" :key="text" class="flex gap-2"><span :class="ok ? 'text-green-700' : 'text-amber-700'" aria-hidden="true">{{ ok ? '✓' : '○' }}</span><span><span class="sr-only">{{ ok ? 'Done:' : 'To do:' }}</span> {{ text }}</span></li></ul>
        </section>
        <section v-if="history.length" class="panel">
          <h2 class="section-title mb-3"><Icon name="refresh" class="size-5" />Change history</h2>
          <ul class="max-h-56 space-y-2 overflow-y-auto text-sm"><li v-for="h in history" :key="h.id">{{ h.action }} by {{ h.user || 'system' }}<br><span class="text-xs text-ink-soft">{{ dateTime(h.created_at) }}</span> <button v-if="h.action === 'update'" type="button" class="link" @click="restore(h)">Load previous version</button></li></ul>
        </section>
      </aside>
    </form>
  </div>
</template>
