<script setup>
const { data: site } = await useSite();
</script>

<template>
  <section class="band-blue mt-14">
    <div class="wrap flex flex-col items-start justify-between gap-6 py-12 lg:flex-row lg:items-center">
      <div>
        <h2 class="text-2xl font-extrabold sm:text-3xl">Ready to talk about your project?</h2>
        <p class="mt-2 text-white/90">Tell us what you want to build, repair or protect.</p>
      </div>
      <div class="flex flex-wrap gap-3">
        <RouterLink to="/get-a-quote" class="btn-light">Get a Quote <Icon name="arrow" class="size-4" /></RouterLink>
        <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I would like to discuss a project.')" target="_blank" rel="noopener" class="btn border border-white text-white hover:bg-white/10">WhatsApp us</a>
      </div>
    </div>
  </section>
</template>
