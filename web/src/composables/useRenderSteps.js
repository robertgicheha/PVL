// Long pages (the home page) show their first screen at once and add the sections below it one at a time, each in its
// own short task, right after the first paint. The page is complete a moment later, but the phone is never blocked
// for long, so taps and scrolling answer straight away (Lighthouse "Total Blocking Time").
import { computed, ref } from 'vue';

const stage = ref(0);
let started = false;
const LAST = 60;
const pause = () => new Promise((resolve) => (globalThis.scheduler?.yield ? globalThis.scheduler.yield().then(resolve) : setTimeout(resolve, 0)));

async function run() {
  while (stage.value < LAST) {
    stage.value += 1;
    await pause();
  }
}

/** True once it is the turn of section number `step` (1, 2, 3 …). */
export function renderStep(step) {
  if (typeof window === 'undefined') return computed(() => true);
  if (!started) {
    started = true;
    requestAnimationFrame(() => setTimeout(run, 0));
  }
  return computed(() => stage.value >= step);
}
