<script setup>
// The page builder's picture chooser, connected to the website's own media library.
import { getPageBuilder, usePageBuilderModal } from '@myissue/vue-website-page-builder';

const { data: items, error, load } = useAdminData('/api/admin/media', []);
const { closeMediaLibraryModal } = usePageBuilderModal();

async function choose(url) {
  await getPageBuilder().applySelectedImage({ src: url });
  closeMediaLibraryModal();
}
</script>

<template>
  <div class="admin-ui space-y-4 !bg-transparent p-2">
    <ImagePicker label="Upload a new picture" model-value="" @update:model-value="load" />
    <p v-if="error" role="alert" class="error-text">{{ error }}</p>
    <ul class="grid max-h-[55vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4">
      <li v-for="m in items" :key="m.id">
        <button type="button" class="block w-full overflow-hidden rounded-lg border border-line" @click="choose(m.url)">
          <img :src="m.url.replace('-1280.webp', '-640.webp')" :alt="m.alt" class="aspect-square w-full object-cover" loading="lazy">
        </button>
      </li>
      <li v-if="!items.length" class="col-span-full text-sm text-ink-soft">No pictures yet. Upload one above.</li>
    </ul>
  </div>
</template>
