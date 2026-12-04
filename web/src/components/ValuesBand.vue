<script setup>
defineProps({ items: { type: Array, required: true }, title: { type: String, default: 'A better way to build.' } });
</script>

<template>
  <section class="bg-mist" aria-labelledby="values-title">
    <div class="wrap grid gap-10 py-14 lg:grid-cols-[1fr_2fr] lg:py-16">
      <div>
        <p class="eyebrow">Vision, mission and values</p>
        <h2 id="values-title" class="mt-2 text-2xl leading-tight font-extrabold sm:text-3xl">{{ title }}</h2>
        <p class="mt-3 text-sm text-ink-soft">What we are working towards and how we go about it.</p>
      </div>
      <ul class="grid gap-5 sm:grid-cols-3">
        <li v-for="v in items" :key="v.title" class="rounded-lg border border-line bg-white p-6">
          <Icon :name="v.icon || 'check'" class="size-9 text-brand-700" />
          <h3 class="mt-4 text-base">{{ v.title }}</h3>
          <p class="mt-2 text-sm leading-relaxed text-ink-soft">{{ v.text }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>
