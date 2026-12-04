<script setup>
import { toast } from '../../composables/useToast.js';
const { data, error, load } = useAdminData('/api/admin/media', []);
const card = (m) => ({ title: m.alt, sub: m.url.split('/').pop(), image: m.url });
async function copy(url) {
  try { await navigator.clipboard.writeText(url); toast.success('Link copied'); } catch { toast.error('The link could not be copied'); }
}
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Media library</template>
      <template #about>Uploads are converted to WebP in two sizes, and location data is removed.</template>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <ImagePicker class="panel" label="Upload an image" model-value="" @update:model-value="load" />
    <DashList :items="data || []" :card="card" name="media" pictures empty="No uploads yet.">
      <template #actions="{ row }">
        <button type="button" class="mini-btn" @click="copy(row.url)"><Icon name="copy" class="size-3.5" />Copy link</button>
        <a class="mini-btn" :href="row.url" target="_blank" :aria-label="`Open ${row.alt}`"><Icon name="eye" class="size-3.5" /></a>
      </template>
    </DashList>
  </div>
</template>
