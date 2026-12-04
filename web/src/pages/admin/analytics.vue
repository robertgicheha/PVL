<script setup>
const { data, error, load } = useAdminData('/api/admin/analytics');
const user = useAdminUser();
const busy = ref(false);
async function refresh() {
  busy.value = true;
  try {
    const result = await adminFetch('/api/admin/analytics/refresh', { method: 'POST' });
    await load();
    error.value = result.errors.join(' — ');
  } catch (e) { error.value = errorText(e); }
  busy.value = false;
}
const columns = (label) => [['label', label], ['value', 'Total']];
const keywords = computed(() => (data.value?.searchConsole?.keywords || []).map((k) => ({
  query: k.keys[0], clicks: k.clicks, impressions: k.impressions, ctr: `${(k.ctr * 100).toFixed(1)}%`, position: k.position.toFixed(1),
})));
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Analytics</template>
      <button v-if="user?.role === 'admin'" type="button" class="btn-dark" :disabled="busy" @click="refresh"><Icon name="refresh" class="size-4" />Refresh from Google</button>
    </DashHero>
    <ToastOn type="error" :text="error" />
    <template v-if="data">
      <p v-if="!data.status.ga4 || !data.status.searchConsole" class="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-900">Connect a Google service account to show {{ !data.status.ga4 ? 'Google Analytics 4' : '' }} {{ !data.status.searchConsole ? 'Search Console' : '' }} data. Steps are in the deployment guide.</p>
      <section v-if="data.ga4" class="space-y-4">
        <div class="panel"><p class="text-sm text-ink-soft">Visitors, last 28 days (updated {{ dateTime(data.ga4.fetchedAt) }})</p><p class="text-3xl font-extrabold">{{ data.ga4.visitors }}</p></div>
        <div class="grid gap-4 xl:grid-cols-2">
          <AdminList title="Traffic sources" :rows="data.ga4.sources" :columns="columns('Channel')" />
          <AdminList title="Top pages" :rows="data.ga4.topPages" :columns="columns('Page')" />
        </div>
      </section>
      <div class="grid gap-4 xl:grid-cols-2">
        <AdminList title="Enquiries by source, 28 days" :rows="data.enquirySources" :columns="columns('Source')" />
        <AdminList title="Enquiries by page, 28 days" :rows="data.enquiryPages" :columns="columns('Page')" />
      </div>
      <template v-if="data.searchConsole">
        <AdminList title="Search keywords: rankings and clicks" :rows="keywords" :columns="[['query', 'Keyword'], ['position', 'Average position'], ['clicks', 'Clicks'], ['impressions', 'Impressions'], ['ctr', 'CTR']]" />
        <AdminList title="Indexing status" :rows="data.searchConsole.indexing" :columns="[['page', 'Page'], ['state', 'Google status']]" />
      </template>
    </template>
  </div>
</template>
