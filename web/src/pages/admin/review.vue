<script setup>
useSeoMeta({ title: 'Review blog post | Pawil Ventures', robots: 'noindex, nofollow' });
const route = useRoute();
const token = computed(() => {
  const raw = String(route.hash || '').replace(/^#/, '');
  return new URLSearchParams(raw.startsWith('token=') ? raw : `token=${raw}`).get('token') || '';
});
const preview = ref(null);
const error = ref('');
const busy = ref(false);
const user = useAdminUser();

async function load() {
  if (!token.value) { error.value = 'This review link is missing its code.'; return; }
  busy.value = true;
  error.value = '';
  try {
    preview.value = await $fetch('/api/review/check', {
      method: 'POST', body: { token: token.value }, headers: { 'x-requested-with': 'pawil' },
    });
  } catch (e) { error.value = errorText(e); }
  finally { busy.value = false; }
}
onMounted(load);

async function openEditor() {
  if (!preview.value) return;
  const target = `${preview.value.url}?review=${encodeURIComponent(token.value)}`;
  if (!user.value) return navigateTo(`/pvl?next=${encodeURIComponent(target)}`);
  await navigateTo(target);
}
</script>

<template>
  <AuthPanel title="Blog post ready for review" intro="This article was drafted by the blog scheduler. Sign in to amend it and publish it on the website.">
    <p v-if="busy" class="mt-6 text-sm text-ink-soft">Opening your preview…</p>
    <div v-if="error" class="mt-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{{ error }}</div>
    <div v-if="preview" class="mt-6 space-y-3">
      <p class="text-xs font-semibold tracking-wide text-ink-soft uppercase">Preview · {{ preview.post.status }}</p>
      <img v-if="preview.post.image" :src="preview.post.image" :alt="preview.post.image_alt || preview.post.title" class="w-full rounded-lg object-cover">
      <h2 class="text-lg font-bold leading-snug">{{ preview.post.title }}</h2>
      <p v-if="preview.post.excerpt" class="text-sm leading-relaxed text-ink-soft">{{ preview.post.excerpt }}</p>
      <p class="text-sm text-ink-soft">Nothing is live yet. Open the dashboard to make changes, then click <strong>Save and publish</strong>.</p>
      <button type="button" class="btn w-full rounded-full bg-navy-900 py-3 text-white hover:bg-navy-800" @click="openEditor">
        {{ user ? 'Open in dashboard' : 'Sign in and review' }}
      </button>
    </div>
  </AuthPanel>
</template>
