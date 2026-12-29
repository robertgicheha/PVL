<script setup>
// Share buttons for articles, projects and downloads. WhatsApp, Facebook, LinkedIn, X, Telegram and email open their
// own share screens. Instagram, TikTok and YouTube have no web share link: on a phone they open the phone's share
// sheet (where those apps appear); on a computer the link is copied, ready to paste into a post, story or message.
import { siFacebook, siInstagram, siTelegram, siTiktok, siWhatsapp, siX, siYoutube } from 'simple-icons';
import { toast } from '../composables/useToast.js';

const props = defineProps({
  url: { type: String, required: true }, // full address, with https://
  title: { type: String, required: true },
  text: { type: String, default: '' },
  label: { type: String, default: 'Share' },
  dark: { type: Boolean, default: false }, // on a dark band
  compact: { type: Boolean, default: false },
});

const link = computed(() => encodeURIComponent(props.url));
// Shared messages read:  Title / (blank line) / -Description / Link.  Page counts ("24 pages.") are left out.
const description = computed(() => String(props.text || '').replace(/\s*\b\d+\s+pages?\b\.?/gi, '').replace(/^[\s\-–—:]+/, '').trim());
const heading = computed(() => (description.value ? `${props.title}\n\n-${description.value}` : props.title));
const full = computed(() => `${heading.value}\n${props.url}`);
const message = computed(() => encodeURIComponent(heading.value));
const LINKEDIN = 'M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z';
const MAIL = 'M2 4h20a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 2v.4l10 6.25L22 6.4V6H2zm20 2.75-9.47 5.92a1 1 0 0 1-1.06 0L2 8.75V18h20V8.75z';
const LINK = 'M10.6 13.4a1 1 0 0 1 0-1.4l3.6-3.6a1 1 0 1 1 1.4 1.4L12 13.4a1 1 0 0 1-1.4 0zM8.5 20.5a4.95 4.95 0 0 1-3.5-8.45l2.1-2.1a1 1 0 1 1 1.4 1.4l-2.1 2.1a2.95 2.95 0 0 0 4.17 4.17l2.1-2.1a1 1 0 1 1 1.4 1.4l-2.1 2.1a4.93 4.93 0 0 1-3.5 1.48zm8.4-6.05a1 1 0 0 1-.7-1.7l2.1-2.1a2.95 2.95 0 0 0-4.17-4.17l-2.1 2.1a1 1 0 1 1-1.4-1.4l2.1-2.1a4.95 4.95 0 0 1 7 7l-2.1 2.1a1 1 0 0 1-.73.27z';

const networks = computed(() => [
  { name: 'WhatsApp', path: siWhatsapp.path, colour: `#${siWhatsapp.hex}`, href: `https://wa.me/?text=${encodeURIComponent(full.value)}` },
  { name: 'Facebook', path: siFacebook.path, colour: `#${siFacebook.hex}`, href: `https://www.facebook.com/sharer/sharer.php?u=${link.value}` },
  { name: 'LinkedIn', path: LINKEDIN, colour: '#0A66C2', href: `https://www.linkedin.com/sharing/share-offsite/?url=${link.value}` },
  { name: 'Instagram', path: siInstagram.path, colour: `#${siInstagram.hex}`, app: 'https://www.instagram.com/' },
  { name: 'TikTok', path: siTiktok.path, colour: '#000000', app: 'https://www.tiktok.com/' },
  { name: 'YouTube', path: siYoutube.path, colour: `#${siYoutube.hex}`, app: 'https://www.youtube.com/' },
  { name: 'X', path: siX.path, colour: '#000000', href: `https://x.com/intent/post?text=${message.value}&url=${link.value}` },
  { name: 'Telegram', path: siTelegram.path, colour: `#${siTelegram.hex}`, href: `https://t.me/share/url?url=${link.value}&text=${message.value}` },
  { name: 'Email', path: MAIL, colour: '#4E4F50', href: `mailto:?subject=${encodeURIComponent(props.title)}&body=${encodeURIComponent(full.value)}` },
]);

const phone = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;
async function copy(quiet = false) {
  try {
    await navigator.clipboard.writeText(props.url);
    if (!quiet) toast.success('Link copied');
    return true;
  } catch {
    window.prompt('Copy this link', props.url);
    return false;
  }
}
async function nativeShare() {
  // The link is inside the text (not a separate url), so apps show the message in the same order and only once.
  try { await navigator.share({ title: props.title, text: full.value }); } catch { /* closed */ }
}
// Instagram, TikTok and YouTube: the phone's share sheet, or copy the link and open the app's website.
async function appShare(network) {
  if (phone()) return nativeShare();
  await copy(true);
  toast.success(`Link copied. Paste it in your ${network.name} post, story, bio or message.`);
  window.open(network.app, '_blank', 'noopener');
}
const canShare = ref(false);
onMounted(() => { canShare.value = typeof navigator.share === 'function'; });
</script>

<template>
  <div class="share-bar" :class="dark && 'is-dark'">
    <p v-if="label" class="mb-2.5 text-[11px] font-bold tracking-[0.12em] uppercase" :class="dark ? 'text-white/80' : 'text-muted-foreground'">{{ label }}</p>
    <ul class="flex flex-wrap gap-2" role="list">
      <li v-if="canShare" class="sm:hidden">
        <button type="button" class="share-btn !w-auto gap-2 px-3.5 font-semibold" @click="nativeShare">
          <svg viewBox="0 0 24 24" class="size-4" aria-hidden="true"><path fill="currentColor" d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z" /></svg>Share
        </button>
      </li>
      <li v-for="n in networks" :key="n.name">
        <a v-if="n.href" :href="n.href" target="_blank" rel="noopener" class="share-btn" :style="{ '--brand': n.colour }" :aria-label="`Share on ${n.name}`" :title="`Share on ${n.name}`">
          <svg viewBox="0 0 24 24" class="size-[1.1rem]" aria-hidden="true"><path fill="currentColor" :d="n.path" /></svg>
        </a>
        <button v-else type="button" class="share-btn" :style="{ '--brand': n.colour }" :aria-label="`Share on ${n.name}`" :title="`Share on ${n.name}`" @click="appShare(n)">
          <svg viewBox="0 0 24 24" class="size-[1.1rem]" aria-hidden="true"><path fill="currentColor" :d="n.path" /></svg>
        </button>
      </li>
      <li>
        <button type="button" class="share-btn !w-auto gap-2 px-3.5 text-xs font-semibold" aria-label="Copy link" @click="copy()">
          <svg viewBox="0 0 24 24" class="size-4" aria-hidden="true"><path fill="currentColor" :d="LINK" /></svg>Copy link
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.share-btn {
  display: inline-flex; height: 2.75rem; min-width: 2.75rem; align-items: center; justify-content: center; border-radius: 999px;
  border: 1px solid var(--color-border); background: var(--color-card); color: var(--color-foreground); transition: background-color .15s, color .15s, border-color .15s, transform .15s;
}
.share-btn:hover, .share-btn:focus-visible { background: var(--brand, var(--color-primary)); border-color: var(--brand, var(--color-primary)); color: #fff; transform: translateY(-1px); }
.is-dark .share-btn { background: rgb(255 255 255 / .08); border-color: rgb(255 255 255 / .25); color: #fff; }
</style>
