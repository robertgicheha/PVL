<template>
  <div class="st-page project-page">
    <!-- ═══════════════ HERO: like the home page hero, with the project's photos fading one into the next ═══════════════ -->
    <section class="st-hero relative isolate overflow-hidden" aria-roledescription="carousel" :aria-label="project.title"
      @mouseenter="heroPaused = true" @mouseleave="heroPaused = false" @focusin="heroPaused = true" @focusout="heroPaused = false">
      <template v-for="(src, i) in heroPhotos" :key="src">
        <img v-if="i <= heroLoaded" :src="src" :srcset="imageSet(src)" sizes="100vw" :alt="i === heroIndex ? photoAlt(photos.indexOf(src)) : ''" :fetchpriority="i === 0 ? 'high' : 'low'" width="1280" height="720"
          class="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover object-[70%_center] transition-opacity duration-700" :class="i === heroIndex ? 'opacity-100' : 'opacity-0'" />
      </template>
      <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>
      <div class="mx-auto flex w-full max-w-6xl flex-col justify-center px-6 pb-20 pt-14 min-h-[28rem] lg:min-h-[34rem]">
        <div class="max-w-2xl">
          <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-brand">{{ [project.category, stage].filter(Boolean).join(' · ') || 'Our project' }}</p>
          <h1 class="mt-4 text-4xl font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">{{ project.title }}</h1>
          <p v-if="place" class="mt-3 flex items-center gap-1.5 text-sm text-blue-100"><Icon name="pin" class="size-4 shrink-0" />{{ place }}</p>
          <p class="mt-5 max-w-lg text-base leading-relaxed text-blue-50 line-clamp-4 sm:text-lg">{{ project.excerpt }}</p>
          <div class="mt-8 flex flex-wrap gap-3">
            <router-link to="/get-a-quote" class="st-btn gap-2">Plan a similar project <Icon name="arrow" class="size-4" /></router-link>
            <a :href="hasPlan ? '#plan' : '#gallery'" class="st-btn-light min-h-[2.75rem] self-auto px-6 text-[0.85rem]">{{ hasPlan ? 'See the plan in 3D' : 'See the photos' }}</a>
          </div>
        </div>
      </div>
      <div v-if="heroPhotos.length > 1" class="hero-dots absolute bottom-5 left-0 right-0 z-10 flex justify-center" role="group" aria-label="Choose photo">
        <button v-for="(src, i) in heroPhotos" :key="src" type="button" class="dot" :class="{ 'is-active': i === heroIndex }" :aria-label="`Show photo ${i + 1}`" :aria-current="i === heroIndex" @click="showHero(i)"></button>
      </div>
    </section>

    <!-- ═══════════════ TITLE, LOCATION, SHARE AND THE PHOTO GALLERY ═══════════════ -->
    <section id="gallery" class="bg-background scroll-mt-16">
      <div class="mx-auto w-full max-w-6xl px-5 pb-10 pt-6 sm:px-6 md:pt-8">
        <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <router-link to="/projects" class="inline-flex items-center gap-1 font-semibold text-primary hover:underline"><Icon name="left" class="size-3.5" />Back to projects</router-link>
          <span aria-hidden="true" class="mx-1 h-3 w-px bg-border"></span>
          <router-link to="/" class="hover:underline">Home</router-link> / <router-link to="/projects" class="hover:underline">Projects</router-link> / <span aria-current="page" class="font-semibold text-foreground line-clamp-1">{{ project.title }}</span>
        </nav>

        <div class="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div class="min-w-0 max-w-3xl">
            <h2 class="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
              {{ project.title }}
              <span v-if="stage" class="ml-1 inline-block translate-y-[-0.3em] rounded bg-primary px-2 py-0.5 align-middle text-[11px] font-semibold tracking-normal text-white">{{ stage }}</span>
            </h2>
            <p v-if="place" class="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground"><Icon name="pin" class="size-4 shrink-0 text-primary" />{{ place }}</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-4 text-xs font-semibold text-foreground hover:border-primary" @click="share">
              <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>Share
            </button>
            <a v-if="project.plan?.file" :href="project.plan.file" download class="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-4 text-xs font-semibold text-foreground hover:border-primary"><Icon name="download" class="size-4" />Plan (PDF)</a>
          </div>
        </div>

        <!-- Gallery: the main picture with arrows, and four thumbnails (the last shows how many more). -->
        <div v-if="photos.length" class="mt-6 grid gap-2 sm:gap-3 lg:grid-cols-[minmax(0,1fr)_11rem]">
          <div class="relative overflow-hidden rounded-xl bg-muted">
            <button type="button" class="block w-full" :aria-label="`Open photo ${current + 1} of ${photos.length} full screen`" @click="shown = current">
              <img :src="photos[current]" :srcset="imageSet(photos[current])" sizes="(min-width: 1152px) 900px, 100vw" :alt="photoAlt(current)" width="1280" height="720" :fetchpriority="current === 0 ? 'high' : undefined" class="aspect-[4/3] w-full object-cover sm:aspect-[16/9]" />
            </button>
            <template v-if="photos.length > 1">
              <button type="button" class="absolute left-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-foreground shadow hover:bg-white" aria-label="Previous photo" @click="step(-1)"><Icon name="left" class="size-4" /></button>
              <button type="button" class="absolute right-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-foreground shadow hover:bg-white" aria-label="Next photo" @click="step(1)"><Icon name="right" class="size-4" /></button>
              <span class="absolute bottom-3 left-3 rounded-full bg-black/55 px-3 py-1 text-[11px] font-semibold text-white" aria-live="polite">{{ current + 1 }} / {{ photos.length }}</span>
            </template>
          </div>
          <ul v-if="photos.length > 1" class="keep-cols grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-1 lg:grid-rows-4">
            <li v-for="(src, i) in thumbs" :key="src" class="min-h-0">
              <button type="button" class="relative block size-full overflow-hidden rounded-lg bg-muted ring-primary ring-offset-2 focus-visible:ring-2" :class="photos.indexOf(src) === current && 'ring-2'"
                :aria-label="i === thumbs.length - 1 && more ? `See all ${photos.length} photos` : `Show photo ${photos.indexOf(src) + 1}`" @click="i === thumbs.length - 1 && more ? (shown = photos.indexOf(src)) : (current = photos.indexOf(src))">
                <img :src="small(src)" alt="" width="320" height="200" loading="lazy" class="aspect-[4/3] size-full object-cover lg:aspect-auto" />
                <span v-if="i === thumbs.length - 1 && more" class="absolute inset-0 grid place-items-center bg-black/55 text-base font-semibold text-white">+{{ more }}</span>
              </button>
            </li>
          </ul>
        </div>
        <PhotoLightbox v-model="shown" :photos="photos" :alt="project.title" />
      </div>
    </section>

    <!-- ═══════════════ OVERVIEW, HIGHLIGHTS AND THE SIDE PANEL ═══════════════ -->
    <section class="bg-background">
      <div class="mx-auto grid w-full max-w-6xl gap-10 px-5 pb-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div class="min-w-0">
          <p v-if="stage" class="flex items-center gap-2 text-sm text-foreground"><span class="size-2.5 bg-primary" aria-hidden="true"></span>{{ stage }}</p>
          <p v-if="project.category" class="mt-2 text-2xl font-semibold text-foreground">{{ project.category }}</p>
          <p v-if="project.client_public" class="mt-1 text-sm text-muted-foreground">For <span class="font-semibold text-foreground">{{ project.client_public }}</span></p>
          <ul v-if="chips.length" class="mt-4 flex flex-wrap gap-2">
            <li v-for="c in chips" :key="c.label" class="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1.5 text-xs text-foreground"><span class="font-semibold">{{ c.value }}</span><span class="text-muted-foreground">{{ c.label }}</span></li>
          </ul>

          <h2 class="mt-9 text-lg font-semibold text-foreground">Overview</h2>
          <p class="mt-3 text-[0.95rem] leading-relaxed text-muted-foreground">{{ project.excerpt }} <a href="#description" class="font-semibold text-foreground underline-offset-2 hover:underline">Read more<span class="sr-only"> about {{ project.title }}</span></a></p>

          <h2 class="mt-9 text-lg font-semibold text-foreground">Highlights</h2>
          <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 rounded-xl border border-border bg-card p-5 sm:grid-cols-3 sm:p-6">
            <div v-for="f in highlights" :key="f.label" class="relative flex min-w-0 flex-col-reverse pl-9">
              <dt class="text-xs text-muted-foreground"><Icon :name="f.icon" class="absolute left-0 top-0.5 size-6 text-primary" />{{ f.label }}</dt><dd class="break-words text-sm font-semibold text-foreground">{{ f.value }}</dd>
            </div>
          </dl>
        </div>

        <aside class="space-y-5 self-start lg:sticky lg:top-24">
          <div class="rounded-xl border border-border bg-card p-5 sm:p-6">
            <h2 class="text-base font-semibold text-foreground">Plan a similar project</h2>
            <p class="mt-1 text-sm text-muted-foreground">Tell us what you want to build or fit out. We reply within one working day.</p>
            <router-link to="/get-a-quote" class="st-btn mt-5 w-full">Get a Quote</router-link>
            <a :href="whatsappLink(site.whatsapp, `Hello Pawil Ventures, I saw the ${project.title} project and would like to discuss a similar one.`)" target="_blank" rel="noopener"
              class="mt-3 flex min-h-[2.75rem] w-full items-center justify-center rounded-[var(--btn-radius,0.2rem)] border border-primary text-sm font-semibold text-primary hover:bg-primary hover:text-white">Ask on WhatsApp</a>
          </div>
          <div class="rounded-xl border border-border bg-card p-5 sm:p-6">
            <h2 class="text-base font-semibold text-foreground">Project information</h2>
            <dl class="mt-3 divide-y divide-border text-sm">
              <div v-for="[label, value] in details" :key="label" class="flex justify-between gap-4 py-2"><dt class="text-muted-foreground">{{ label }}</dt><dd class="text-right font-semibold text-foreground">{{ value }}</dd></div>
            </dl>
            <ShareBar id="share" class="mt-5 border-t border-border pt-5" :url="url" :title="project.title" :text="project.excerpt" label="Share this project" compact />
          </div>
        </aside>
      </div>
    </section>

    <!-- ═══════════════ PROJECT DESCRIPTION, SIZES AND DETAILS ═══════════════ -->
    <section id="description" class="st-light relative scroll-mt-20 overflow-hidden">
      <span class="pointer-events-none absolute -left-6 top-10 hidden select-none text-[9rem] font-bold leading-none text-black/[0.04] [writing-mode:vertical-rl] rotate-180 xl:block before:content-[attr(data-word)]" data-word="Project" aria-hidden="true"></span>
      <div class="mx-auto grid w-full max-w-6xl gap-12 px-5 py-14 sm:px-6 md:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div class="min-w-0">
          <h2 class="st-title">Project description</h2>
          <div class="prose-pv mt-6 text-[0.95rem]" v-html="project.body"></div>
          <div v-if="project.scope" class="mt-8"><h3 class="text-base font-semibold text-foreground">Scope</h3><p class="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{{ project.scope }}</p></div>
          <div v-if="project.outcome" class="mt-8"><h3 class="text-base font-semibold text-foreground">Outcome</h3><p class="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{{ project.outcome }}</p></div>
        </div>
        <div class="grid content-start gap-10 sm:grid-cols-2 lg:pt-14">
          <div v-if="sizes.length">
            <h3 class="text-base font-semibold text-foreground">Sizes</h3>
            <dl class="mt-4 space-y-3 text-sm">
              <div v-for="[label, value] in sizes" :key="label" class="grid grid-cols-[1fr_auto] gap-4"><dt class="text-muted-foreground">{{ label }}</dt><dd class="text-right font-medium text-foreground">{{ value }}</dd></div>
            </dl>
          </div>
          <div v-if="additionally.length">
            <h3 class="text-base font-semibold text-foreground">Additionally</h3>
            <dl class="mt-4 space-y-3 text-sm">
              <div v-for="[label, value] in additionally" :key="label" class="grid grid-cols-[1fr_auto] gap-4"><dt class="text-muted-foreground">{{ label }}</dt><dd class="text-right font-medium text-foreground">{{ value }}</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════ THE PLAN IN 3D, BESIDE THE LAYOUT ═══════════════ -->
    <section v-if="hasPlan" id="plan" class="st-navy scroll-mt-16">
      <div class="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-14 sm:px-6 md:py-20 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <FloorPlanViewer class="min-w-0" :plan="project.plan" :title="project.title" />
        <div class="min-w-0">
          <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-brand">Project plan</p>
          <h2 class="mt-2 text-3xl font-semibold tracking-tight text-white">The layout in 3D</h2>
          <p class="mt-3 text-sm leading-relaxed text-blue-100">Walls raised from the architectural drawing, with every room labelled. Drag the view to turn it, or switch to the floor plan and the drawing.</p>
          <dl v-if="layoutRows.length" class="mt-6 text-sm">
            <div v-for="([label, value], i) in layoutRows" :key="label" class="flex items-center justify-between gap-4 border-b border-white/15 px-3 py-2.5" :class="i === layoutRows.length - 1 && 'border-b-0 bg-white/10'">
              <dt class="text-[11px] uppercase tracking-wider text-blue-100">{{ label }}</dt><dd class="text-right font-semibold text-white">{{ value }}</dd>
            </div>
          </dl>
          <a v-if="project.plan.file" :href="project.plan.file" download class="st-btn mt-7"><Icon name="download" class="mr-2 size-4" />Download the plan (PDF)</a>
        </div>
      </div>
    </section>

    <!-- ═══════════════ PHOTOS: A SLIDER ═══════════════ -->
    <section v-if="photos.length > 1" class="bg-background">
      <div class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-6 md:py-20">
        <div class="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
          <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Inside the project</p>
          <h2 class="text-2xl font-semibold leading-snug tracking-tight text-foreground sm:text-3xl">A closer look at<br class="max-sm:hidden" /> every space</h2>
          <div class="flex gap-2 max-sm:hidden">
            <button type="button" class="grid size-10 place-items-center rounded-full border border-border hover:border-primary hover:text-primary" aria-label="Scroll the photos back" @click="slide(-1)"><Icon name="left" class="size-4" /></button>
            <button type="button" class="grid size-10 place-items-center rounded-full border border-border hover:border-primary hover:text-primary" aria-label="Scroll the photos on" @click="slide(1)"><Icon name="right" class="size-4" /></button>
          </div>
        </div>
        <ul ref="slider" class="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] sm:gap-5" @scroll.passive="track">
          <li v-for="(src, i) in photos" :key="src" class="w-full shrink-0 snap-start sm:w-[calc(50%-0.625rem)] lg:w-[38%]">
            <button type="button" class="group block w-full overflow-hidden rounded-lg bg-muted" :aria-label="`Open photo ${i + 1} of ${photos.length}`" @click="shown = i">
              <img :src="src" :srcset="imageSet(src)" sizes="(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw" :alt="photoAlt(i)" width="640" height="420" loading="lazy" class="aspect-[3/2] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            </button>
          </li>
        </ul>
        <div class="mt-5 h-0.5 w-full bg-border" aria-hidden="true"><div class="h-full bg-foreground transition-[width] duration-200" :style="{ width: `${progress}%` }"></div></div>
      </div>
    </section>

    <!-- ═══════════════ VIDEO (plays by itself, muted) BESIDE ITS TEXT ═══════════════ -->
    <section v-if="video" class="st-light">
      <div class="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-14 sm:px-6 md:py-20 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div class="relative overflow-hidden rounded-xl bg-black shadow-xl">
          <video ref="player" class="aspect-video w-full object-cover" muted loop playsinline preload="metadata" :poster="video.poster" :aria-label="project.video_title || `Video of ${project.title}`" @play="playing = true" @pause="playing = false">
            <source :src="video.webm" type="video/webm" />
            <source :src="video.mp4" type="video/mp4" />
          </video>
          <button type="button" class="absolute bottom-3 right-3 grid size-10 place-items-center rounded-full bg-black/50 text-white backdrop-blur hover:bg-black/70" :aria-label="playing ? 'Pause the video' : 'Play the video'" @click="togglePlay">
            <svg v-if="playing" viewBox="0 0 24 24" class="size-4" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>
            <svg v-else viewBox="0 0 24 24" class="size-4" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
          </button>
        </div>
        <div class="min-w-0">
          <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Room tour</p>
          <h2 class="mt-2 text-3xl font-semibold tracking-tight text-foreground">{{ project.video_title || 'Notice every detail' }}</h2>
          <p class="mt-4 whitespace-pre-line text-[0.95rem] leading-relaxed text-muted-foreground">{{ project.video_text || project.excerpt }}</p>
          <div class="mt-7 flex flex-wrap gap-3">
            <router-link to="/get-a-quote" class="st-btn">Plan a similar space</router-link>
            <a v-if="hasPlan" href="#plan" class="st-btn-light min-h-[2.75rem] self-auto border border-border px-6">See the plan in 3D</a>
          </div>
        </div>
      </div>
    </section>

    <!-- A white "project file" band keeps the grey 3D plan and the grey summary apart when nothing else sits between them. -->
    <ProjectFile v-if="fileBeforeSummary" :project="project" :photos="photos" :documents="documents" :has-plan="hasPlan" />

    <!-- ═══════════════ LAYOUT PICTURE, PROJECT SUMMARY AND ADDITIONAL INFORMATION ═══════════════ -->
    <!-- Long additional information gets a column of its own on wide screens (two columns of text on laptops). -->
    <section class="st-navy">
      <div class="mx-auto grid w-full max-w-6xl items-start gap-10 px-5 py-14 sm:px-6 md:py-20 lg:grid-cols-2" :class="longInfo && 'xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)_minmax(0,1fr)] xl:gap-8'">
        <div v-if="layoutPicture" class="space-y-3 lg:sticky lg:top-24" :class="project.extra_info && !longInfo && 'lg:row-span-2'">
          <figure class="overflow-hidden rounded-xl bg-[var(--st-card)] ring-1 ring-white/10">
            <img :src="layoutPicture.src" :srcset="imageSet(layoutPicture.src)" sizes="(min-width: 1280px) 400px, (min-width: 1024px) 560px, 100vw" :alt="layoutPicture.alt" width="1280" height="900" loading="lazy" class="w-full object-contain" />
          </figure>
          <dl v-if="summaryTiles.length" class="grid grid-cols-2 gap-3">
            <div v-for="f in summaryTiles" :key="f.label" class="flex flex-col-reverse rounded-lg bg-white/[0.06] px-4 py-3 ring-1 ring-white/10">
              <dt class="text-[11px] uppercase tracking-wider text-blue-100">{{ f.label }}</dt><dd class="text-lg font-semibold text-white">{{ f.value }}</dd>
            </div>
          </dl>
        </div>
        <div class="min-w-0">
          <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-brand">Summary</p>
          <h2 class="mt-2 text-3xl font-semibold tracking-tight text-white">The project at a glance</h2>
          <p class="mt-3 text-sm leading-relaxed text-blue-100">{{ project.excerpt }}</p>
          <dl class="mt-6 text-sm">
            <div v-for="([label, value], i) in summaryRows" :key="label" class="flex items-center justify-between gap-4 border-b border-white/15 px-3 py-2.5" :class="i === summaryRows.length - 1 && 'border-b-0 bg-white/10'">
              <dt class="text-[11px] uppercase tracking-wider text-blue-100">{{ label }}</dt><dd class="text-right font-semibold text-white">{{ value }}</dd>
            </div>
          </dl>
        </div>
        <div v-if="project.extra_info" class="min-w-0" :class="longInfo ? 'rounded-xl bg-white/[0.06] p-6 ring-1 ring-white/10 lg:col-span-2 xl:col-span-1' : ''">
          <h3 class="text-xl font-semibold text-white">Additional information</h3>
          <div class="prose-pv prose-on-dark mt-4 text-sm" :class="longInfo && 'lg:columns-2 lg:gap-10 xl:columns-1'" v-html="project.extra_info"></div>
        </div>
      </div>
    </section>

    <!-- White band after the grey summary (when it was not needed before it). -->
    <ProjectFile v-if="!fileBeforeSummary" :project="project" :photos="photos" :documents="documents" :has-plan="hasPlan" />
    <!-- Drawings band, when the grey summary would otherwise run straight into the grey similar projects. -->
    <ProjectPlanSheet v-if="sheetBeforeSimilar" :project="project" :has-plan="hasPlan" />

    <!-- ═══════════════ DOCUMENTS: TURN THE PAGES, DOWNLOAD OR SHARE ═══════════════ -->
    <ProjectDocuments v-if="documents.length" :project="project" :documents="documents" :page-url="url" light />

    <!-- ═══════════════ SIMILAR PROJECTS: CARDS SCROLLING SLOWLY ═══════════════ -->
    <section v-if="related.length" class="st-navy overflow-hidden">
      <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-10 gap-y-3 px-5 pt-14 sm:px-6 md:pt-16">
        <h2 class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Similar projects</h2>
        <div class="flex items-center gap-4">
          <button v-if="moving" type="button" class="grid size-9 place-items-center rounded-full border border-white/50 text-white hover:bg-white/10" :aria-label="marqueePaused ? 'Start the scrolling' : 'Stop the scrolling'" @click="marqueePaused = !marqueePaused">
            <svg v-if="marqueePaused" viewBox="0 0 24 24" class="size-3.5" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
            <svg v-else viewBox="0 0 24 24" class="size-3.5" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>
          </button>
          <router-link to="/projects" class="inline-flex items-center gap-2 text-xs font-bold text-white hover:underline">All projects <Icon name="arrow" class="size-4" /></router-link>
        </div>
      </div>
      <div class="marquee mt-9 pb-14 md:pb-16" :class="{ 'is-moving': moving, 'is-paused': marqueePaused }">
        <ul class="marquee-track flex w-max" :style="{ '--marquee-time': `${related.length * 7}s` }">
          <li v-for="(p, i) in marqueeCards" :key="`${p.slug}-${i}`" class="mr-5 w-[17rem] shrink-0 first:ml-5 sm:w-[20rem] sm:first:ml-6" :aria-hidden="i >= related.length || undefined">
            <router-link :to="`/${p.slug}`" class="st-card group flex h-full flex-col" :tabindex="i >= related.length ? -1 : undefined">
              <div class="aspect-[16/10] overflow-hidden bg-black/20"><img v-if="p.image" :src="small(p.image)" :alt="p.image_alt || p.title" width="640" height="400" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>
              <div class="flex grow items-end justify-between gap-4 p-5">
                <span>
                  <span class="block text-base font-semibold leading-snug text-white line-clamp-2">{{ p.title }}</span>
                  <span class="mt-2 block text-xs text-blue-100">{{ [p.category, p.location || p.county].filter(Boolean).join(' · ') }}<template v-if="p.project_status === 'proposed'"> · Proposed design</template></span>
                </span>
                <span class="grid size-9 shrink-0 place-items-center rounded-full border border-white/70 text-white"><Icon name="arrow" class="size-4" /></span>
              </div>
            </router-link>
          </li>
        </ul>
      </div>
    </section>

    <!-- Drawings band between the grey similar projects and the grey call to action. -->
    <ProjectPlanSheet v-if="related.length && !sheetBeforeSimilar" :project="project" :has-plan="hasPlan" />

    <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
    <!-- Light instead of grey when the section above it is grey. -->
    <section :class="ctaLight ? 'st-light' : 'st-navy border-t border-white/10'">
      <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-12 sm:px-6">
        <div>
          <h2 class="text-2xl font-semibold" :class="ctaLight ? 'text-foreground' : 'text-white'">Planning something similar?</h2>
          <p class="mt-2 text-sm" :class="ctaLight ? 'text-muted-foreground' : 'text-blue-100'">Tell us what you want to build, repair or fit out.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <router-link to="/get-a-quote" class="st-btn">Get a Quote</router-link>
          <a :href="whatsappLink(site.whatsapp, `Hello Pawil Ventures, I saw the ${project.title} project and would like to discuss a similar one.`)" target="_blank" rel="noopener" class="st-btn-light" :class="ctaLight && 'border border-border'">WhatsApp us</a>
        </div>
      </div>
    </section>

    <!-- ═══════════════ COMPANY PROFILE: TURN THE PAGES, DOWNLOAD OR SHARE ═══════════════ -->
    <CompanyProfileBook heading="Our company profile, page by page" light />
  </div>
</template>

<script setup lang="ts">
// ONE PROJECT, at the website's root: /olympic-energy-office. Everything comes from Dashboard > Content > Projects.
// Sections: hero gallery, overview and highlights, description with sizes, the plan in 3D, a photo slider, the video,
// the layout picture with the summary, documents, and similar projects. Shared colours and buttons: assets/css/stratech.css.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useContent, useSite, whatsappLink, imageSet } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';
import { useState, useRuntimeConfig } from '../composables/nuxt-compat.js';
import FloorPlanViewer from '../components/FloorPlanViewer.vue';
import ProjectDocuments from '../components/ProjectDocuments.vue';
import PhotoLightbox from '../components/PhotoLightbox.vue';
import ShareBar from '../components/ShareBar.vue';
import ProjectFile from '../components/ProjectFile.vue';
import ProjectPlanSheet from '../components/ProjectPlanSheet.vue';

const route = useRoute();
const project = await useContent(`/api/public/projects/${encodeURIComponent(route.params.slug as string)}`);
const { data: site } = await useSite();
const base = useRuntimeConfig().public.siteUrl.replace(/\/$/, '');
const url = `${base}/${project.value.slug}`;
useState('page-name', () => '').value = project.value.title;

const stages: Record<string, string> = { proposed: 'Proposed design', ongoing: 'Ongoing', completed: 'Completed' };
const stage = computed(() => stages[project.value.project_status] || '');
const place = computed(() => [project.value.location, project.value.county && `${project.value.county} County`].filter(Boolean).join(', '));
const plan = computed(() => project.value.plan || {});
const hasPlan = computed(() => Boolean(plan.value.render || plan.value.drawing || plan.value.video || plan.value.view3d));
const facts = computed<any[]>(() => plan.value.facts || []);

// ── Gallery: the main image first, then the photos ──
const photos = computed<string[]>(() => [...new Set([project.value.image, ...(project.value.gallery || [])].filter(Boolean))] as string[]);
const small = (src: string) => (src?.endsWith('-1280.webp') ? src.replace('-1280.webp', '-640.webp') : src);
const photoAlt = (i: number) => (i === 0 && project.value.image_alt) || `${project.value.title}, photo ${i + 1}`;
const current = ref(0);
const shown = ref<number | null>(null);
const step = (by: number) => { current.value = (current.value + by + photos.value.length) % photos.value.length; };
const thumbs = computed(() => photos.value.slice(1, 5));
const more = computed(() => Math.max(0, photos.value.length - 5));

// ── Hero: up to six photos, changing every 6 seconds (not while pointed at, and not with reduced motion) ──
const heroPhotos = computed(() => photos.value.slice(0, 6));
const heroIndex = ref(0);
const heroLoaded = ref(0); // photos are fetched one ahead of the one on show
const heroPaused = ref(false);
function showHero(i: number) {
  heroIndex.value = (i + heroPhotos.value.length) % heroPhotos.value.length;
  heroLoaded.value = Math.max(heroLoaded.value, Math.min(heroIndex.value + 1, heroPhotos.value.length - 1));
}
let heroTimer: ReturnType<typeof setInterval> | undefined;

// ── Where the white bands go, so that two grey sections never meet ──
const fileBeforeSummary = computed(() => hasPlan.value && photos.value.length <= 1 && !video.value);
const sheetBeforeSimilar = computed(() => fileBeforeSummary.value && !documents.value.length && related.value.length > 0);
const ctaLight = computed(() => (related.value.length > 0 && sheetBeforeSimilar.value) || (!related.value.length && !documents.value.length && fileBeforeSummary.value));
const longInfo = computed(() => String(project.value.extra_info || '').replace(/<[^>]+>/g, '').length > 400);

async function share() {
  if (navigator.share) { try { await navigator.share({ title: project.value.title, text: project.value.excerpt, url }); return; } catch { /* closed */ } }
  document.getElementById('share')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ── Facts ──
const chips = computed(() => facts.value.slice(0, 4).map((f) => ({ label: f.label, value: f.value })));
const highlights = computed(() => [
  { label: 'Location', value: project.value.location || project.value.county, icon: 'pin' },
  { label: 'Client', value: project.value.client_public || project.value.client_type, icon: 'users' },
  { label: 'Service', value: project.value.category, icon: 'building' },
  { label: 'Size', value: project.value.size_area, icon: 'grid' },
  { label: 'Stage', value: stage.value, icon: 'check' },
  { label: 'Year', value: project.value.year, icon: 'calendar' },
].filter((f) => f.value));
const details = computed(() => [
  ['Client', project.value.client_public], ['Location', place.value], ['Service', project.value.category], ['Year', project.value.year],
  ['Designed by', 'Pawil Ventures'],
].filter(([, v]) => v));
const sizes = computed(() => [['Size', project.value.size_area], ...facts.value.map((f) => [f.label, f.value])].filter(([, v]) => v));
const additionally = computed(() => [
  ['Client type', project.value.client_type], ['Service', project.value.category], ['Stage', stage.value], ['Duration', project.value.duration],
  ['Value band', project.value.value_band], ['Year', project.value.year], ['County', project.value.county],
].filter(([, v]) => v));
const layoutRows = computed(() => [
  ...facts.value.map((f) => [f.label, f.value]),
  ['Plan', plan.value.file ? 'PDF to download' : stage.value],
].filter(([, v]) => v));
const summaryRows = computed(() => [
  ['Project', project.value.title], ['Client', project.value.client_public], ['Location', place.value], ['Service', project.value.category],
  ['Size', project.value.size_area], ['Scope', project.value.scope && project.value.scope.length < 90 ? project.value.scope : ''], ['Stage', stage.value],
].filter(([, v]) => v));
// Small tiles under the layout picture, so the column is not left empty beside a long summary.
const summaryTiles = computed(() => (facts.value.length ? facts.value.map((f) => ({ label: f.label, value: f.value })) : highlights.value.filter((h) => h.label !== 'Location' && h.label !== 'Client')).slice(0, 4));
const layoutPicture = computed(() => {
  if (project.value.layout_image) return { src: project.value.layout_image, alt: project.value.layout_image_alt || `Layout of ${project.value.title}` };
  if (plan.value.view3d) return { src: plan.value.view3d, alt: `3D view of the floor plan of ${project.value.title}` };
  if (plan.value.render) return { src: plan.value.render, alt: `Rendered floor plan of ${project.value.title}` };
  return project.value.image ? { src: project.value.image, alt: project.value.image_alt || project.value.title } : null;
});

// ── Photo slider ──
const slider = ref<HTMLElement | null>(null);
const progress = ref(0);
function track() {
  const el = slider.value;
  if (!el) return;
  const room = el.scrollWidth - el.clientWidth;
  progress.value = room > 0 ? Math.max(12, Math.round((el.scrollLeft / room) * 100)) : 100;
}
function slide(direction: number) { slider.value?.scrollBy({ left: direction * slider.value.clientWidth * 0.8, behavior: 'smooth' }); }

// ── Video: the uploaded file is WebM, with an MP4 copy and a poster beside it ──
const video = computed(() => {
  const src = project.value.video as string;
  if (!src) return null;
  const stem = src.replace(/\.(webm|mp4)$/i, '');
  return { webm: `${stem}.webm`, mp4: `${stem}.mp4`, poster: `${stem}-poster.webp` };
});
const player = ref<HTMLVideoElement | null>(null);
const playing = ref(false);
let stopped = false; // the visitor pressed pause: do not start again on scroll
let watcher: IntersectionObserver | null = null;
function togglePlay() {
  const v = player.value;
  if (!v) return;
  if (v.paused) { stopped = false; v.play().catch(() => {}); } else { stopped = true; v.pause(); }
}

// ── Similar projects ──
const related = computed<any[]>(() => project.value.related || []);
const moving = ref(false);
const marqueePaused = ref(false);
const marqueeCards = computed(() => (moving.value ? [...related.value, ...related.value] : related.value));

onMounted(() => {
  track();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  moving.value = !still && related.value.length > 2;
  if (heroPhotos.value.length > 1) {
    heroLoaded.value = 1;
    if (!still) heroTimer = setInterval(() => { if (!heroPaused.value && userActive.value && !document.hidden) showHero(heroIndex.value + 1); }, 6000);
  }
  if (player.value && !still) {
    // Plays (muted) while on screen, pauses when scrolled away.
    watcher = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !stopped) player.value?.play().catch(() => {});
      else player.value?.pause();
    }, { threshold: 0.35 });
    watcher.observe(player.value);
  }
});
onBeforeUnmount(() => { watcher?.disconnect(); clearInterval(heroTimer); });

// ── Documents ──
const documents = computed<any[]>(() => project.value.documents || []);

// ── Search engines and AI assistants ──
const image = project.value.og_image || project.value.image;
usePageSeo({
  title: project.value.seo_title || `${project.value.title} | Pawil Ventures`,
  description: project.value.seo_description || project.value.excerpt,
  image, type: 'article', noindex: Boolean(project.value.noindex),
  crumbs: [['Projects', '/projects'], [project.value.title, route.path]],
  schema: [{
    '@type': 'CreativeWork', '@id': `${url}#project`, name: project.value.title, url, description: project.value.excerpt,
    image: [image, ...photos.value].filter(Boolean).slice(0, 8).map((src) => base + src),
    genre: project.value.category || undefined, keywords: project.value.focus_keyword || undefined,
    dateCreated: project.value.year || undefined, dateModified: project.value.updated_at || undefined,
    creator: { '@id': `${base}/#business` }, publisher: { '@id': `${base}/#business` },
    locationCreated: place.value ? { '@type': 'Place', name: place.value, address: { '@type': 'PostalAddress', addressLocality: project.value.location || undefined, addressRegion: project.value.county || undefined, addressCountry: 'KE' } } : undefined,
    sourceOrganization: project.value.client_public ? { '@type': 'Organization', name: project.value.client_public } : undefined,
    associatedMedia: [
      video.value && { '@type': 'VideoObject', name: project.value.video_title || project.value.title, description: project.value.video_text || project.value.excerpt, contentUrl: base + video.value.mp4, thumbnailUrl: base + video.value.poster, uploadDate: project.value.updated_at || undefined },
      plan.value.video && { '@type': 'VideoObject', name: `${project.value.title}: floor plan in 3D`, description: project.value.excerpt, contentUrl: base + plan.value.video, thumbnailUrl: base + (plan.value.poster || image), uploadDate: project.value.updated_at || undefined },
    ].filter(Boolean),
  }],
});
</script>

<style scoped>
/* Similar projects scroll slowly to the left; hovering, focusing or the pause button stops them. */
.marquee.is-moving .marquee-track { animation: project-marquee var(--marquee-time, 50s) linear infinite; }
.marquee.is-moving:hover .marquee-track, .marquee.is-moving:focus-within .marquee-track, .marquee.is-paused .marquee-track { animation-play-state: paused; }
.marquee:not(.is-moving) { overflow-x: auto; scrollbar-width: none; }
@keyframes project-marquee { to { transform: translateX(-50%); } }
.marquee.is-moving .marquee-track > li:first-child { margin-left: 0; }
/* Hero dots, as on the home page */
.dot { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 24px; padding: 0 2px; cursor: pointer; }
.dot::before { content: ''; display: block; width: 7px; height: 7px; border-radius: 9999px; background: #fff; opacity: .45; transition: width .3s ease, opacity .3s ease; }
.dot.is-active::before { width: 18px; opacity: 1; background: var(--brand-blue, #05a7e8); }
/* Additional information on the grey band; in two columns, a heading stays with its list */
.prose-on-dark :deep(h2), .prose-on-dark :deep(h3), .prose-on-dark :deep(h4) { break-after: avoid; }
.prose-on-dark :deep(li) { break-inside: avoid; }
.prose-on-dark :deep(*) { color: rgb(219 234 254); }
.prose-on-dark :deep(h2), .prose-on-dark :deep(h3), .prose-on-dark :deep(strong) { color: #fff; }
</style>
