<script setup>
// Three cards on a dark band, pulled up over the hero, as on the About page.
// cards: [{ title, text, image, icon, to, label, href }]  (href = outside link such as tel: or WhatsApp)
defineProps({ cards: { type: Array, required: true } });
</script>

<template>
  <section class="st-navy relative z-10 pb-14">
    <ul class="mx-auto -mt-28 grid w-full max-w-6xl gap-6 px-6 md:grid-cols-3">
      <li v-for="card in cards" :key="card.title" class="st-card flex flex-col">
        <div class="aspect-[16/10] overflow-hidden"><img :src="card.image" :srcset="imageSet(card.image)" sizes="(min-width: 768px) 360px, 100vw" alt="" width="640" height="400" loading="lazy" class="size-full object-cover" /></div>
        <div class="flex grow flex-col p-5">
          <div class="flex items-start justify-between gap-4">
            <h2 class="text-lg font-semibold leading-snug text-white">{{ card.title }}</h2>
            <Icon :name="card.icon || 'arrow'" class="size-9 shrink-0 text-white" />
          </div>
          <p class="mt-3 grow text-xs leading-relaxed text-blue-100 line-clamp-4">{{ card.text }}</p>
          <a v-if="card.href" :href="card.href" :target="card.href.startsWith('http') ? '_blank' : undefined" rel="noopener" class="st-btn-light mt-5">{{ card.label || 'Discover More' }}</a>
          <router-link v-else :to="card.to" class="st-btn-light mt-5">{{ card.label || 'Discover More' }}<span class="sr-only"> about {{ card.title }}</span></router-link>
        </div>
      </li>
    </ul>
  </section>
</template>
