<script setup>
const route = useRoute();
// These pages have their own address; serving them here as well would duplicate the content.
const reserved = ['home', 'about', 'why-choose-us', 'industries', 'testimonials', 'privacy-policy', 'terms-and-conditions', 'faq', 'cost-estimator', 'book-a-visit', 'contact', 'downloads'];
if (reserved.includes(String(route.params.slug))) {
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true });
}
</script>

<template>
  <CmsPage :key="String(route.params.slug)" :slug="String(route.params.slug)" />
</template>
