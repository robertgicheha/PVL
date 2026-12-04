<script setup>
const { data, error: loadError, load } = useAdminData('/api/admin/cms');
const nav = ref({ header: [], footer: [], cta: { label: '', to: '' } });
const branding = ref({ footerText: '', announcement: { enabled: false, text: '', link: '', label: '' } });
const maintenance = ref({ enabled: false, message: '' });
const error = ref('');
const notice = ref('');
const user = useAdminUser();
watch(data, (d) => {
  if (!d) return;
  nav.value = JSON.parse(JSON.stringify(d.navigation));
  branding.value = JSON.parse(JSON.stringify(d.branding));
  maintenance.value = { ...d.maintenance };
}, { immediate: true });

const move = (list, i, d) => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; };
async function save(path, body, message) {
  error.value = ''; notice.value = '';
  try { await adminFetch(`/api/admin/cms/${path}`, { method: 'PUT', body }); notice.value = message; await load(); } catch (e) { error.value = errorText(e); }
}
const reset = async () => {
  if (!window.confirm('Restore the original menus?')) return;
  await adminFetch('/api/admin/cms/navigation/reset', { method: 'POST' });
  notice.value = 'Menus restored';
  await load();
};
const KIND = { link: 'A link', services: 'Services drop-down (lists every service automatically)', menu: 'A drop-down with links you choose' };
</script>

<template>
  <div class="space-y-5">
    <DashHero>
      <template #title>Menus and branding</template>
    </DashHero>
    <ToastOn type="error" :text="loadError || error" />
    <ToastOn type="success" :text="notice" />

    <template v-if="data">
      <form class="panel space-y-4" @submit.prevent="save('navigation', nav, 'Menus saved')">
        <div class="flex flex-wrap items-center justify-between gap-3"><h2>Main menu</h2><button type="button" class="link" @click="reset">Restore original</button></div>
        <p class="text-sm text-ink-soft">The same menu becomes the hamburger menu on phones and tablets. Links start with / for pages on this site (for example /services) or https:// for other sites.</p>
        <ol class="space-y-3">
          <li v-for="(item, i) in nav.header" :key="i" class="rounded border border-line p-3">
            <div class="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr_auto]">
              <FormField v-model="item.label" label="Label" /><FormField v-model="item.to" label="Link" optional />
              <label><span class="label">Type</span><select v-model="item.kind" class="input"><option v-for="(l, k) in KIND" :key="k" :value="k">{{ l }}</option></select></label>
              <div class="flex items-end gap-2 pb-2 text-sm"><button type="button" class="link" @click="move(nav.header, i, -1)">Up</button><button type="button" class="link" @click="move(nav.header, i, 1)">Down</button><button type="button" class="link" @click="nav.header.splice(i, 1)">Remove</button></div>
            </div>
            <div v-if="item.kind === 'menu'" class="mt-3 space-y-2 border-l-2 border-brand-100 pl-4">
              <div v-for="(c, j) in item.children" :key="j" class="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><FormField v-model="c.label" label="Drop-down label" /><FormField v-model="c.to" label="Link" /><button type="button" class="link self-end pb-3 text-left text-sm" @click="item.children.splice(j, 1)">Remove</button></div>
              <button type="button" class="link text-sm" @click="item.children.push({ label: '', to: '' })">+ Add a link to this drop-down</button>
            </div>
          </li>
        </ol>
        <button type="button" class="btn-line" @click="nav.header.push({ label: '', to: '/', kind: 'link', children: [] })">+ Add a menu item</button>
        <div class="grid gap-3 sm:grid-cols-2"><FormField v-model="nav.cta.label" label="Header button text" /><FormField v-model="nav.cta.to" label="Header button link" /></div>
        <h3 class="text-base">Footer links</h3>
        <div v-for="(f, i) in nav.footer" :key="i" class="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><FormField v-model="f.label" label="Label" /><FormField v-model="f.to" label="Link" /><div class="flex items-end gap-2 pb-3 text-sm"><button type="button" class="link" @click="move(nav.footer, i, -1)">Up</button><button type="button" class="link" @click="move(nav.footer, i, 1)">Down</button><button type="button" class="link" @click="nav.footer.splice(i, 1)">Remove</button></div></div>
        <button type="button" class="btn-line" @click="nav.footer.push({ label: '', to: '/' })">+ Add a footer link</button>
        <div><button class="btn-dark"><Icon name="save" class="size-4" />Save menus</button></div>
      </form>

      <form class="panel space-y-4" @submit.prevent="save('branding', branding, 'Saved')">
        <h2>Footer text and announcement bar</h2>
        <FormField v-model="branding.footerText" label="Text under the logo in the footer" as="textarea" rows="3" />
        <label class="flex gap-2 text-sm font-semibold"><input v-model="branding.announcement.enabled" type="checkbox"> Show an announcement bar above the menu on every page</label>
        <div v-if="branding.announcement.enabled" class="grid gap-3 sm:grid-cols-3"><FormField v-model="branding.announcement.text" label="Message" /><FormField v-model="branding.announcement.label" label="Link text" optional /><FormField v-model="branding.announcement.link" label="Link" optional /></div>
        <button class="btn-dark"><Icon name="save" class="size-4" />Save</button>
      </form>

      <form v-if="user?.role === 'admin'" class="panel space-y-3" @submit.prevent="save('maintenance', maintenance, maintenance.enabled ? 'Maintenance mode is ON: visitors see a notice' : 'Maintenance mode is off')">
        <h2>Maintenance mode</h2>
        <p class="text-sm text-ink-soft">While on, visitors see a short notice (and search engines are told to come back later). This dashboard keeps working so you can finish your changes.</p>
        <label class="flex gap-2 text-sm font-semibold"><input v-model="maintenance.enabled" type="checkbox"> Put the website into maintenance mode</label>
        <FormField v-model="maintenance.message" label="Message visitors see" as="textarea" rows="2" />
        <button class="btn-dark"><Icon name="save" class="size-4" />Save</button>
      </form>
    </template>
  </div>
</template>
