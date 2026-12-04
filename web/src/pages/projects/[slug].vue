<template>
  <div>
    <!-- ═══════════════ PAGE HERO ═══════════════ -->
    <section class="relative overflow-hidden border-b border-border bg-background">
      <img v-if="project.image" :src="project.image" :srcset="imageSet(project.image)" sizes="100vw" :alt="project.image_alt || project.title || ''" width="1280" height="720" fetchpriority="high" class="absolute inset-y-0 right-0 h-full w-full object-cover lg:w-2/3" />
      <div class="hero-fade-x absolute inset-0"></div>
      <div class="hero-fade-y absolute inset-0"></div>
      <div class="relative container mx-auto px-6 max-w-6xl py-12 md:py-20">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-muted-foreground">
          <ol class="flex flex-wrap gap-2">
            <li><router-link to="/" class="hover:underline underline-offset-2">Home</router-link> /</li>
            <li v-for="([name, to], i) in crumbs" :key="to">
              <router-link v-if="i < crumbs.length - 1" :to="to" class="hover:underline underline-offset-2">{{ name }} /</router-link>
              <span v-else aria-current="page" class="font-semibold text-foreground">{{ name }}</span>
            </li>
          </ol>
        </nav>
        <span class="inline-flex text-[11px] font-bold tracking-[0.12em] uppercase text-primary mb-4">Project</span>
        <h1 class="text-3xl md:text-[2.75rem] font-bold leading-[1.1] tracking-tight text-foreground mb-5 max-w-3xl">{{ project.title }}</h1>
        <p class="text-foreground text-sm md:text-base leading-relaxed max-w-lg">{{ project.excerpt }}</p>
      </div>
    </section>
    <!-- ═══════════════ PROJECT STORY AND FACTS ═══════════════ -->
    <section class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl grid gap-10 lg:grid-cols-[1fr_20rem]">
        <article>
          <img v-if="project.image" :src="project.image" :srcset="imageSet(project.image)" sizes="(min-width: 1024px) 760px, 100vw" :alt="project.image_alt" width="1280" height="720" class="w-full rounded-2xl shadow-lg" />
          <div v-if="project.scope" class="mt-8"><h2 class="text-xl font-bold text-foreground">Scope</h2><p class="mt-3 leading-relaxed text-muted-foreground whitespace-pre-line">{{ project.scope }}</p></div>
          <div v-if="project.outcome" class="mt-8"><h2 class="text-xl font-bold text-foreground">Outcome</h2><p class="mt-3 leading-relaxed text-muted-foreground whitespace-pre-line">{{ project.outcome }}</p></div>
          <div class="prose-pv mt-6" v-html="project.body"></div>
        </article>
        <aside class="rounded-2xl bg-card border border-border shadow-sm self-start p-6 lg:sticky lg:top-24">
          <h2 class="text-lg font-bold text-foreground">Project facts</h2>
          <dl class="mt-3 divide-y divide-border text-sm">
            <div v-for="[label, value] in facts" :key="label" class="flex justify-between gap-4 py-2.5"><dt class="text-muted-foreground">{{ label }}</dt><dd class="text-right font-semibold text-foreground">{{ value }}</dd></div>
          </dl>
          <router-link to="/get-a-quote" class="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-hover transition-all disabled:opacity-50 mt-5 w-full">Plan a similar project</router-link>
        </aside>
      </div>
    </section>
    <!-- ═══════════════ GALLERY ═══════════════ -->
    <section v-if="project.gallery?.length" class="py-16 md:py-24 bg-muted/40">
      <div class="container mx-auto px-6 max-w-6xl">
        <div class="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p class="text-primary text-xs font-semibold tracking-widest uppercase mb-3">Photos</p>
            <h2 class="text-2xl md:text-3xl font-bold text-foreground leading-tight tracking-tight">Gallery</h2>
          </div>
        </div>
        <ul class="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <li v-for="(src, i) in project.gallery" :key="src">
            <a :href="src"><img :src="src.replace('-1280.webp', '-640.webp')" :alt="`${project.title}, photo ${i + 1}`" loading="lazy" width="640" height="480" class="aspect-[4/3] w-full rounded-2xl object-cover hover:opacity-90 transition" /></a>
          </li>
        </ul>
      </div>
    </section>
    <!-- ═══════════════ MORE PROJECTS ═══════════════ -->
    <section v-if="project.related.length" class="py-16 md:py-24 bg-background">
      <div class="container mx-auto px-6 max-w-6xl">
        <div class="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p class="text-primary text-xs font-semibold tracking-widest uppercase mb-3">Our work</p>
            <h2 class="text-2xl md:text-3xl font-bold text-foreground leading-tight tracking-tight">More projects</h2>
          </div>
          <router-link to="/projects" class="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline underline-offset-4 shrink-0">View all projects <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <router-link v-for="p in project.related" :key="p.slug" :to="`/projects/${p.slug}`" class="group block rounded-2xl bg-card border border-border shadow-sm overflow-hidden hover:border-primary/40 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
            <div class="aspect-[4/3] bg-muted overflow-hidden">
              <img v-if="p.image" :src="p.image" :srcset="imageSet(p.image)" sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" :alt="p.image_alt || p.title" width="640" height="480" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div class="p-5">
                <p class="text-xs font-semibold text-primary mb-2">{{ p.category }}<template v-if="p.county"> · {{ p.county }}</template><template v-if="p.project_status === 'proposed'"> · Proposed design</template><template v-else-if="p.project_status === 'ongoing'"> · Ongoing</template></p>
                <h3 class="text-base font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">{{ p.title }}</h3>
            </div>
          </router-link>
        </div>
      </div>
    </section>
    <!-- ═══════════════ FINAL CTA ═══════════════ -->
    <section class="border-t border-border bg-muted/50">
      <div class="text-center px-6 py-12">
        <h2 class="text-2xl font-bold text-foreground leading-tight tracking-tight mb-2">Ready to talk about your project?</h2>
        <p class="text-sm text-muted-foreground leading-relaxed mb-6 max-w-xl mx-auto">Tell us what you want to build, repair or protect.</p>
        <div class="flex flex-wrap items-center justify-center gap-4">
          <router-link to="/get-a-quote" class="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-hover transition-all disabled:opacity-50">Get a Quote <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg></router-link>
          <a :href="whatsappLink(site.whatsapp, 'Hello Pawil Ventures, I would like to discuss a project.')" target="_blank" rel="noopener" class="inline-flex items-center px-7 py-3 border border-primary text-primary text-sm font-semibold rounded-md hover:bg-primary hover:text-white transition-all">WhatsApp us</a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// ONE PROJECT. The words and photos come from Dashboard > Projects.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, whatsappLink, imageSet } from '../../composables/useSite.js';
import { usePageSeo } from '../../composables/useSeo.js';
import { useState } from '../../composables/nuxt-compat.js';

const route = useRoute();
const project = await useContent(`/api/public/projects/${encodeURIComponent(route.params.slug as string)}`);
const { data: site } = await useSite();
const banner = computed(() => null);
const pageName = useState('page-name', () => '');
pageName.value = project.value.title;
const crumbs = [['Projects', '/projects'], [project.value.title, route.path]];
usePageSeo({ title: project.value.seo_title || project.value.title, description: project.value.seo_description || project.value.excerpt, image: project.value.image, crumbs });

// Case-study facts: only filled-in fields are shown.
const stages: Record<string, string> = { proposed: 'Proposed design', ongoing: 'Ongoing', completed: 'Completed' };
const facts = computed(() => [
  ['Stage', stages[project.value.project_status]],
  ['Category', project.value.category], ['County', project.value.county], ['Client type', project.value.client_type],
  ['Value band', project.value.value_band], ['Duration', project.value.duration],
].filter(([, v]) => v));
</script>
