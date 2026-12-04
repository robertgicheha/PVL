<script setup>
// The split card used by sign in, forgot password and reset password: form on the left, photo on the right.
defineProps({ title: { type: String, required: true }, intro: { type: String, default: '' } });
</script>

<template>
  <main class="signin grid min-h-screen place-items-center bg-[#1f2428] p-3 sm:p-6">
    <div class="grid w-full max-w-6xl overflow-hidden rounded-2xl bg-white shadow-2xl md:min-h-[40rem] md:grid-cols-[22rem_1fr] lg:grid-cols-[24rem_1fr]">
      <!-- Form -->
      <div class="flex flex-col px-7 py-9 sm:px-9">
        <RouterLink to="/" aria-label="Back to the website"><img src="/brand/logo-214.webp" alt="Pawil Ventures Limited" width="107" height="60" class="h-14 w-auto"></RouterLink>
        <h1 class="mt-6 text-xl">{{ title }}</h1>
        <p class="mt-2 text-sm text-ink-soft">{{ intro }}</p>

        <slot />

        <RouterLink to="/" class="link mt-5 text-sm">← Back to the website</RouterLink>
        <p class="mt-auto pt-8 text-center text-xs text-ink-soft">© {{ new Date().getFullYear() }} Pawil Ventures Limited.<br>All rights reserved.</p>
      </div>

      <!-- Photo -->
      <div class="relative hidden min-h-[24rem] overflow-hidden text-white md:block">
        <img src="/brand/hero-1280.webp" alt="" width="1280" height="720" class="absolute inset-0 size-full object-cover">
        <div class="absolute inset-0 bg-gradient-to-br from-navy-950/90 via-navy-900/55 to-transparent" />
        <div class="relative p-10 lg:p-14">
          <p class="max-w-xs text-2xl leading-snug font-semibold">Manage everything on the website, in one place.</p>
          <p class="mt-3 max-w-xs text-slate-100">Pages, projects, leads, campaigns and the blog scheduler.</p>
          <RouterLink to="/" class="mt-5 inline-flex items-center gap-2 font-semibold underline underline-offset-4">View the website <Icon name="arrow" class="size-4" /></RouterLink>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.signin :deep(.input) { background: #f4f6f9; border-color: #d9dfe6; border-radius: 0.6rem; }
</style>
