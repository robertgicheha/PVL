// Project photographs for pages that have no picture of their own (heroes, cards, the photo beside the page text).
// photo(n) gives a different project photo for each number, so a page does not repeat the same picture.
import { computed } from 'vue';
import { useContent } from './useSite.js';

export async function usePagePhotos() {
  const projects = await useContent('/api/public/projects');
  const pictured = computed(() => (projects.value?.items || []).filter((p) => p.image));
  function photo(index) {
    const list = pictured.value;
    const p = list.length ? list[index % list.length] : null;
    return { image: p?.image || '/brand/hero-1280.webp', alt: p?.image_alt || p?.title || '' };
  }
  return { photo, pictured };
}
