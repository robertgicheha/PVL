<script setup>
const { data: site } = await useSite();
const route = useRoute();
const scrolled = ref(false);
const pageName = useState('page-name', () => '');

// The pre-filled WhatsApp message names the page the visitor is on.
const link = computed(() => {
  const service = site.value.services.find((s) => route.path === `/services/${s.slug}`);
  const topic = service ? service.title
    : route.matched[0]?.path === '/:slug' ? `a project like ${pageName.value || 'the one on your website'}`
      : route.path.startsWith('/blog/') ? 'a topic from your blog'
        : 'your services';
  return whatsappLink(site.value.whatsapp, `Hello Pawil Ventures, I would like to ask about ${topic}.`);
});

const onScroll = () => { scrolled.value = window.scrollY > 600; };
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }));
onUnmounted(() => window.removeEventListener('scroll', onScroll));
const toTop = () => window.scrollTo({ top: 0 });
</script>

<template>
  <div>
    <div class="fixed right-4 bottom-20 z-20 flex flex-col items-end gap-3 md:bottom-6">
      <button v-show="scrolled" type="button" aria-label="Scroll to top" class="grid size-11 place-items-center rounded-full border border-line bg-white shadow-lg" @click="toTop">
        <Icon name="up" class="size-5" />
      </button>
      <a :href="link" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp" class="grid size-14 place-items-center rounded-full bg-[#128c4a] text-white shadow-xl transition hover:scale-105">
        <svg viewBox="0 0 24 24" class="size-7" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.600 15L2 22l5.100-1.300A10 10 0 1 0 12 2m0 18.200a8.200 8.200 0 0 1-4.200-1.200l-.300-.200-3 .800.800-2.900-.200-.300A8.200 8.200 0 1 1 12 20.200m4.500-6.100c-.200-.100-1.500-.700-1.700-.800s-.400-.100-.600.100l-.800 1c-.100.200-.300.200-.500.100a6.700 6.700 0 0 1-3.300-2.900c-.300-.400.200-.400.700-1.300.100-.200 0-.300 0-.500l-.800-1.800c-.200-.500-.400-.400-.600-.400h-.500a1 1 0 0 0-.700.300c-.200.300-.900.900-.900 2.200s.900 2.500 1.100 2.700a9.600 9.600 0 0 0 3.700 3.300c1.400.600 1.900.600 2.600.500.400-.100 1.500-.600 1.700-1.200s.200-1.100.100-1.200z" /></svg>
      </a>
    </div>
    <div class="fixed inset-x-0 bottom-0 z-20 grid grid-cols-2 gap-2 border-t border-line bg-white p-2 md:hidden">
      <a class="btn-line" :href="`tel:${site.phone?.replace(/\s/g, '')}`"><Icon name="phone" class="size-4" /> Call us</a>
      <RouterLink class="btn-dark" to="/get-a-quote">Get a quote</RouterLink>
    </div>
  </div>
</template>
