<script setup>
defineProps({ name: { type: String, required: true } });
// 24px stroke icons, kept inline so no icon library is shipped.
const paths = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  chevron: 'M6 9l6 6 6-6',
  up: 'M12 19V5M6 11l6-6 6 6',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  phone: 'M5 4h4l2 5-2.500 1.500a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2',
  check: 'M5 13l4 4L19 7',
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  building: 'M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2',
  pencil: 'M4 20l4-1L19 8l-3-3L5 16l-1 4M14 7l3 3',
  shield: 'M12 3l7 3v6c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6l7-3M9 12l2 2 4-4',
  calendar: 'M5 5h14v15H5zM5 10h14M8 3v4M16 3v4',
  calculator: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  pin: 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11M12 12.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  quote: 'M7 7h4v4H9a2 2 0 002 2v2a4 4 0 01-4-4V7zm8 0h4v4h-2a2 2 0 002 2v2a4 4 0 01-4-4V7z',
  users: 'M16 11a3 3 0 100-6 3 3 0 000 6M8 11a3 3 0 100-6 3 3 0 000 6M2 20a6 6 0 0112 0M10 20a6 6 0 0112 0',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8',
  inbox: 'M4 13l3-8h10l3 8v6H4zM4 13h5a3 3 0 006 0h5',
  message: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14M16 16l4 4',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  megaphone: 'M4 10v4h3l9 5V5l-9 5zM19 9a4 4 0 010 6M7 14l1 6h3',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  cog: 'M12 15.5a3.500 3.500 0 100-7 3.500 3.500 0 000 7M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8M4 21a8 8 0 0116 0',
  panel: 'M11 7l-5 5 5 5M18 7l-5 5 5 5',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18M12 16a4 4 0 100-8 4 4 0 000 8M12 12h.01',
  pointer: 'M6 3l13 9-6 1 3 7-3 1-3-7-4 4z',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  image: 'M4 5h16v14H4zM8.500 11a1.500 1.500 0 100-3 1.500 1.500 0 000 3M4 17l5-4 4 3 3-3 4 4',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  refresh: 'M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5',
  eye: 'M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12M12 15a3 3 0 100-6 3 3 0 000 6',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  spark: 'M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM18.500 16l.700 2 2 .700-2 .700-.700 2-.700-2-2-.700 2-.700z',
  monitor: 'M3 5h18v11H3zM9 20h6M12 16v4',
  star: 'M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100-5.400-2.900-5.400 2.900 1-6.100L3.200 9.500l6.100-.900z',
};
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>
