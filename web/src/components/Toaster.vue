<script setup>
import { useToasts } from '../composables/useToast.js';

const { toasts, remove } = useToasts();
</script>

<template>
  <Teleport to="body">
    <div class="toaster pointer-events-none fixed top-3 right-3 z-[200] flex w-[min(22rem,calc(100vw-1.5rem))] flex-col gap-2 print:hidden" aria-live="polite">
      <TransitionGroup name="toast">
        <!-- A dashboard notification: title and text, opens the notification when clicked, goes after 5 seconds. -->
        <div v-for="t in toasts.filter((x) => x.type === 'notice')" :key="t.id" role="status" data-toast="notice"
          class="notice-toast pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-lg border border-slate-200 border-l-4 !border-l-sky-500 bg-white p-3 text-sm text-slate-900 shadow-xl">
          <span class="grid size-7 shrink-0 place-items-center rounded-full bg-sky-500 text-white"><Icon :name="t.icon" class="size-4" /></span>
          <RouterLink v-if="t.to" :to="t.to" class="min-w-0 grow" @click="remove(t.id)">
            <span class="block font-semibold leading-snug hover:underline">{{ t.title }}</span>
            <span v-if="t.text" class="mt-0.5 block text-xs leading-snug text-slate-600 line-clamp-2">{{ t.text }}</span>
          </RouterLink>
          <p v-else class="min-w-0 grow"><span class="block font-semibold leading-snug">{{ t.title }}</span><span v-if="t.text" class="mt-0.5 block text-xs text-slate-600 line-clamp-2">{{ t.text }}</span></p>
          <button type="button" class="-m-1 shrink-0 rounded p-1 text-slate-500 hover:text-slate-900" aria-label="Dismiss" @click="remove(t.id)"><Icon name="close" class="size-4" /></button>
          <span class="notice-timer absolute bottom-0 left-0 h-0.5 bg-sky-500" aria-hidden="true"></span>
        </div>
        <div v-for="t in toasts.filter((x) => x.type !== 'notice')" :key="t.id" :role="t.type === 'error' ? 'alert' : 'status'" :data-toast="t.type"
          class="pointer-events-auto flex items-start gap-3 rounded-lg border border-slate-200 border-l-4 bg-white p-3 text-sm text-slate-900 shadow-xl"
          :class="t.type === 'error' ? '!border-l-red-600' : '!border-l-emerald-600'">
          <span class="grid size-6 shrink-0 place-items-center rounded-full text-white" :class="t.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'"><Icon :name="t.type === 'error' ? 'close' : 'check'" class="size-3.5" /></span>
          <p class="min-w-0 grow break-words leading-snug">{{ t.text }}</p>
          <button type="button" class="-m-1 shrink-0 rounded p-1 text-slate-500 hover:text-slate-900" aria-label="Dismiss" @click="remove(t.id)"><Icon name="close" class="size-4" /></button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-enter-active, .toast-leave-active { transition: transform .25s ease, opacity .25s ease; }
.toast-enter-from, .toast-leave-to { transform: translateX(110%); opacity: 0; }
/* The line along the bottom of a notification shrinks over its 5 seconds. */
.notice-timer { width: 100%; animation: notice-timer 5s linear forwards; }
@keyframes notice-timer { to { width: 0; } }
@media (prefers-reduced-motion: reduce) { .notice-timer { animation: none; } }
</style>
