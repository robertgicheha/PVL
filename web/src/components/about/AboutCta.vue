<script setup>
// The closing band from the About page.
defineProps({
  title: { type: String, default: 'Ready to talk about your project?' },
  text: { type: String, default: 'Tell us what you want to build, repair or protect.' },
  label: { type: String, default: 'Get a Quote' },
  to: { type: String, default: '/get-a-quote' },
  message: { type: String, default: 'Hello Pawil Ventures, I would like to discuss a project.' },
});
const { data: site } = await useSite();
</script>

<template>
  <section class="st-navy border-t border-white/10">
    <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-6 py-12">
      <div>
        <h2 class="text-2xl font-semibold text-white">{{ title }}</h2>
        <p class="mt-2 text-sm text-blue-100">{{ text }}</p>
      </div>
      <div class="flex flex-wrap gap-3">
        <router-link :to="to" class="st-btn">{{ label }}</router-link>
        <a :href="whatsappLink(site.whatsapp, message)" target="_blank" rel="noopener" class="st-btn-light">WhatsApp us</a>
      </div>
    </div>
  </section>
</template>
