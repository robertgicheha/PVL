<script setup>
// Comments under an article. New comments wait for approval in Dashboard › Blog › Blog comments.
import { formatDate } from '../../composables/useSite.js';

const props = defineProps({ slug: { type: String, required: true }, comments: { type: Array, default: () => [] } });
const form = reactive({ name: '', email: '', body: '', website: '' });
const turnstile = ref('');
const box = ref(null);
const active = ref(false); // the spam check loads once someone starts typing
const done = ref('');
const { busy, errors, submit } = useSubmit();
async function send() {
  const result = await submit('/api/comments', { ...form, slug: props.slug, turnstile: turnstile.value });
  box.value?.reset();
  if (result) done.value = result.message || 'Thank you. Your comment will appear once it has been approved.';
}
</script>

<template>
  <section class="border-t border-border pt-8" aria-labelledby="comments-title">
    <h2 id="comments-title" class="text-lg font-semibold text-foreground">{{ comments.length ? `${comments.length} comment${comments.length > 1 ? 's' : ''}` : 'Leave a comment' }}</h2>
    <ol v-if="comments.length" class="mt-5 space-y-5">
      <li v-for="c in comments" :key="c.id" class="flex gap-4">
        <span class="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--st-navy)] text-sm font-semibold text-white" aria-hidden="true">{{ c.name.charAt(0).toUpperCase() }}</span>
        <div class="min-w-0">
          <p class="text-sm"><strong class="font-semibold text-foreground">{{ c.name }}</strong> <span class="text-xs text-muted-foreground">· {{ formatDate(c.created_at) }}</span></p>
          <p class="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{{ c.body }}</p>
        </div>
      </li>
    </ol>
    <h3 v-if="comments.length" class="mt-8 text-base font-semibold text-foreground">Leave a comment</h3>

    <p v-if="done" role="status" class="mt-5 border-l-4 border-[var(--brand-blue,#05a7e8)] bg-[var(--brand-light,#f0f4f4)] p-4 text-sm text-foreground">{{ done }}</p>
    <form v-else class="mt-5 space-y-4" novalidate @submit.prevent="send" @focusin="active = true">
      <div>
        <label for="comment-body" class="sr-only">Your comment</label>
        <textarea id="comment-body" v-model="form.body" rows="5" required maxlength="3000" placeholder="Your comment" class="w-full border border-border bg-card px-5 py-4 text-sm text-foreground outline-none focus:border-[var(--st-navy)]" :aria-invalid="!!errors.body"></textarea>
        <p v-if="errors.body" class="mt-1 text-xs text-red-600">{{ errors.body }}</p>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label for="comment-name" class="sr-only">Your name</label>
          <input id="comment-name" v-model="form.name" required maxlength="120" autocomplete="name" placeholder="Your name" class="w-full border border-border bg-card px-5 py-3 text-sm text-foreground outline-none focus:border-[var(--st-navy)]" :aria-invalid="!!errors.name" />
          <p v-if="errors.name" class="mt-1 text-xs text-red-600">{{ errors.name }}</p>
        </div>
        <div>
          <label for="comment-email" class="sr-only">Your email (optional, never shown)</label>
          <input id="comment-email" v-model="form.email" type="email" maxlength="190" autocomplete="email" placeholder="Your email (optional, never shown)" class="w-full border border-border bg-card px-5 py-3 text-sm text-foreground outline-none focus:border-[var(--st-navy)]" :aria-invalid="!!errors.email" />
          <p v-if="errors.email" class="mt-1 text-xs text-red-600">{{ errors.email }}</p>
        </div>
      </div>
      <HoneypotField v-model="form.website" />
      <TurnstileBox v-if="active" ref="box" v-model="turnstile" />
      <div class="flex flex-wrap items-center gap-4">
        <button type="submit" class="inline-flex min-h-[2.75rem] items-center border-2 border-[var(--st-navy)] px-8 text-sm font-semibold text-foreground hover:bg-[var(--st-navy)] hover:text-white disabled:opacity-50" :disabled="busy">{{ busy ? 'Sending…' : 'Submit' }}</button>
        <p class="text-xs text-muted-foreground">Comments appear after a quick check by our team.</p>
      </div>
    </form>
  </section>
</template>
