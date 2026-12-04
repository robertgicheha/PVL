<script setup>
const { data, error: loadError, load } = useAdminData('/api/admin/cms');
const banners = ref({});
const error = ref('');
const notice = ref('');
watch(data, (d) => {
  if (!d) return;
  banners.value = Object.fromEntries(d.bannerPages.map(([path]) => [path, { image: '', alt: '', eyebrow: '', ...(d.banners[path] || {}) }]));
}, { immediate: true });

async function save() {
  error.value = ''; notice.value = '';
  try {
    await adminFetch('/api/admin/cms/banners', { method: 'PUT', body: { banners: banners.value } });
    notice.value = 'Saved. The banners update within a minute.';
    await load();
  } catch (e) { error.value = errorText(e); }
}
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Page banners</template>
      <button type="button" class="btn-dark" @click="save"><Icon name="save" class="size-4" />Save banners</button>
    </DashHero>
    <div class="rounded border border-brand-200 bg-brand-50 p-4 text-sm">
      The banner is the photo behind the page title and breadcrumb. Choose a different photo for each page here. Other pages set theirs where you edit them:
      <ul class="mt-2 list-disc space-y-1 pl-5">
        <li><strong>Each service, location and industry:</strong> the <em>Banner image</em> field on the item (if empty, its main image is used).</li>
        <li><strong>Each project and blog post:</strong> its main image is the banner.</li>
        <li><strong>About, Why choose us, Industries, Testimonials, Privacy, Terms and other pages:</strong> the <em>Hero image</em> field under <RouterLink to="/admin/content/pages" class="link">Pages</RouterLink>.</li>
      </ul>
    </div>
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />
    <ul v-if="data" class="grid gap-4 lg:grid-cols-2">
      <li v-for="[path, label] in data.bannerPages" :key="path" class="panel space-y-3">
        <div class="flex items-center justify-between"><h2 class="text-base">{{ label }}</h2><RouterLink :to="path" target="_blank" class="link text-xs">{{ path }}</RouterLink></div>
        <img v-if="banners[path]?.image" :src="banners[path].image" alt="" class="aspect-[16/6] w-full rounded object-cover">
        <ImagePicker v-model="banners[path].image" label="Banner photo" @alt="!banners[path].alt && (banners[path].alt = $event)" />
        <FormField v-model="banners[path].alt" label="Photo description (alt text)" optional />
        <FormField v-model="banners[path].eyebrow" label="Small heading above the title" optional />
      </li>
    </ul>
  </div>
</template>
