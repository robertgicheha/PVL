<script setup>
// Small reusable table for read-only dashboard lists.
defineProps({
  title: { type: String, required: true },
  rows: { type: Array, default: () => [] },
  columns: { type: Array, required: true }, // [key, label, formatter?]
  empty: { type: String, default: 'Nothing here yet.' },
});
</script>

<template>
  <section class="panel overflow-x-auto">
    <h2 class="mb-3">{{ title }}</h2>
    <table v-if="rows.length" class="table">
      <thead><tr><th v-for="[key, label] in columns" :key="key" scope="col">{{ label }}</th></tr></thead>
      <tbody>
        <tr v-for="(row, i) in rows" :key="row.id || i">
          <td v-for="[key, , format] in columns" :key="key" class="max-w-xs break-words">{{ format ? format(row[key], row) : row[key] ?? '—' }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="text-sm text-ink-soft">{{ empty }}</p>
  </section>
</template>
