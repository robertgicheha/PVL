<template>
  <div>
    <!-- ═══════════════ CONFIRM OR UNSUBSCRIBE ═══════════════ -->
    <section class="py-24 md:py-32 bg-muted/40">
      <div class="container mx-auto px-6 max-w-lg">
        <div class="rounded-2xl bg-card border border-border shadow-sm p-8 text-center">
          <h1 class="text-2xl font-bold text-foreground">{{ action === 'confirm' ? 'Confirm your subscription' : 'Unsubscribe' }}</h1>
          <p v-if="done" role="status" class="mt-4 text-muted-foreground">{{ done }}</p>
          <template v-else>
            <p class="mt-4 text-muted-foreground">Select the button to continue.</p>
            <button type="button" class="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-hover transition-all disabled:opacity-50 mt-6" :disabled="busy" @click="send">{{ action === 'confirm' ? 'Confirm' : 'Unsubscribe' }}</button>
          </template>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { useSeoMeta } from '@unhead/vue';
import { useSubmit } from '../../composables/useSubmit.js';
import { createError } from '../../composables/nuxt-compat.js';

const route = useRoute();
const action = route.params.action === 'unsubscribe' ? 'unsubscribe' : 'confirm';
if (!['confirm', 'unsubscribe'].includes(route.params.action as string)) throw createError({ statusCode: 404 });
useSeoMeta({ title: 'Newsletter | Pawil Ventures', robots: 'noindex' });
const done = ref('');
const { busy, message, submit } = useSubmit();
async function send() {
  const result = await submit(`/api/newsletter/${action}`, { token: route.query.token });
  if (result) done.value = result.message;
}
</script>
