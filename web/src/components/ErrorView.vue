<script setup>
// Error page for 404 (not found), 503 (down for maintenance), and any other failure.
// A little building site: bricks drop into place, a crane sways, the number shimmers. Motion is turned off
// automatically for visitors who ask their device for reduced motion.
const props = defineProps({ error: { type: Object, required: true } });
const router = useRouter();
const code = computed(() => props.error.statusCode || 500);
const kind = computed(() => (code.value === 404 ? 'missing' : code.value === 503 ? 'down' : 'broken'));
const copy = computed(() => ({
  missing: ['This page is still on the drawing board', 'The address may have changed or the page was removed. Try one of these instead.'],
  down: ['We are doing some maintenance', 'We will be back shortly. You can still reach us by phone or WhatsApp.'],
  broken: ['Something went wrong on our side', 'It is not you. We could not load this page just now. Try again, or reach us directly.'],
}[kind.value]));
useHead({ title: () => (kind.value === 'missing' ? 'Page not found' : 'Something went wrong'), meta: [{ name: 'robots', content: 'noindex' }] });

const links = [['Our services', '/services'], ['Projects', '/projects'], ['Get a quote', '/get-a-quote'], ['Contact', '/contact']];
const retry = () => { clearError({ redirect: router.currentRoute.value.fullPath }); window.location.reload(); };
const home = () => clearError({ redirect: '/' });
// A soft glow that follows the pointer.
const glow = reactive({ x: 50, y: 40 });
const move = (e) => { glow.x = (e.clientX / window.innerWidth) * 100; glow.y = (e.clientY / window.innerHeight) * 100; };
</script>

<template>
  <main class="err relative isolate grid min-h-[78vh] place-items-center overflow-hidden px-4 py-16 text-white" @pointermove="move">
    <div class="err-grid absolute inset-0 -z-10" aria-hidden="true" />
    <div class="absolute inset-0 -z-10" aria-hidden="true" :style="{ background: `radial-gradient(34rem circle at ${glow.x}% ${glow.y}%, rgb(25 157 233 / 0.28), transparent 60%)` }" />

    <div class="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
      <div class="text-center lg:text-left">
        <p class="err-rise text-xs font-bold tracking-[0.3em] text-brand-300 uppercase" style="--d: 0s">Error {{ code }}</p>
        <p class="err-number mt-2 text-[7rem] leading-none font-bold sm:text-[10rem]" :aria-label="`Error ${code}`">
          <span v-for="(d, i) in String(code)" :key="i" class="err-digit inline-block" :style="{ '--i': i }">{{ d }}</span>
        </p>
        <h1 class="err-rise mt-2 text-2xl text-white sm:text-4xl" style="--d: 0.35s">{{ copy[0] }}</h1>
        <p class="err-rise mx-auto mt-3 max-w-md text-slate-200 lg:mx-0" style="--d: 0.45s">{{ copy[1] }}</p>

        <div class="err-rise mt-7 flex flex-wrap justify-center gap-3 lg:justify-start" style="--d: 0.55s">
          <button v-if="kind === 'broken'" type="button" class="btn-brand" @click="retry">Try again</button>
          <button type="button" :class="kind === 'broken' ? 'btn border border-white/40 text-white hover:bg-white/10' : 'btn-brand'" @click="home">Go to the home page</button>
        </div>

        <ul v-if="kind !== 'down'" class="err-rise mt-8 flex flex-wrap justify-center gap-2 lg:justify-start" style="--d: 0.7s" aria-label="Useful pages">
          <li v-for="[label, to] in links" :key="to"><a :href="to" class="inline-flex min-h-10 items-center rounded-full border border-white/20 px-4 text-sm text-slate-100 transition hover:border-brand-300 hover:bg-white/10" @click.prevent="clearError({ redirect: to })">{{ label }}</a></li>
        </ul>
      </div>

      <!-- Building site -->
      <svg viewBox="0 0 360 320" class="mx-auto w-full max-w-sm" role="img" aria-label="A crane building a wall, one brick at a time">
        <defs>
          <linearGradient id="err-brick" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#76cff2" /><stop offset="1" stop-color="#05a7e8" /></linearGradient>
        </defs>
        <line x1="20" y1="290" x2="340" y2="290" stroke="#76cff2" stroke-opacity=".5" stroke-width="2" />
        <!-- wall: rows of bricks fall into place -->
        <g v-for="(row, r) in [0, 1, 2, 3]" :key="r">
          <rect v-for="c in (r % 2 ? 4 : 5)" :key="c" class="err-brick" :style="{ '--n': r * 5 + c }" :x="40 + (c - 1) * 50 + (r % 2 ? 25 : 0)" :y="262 - r * 28" width="46" height="24" rx="3" fill="url(#err-brick)" :opacity="0.55 + r * 0.1" />
        </g>
        <!-- crane -->
        <g stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M334 290V60M322 290V60l12 12-12 12 12 12-12 12 12 12-12 12" stroke-opacity=".7" stroke-width="2" />
          <g class="err-arm"><path d="M100 60H350M334 60l-70-30M334 60l16-30M100 60l40-30" /><g class="err-hook"><path d="M150 60V120" stroke-width="2" /><rect x="138" y="120" width="24" height="12" rx="2" fill="#05a7e8" stroke="none" /></g></g>
        </g>
        <circle class="err-spark" cx="350" cy="60" r="4" fill="#fde68a" />
      </svg>
    </div>
  </main>
</template>

<style scoped>
.err { background: linear-gradient(150deg, var(--color-navy-950) 0%, var(--color-navy-900) 55%, var(--color-navy-800) 100%); }
.err-grid {
  background-image: linear-gradient(rgb(127 195 243 / 0.08) 1px, transparent 1px), linear-gradient(90deg, rgb(127 195 243 / 0.08) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: radial-gradient(ellipse at center, #000 30%, transparent 75%);
  animation: grid-drift 24s linear infinite;
}
@keyframes grid-drift { to { background-position: 44px 44px; } }

.err-rise { animation: rise 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) var(--d, 0s) backwards; }
@keyframes rise { from { opacity: 0; transform: translateY(18px); } }

.err-number { font-family: var(--font-display); letter-spacing: -0.04em; }
.err-digit {
  background: linear-gradient(100deg, #fff 20%, #76cff2 45%, #05a7e8 55%, #fff 80%);
  background-size: 250% 100%;
  -webkit-background-clip: text; background-clip: text; color: transparent;
  animation: digit-in 0.9s cubic-bezier(0.2, 0.9, 0.3, 1.2) calc(var(--i) * 0.12s) backwards, shimmer 5s ease-in-out calc(1s + var(--i) * 0.2s) infinite;
}
@keyframes digit-in { from { opacity: 0; transform: translateY(-40px) scale(0.8) rotate(-6deg); } }
@keyframes shimmer { 0%, 100% { background-position: 100% 0; } 50% { background-position: 0 0; } }

.err-brick { animation: brick-drop 0.7s cubic-bezier(0.3, 1.4, 0.5, 1) calc(var(--n) * 0.11s + 0.3s) backwards; }
@keyframes brick-drop { from { opacity: 0; transform: translateY(-120px); } }
.err-arm { transform-origin: 334px 60px; animation: sway 6s ease-in-out infinite; }
@keyframes sway { 0%, 100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg); } }
.err-hook { animation: hook 3.2s ease-in-out infinite; transform-box: fill-box; }
@keyframes hook { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(26px); } }
.err-spark { animation: blink 1.6s ease-in-out infinite; }
@keyframes blink { 50% { opacity: 0.2; } }
</style>
