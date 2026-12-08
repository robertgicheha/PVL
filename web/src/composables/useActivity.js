// Slideshows and scrolling strips start moving once the visitor does something (scrolls, touches, clicks, moves the
// mouse or presses a key). The page then counts as "finished" as soon as it is drawn, which keeps it fast for
// phones and for Google's speed measurements, and nobody watches a slide change before they have looked at the page.
import { ref, watch } from 'vue';

export const userActive = ref(false);

if (typeof window !== 'undefined') {
  const events = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'scroll'];
  const wake = () => {
    userActive.value = true;
    document.documentElement.classList.add('pv-active');
    events.forEach((name) => window.removeEventListener(name, wake, true));
  };
  events.forEach((name) => window.addEventListener(name, wake, { capture: true, passive: true }));
}

/** Keeps a Swiper's autoplay stopped until the visitor is active. Call from @swiper. */
const held = new WeakSet();
export function holdAutoplay(swiper) {
  if (!swiper?.autoplay || userActive.value || held.has(swiper)) return;
  held.add(swiper);
  swiper.autoplay.stop();
  const stop = watch(userActive, (on) => {
    if (!on) return;
    stop();
    if (!swiper.destroyed && swiper.params.autoplay?.delay) swiper.autoplay.start();
  });
}
